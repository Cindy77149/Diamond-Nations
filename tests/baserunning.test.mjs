import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const MATCH = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'game/match.js'), 'utf8');
const LOGIC = MATCH.slice(MATCH.indexOf('const EXTRA_BASE='), MATCH.indexOf('function resolveSacrificeBunt('));
const run = (name, speed = 70) => ({ name, speed });

function hit(bases, onBase, { roll = 0, outs = 0, running = false } = {}) {
  const math = Object.create(Math, { random: { value: () => roll } });
  const context = { Math: math, gs: { bases: onBase, outs } };
  vm.runInNewContext(LOGIC + ';result=advanceOnHit(' + bases + ',{name:"B"},' + running + ');', context);
  return {
    scored: context.result.scored,
    hustle: Array.from(context.result.hustle),
    bases: Array.from(context.gs.bases, r => r?.name ?? null),
  };
}
function chance(kind, speed, outs = 0) {
  const context = { gs: { outs }, runner: { speed } };
  return vm.runInNewContext(LOGIC + ';extraBaseChance("' + kind + '",runner)', context);
}

test('singles can score the runner from second and send the runner from first to third', () => {
  assert.deepEqual(hit(1, [run('F'), run('S'), run('T')]), { scored: 2, hustle: ['S'], bases: ['B', null, 'F'] });
  assert.deepEqual(hit(1, [run('F'), run('S'), run('T')], { roll: .99 }), { scored: 1, hustle: [], bases: ['B', 'F', 'S'] });
});

test('doubles always score second and third, and may score first', () => {
  assert.deepEqual(hit(2, [run('F'), run('S'), run('T')]), { scored: 3, hustle: ['F'], bases: [null, 'B', null] });
  assert.deepEqual(hit(2, [run('F'), run('S'), run('T')], { roll: .99 }), { scored: 2, hustle: [], bases: [null, 'B', 'F'] });
  assert.deepEqual(hit(3, [run('F'), run('S'), run('T')], { roll: .99 }), { scored: 3, hustle: [], bases: [null, null, 'B'] });
});

test('no runner is ever lost or duplicated', () => {
  for (const bases of [1, 2, 3]) for (let mask = 0; mask < 8; mask++) for (let roll = 0; roll < 1; roll += .05) {
    const before = ['F', 'S', 'T'].map((name, i) => mask >> i & 1 ? run(name) : null);
    const count = before.filter(Boolean).length;
    const after = hit(bases, before, { roll });
    const left = after.bases.filter(Boolean);
    assert.equal(after.scored + left.length, count + 1);
    assert.equal(new Set(left).size, left.length);
  }
});

test('speed and two outs raise the chance within limits', () => {
  for (const kind of ['secondHome', 'firstThird', 'firstHome']) {
    assert.ok(chance(kind, 90) > chance(kind, 70) && chance(kind, 70) > chance(kind, 50));
    assert.ok(chance(kind, 70, 2) > chance(kind, 70, 1));
    assert.ok(chance(kind, 0) >= .05 && chance(kind, 200, 2) <= .95);
  }
});

test('hit-and-run sends the runner from first without a roll, unless blocked', () => {
  const sent = { roll: .99, running: true };
  assert.deepEqual(hit(1, [run('F'), null, null], sent).bases, ['B', null, 'F']);
  assert.deepEqual(hit(2, [run('F'), null, null], sent), { scored: 1, hustle: ['F'], bases: [null, 'B', null] });
  assert.deepEqual(hit(1, [run('F'), run('S'), null], sent).bases, ['B', 'F', 'S']);
});
