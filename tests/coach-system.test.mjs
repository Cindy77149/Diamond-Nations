import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadCoachLogic({ coaches, levels = {}, equipped = {} }) {
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');
  const start = app.indexOf('const COACH_BONUS_PER_LEVEL');
  const end = app.indexOf('function hasCoachOwned', start);
  assert.ok(start >= 0 && end > start, 'coach logic block must be present');
  const context = {
    coachLevels: { ...levels },
    equippedCoaches: { ...equipped },
    COACH_MAP: new Map(coaches.map(coach => [coach.id, coach])),
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end), context, { filename: 'coach-logic.js' });
  return context;
}

function loadCore() {
  const stored = new Map();
  const context = {
    console,
    NATIONS: [],
    ALL_PLAYERS: [],
    packPity: {},
    pullHistory: [],
    myScouts: [],
    getOvr: () => 0,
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
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'game/core.js'), 'utf8'), context, { filename: 'core.js' });
  return context;
}

test('coach upgrades derive level and bonus without mutating catalog data', () => {
  const coach = Object.freeze({ id: 'bat1', type: 'bat', lv: 1, maxLv: 5, bonus: '+4% 打擊率' });
  const context = loadCoachLogic({ coaches: [coach] });

  assert.equal(vm.runInContext('getCoachLevel(COACH_MAP.get("bat1"))', context), 1);
  assert.equal(vm.runInContext('setCoachLevel(COACH_MAP.get("bat1"), 3)', context), 3);
  assert.equal(vm.runInContext('getCoachBonusValue(COACH_MAP.get("bat1"))', context), 8);
  assert.equal(vm.runInContext('getCoachBonusLabel(COACH_MAP.get("bat1"))', context), '+8% 打擊率');
  assert.deepEqual(coach, { id: 'bat1', type: 'bat', lv: 1, maxLv: 5, bonus: '+4% 打擊率' });
});

test('all six equipped coach types expose their effective match bonus', () => {
  const coaches = [
    { id: 'bat', type: 'bat', lv: 1, maxLv: 5, bonus: '+4% 打擊' },
    { id: 'pit', type: 'pit', lv: 1, maxLv: 5, bonus: '-5% 安打' },
    { id: 'def', type: 'def', lv: 1, maxLv: 5, bonus: '+6% 守備' },
    { id: 'fit', type: 'fit', lv: 1, maxLv: 5, bonus: '-7% 疲勞' },
    { id: 'psy', type: 'psy', lv: 1, maxLv: 5, bonus: '+8% 心理' },
    { id: 'mgr', type: 'mgr', lv: 1, maxLv: 5, bonus: '+9% 調度' },
  ];
  const equipped = Object.fromEntries(coaches.map(coach => [coach.type, coach.id]));
  const context = loadCoachLogic({ coaches, equipped, levels: { bat: 2 } });
  const bonuses = JSON.parse(vm.runInContext('JSON.stringify(getCoachBonus())', context));

  assert.deepEqual(bonuses, {
    batBonus: 6,
    pitBonus: 5,
    defBonus: 6,
    fitBonus: 7,
    psyBonus: 8,
    mgrBonus: 9,
  });
  assert.equal(vm.runInContext('applyCoachRating(80, 10)', context), 88);
  assert.equal(vm.runInContext('applyCoachRating(95, 26)', context), 99, 'simulation ratings must share the preview cap');
  assert.equal(vm.runInContext('getCoachStaminaCost(5, 20)', context), 4);
});

test('coach levels round-trip through v6 saves and old v6 saves remain compatible', () => {
  const context = loadCore();
  const saved = vm.runInContext('syncFromState(); coachLevels={bat1:3,pit1:2}; buildSaveable()', context);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.coachLevels)), { bat1: 3, pit1: 2 });

  vm.runInContext('restoreSave({_ver:"v6",ownedCoaches:["bat1"],equippedCoaches:{bat:"bat1"}})', context);
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(coachLevels)', context)), {});

  vm.runInContext('restoreSave({_ver:"v6",coachLevels:{bat1:"4.8",bad:null}})', context);
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(coachLevels)', context)), { bat1: 4 });
});

test('match simulation consumes every coach bonus in its intended system', () => {
  const match = fs.readFileSync(path.join(ROOT, 'game/match.js'), 'utf8');

  assert.match(match, /batBonus\+mgrBonus/);
  assert.match(match, /pitBonus\+mgrBonus/);
  assert.match(match, /coachBonuses\?\.defBonus/);
  assert.match(match, /coachBonuses\?\.fitBonus/);
  assert.match(match, /coachBonuses\?\.psyBonus/);
  assert.match(match, /getCoachStaminaCost/);
  assert.match(match, /formatCoachBonusSummary/);
});

test('every coach has a portrait and none repeat within a type', () => {
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');
  const start = app.indexOf('const COACH_FACE_CROP');
  const context = vm.createContext({});
  vm.runInContext(app.slice(start, app.indexOf('function coachFaceHTML', start)), context);
  const { crop, faces } = JSON.parse(vm.runInContext('JSON.stringify({crop:COACH_FACE_CROP,faces:COACH_FACES})', context));
  const { coaches } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/coaches.json'), 'utf8'));
  const seen = new Set();
  for (const coach of coaches) {
    const face = faces[coach.id];
    assert.ok(crop[face], `${coach.id} needs a portrait`);
    assert.ok(fs.existsSync(path.join(ROOT, `icons/players/${face}.webp`)), `${face} art must exist`);
    assert.ok(!seen.has(coach.type + face), `${coach.id} repeats a face`);
    seen.add(coach.type + face);
  }
});

test('every scout has their own portrait that no coach uses', () => {
  const app = fs.readFileSync(path.join(ROOT, 'game/app.js'), 'utf8');
  const start = app.indexOf('const COACH_FACE_CROP');
  const context = vm.createContext({});
  vm.runInContext(app.slice(start, app.indexOf('function coachFaceHTML', start)), context);
  const { crop, coaches, scouts } = JSON.parse(vm.runInContext('JSON.stringify({crop:COACH_FACE_CROP,coaches:Object.values(COACH_FACES),scouts:SCOUT_FACES})', context));
  const ids = [...app.slice(app.indexOf('const SCOUT_DEFS='), app.indexOf('const SCOUT_REGIONS=')).matchAll(/\{id:'(\w+)'/g)].map(m => m[1]);
  assert.deepEqual(Object.keys(scouts), ids);
  assert.equal(new Set(Object.values(scouts)).size, ids.length);
  for (const face of Object.values(scouts)) {
    assert.ok(crop[face] && fs.existsSync(path.join(ROOT, `icons/players/${face}.webp`)), `${face} art must exist`);
    assert.ok(!coaches.includes(face), `${face} is already a coach`);
  }
});
