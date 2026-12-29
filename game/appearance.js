/* ============================================================
   Diamond Nations — game/appearance.js
   球員外觀自訂器：五官配件／頭飾頸飾／球衣姿勢／背景戰紋／腳底底座／氣場色調／背號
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
    'do_catcher_b',
    'jp_catcher_b',
    'kr_catcher_b',
    'pr_catcher_b',
    'tw_catcher_b',
    'us_catcher_b',
    've_catcher_b',
    'pose_catcher',
  ]);

  const PLAYER_LOOK_OPTIONS = {
    eyewear: [
      { id: '', label: '無' },
      { id: 'sport', label: '運動風鏡' },
      { id: 'aviator', label: '經典墨鏡' },
      { id: 'visor', label: '銀光護目' },
      { id: 'pink_shades', label: '粉紅反光' },
    ],
    face: [
      { id: '', label: '無' },
      { id: 'eyeblack', label: '雙道眼黑' },
    ],
    headgear: [
      { id: '', label: '無' },
      { id: 'crown', label: '王者金冠' },
      { id: 'halo', label: '傳奇光環' },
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
    backdrop: [
      { id: '', label: '無' },
      { id: 'diamond', label: '鑽石徽紋' },
      { id: 'speed_lines', label: '疾風衝擊' },
      { id: 'wings', label: '冠軍金翼' },
      { id: 'flame_ring', label: '烈焰鬥氣' },
      { id: 'lightning_arc', label: '雷霆電弧' },
      { id: 'stars', label: '明星星軌' },
    ],
    stage: [
      { id: '', label: '無' },
      { id: 'spotlight', label: '球場聚光' },
      { id: 'gold_ring', label: 'MVP 金環' },
      { id: 'fire_ring', label: '炎環底座' },
      { id: 'cyber_ring', label: '霓虹光環' },
      { id: 'diamond_plate', label: '本壘金座' },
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
    tone: [
      { id: '', label: '原色' },
      { id: 'warm', label: '陽光古銅' },
      { id: 'cool', label: '賽場冷光' },
      { id: 'vintage', label: '懷舊復古' },
      { id: 'vivid', label: '鮮明漫畫' },
      { id: 'neon', label: '夜賽霓虹' },
    ],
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
    warm: 'sepia(0.08) saturate(1.12) brightness(1.03) contrast(1.02)',
    cool: 'saturate(0.94) brightness(1.04) contrast(1.05) hue-rotate(-4deg)',
    vintage: 'sepia(0.2) saturate(0.96) contrast(1.06) brightness(1.01)',
    vivid: 'saturate(1.22) contrast(1.07)',
    neon: 'saturate(1.24) contrast(1.1) brightness(1.04)',
  };

  function normalizePlayerLook(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const clean = {};
    for (const key of LOOK_KEYS) {
      const val = typeof raw[key] === 'string' ? raw[key].trim() : '';
      if (val && VALID_SETS[key].has(val)) clean[key] = val;
    }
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
      spriteKey: 'pose_' + role,
      team: null,
      role,
      defaultRole,
      variant: 'a',
      defaultVar: 'a',
    };
  }

  const POSE_FALLBACK_ANCHORS = {
    pose_pitcher: [0.625, 0.352, 0.215, 0.165, 2.0],
    pose_batter: [0.525, 0.378, 0.205, 0.155, -4.0],
    pose_catcher: [0.500, 0.358, 0.210, 0.155, 0.0],
    pose_infielder: [0.595, 0.365, 0.215, 0.165, 2.0],
    pose_outfielder: [0.495, 0.355, 0.200, 0.155, -7.0],
  };
  const POSE_CAP_TOPS = {
    pose_pitcher: [0.568, 0.165],
    pose_batter: [0.455, 0.178],
    pose_catcher: [0.496, 0.164],
    pose_infielder: [0.545, 0.164],
    pose_outfielder: [0.430, 0.210],
  };

  function r1(n) {
    return Math.round(n * 10) / 10;
  }

  let _svgUid = 0;

  function getHeadGeometry(spriteKey) {
    const anchor = (spriteKey && (FACE_ANCHORS[spriteKey] || POSE_FALLBACK_ANCHORS[spriteKey])) || [0.51, 0.37, 0.19, 0.15, 0];
    const cx = anchor[0] * 384;
    const eyeY = anchor[1] * 480;
    const ew = anchor[2] * 384;
    const fh = anchor[3] * 480;
    const tilt = anchor[4] || 0;
    const isFront = Boolean(spriteKey && FRONT_FACING_SPRITES.has(spriteKey));
    const dir = isFront ? 0 : (spriteKey && LEFT_FACING_SPRITES.has(spriteKey) ? -1 : 1);
    const capInfo = spriteKey && (CAP_TOPS[spriteKey] || POSE_CAP_TOPS[spriteKey]);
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
      earY: eyeY + fh * 0.28,
      neckX: cx - dir * ew * 0.10,
    };
  }

  // Layer rendered BEHIND the full character sprite (z-index: 0) for full-body card backdrops & foot stage rings.
  // Never overlaps or fights with the sprite's pre-drawn cap/helmet or hair.
  function buildBackOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook) return '';
    const backdrop = cleanLook.backdrop || '';
    const stage = cleanLook.stage || '';
    if (!backdrop && !stage) return '';

    const uid = ++_svgUid;
    const id = name => `pf-${name}-${uid}`;
    const defs = [
      `<filter id="${id('glow')}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>`,
      `<filter id="${id('soft')}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4"/></filter>`,
    ];
    const glow = `filter="url(#${id('glow')})"`;
    const soft = `filter="url(#${id('soft')})"`;
    const layers = [];
    const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2, i)).join('');
    const pt = (cx, cy, r, a) => `${r1(cx + Math.cos(a) * r)},${r1(cy + Math.sin(a) * r)}`;
    const sparkle = (x, y, r, color) =>
      `<circle cx="${x}" cy="${y}" r="${r1(r * 1.3)}" fill="${color}" opacity="0.55" ${soft}/>` +
      `<path d="M${x} ${r1(y - r)} Q${r1(x + r * 0.16)} ${r1(y - r * 0.16)} ${r1(x + r)} ${y} Q${r1(x + r * 0.16)} ${r1(y + r * 0.16)} ${x} ${r1(y + r)} Q${r1(x - r * 0.16)} ${r1(y + r * 0.16)} ${r1(x - r)} ${y} Q${r1(x - r * 0.16)} ${r1(y - r * 0.16)} ${x} ${r1(y - r)} Z" fill="#fffbea"/>`;

    // 1. Backdrop behind the whole body: soft glow underlay + crisp gradient top layer, no dashed strokes
    if (backdrop === 'diamond') {
      defs.push(
        `<linearGradient id="${id('dg')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff1b8"/><stop offset="50%" stop-color="#e2b13c"/><stop offset="100%" stop-color="#9a6a12"/></linearGradient>`,
        `<radialGradient id="${id('df')}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#f7d774" stop-opacity="0.30"/><stop offset="100%" stop-color="#f7d774" stop-opacity="0"/></radialGradient>`
      );
      const base = (x, y) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="2" transform="rotate(45 ${x} ${y})" fill="#fffdf5" stroke="#c99a2e" stroke-width="1.6"/>`;
      layers.push(
        `<polygon points="192,92 340,244 192,396 44,244" fill="url(#${id('df')})"/>` +
        `<polygon points="192,92 340,244 192,396 44,244" fill="none" stroke="#f5c84c" stroke-width="10" opacity="0.45" ${glow}/>` +
        `<polygon points="192,92 340,244 192,396 44,244" fill="none" stroke="url(#${id('dg')})" stroke-width="3.2" stroke-linejoin="round"/>` +
        `<polygon points="192,112 320,244 192,376 64,244" fill="none" stroke="#fff4c8" stroke-width="1" opacity="0.55"/>` +
        base(192, 92) + base(340, 244) + base(44, 244)
      );
    } else if (backdrop === 'speed_lines') {
      defs.push(`<radialGradient id="${id('sl')}" cx="192" cy="236" r="250" gradientUnits="userSpaceOnUse"><stop offset="45%" stop-color="#ffffff" stop-opacity="0"/><stop offset="72%" stop-color="#ffffff" stop-opacity="0.2"/><stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.34"/></radialGradient>`);
      const rays = ring(24, (a, i) => {
        const w = 0.01 + (i % 3) * 0.006;
        return `<polygon points="${pt(192, 236, 110, a)} ${pt(192, 236, 236, a - w)} ${pt(192, 236, 236, a + w)}"/>`;
      });
      layers.push(`<g fill="url(#${id('sl')})">${rays}</g>`);
    } else if (backdrop === 'wings') {
      defs.push(
        `<linearGradient id="${id('wg')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbe6"/><stop offset="45%" stop-color="#f6cf5a"/><stop offset="100%" stop-color="#b9800f"/></linearGradient>`
      );
      const makeWing = sign => {
        const wx = x => r1(192 + sign * x);
        const feather = (len, y0, y1, w) =>
          `<path d="M${wx(30)} ${y0} C${wx(30 + len * 0.45)} ${y0 - w} ${wx(30 + len * 0.85)} ${y1 - w * 0.6} ${wx(30 + len)} ${y1} C${wx(30 + len * 0.8)} ${y1 + w * 0.5} ${wx(30 + len * 0.4)} ${y0 + w * 0.7} ${wx(30)} ${y0 + w * 0.9} Z"/>`;
        const shape = feather(168, 200, 112, 30) + feather(160, 214, 152, 26) + feather(142, 228, 192, 22) + feather(116, 242, 232, 17) + feather(86, 254, 268, 13);
        return (
          `<g fill="#f5c84c" opacity="0.55" ${glow}>${shape}</g>` +
          `<g fill="url(#${id('wg')})" stroke="#8a5a08" stroke-width="1.3" stroke-linejoin="round">${shape}</g>`
        );
      };
      layers.push(makeWing(-1) + makeWing(1));
    } else if (backdrop === 'flame_ring') {
      defs.push(
        `<radialGradient id="${id('fd')}" cx="50%" cy="50%" r="50%"><stop offset="55%" stop-color="#ff6a1a" stop-opacity="0"/><stop offset="78%" stop-color="#ff6a1a" stop-opacity="0.38"/><stop offset="100%" stop-color="#ff6a1a" stop-opacity="0"/></radialGradient>`,
        `<linearGradient id="${id('ft')}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#e2261c"/><stop offset="55%" stop-color="#ff8a1f"/><stop offset="100%" stop-color="#ffe27a"/></linearGradient>`
      );
      const tongues = ring(16, (a, i) => {
        const deg = r1((a * 180) / Math.PI + 90);
        const h = 26 + (i % 3) * 9;
        const [x, y] = pt(192, 244, 124, a).split(',');
        return `<path transform="translate(${x} ${y}) rotate(${deg})" d="M-9 4 C-10 -${r1(h * 0.4)} -2 -${r1(h * 0.7)} 0 -${h} C4 -${r1(h * 0.62)} 11 -${r1(h * 0.38)} 9 4 Z"/>`;
      });
      layers.push(
        `<circle cx="192" cy="244" r="150" fill="url(#${id('fd')})"/>` +
        `<g fill="#ff7a1a" opacity="0.65" ${glow}>${tongues}</g>` +
        `<g fill="url(#${id('ft')})">${tongues}</g>` +
        `<circle cx="192" cy="244" r="124" fill="none" stroke="#ffcf5a" stroke-width="3" opacity="0.85"/>`
      );
    } else if (backdrop === 'lightning_arc') {
      const bolt = 'M70 118 L112 168 L94 176 L134 228 L116 234 L150 276';
      const bolt2 = 'M314 118 L272 168 L290 176 L250 228 L268 234 L234 276';
      layers.push(
        `<circle cx="192" cy="240" r="128" fill="none" stroke="#38bdf8" stroke-width="12" opacity="0.35" ${glow}/>` +
        `<circle cx="192" cy="240" r="128" fill="none" stroke="#bae6fd" stroke-width="1.6" opacity="0.8"/>` +
        `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="${bolt}" stroke="#7dd3fc" stroke-width="11" opacity="0.7" ${glow}/><path d="${bolt2}" stroke="#7dd3fc" stroke-width="11" opacity="0.7" ${glow}/>` +
        `<path d="${bolt}" stroke="#e0f2fe" stroke-width="4.2"/><path d="${bolt2}" stroke="#e0f2fe" stroke-width="4.2"/>` +
        `<path d="${bolt}" stroke="#ffffff" stroke-width="1.6"/><path d="${bolt2}" stroke="#ffffff" stroke-width="1.6"/>` +
        `</g>`
      );
    } else if (backdrop === 'stars') {
      defs.push(`<linearGradient id="${id('so')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fde68a" stop-opacity="0"/><stop offset="50%" stop-color="#fde68a" stop-opacity="0.85"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0"/></linearGradient>`);
      layers.push(
        `<ellipse cx="192" cy="240" rx="150" ry="70" transform="rotate(-16 192 240)" fill="none" stroke="#fde68a" stroke-width="8" opacity="0.3" ${glow}/>` +
        `<ellipse cx="192" cy="240" rx="150" ry="70" transform="rotate(-16 192 240)" fill="none" stroke="url(#${id('so')})" stroke-width="2"/>` +
        sparkle(72, 132, 15, '#fde047') + sparkle(312, 120, 12, '#fde047') + sparkle(48, 252, 8, '#fff7c2') +
        sparkle(334, 222, 10, '#fde047') + sparkle(104, 340, 7, '#fff7c2') + sparkle(292, 334, 9, '#fde047')
      );
    }

    // 2. Stage under the cleats (y ~ 438): every stage gets a contact shadow so the player stands on it
    if (stage) {
      defs.push(`<radialGradient id="${id('cs')}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.38"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>`);
    }
    const shadow = () => `<ellipse cx="192" cy="440" rx="96" ry="13" fill="url(#${id('cs')})"/>`;
    const floorGlow = (color, op) => {
      defs.push(`<radialGradient id="${id('fg')}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${op}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient>`);
      return `<ellipse cx="192" cy="438" rx="160" ry="34" fill="url(#${id('fg')})"/>`;
    };
    const glowRing = (rx, ry, color, core, width) =>
      `<ellipse cx="192" cy="438" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width * 3}" opacity="0.5" ${soft}/>` +
      `<ellipse cx="192" cy="438" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width}"/>` +
      `<ellipse cx="192" cy="${r1(438 - width * 0.3)}" rx="${rx}" ry="${ry}" fill="none" stroke="${core}" stroke-width="${r1(width * 0.35)}" opacity="0.9"/>`;

    if (stage === 'spotlight') {
      defs.push(`<linearGradient id="${id('sb')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbeb" stop-opacity="0"/><stop offset="55%" stop-color="#fffbeb" stop-opacity="0.12"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0.24"/></linearGradient>`);
      layers.push(
        `<polygon points="132,0 252,0 330,444 54,444" fill="url(#${id('sb')})" ${soft}/>` +
        floorGlow('#fff6d6', 0.6) + shadow()
      );
    } else if (stage === 'gold_ring') {
      layers.push(floorGlow('#f5c84c', 0.34) + shadow() + glowRing(128, 23, '#e8b53a', '#fff3c4', 4.2));
    } else if (stage === 'fire_ring') {
      const flames = Array.from({ length: 11 }, (_, i) => {
        const x = r1(192 + Math.cos(Math.PI * (0.08 + i * 0.084)) * 128);
        const y = r1(438 + Math.sin(Math.PI * (0.08 + i * 0.084)) * 24);
        const h = 12 + (i % 3) * 5;
        return `<path d="M${r1(x - 5)} ${y} C${r1(x - 6)} ${r1(y - h * 0.5)} ${r1(x - 1)} ${r1(y - h * 0.8)} ${x} ${r1(y - h)} C${r1(x + 2)} ${r1(y - h * 0.6)} ${r1(x + 6)} ${r1(y - h * 0.4)} ${r1(x + 5)} ${y} Z"/>`;
      }).join('');
      defs.push(`<linearGradient id="${id('ff')}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#e2261c"/><stop offset="60%" stop-color="#ff8a1f"/><stop offset="100%" stop-color="#ffe27a"/></linearGradient>`);
      layers.push(
        floorGlow('#ff6a1a', 0.42) + shadow() + glowRing(128, 23, '#ff7a1a', '#ffd58a', 4) +
        `<g fill="#ff7a1a" opacity="0.6" ${soft}>${flames}</g><g fill="url(#${id('ff')})">${flames}</g>`
      );
    } else if (stage === 'cyber_ring') {
      const ticks = ring(36, a => {
        const x0 = r1(192 + Math.cos(a) * 112), y0 = r1(438 + Math.sin(a) * 20);
        const x1 = r1(192 + Math.cos(a) * 120), y1 = r1(438 + Math.sin(a) * 21.5);
        return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
      });
      layers.push(
        floorGlow('#22d3ee', 0.3) + shadow() + glowRing(132, 25, '#22d3ee', '#e0fbff', 3.4) +
        `<g stroke="#c4b5fd" stroke-width="1.6" stroke-linecap="round" opacity="0.85">${ticks}</g>` +
        `<ellipse cx="192" cy="438" rx="86" ry="14" fill="none" stroke="#a78bfa" stroke-width="1.4" opacity="0.7"/>`
      );
    } else if (stage === 'diamond_plate') {
      defs.push(
        `<radialGradient id="${id('dirt')}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#b07a48" stop-opacity="0.55"/><stop offset="100%" stop-color="#b07a48" stop-opacity="0"/></radialGradient>`,
        `<linearGradient id="${id('pl')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e9e2d2"/></linearGradient>`
      );
      layers.push(
        `<ellipse cx="192" cy="440" rx="168" ry="36" fill="url(#${id('dirt')})"/>` + shadow() +
        `<polygon points="116,428 268,428 286,446 192,466 98,446" fill="#5b4632" opacity="0.35" transform="translate(0 4)" ${soft}/>` +
        `<polygon points="116,424 268,424 286,442 192,462 98,442" fill="url(#${id('pl')})" stroke="#cdbf9f" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<polygon points="116,424 268,424 286,442 192,462 98,442" fill="none" stroke="#e8b53a" stroke-width="1.2" opacity="0.7" transform="translate(192 443) scale(0.9) translate(-192 -443)"/>`
      );
    }

    if (!layers.length) return '';
    return `<svg class="pf-back-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>${layers.join('')}</svg>`;
  }

  // Layer rendered IN FRONT of the character sprite (z-index: 2)
  function isMaskedSprite(spriteKey) {
    return /(^|_)catcher(_[bc])?$/.test(String(spriteKey || ''));
  }

  function buildFaceOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook) return '';
    const hasFront = Boolean(
      cleanLook.eyewear ||
      cleanLook.face ||
      cleanLook.headgear
    );
    if (!hasFront) return '';
    // 捕手戴著面罩，眼鏡和眼黑畫在面罩外面會很怪，所以不畫
    const masked = isMaskedSprite(spriteKey);

    const g = getHeadGeometry(spriteKey);
    const { cx, eyeY, ew, fh, tilt, dir, capCx, capTopY, cheekY, halfW } = g;

    const defs = [];
    const layers = [];
    const unrotatedLayers = [];

    // 2. Front headgear layer (crown / floating legend halo)
    if (cleanLook.headgear === 'crown') {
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
    } else if (cleanLook.headgear === 'halo') {
      // Floating golden legend halo above measured CAP_TOPS [capCx, capTopY]
      const hx = capCx;
      const hy = Math.max(18, capTopY - Math.max(16, fh * 0.28));
      const rx = ew * 0.58;
      const ry = Math.max(7.5, fh * 0.13);
      unrotatedLayers.push(
        `<g>` +
        `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="rgba(250,204,21,0.42)" stroke-width="9"/>` +
        `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="#f5bd27" stroke-width="4.4"/>` +
        `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="#fffbeb" stroke-width="1.8" opacity="0.92"/>` +
        `</g>`
      );
    }

    // 3. Face layer (underneath eyewear)
    if (!masked && cleanLook.face === 'eyeblack') {
      const w = ew * 0.28;
      const h = Math.max(4.6, fh * 0.095);
      const dx = ew * 0.30;
      layers.push(
        `<g fill="#161820" opacity="0.92">` +
        `<rect x="${r1(cx - dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h * 0.45)}" transform="rotate(-6 ${r1(cx - dx)} ${r1(cheekY)})"/>` +
        `<rect x="${r1(cx + dx - w / 2)}" y="${r1(cheekY - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h * 0.45)}" transform="rotate(6 ${r1(cx + dx)} ${r1(cheekY)})"/>` +
        `</g>`
      );
    }

    // 5. Eyewear layer (sized directly from detected outer eye span ew & aligned to eyeY)
    if (masked) {
      // no eyewear over a catcher's mask
    } else if (cleanLook.eyewear === 'sport' || cleanLook.eyewear === 'pink_shades') {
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
    }

    if (!layers.length && !unrotatedLayers.length) return '';
    const defsTag = defs.length ? `<defs>${defs.join('')}</defs>` : '';
    const rotAttr = Math.abs(tilt) >= 0.4 ? ` transform="rotate(${r1(tilt)} ${r1(cx)} ${r1(eyeY)})"` : '';
    const rotGroup = layers.length ? `<g${rotAttr}>${layers.join('')}</g>` : '';
    return `<svg class="pf-face-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false">${defsTag}${rotGroup}${unrotatedLayers.join('')}</svg>`;
  }

  const AURA_RIM = {
    gold: 'drop-shadow(0 0 3px rgba(255,214,74,.85)) drop-shadow(0 0 10px rgba(255,190,40,.45))',
    flame: 'drop-shadow(0 0 3px rgba(255,120,40,.85)) drop-shadow(0 0 10px rgba(255,80,20,.45))',
    lightning: 'drop-shadow(0 0 3px rgba(125,211,252,.9)) drop-shadow(0 0 10px rgba(99,102,241,.45))',
    sakura: 'drop-shadow(0 0 3px rgba(255,182,213,.9)) drop-shadow(0 0 10px rgba(255,150,200,.4))',
    emerald: 'drop-shadow(0 0 3px rgba(110,231,160,.85)) drop-shadow(0 0 10px rgba(16,185,129,.45))',
    frost: 'drop-shadow(0 0 3px rgba(186,240,255,.9)) drop-shadow(0 0 10px rgba(56,189,248,.4))',
  };

  function getPlayerToneFilter(tone) {
    return (tone && TONE_FILTERS[tone]) || '';
  }

  function buildPlayerFigureHTML(src, spriteKey, look, options) {
    const opts = options || {};
    const cleanLook = normalizePlayerLook(look);
    const cls = ['player-figure', opts.className || ''];
    if (cleanLook?.aura) cls.push('pf-aura-' + cleanLook.aura);
    // 氣場除了背後的光暈，也在球員輪廓加一圈同色的邊光
    const rim = AURA_RIM[cleanLook?.aura] || '';
    const toneFilter = [getPlayerToneFilter(cleanLook?.tone), rim].filter(Boolean).join(' ');
    const imgStyle = toneFilter ? ` style="filter:${toneFilter}"` : '';
    const backSvg = buildBackOverlaySVG(spriteKey, cleanLook);
    const faceSvg = buildFaceOverlaySVG(spriteKey, cleanLook);
    return `<div class="${cls.filter(Boolean).join(' ')}">${backSvg}<img src="${src}" alt="" draggable="false"${imgStyle}>${faceSvg}</div>`;
  }

  const api = {
    PLAYER_LOOK_OPTIONS,
    FACE_ANCHORS,
    normalizePlayerLook,
    sanitizePlayerLooksMap,
    resolvePlayerPoseInfo,
    buildBackOverlaySVG,
    buildFaceOverlaySVG,
    isMaskedSprite,
    getPlayerToneFilter,
    buildPlayerFigureHTML,
  };

  Object.assign(root, api);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
