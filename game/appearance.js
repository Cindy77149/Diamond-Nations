/* ============================================================
   Diamond Nations — game/appearance.js
   球員外觀自訂器：球衣款／姿勢／髮型／髮色／頭飾／眼部配件／臉部造型／頸部配件／色調／氣場／背號
   純資料與渲染工具，支援瀏覽器全域與 Node 測試環境
   ============================================================ */
(function (root) {
  const SUPPORTED_TEAMS = ['tw', 'jp', 'us', 'kr', 'do', 've', 'cu', 'pr'];
  const VARIANT_TO_SUFFIX = { a: '', b: '_b', c: '_c' };
  const LEFT_FACING_SPRITES = new Set([
    'jp_catcher_c',
    'tw_infielder_c',
    'tw_outfielder',
  ]);
  const FRONT_FACING_SPRITES = new Set([
    'cu_catcher_b',
    'jp_catcher_b',
    'pr_catcher_b',
    'tw_catcher_b',
  ]);

  const PLAYER_LOOK_OPTIONS = {
    hair: [
      { id: '', label: '預設' },
      { id: 'spiky', label: '刺蝟瀏海' },
      { id: 'curtain', label: '韓系中分' },
      { id: 'flow', label: '飄逸長髮' },
      { id: 'mullet', label: '熱血狼尾' },
      { id: 'dreads', label: '雷鬼髒辮' },
      { id: 'ponytail', label: '動感馬尾' },
      { id: 'curly', label: '蓬鬆捲髮' },
    ],
    hairColor: [
      { id: '', label: '深棕黑', swatch: '#271e19' },
      { id: 'blonde', label: '耀眼金', swatch: '#f2c144' },
      { id: 'silver', label: '白金銀', swatch: '#d7e0ee' },
      { id: 'brown', label: '焦糖棕', swatch: '#925329' },
      { id: 'red', label: '烈焰紅', swatch: '#d6332c' },
      { id: 'blue', label: '電光藍', swatch: '#2b6ef3' },
      { id: 'mint', label: '薄荷綠', swatch: '#22c55e' },
      { id: 'pink', label: '櫻花粉', swatch: '#ec6ca8' },
    ],
    headgear: [
      { id: '', label: '無' },
      { id: 'headband', label: '運動頭帶' },
      { id: 'bandana', label: '熱血頭巾' },
      { id: 'cap_goggles', label: '帽上風鏡' },
      { id: 'crown', label: '王者金冠' },
      { id: 'earring', label: '炫金耳環' },
    ],
    eyewear: [
      { id: '', label: '無' },
      { id: 'sport', label: '運動風鏡' },
      { id: 'aviator', label: '經典墨鏡' },
      { id: 'glasses', label: '運動眼鏡' },
      { id: 'visor', label: '銀光護目' },
      { id: 'pink_shades', label: '粉紅反光' },
      { id: 'eyepatch', label: '霸氣眼罩' },
    ],
    face: [
      { id: '', label: '無' },
      { id: 'eyeblack', label: '雙道眼黑' },
      { id: 'eyeblack_cross', label: '十字眼黑' },
      { id: 'bandaid', label: '熱血OK繃' },
      { id: 'bubblegum', label: '吹泡泡糖' },
      { id: 'scar', label: '熱血疤痕' },
      { id: 'star_paint', label: '星徽彩繪' },
      { id: 'goatee', label: '山羊鬍' },
      { id: 'beard', label: '落腮鬍' },
      { id: 'mustache', label: '復古八字鬍' },
    ],
    neck: [
      { id: '', label: '無' },
      { id: 'power_neck', label: '能量項圈' },
      { id: 'gold_chain', label: '王者金鍊' },
      { id: 'silver_chain', label: '冰銀粗鍊' },
      { id: 'turtleneck', label: '機能高領' },
    ],
    variant: [
      { id: '', label: '預設款' },
      { id: 'a', label: 'A 主場款' },
      { id: 'b', label: 'B 客場款' },
      { id: 'c', label: 'C 特別款' },
    ],
    pose: [
      { id: '', label: '預設守位' },
      { id: 'pitcher', label: '投球' },
      { id: 'batter', label: '打擊' },
      { id: 'catcher', label: '捕手' },
      { id: 'infielder', label: '內野' },
      { id: 'outfielder', label: '外野' },
    ],
    tone: [
      { id: '', label: '原色' },
      { id: 'warm', label: '陽光古銅' },
      { id: 'cool', label: '賽場冷光' },
      { id: 'vintage', label: '懷舊復古' },
      { id: 'vivid', label: '鮮明漫畫' },
      { id: 'neon', label: '夜賽霓虹' },
    ],
    aura: [
      { id: '', label: '預設' },
      { id: 'gold', label: '王者金光' },
      { id: 'flame', label: '熱血燃燒' },
      { id: 'lightning', label: '閃電覺醒' },
      { id: 'sakura', label: '櫻吹雪' },
      { id: 'emerald', label: '翡翠疾風' },
      { id: 'frost', label: '冰霜極光' },
    ],
  };

  const HAIR_PALETTES = {
    '': { base: '#271e19', shade: '#17110e', hi: '#544238', stroke: '#120d0a' },
    blonde: { base: '#f2c144', shade: '#c48d1a', hi: '#fff1a8', stroke: '#4d3206' },
    silver: { base: '#d7e0ee', shade: '#99aac4', hi: '#ffffff', stroke: '#314057' },
    brown: { base: '#8f4f27', shade: '#5e2f14', hi: '#c98552', stroke: '#2c1508' },
    red: { base: '#d6332c', shade: '#8f1b17', hi: '#ff8a80', stroke: '#3c0b09' },
    blue: { base: '#2b6ef3', shade: '#1844a6', hi: '#8ab8ff', stroke: '#0c2052' },
    mint: { base: '#22c55e', shade: '#15803d', hi: '#9ef5bc', stroke: '#0b3a1d' },
    pink: { base: '#ec6ca8', shade: '#b53b75', hi: '#ffc0de', stroke: '#4c1430' },
  };

  const LOOK_KEYS = Object.keys(PLAYER_LOOK_OPTIONS);

  const VALID_SETS = Object.fromEntries(
    Object.entries(PLAYER_LOOK_OPTIONS).map(([k, list]) => [k, new Set(list.map(o => o.id).filter(Boolean))])
  );

  // Per-sprite detected eye-pair anchors [ex, ey, ew, fh, tiltDeg] on the unified 384x480 sprite canvas
  const FACE_ANCHORS = {
    cu_batter:[0.595,0.367,0.19,0.133,-0.4], cu_batter_b:[0.422,0.357,0.197,0.158,-12.8], cu_batter_c:[0.59,0.372,0.211,0.146,1.9],
    cu_catcher:[0.52,0.391,0.195,0.138,1.5], cu_catcher_b:[0.499,0.424,0.216,0.165,-0.1], cu_catcher_c:[0.499,0.387,0.195,0.158,1.8],
    cu_infielder:[0.583,0.388,0.214,0.154,2.5], cu_infielder_b:[0.643,0.346,0.193,0.171,10.3], cu_infielder_c:[0.549,0.387,0.214,0.146,-0.1],
    cu_outfielder:[0.643,0.341,0.198,0.175,8.5], cu_outfielder_b:[0.514,0.33,0.206,0.161,-9.0], cu_outfielder_c:[0.531,0.371,0.193,0.158,-0.2],
    cu_pitcher:[0.651,0.345,0.193,0.162,9.7], cu_pitcher_b:[0.585,0.341,0.195,0.158,2.1], cu_pitcher_c:[0.562,0.362,0.203,0.162,0.9],
    do_batter:[0.595,0.366,0.19,0.133,-0.4], do_batter_b:[0.436,0.356,0.185,0.146,-11.4], do_batter_c:[0.578,0.374,0.208,0.15,1.8],
    do_catcher:[0.52,0.39,0.195,0.138,1.9], do_catcher_b:[0.565,0.414,0.193,0.133,1.2], do_catcher_c:[0.518,0.384,0.193,0.15,2.1],
    do_infielder:[0.583,0.386,0.214,0.158,2.5], do_infielder_b:[0.645,0.344,0.195,0.175,9.3], do_infielder_c:[0.565,0.398,0.224,0.158,0.1],
    do_outfielder:[0.645,0.343,0.195,0.179,9.9], do_outfielder_b:[0.491,0.343,0.195,0.152,-7.6], do_outfielder_c:[0.53,0.386,0.19,0.158,-0.8],
    do_pitcher:[0.65,0.345,0.195,0.171,10.0], do_pitcher_b:[0.579,0.339,0.19,0.15,2.5], do_pitcher_c:[0.565,0.36,0.208,0.158,0.8],
    jp_batter:[0.596,0.367,0.191,0.138,0.6], jp_batter_b:[0.417,0.362,0.197,0.154,-10.4], jp_batter_c:[0.59,0.365,0.19,0.142,-0.5],
    jp_catcher:[0.52,0.389,0.195,0.146,1.8], jp_catcher_b:[0.504,0.422,0.221,0.142,0.0], jp_catcher_c:[0.496,0.381,0.19,0.138,2.2],
    jp_infielder:[0.583,0.387,0.214,0.154,2.6], jp_infielder_b:[0.651,0.346,0.193,0.167,9.6], jp_infielder_c:[0.56,0.395,0.219,0.15,1.2],
    jp_outfielder:[0.566,0.343,0.195,0.167,5.5], jp_outfielder_b:[0.495,0.348,0.188,0.147,-8.1], jp_outfielder_c:[0.561,0.356,0.195,0.158,-1.1],
    jp_pitcher:[0.651,0.346,0.193,0.175,9.5], jp_pitcher_b:[0.577,0.341,0.19,0.162,2.9], jp_pitcher_c:[0.579,0.372,0.216,0.162,2.8],
    kr_batter:[0.594,0.367,0.193,0.133,0.6], kr_batter_b:[0.406,0.362,0.191,0.137,-5.3], kr_batter_c:[0.591,0.37,0.219,0.154,2.2],
    kr_catcher:[0.52,0.389,0.195,0.146,2.2], kr_catcher_b:[0.533,0.413,0.195,0.163,0.5], kr_catcher_c:[0.539,0.386,0.198,0.158,1.7],
    kr_infielder:[0.582,0.387,0.216,0.154,2.6], kr_infielder_b:[0.646,0.345,0.193,0.175,9.6], kr_infielder_c:[0.583,0.399,0.224,0.158,1.8],
    kr_outfielder:[0.65,0.342,0.195,0.175,9.4], kr_outfielder_b:[0.49,0.341,0.193,0.151,-8.0], kr_outfielder_c:[0.556,0.41,0.19,0.15,0.4],
    kr_pitcher:[0.651,0.345,0.193,0.171,9.3], kr_pitcher_b:[0.581,0.344,0.198,0.158,1.8], kr_pitcher_c:[0.534,0.358,0.203,0.162,1.4],
    pr_batter:[0.611,0.368,0.159,0.138,-2.8], pr_batter_b:[0.422,0.358,0.197,0.154,-13.0], pr_batter_c:[0.585,0.375,0.2,0.15,-2.0],
    pr_catcher:[0.518,0.389,0.198,0.142,1.5], pr_catcher_b:[0.499,0.423,0.215,0.165,-0.3], pr_catcher_c:[0.51,0.385,0.198,0.15,1.7],
    pr_infielder:[0.583,0.388,0.214,0.154,2.5], pr_infielder_b:[0.65,0.345,0.195,0.171,9.2], pr_infielder_c:[0.572,0.395,0.221,0.162,1.5],
    pr_outfielder:[0.643,0.34,0.193,0.167,7.7], pr_outfielder_b:[0.499,0.341,0.195,0.152,-8.8], pr_outfielder_c:[0.543,0.368,0.206,0.158,0.1],
    pr_pitcher:[0.65,0.346,0.195,0.167,9.3], pr_pitcher_b:[0.586,0.342,0.198,0.158,1.6], pr_pitcher_c:[0.552,0.358,0.208,0.167,2.4],
    tw_batter:[0.595,0.365,0.19,0.133,0.4], tw_batter_b:[0.388,0.341,0.187,0.158,-14.0], tw_batter_c:[0.587,0.362,0.201,0.142,-0.1],
    tw_catcher:[0.52,0.39,0.195,0.15,2.0], tw_catcher_b:[0.465,0.392,0.211,0.158,-1.0], tw_catcher_c:[0.543,0.377,0.185,0.129,-5.3],
    tw_infielder:[0.583,0.387,0.214,0.154,2.3], tw_infielder_b:[0.505,0.361,0.208,0.146,-1.9], tw_infielder_c:[0.342,0.427,0.185,0.125,-5.1],
    tw_outfielder:[0.388,0.314,0.167,0.138,-8.3], tw_outfielder_b:[0.513,0.342,0.193,0.179,-2.9], tw_outfielder_c:[0.533,0.402,0.19,0.142,-1.1],
    tw_pitcher:[0.65,0.345,0.195,0.171,9.7], tw_pitcher_b:[0.595,0.323,0.185,0.138,0.6], tw_pitcher_c:[0.624,0.367,0.211,0.154,-1.9],
    us_batter:[0.595,0.366,0.19,0.133,0.1], us_batter_b:[0.477,0.405,0.188,0.142,-8.3], us_batter_c:[0.594,0.372,0.215,0.162,2.1],
    us_catcher:[0.52,0.39,0.195,0.15,2.0], us_catcher_b:[0.526,0.404,0.197,0.146,-6.4], us_catcher_c:[0.522,0.386,0.195,0.158,2.7],
    us_infielder:[0.583,0.386,0.214,0.154,2.4], us_infielder_b:[0.646,0.345,0.193,0.175,9.5], us_infielder_c:[0.6,0.4,0.216,0.15,2.4],
    us_outfielder:[0.645,0.343,0.195,0.171,9.6], us_outfielder_b:[0.503,0.341,0.193,0.151,-8.2], us_outfielder_c:[0.536,0.372,0.203,0.162,0.1],
    us_pitcher:[0.651,0.345,0.193,0.175,9.7], us_pitcher_b:[0.577,0.344,0.195,0.171,3.0], us_pitcher_c:[0.538,0.366,0.206,0.167,1.7],
    ve_batter:[0.595,0.366,0.19,0.138,-0.1], ve_batter_b:[0.418,0.354,0.191,0.149,-11.3], ve_batter_c:[0.585,0.368,0.216,0.146,2.1],
    ve_catcher:[0.52,0.39,0.195,0.138,1.8], ve_catcher_b:[0.547,0.417,0.193,0.133,0.9], ve_catcher_c:[0.507,0.385,0.195,0.15,3.0],
    ve_infielder:[0.583,0.387,0.214,0.154,2.3], ve_infielder_b:[0.645,0.346,0.195,0.152,9.6], ve_infielder_c:[0.553,0.391,0.216,0.154,1.5],
    ve_outfielder:[0.65,0.343,0.195,0.175,10.2], ve_outfielder_b:[0.512,0.343,0.195,0.152,-8.1], ve_outfielder_c:[0.522,0.367,0.195,0.158,-0.8],
    ve_pitcher:[0.646,0.345,0.188,0.167,9.4], ve_pitcher_b:[0.572,0.34,0.169,0.142,2.3], ve_pitcher_c:[0.592,0.365,0.206,0.161,0.7]
  };

  // Per-sprite measured cap/helmet crown top [capCx, capTopY] on the 384x480 sprite canvas
  const CAP_TOPS = {
    cu_batter:[0.561,0.152], cu_batter_b:[0.387,0.152], cu_batter_c:[0.552,0.15], cu_catcher:[0.485,0.171],
    cu_catcher_b:[0.499,0.192], cu_catcher_c:[0.464,0.165], cu_infielder:[0.544,0.171], cu_infielder_b:[0.608,0.15],
    cu_infielder_c:[0.51,0.169], cu_outfielder:[0.607,0.146], cu_outfielder_b:[0.477,0.148], cu_outfielder_c:[0.496,0.183],
    cu_pitcher:[0.616,0.15], cu_pitcher_b:[0.55,0.144], cu_pitcher_c:[0.525,0.15], do_batter:[0.561,0.15],
    do_batter_b:[0.403,0.163], do_batter_c:[0.541,0.156], do_catcher:[0.485,0.169], do_catcher_b:[0.53,0.194],
    do_catcher_c:[0.483,0.163], do_infielder:[0.544,0.169], do_infielder_b:[0.61,0.148], do_infielder_c:[0.525,0.169],
    do_outfielder:[0.61,0.146], do_outfielder_b:[0.456,0.165], do_outfielder_c:[0.496,0.192], do_pitcher:[0.615,0.15],
    do_pitcher_b:[0.545,0.144], do_pitcher_c:[0.528,0.148], jp_batter:[0.562,0.152], jp_batter_b:[0.382,0.154],
    jp_batter_c:[0.556,0.15], jp_catcher:[0.485,0.167], jp_catcher_b:[0.504,0.185], jp_catcher_c:[0.53,0.173],
    jp_infielder:[0.544,0.169], jp_infielder_b:[0.616,0.15], jp_infielder_c:[0.521,0.167], jp_outfielder:[0.531,0.144],
    jp_outfielder_b:[0.461,0.175], jp_outfielder_c:[0.526,0.158], jp_pitcher:[0.616,0.148], jp_pitcher_b:[0.543,0.144],
    jp_pitcher_c:[0.54,0.15], kr_batter:[0.559,0.152], kr_batter_b:[0.372,0.154], kr_batter_c:[0.552,0.148],
    kr_catcher:[0.485,0.167], kr_catcher_b:[0.498,0.19], kr_catcher_c:[0.503,0.163], kr_infielder:[0.543,0.169],
    kr_infielder_b:[0.611,0.148], kr_infielder_c:[0.543,0.169], kr_outfielder:[0.615,0.144], kr_outfielder_b:[0.455,0.171],
    kr_outfielder_c:[0.522,0.217], kr_pitcher:[0.616,0.15], kr_pitcher_b:[0.545,0.144], kr_pitcher_c:[0.497,0.148],
    pr_batter:[0.582,0.156], pr_batter_b:[0.387,0.152], pr_batter_c:[0.549,0.152], pr_catcher:[0.482,0.171],
    pr_catcher_b:[0.499,0.192], pr_catcher_c:[0.474,0.165], pr_infielder:[0.544,0.169], pr_infielder_b:[0.615,0.15],
    pr_infielder_c:[0.532,0.169], pr_outfielder:[0.608,0.144], pr_outfielder_b:[0.464,0.165], pr_outfielder_c:[0.506,0.158],
    pr_pitcher:[0.615,0.15], pr_pitcher_b:[0.55,0.144], pr_pitcher_c:[0.515,0.15], tw_batter:[0.561,0.152],
    tw_batter_b:[0.354,0.154], tw_batter_c:[0.551,0.148], tw_catcher:[0.485,0.169], tw_catcher_b:[0.465,0.194],
    tw_catcher_c:[0.51,0.171], tw_infielder:[0.544,0.169], tw_infielder_b:[0.468,0.15], tw_infielder_c:[0.375,0.231],
    tw_outfielder:[0.418,0.146], tw_outfielder_b:[0.478,0.173], tw_outfielder_c:[0.499,0.212], tw_pitcher:[0.615,0.148],
    tw_pitcher_b:[0.562,0.144], tw_pitcher_c:[0.586,0.152], us_batter:[0.561,0.152], us_batter_b:[0.443,0.206],
    us_batter_c:[0.555,0.148], us_catcher:[0.485,0.169], us_catcher_b:[0.491,0.192], us_catcher_c:[0.487,0.165],
    us_infielder:[0.544,0.169], us_infielder_b:[0.611,0.15], us_infielder_c:[0.561,0.171], us_outfielder:[0.61,0.144],
    us_outfielder_b:[0.468,0.163], us_outfielder_c:[0.499,0.16], us_pitcher:[0.616,0.15], us_pitcher_b:[0.542,0.146],
    us_pitcher_c:[0.501,0.158], ve_batter:[0.561,0.152], ve_batter_b:[0.384,0.152], ve_batter_c:[0.546,0.148],
    ve_catcher:[0.485,0.169], ve_catcher_b:[0.512,0.192], ve_catcher_c:[0.472,0.165], ve_infielder:[0.544,0.169],
    ve_infielder_b:[0.61,0.15], ve_infielder_c:[0.514,0.169], ve_outfielder:[0.615,0.146], ve_outfielder_b:[0.477,0.173],
    ve_outfielder_c:[0.487,0.183], ve_pitcher:[0.612,0.15], ve_pitcher_b:[0.542,0.144], ve_pitcher_c:[0.555,0.156]
  };

  const TONE_FILTERS = {
    warm: 'sepia(0.16) saturate(1.18) brightness(0.98) contrast(1.04)',
    cool: 'hue-rotate(-8deg) saturate(1.08) brightness(1.03) contrast(1.04)',
    vintage: 'sepia(0.32) contrast(1.06) brightness(0.97) saturate(0.88)',
    vivid: 'saturate(1.26) contrast(1.08)',
    neon: 'contrast(1.12) saturate(1.34) hue-rotate(-14deg) brightness(1.04)',
  };

  function normalizeJerseyNumber(raw) {
    if (raw === null || raw === undefined) return '';
    const digits = String(raw).replace(/[^0-9]/g, '').slice(0, 2);
    if (!digits) return '';
    return digits;
  }

  function normalizePlayerLook(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const clean = {};
    for (const key of LOOK_KEYS) {
      const val = typeof raw[key] === 'string' ? raw[key].trim() : '';
      if (val && VALID_SETS[key].has(val)) clean[key] = val;
    }
    const num = normalizeJerseyNumber(raw.num);
    if (num) clean.num = num;
    return Object.keys(clean).length ? clean : null;
  }

  function sanitizePlayerLooksMap(rawMap) {
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
    const out = {};
    for (const [playerKey, look] of Object.entries(rawMap)) {
      if (!playerKey || typeof playerKey !== 'string') continue;
      const clean = normalizePlayerLook(look);
      if (clean) out[playerKey] = clean;
    }
    return out;
  }

  function getDefaultVariantIndex(team, cleanPlayerName) {
    const name = String(cleanPlayerName || '').trim().normalize('NFC');
    if (!name) return 0;
    let hash = 2166136673;
    for (const ch of team + '|' + name) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619);
    return (hash >>> 0) % 3;
  }

  function resolvePlayerPoseInfo(player, look, deps) {
    const d = deps || {};
    const posList = typeof d.posArr === 'function' ? d.posArr(player) : (Array.isArray(player?.pos) ? player.pos : []);
    const isPit = typeof d.isPitcher === 'function' ? d.isPitcher(player) : Boolean(player?.pit);
    const nations = Array.isArray(d.nations) ? d.nations : [];
    const team = nations.find(n => n.flag === player?.nat)?.id || null;

    let defaultRole = 'batter';
    if (posList.includes('C')) defaultRole = 'catcher';
    else if (isPit) defaultRole = 'pitcher';
    else if (posList.some(pos => ['OF', 'LF', 'CF', 'RF'].includes(pos))) defaultRole = 'outfielder';
    else if (posList.some(pos => ['1B', '2B', '3B', 'SS', 'INF'].includes(pos))) defaultRole = 'infielder';

    const cleanLook = normalizePlayerLook(look);
    const role = cleanLook?.pose || defaultRole;

    if (team && SUPPORTED_TEAMS.includes(team)) {
      const nameStr = typeof d.cleanName === 'function' ? d.cleanName(player?.name || '') : String(player?.name || '');
      const defaultVar = ['a', 'b', 'c'][getDefaultVariantIndex(team, nameStr)];
      const variant = cleanLook?.variant || defaultVar;
      const suffix = VARIANT_TO_SUFFIX[variant] ?? '';
      const spriteKey = team + '_' + role + suffix;
      return {
        src: 'icons/players/' + spriteKey + '.webp',
        spriteKey,
        team,
        role,
        defaultRole,
        variant,
        defaultVar,
      };
    }
    return {
      src: 'icons/pose_' + role + '.png',
      spriteKey: null,
      team: null,
      role,
      defaultRole,
      variant: 'a',
      defaultVar: 'a',
    };
  }

  function r1(n) {
    return Math.round(n * 10) / 10;
  }

  let _svgUid = 0;

  function getHeadGeometry(spriteKey) {
    const anchor = (spriteKey && FACE_ANCHORS[spriteKey]) || [0.51, 0.37, 0.19, 0.15, 0];
    const cx = anchor[0] * 384;
    const eyeY = anchor[1] * 480;
    const ew = anchor[2] * 384;
    const fh = anchor[3] * 480;
    const tilt = anchor[4] || 0;
    const isFront = Boolean(spriteKey && FRONT_FACING_SPRITES.has(spriteKey));
    const dir = isFront ? 0 : (spriteKey && LEFT_FACING_SPRITES.has(spriteKey) ? -1 : 1);
    const capInfo = spriteKey && CAP_TOPS[spriteKey];
    const capCx = capInfo ? capInfo[0] * 384 : cx - dir * ew * 0.18;
    const capTopY = capInfo ? capInfo[1] * 480 : eyeY - fh * 1.24;
    const brimY = eyeY - fh * 0.46;
    return {
      cx,
      eyeY,
      ew,
      fh,
      tilt,
      dir,
      isFront,
      capCx,
      capTopY,
      brimY,
      noseY: eyeY + fh * 0.20,
      cheekY: eyeY + fh * 0.28,
      mouthY: eyeY + fh * 0.44,
      chinY: eyeY + fh * 0.68,
      neckY: eyeY + fh * 0.74,
      halfW: ew * 0.56,
      earX: cx - (dir || 1) * ew * 0.72,
      earY: eyeY + fh * 0.22,
      neckX: cx - dir * ew * 0.10,
    };
  }

  function getHairPalette(hairColor) {
    return HAIR_PALETTES[hairColor || ''] || HAIR_PALETTES[''];
  }

  // Layer rendered BEHIND the character sprite (z-index: 0) for back hair & trailing ribbons
  function buildBackOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook) return '';
    const hair = cleanLook.hair || '';
    const headgear = cleanLook.headgear || '';
    if (!hair && headgear !== 'headband' && headgear !== 'bandana') return '';

    const g = getHeadGeometry(spriteKey);
    const { cx, eyeY, ew, fh, tilt, dir, isFront } = g;
    const pal = getHairPalette(cleanLook.hairColor);
    const layers = [];
    const hy = k => r1(eyeY + fh * k);

    // Build back-hair shapes on one side (side = +1 extends left, side = -1 extends right)
    const addBackHairForSide = side => {
      const bx = k => r1(cx - side * ew * k);
      if (hair === 'flow') {
        layers.push(
          `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.5" stroke-linejoin="round">` +
          `<path d="M${bx(0.48)} ${hy(-0.24)} C${bx(1.12)} ${hy(-0.16)} ${bx(1.38)} ${hy(0.30)} ${bx(1.28)} ${hy(0.80)} C${bx(1.12)} ${hy(0.72)} ${bx(1.00)} ${hy(0.92)} ${bx(0.80)} ${hy(0.98)} C${bx(0.78)} ${hy(0.78)} ${bx(0.58)} ${hy(0.88)} ${bx(0.42)} ${hy(0.86)} L${bx(0.34)} ${hy(0.28)} Z"/>` +
          `<path d="M${bx(0.60)} ${hy(0.18)} C${bx(1.02)} ${hy(0.22)} ${bx(1.16)} ${hy(0.58)} ${bx(1.04)} ${hy(0.84)}" fill="none" stroke="${pal.hi}" stroke-width="2.3" stroke-linecap="round" opacity="0.65"/>` +
          `</g>`
        );
      } else if (hair === 'mullet') {
        layers.push(
          `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.4" stroke-linejoin="round">` +
          `<path d="M${bx(0.48)} ${hy(-0.12)} L${bx(1.26)} ${hy(-0.02)} L${bx(1.06)} ${hy(0.22)} L${bx(1.38)} ${hy(0.38)} L${bx(1.10)} ${hy(0.54)} L${bx(1.26)} ${hy(0.78)} L${bx(0.92)} ${hy(0.74)} L${bx(0.82)} ${hy(0.96)} L${bx(0.54)} ${hy(0.78)} L${bx(0.34)} ${hy(0.56)} Z"/>` +
          `<path d="M${bx(0.70)} ${hy(0.14)} L${bx(1.18)} ${hy(0.34)} M${bx(0.70)} ${hy(0.40)} L${bx(1.10)} ${hy(0.68)}" fill="none" stroke="${pal.hi}" stroke-width="2.1" stroke-linecap="round" opacity="0.65"/>` +
          `</g>`
        );
      } else if (hair === 'dreads') {
        const strands = isFront
          ? [
              { k0: 0.64, k1: 1.18, y0: 0.04, y1: 0.56 },
              { k0: 0.58, k1: 1.22, y0: 0.18, y1: 0.78 },
              { k0: 0.50, k1: 1.04, y0: 0.30, y1: 0.94 },
            ]
          : [
              { k0: 0.70, k1: 1.32, y0: -0.02, y1: 0.54 },
              { k0: 0.64, k1: 1.38, y0: 0.10, y1: 0.78 },
              { k0: 0.56, k1: 1.20, y0: 0.22, y1: 0.94 },
              { k0: 0.46, k1: 0.94, y0: 0.34, y1: 1.00 },
            ];
        const sw = Math.max(7.2, ew * 0.12);
        const parts = strands.map((s, idx) => {
          const x0 = bx(s.k0), y0 = hy(s.y0);
          const x1 = bx(s.k1), y1 = hy(s.y1);
          const mx = r1((Number(x0) + Number(x1)) / 2 - side * 4);
          const my = r1((Number(y0) + Number(y1)) / 2 + 4);
          const beadX = r1(Number(x0) + (Number(x1) - Number(x0)) * 0.76);
          const beadY = r1(Number(y0) + (Number(y1) - Number(y0)) * 0.76);
          const bead = idx % 2 === 0
            ? `<circle cx="${beadX}" cy="${beadY}" r="${r1(sw * 0.46)}" fill="#f2c144" stroke="#6a4508" stroke-width="1.3"/>`
            : '';
          return (
            `<path d="M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}" fill="none" stroke="${pal.stroke}" stroke-width="${r1(sw + 3.8)}" stroke-linecap="round"/>` +
            `<path d="M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}" fill="none" stroke="${pal.base}" stroke-width="${r1(sw)}" stroke-linecap="round"/>` +
            `<path d="M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}" fill="none" stroke="${pal.hi}" stroke-width="${r1(sw * 0.24)}" stroke-dasharray="3 6" stroke-linecap="round" opacity="0.65"/>` +
            bead
          );
        });
        layers.push(`<g>${parts.join('')}</g>`);
      } else if (hair === 'ponytail') {
        layers.push(
          `<g>` +
          `<path d="M${bx(0.74)} ${hy(-0.08)} C${bx(1.30)} ${hy(-0.32)} ${bx(1.66)} ${hy(0.08)} ${bx(1.48)} ${hy(0.68)} C${bx(1.32)} ${hy(0.54)} ${bx(1.18)} ${hy(0.70)} ${bx(1.02)} ${hy(0.80)} C${bx(1.10)} ${hy(0.44)} ${bx(1.00)} ${hy(0.18)} ${bx(0.70)} ${hy(0.14)} Z" fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.5" stroke-linejoin="round"/>` +
          `<path d="M${bx(0.90)} ${hy(-0.04)} C${bx(1.32)} ${hy(-0.14)} ${bx(1.46)} ${hy(0.22)} ${bx(1.30)} ${hy(0.54)}" fill="none" stroke="${pal.hi}" stroke-width="2.5" stroke-linecap="round" opacity="0.72"/>` +
          `<rect x="${r1(Number(bx(0.84)) - 4.5)}" y="${r1(Number(hy(-0.06)) - 6)}" width="9" height="13" rx="4" fill="#e11d48" stroke="#4c0519" stroke-width="1.6"/>` +
          `</g>`
        );
      } else if (hair === 'curly') {
        const puffs = isFront
          ? [[0.84, 0.00, 0.21], [0.98, 0.24, 0.22], [0.92, 0.50, 0.20]]
          : [[0.88, -0.06, 0.23], [1.08, 0.14, 0.24], [1.10, 0.40, 0.23], [0.92, 0.62, 0.22], [0.68, 0.74, 0.20]];
        const circles = puffs.map(([k, yk, rk]) => `<circle cx="${bx(k)}" cy="${hy(yk)}" r="${r1(ew * rk)}"/>`).join('');
        const hiArcs = puffs.slice(0, 3)
          .map(([k, yk, rk]) => `<circle cx="${bx(k + 0.04)}" cy="${hy(yk - 0.05)}" r="${r1(ew * rk * 0.40)}" fill="${pal.hi}" stroke="none" opacity="0.45"/>`)
          .join('');
        layers.push(`<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.4">${circles}${hiArcs}</g>`);
      }
    };

    if (hair) {
      if (isFront && hair !== 'ponytail') {
        addBackHairForSide(1);
        addBackHairForSide(-1);
      } else {
        addBackHairForSide(dir || 1);
      }
    }

    // Trailing tails behind head for headband / bandana
    if (headgear === 'headband' || headgear === 'bandana') {
      const fill = headgear === 'bandana' ? '#dc2626' : '#f8fafc';
      const trim = headgear === 'bandana' ? '#7f1d1d' : '#1e293b';
      const stripe = headgear === 'bandana' ? '#fca5a5' : '#bdf469';
      const side = dir || 1;
      const bx = k => r1(cx - side * ew * k);
      layers.push(
        `<g stroke="${trim}" stroke-width="2" stroke-linejoin="round">` +
        `<path d="M${bx(0.74)} ${hy(-0.24)} Q${bx(1.26)} ${hy(-0.34)} ${bx(1.50)} ${hy(-0.08)} L${bx(1.36)} ${hy(0.08)} Q${bx(1.12)} ${hy(-0.14)} ${bx(0.72)} ${hy(-0.10)} Z" fill="${fill}"/>` +
        `<path d="M${bx(0.76)} ${hy(-0.12)} Q${bx(1.20)} ${hy(-0.04)} ${bx(1.42)} ${hy(0.26)} L${bx(1.22)} ${hy(0.34)} Q${bx(1.02)} ${hy(0.08)} ${bx(0.70)} ${hy(0.02)} Z" fill="${fill}"/>` +
        `<path d="M${bx(0.90)} ${hy(-0.18)} Q${bx(1.18)} ${hy(-0.18)} ${bx(1.38)} ${hy(-0.02)}" fill="none" stroke="${stripe}" stroke-width="2.1" stroke-linecap="round"/>` +
        `</g>`
      );
    }

    if (!layers.length) return '';
    const rotAttr = Math.abs(tilt) >= 0.4 ? ` transform="rotate(${r1(tilt)} ${r1(cx)} ${r1(eyeY)})"` : '';
    return `<svg class="pf-back-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false"><g${rotAttr}>${layers.join('')}</g></svg>`;
  }

  // Layer rendered IN FRONT of the character sprite (z-index: 2)
  function buildFaceOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook) return '';
    const hasFront = Boolean(
      cleanLook.eyewear ||
      cleanLook.face ||
      cleanLook.hair ||
      cleanLook.hairColor ||
      cleanLook.headgear ||
      cleanLook.neck
    );
    if (!hasFront) return '';

    const g = getHeadGeometry(spriteKey);
    const { cx, eyeY, ew, fh, tilt, dir, isFront, capCx, capTopY, brimY, noseY, cheekY, mouthY, chinY, neckY, halfW, earX, earY, neckX } = g;
    const pal = getHairPalette(cleanLook.hairColor);
    const sDir = dir || 1; // +1 for right/front, -1 for left
    const bx = k => r1(cx - sDir * ew * k);
    const fx = k => r1(cx + sDir * ew * k);

    const defs = [];
    const layers = [];
    const unrotatedLayers = [];

    // 1. Neck accessories (tight under chin so they don't spill onto crossing arms)
    if (cleanLook.neck === 'turtleneck') {
      const nw = ew * 0.36;
      const nh = Math.max(8, fh * 0.18);
      layers.push(
        `<g>` +
        `<path d="M${r1(neckX - nw)} ${r1(neckY - nh * 0.25)} Q${r1(neckX)} ${r1(neckY + nh * 0.18)} ${r1(neckX + nw)} ${r1(neckY - nh * 0.25)} L${r1(neckX + nw * 1.06)} ${r1(neckY + nh * 0.62)} Q${r1(neckX)} ${r1(neckY + nh * 0.96)} ${r1(neckX - nw * 1.06)} ${r1(neckY + nh * 0.62)} Z" fill="#182235" stroke="#0a0f1a" stroke-width="2.0" stroke-linejoin="round"/>` +
        `<path d="M${r1(neckX - nw * 0.72)} ${r1(neckY + nh * 0.18)} Q${r1(neckX)} ${r1(neckY + nh * 0.50)} ${r1(neckX + nw * 0.72)} ${r1(neckY + nh * 0.18)}" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>` +
        `</g>`
      );
    } else if (cleanLook.neck === 'power_neck') {
      const nw = ew * 0.37;
      const ny = neckY + fh * 0.02;
      layers.push(
        `<g>` +
        `<path d="M${r1(neckX - nw)} ${r1(ny - fh * 0.08)} Q${r1(neckX)} ${r1(ny + fh * 0.24)} ${r1(neckX + nw)} ${r1(ny - fh * 0.08)}" fill="none" stroke="#0f172a" stroke-width="6.4" stroke-linecap="round"/>` +
        `<path d="M${r1(neckX - nw)} ${r1(ny - fh * 0.08)} Q${r1(neckX)} ${r1(ny + fh * 0.24)} ${r1(neckX + nw)} ${r1(ny - fh * 0.08)}" fill="none" stroke="#ef4444" stroke-width="3.8" stroke-dasharray="4.5 4.5" stroke-linecap="round"/>` +
        `<path d="M${r1(neckX - nw)} ${r1(ny - fh * 0.08)} Q${r1(neckX)} ${r1(ny + fh * 0.24)} ${r1(neckX + nw)} ${r1(ny - fh * 0.08)}" fill="none" stroke="#f8fafc" stroke-width="1.8" stroke-dasharray="2.5 6.5" stroke-dashoffset="2.5" stroke-linecap="round"/>` +
        `<rect x="${r1(neckX - 4.5)}" y="${r1(ny + fh * 0.05)}" width="9" height="6" rx="2" fill="#d4a017" stroke="#4a3104" stroke-width="1.2"/>` +
        `</g>`
      );
    } else if (cleanLook.neck === 'gold_chain' || cleanLook.neck === 'silver_chain') {
      const isGold = cleanLook.neck === 'gold_chain';
      const cMain = isGold ? '#f5c542' : '#e2e8f0';
      const cHi = isGold ? '#fff4b8' : '#ffffff';
      const cDk = isGold ? '#6b4706' : '#334155';
      const nw = ew * 0.37;
      const ny = neckY + fh * 0.02;
      const px = r1(neckX + dir * ew * 0.03);
      const py = r1(ny + fh * 0.21);
      layers.push(
        `<g>` +
        `<path d="M${r1(neckX - nw)} ${r1(ny - fh * 0.08)} Q${r1(neckX)} ${r1(ny + fh * 0.30)} ${r1(neckX + nw)} ${r1(ny - fh * 0.08)}" fill="none" stroke="${cDk}" stroke-width="6.2" stroke-linecap="round"/>` +
        `<path d="M${r1(neckX - nw)} ${r1(ny - fh * 0.08)} Q${r1(neckX)} ${r1(ny + fh * 0.30)} ${r1(neckX + nw)} ${r1(ny - fh * 0.08)}" fill="none" stroke="${cMain}" stroke-width="3.8" stroke-dasharray="4 2.2" stroke-linecap="round"/>` +
        `<path d="M${r1(neckX - nw * 0.65)} ${r1(ny + fh * 0.02)} Q${r1(neckX)} ${r1(ny + fh * 0.24)} ${r1(neckX + nw * 0.65)} ${r1(ny + fh * 0.02)}" fill="none" stroke="${cHi}" stroke-width="1.4" stroke-dasharray="2.5 5.5" stroke-linecap="round" opacity="0.85"/>` +
        `<polygon points="${px},${r1(Number(py) - 5)} ${r1(Number(px) + 4.8)},${py} ${px},${r1(Number(py) + 6.5)} ${r1(Number(px) - 4.8)},${py}" fill="${cMain}" stroke="${cDk}" stroke-width="1.5" stroke-linejoin="round"/>` +
        `</g>`
      );
    }

    // 2. Front hair bangs & temple locks (kept strictly above the eyes so eyebrows/eyes stay crisp)
    const hairStyle = cleanLook.hair || (cleanLook.hairColor ? 'tint' : '');
    if (hairStyle === 'spiky') {
      layers.push(
        `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.1" stroke-linejoin="round">` +
        `<path d="M${bx(0.66)} ${r1(brimY - fh * 0.04)} L${bx(0.54)} ${r1(brimY + fh * 0.26)} L${bx(0.32)} ${r1(brimY + fh * 0.09)} L${bx(0.12)} ${r1(brimY + fh * 0.28)} L${fx(0.06)} ${r1(brimY + fh * 0.08)} L${fx(0.24)} ${r1(brimY + fh * 0.26)} L${fx(0.40)} ${r1(brimY + fh * 0.08)} L${fx(0.54)} ${r1(brimY + fh * 0.21)} L${fx(0.56)} ${r1(brimY - fh * 0.04)} Q${r1(cx)} ${r1(brimY - fh * 0.10)} ${bx(0.66)} ${r1(brimY - fh * 0.04)} Z"/>` +
        `<path d="M${bx(0.44)} ${r1(brimY + fh * 0.05)} L${bx(0.18)} ${r1(brimY + fh * 0.16)} M${fx(0.12)} ${r1(brimY + fh * 0.05)} L${fx(0.32)} ${r1(brimY + fh * 0.15)}" fill="none" stroke="${pal.hi}" stroke-width="1.9" stroke-linecap="round" opacity="0.72"/>` +
        `</g>`
      );
    } else if (hairStyle === 'curtain') {
      // Tapered parted curtain bangs that frame the temples WITHOUT covering the eyes
      layers.push(
        `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.0" stroke-linejoin="round">` +
        `<path d="M${r1(cx)} ${r1(brimY - fh * 0.06)} Q${bx(0.44)} ${r1(brimY - fh * 0.04)} ${bx(0.72)} ${r1(eyeY + fh * 0.14)} Q${bx(0.64)} ${r1(eyeY - fh * 0.10)} ${bx(0.42)} ${r1(brimY + fh * 0.14)} Q${bx(0.22)} ${r1(brimY + fh * 0.08)} ${r1(cx)} ${r1(brimY - fh * 0.06)} Z"/>` +
        `<path d="M${r1(cx)} ${r1(brimY - fh * 0.06)} Q${fx(0.38)} ${r1(brimY - fh * 0.04)} ${fx(0.62)} ${r1(eyeY + fh * 0.10)} Q${fx(0.56)} ${r1(eyeY - fh * 0.12)} ${fx(0.36)} ${r1(brimY + fh * 0.12)} Q${fx(0.18)} ${r1(brimY + fh * 0.06)} ${r1(cx)} ${r1(brimY - fh * 0.06)} Z"/>` +
        `<path d="M${bx(0.16)} ${r1(brimY + fh * 0.01)} Q${bx(0.42)} ${r1(brimY + fh * 0.04)} ${bx(0.60)} ${r1(eyeY - fh * 0.04)}" fill="none" stroke="${pal.hi}" stroke-width="1.9" stroke-linecap="round" opacity="0.7"/>` +
        `<path d="M${fx(0.14)} ${r1(brimY + fh * 0.01)} Q${fx(0.36)} ${r1(brimY + fh * 0.04)} ${fx(0.50)} ${r1(eyeY - fh * 0.06)}" fill="none" stroke="${pal.hi}" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>` +
        `</g>`
      );
    } else if (hairStyle === 'curly') {
      const topCurls = [
        [-0.48, 0.02, 0.135],
        [-0.24, 0.05, 0.145],
        [0.02, 0.04, 0.14],
        [0.28, 0.03, 0.135],
        [0.48, 0.01, 0.12],
      ];
      layers.push(
        `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.0">` +
        topCurls.map(([k, yk, rk]) => `<circle cx="${r1(cx + sDir * ew * k)}" cy="${r1(brimY + fh * yk)}" r="${r1(ew * rk)}"/>`).join('') +
        topCurls.slice(0, 4).map(([k, yk, rk]) => `<circle cx="${r1(cx + sDir * ew * k)}" cy="${r1(brimY + fh * (yk - 0.03))}" r="${r1(ew * rk * 0.40)}" fill="${pal.hi}" stroke="none" opacity="0.5"/>`).join('') +
        `</g>`
      );
    } else if (hairStyle === 'flow' || hairStyle === 'mullet' || hairStyle === 'dreads' || hairStyle === 'ponytail' || hairStyle === 'tint') {
      if (isFront) {
        layers.push(
          `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.0" stroke-linejoin="round">` +
          `<path d="M${r1(cx - ew * 0.62)} ${r1(brimY - fh * 0.05)} Q${r1(cx)} ${r1(brimY - fh * 0.08)} ${r1(cx + ew * 0.62)} ${r1(brimY - fh * 0.05)} L${r1(cx + ew * 0.56)} ${r1(brimY + fh * 0.14)} Q${r1(cx)} ${r1(brimY + fh * 0.06)} ${r1(cx - ew * 0.56)} ${r1(brimY + fh * 0.14)} Z"/>` +
          `</g>`
        );
      } else {
        layers.push(
          `<g fill="${pal.base}" stroke="${pal.stroke}" stroke-width="2.0" stroke-linejoin="round">` +
          `<path d="M${bx(0.68)} ${r1(brimY - fh * 0.05)} Q${bx(0.24)} ${r1(brimY - fh * 0.02)} ${fx(0.44)} ${r1(brimY + fh * 0.05)} Q${fx(0.16)} ${r1(brimY + fh * 0.12)} ${bx(0.10)} ${r1(brimY + fh * 0.07)} Q${bx(0.42)} ${r1(brimY + fh * 0.12)} ${bx(0.58)} ${r1(eyeY + fh * 0.16)} Q${bx(0.72)} ${r1(eyeY + fh * 0.02)} ${bx(0.68)} ${r1(brimY - fh * 0.05)} Z"/>` +
          `<path d="M${bx(0.50)} ${r1(brimY + fh * 0.02)} Q${bx(0.12)} ${r1(brimY + fh * 0.04)} ${fx(0.20)} ${r1(brimY + fh * 0.06)}" fill="none" stroke="${pal.hi}" stroke-width="1.9" stroke-linecap="round" opacity="0.68"/>` +
          `</g>`
        );
      }
    }

    // 3. Headgear layer (headband / bandana / cap goggles / crown / earring)
    if (cleanLook.headgear === 'headband' || cleanLook.headgear === 'bandana') {
      const isBand = cleanLook.headgear === 'bandana';
      const fill = isBand ? '#dc2626' : '#f8fafc';
      const trim = isBand ? '#7f1d1d' : '#1e293b';
      const stripe = isBand ? '#fecaca' : '#bdf469';
      const by = brimY + fh * 0.02;
      const bh = Math.max(7.5, fh * 0.135);
      layers.push(
        `<g>` +
        `<path d="M${bx(0.70)} ${r1(by - bh * 0.45)} Q${r1(cx)} ${r1(by - bh * 0.70)} ${fx(0.58)} ${r1(by - bh * 0.35)} L${fx(0.56)} ${r1(by + bh * 0.44)} Q${r1(cx)} ${r1(by + bh * 0.18)} ${bx(0.68)} ${r1(by + bh * 0.42)} Z" fill="${fill}" stroke="${trim}" stroke-width="2.0" stroke-linejoin="round"/>` +
        `<path d="M${bx(0.54)} ${r1(by - bh * 0.02)} Q${r1(cx)} ${r1(by - bh * 0.22)} ${fx(0.44)} ${r1(by + bh * 0.04)}" fill="none" stroke="${stripe}" stroke-width="2.2" stroke-linecap="round"/>` +
        `</g>`
      );
    } else if (cleanLook.headgear === 'cap_goggles') {
      const gid = 'pf-cg-' + (++_svgUid);
      const gy = capTopY + (brimY - capTopY) * 0.62;
      const gx = cx - dir * ew * 0.06;
      const gw = ew * 0.56;
      const gh = Math.max(10.5, fh * 0.21);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<path d="M${r1(gx - gw * 1.18)} ${r1(gy + gh * 0.1)} Q${r1(gx)} ${r1(gy - gh * 0.32)} ${r1(gx + gw * 1.05)} ${r1(gy + gh * 0.1)}" fill="none" stroke="#e2e8f0" stroke-width="3.8" stroke-linecap="round"/>` +
        `<path d="M${r1(gx - gw)} ${r1(gy - gh * 0.35)} Q${r1(gx)} ${r1(gy - gh * 0.70)} ${r1(gx + gw)} ${r1(gy - gh * 0.35)} L${r1(gx + gw * 0.90)} ${r1(gy + gh * 0.52)} Q${r1(gx + gw * 0.38)} ${r1(gy + gh * 0.74)} ${r1(gx + gw * 0.1)} ${r1(gy + gh * 0.30)} Q${r1(gx)} ${r1(gy + gh * 0.18)} ${r1(gx - gw * 0.1)} ${r1(gy + gh * 0.30)} Q${r1(gx - gw * 0.38)} ${r1(gy + gh * 0.74)} ${r1(gx - gw * 0.90)} ${r1(gy + gh * 0.52)} Z" fill="url(#${gid})" stroke="#f8fafc" stroke-width="2.5" stroke-linejoin="round"/>` +
        `<path d="M${r1(gx - gw * 0.56)} ${r1(gy - gh * 0.18)} L${r1(gx - gw * 0.28)} ${r1(gy + gh * 0.36)}" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" opacity="0.72"/>` +
        `<path d="M${r1(gx + gw * 0.24)} ${r1(gy - gh * 0.18)} L${r1(gx + gw * 0.48)} ${r1(gy + gh * 0.34)}" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.58"/>` +
        `</g>`
      );
    } else if (cleanLook.headgear === 'crown') {
      // Rendered in unrotated sprite canvas space directly on measured CAP_TOPS [capCx, capTopY]
      const gid = 'pf-cr-' + (++_svgUid);
      const kx = capCx;
      const ky = capTopY + 4;
      const cw = ew * 0.42;
      const ch = Math.max(17, fh * 0.34);
      const crownTilt = r1(tilt * 0.35 - dir * 5);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff099"/><stop offset="50%" stop-color="#f5bd27"/><stop offset="100%" stop-color="#b47506"/></linearGradient>`);
      unrotatedLayers.push(
        `<g transform="rotate(${crownTilt} ${r1(kx)} ${r1(ky)})">` +
        `<path d="M${r1(kx - cw)} ${r1(ky + ch * 0.16)} L${r1(kx - cw * 1.05)} ${r1(ky - ch * 0.56)} L${r1(kx - cw * 0.44)} ${r1(ky - ch * 0.16)} L${r1(kx)} ${r1(ky - ch * 0.80)} L${r1(kx + cw * 0.44)} ${r1(ky - ch * 0.16)} L${r1(kx + cw * 1.05)} ${r1(ky - ch * 0.56)} L${r1(kx + cw)} ${r1(ky + ch * 0.16)} Q${r1(kx)} ${r1(ky + ch * 0.30)} ${r1(kx - cw)} ${r1(ky + ch * 0.16)} Z" fill="url(#${gid})" stroke="#543304" stroke-width="2.3" stroke-linejoin="round"/>` +
        `<circle cx="${r1(kx)}" cy="${r1(ky - ch * 0.08)}" r="3.2" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.2"/>` +
        `<circle cx="${r1(kx - cw * 0.54)}" cy="${r1(ky + ch * 0.00)}" r="2.2" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1"/>` +
        `<circle cx="${r1(kx + cw * 0.54)}" cy="${r1(ky + ch * 0.00)}" r="2.2" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1"/>` +
        `</g>`
      );
    } else if (cleanLook.headgear === 'earring') {
      const renderEar = ex => (
        `<g>` +
        `<circle cx="${r1(ex)}" cy="${r1(earY)}" r="4.6" fill="none" stroke="#6b4405" stroke-width="3.8"/>` +
        `<circle cx="${r1(ex)}" cy="${r1(earY)}" r="4.6" fill="none" stroke="#f8cf48" stroke-width="2.1"/>` +
        `<path d="M${r1(ex)} ${r1(earY + 4.4)}v7M${r1(ex - 3.2)} ${r1(earY + 7.2)}h6.4" stroke="#f8cf48" stroke-width="2.0" stroke-linecap="round"/>` +
        `<circle cx="${r1(ex - 1.6)}" cy="${r1(earY - 1.6)}" r="1.2" fill="#ffffff" opacity="0.9"/>` +
        `</g>`
      );
      if (isFront) {
        layers.push(renderEar(cx - ew * 0.72) + renderEar(cx + ew * 0.72));
      } else {
        layers.push(renderEar(earX));
      }
    }

    // 4. Face layer (underneath eyewear; facial hair picks up hairColor with deeper tone for silver)
    const facialFill = cleanLook.hairColor === 'silver' ? '#98a6bb' : (cleanLook.hairColor ? pal.base : '#231914');
    const facialStroke = cleanLook.hairColor === 'silver' ? '#2c394d' : (cleanLook.hairColor ? pal.stroke : '#110b08');

    if (cleanLook.face === 'eyeblack') {
      const w = ew * 0.28;
      const h = Math.max(4.6, fh * 0.095);
      const dx = ew * 0.30;
      layers.push(
        `<g fill="#161820" opacity="0.92">` +
        `<rect x="${r1(cx - dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h * 0.45)}" transform="rotate(-6 ${r1(cx - dx)} ${r1(cheekY)})"/>` +
        `<rect x="${r1(cx + dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h * 0.45)}" transform="rotate(6 ${r1(cx + dx)} ${r1(cheekY)})"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'eyeblack_cross') {
      const w = ew * 0.28;
      const h = Math.max(5.5, fh * 0.105);
      const dx = ew * 0.30;
      const cLen = h * 0.58;
      layers.push(
        `<g>` +
        `<rect x="${r1(cx - dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="2.5" fill="#14171f"/>` +
        `<rect x="${r1(cx + dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="2.5" fill="#14171f"/>` +
        `<path d="M${r1(cx - dx - cLen)} ${r1(cheekY)}h${r1(cLen * 2)}M${r1(cx - dx)} ${r1(cheekY - cLen)}v${r1(cLen * 2)}M${r1(cx + dx - cLen)} ${r1(cheekY)}h${r1(cLen * 2)}M${r1(cx + dx)} ${r1(cheekY - cLen)}v${r1(cLen * 2)}" stroke="#e8edf7" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'bandaid') {
      const bw = ew * 0.42;
      const bh = Math.max(8, fh * 0.145);
      layers.push(
        `<g transform="rotate(-5 ${r1(cx)} ${r1(noseY)})">` +
        `<rect x="${r1(cx - bw / 2)}" y="${r1(noseY - bh / 2)}" width="${r1(bw)}" height="${r1(bh)}" rx="${r1(bh * 0.4)}" fill="#f3cfa3" stroke="#5a3820" stroke-width="1.8"/>` +
        `<rect x="${r1(cx - bw * 0.19)}" y="${r1(noseY - bh * 0.36)}" width="${r1(bw * 0.38)}" height="${r1(bh * 0.72)}" rx="1.5" fill="#fff0dc" opacity="0.85"/>` +
        `<circle cx="${r1(cx - bw * 0.33)}" cy="${r1(noseY)}" r="1.2" fill="#9a6e44"/>` +
        `<circle cx="${r1(cx + bw * 0.33)}" cy="${r1(noseY)}" r="1.2" fill="#9a6e44"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'bubblegum') {
      const gid = 'pf-bg-' + (++_svgUid);
      const bxG = cx + (isFront ? ew * 0.08 : dir * ew * 0.14);
      const byG = mouthY + fh * 0.06;
      const br = Math.max(11, ew * 0.185);
      defs.push(`<radialGradient id="${gid}" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffe4f2"/><stop offset="48%" stop-color="#ff85c0"/><stop offset="100%" stop-color="#db2777"/></radialGradient>`);
      layers.push(
        `<g>` +
        `<circle cx="${r1(bxG)}" cy="${r1(byG)}" r="${r1(br)}" fill="url(#${gid})" stroke="#831843" stroke-width="2.0" opacity="0.95"/>` +
        `<ellipse cx="${r1(bxG - br * 0.30)}" cy="${r1(byG - br * 0.30)}" rx="${r1(br * 0.28)}" ry="${r1(br * 0.16)}" transform="rotate(-30 ${r1(bxG - br * 0.30)} ${r1(byG - br * 0.30)})" fill="#ffffff" opacity="0.88"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'scar') {
      const sx = cx - sDir * ew * 0.34;
      const sy = cheekY + fh * 0.02;
      const sl = ew * 0.22;
      layers.push(
        `<g transform="rotate(${sDir * 16} ${r1(sx)} ${r1(sy)})">` +
        `<path d="M${r1(sx - sl * 0.5)} ${r1(sy)} L${r1(sx + sl * 0.5)} ${r1(sy)}" stroke="#7f1d1d" stroke-width="3.2" stroke-linecap="round"/>` +
        `<path d="M${r1(sx - sl * 0.45)} ${r1(sy)} L${r1(sx + sl * 0.45)} ${r1(sy)}" stroke="#ef8a8a" stroke-width="1.3" stroke-linecap="round"/>` +
        `<path d="M${r1(sx - sl * 0.24)} ${r1(sy - 3.2)}v6.4M${r1(sx)} ${r1(sy - 3.4)}v6.8M${r1(sx + sl * 0.24)} ${r1(sy - 3.2)}v6.4" stroke="#7f1d1d" stroke-width="1.5" stroke-linecap="round"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'star_paint') {
      const sx = cx - sDir * ew * 0.33;
      const sy = cheekY + fh * 0.03;
      const sr = Math.max(6.2, ew * 0.105);
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? sr : sr * 0.44;
        pts.push(`${r1(sx + Math.cos(ang) * rad)},${r1(sy + Math.sin(ang) * rad)}`);
      }
      layers.push(
        `<polygon points="${pts.join(' ')}" fill="#facc15" stroke="#854d0e" stroke-width="1.5" stroke-linejoin="round"/>`
      );
    } else if (cleanLook.face === 'goatee') {
      const gw = ew * 0.34;
      const mw = ew * 0.30;
      layers.push(
        `<g fill="${facialFill}" stroke="${facialStroke}" stroke-width="1.4" stroke-linejoin="round">` +
        `<path d="M${r1(cx - mw)} ${r1(mouthY - fh * 0.04)} Q${r1(cx)} ${r1(mouthY - fh * 0.14)} ${r1(cx + mw)} ${r1(mouthY - fh * 0.04)} Q${r1(cx)} ${r1(mouthY - fh * 0.01)} ${r1(cx - mw)} ${r1(mouthY - fh * 0.04)} Z"/>` +
        `<path d="M${r1(cx - gw * 0.62)} ${r1(mouthY + fh * 0.12)} Q${r1(cx)} ${r1(mouthY + fh * 0.04)} ${r1(cx + gw * 0.62)} ${r1(mouthY + fh * 0.12)} Q${r1(cx + gw * 0.45)} ${r1(chinY + fh * 0.08)} ${r1(cx)} ${r1(chinY + fh * 0.15)} Q${r1(cx - gw * 0.45)} ${r1(chinY + fh * 0.08)} ${r1(cx - gw * 0.62)} ${r1(mouthY + fh * 0.12)} Z"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'beard') {
      const bw = ew * 0.54;
      layers.push(
        `<g>` +
        `<path d="M${r1(cx - bw)} ${r1(cheekY + fh * 0.04)} Q${r1(cx - bw * 0.90)} ${r1(chinY + fh * 0.08)} ${r1(cx)} ${r1(chinY + fh * 0.18)} Q${r1(cx + bw * 0.90)} ${r1(chinY + fh * 0.08)} ${r1(cx + bw)} ${r1(cheekY + fh * 0.04)} Q${r1(cx + bw * 0.72)} ${r1(mouthY + fh * 0.04)} ${r1(cx + bw * 0.34)} ${r1(mouthY - fh * 0.02)} Q${r1(cx)} ${r1(mouthY - fh * 0.09)} ${r1(cx - bw * 0.34)} ${r1(mouthY - fh * 0.02)} Q${r1(cx - bw * 0.72)} ${r1(mouthY + fh * 0.04)} ${r1(cx - bw)} ${r1(cheekY + fh * 0.04)} Z" fill="${facialFill}" stroke="${facialStroke}" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M${r1(cx - bw * 0.32)} ${r1(mouthY + fh * 0.05)} Q${r1(cx)} ${r1(mouthY + fh * 0.11)} ${r1(cx + bw * 0.32)} ${r1(mouthY + fh * 0.05)}" fill="none" stroke="#f0c8a8" stroke-width="3.2" stroke-linecap="round" opacity="0.92"/>` +
        `<path d="M${r1(cx - bw * 0.30)} ${r1(chinY + fh * 0.02)} L${r1(cx - bw * 0.22)} ${r1(chinY + fh * 0.10)} M${r1(cx)} ${r1(chinY + fh * 0.04)} L${r1(cx)} ${r1(chinY + fh * 0.13)} M${r1(cx + bw * 0.30)} ${r1(chinY + fh * 0.02)} L${r1(cx + bw * 0.22)} ${r1(chinY + fh * 0.10)}" stroke="${facialStroke}" stroke-width="1.3" stroke-linecap="round" opacity="0.45"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'mustache') {
      const mw = ew * 0.44;
      const my = mouthY - fh * 0.04;
      layers.push(
        `<path d="M${r1(cx)} ${r1(my - fh * 0.04)} C${r1(cx - mw * 0.35)} ${r1(my - fh * 0.14)} ${r1(cx - mw * 0.85)} ${r1(my + fh * 0.06)} ${r1(cx - mw)} ${r1(my - fh * 0.03)} C${r1(cx - mw * 0.82)} ${r1(my + fh * 0.22)} ${r1(cx - mw * 0.28)} ${r1(my + fh * 0.14)} ${r1(cx)} ${r1(my + fh * 0.07)} C${r1(cx + mw * 0.28)} ${r1(my + fh * 0.14)} ${r1(cx + mw * 0.82)} ${r1(my + fh * 0.22)} ${r1(cx + mw)} ${r1(my - fh * 0.03)} C${r1(cx + mw * 0.85)} ${r1(my + fh * 0.06)} ${r1(cx + mw * 0.35)} ${r1(my - fh * 0.14)} ${r1(cx)} ${r1(my - fh * 0.04)} Z" fill="${facialFill}" stroke="${facialStroke}" stroke-width="1.8" stroke-linejoin="round"/>`
      );
    }

    // 5. Eyewear layer (sized directly from detected outer eye span ew & aligned to eyeY)
    if (cleanLook.eyewear === 'sport' || cleanLook.eyewear === 'pink_shades') {
      const isPink = cleanLook.eyewear === 'pink_shades';
      const gid = 'pf-gs-' + (++_svgUid);
      const sw = ew * 0.62;
      const sh = Math.max(10.5, fh * 0.22);
      const topY = eyeY - sh * 0.88;
      const botY = eyeY + sh * 0.96;
      defs.push(
        isPink
          ? `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#ec4899"/><stop offset="100%" stop-color="#a855f7"/></linearGradient>`
          : `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6b2b"/><stop offset="48%" stop-color="#ffbe2e"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient>`
      );
      layers.push(
        `<g>` +
        `<path d="M${r1(cx - sw)} ${r1(topY + 2.5)} Q${r1(cx)} ${r1(topY - 4.5)} ${r1(cx + sw)} ${r1(topY + 2.5)} L${r1(cx + sw * 0.92)} ${r1(botY - 2.5)} Q${r1(cx + sw * 0.45)} ${r1(botY + 4.5)} ${r1(cx + sw * 0.12)} ${r1(botY - 2)} Q${r1(cx)} ${r1(eyeY + 3)} ${r1(cx - sw * 0.12)} ${r1(botY - 2)} Q${r1(cx - sw * 0.45)} ${r1(botY + 4.5)} ${r1(cx - sw * 0.92)} ${r1(botY - 2.5)} Z" fill="url(#${gid})" stroke="${isPink ? '#ffffff' : '#141824'}" stroke-width="3.0" stroke-linejoin="round"/>` +
        `<path d="M${r1(cx - sw * 0.64)} ${r1(topY + 4)} L${r1(cx - sw * 0.34)} ${r1(botY - 3)}" stroke="#ffffff" stroke-width="3.0" stroke-linecap="round" opacity="0.68"/>` +
        `<path d="M${r1(cx + sw * 0.28)} ${r1(topY + 4)} L${r1(cx + sw * 0.54)} ${r1(botY - 3)}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.56"/>` +
        `</g>`
      );
    } else if (cleanLook.eyewear === 'aviator') {
      const lw = ew * 0.48;
      const lh = Math.max(15, fh * 0.34);
      const gap = ew * 0.08;
      const topY = eyeY - lh * 0.48;
      layers.push(
        `<g>` +
        `<line x1="${r1(cx - halfW * 1.05)}" y1="${r1(topY + 2)}" x2="${r1(cx + halfW * 1.05)}" y2="${r1(topY + 2)}" stroke="#181a22" stroke-width="2.8" stroke-linecap="round"/>` +
        `<rect x="${r1(cx - gap / 2 - lw)}" y="${r1(topY)}" width="${r1(lw)}" height="${r1(lh)}" rx="${r1(lh * 0.36)}" fill="#161a26" stroke="#d4a017" stroke-width="2.3"/>` +
        `<rect x="${r1(cx + gap / 2)}" y="${r1(topY)}" width="${r1(lw)}" height="${r1(lh)}" rx="${r1(lh * 0.36)}" fill="#161a26" stroke="#d4a017" stroke-width="2.3"/>` +
        `<path d="M${r1(cx - gap / 2 - lw * 0.72)} ${r1(topY + lh * 0.24)} L${r1(cx - gap / 2 - lw * 0.40)} ${r1(topY + lh * 0.62)}" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" opacity="0.5"/>` +
        `<path d="M${r1(cx + gap / 2 + lw * 0.22)} ${r1(topY + lh * 0.24)} L${r1(cx + gap / 2 + lw * 0.54)} ${r1(topY + lh * 0.62)}" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" opacity="0.5"/>` +
        `</g>`
      );
    } else if (cleanLook.eyewear === 'glasses') {
      const lw = ew * 0.47;
      const lh = Math.max(14, fh * 0.32);
      const gap = ew * 0.10;
      const topY = eyeY - lh * 0.50;
      layers.push(
        `<g>` +
        `<line x1="${r1(cx - gap / 2)}" y1="${r1(eyeY - 1)}" x2="${r1(cx + gap / 2)}" y2="${r1(eyeY - 1)}" stroke="#181c26" stroke-width="2.6"/>` +
        `<line x1="${r1(cx - halfW * 1.06)}" y1="${r1(eyeY - 2)}" x2="${r1(cx - gap / 2 - lw)}" y2="${r1(eyeY - 2)}" stroke="#181c26" stroke-width="2.4"/>` +
        `<line x1="${r1(cx + gap / 2 + lw)}" y1="${r1(eyeY - 2)}" x2="${r1(cx + halfW * 1.06)}" y2="${r1(eyeY - 2)}" stroke="#181c26" stroke-width="2.4"/>` +
        `<rect x="${r1(cx - gap / 2 - lw)}" y="${r1(topY)}" width="${r1(lw)}" height="${r1(lh)}" rx="4.5" fill="rgba(225,242,255,0.22)" stroke="#181c26" stroke-width="2.7"/>` +
        `<rect x="${r1(cx + gap / 2)}" y="${r1(topY)}" width="${r1(lw)}" height="${r1(lh)}" rx="4.5" fill="rgba(225,242,255,0.22)" stroke="#181c26" stroke-width="2.7"/>` +
        `<path d="M${r1(cx - gap / 2 - lw * 0.72)} ${r1(topY + 4)} L${r1(cx - gap / 2 - lw * 0.52)} ${r1(topY + lh - 5)}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65"/>` +
        `<path d="M${r1(cx + gap / 2 + lw * 0.22)} ${r1(topY + 4)} L${r1(cx + gap / 2 + lw * 0.42)} ${r1(topY + lh - 5)}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65"/>` +
        `</g>`
      );
    } else if (cleanLook.eyewear === 'visor') {
      const gid = 'pf-gv-' + (++_svgUid);
      const sw = ew * 0.63;
      const sh = Math.max(10, fh * 0.21);
      const topY = eyeY - sh * 0.85;
      const botY = eyeY + sh * 0.90;
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="45%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<path d="M${r1(cx - sw)} ${r1(topY + 2)} Q${r1(cx)} ${r1(topY - 4)} ${r1(cx + sw)} ${r1(topY + 2)} L${r1(cx + sw * 0.90)} ${r1(botY)} Q${r1(cx)} ${r1(botY + 4.5)} ${r1(cx - sw * 0.90)} ${r1(botY)} Z" fill="url(#${gid})" stroke="#0f172a" stroke-width="2.8" stroke-linejoin="round"/>` +
        `<path d="M${r1(cx - sw * 0.72)} ${r1(topY + 4)} L${r1(cx + sw * 0.52)} ${r1(topY + 4)}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.82"/>` +
        `</g>`
      );
    } else if (cleanLook.eyewear === 'eyepatch') {
      const px = cx - sDir * ew * 0.28;
      const pw = ew * 0.42;
      const ph = Math.max(13, fh * 0.30);
      layers.push(
        `<g>` +
        `<line x1="${bx(0.72)}" y1="${r1(eyeY - ph * 0.45)}" x2="${fx(0.56)}" y2="${r1(eyeY - ph * 0.16)}" stroke="#141720" stroke-width="2.8" stroke-linecap="round"/>` +
        `<rect x="${r1(px - pw / 2)}" y="${r1(eyeY - ph * 0.48)}" width="${r1(pw)}" height="${r1(ph)}" rx="${r1(ph * 0.44)}" fill="#161b26" stroke="#475569" stroke-width="2.1"/>` +
        `<path d="M${r1(px - pw * 0.22)} ${r1(eyeY - ph * 0.16)} L${r1(px + pw * 0.22)} ${r1(eyeY + ph * 0.16)}" stroke="#f8fafc" stroke-width="1.6" stroke-linecap="round" opacity="0.4"/>` +
        `</g>`
      );
    }

    if (!layers.length && !unrotatedLayers.length) return '';
    const defsTag = defs.length ? `<defs>${defs.join('')}</defs>` : '';
    const rotAttr = Math.abs(tilt) >= 0.4 ? ` transform="rotate(${r1(tilt)} ${r1(cx)} ${r1(eyeY)})"` : '';
    const rotGroup = layers.length ? `<g${rotAttr}>${layers.join('')}</g>` : '';
    return `<svg class="pf-face-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false">${defsTag}${rotGroup}${unrotatedLayers.join('')}</svg>`;
  }

  function getPlayerToneFilter(tone) {
    return (tone && TONE_FILTERS[tone]) || '';
  }

  function buildPlayerFigureHTML(src, spriteKey, look, options) {
    const opts = options || {};
    const cleanLook = normalizePlayerLook(look);
    const cls = ['player-figure', opts.className || ''];
    if (cleanLook?.aura) cls.push('pf-aura-' + cleanLook.aura);
    const toneFilter = getPlayerToneFilter(cleanLook?.tone);
    const imgStyle = toneFilter ? ` style="filter:${toneFilter}"` : '';
    const backSvg = buildBackOverlaySVG(spriteKey, cleanLook);
    const faceSvg = buildFaceOverlaySVG(spriteKey, cleanLook);
    const numBadge = (!opts.compact && cleanLook?.num)
      ? `<span class="pf-num" aria-hidden="true">#${cleanLook.num}</span>`
      : '';
    return `${numBadge}<div class="${cls.filter(Boolean).join(' ')}">${backSvg}<img src="${src}" alt="" draggable="false"${imgStyle}>${faceSvg}</div>`;
  }

  const api = {
    PLAYER_LOOK_OPTIONS,
    FACE_ANCHORS,
    normalizePlayerLook,
    sanitizePlayerLooksMap,
    resolvePlayerPoseInfo,
    buildBackOverlaySVG,
    buildFaceOverlaySVG,
    getPlayerToneFilter,
    buildPlayerFigureHTML,
  };

  Object.assign(root, api);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
