const test = require('node:test');
const assert = require('node:assert/strict');

const { draw } = require('./gacha.js');

const BASE_PLAYERS = [
  { id: 'hero', name: 'Hero', year: 2026, nat: 'A', rar: 'h', ovr: 96 },
  { id: 'legend', name: 'Legend', year: 2026, nat: 'A', rar: 'l', ovr: 88 },
  { id: 'rare', name: 'Rare', year: 2026, nat: 'A', rar: 'r', ovr: 78 },
  { id: 'common', name: 'Common', year: 2026, nat: 'A', rar: 'c', ovr: 68 },
  { id: 'retro', name: 'Retro [2006 Legend]', year: 2006, nat: 'A', rar: 'x', ovr: 99 },
];

const BASE_PACK = {
  id: 'std',
  rates: { h: 3, l: 9, r: 28, c: 60 },
  pity: 90,
  softPity: 75,
  softStep: 6,
  tenGuarantee: 'r',
  up: null,
};

function rngSequence(...values) {
  let index = 0;
  return () => values[index++] ?? 0;
}

test('draw follows every configured rarity boundary', () => {
  const samples = [
    [0.02, 'h'],
    [0.08, 'l'],
    [0.25, 'r'],
    [0.75, 'c'],
  ];

  for (const [roll, rarity] of samples) {
    const result = draw({
      pack: BASE_PACK,
      players: BASE_PLAYERS,
      count: 1,
      pity: 0,
      rng: rngSequence(roll, 0),
    });
    assert.equal(result.cards[0].rar, rarity);
  }
});

test('a ten-pull applies the pack tenGuarantee rarity to the final result', () => {
  const rolls = Array.from({ length: 10 }, () => [0.99, 0]).flat();
  const result = draw({
    pack: { ...BASE_PACK, id: 'legend', tenGuarantee: 'l' },
    players: BASE_PLAYERS,
    count: 10,
    pity: 0,
    rng: rngSequence(...rolls, 0),
  });

  assert.deepEqual(result.cards.map(card => card.rar), [
    'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'l',
  ]);
  assert.equal(result.pity, 10);
});

test('soft pity raises the top-rarity rate and hard pity guarantees then resets it', () => {
  const beforeSoftPity = draw({
    pack: BASE_PACK,
    players: BASE_PLAYERS,
    pity: 73,
    rng: rngSequence(0.08, 0),
  });
  assert.equal(beforeSoftPity.cards[0].rar, 'l');
  assert.equal(beforeSoftPity.pity, 74);

  const atSoftPity = draw({
    pack: BASE_PACK,
    players: BASE_PLAYERS,
    pity: 74,
    rng: rngSequence(0.08, 0),
  });
  assert.equal(atSoftPity.cards[0].rar, 'h');
  assert.equal(atSoftPity.pity, 0);

  const atHardPity = draw({
    pack: BASE_PACK,
    players: BASE_PLAYERS,
    pity: 89,
    rng: rngSequence(0.99, 0),
  });
  assert.equal(atHardPity.cards[0].rar, 'h');
  assert.equal(atHardPity.pity, 0);
});

test('retro pity targets an OVR 99 RETRO card rather than HERO', () => {
  const retroPlayers = [
    ...BASE_PLAYERS.slice(0, -1),
    { id: 'retro-98', name: 'Retro 98', year: 2009, nat: 'A', rar: 'x', ovr: 98 },
    BASE_PLAYERS.at(-1),
  ];
  const retroPack = {
    ...BASE_PACK,
    id: 'retro',
    rates: { h: 2, l: 8, r: 26, c: 54, x: 10 },
    pity: 50,
    softPity: 35,
    softStep: 10,
    tenGuarantee: 'l',
  };

  const soft = draw({
    pack: retroPack,
    players: retroPlayers,
    pity: 34,
    rng: rngSequence(0.15, 0),
  });
  assert.equal(soft.cards[0].rar, 'x');
  assert.equal(soft.cards[0].ovr, 99);
  assert.equal(soft.pity, 0);

  const hard = draw({
    pack: retroPack,
    players: retroPlayers,
    pity: 49,
    rng: rngSequence(0.99, 0),
  });
  assert.equal(hard.cards[0].rar, 'x');
  assert.equal(hard.cards[0].ovr, 99);
  assert.equal(hard.pity, 0);
});

test('UP applies to matching non-HERO rarities and respects an exact year selector', () => {
  const nonHeroPlayers = [
    { id: 'other-r', name: 'Other Rare', year: 2026, nat: '🇹🇼', rar: 'r', ovr: 76 },
    { id: 'gulin', name: '古林睿煬', year: 2026, nat: '🇹🇼', rar: 'r', ovr: 78 },
  ];
  const nonHero = draw({
    pack: {
      ...BASE_PACK,
      id: 'taiwan',
      rates: { h: 0, l: 0, r: 100, c: 0 },
      up: { name: '古林睿煬', upBonus: 100 },
    },
    players: nonHeroPlayers,
    rng: rngSequence(0, 0, 0),
  });
  assert.equal(nonHero.cards[0].id, 'gulin');

  const sameNameDifferentYears = [
    { id: 'ohtani-2026', name: '大谷翔平', year: 2026, nat: '🇯🇵', rar: 'h', ovr: 98 },
    { id: 'ohtani-2023', name: '大谷翔平', year: 2023, nat: '🇯🇵', rar: 'h', ovr: 94 },
  ];
  const exactYear = draw({
    pack: {
      ...BASE_PACK,
      id: 'limit',
      rates: { h: 100, l: 0, r: 0, c: 0 },
      up: { name: '大谷翔平 [2023]', upBonus: 100 },
    },
    players: sameNameDifferentYears,
    rng: rngSequence(0, 0, 0),
  });
  assert.equal(exactYear.cards[0].id, 'ohtani-2023');
});

test('themed packs keep their player eligibility without changing configured rarity rates', () => {
  const players = [
    { id: 'tw-r', name: 'Taiwan Rare', year: 2026, nat: '🇹🇼', rar: 'r', ovr: 77 },
    { id: 'jp-r', name: 'Japan Rare', year: 2026, nat: '🇯🇵', rar: 'r', ovr: 78 },
    { id: 've-r', name: 'Venezuela Rare', year: 2026, nat: '🇻🇪', rar: 'r', ovr: 79 },
  ];
  const pack = {
    ...BASE_PACK,
    id: 'limit',
    rates: { h: 0, l: 0, r: 100, c: 0 },
  };

  const result = draw({ pack, players, rng: rngSequence(0, 0) });

  assert.equal(result.cards[0].id, 'jp-r');
});
