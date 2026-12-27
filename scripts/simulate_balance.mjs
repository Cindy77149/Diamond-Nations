// 比賽平衡模擬：8 國 × 每國三位傳奇的起始陣容，輪流打 2026 年各隊。
// 用法：node scripts/simulate_balance.mjs [每個陣容場數=400] [專案目錄=目前專案]
// 比較改前、改後時，用 git worktree 取出舊版，把它的目錄當第二個參數。
// 輪值與疲勞會跨場累積；不要每場重設，否則等於王牌天天先發，會誤判國家強弱。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const games = Number(process.argv[2]) || 400;
const root = path.resolve(process.argv[3] || path.join(import.meta.dirname, '..'));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const data = name => JSON.parse(read('data/' + name + '.json'));
const noop = () => {};
const element = () => ({
  style: { setProperty: noop }, dataset: {}, innerHTML: '', textContent: '',
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, replaceChildren: noop,
  remove: noop, focus: noop, closest: () => null, querySelector: element, querySelectorAll: () => [],
});
const { eras, plays } = data('eras');
const { coaches, coachTypes } = data('coaches');
// 直接放到全域執行：在 vm 沙盒裡每次讀全域變數都很慢，會慢上數十倍。
const globals = {
  GAMES: games, RAW_ALL_PLAYERS: data('players'), RAW_NATIONS: data('nations'), PACKS: data('packs'),
  ALL_COACHES: coaches, COACH_TYPES: coachTypes, WBC_ERAS: eras, OPPS: eras.at(-1).teams, PLAYS: plays,
  document: {
    getElementById: element, querySelector: element, querySelectorAll: () => [], createElement: element,
    createDocumentFragment: element, body: element(), addEventListener: noop,
  },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop, requestAnimationFrame: noop,
  addEventListener: noop, uiIcon: () => '', uiIconFromToken: () => '', navigator: {}, window: globalThis,
};
for (const [name, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
}
for (const file of ['players-data.js', 'nations-data.js', 'game/core.js', 'game/home.js', 'game/team.js',
  'game/gacha.js', 'game/app.js', 'game/match.js']) vm.runInThisContext(read(file), { filename: file });

const result = vm.runInThisContext(`(() => {
  let seed = 20261223;
  Math.random = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  addGameLog = (title, cls) => { if (cls !== 'sys') gs.lastPlay = { title, cls }; };
  updateGameUI = updateFormula = autoSave = hideTactics = setGameControls = () => {};
  endGame = () => { gs.done = true; };
  const rivals = WBC_ERAS.find(era => era.year === 2026).teams;
  const nations = {}, total = { games: 0, wins: 0, runs: 0, allowed: 0, shutouts: 0 };
  for (const nation of NATIONS) {
    let wins = 0, played = 0;
    const opponents = rivals.filter(team => team.flag !== nation.flag); // 不跟自己國家打
    for (const legend of getNationLegends(nation)) {
      collection = getNationStarterPlayers(nation.id, legend.name).map(card => ({ ...card }));
      myNation = nation.id;
      autoSetLineup(collection);
      GameState.pitching = { next: 0, fatigue: {}, last: [] };
      for (let i = 0; i < GAMES; i++) {
        gs = null;
        matchCount = i; // 和遊戲一樣輪流先攻、後攻
        // 錯開順序，避免每位先發總是遇到同一隊
        startGame({ ...opponents[(i + Math.floor(i / opponents.length)) % opponents.length], era: 2026 });
        if (!gs) throw new Error('無法開賽：' + nation.id + ' / ' + legend.name);
        for (let n = 0; !gs.done && n < 3000; n++) simNext();
        applyPitchingFatigue(gs);
        const [mine, theirs] = gs.scores;
        played++;
        wins += mine > theirs;
        total.runs += mine;
        total.allowed += theirs;
        total.shutouts += mine > theirs && theirs === 0;
      }
    }
    nations[nation.id] = +(100 * wins / played).toFixed(1);
    total.games += played;
    total.wins += wins;
  }
  const rate = total.wins / total.games;
  return JSON.stringify({
    games: total.games, winPct: +(100 * rate).toFixed(1),
    marginOfError95: +(196 * Math.sqrt(rate * (1 - rate) / total.games)).toFixed(1),
    runs: +(total.runs / total.games).toFixed(2), allowed: +(total.allowed / total.games).toFixed(2),
    shutoutWinPct: +(100 * total.shutouts / total.games).toFixed(1), nations,
  });
})()`);
console.log(result);
