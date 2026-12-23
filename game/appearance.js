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
    headgear: [
      { id: '', label: '無' },
      { id: 'cap_goggles', label: '帽上風鏡' },
      { id: 'crown', label: '王者金冠' },
      { id: 'halo', label: '傳奇光環' },
      { id: 'earring', label: '炫金耳環' },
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
      spriteKey: 'pose_' + role,
      team: null,
      role,
      defaultRole,
      variant: 'a',
      defaultVar: 'a',
    };
  }

  const POSE_FALLBACK_ANCHORS = {
    pose_pitcher: [0.568, 0.320, 0.140, 0.145, 0],
    pose_batter: [0.585, 0.212, 0.155, 0.165, 0],
    pose_catcher: [0.500, 0.460, 0.155, 0.135, 0],
    pose_infielder: [0.578, 0.322, 0.145, 0.145, 0],
    pose_outfielder: [0.495, 0.340, 0.145, 0.150, -8.0],
  };
  const POSE_CAP_TOPS = {
    pose_pitcher: [0.505, 0.175],
    pose_batter: [0.525, 0.068],
    pose_catcher: [0.500, 0.340],
    pose_infielder: [0.520, 0.170],
    pose_outfielder: [0.440, 0.205],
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

    const defs = [];
    const layers = [];

    // 1. Full-body card backdrop emblem (behind torso/shoulders on 384x480 canvas)
    if (backdrop === 'diamond') {
      const gid = 'pf-bd-' + (++_svgUid);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a" stop-opacity="0.92"/><stop offset="50%" stop-color="#d4a017" stop-opacity="0.72"/><stop offset="100%" stop-color="#92630a" stop-opacity="0.88"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<polygon points="192,98 334,244 192,390 50,244" fill="rgba(12,24,46,0.28)" stroke="url(#${gid})" stroke-width="5" stroke-linejoin="round"/>` +
        `<polygon points="192,118 314,244 192,370 70,244" fill="none" stroke="url(#${gid})" stroke-width="2" stroke-dasharray="10 6" opacity="0.82"/>` +
        `<polygon points="192,88 202,98 192,108 182,98" fill="#fef08a" stroke="#713f12" stroke-width="1.5"/>` +
        `<polygon points="334,234 344,244 334,254 324,244" fill="#fef08a" stroke="#713f12" stroke-width="1.5"/>` +
        `<polygon points="192,380 202,390 192,400 182,390" fill="#fef08a" stroke="#713f12" stroke-width="1.5"/>` +
        `<polygon points="50,234 60,244 50,254 40,244" fill="#fef08a" stroke="#713f12" stroke-width="1.5"/>` +
        `</g>`
      );
    } else if (backdrop === 'speed_lines') {
      const rays = [
        [192, 240, 26, 98, 6.5, '#fde047', 0.85],
        [192, 240, 358, 98, 6.5, '#fde047', 0.85],
        [192, 240, 14, 184, 5.0, '#38bdf8', 0.78],
        [192, 240, 370, 184, 5.0, '#38bdf8', 0.78],
        [192, 240, 22, 294, 5.5, '#ffffff', 0.74],
        [192, 240, 362, 294, 5.5, '#ffffff', 0.74],
        [192, 240, 62, 372, 4.5, '#fde047', 0.72],
        [192, 240, 322, 372, 4.5, '#fde047', 0.72],
        [192, 240, 96, 56, 4.0, '#ffffff', 0.72],
        [192, 240, 288, 56, 4.0, '#ffffff', 0.72],
      ];
      const raySvg = rays.map(([x0, y0, x1, y1, sw, col, op]) => {
        const sx = r1(x0 + (x1 - x0) * 0.34);
        const sy = r1(y0 + (y1 - y0) * 0.34);
        return `<line x1="${sx}" y1="${sy}" x2="${x1}" y2="${y1}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>`;
      }).join('');
      layers.push(`<g>${raySvg}</g>`);
    } else if (backdrop === 'wings') {
      const gid = 'pf-bw-' + (++_svgUid);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff7c2"/><stop offset="52%" stop-color="#f5bd27"/><stop offset="100%" stop-color="#b47506"/></linearGradient>`);
      const makeWing = sign => {
        const wx = x => r1(192 + sign * x);
        return (
          `<path d="M${wx(26)} 228 C${wx(72)} 188 ${wx(126)} 150 ${wx(170)} 146 C${wx(152)} 178 ${wx(124)} 198 ${wx(96)} 210 C${wx(128)} 206 ${wx(154)} 200 ${wx(168)} 196 C${wx(146)} 226 ${wx(114)} 242 ${wx(82)} 250 C${wx(112)} 250 ${wx(138)} 248 ${wx(152)} 246 C${wx(128)} 272 ${wx(90)} 284 ${wx(44)} 286 Z" fill="url(#${gid})" stroke="#543304" stroke-width="2.6" stroke-linejoin="round" opacity="0.92"/>` +
          `<path d="M${wx(54)} 226 C${wx(92)} 202 ${wx(126)} 178 ${wx(152)} 164 M${wx(58)} 250 C${wx(94)} 238 ${wx(124)} 224 ${wx(146)} 214" fill="none" stroke="#fffbeb" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>`
        );
      };
      layers.push(`<g>${makeWing(-1)}${makeWing(1)}</g>`);
    } else if (backdrop === 'flame_ring') {
      const gid = 'pf-bf-' + (++_svgUid);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#dc2626"/><stop offset="52%" stop-color="#f97316"/><stop offset="100%" stop-color="#fde047"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<circle cx="192" cy="248" r="126" fill="none" stroke="url(#${gid})" stroke-width="10" opacity="0.82"/>` +
        `<path d="M96 320 C52 276 58 206 94 166 C88 204 108 214 118 190 C124 148 152 106 192 78 C222 114 236 146 238 182 C254 168 268 150 278 134 C312 184 328 256 290 322 C280 286 266 266 248 252 C240 296 218 336 192 356 C164 334 142 296 134 256 C118 272 106 294 96 320 Z" fill="url(#${gid})" opacity="0.42"/>` +
        `<circle cx="192" cy="248" r="110" fill="none" stroke="#fef08a" stroke-width="2.5" stroke-dasharray="16 12" opacity="0.75"/>` +
        `</g>`
      );
    } else if (backdrop === 'lightning_arc') {
      layers.push(
        `<g>` +
        `<circle cx="192" cy="244" r="122" fill="none" stroke="#38bdf8" stroke-width="4.5" opacity="0.55"/>` +
        `<path d="M68 134 L108 176 L88 188 L124 234" fill="none" stroke="#fde047" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M68 134 L108 176 L88 188 L124 234" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M318 138 L278 180 L298 192 L262 238" fill="none" stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M318 138 L278 180 L298 192 L262 238" fill="none" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M84 336 L116 296 L102 288 L130 256" fill="none" stroke="#38bdf8" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>` +
        `<path d="M300 336 L268 296 L282 288 L254 256" fill="none" stroke="#fde047" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>` +
        `</g>`
      );
    } else if (backdrop === 'stars') {
      const starPts = (sx, sy, r) => {
        const pts = [];
        for (let i = 0; i < 8; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 4;
          const rad = i % 2 === 0 ? r : r * 0.34;
          pts.push(`${r1(sx + Math.cos(ang) * rad)},${r1(sy + Math.sin(ang) * rad)}`);
        }
        return pts.join(' ');
      };
      const starCoords = [
        [78, 128, 18], [306, 122, 16], [56, 238, 13], [326, 224, 15], [96, 338, 12], [296, 328, 13],
      ];
      layers.push(
        `<g>` +
        `<ellipse cx="192" cy="240" rx="146" ry="72" transform="rotate(-18 192 240)" fill="none" stroke="#fde68a" stroke-width="3.2" stroke-dasharray="14 8" opacity="0.72"/>` +
        starCoords.map(([x, y, r]) => `<polygon points="${starPts(x, y, r)}" fill="#fde047" stroke="#854d0e" stroke-width="1.5" stroke-linejoin="round"/>`).join('') +
        `</g>`
      );
    }

    // 2. Foot-level stage base / ring (aligned to bottom-anchored cleats at y ~ 438)
    if (stage === 'spotlight') {
      const gid = 'pf-sp-' + (++_svgUid);
      const bid = 'pf-sb-' + (++_svgUid);
      defs.push(
        `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/><stop offset="58%" stop-color="#fde68a" stop-opacity="0.34"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0"/></radialGradient>` +
        `<linearGradient id="${bid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbeb" stop-opacity="0"/><stop offset="45%" stop-color="#fffbeb" stop-opacity="0.14"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0.22"/></linearGradient>`
      );
      layers.push(
        `<g>` +
        `<polygon points="118,0 266,0 336,442 48,442" fill="url(#${bid})"/>` +
        `<ellipse cx="192" cy="438" rx="134" ry="26" fill="url(#${gid})"/>` +
        `<ellipse cx="192" cy="438" rx="94" ry="15" fill="none" stroke="#fef9c3" stroke-width="2.4" opacity="0.78"/>` +
        `</g>`
      );
    } else if (stage === 'gold_ring') {
      layers.push(
        `<g>` +
        `<ellipse cx="192" cy="438" rx="130" ry="24" fill="rgba(212,160,23,0.18)" stroke="#f5bd27" stroke-width="5.2"/>` +
        `<ellipse cx="192" cy="438" rx="102" ry="17" fill="none" stroke="#fff4b8" stroke-width="2.4" stroke-dasharray="14 8" opacity="0.9"/>` +
        `<ellipse cx="192" cy="438" rx="130" ry="24" fill="none" stroke="#713f12" stroke-width="1.6" opacity="0.5"/>` +
        `</g>`
      );
    } else if (stage === 'fire_ring') {
      layers.push(
        `<g>` +
        `<ellipse cx="192" cy="438" rx="132" ry="25" fill="rgba(239,68,68,0.2)" stroke="#f97316" stroke-width="5.5"/>` +
        `<ellipse cx="192" cy="438" rx="106" ry="18" fill="none" stroke="#fde047" stroke-width="2.8" opacity="0.92"/>` +
        `<circle cx="76" cy="424" r="4.5" fill="#fde047"/><circle cx="308" cy="422" r="4.5" fill="#fb923c"/><circle cx="118" cy="408" r="3.2" fill="#f97316"/><circle cx="272" cy="406" r="3.5" fill="#fde047"/>` +
        `</g>`
      );
    } else if (stage === 'cyber_ring') {
      layers.push(
        `<g>` +
        `<ellipse cx="192" cy="438" rx="132" ry="25" fill="rgba(56,189,248,0.16)" stroke="#22d3ee" stroke-width="4.8"/>` +
        `<ellipse cx="192" cy="438" rx="108" ry="18" fill="none" stroke="#c084fc" stroke-width="3.0" stroke-dasharray="12 6"/>` +
        `<ellipse cx="192" cy="438" rx="76" ry="12" fill="none" stroke="#e0f2fe" stroke-width="1.6" opacity="0.8"/>` +
        `</g>`
      );
    } else if (stage === 'diamond_plate') {
      layers.push(
        `<g>` +
        `<polygon points="104,412 280,412 300,440 192,464 84,440" fill="rgba(255,253,245,0.88)" stroke="#d4a017" stroke-width="4.8" stroke-linejoin="round"/>` +
        `<polygon points="118,419 266,419 282,438 192,456 102,438" fill="none" stroke="#713f12" stroke-width="1.8" opacity="0.55"/>` +
        `</g>`
      );
    }

    if (!layers.length) return '';
    const defsTag = defs.length ? `<defs>${defs.join('')}</defs>` : '';
    return `<svg class="pf-back-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false">${defsTag}${layers.join('')}</svg>`;
  }

  // Layer rendered IN FRONT of the character sprite (z-index: 2)
  function buildFaceOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook) return '';
    const hasFront = Boolean(
      cleanLook.eyewear ||
      cleanLook.face ||
      cleanLook.headgear ||
      cleanLook.neck
    );
    if (!hasFront) return '';

    const g = getHeadGeometry(spriteKey);
    const { cx, eyeY, ew, fh, tilt, dir, isFront, capCx, capTopY, brimY, noseY, cheekY, mouthY, chinY, neckY, halfW, earX, earY, neckX } = g;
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

    // 2. Front headgear layer (cap goggles / crown / floating legend halo / earring)
    if (cleanLook.headgear === 'cap_goggles') {
      // Positioned right on the brim crease (between cap dome and visor), never covering eyes or floating
      const gid = 'pf-cg-' + (++_svgUid);
      const gy = Math.max(capTopY + fh * 0.42, brimY - fh * 0.16);
      const gx = cx - dir * ew * 0.05;
      const gw = ew * 0.54;
      const gh = Math.max(9.5, fh * 0.19);
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<path d="M${r1(gx - gw * 1.16)} ${r1(gy + gh * 0.1)} Q${r1(gx)} ${r1(gy - gh * 0.30)} ${r1(gx + gw * 1.04)} ${r1(gy + gh * 0.1)}" fill="none" stroke="#e2e8f0" stroke-width="3.6" stroke-linecap="round"/>` +
        `<path d="M${r1(gx - gw)} ${r1(gy - gh * 0.34)} Q${r1(gx)} ${r1(gy - gh * 0.66)} ${r1(gx + gw)} ${r1(gy - gh * 0.34)} L${r1(gx + gw * 0.90)} ${r1(gy + gh * 0.50)} Q${r1(gx + gw * 0.38)} ${r1(gy + gh * 0.72)} ${r1(gx + gw * 0.1)} ${r1(gy + gh * 0.28)} Q${r1(gx)} ${r1(gy + gh * 0.16)} ${r1(gx - gw * 0.1)} ${r1(gy + gh * 0.28)} Q${r1(gx - gw * 0.38)} ${r1(gy + gh * 0.72)} ${r1(gx - gw * 0.90)} ${r1(gy + gh * 0.50)} Z" fill="url(#${gid})" stroke="#f8fafc" stroke-width="2.4" stroke-linejoin="round"/>` +
        `<path d="M${r1(gx - gw * 0.56)} ${r1(gy - gh * 0.18)} L${r1(gx - gw * 0.28)} ${r1(gy + gh * 0.34)}" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>` +
        `<path d="M${r1(gx + gw * 0.24)} ${r1(gy - gh * 0.18)} L${r1(gx + gw * 0.48)} ${r1(gy + gh * 0.32)}" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.58"/>` +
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
    } else if (cleanLook.headgear === 'earring') {
      const renderEar = ex => (
        `<g>` +
        `<circle cx="${r1(ex)}" cy="${r1(earY)}" r="4.4" fill="none" stroke="#6b4405" stroke-width="3.6"/>` +
        `<circle cx="${r1(ex)}" cy="${r1(earY)}" r="4.4" fill="none" stroke="#f8cf48" stroke-width="2.0"/>` +
        `<path d="M${r1(ex)} ${r1(earY + 4.2)}v6.5M${r1(ex - 3.0)} ${r1(earY + 6.8)}h6.0" stroke="#f8cf48" stroke-width="1.9" stroke-linecap="round"/>` +
        `<circle cx="${r1(ex - 1.5)}" cy="${r1(earY - 1.5)}" r="1.1" fill="#ffffff" opacity="0.9"/>` +
        `</g>`
      );
      if (isFront) {
        layers.push(renderEar(cx - ew * 0.72) + renderEar(cx + ew * 0.72));
      } else {
        layers.push(renderEar(earX));
      }
    }

    // 3. Face layer (underneath eyewear; natural dark tone matching original sprite hair)
    const facialFill = '#231914';
    const facialStroke = '#110b08';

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
        `<line x1="${bx(0.58)}" y1="${r1(eyeY - ph * 0.42)}" x2="${fx(0.46)}" y2="${r1(eyeY - ph * 0.14)}" stroke="#141720" stroke-width="2.6" stroke-linecap="round"/>` +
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
