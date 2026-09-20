(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GachaEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RARITY_ORDER = ['h', 'x', 'l', 'r', 'c'];
  const RARITY_RANK = { c: 0, r: 1, l: 2, x: 3, h: 3 };

  function pickRarity(rates, rng) {
    const roll = rng() * 100;
    let boundary = 0;
    for (const rarity of RARITY_ORDER) {
      boundary += rates[rarity] || 0;
      if (roll < boundary) return rarity;
    }
    return 'c';
  }

  function matchesUpTarget(player, target, rarityPool) {
    if (rarityPool.some(candidate => candidate.name === target)) return player.name === target;
    const yearMatch = target.match(/^(.*?)\s+\[(\d{4})\]$/);
    return Boolean(
      yearMatch &&
      player.name === yearMatch[1].trim() &&
      Number(player.year) === Number(yearMatch[2])
    );
  }

  function pickPlayer(pack, pool, rng) {
    let candidates = pool;
    if (pack.up) {
      const targets = pack.up.name.split(' / ').map(value => value.trim());
      const upPool = pool.filter(player =>
        targets.some(target => matchesUpTarget(player, target, pool))
      );
      if (upPool.length && rng() * 100 < pack.up.upBonus) candidates = upPool;
    }
    return candidates[Math.floor(rng() * candidates.length)];
  }

  function playersForPack(pack, players) {
    if (pack.id === 'limit') {
      return players.filter(player => ['🇻🇪', '🇯🇵'].includes(player.nat));
    }
    if (pack.id === 'taiwan') return players.filter(player => player.nat === '🇹🇼');
    return players;
  }

  function draw({ pack, players, count = 1, pity = 0, rng = Math.random }) {
    const cards = [];
    let nextPity = pity;
    const topRarity = pack.id === 'retro' ? 'x' : 'h';
    const eligiblePlayers = playersForPack(pack, players);
    for (let index = 0; index < count; index += 1) {
      nextPity += 1;
      const rates = { ...pack.rates };
      if (nextPity >= pack.softPity) {
        rates[topRarity] = Math.min(100, (rates[topRarity] || 0) + (nextPity - pack.softPity + 1) * pack.softStep);
      }
      const rarity = nextPity >= pack.pity ? topRarity : pickRarity(rates, rng);
      const pool = eligiblePlayers.filter(player =>
        player.rar === rarity && (pack.id !== 'retro' || rarity !== 'x' || player.ovr === 99)
      );
      const card = pickPlayer(pack, pool, rng);
      cards.push({ ...card, _pityAt: nextPity });
      if (rarity === topRarity) nextPity = 0;
    }
    const guarantee = count === 10 ? pack.tenGuarantee : null;
    if (guarantee && !cards.some(card => RARITY_RANK[card.rar] >= RARITY_RANK[guarantee])) {
      const pool = eligiblePlayers.filter(player => player.rar === guarantee);
      const card = pickPlayer(pack, pool, rng);
      cards[cards.length - 1] = { ...card, _pityAt: cards[cards.length - 1]._pityAt };
    }
    return { cards, pity: nextPity };
  }

  return { draw };
});
