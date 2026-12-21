/* ============================================================
   Diamond Nations — game/appearance.js
   球員外觀自訂器：預設基本款 + 自選造型（球衣款／姿勢／眼部配件／臉部特徵／色調／氣場／背號）
   純資料與渲染工具，支援瀏覽器全域與 Node 測試環境
   ============================================================ */
(function (root) {
  const SUPPORTED_TEAMS = ['tw', 'jp', 'us', 'kr', 'do', 've', 'cu', 'pr'];
  const VARIANT_TO_SUFFIX = { a: '', b: '_b', c: '_c' };

  const PLAYER_LOOK_OPTIONS = {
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
    eyewear: [
      { id: '', label: '無' },
      { id: 'sport', label: '運動風鏡' },
      { id: 'aviator', label: '經典墨鏡' },
      { id: 'glasses', label: '運動眼鏡' },
      { id: 'visor', label: '銀光護目' },
    ],
    face: [
      { id: '', label: '無' },
      { id: 'eyeblack', label: '雙道眼黑' },
      { id: 'eyeblack_cross', label: '十字眼黑' },
      { id: 'bandaid', label: '熱血OK繃' },
      { id: 'goatee', label: '山羊鬍' },
      { id: 'beard', label: '落腮鬍' },
      { id: 'mustache', label: '復古八字鬍' },
    ],
    tone: [
      { id: '', label: '原色' },
      { id: 'warm', label: '陽光古銅' },
      { id: 'cool', label: '賽場冷光' },
      { id: 'vintage', label: '懷舊復古' },
      { id: 'vivid', label: '鮮明漫畫' },
    ],
    aura: [
      { id: '', label: '預設' },
      { id: 'gold', label: '王者金光' },
      { id: 'flame', label: '熱血燃燒' },
      { id: 'lightning', label: '閃電覺醒' },
      { id: 'sakura', label: '櫻吹雪' },
    ],
  };

  const VALID_SETS = Object.fromEntries(
    Object.entries(PLAYER_LOOK_OPTIONS).map(([k, list]) => [k, new Set(list.map(o => o.id).filter(Boolean))])
  );

  // Per-sprite detected eye-pair anchors [ex, ey, ew, fh, tiltDeg] on the unified 384x480 sprite canvas
  const FACE_ANCHORS = {
    cu_batter:[0.595,0.367,0.19,0.133,-0.4], cu_batter_b:[0.422,0.357,0.197,0.158,-12.8], cu_batter_c:[0.59,0.372,0.211,0.146,1.9],
    cu_catcher:[0.52,0.391,0.195,0.138,1.5], cu_catcher_b:[0.499,0.424,0.216,0.1,-0.1], cu_catcher_c:[0.499,0.387,0.195,0.158,1.8],
    cu_infielder:[0.583,0.388,0.214,0.154,2.5], cu_infielder_b:[0.643,0.346,0.193,0.171,10.3], cu_infielder_c:[0.549,0.387,0.214,0.146,-0.1],
    cu_outfielder:[0.643,0.341,0.198,0.175,8.5], cu_outfielder_b:[0.514,0.33,0.206,0.192,-9.0], cu_outfielder_c:[0.531,0.371,0.193,0.158,-0.2],
    cu_pitcher:[0.651,0.345,0.193,0.162,9.7], cu_pitcher_b:[0.585,0.341,0.195,0.158,2.1], cu_pitcher_c:[0.562,0.362,0.203,0.162,0.9],
    do_batter:[0.595,0.366,0.19,0.133,-0.4], do_batter_b:[0.436,0.356,0.185,0.146,-11.4], do_batter_c:[0.578,0.374,0.208,0.15,1.8],
    do_catcher:[0.52,0.39,0.195,0.138,1.9], do_catcher_b:[0.565,0.414,0.193,0.133,1.2], do_catcher_c:[0.518,0.384,0.193,0.15,2.1],
    do_infielder:[0.583,0.386,0.214,0.158,2.5], do_infielder_b:[0.645,0.344,0.195,0.175,9.3], do_infielder_c:[0.565,0.398,0.224,0.158,0.1],
    do_outfielder:[0.645,0.343,0.195,0.179,9.9], do_outfielder_b:[0.491,0.343,0.195,0.188,-7.6], do_outfielder_c:[0.53,0.386,0.19,0.158,-0.8],
    do_pitcher:[0.65,0.345,0.195,0.171,10.0], do_pitcher_b:[0.579,0.339,0.19,0.15,2.5], do_pitcher_c:[0.565,0.36,0.208,0.158,0.8],
    jp_batter:[0.596,0.367,0.191,0.138,0.6], jp_batter_b:[0.417,0.362,0.197,0.154,-10.4], jp_batter_c:[0.59,0.365,0.19,0.142,-0.5],
    jp_catcher:[0.52,0.389,0.195,0.146,1.8], jp_catcher_b:[0.504,0.422,0.221,0.142,0.0], jp_catcher_c:[0.496,0.381,0.19,0.138,2.2],
    jp_infielder:[0.583,0.387,0.214,0.154,2.6], jp_infielder_b:[0.651,0.346,0.193,0.167,9.6], jp_infielder_c:[0.56,0.395,0.219,0.15,1.2],
    jp_outfielder:[0.566,0.343,0.195,0.167,5.5], jp_outfielder_b:[0.495,0.348,0.188,0.183,-8.1], jp_outfielder_c:[0.561,0.356,0.195,0.158,-1.1],
    jp_pitcher:[0.651,0.346,0.193,0.175,9.5], jp_pitcher_b:[0.577,0.341,0.19,0.162,2.9], jp_pitcher_c:[0.579,0.372,0.216,0.162,2.8],
    kr_batter:[0.594,0.367,0.193,0.133,0.6], kr_batter_b:[0.406,0.362,0.191,0.137,-5.3], kr_batter_c:[0.591,0.37,0.219,0.154,2.2],
    kr_catcher:[0.52,0.389,0.195,0.146,2.2], kr_catcher_b:[0.533,0.413,0.195,0.163,0.5], kr_catcher_c:[0.539,0.386,0.198,0.158,1.7],
    kr_infielder:[0.582,0.387,0.216,0.154,2.6], kr_infielder_b:[0.646,0.345,0.193,0.175,9.6], kr_infielder_c:[0.583,0.399,0.224,0.158,1.8],
    kr_outfielder:[0.65,0.342,0.195,0.175,9.4], kr_outfielder_b:[0.49,0.341,0.193,0.192,-8.0], kr_outfielder_c:[0.556,0.41,0.19,0.15,0.4],
    kr_pitcher:[0.651,0.345,0.193,0.171,9.3], kr_pitcher_b:[0.581,0.344,0.198,0.158,1.8], kr_pitcher_c:[0.534,0.358,0.203,0.162,1.4],
    pr_batter:[0.611,0.368,0.159,0.138,-2.8], pr_batter_b:[0.422,0.358,0.197,0.154,-13.0], pr_batter_c:[0.44,0.36,0.24,0.162,4.9],
    pr_catcher:[0.518,0.389,0.198,0.142,1.5], pr_catcher_b:[0.499,0.423,0.215,0.121,-0.3], pr_catcher_c:[0.51,0.385,0.198,0.15,1.7],
    pr_infielder:[0.583,0.388,0.214,0.154,2.5], pr_infielder_b:[0.65,0.345,0.195,0.171,9.2], pr_infielder_c:[0.572,0.395,0.221,0.162,1.5],
    pr_outfielder:[0.643,0.34,0.193,0.167,7.7], pr_outfielder_b:[0.499,0.341,0.195,0.183,-8.8], pr_outfielder_c:[0.543,0.368,0.206,0.158,0.1],
    pr_pitcher:[0.65,0.346,0.195,0.167,9.3], pr_pitcher_b:[0.586,0.342,0.198,0.158,1.6], pr_pitcher_c:[0.552,0.358,0.208,0.167,2.4],
    tw_batter:[0.595,0.365,0.19,0.133,0.4], tw_batter_b:[0.388,0.341,0.187,0.158,-14.0], tw_batter_c:[0.587,0.362,0.201,0.142,-0.1],
    tw_catcher:[0.52,0.39,0.195,0.15,2.0], tw_catcher_b:[0.465,0.392,0.211,0.158,-1.0], tw_catcher_c:[0.543,0.377,0.185,0.129,-5.3],
    tw_infielder:[0.583,0.387,0.214,0.154,2.3], tw_infielder_b:[0.505,0.361,0.208,0.146,-1.9], tw_infielder_c:[0.342,0.427,0.185,0.125,-5.1],
    tw_outfielder:[0.388,0.314,0.167,0.138,-8.3], tw_outfielder_b:[0.513,0.342,0.193,0.179,-2.9], tw_outfielder_c:[0.533,0.402,0.19,0.142,-1.1],
    tw_pitcher:[0.65,0.345,0.195,0.171,9.7], tw_pitcher_b:[0.595,0.323,0.185,0.138,0.6], tw_pitcher_c:[0.624,0.367,0.211,0.154,-1.9],
    us_batter:[0.595,0.366,0.19,0.133,0.1], us_batter_b:[0.477,0.405,0.188,0.142,-8.3], us_batter_c:[0.594,0.372,0.215,0.162,2.1],
    us_catcher:[0.52,0.39,0.195,0.15,2.0], us_catcher_b:[0.526,0.404,0.197,0.146,-6.4], us_catcher_c:[0.522,0.386,0.195,0.158,2.7],
    us_infielder:[0.583,0.386,0.214,0.154,2.4], us_infielder_b:[0.646,0.345,0.193,0.175,9.5], us_infielder_c:[0.6,0.4,0.216,0.15,2.4],
    us_outfielder:[0.645,0.343,0.195,0.171,9.6], us_outfielder_b:[0.503,0.341,0.193,0.188,-8.2], us_outfielder_c:[0.536,0.372,0.203,0.162,0.1],
    us_pitcher:[0.651,0.345,0.193,0.175,9.7], us_pitcher_b:[0.577,0.344,0.195,0.171,3.0], us_pitcher_c:[0.538,0.366,0.206,0.167,1.7],
    ve_batter:[0.595,0.366,0.19,0.138,-0.1], ve_batter_b:[0.418,0.354,0.191,0.188,-11.3], ve_batter_c:[0.585,0.368,0.216,0.146,2.1],
    ve_catcher:[0.52,0.39,0.195,0.138,1.8], ve_catcher_b:[0.547,0.417,0.193,0.133,0.9], ve_catcher_c:[0.507,0.385,0.195,0.15,3.0],
    ve_infielder:[0.583,0.387,0.214,0.154,2.3], ve_infielder_b:[0.645,0.346,0.195,0.22,9.6], ve_infielder_c:[0.553,0.391,0.216,0.154,1.5],
    ve_outfielder:[0.65,0.343,0.195,0.175,10.2], ve_outfielder_b:[0.512,0.343,0.195,0.22,-8.1], ve_outfielder_c:[0.522,0.367,0.195,0.158,-0.8],
    ve_pitcher:[0.646,0.345,0.188,0.167,9.4], ve_pitcher_b:[0.572,0.34,0.169,0.22,2.3], ve_pitcher_c:[0.592,0.365,0.206,0.22,0.7]
  };

  const TONE_FILTERS = {
    warm: 'sepia(0.16) saturate(1.18) brightness(0.98) contrast(1.04)',
    cool: 'hue-rotate(-8deg) saturate(1.08) brightness(1.03) contrast(1.04)',
    vintage: 'sepia(0.32) contrast(1.06) brightness(0.97) saturate(0.88)',
    vivid: 'saturate(1.26) contrast(1.08)',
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
    for (const key of ['variant', 'pose', 'eyewear', 'face', 'tone', 'aura']) {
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

  function buildFaceOverlaySVG(spriteKey, look) {
    const cleanLook = normalizePlayerLook(look);
    if (!cleanLook || (!cleanLook.eyewear && !cleanLook.face)) return '';
    const anchor = (spriteKey && FACE_ANCHORS[spriteKey]) || [0.51, 0.37, 0.19, 0.14, 0];
    const cx = anchor[0] * 384;
    const eyeY = anchor[1] * 480;
    const ew = anchor[2] * 384;  // exact outer eye-to-eye span
    const fh = anchor[3] * 480;
    const tilt = anchor[4] || 0;

    // Facial landmarks anchored directly to detected eye-pair axis
    const noseY = eyeY + fh * 0.20;
    const cheekY = eyeY + fh * 0.28;
    const mouthY = eyeY + fh * 0.44;
    const chinY = eyeY + fh * 0.70;
    const halfW = ew * 0.56;

    const defs = [];
    const layers = [];

    // 1. Face layer (underneath eyewear)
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
    } else if (cleanLook.face === 'goatee') {
      const gw = ew * 0.34;
      const mw = ew * 0.30;
      layers.push(
        `<g fill="#221914" stroke="#110c09" stroke-width="1.4" stroke-linejoin="round">` +
        `<path d="M${r1(cx - mw)} ${r1(mouthY - fh * 0.04)} Q${r1(cx)} ${r1(mouthY - fh * 0.14)} ${r1(cx + mw)} ${r1(mouthY - fh * 0.04)} Q${r1(cx)} ${r1(mouthY - fh * 0.01)} ${r1(cx - mw)} ${r1(mouthY - fh * 0.04)} Z"/>` +
        `<path d="M${r1(cx - gw * 0.62)} ${r1(mouthY + fh * 0.12)} Q${r1(cx)} ${r1(mouthY + fh * 0.04)} ${r1(cx + gw * 0.62)} ${r1(mouthY + fh * 0.12)} Q${r1(cx + gw * 0.45)} ${r1(chinY + fh * 0.08)} ${r1(cx)} ${r1(chinY + fh * 0.15)} Q${r1(cx - gw * 0.45)} ${r1(chinY + fh * 0.08)} ${r1(cx - gw * 0.62)} ${r1(mouthY + fh * 0.12)} Z"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'beard') {
      const bw = ew * 0.56;
      layers.push(
        `<g>` +
        `<path d="M${r1(cx - bw)} ${r1(cheekY + fh * 0.02)} Q${r1(cx - bw * 0.94)} ${r1(chinY + fh * 0.10)} ${r1(cx)} ${r1(chinY + fh * 0.22)} Q${r1(cx + bw * 0.94)} ${r1(chinY + fh * 0.10)} ${r1(cx + bw)} ${r1(cheekY + fh * 0.02)} Q${r1(cx + bw * 0.72)} ${r1(mouthY + fh * 0.04)} ${r1(cx + bw * 0.34)} ${r1(mouthY - fh * 0.02)} Q${r1(cx)} ${r1(mouthY - fh * 0.10)} ${r1(cx - bw * 0.34)} ${r1(mouthY - fh * 0.02)} Q${r1(cx - bw * 0.72)} ${r1(mouthY + fh * 0.04)} ${r1(cx - bw)} ${r1(cheekY + fh * 0.02)} Z" fill="#231914" stroke="#110b08" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M${r1(cx - bw * 0.34)} ${r1(mouthY + fh * 0.06)} Q${r1(cx)} ${r1(mouthY + fh * 0.12)} ${r1(cx + bw * 0.34)} ${r1(mouthY + fh * 0.06)}" fill="none" stroke="#f0c8a8" stroke-width="3.2" stroke-linecap="round" opacity="0.9"/>` +
        `</g>`
      );
    } else if (cleanLook.face === 'mustache') {
      const mw = ew * 0.44;
      const my = mouthY - fh * 0.04;
      layers.push(
        `<path d="M${r1(cx)} ${r1(my - fh * 0.04)} C${r1(cx - mw * 0.35)} ${r1(my - fh * 0.14)} ${r1(cx - mw * 0.85)} ${r1(my + fh * 0.06)} ${r1(cx - mw)} ${r1(my - fh * 0.03)} C${r1(cx - mw * 0.82)} ${r1(my + fh * 0.22)} ${r1(cx - mw * 0.28)} ${r1(my + fh * 0.14)} ${r1(cx)} ${r1(my + fh * 0.07)} C${r1(cx + mw * 0.28)} ${r1(my + fh * 0.14)} ${r1(cx + mw * 0.82)} ${r1(my + fh * 0.22)} ${r1(cx + mw)} ${r1(my - fh * 0.03)} C${r1(cx + mw * 0.85)} ${r1(my + fh * 0.06)} ${r1(cx + mw * 0.35)} ${r1(my - fh * 0.14)} ${r1(cx)} ${r1(my - fh * 0.04)} Z" fill="#271c15" stroke="#110b08" stroke-width="1.8" stroke-linejoin="round"/>`
      );
    }

    // 2. Eyewear layer (sized directly from detected outer eye span ew & aligned to eyeY)
    if (cleanLook.eyewear === 'sport') {
      const gid = 'pf-gs-' + (++_svgUid);
      const sw = ew * 0.62;
      const sh = Math.max(10.5, fh * 0.22);
      const topY = eyeY - sh * 0.88;
      const botY = eyeY + sh * 0.96;
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6b2b"/><stop offset="48%" stop-color="#ffbe2e"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient>`);
      layers.push(
        `<g>` +
        `<path d="M${r1(cx - sw)} ${r1(topY + 2.5)} Q${r1(cx)} ${r1(topY - 4.5)} ${r1(cx + sw)} ${r1(topY + 2.5)} L${r1(cx + sw * 0.92)} ${r1(botY - 2.5)} Q${r1(cx + sw * 0.45)} ${r1(botY + 4.5)} ${r1(cx + sw * 0.12)} ${r1(botY - 2)} Q${r1(cx)} ${r1(eyeY + 3)} ${r1(cx - sw * 0.12)} ${r1(botY - 2)} Q${r1(cx - sw * 0.45)} ${r1(botY + 4.5)} ${r1(cx - sw * 0.92)} ${r1(botY - 2.5)} Z" fill="url(#${gid})" stroke="#141824" stroke-width="3.0" stroke-linejoin="round"/>` +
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
    }

    if (!layers.length) return '';
    const defsTag = defs.length ? `<defs>${defs.join('')}</defs>` : '';
    const rotAttr = Math.abs(tilt) >= 0.4 ? ` transform="rotate(${r1(tilt)} ${r1(cx)} ${r1(eyeY)})"` : '';
    return `<svg class="pf-face-svg" viewBox="0 0 384 480" aria-hidden="true" focusable="false">${defsTag}<g${rotAttr}>${layers.join('')}</g></svg>`;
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
    const faceSvg = buildFaceOverlaySVG(spriteKey, cleanLook);
    const numBadge = (!opts.compact && cleanLook?.num)
      ? `<span class="pf-num" aria-hidden="true">#${cleanLook.num}</span>`
      : '';
    return `${numBadge}<div class="${cls.filter(Boolean).join(' ')}"><img src="${src}" alt="" draggable="false"${imgStyle}>${faceSvg}</div>`;
  }

  const api = {
    PLAYER_LOOK_OPTIONS,
    FACE_ANCHORS,
    normalizePlayerLook,
    sanitizePlayerLooksMap,
    resolvePlayerPoseInfo,
    buildFaceOverlaySVG,
    getPlayerToneFilter,
    buildPlayerFigureHTML,
  };

  Object.assign(root, api);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
