import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadAppearanceAndCore() {
  const stored = new Map();
  const scouts = [{ id: 's1', lv: 1, rarWeights: {}, dispatched: false }];
  const players = [
    { id: 'jp-ohtani-2026', name: '大谷翔平', year: 2026, nat: '🇯🇵', pos: ['DH'], ovr: 98 },
    { id: 'tw-wang-2013', name: '王建民', year: 2013, nat: '🇹🇼', pos: ['SP'], pit: true, ovr: 99 },
  ];
  const context = {
    console,
    NATIONS: [
      { id: 'tw', name: '台灣', flag: '🇹🇼' },
      { id: 'jp', name: '日本', flag: '🇯🇵' },
    ],
    ALL_PLAYERS: players,
    packPity: {},
    pullHistory: [],
    myScouts: scouts,
    getOvr: () => 90,
    localStorage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key),
    },
    document: { getElementById: () => null, createElement: () => ({ style: {} }), body: { appendChild() {} } },
    setTimeout,
    clearTimeout,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'game/appearance.js'), 'utf8'), context, { filename: 'game/appearance.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'game/core.js'), 'utf8'), context, { filename: 'game/core.js' });
  return { context, players };
}

test('all 120 player sprites have verified face anchors', () => {
  const { context } = loadAppearanceAndCore();
  const anchors = context.FACE_ANCHORS;
  const spriteFiles = fs.readdirSync(path.join(ROOT, 'icons/players')).filter(f => f.endsWith('.webp'));
  assert.equal(spriteFiles.length, 120);
  for (const file of spriteFiles) {
    const key = file.replace(/\.webp$/, '');
    const a = anchors[key];
    assert.ok(Array.isArray(a) && a.length === 5, `missing 5-tuple eye anchor for ${key}`);
    assert.ok(a[0] >= 0.32 && a[0] <= 0.68, `ex out of range for ${key}: ${a[0]}`);
    assert.ok(a[1] >= 0.25 && a[1] <= 0.52, `ey out of range for ${key}: ${a[1]}`);
    assert.ok(a[2] >= 0.12 && a[2] <= 0.26, `ew out of range for ${key}: ${a[2]}`);
    assert.ok(a[4] >= -15 && a[4] <= 15, `tilt out of range for ${key}: ${a[4]}`);
  }
});

test('normalizePlayerLook strips invalid values and collapses empty looks to null', () => {
  const { context } = loadAppearanceAndCore();
  assert.equal(context.normalizePlayerLook(null), null);
  assert.equal(context.normalizePlayerLook({ eyewear: 'lasers', face: 'wings', num: 'abc' }), null);

  const clean = JSON.parse(JSON.stringify(context.normalizePlayerLook({
    variant: 'b',
    pose: 'pitcher',
    eyewear: 'sport',
    face: 'eyeblack',
    aura: 'gold',
    tone: 'warm',
    num: '17',
    extra: 'ignored',
  })));
  assert.deepEqual(clean, {
    variant: 'b',
    pose: 'pitcher',
    eyewear: 'sport',
    face: 'eyeblack',
    aura: 'gold',
    tone: 'warm',
  });
});

test('resolvePlayerPoseInfo preserves default art and applies variant/pose overrides', () => {
  const { context, players } = loadAppearanceAndCore();
  const deps = {
    nations: context.NATIONS,
    isPitcher: p => Boolean(p.pit),
    posArr: p => p.pos,
    cleanName: s => s,
  };
  const def = context.resolvePlayerPoseInfo(players[0], null, deps);
  assert.equal(def.team, 'jp');
  assert.equal(def.role, 'batter');
  assert.match(def.src, /^icons\/players\/jp_batter(_b|_c)?\.webp$/);

  const custom = context.resolvePlayerPoseInfo(players[0], { variant: 'b', pose: 'pitcher' }, deps);
  assert.equal(custom.src, 'icons/players/jp_pitcher_b.webp');
  assert.equal(custom.spriteKey, 'jp_pitcher_b');
});

test('buildFaceOverlaySVG emits aligned SVG with unique gradient IDs and no emoji', () => {
  const { context } = loadAppearanceAndCore();
  assert.equal(context.buildFaceOverlaySVG('jp_batter', null), '');
  const svg1 = context.buildFaceOverlaySVG('jp_batter', { eyewear: 'sport', face: 'goatee' });
  const svg2 = context.buildFaceOverlaySVG('tw_pitcher', { eyewear: 'sport', face: 'beard' });
  assert.match(svg1, /viewBox="0 0 384 480"/);
  assert.match(svg2, /viewBox="0 0 384 480"/);
  const id1 = svg1.match(/id="(pf-gs-\d+)"/)?.[1];
  const id2 = svg2.match(/id="(pf-gs-\d+)"/)?.[1];
  assert.ok(id1 && id2 && id1 !== id2, 'gradient IDs should be unique per SVG');
  assert.doesNotMatch(svg1 + svg2, /\p{Extended_Pictographic}/u);
});

