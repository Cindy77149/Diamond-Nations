import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadServiceWorker(overrides = {}) {
  const handlers = new Map();
  const context = {
    URL,
    console,
    fetch: overrides.fetch ?? (async () => new Response('ok')),
    caches: overrides.caches ?? {
      open: async () => ({ add: async () => {}, put: async () => {} }),
      keys: async () => [],
      delete: async () => true,
      match: async () => undefined,
    },
    self: {
      addEventListener(type, handler) { handlers.set(type, handler); },
      skipWaiting() {},
      clients: { claim() {} },
      location: { origin: 'https://diamond.test' },
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), context, { filename: 'sw.js' });
  return { context, handlers };
}

function loadPlayerCatalog() {
  const rawPlayers = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/players.json'), 'utf8'));
  const warnings = [];
  const context = {
    console: { warn(message) { warnings.push(message); } },
    window: { RAW_ALL_PLAYERS: rawPlayers },
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'players-data.js'), 'utf8'), context, { filename: 'players-data.js' });
  return { players: Array.from(context.window.ALL_PLAYERS), warnings };
}

test('every asset declared for offline installation exists', () => {
  const { context } = loadServiceWorker();
  const assets = vm.runInContext('ASSETS', context);
  const missing = assets
    .map(asset => asset.replace(/^\.\//, ''))
    .filter(asset => asset && !fs.existsSync(path.join(ROOT, asset)));

  assert.equal(missing.length, 0, `missing offline assets: ${missing.join(', ')}`);
});

test('offline installation tolerates an optional app icon failure', async () => {
  const added = [];
  const cache = {
    async add(asset) {
      added.push(asset);
      if (asset === './icons/icon-512.png') throw new Error('temporary fetch failure');
    },
  };
  const { context, handlers } = loadServiceWorker({
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async () => undefined,
    },
  });
  const assets = Array.from(vm.runInContext('ASSETS', context));
  let installPromise;

  handlers.get('install')({ waitUntil(promise) { installPromise = promise; } });
  await assert.doesNotReject(installPromise);
  assert.deepEqual(added, assets);
});

test('offline installation rejects a release when a critical asset fails', async () => {
  const added = [];
  const cache = {
    async add(asset) {
      added.push(asset);
      if (asset === './game/icons.js') throw new Error('temporary fetch failure');
    },
  };
  const { context, handlers } = loadServiceWorker({
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async () => undefined,
    },
  });
  const assets = Array.from(vm.runInContext('ASSETS', context));
  let installPromise;

  handlers.get('install')({ waitUntil(promise) { installPromise = promise; } });
  await assert.rejects(installPromise, /critical offline assets failed: \.\/game\/icons\.js/);
  assert.deepEqual(added, assets);
});

test('a cache-busting query fetches the requested asset version', async () => {
  const staleResponse = { version: 'stale' };
  const networkResponse = { version: 'fresh', ok: true, clone() { return this; } };
  let fetchCount = 0;
  const { handlers } = loadServiceWorker({
    fetch: async () => {
      fetchCount += 1;
      return networkResponse;
    },
    caches: {
      open: async () => ({ add: async () => {}, put: async () => {} }),
      keys: async () => [],
      delete: async () => true,
      match: async (_request, options) => options?.ignoreSearch ? staleResponse : undefined,
    },
  });
  const request = {
    url: 'https://diamond.test/style.css?v=2',
    mode: 'cors',
    headers: { get: () => 'text/css' },
  };
  let responsePromise;

  handlers.get('fetch')({ request, respondWith(promise) { responsePromise = promise; } });
  const response = await responsePromise;

  assert.equal(response, networkResponse);
  assert.equal(fetchCount, 1);
});

test('the settings screen does not expose a missing portfolio page', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  assert.doesNotMatch(html, /goPortfolio\(|portfolio\.html|Diamond Nations Case Study/);
});

