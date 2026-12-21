import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const nations = JSON.parse(read('data/nations.json'));
const ctx = vm.createContext({
  document: { getElementById: () => null },
  console, NATIONS: nations, RAW_ALL_PLAYERS: JSON.parse(read('data/players.json')),
});
ctx.window = ctx;
for (const file of ['players-data.js', 'game/core.js', 'game/appearance.js']) {
  vm.runInContext(read(file), ctx, { filename: file });
}
const app = read('game/app.js');
vm.runInContext(app.slice(0, app.indexOf('function finishSetup()')), ctx);

for (const nation of nations) {
  test(nation.id + ' offers three captains, each included once in a 30-player roster', () => {
    const legends = ctx.getNationLegends(nation);
    assert.equal(new Set(legends.map(p => p.name)).size, 3);
    for (const captain of legends) {
      const roster = ctx.getNationStarterPlayers(nation.id, captain.name);
      assert.equal(roster.length, 30);
      assert.equal(new Set(roster.map(ctx.getStarterUniqueKey)).size, 30);
      assert.equal(roster[0], captain);
      assert.equal(roster.filter(p => p.rar === 'x').length, 1);
      assert.ok(roster.every(p => p.nat === nation.flag));
      for (const player of roster) {
        assert.match(ctx.setupArt(player), /icons\/players\//);
        assert.doesNotMatch(ctx.setupArt(player), /viewBox="0 0 512 640"/);
      }
    }
  });
}

test('the catalog is in sync with its source files at deployment', () => {
  const lock = JSON.parse(read('scripts/source/catalog.lock.json'));
  for (const file of ['scripts/source/wbc_roster.xlsx', 'scripts/source/legends.json',
                      'scripts/gen_player_js.py', 'data/players.json']) {
    const bytes = fs.readFileSync(new URL('../' + file, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), lock[file],
      file + ' changed. Run python3 scripts/gen_player_js.py and commit the generated files.');
  }
});

test('the game keeps every curated legend, jersey and skill in source order', () => {
  const legends = JSON.parse(read('scripts/source/legends.json'));
  const generated = JSON.parse(read('data/players.json')).filter(p => p.rar === 'x');
  assert.deepEqual(generated, legends);
  assert.equal(legends.length, nations.length * 3);
  for (const nation of nations) {
    for (const p of ctx.getNationLegends(nation)) {
      assert.match(p.jersey, /^[0-9]{1,2}$/);
      assert.equal(ctx.setupNumber(p), ' #' + p.jersey);
      assert.equal(p.skills.length, 3);
    }
  }
});

test('career cards preserve save identity without claiming a WBC appearance', () => {
  const ryu = ctx.getNationLegends(nations.find(n => n.id === 'kr')).find(p => p.name === '柳賢振 [2013 傳奇]');
  assert.equal(ctx.setupNumber(ryu), ' #99');
  assert.equal(ctx.cardSeasonLabel(ryu), '經典 2013');
  assert.equal(ctx.cardSeasonLabel({year: 2013}), 'WBC 2013');
});