test('v7 saves round-trip and sanitize playerLooks while staying backward-compatible', () => {
  const { context } = loadAppearanceAndCore();
  vm.runInContext(`
    syncFromState();
    collection = [ALL_PLAYERS[0], ALL_PLAYERS[1]];
    playerLooks = {
      'jp-ohtani-2026': { variant: 'b', pose: 'pitcher', eyewear: 'sport', face: 'eyeblack', aura: 'gold', num: '17' },
      'invalid-entry': { eyewear: 'not-real' },
    };
  `, context);
  const saved = JSON.parse(JSON.stringify(vm.runInContext('buildSaveable()', context)));
  assert.deepEqual(saved.playerLooks, {
    'jp-ohtani-2026': { variant: 'b', pose: 'pitcher', eyewear: 'sport', face: 'eyeblack', aura: 'gold' },
  });

  // Restore saved state with playerLooks
  context.savedPayload = saved;
  vm.runInContext('playerLooks = {}; restoreSave(savedPayload);', context);
  const restored = JSON.parse(JSON.stringify(vm.runInContext('playerLooks', context)));
  assert.deepEqual(restored, saved.playerLooks);

  // Restore older save without playerLooks
  delete saved.playerLooks;
  context.legacyPayload = saved;
  vm.runInContext('restoreSave(legacyPayload);', context);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('playerLooks', context))), {});
});

test('backdrop, stage, halo, headgear and face/eyewear normalize and render cleanly while stripping legacy hair keys', () => {
  const { context } = loadAppearanceAndCore();
  const clean = JSON.parse(JSON.stringify(context.normalizePlayerLook({
    hair: 'spiky',
    hairColor: 'blonde',
    headgear: 'halo',
    eyewear: 'pink_shades',
    face: 'eyeblack',
    neck: 'gold_chain',
    backdrop: 'wings',
    stage: 'gold_ring',
    aura: 'emerald',
    tone: 'neon',
  })));
  assert.deepEqual(clean, {
    headgear: 'halo',
    eyewear: 'pink_shades',
    face: 'eyeblack',
    backdrop: 'wings',
    stage: 'gold_ring',
    aura: 'emerald',
    tone: 'neon',
  });

  // Legacy headband/bandana and hair-only saves safely normalize to null
  assert.equal(context.normalizePlayerLook({ hair: 'dreads', hairColor: 'red', headgear: 'headband' }), null);

  const backSvg = context.buildBackOverlaySVG('tw_pitcher', clean);
  const frontSvg = context.buildFaceOverlaySVG('tw_pitcher', clean);
  assert.match(backSvg, /class="pf-back-svg"/);
  assert.match(frontSvg, /class="pf-face-svg"/);
  assert.doesNotMatch(backSvg + frontSvg, /\p{Extended_Pictographic}/u);

  const figHtml = context.buildPlayerFigureHTML('icons/players/tw_pitcher.webp', 'tw_pitcher', clean);
  assert.ok(figHtml.indexOf('pf-back-svg') < figHtml.indexOf('<img'), 'backdrop/stage layer must render behind sprite img');
  assert.ok(figHtml.indexOf('<img') < figHtml.indexOf('pf-face-svg'), 'front overlay layer must render in front of sprite img');

  // Every backdrop & stage option renders strictly behind the sprite
  for (const backdrop of ['diamond', 'speed_lines', 'wings', 'flame_ring', 'lightning_arc', 'stars']) {
    assert.match(context.buildBackOverlaySVG('tw_pitcher', { backdrop }), /class="pf-back-svg"/);
    assert.equal(context.buildFaceOverlaySVG('tw_pitcher', { backdrop }), '');
  }
  for (const stage of ['spotlight', 'gold_ring', 'fire_ring', 'cyber_ring', 'diamond_plate']) {
    assert.match(context.buildBackOverlaySVG('tw_pitcher', { stage }), /class="pf-back-svg"/);
    assert.equal(context.buildFaceOverlaySVG('tw_pitcher', { stage }), '');
  }

  // Fallback pose_*.png sprites for non-8-nation players get dedicated calibrated spriteKeys
  const mxCatcher = context.resolvePlayerPoseInfo({ name: 'Test', nat: '🇲🇽', pos: ['C'] }, null, { nations: context.NATIONS });
  assert.equal(mxCatcher.spriteKey, 'pose_catcher');
  assert.match(context.buildBackOverlaySVG('pose_catcher', { backdrop: 'diamond', stage: 'diamond_plate' }), /class="pf-back-svg"/);
  assert.match(context.buildFaceOverlaySVG('pose_catcher', { headgear: 'halo' }), /class="pf-face-svg"/);
});


test('only the seven curated accessories remain and removed ones are dropped from saves', () => {
  const { context } = loadAppearanceAndCore();
  const O = context.PLAYER_LOOK_OPTIONS;
  const ids = f => [...O[f].map(o => o.id).filter(Boolean)];
  assert.deepEqual(ids('eyewear'), ['sport', 'aviator', 'visor', 'pink_shades']);
  assert.deepEqual(ids('face'), ['eyeblack']);
  assert.deepEqual(ids('headgear'), ['crown', 'halo']);
  assert.equal(O.neck, undefined);
  const old = { eyewear: 'eyepatch', face: 'beard', headgear: 'earring', neck: 'gold_chain' };
  assert.equal(context.normalizePlayerLook(old), null);
  assert.deepEqual(JSON.parse(JSON.stringify(context.normalizePlayerLook({ ...old, headgear: 'crown' }))), { headgear: 'crown' });
});

test('catcher masks hide eyewear and face paint but keep headgear', () => {
  const { context } = loadAppearanceAndCore();
  for (const key of ['tw_catcher', 'us_catcher_b', 'jp_catcher_c', 'pose_catcher']) {
    assert.equal(context.isMaskedSprite(key), true, key);
    assert.equal(context.buildFaceOverlaySVG(key, { eyewear: 'aviator', face: 'eyeblack' }), '', key);
    assert.match(context.buildFaceOverlaySVG(key, { headgear: 'crown' }), /pf-face-svg/, key);
  }
  assert.equal(context.isMaskedSprite('tw_pitcher'), false);
  assert.match(context.buildFaceOverlaySVG('tw_pitcher', { eyewear: 'aviator' }), /pf-face-svg/);
});