test('the recruit screen exposes both card packs and scouting', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');

  assert.match(html, /data-recruit-tab="packs"/);
  assert.match(html, /data-recruit-tab="scout"/);
  assert.match(html, /id="recruit-tab-packs"[^>]*aria-controls="recruit-page-packs"[^>]*aria-selected="true"/);
  assert.match(html, /id="recruit-page-packs"[^>]*role="tabpanel"[^>]*aria-labelledby="recruit-tab-packs"/);
  assert.match(html, /id="recruit-page-scout"[^>]*role="tabpanel"[^>]*aria-labelledby="recruit-tab-scout"[^>]*hidden/);
  assert.match(html, /id="pack-grid"/);
  assert.match(html, /onclick="closePullChoice\(\);doPull\(1\)"/);
  assert.match(html, /onclick="closePullChoice\(\);doPull\(10\)"/);
  assert.match(app, /recruitTab='packs'/);
  assert.match(app, /buildPacks\(\);renderPullHistory\(\);/);
  assert.match(app, /function handleRecruitTabKey\(event\)/);
  assert.match(app, /event\.key==='ArrowRight'/);
  assert.match(app, /tab\.tabIndex=active\?0:-1/);
  assert.match(app, /font-size:52px;margin-bottom:8px;color:#fff/);
  assert.match(app, /card\.dataset\.packId===packId/);
  assert.match(app, /function openPullChoice\(packId\)[\s\S]*?renderUPInfo\(\);/);
});

test('card packs render as native keyboard-operable buttons', () => {
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');
  const start = app.indexOf('function buildPacks()');
  const end = app.indexOf('function _packHeaderBg', start);
  const buildPacks = app.slice(start, end);
  const createdTags = [];
  const grid = { innerHTML: '', children: [], appendChild(fragment) { this.children.push(...fragment.children); } };
  const context = {
    PACKS: [{
      id: 'classic', name: '經典', bg: '#123456', emoji: 'baseball', desc: '測試卡包',
      rates: { h: 1, l: 2 }, pity: 80, softPity: 60,
    }],
    selPack: 'classic',
    document: {
      getElementById(id) { return id === 'pack-grid' ? grid : null; },
      createDocumentFragment() { return { children: [], appendChild(child) { this.children.push(child); } }; },
      createElement(tag) {
        createdTags.push(tag);
        return {
          dataset: {},
          attributes: {},
          setAttribute(name, value) { this.attributes[name] = value; },
        };
      },
    },
    uiIconFromToken() { return '<svg></svg>'; },
    updatePityUI() {},
    renderUPInfo() {},
    openPullChoice(packId) { context.openedPackId = packId; },
  };

  vm.runInNewContext(`${buildPacks}\nbuildPacks();`, context);

  assert.deepEqual(createdTags, ['button']);
  assert.equal(grid.children.length, 1);
  const button = grid.children[0];
  assert.equal(button.type, 'button');
  assert.equal(button.attributes['aria-label'], '選擇經典卡包');
  assert.equal(button.attributes['aria-pressed'], 'true');
  assert.equal(typeof button.onclick, 'function');
  button.onclick();
  assert.equal(context.openedPackId, 'classic');
  assert.match(app.slice(end), /card\.setAttribute\('aria-pressed',String\(selected\)\)/);
});

test('starting over preserves the current gem balance', () => {
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');
  const start = app.indexOf('function doChangeNation()');
  const end = app.indexOf('/* ═══ DETAIL ═══ */', start);
  const doChangeNation = app.slice(start, end);

  assert.doesNotMatch(doChangeNation, /gems\s*=/, 'starting over must not overwrite gems');
});

test('loaded players have unique stable identities', () => {
  const { players } = loadPlayerCatalog();
  const ids = players.map(player => player.id);
  const nameYears = players.map(player => `${player.name}|${player.year}`);

  assert.equal(new Set(ids).size, ids.length, 'player ids must be unique');
  assert.equal(new Set(nameYears).size, nameYears.length, 'player name/year keys must be unique');
});

test('loaded players use only positions supported by roster rules', () => {
  const { players, warnings } = loadPlayerCatalog();
  const validPositions = new Set(['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'OF', 'DH', 'SP', 'RP', 'CP']);
  const invalid = players.flatMap(player =>
    player.pos.filter(position => !validPositions.has(position)).map(position => `${player.name}:${position}`)
  );

  assert.deepEqual(invalid, []);
  assert.deepEqual(warnings, []);
});
