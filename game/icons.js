/* Diamond Nations local UI icon system. No network or third-party dependency. */
(function (root) {
  'use strict';

  const ICONS = Object.freeze({
    ball: '<circle cx="12" cy="12" r="8.5"/><path d="M7.1 5.4c2 1.8 2.9 4 2.7 6.6M5.4 16.9c1.9-1.5 4.1-2.2 6.6-2M16.9 18.6c-2-1.8-2.9-4-2.7-6.6M18.6 7.1c-1.9 1.5-4.1 2.2-6.6 2"/>',
    camera: '<rect x="3" y="6.5" width="18" height="13" rx="2.5"/><path d="m8 6.5 1.4-2h5.2l1.4 2M8.5 13a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Z"/>',
    gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7H8.5a2.5 2.5 0 1 1 2.3-3.5L12 7Zm0 0h3.5a2.5 2.5 0 1 0-2.3-3.5L12 7Z"/>',
    gem: '<path d="m4 8 3-4h10l3 4-8 12L4 8Z"/><path d="M4 8h16M8 4l4 16 4-16"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
    home: '<path d="m3 11 9-8 9 8M5.5 9.5V21h13V9.5M9.5 21v-7h5v7"/>',
    scout: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 7v7M7 10.5h7"/>',
    team: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.5-4 2.3-6 5.5-6s5 2 5.5 6M13.5 15c1-.9 2.2-1.3 3.5-1.3 2.7 0 4.2 1.8 4.5 5.3"/>',
    gamepad: '<path d="M7 8h10a5 5 0 0 1 4.7 6.7l-1.2 3.5a2.5 2.5 0 0 1-4.1 1l-2-2.2H9.6l-2 2.2a2.5 2.5 0 0 1-4.1-1l-1.2-3.5A5 5 0 0 1 7 8Z"/><path d="M7 11v5M4.5 13.5h5M16.5 12h.1M19 15h.1"/>',
    coach: '<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3M8 3.8 12 2l4 1.8M8 15h8"/>',
    cards: '<rect x="5" y="3" width="12" height="16" rx="2"/><path d="m8 7 2-1 2 1 2-1M8 11h6M8 15h4M17 6h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9"/>',
    alert: '<path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v5M12 17.5h.01"/>',
    bat: '<path d="m5 20 2-2 10.2-13a2 2 0 0 1 3 2.6L9 19l-2 1H5ZM6.5 17.5l2 2"/>',
    glove: '<path d="M7 21c-2.6-1.9-3.8-4.1-3.5-6.6l.5-4.2a1.5 1.5 0 0 1 3 .2V6.5a1.5 1.5 0 0 1 3 0V4.8a1.5 1.5 0 0 1 3 0v1.7a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 .2l.4 5.2c.2 3.5-2 6.2-5.5 7.1H7Z"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    bolt: '<path d="m13 2-8 12h7l-1 8 8-12h-7l1-8Z"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 9h8M8 13h8M8 17h5"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5c-.7-.7-1.8-1-3-1-1.7 0-3 .8-3 2s1 1.8 3 2.3 3 1.1 3 2.5-1.3 2.2-3.2 2.2c-1.3 0-2.5-.4-3.3-1.2M12 5.5v13"/>',
    trophy: '<path d="M7 3h10v4c0 4-2 7-5 7S7 11 7 7V3ZM9 14v4M15 14v4M7 21h10M5 5H3v2c0 2.2 1.3 4 4 4M19 5h2v2c0 2.2-1.3 4-4 4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    flame: '<path d="M13 2c1 4-2 5-1 8 1-1 2-2 3-4 3 3 5 6 4 10a7 7 0 0 1-14 0c0-3 2-6 5-9 0 3 1 4 3 5 1-4 0-6 0-10Z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    book: '<path d="M3 5a4 4 0 0 1 4-2h4v17H7a4 4 0 0 0-4 2V5ZM21 5a4 4 0 0 0-4-2h-4v17h4a4 4 0 0 1 4 2V5Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M6.1 8A7 7 0 0 1 18 6l2 6M17.9 16A7 7 0 0 1 6 18l-2-6"/>',
    heart: '<path d="M20.8 5.8a5.5 5.5 0 0 0-7.8 0L12 7l-1-1.2a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/>',
    shield: '<path d="M12 2 4 5v6c0 5 3.2 8.7 8 11 4.8-2.3 8-6 8-11V5l-8-3Z"/>',
    strength: '<path d="M7 9v6M17 9v6M4 10v4M20 10v4M7 12h10M2 11v2M22 11v2"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    snow: '<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 4l3 3 3-3M9 20l3-3 3 3"/>',
    crown: '<path d="m3 7 4 4 5-7 5 7 4-4-2 11H5L3 7ZM5 21h14"/>',
    medal: '<circle cx="12" cy="15" r="5"/><path d="m8 3 4 7 4-7M9 3h6"/>',
    sparkle: '<path d="m12 2 1.4 5.1L18 9l-4.6 1.9L12 16l-1.4-5.1L6 9l4.6-1.9L12 2ZM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z"/>',
    speed: '<path d="M3 12h10M5 7h11M5 17h8M15 8l5 4-5 4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    moon: '<path d="M20.2 14.4A8.2 8.2 0 1 1 9.6 3.8a6.7 6.7 0 0 0 10.6 10.6Z"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.5 2.5 0 1 1 3.4 2.3c-.8.4-1.1 1-1.1 1.7M12 17h.01"/>'
  });

  const TOKENS = Object.freeze({
    '⚾':'ball','🥎':'ball','📸':'camera','🎁':'gift','💎':'gem','⚙️':'settings','🏠':'home',
    '🔭':'scout','🕵️':'scout','🕵️‍♂️':'scout','🧐':'scout','🎮':'gamepad','🧑‍🏫':'coach',
    '🎴':'cards','⚠️':'alert','🏏':'bat','🧤':'glove','▶':'play','⚡':'bolt','📋':'clipboard',
    '🪙':'coin','🏆':'trophy','🎯':'target','🔥':'flame','📊':'chart','📖':'book','📚':'book',
    '📭':'mail','✅':'check','🔄':'refresh','🔁':'refresh','💔':'heart','🛡️':'shield','💪':'strength',
    '👁':'eye','👁️':'eye','🔒':'lock','🧊':'snow','👑':'crown','🏅':'medal','🎖':'medal',
    '✨':'sparkle','🌟':'sparkle','🎊':'sparkle','🎉':'sparkle','💨':'speed','🏃':'speed',
    '🌍':'globe','🌎':'globe','👔':'user','👨‍👦':'team','🧠':'user','💬':'user','💡':'sparkle',
    '🧭':'target','📐':'target','🔬':'target','🧬':'target','🏋️':'strength','🏥':'shield',
    '📅':'clipboard','🎓':'medal','🥇':'medal','💙':'heart','🌊':'speed','🗽':'user',
    '💥':'flame','💣':'flame','🐛':'user','🐣':'user','🌱':'sparkle','🎩':'user',
    '🌶️':'flame','🎨':'sparkle','🔑':'lock','🗑️':'refresh','🪵':'bat','🚶':'speed',
    '❌':'alert','🚫':'alert','⬇️':'play','🌀':'refresh','💀':'alert','🔧':'settings','⭐':'sparkle',
    '🔱':'crown','🦅':'user','🦁':'user','🐘':'user','✊':'strength','🎖️':'medal',
    '🏟️':'ball','🌡️':'flame','♟️':'target','📦':'gift'
  });

  function cleanClassName(value) {
    return String(value || '').split(/\s+/).filter(Boolean).map(part => part.replace(/[^a-zA-Z0-9_-]/g, '')).filter(Boolean).join(' ');
  }

  function uiIcon(name, options) {
    const opts = options || {};
    const iconName = Object.prototype.hasOwnProperty.call(ICONS, name) ? name : 'question';
    const size = Number.isFinite(Number(opts.size)) ? Math.max(8, Math.min(96, Number(opts.size))) : null;
    const extraClass = cleanClassName(opts.className);
    const className = ['ui-icon', 'ui-icon-' + iconName, extraClass].filter(Boolean).join(' ');
    const sizeStyle = size ? ` style="--ui-icon-size:${size}px"` : '';
    return `<svg class="${className}"${sizeStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[iconName]}</svg>`;
  }

  function uiIconFromToken(token, options) {
    const value = String(token || '');
    if (/^\p{Regional_Indicator}{2}$/u.test(value)) return value;
    return uiIcon(Object.prototype.hasOwnProperty.call(ICONS, value) ? value : (TOKENS[value] || 'question'), options);
  }

  function hydrateUiIcons(scope) {
    const target = scope && scope.querySelectorAll ? scope : root.document;
    if (!target) return;
    target.querySelectorAll('[data-ui-icon]').forEach(node => {
      node.innerHTML = uiIcon(node.getAttribute('data-ui-icon'), {
        className: node.getAttribute('data-icon-class') || '',
        size: node.getAttribute('data-icon-size') || undefined,
      });
    });
  }

  root.uiIcon = uiIcon;
  root.uiIconFromToken = uiIconFromToken;
  root.hydrateUiIcons = hydrateUiIcons;
  root.UI_ICON_TOKENS = TOKENS;

  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => hydrateUiIcons(), { once: true });
    else hydrateUiIcons();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { uiIcon, uiIconFromToken, hydrateUiIcons, ICONS, TOKENS };
})(typeof window !== 'undefined' ? window : globalThis);
