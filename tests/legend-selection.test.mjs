import assert from 'node:assert/strict';
import fs from 'node:fs';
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
