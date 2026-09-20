import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadIcons() {
  const context = { globalThis: {}, module: { exports: {} } };
  context.globalThis = context;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'game/icons.js'), 'utf8'), context, { filename: 'game/icons.js' });
  return context.module.exports;
}

test('local icon helper emits accessible currentColor SVG', () => {
  const { uiIcon } = loadIcons();
  const svg = uiIcon('ball', { className: 'test-icon', size: 24 });

  assert.match(svg, /^<svg\b/);
  assert.match(svg, /stroke="currentColor"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /focusable="false"/);
  assert.match(svg, /class="ui-icon ui-icon-ball test-icon"/);
  assert.match(svg, /--ui-icon-size:24px/);
});

test('unknown icon names use a non-emoji SVG fallback', () => {
  const { uiIcon, uiIconFromToken } = loadIcons();
  const byName = uiIcon('not-a-real-icon');
  const byToken = uiIconFromToken('not-a-real-token');

  assert.match(byName, /ui-icon-question/);
  assert.match(byToken, /ui-icon-question/);
  assert.doesNotMatch(byName + byToken, /\p{Extended_Pictographic}/u);
});

test('data emoji and semantic names map to the expected icons', () => {
  const { uiIconFromToken, TOKENS } = loadIcons();

  assert.match(uiIconFromToken('💎'), /ui-icon-gem/);
  assert.match(uiIconFromToken('🏆'), /ui-icon-trophy/);
  assert.match(uiIconFromToken('🎯'), /ui-icon-target/);
  assert.match(uiIconFromToken('scout'), /ui-icon-scout/);
  assert.equal(uiIconFromToken('🇹🇼'), '🇹🇼');

  const players = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/players.json'), 'utf8'));
  const coaches = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/coaches.json'), 'utf8'));
  const packs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/packs.json'), 'utf8'));
  const tokens = [
    ...players.flatMap(player => [player.av, ...(player.skills || []).map(skill => skill.i)]),
    ...coaches.coaches.flatMap(coach => [coach.av, ...coach.skills.map(skill => skill.i)]),
    ...coaches.coachTypes.map(type => type.icon),
    ...packs.map(pack => pack.emoji),
  ].filter(Boolean);
  const missing = [...new Set(tokens)].filter(token =>
    !TOKENS[token] && !/^\p{Regional_Indicator}{2}$/u.test(token)
  );

  assert.deepEqual(missing, [], `unmapped data icon tokens: ${missing.join(', ')}`);
});

test('UI source files do not reintroduce non-whitelisted emoji', () => {
  const uiFiles = [
    'index.html', 'bootstrap.js', 'data-loader.js', 'style.css',
    'game/app.js', 'game/home.js', 'game/match.js', 'game/team.js',
    'game/core.js', 'game/api.js', 'main.py',
  ];
  const violations = [];

  for (const file of uiFiles) {
    const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, index) => {
      const allowedRemoved = line
        .replace(/[★☆]/g, '')
        .replace(/\p{Regional_Indicator}{2}/gu, '');
      if (/\p{Extended_Pictographic}/u.test(allowedRemoved)) violations.push(`${file}:${index + 1}`);
    });
  }

  assert.deepEqual(violations, [], `unexpected UI emoji: ${violations.join(', ')}`);
});

test('icons load before feature scripts and are cached for offline use', () => {
  const bootstrap = fs.readFileSync(path.join(ROOT, 'bootstrap.js'), 'utf8');
  const serviceWorker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

  assert.ok(bootstrap.indexOf("'game/icons.js?v=126'") < bootstrap.indexOf("'players-data.js?v=90'"));
  assert.match(bootstrap, /await loadScript\(SCRIPT_ORDER\[0\]\);/);
  assert.match(serviceWorker, /'\.\/game\/icons\.js'/);
  assert.match(serviceWorker, /diamond-nations-v126/);
});
