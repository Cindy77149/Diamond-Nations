/* ============================================================
   Diamond Nations — game/icons.js
   Option A: 立體塗裝棒球手遊風 全彩向量圖示 + 15 國向量國旗 + 5 款卡包封繪
   ============================================================ */

(function (root) {
  let _svgUid = 0;

  // All 42 icons designed on a 32x32 grid with full-color layered gradients,
  // specular highlights, and crisp contours. Uses {{u}} placeholder for globally
  // unique gradient IDs so hidden screens never break SVG paint references.
  const ICONS = {
    ball:
      '<defs><radialGradient id="b{{u}}" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="72%" stop-color="#e8edf5"/><stop offset="100%" stop-color="#b7c4d9"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="13" fill="url(#b{{u}})" stroke="#6f809c" stroke-width="1.2"/>' +
      '<path d="M9.6 5.8c3.6 3.5 3.6 16.9 0 20.4M22.4 5.8c-3.6 3.5-3.6 16.9 0 20.4" fill="none" stroke="#d92b3a" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M9.4 10l2.6-1M10.4 13.8l2.7-.4M10.4 18.2l2.7.4M9.4 22l2.6 1M22.6 10l-2.6-1M21.6 13.8l-2.7-.4M21.6 18.2l-2.7.4M22.6 22l-2.6 1" stroke="#d92b3a" stroke-width="1.2" stroke-linecap="round"/>' +
      '<ellipse cx="12.6" cy="9.4" rx="3.2" ry="1.7" transform="rotate(-28 12.6 9.4)" fill="#fff" opacity=".78" stroke="none"/>',

    camera:
      '<defs><linearGradient id="ca{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4d5c78"/><stop offset="100%" stop-color="#1b263d"/></linearGradient><radialGradient id="cl{{u}}" cx="38%" cy="34%" r="65%"><stop offset="0%" stop-color="#a5f3fc"/><stop offset="55%" stop-color="#2563eb"/><stop offset="100%" stop-color="#0f172a"/></radialGradient></defs>' +
      '<path d="M11 6.5h10l1.8 3H9.2l1.8-3z" fill="#c7954c" stroke="#6b4410" stroke-width="1"/>' +
      '<rect x="3.5" y="9" width="25" height="17.5" rx="4" fill="url(#ca{{u}})" stroke="#0f172a" stroke-width="1.2"/>' +
      '<rect x="4.5" y="10" width="23" height="3.2" rx="1.5" fill="#e2e8f0" opacity=".28" stroke="none"/>' +
      '<circle cx="16" cy="18" r="5.8" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.1"/>' +
      '<circle cx="16" cy="18" r="4" fill="url(#cl{{u}})" stroke="none"/>' +
      '<circle cx="14.5" cy="16.4" r="1.2" fill="#fff" opacity=".85" stroke="none"/>' +
      '<circle cx="24" cy="13.2" r="1.3" fill="#f5ca52" stroke="none"/>',

    gift:
      '<defs><linearGradient id="gf{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#1d3f8a"/></linearGradient><linearGradient id="gr{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff0a6"/><stop offset="100%" stop-color="#d9910b"/></linearGradient></defs>' +
      '<rect x="5" y="14" width="22" height="14" rx="2.5" fill="url(#gf{{u}})" stroke="#122759" stroke-width="1.2"/>' +
      '<rect x="3.5" y="9.5" width="25" height="5.5" rx="2" fill="#2563eb" stroke="#122759" stroke-width="1.2"/>' +
      '<rect x="13.8" y="9.5" width="4.4" height="18.5" fill="url(#gr{{u}})" stroke="none"/>' +
      '<path d="M16 9.5c-4.5 0-6.5-2.6-5.2-4.6 1.2-1.8 4.4-.5 5.2 4.6zm0 0c4.5 0 6.5-2.6 5.2-4.6-1.2-1.8-4.4-.5-5.2 4.6z" fill="url(#gr{{u}})" stroke="#9a5c04" stroke-width="1"/>',

    gem:
      '<defs><linearGradient id="gm{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a5f8ff"/><stop offset="48%" stop-color="#29b6f6"/><stop offset="100%" stop-color="#0b55b0"/></linearGradient></defs>' +
      '<polygon points="8,5.5 24,5.5 29,13 16,28 3,13" fill="url(#gm{{u}})" stroke="#093f85" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<polygon points="11,5.5 21,5.5 23,13 9,13" fill="#d4fbff" opacity=".78" stroke="none"/>' +
      '<polygon points="9,13 23,13 16,28" fill="#1486e3" opacity=".55" stroke="none"/>' +
      '<polygon points="16,13 23,13 16,28" fill="#09489c" opacity=".5" stroke="none"/>' +
      '<path d="M10.5 9.2h4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',

    settings:
      '<defs><linearGradient id="st{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs>' +
      '<path d="M13.5 3.8h5l.8 3.1a9.4 9.4 0 0 1 2.4 1l2.7-1.6 3.5 3.5-1.6 2.7c.4.8.8 1.6 1 2.4l3.1.8v5l-3.1.8a9.4 9.4 0 0 1-1 2.4l1.6 2.7-3.5 3.5-2.7-1.6a9.4 9.4 0 0 1-2.4 1l-.8 3.1h-5l-.8-3.1a9.4 9.4 0 0 1-2.4-1l-2.7 1.6-3.5-3.5 1.6-2.7a9.4 9.4 0 0 1-1-2.4l-3.1-.8v-5l3.1-.8c.2-.8.6-1.6 1-2.4L4.1 9.8l3.5-3.5 2.7 1.6c.8-.4 1.6-.8 2.4-1l.8-3.1z" transform="scale(.86) translate(2.6,2.6)" fill="url(#st{{u}})" stroke="#1e293b" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<circle cx="16" cy="16" r="5" fill="#152640" stroke="#e2e8f0" stroke-width="1.2"/>' +
      '<circle cx="16" cy="16" r="2.2" fill="#bdf469" stroke="none"/>',

    home:
      '<defs><linearGradient id="hm{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#d4e0f2"/></linearGradient></defs>' +
      '<polygon points="5.5,5.5 26.5,5.5 26.5,17.2 16,27.5 5.5,17.2" fill="#152640" stroke="#0b1528" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<polygon points="8.4,8.4 23.6,8.4 23.6,16.2 16,23.8 8.4,16.2" fill="url(#hm{{u}})" stroke="none"/>' +
      '<polygon points="11.4,11 20.6,11 20.6,15.3 16,19.8 11.4,15.3" fill="#88d838" stroke="none"/>',

    scout:
      '<defs><radialGradient id="sc{{u}}" cx="36%" cy="34%" r="68%"><stop offset="0%" stop-color="#e3ffcf"/><stop offset="52%" stop-color="#52d18c"/><stop offset="100%" stop-color="#117857"/></radialGradient></defs>' +
      '<path d="M20.6 20.6L28 28" stroke="#1b2f52" stroke-width="4.2" stroke-linecap="round"/>' +
      '<path d="M20.6 20.6L28 28" stroke="#476699" stroke-width="1.4" stroke-linecap="round"/>' +
      '<circle cx="14" cy="14" r="9.6" fill="url(#sc{{u}})" stroke="#152640" stroke-width="2.1"/>' +
      '<circle cx="14" cy="14" r="4.6" fill="none" stroke="#0c2419" stroke-width="1.3" opacity=".62"/>' +
      '<path d="M14 7.5v13M7.5 14h13" stroke="#0c2419" stroke-width="1.2" opacity=".45"/>' +
      '<ellipse cx="10.8" cy="10.2" rx="2.4" ry="1.3" transform="rotate(-35 10.8 10.2)" fill="#fff" opacity=".82" stroke="none"/>',

    team:
      '<defs><linearGradient id="tm{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#152c5b"/></linearGradient></defs>' +
      '<circle cx="22.5" cy="10.8" r="3.4" fill="#64748b" stroke="#1e293b" stroke-width="1"/>' +
      '<path d="M18.5 25c0-4.2 1.8-7 5-7s5 2.8 5 7h-10z" fill="#475569" stroke="#1e293b" stroke-width="1"/>' +
      '<circle cx="12.5" cy="10" r="4.4" fill="#f8d4a6" stroke="#152640" stroke-width="1.1"/>' +
      '<path d="M8.4 8.8c0-2.6 2-4.2 4.1-4.2s4.1 1.6 4.1 4.2H8.4z" fill="#152640" stroke="none"/>' +
      '<path d="M4.2 26.5c0-5.4 3.4-9 8.3-9s8.3 3.6 8.3 9H4.2z" fill="url(#tm{{u}})" stroke="#0e1e40" stroke-width="1.2"/>' +
      '<polygon points="12.5,19.5 13.4,21.5 15.6,21.7 13.9,23.1 14.4,25.2 12.5,24.1 10.6,25.2 11.1,23.1 9.4,21.7 11.6,21.5" fill="#bdf469" stroke="none"/>',

    gamepad:
      '<defs><linearGradient id="gp{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff5e6c"/><stop offset="100%" stop-color="#b51a31"/></linearGradient></defs>' +
      '<path d="M16 3l11 4.4v8.8c0 6.8-4.7 11.2-11 13.3-6.3-2.1-11-6.5-11-13.3V7.4L16 3z" fill="url(#gp{{u}})" stroke="#700d1c" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M16 5.8l8.2 3.3v6.9c0 5-3.4 8.3-8.2 10V5.8z" fill="#fff" opacity=".15" stroke="none"/>' +
      '<polygon points="16,9.4 22.2,15.6 16,21.8 9.8,15.6" fill="none" stroke="#fff" stroke-width="2"/>' +
      '<circle cx="16" cy="15.6" r="2.3" fill="#bdf469" stroke="none"/>',

    coach:
      '<defs><linearGradient id="cp{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2e5294"/><stop offset="100%" stop-color="#13254a"/></linearGradient></defs>' +
      '<path d="M6 19.6c0-6.5 4.2-11 10-11s10 4.5 10 11H6z" fill="url(#cp{{u}})" stroke="#0d1933" stroke-width="1.2"/>' +
      '<path d="M4.4 19.6h23.2c1.6 0 2.2 1.8.8 2.8-2.4 1.6-7.1 2.2-12.4 2.2s-10-.6-12.4-2.2c-1.4-1-.8-2.8.8-2.8z" fill="#1e3869" stroke="#0d1933" stroke-width="1.2"/>' +
      '<circle cx="16" cy="7.6" r="2" fill="#f5b82e" stroke="none"/>' +
      '<polygon points="16,11.4 17.5,14.4 20.6,14.8 18.3,16.8 18.9,19.3 16,17.9 13.1,19.3 13.7,16.8 11.4,14.8 14.5,14.4" fill="#bdf469" stroke="none"/>',

    cards:
      '<defs><linearGradient id="c1{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#3b1d8c"/></linearGradient><linearGradient id="c2{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe575"/><stop offset="100%" stop-color="#d48806"/></linearGradient></defs>' +
      '<rect x="4" y="7" width="14" height="20" rx="2.6" transform="rotate(-10 11 17)" fill="url(#c1{{u}})" stroke="#231059" stroke-width="1.1"/>' +
      '<rect x="12" y="5" width="15" height="21" rx="2.6" transform="rotate(6 19.5 15.5)" fill="url(#c2{{u}})" stroke="#8c5400" stroke-width="1.1"/>' +
      '<polygon points="19.5,10 21,13.5 24.5,13.8 21.8,16.2 22.6,19.6 19.5,17.8 16.4,19.6 17.2,16.2 14.5,13.8 18,13.5" fill="#fff" stroke="none"/>',

    alert:
      '<defs><linearGradient id="al{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe066"/><stop offset="100%" stop-color="#e69500"/></linearGradient></defs>' +
      '<path d="M16 4L28.5 26.5H3.5L16 4z" fill="url(#al{{u}})" stroke="#9a5c04" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M16 11.5v7.2" stroke="#152640" stroke-width="2.6" stroke-linecap="round"/>' +
      '<circle cx="16" cy="22.4" r="1.5" fill="#152640" stroke="none"/>',

    bat:
      '<defs><linearGradient id="bt{{u}}" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#8c4f1c"/><stop offset="46%" stop-color="#e5a95e"/><stop offset="100%" stop-color="#fae0ad"/></linearGradient></defs>' +
      '<path d="M5.5 26.5c-.8-.8-.5-2 .5-2.7l3.3-2.5 11.4-13.5c2-2.4 5-3.5 6.8-1.7s.7 4.8-1.7 6.8L12.3 24.3l-2.5 3.3c-.7 1-1.9 1.3-2.7.5l-1.6-1.6z" fill="url(#bt{{u}})" stroke="#6e3a10" stroke-width="1.2"/>' +
      '<path d="M8.5 21.8l2.8 2.8M11.2 19.2l2.6 2.6" stroke="#1d2f4f" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M18.2 10.6l5.6-5.2" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>',

    glove:
      '<defs><linearGradient id="gl{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#d9853b"/><stop offset="100%" stop-color="#8a4012"/></linearGradient></defs>' +
      '<path d="M8 25c-2.8-2.5-3.8-7-2.6-11.4.8-2.8 3.2-3.4 4.5-1.2L10.8 7c.5-2.2 3-2.4 3.6-.3l.5 2.3.9-3.3c.6-2 3.2-1.8 3.5.3l.3 3.4 1.4-2.5c1-1.7 3.4-.8 3.1 1.2l-.9 5.3 2.5-.6c1.8-.4 3 1.4 1.8 3.1C24.8 20.5 22.8 26 17.4 27.6c-3.8 1.1-7.2-.6-9.4-2.6z" fill="url(#gl{{u}})" stroke="#5c2808" stroke-width="1.2"/>' +
      '<path d="M11 19.8c2.2 2.4 6.2 2.6 8.8.2" fill="none" stroke="#f7c88a" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="15.4" cy="16.2" r="3.4" fill="#fff" stroke="#d92b3a" stroke-width="1.1"/>',

    play:
      '<defs><linearGradient id="pl{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bdf469"/><stop offset="100%" stop-color="#199463"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="12.5" fill="url(#pl{{u}})" stroke="#0f5e3e" stroke-width="1.2"/>' +
      '<polygon points="13,10 23.5,16 13,22" fill="#102217" stroke="none"/>',

    bolt:
      '<defs><linearGradient id="bl{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff099"/><stop offset="50%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>' +
      '<polygon points="18,3 7.5,17.5 15.2,17.5 13.5,29 24.5,14 16.8,14" fill="url(#bl{{u}})" stroke="#92400e" stroke-width="1.2" stroke-linejoin="round"/>',

    clipboard:
      '<defs><linearGradient id="cb{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c446e"/><stop offset="100%" stop-color="#13213b"/></linearGradient></defs>' +
      '<rect x="6" y="6" width="20" height="23" rx="3" fill="url(#cb{{u}})" stroke="#0c1527" stroke-width="1.2"/>' +
      '<rect x="9" y="10" width="14" height="16" rx="1.5" fill="#f8fafc" stroke="none"/>' +
      '<rect x="11.5" y="3.5" width="9" height="4.8" rx="1.6" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>' +
      '<path d="M11.5 14.5h9M11.5 18.5h9M11.5 22.5h6" stroke="#127858" stroke-width="1.7" stroke-linecap="round"/>',

    coin:
      '<defs><radialGradient id="cn{{u}}" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#b56f04"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="12.5" fill="url(#cn{{u}})" stroke="#8a5002" stroke-width="1.3"/>' +
      '<circle cx="16" cy="16" r="9.2" fill="none" stroke="#fff7d6" stroke-width="1.2" opacity=".75"/>' +
      '<polygon points="16,10.5 20.5,16 16,21.5 11.5,16" fill="#8a5002" stroke="none"/>' +
      '<polygon points="16,12.5 18.5,16 16,19.5 13.5,16" fill="#fff4b8" stroke="none"/>',

    trophy:
      '<defs><linearGradient id="tr{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0a6"/><stop offset="45%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#b26e06"/></linearGradient></defs>' +
      '<path d="M9 7H5c0 5.5 2.5 8 5.8 8.3M23 7h4c0 5.5-2.5 8-5.8 8.3" fill="none" stroke="#d6910a" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M9 5h14v8.2c0 4.2-3 7.2-7 7.2s-7-3-7-7.2V5z" fill="url(#tr{{u}})" stroke="#9a5c04" stroke-width="1.2"/>' +
      '<rect x="13.8" y="20" width="4.4" height="4.5" fill="#d6910a" stroke="none"/>' +
      '<rect x="9.5" y="24.2" width="13" height="3.3" rx="1.4" fill="#9a5c04" stroke="none"/>' +
      '<path d="M12.5 8v5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".78"/>',

    target:
      '<circle cx="16" cy="16" r="12.5" fill="#dc2626" stroke="#8a1515" stroke-width="1.2"/>' +
      '<circle cx="16" cy="16" r="8.5" fill="#ffffff" stroke="none"/>' +
      '<circle cx="16" cy="16" r="5" fill="#dc2626" stroke="none"/>' +
      '<circle cx="16" cy="16" r="2.1" fill="#f5ca52" stroke="none"/>',

    flame:
      '<defs><linearGradient id="fl{{u}}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#dc2626"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs>' +
      '<path d="M16.5 3.5c3.5 4.2 8.5 8.2 8.5 14.5a9 9 0 0 1-18 0c0-3.2 1.6-6.2 3.8-8.2.2 2.4 1.5 3.6 2.8 4-.8-3.8.5-7.4 2.9-10.3z" fill="url(#fl{{u}})" stroke="#9a3412" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M16 14.5c2 2.4 4 4.2 4 6.8a4 4 0 0 1-8 0c0-2.2 1.4-4 4-6.8z" fill="#fef08a" stroke="none"/>',

    chart:
      '<rect x="5" y="16" width="5.5" height="11" rx="1.6" fill="#3b82f6" stroke="#1d4ed8" stroke-width="1"/>' +
      '<rect x="13.2" y="10.5" width="5.5" height="16.5" rx="1.6" fill="#10b981" stroke="#047857" stroke-width="1"/>' +
      '<rect x="21.5" y="5.5" width="5.5" height="21.5" rx="1.6" fill="#f5b82e" stroke="#b45309" stroke-width="1"/>' +
      '<path d="M4 27.5h24" stroke="#334155" stroke-width="1.8" stroke-linecap="round"/>',

    book:
      '<defs><linearGradient id="bk{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>' +
      '<path d="M4 7.5C4 6 5.2 5 6.8 5H15v21.5H6.8C5.2 26.5 4 25.5 4 24V7.5z" fill="url(#bk{{u}})" stroke="#0f1f4d" stroke-width="1.2"/>' +
      '<path d="M28 7.5C28 6 26.8 5 25.2 5H17v21.5h8.2c1.6 0 2.8-1 2.8-2.5V7.5z" fill="url(#bk{{u}})" stroke="#0f1f4d" stroke-width="1.2"/>' +
      '<rect x="6.5" y="7.5" width="7.2" height="16.5" rx="1" fill="#f8fafc" stroke="none"/>' +
      '<rect x="18.3" y="7.5" width="7.2" height="16.5" rx="1" fill="#f8fafc" stroke="none"/>' +
      '<path d="M20.5 7.5h3v8l-1.5-1.4-1.5 1.4v-8z" fill="#ef4444" stroke="none"/>',

    mail:
      '<defs><linearGradient id="ml{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#dbe4f3"/></linearGradient></defs>' +
      '<rect x="3.5" y="7" width="25" height="18" rx="3" fill="url(#ml{{u}})" stroke="#334a70" stroke-width="1.3"/>' +
      '<path d="M4.5 8.5L16 17.5l11.5-9" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="25.5" cy="9" r="3" fill="#ef4444" stroke="#fff" stroke-width="1"/>',

    check:
      '<defs><linearGradient id="ck{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bdf469"/><stop offset="100%" stop-color="#128558"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="12.5" fill="url(#ck{{u}})" stroke="#0b5c3d" stroke-width="1.2"/>' +
      '<path d="M10.2 16.4l4 4.1 7.8-8.6" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',

    refresh:
      '<circle cx="16" cy="16" r="12" fill="#e8f1ff" stroke="#3b82f6" stroke-width="1.2"/>' +
      '<path d="M22.2 12.2A7.2 7.2 0 0 0 9.8 11.4M9.8 19.8a7.2 7.2 0 0 0 12.4.8" fill="none" stroke="#1d4ed8" stroke-width="2.2" stroke-linecap="round"/>' +
      '<polygon points="23.5,8.2 23.2,13.6 18.2,12.5" fill="#1d4ed8" stroke="none"/>' +
      '<polygon points="8.5,23.8 8.8,18.4 13.8,19.5" fill="#128558" stroke="none"/>',

    heart:
      '<defs><linearGradient id="ht{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6b7a"/><stop offset="100%" stop-color="#be123c"/></linearGradient></defs>' +
      '<path d="M16 27.2S4.5 20.2 4.5 12.2C4.5 8 7.8 5 11.5 5c2.1 0 3.7 1.1 4.5 2.7C16.8 6.1 18.4 5 20.5 5c3.7 0 7 3 7 7.2 0 8-11.5 15-11.5 15z" fill="url(#ht{{u}})" stroke="#881337" stroke-width="1.2"/>' +
      '<ellipse cx="10.4" cy="10.2" rx="2.4" ry="1.3" transform="rotate(-32 10.4 10.2)" fill="#fff" opacity=".68" stroke="none"/>',

    shield:
      '<defs><linearGradient id="sh{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#172e66"/></linearGradient></defs>' +
      '<path d="M16 3.2l11 4.2v8.6c0 6.8-4.7 11.2-11 13.2-6.3-2-11-6.4-11-13.2V7.4L16 3.2z" fill="url(#sh{{u}})" stroke="#0d1b3d" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M16 6l8 3.1v6.7c0 4.8-3.3 8.1-8 9.7V6z" fill="#fff" opacity=".16" stroke="none"/>' +
      '<path d="M11.2 15.8l3.5 3.5 6.4-6.8" fill="none" stroke="#bdf469" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',

    strength:
      '<rect x="7" y="14" width="18" height="4" rx="1.5" fill="#94a3b8" stroke="#334155" stroke-width="1"/>' +
      '<rect x="4" y="9" width="5" height="14" rx="2" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.1"/>' +
      '<rect x="23" y="9" width="5" height="14" rx="2" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.1"/>' +
      '<rect x="8.8" y="11" width="3" height="10" rx="1.2" fill="#f5b82e" stroke="#92400e" stroke-width="1"/>' +
      '<rect x="20.2" y="11" width="3" height="10" rx="1.2" fill="#f5b82e" stroke="#92400e" stroke-width="1"/>',

    eye:
      '<path d="M3.2 16c2.6-5.2 7.2-8.2 12.8-8.2S26.2 10.8 28.8 16c-2.6 5.2-7.2 8.2-12.8 8.2S5.8 21.2 3.2 16z" fill="#ffffff" stroke="#152640" stroke-width="1.6"/>' +
      '<circle cx="16" cy="16" r="5.2" fill="#2563eb" stroke="#152640" stroke-width="1"/>' +
      '<circle cx="16" cy="16" r="2.5" fill="#0f172a" stroke="none"/>' +
      '<circle cx="14.4" cy="14.2" r="1.2" fill="#fff" stroke="none"/>',

    lock:
      '<defs><linearGradient id="lk{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient></defs>' +
      '<path d="M10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14" fill="none" stroke="#64748b" stroke-width="2.8" stroke-linecap="round"/>' +
      '<rect x="6.5" y="13.5" width="19" height="14" rx="3" fill="url(#lk{{u}})" stroke="#854d0e" stroke-width="1.2"/>' +
      '<circle cx="16" cy="19.5" r="2" fill="#152640" stroke="none"/>' +
      '<path d="M16 21v3" stroke="#152640" stroke-width="2" stroke-linecap="round"/>',

    snow:
      '<circle cx="16" cy="16" r="12" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.2"/>' +
      '<path d="M16 6.5v19M7.8 11.2l16.4 9.6M24.2 11.2L7.8 20.8" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="16" cy="16" r="2.6" fill="#fff" stroke="#0284c7" stroke-width="1.4"/>',

    crown:
      '<defs><linearGradient id="cr{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff0a6"/><stop offset="50%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>' +
      '<path d="M4.5 23.5L3.5 10l6.8 5.2L16 6.5l5.7 8.7L28.5 10l-1 13.5h-23z" fill="url(#cr{{u}})" stroke="#8a4c03" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<rect x="4.5" y="23.5" width="23" height="3.2" rx="1.4" fill="#9a5c04" stroke="none"/>' +
      '<circle cx="16" cy="18.2" r="2" fill="#ef4444" stroke="none"/>' +
      '<circle cx="10.2" cy="19.2" r="1.4" fill="#38bdf8" stroke="none"/>' +
      '<circle cx="21.8" cy="19.2" r="1.4" fill="#38bdf8" stroke="none"/>',

    medal:
      '<defs><radialGradient id="md{{u}}" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs>' +
      '<polygon points="9,3.5 15,3.5 17.5,14 12.5,14" fill="#dc2626" stroke="#7f1d1d" stroke-width="1"/>' +
      '<polygon points="23,3.5 17,3.5 14.5,14 19.5,14" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1"/>' +
      '<circle cx="16" cy="20" r="8.2" fill="url(#md{{u}})" stroke="#8a5002" stroke-width="1.2"/>' +
      '<polygon points="16,14.8 17.4,18 20.8,18.3 18.2,20.5 19,23.8 16,22 13,23.8 13.8,20.5 11.2,18.3 14.6,18" fill="#fff8d6" stroke="none"/>',

    sparkle:
      '<defs><linearGradient id="sp{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff7b2"/><stop offset="55%" stop-color="#f5b82e"/><stop offset="100%" stop-color="#f97316"/></linearGradient></defs>' +
      '<path d="M15 3l3.2 8.8L27 15l-8.8 3.2L15 27l-3.2-8.8L3 15l8.8-3.2L15 3z" fill="url(#sp{{u}})" stroke="#b45309" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M25.5 4.5l1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.1 1.1-3z" fill="#bdf469" stroke="none"/>',

    speed:
      '<defs><linearGradient id="sd{{u}}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#bdf469"/></linearGradient></defs>' +
      '<path d="M4 11h10M3 16h12M6 21h9" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>' +
      '<polygon points="15,8 28.5,16 15,24 18.5,16" fill="url(#sd{{u}})" stroke="#0f5e3e" stroke-width="1.2" stroke-linejoin="round"/>',

    globe:
      '<defs><radialGradient id="gb{{u}}" cx="35%" cy="32%" r="70%"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="58%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a8a"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="12.5" fill="url(#gb{{u}})" stroke="#172554" stroke-width="1.2"/>' +
      '<path d="M9 9.5c2.2 0 4 1.5 4.2 3.2.2 1.8-1.4 2.5-1.2 4.3.2 1.8 2 2.4 1.6 4.4-.3 1.5-2.2 2.5-4 1.8C6.8 21.5 5.4 19 5.4 16c0-3 1.4-5.2 3.6-6.5zM20 7.5c2.6 1.2 4.8 3.6 5.4 6.5-1.4.4-2.8-.4-3.8.5-1 .9-.6 2.8-1.8 3.8-1.2 1-2.8.2-3-1.4-.2-1.5 1-3 1-4.8 0-1.8.8-3.5 2.2-4.6z" fill="#4ade80" opacity=".88" stroke="none"/>' +
      '<ellipse cx="12.5" cy="9.2" rx="3.4" ry="1.6" transform="rotate(-24 12.5 9.2)" fill="#fff" opacity=".45" stroke="none"/>',

    user:
      '<defs><linearGradient id="us{{u}}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>' +
      '<circle cx="16" cy="10.5" r="5" fill="#f8d4a6" stroke="#152640" stroke-width="1.2"/>' +
      '<path d="M6 27c0-5.8 4.4-9.5 10-9.5s10 3.7 10 9.5H6z" fill="url(#us{{u}})" stroke="#152640" stroke-width="1.2" stroke-linejoin="round"/>',

    sun:
      '<defs><radialGradient id="sn{{u}}" cx="38%" cy="35%" r="65%"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="6.4" fill="url(#sn{{u}})" stroke="#b45309" stroke-width="1.2"/>' +
      '<path d="M16 4v3.2M16 24.8V28M4 16h3.2M24.8 16H28M7.5 7.5l2.3 2.3M22.2 22.2l2.3 2.3M24.5 7.5l-2.3 2.3M9.8 22.2l-2.3 2.3" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/>',

    moon:
      '<defs><linearGradient id="mn{{u}}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#eab308"/></linearGradient></defs>' +
      '<path d="M24.5 19.6A10.2 10.2 0 0 1 12.4 7.5a10.2 10.2 0 1 0 12.1 12.1z" fill="url(#mn{{u}})" stroke="#a16207" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<circle cx="22" cy="9" r="1.4" fill="#bdf469" stroke="none"/>' +
      '<circle cx="25.5" cy="13" r="1" fill="#fde047" stroke="none"/>',

    question:
      '<circle cx="16" cy="16" r="12" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.2"/>' +
      '<path d="M12.6 12.5a3.5 3.5 0 0 1 6.7 1.2c0 2-2.8 2.4-2.8 4.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="16.5" cy="22.4" r="1.5" fill="#bdf469" stroke="none"/>',
  };

  // Option A rounded vector flag artwork (24x17 viewBox, zero OS emoji)
  const FLAGS = {
    tw:
      '<rect width="24" height="17" fill="#d92027"/>' +
      '<rect width="12" height="9" fill="#002b7f"/>' +
      '<circle cx="6" cy="4.5" r="2.4" fill="#fff"/>' +
      '<circle cx="6" cy="4.5" r="1.7" fill="#002b7f"/>' +
      '<circle cx="6" cy="4.5" r="1.25" fill="#fff"/>',
    jp:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<circle cx="12" cy="8.5" r="4.6" fill="#bc002d"/>',
    us:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<g fill="#b22234"><rect y="0" width="24" height="2.4"/><rect y="4.8" width="24" height="2.4"/><rect y="9.6" width="24" height="2.4"/><rect y="14.4" width="24" height="2.6"/></g>' +
      '<rect width="11" height="9.6" fill="#3c3b6e"/>' +
      '<g fill="#ffffff"><circle cx="3" cy="2.6" r=".8"/><circle cx="6" cy="2.6" r=".8"/><circle cx="9" cy="2.6" r=".8"/><circle cx="4.5" cy="5" r=".8"/><circle cx="7.5" cy="5" r=".8"/><circle cx="3" cy="7.4" r=".8"/><circle cx="6" cy="7.4" r=".8"/><circle cx="9" cy="7.4" r=".8"/></g>',
    kr:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<path d="M12 4.5a4 4 0 0 1 0 8 2 2 0 0 1 0-4 2 2 0 0 0 0-4z" fill="#cd2e3a"/>' +
      '<path d="M12 12.5a4 4 0 0 1 0-8 2 2 0 0 0 0 4 2 2 0 0 1 0 4z" fill="#0047a0"/>' +
      '<g stroke="#111827" stroke-width="1" stroke-linecap="round"><path d="M4 4.2l2.4-1.6M4.8 5.4l2.4-1.6M17.6 2.6l2.4 1.6M16.8 3.8l2.4 1.6M4 12.8l2.4 1.6M4.8 11.6l2.4 1.6M17.6 14.4l2.4-1.6M16.8 13.2l2.4-1.6"/></g>',
    do:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<rect x="0" y="0" width="10.2" height="7" fill="#002d62"/>' +
      '<rect x="13.8" y="0" width="10.2" height="7" fill="#ce1126"/>' +
      '<rect x="0" y="10" width="10.2" height="7" fill="#ce1126"/>' +
      '<rect x="13.8" y="10" width="10.2" height="7" fill="#002d62"/>' +
      '<circle cx="12" cy="8.5" r="2.1" fill="#1b7a3d"/>' +
      '<circle cx="12" cy="8.5" r="1" fill="#f5b82e"/>',
    ve:
      '<rect width="24" height="5.7" fill="#f7c927"/>' +
      '<rect y="5.7" width="24" height="5.7" fill="#00247d"/>' +
      '<rect y="11.4" width="24" height="5.6" fill="#cf142b"/>' +
      '<path d="M7.5 10a5.2 5.2 0 0 1 9 0" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="1.1 1.3" stroke-linecap="round"/>',
    cu:
      '<rect width="24" height="17" fill="#002a8f"/>' +
      '<rect y="3.4" width="24" height="3.4" fill="#ffffff"/>' +
      '<rect y="10.2" width="24" height="3.4" fill="#ffffff"/>' +
      '<polygon points="0,0 11,8.5 0,17" fill="#cf142b"/>' +
      '<polygon points="3.9,5.8 4.6,7.8 6.7,7.8 5,9.1 5.6,11.1 3.9,9.9 2.2,11.1 2.8,9.1 1.1,7.8 3.2,7.8" fill="#ffffff"/>',
    pr:
      '<rect width="24" height="17" fill="#ed0000"/>' +
      '<rect y="3.4" width="24" height="3.4" fill="#ffffff"/>' +
      '<rect y="10.2" width="24" height="3.4" fill="#ffffff"/>' +
      '<polygon points="0,0 11,8.5 0,17" fill="#0050f0"/>' +
      '<polygon points="3.9,5.8 4.6,7.8 6.7,7.8 5,9.1 5.6,11.1 3.9,9.9 2.2,11.1 2.8,9.1 1.1,7.8 3.2,7.8" fill="#ffffff"/>',
    mx:
      '<rect width="8" height="17" fill="#006847"/>' +
      '<rect x="8" width="8" height="17" fill="#ffffff"/>' +
      '<rect x="16" width="8" height="17" fill="#ce1126"/>' +
      '<circle cx="12" cy="8.5" r="2" fill="#8b5a2b"/>',
    ca:
      '<rect width="6.5" height="17" fill="#d80621"/>' +
      '<rect x="6.5" width="11" height="17" fill="#ffffff"/>' +
      '<rect x="17.5" width="6.5" height="17" fill="#d80621"/>' +
      '<polygon points="12,4.5 13.5,8 16,7.2 14.5,10 15.8,11 12.6,11 12.6,13.2 11.4,13.2 11.4,11 8.2,11 9.5,10 8,7.2 10.5,8" fill="#d80621"/>',
    nl:
      '<rect width="24" height="5.7" fill="#ae1c28"/>' +
      '<rect y="5.7" width="24" height="5.7" fill="#ffffff"/>' +
      '<rect y="11.4" width="24" height="5.6" fill="#21468b"/>',
    it:
      '<rect width="8" height="17" fill="#009246"/>' +
      '<rect x="8" width="8" height="17" fill="#ffffff"/>' +
      '<rect x="16" width="8" height="17" fill="#ce2b37"/>',
    de:
      '<rect width="24" height="5.7" fill="#111827"/>' +
      '<rect y="5.7" width="24" height="5.7" fill="#dd0000"/>' +
      '<rect y="11.4" width="24" height="5.6" fill="#ffce00"/>',
    au:
      '<rect width="24" height="17" fill="#012169"/>' +
      '<path d="M0 0l11 8.5M11 0L0 8.5" stroke="#ffffff" stroke-width="1.6"/>' +
      '<path d="M5.5 0v8.5M0 4.25h11" stroke="#ffffff" stroke-width="2.4"/>' +
      '<path d="M5.5 0v8.5M0 4.25h11" stroke="#e4002b" stroke-width="1.3"/>' +
      '<g fill="#ffffff"><circle cx="18" cy="5" r="1.2"/><circle cx="20.5" cy="9" r="1"/><circle cx="17.5" cy="12.5" r="1.3"/><circle cx="6" cy="12.8" r="1.5"/></g>',
    eu:
      '<rect width="24" height="17" fill="#003399"/>' +
      '<circle cx="12" cy="8.5" r="4.8" fill="none" stroke="#ffcc00" stroke-width="1.6" stroke-dasharray="1.3 2.1" stroke-linecap="round"/>',
    pa:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<rect x="12" y="0" width="12" height="8.5" fill="#d21034"/>' +
      '<rect x="0" y="8.5" width="12" height="8.5" fill="#005293"/>' +
      '<circle cx="6" cy="4.25" r="1.9" fill="#005293"/>' +
      '<circle cx="18" cy="12.75" r="1.9" fill="#d21034"/>',
    co:
      '<rect width="24" height="8.5" fill="#fcd116"/>' +
      '<rect y="8.5" width="24" height="4.25" fill="#003893"/>' +
      '<rect y="12.75" width="24" height="4.25" fill="#ce1126"/>',
    gb:
      '<rect width="24" height="17" fill="#012169"/>' +
      '<path d="M0 0l24 17M24 0L0 17" stroke="#ffffff" stroke-width="3.2"/>' +
      '<path d="M0 0l24 17M24 0L0 17" stroke="#c8102e" stroke-width="1.4"/>' +
      '<path d="M12 0v17M0 8.5h24" stroke="#ffffff" stroke-width="4.4"/>' +
      '<path d="M12 0v17M0 8.5h24" stroke="#c8102e" stroke-width="2.4"/>',
    br:
      '<rect width="24" height="17" fill="#009c3b"/>' +
      '<polygon points="12,2.2 21.5,8.5 12,14.8 2.5,8.5" fill="#ffdf00"/>' +
      '<circle cx="12" cy="8.5" r="3.4" fill="#002776"/>' +
      '<path d="M8.8 8a5.5 5.5 0 0 1 6.4 1" fill="none" stroke="#ffffff" stroke-width="1"/>',
    cz:
      '<rect width="24" height="8.5" fill="#ffffff"/>' +
      '<rect y="8.5" width="24" height="8.5" fill="#d7141a"/>' +
      '<polygon points="0,0 11.5,8.5 0,17" fill="#11457e"/>',
    il:
      '<rect width="24" height="17" fill="#ffffff"/>' +
      '<rect y="2" width="24" height="2.2" fill="#0038b8"/>' +
      '<rect y="12.8" width="24" height="2.2" fill="#0038b8"/>' +
      '<polygon points="12,5.3 14.8,10.2 9.2,10.2" fill="none" stroke="#0038b8" stroke-width="1"/>' +
      '<polygon points="12,11.7 14.8,6.8 9.2,6.8" fill="none" stroke="#0038b8" stroke-width="1"/>',
    ni:
      '<rect width="24" height="5.7" fill="#0067c6"/>' +
      '<rect y="5.7" width="24" height="5.7" fill="#ffffff"/>' +
      '<rect y="11.4" width="24" height="5.6" fill="#0067c6"/>' +
      '<polygon points="12,6.6 13.8,10 10.2,10" fill="#d4a017"/>',
  };

  const FLAG_EMOJI_TO_CODE = {
    '🇹🇼': 'tw', '🇯🇵': 'jp', '🇺🇸': 'us', '🇰🇷': 'kr',
    '🇩🇴': 'do', '🇻🇪': 've', '🇨🇺': 'cu', '🇵🇷': 'pr',
    '🇲🇽': 'mx', '🇨🇦': 'ca', '🇳🇱': 'nl', '🇮🇹': 'it',
    '🇩🇪': 'de', '🇦🇺': 'au', '🇪🇺': 'eu', '🇵🇦': 'pa',
    '🇨🇴': 'co', '🇬🇧': 'gb', '🇧🇷': 'br', '🇨🇿': 'cz',
    '🇮🇱': 'il', '🇳🇮': 'ni',
  };

  const TOKENS = Object.freeze({
    '⚾':'ball','🥎':'ball','📷':'camera','📸':'camera','🎁':'gift','📦':'gift','💎':'gem',
    '⚙️':'settings','⚙':'settings','🔧':'settings','🏠':'home','🔍':'scout','🔎':'scout',
    '🔭':'scout','🕵️':'scout','🕵️‍♂️':'scout','🧐':'scout','👥':'team','👨‍👦':'team',
    '🎮':'gamepad','🏟️':'gamepad','🏟':'gamepad','🧢':'coach','🧑‍🏫':'coach','🎭':'coach',
    '🃏':'cards','🎴':'cards','⚠️':'alert','⚠':'alert','❌':'alert','🚫':'alert','💀':'alert',
    '🏏':'bat','🪵':'bat','🧤':'glove','▶️':'play','▶':'play','⬇️':'play','⚡':'bolt',
    '🌪️':'bolt','🌪':'bolt','📋':'clipboard','📅':'clipboard','🪙':'coin','🏆':'trophy',
    '🎯':'target','🧭':'target','📐':'target','🔬':'target','🧬':'target','♟️':'target',
    '🔥':'flame','💥':'flame','💣':'flame','🌶️':'flame','🌡️':'flame','📊':'chart',
    '📖':'book','📚':'book','✉️':'mail','✉':'mail','📭':'mail','✅':'check',
    '🔄':'refresh','🔁':'refresh','🗑️':'refresh','🌀':'refresh','❤️':'heart','❤':'heart',
    '💔':'heart','💙':'heart','🛡️':'shield','🛡':'shield','🏥':'shield',
    '💪':'strength','💪🏻':'strength','🏋️':'strength','🥊':'strength','✊':'strength',
    '👁':'eye','👁️':'eye','🧠':'eye','🧘':'eye','🔒':'lock','🔑':'lock','❄️':'snow','❄':'snow','🧊':'snow',
    '👑':'crown','🔱':'crown','🏅':'medal','🎖':'medal','🎖️':'medal','🎓':'medal','🥇':'medal',
    '✨':'sparkle','🌟':'sparkle','⭐':'sparkle','🎊':'sparkle','🎉':'sparkle','💡':'sparkle','🌱':'sparkle','🎨':'sparkle',
    '💨':'speed','🏃':'speed','🌊':'speed','🚶':'speed','🦅':'speed',
    '🌍':'globe','🌎':'globe','👤':'user','👔':'user','💬':'user','🗽':'user','🐛':'user','🐣':'user','🎩':'user','🦁':'user','🐘':'user',
    '☀️':'sun','☀':'sun','🌙':'moon','💎⚾':'ball',
    ball:'ball',camera:'camera',gift:'gift',gem:'gem',settings:'settings',home:'home',
    scout:'scout',team:'team',gamepad:'gamepad',coach:'coach',cards:'cards',alert:'alert',
    bat:'bat',glove:'glove',play:'play',bolt:'bolt',clipboard:'clipboard',coin:'coin',
    trophy:'trophy',target:'target',flame:'flame',chart:'chart',book:'book',mail:'mail',
    check:'check',refresh:'refresh',heart:'heart',shield:'shield',strength:'strength',
    eye:'eye',lock:'lock',snow:'snow',crown:'crown',medal:'medal',sparkle:'sparkle',
    speed:'speed',globe:'globe',user:'user',sun:'sun',moon:'moon',question:'question',
  });

  function cleanClassName(value) {
    return String(value || '').replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  }

  function uiIcon(name, options) {
    const opts = options || {};
    const iconName = Object.prototype.hasOwnProperty.call(ICONS, name) ? name : 'question';
    const size = Number.isFinite(Number(opts.size)) && Number(opts.size) > 0 ? Number(opts.size) : null;
    const extraClass = cleanClassName(opts.className);
    const className = ['ui-icon', 'ui-icon-' + iconName, extraClass].filter(Boolean).join(' ');
    const sizeStyle = size ? ` style="--ui-icon-size:${size}px"` : '';
    const uid = ++_svgUid;
    const body = ICONS[iconName].replace(/\{\{u\}\}/g, String(uid));
    return `<svg class="${className}"${sizeStyle} viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  function flagIcon(flagOrCode, options) {
    const opts = options || {};
    const raw = String(flagOrCode || '').trim();
    const code = FLAG_EMOJI_TO_CODE[raw] || raw.toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(FLAGS, code)) {
      return uiIcon('globe', opts);
    }
    const width = Number.isFinite(Number(opts.width)) && Number(opts.width) > 0 ? Number(opts.width) : null;
    const extraClass = cleanClassName(opts.className);
    const className = ['flag-icon', 'flag-icon-' + code, extraClass].filter(Boolean).join(' ');
    const style = width ? ` style="--flag-w:${width}px"` : '';
    const uid = ++_svgUid;
    return `<svg class="${className}"${style} viewBox="0 0 24 17" aria-hidden="true" focusable="false">` +
      `<defs><clipPath id="fc${uid}"><rect width="24" height="17" rx="3"/></clipPath><linearGradient id="fg${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity=".28"/><stop offset="48%" stop-color="#ffffff" stop-opacity="0"/><stop offset="100%" stop-color="#000000" stop-opacity=".12"/></linearGradient></defs>` +
      `<g clip-path="url(#fc${uid})">${FLAGS[code]}<rect width="24" height="17" fill="url(#fg${uid})"/></g>` +
      `<rect x=".45" y=".45" width="23.1" height="16.1" rx="2.6" fill="none" stroke="#0f172a" stroke-opacity=".22" stroke-width=".9"/>` +
      `</svg>`;
  }

  function packCoverSVG(packId) {
    const uid = ++_svgUid;
    if (packId === 'legend') {
      return `<svg class="pack-cover-svg" viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
        `<defs><linearGradient id="pbg${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22194a"/><stop offset="55%" stop-color="#141e3c"/><stop offset="100%" stop-color="#2b214d"/></linearGradient>` +
        `<linearGradient id="pfl${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4b8"/><stop offset="50%" stop-color="#f0b62a"/><stop offset="100%" stop-color="#9e6200"/></linearGradient></defs>` +
        `<rect width="180" height="86" fill="url(#pbg${uid})"/>` +
        `<path d="M-8 86L68 0h26L18 86zM112 86L168 0h22L134 86z" fill="#fff" opacity=".06"/>` +
        `<circle cx="90" cy="43" r="46" fill="#f5b82e" opacity=".14"/>` +
        `<g transform="translate(65,11)">` +
        `<rect width="50" height="64" rx="6" fill="url(#pfl${uid})" stroke="#fff7d4" stroke-width="1.4"/>` +
        `<path d="M0 9h50M0 55h50" stroke="#7a4900" stroke-width="1.2" opacity=".4"/>` +
        `<polygon points="25,18 29,27 38,28 31,34 33,43 25,38 17,43 19,34 12,28 21,27" fill="#152640"/>` +
        `<polygon points="25,21.5 27.6,27.6 34,28.3 29,32.6 30.4,39 25,35.6 19.6,39 21,32.6 16,28.3 22.4,27.6" fill="#bdf469"/>` +
        `</g></svg>`;
    }
    if (packId === 'wbc' || packId === 'limit') {
      return `<svg class="pack-cover-svg" viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
        `<defs><linearGradient id="pbg${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#11224a"/><stop offset="52%" stop-color="#1e3568"/><stop offset="100%" stop-color="#7c162b"/></linearGradient>` +
        `<linearGradient id="pfl${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1f3b78"/><stop offset="100%" stop-color="#0d1a38"/></linearGradient></defs>` +
        `<rect width="180" height="86" fill="url(#pbg${uid})"/>` +
        `<path d="M-8 86L60 0h30L22 86z" fill="#bdf469" opacity=".08"/>` +
        `<path d="M122 86L172 0h20L142 86z" fill="#fff" opacity=".07"/>` +
        `<g transform="translate(65,11)">` +
        `<rect width="50" height="64" rx="6" fill="url(#pfl${uid})" stroke="#f5ca52" stroke-width="1.6"/>` +
        `<path d="M0 9h50M0 55h50" stroke="#f5ca52" stroke-width="1.1" opacity=".45"/>` +
        `<polygon points="25,15 39,29 25,43 11,29" fill="none" stroke="#bdf469" stroke-width="2"/>` +
        `<circle cx="25" cy="29" r="6.5" fill="#fff"/>` +
        `<path d="M21.8 24.4c1.8 2 1.8 7.2 0 9.2M28.2 24.4c-1.8 2-1.8 7.2 0 9.2" fill="none" stroke="#d92b3a" stroke-width="1.4"/>` +
        `<text x="25" y="52.5" text-anchor="middle" fill="#f5ca52" font-size="9.5" font-weight="900" font-family="Arial">WBC</text>` +
        `</g></svg>`;
    }
    if (packId === 'taiwan') {
      return `<svg class="pack-cover-svg" viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
        `<defs><linearGradient id="pbg${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b2c6b"/><stop offset="55%" stop-color="#173e8a"/><stop offset="100%" stop-color="#b81d2b"/></linearGradient></defs>` +
        `<rect width="180" height="86" fill="url(#pbg${uid})"/>` +
        `<path d="M0 58L180 18v68H0z" fill="#d92027" opacity=".45"/>` +
        `<path d="M-10 86L56 0h22L12 86z" fill="#fff" opacity=".09"/>` +
        `<g transform="translate(65,11)">` +
        `<rect width="50" height="64" rx="6" fill="#0f285e" stroke="#e8eefc" stroke-width="1.5"/>` +
        `<path d="M0 8.5h50M0 55.5h50" stroke="#93c5fd" stroke-width="1" opacity=".35"/>` +
        `<rect x="6" y="13" width="38" height="24" rx="3" fill="#d92027"/>` +
        `<rect x="6" y="13" width="19" height="13" rx="2" fill="#002b7f"/>` +
        `<circle cx="15.5" cy="19.5" r="3.8" fill="#fff"/>` +
        `<circle cx="15.5" cy="19.5" r="2.6" fill="#002b7f"/>` +
        `<circle cx="15.5" cy="19.5" r="1.9" fill="#fff"/>` +
        `<text x="25" y="51" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900" font-family="Arial">TPE</text>` +
        `</g></svg>`;
    }
    if (packId === 'retro') {
      return `<svg class="pack-cover-svg" viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
        `<defs><linearGradient id="pbg${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2c190c"/><stop offset="55%" stop-color="#4d2c14"/><stop offset="100%" stop-color="#1f1209"/></linearGradient>` +
        `<linearGradient id="pfl${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f2c48d"/><stop offset="52%" stop-color="#b87132"/><stop offset="100%" stop-color="#6b3b12"/></linearGradient></defs>` +
        `<rect width="180" height="86" fill="url(#pbg${uid})"/>` +
        `<path d="M-8 86L68 0h26L18 86z" fill="#fde68a" opacity=".07"/>` +
        `<g transform="translate(65,11)">` +
        `<rect width="50" height="64" rx="6" fill="url(#pfl${uid})" stroke="#fce3be" stroke-width="1.4"/>` +
        `<path d="M0 9h50M0 55h50" stroke="#3b1d07" stroke-width="1.2" opacity=".45"/>` +
        `<rect x="11" y="20" width="28" height="19" rx="3.5" fill="#1f1610" stroke="#fce3be" stroke-width="1.2"/>` +
        `<circle cx="25" cy="29.5" r="5.5" fill="#cbd5e1"/><circle cx="25" cy="29.5" r="3.5" fill="#1e3a8a"/><circle cx="23.6" cy="28.1" r="1.1" fill="#fff"/>` +
        `<text x="25" y="51.5" text-anchor="middle" fill="#2c1607" font-size="9" font-weight="900" font-family="Arial">RETRO</text>` +
        `</g></svg>`;
    }
    // standard
    return `<svg class="pack-cover-svg" viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
      `<defs><linearGradient id="pbg${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#132544"/><stop offset="55%" stop-color="#1c3b6b"/><stop offset="100%" stop-color="#114b4f"/></linearGradient>` +
      `<linearGradient id="pfl${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e8f1ff"/><stop offset="55%" stop-color="#93b4de"/><stop offset="100%" stop-color="#4d6d9e"/></linearGradient></defs>` +
      `<rect width="180" height="86" fill="url(#pbg${uid})"/>` +
      `<path d="M-8 86L68 0h26L18 86zM115 86L170 0h20L135 86z" fill="#fff" opacity=".07"/>` +
      `<g transform="translate(65,11)">` +
      `<rect width="50" height="64" rx="6" fill="url(#pfl${uid})" stroke="#ffffff" stroke-width="1.4"/>` +
      `<path d="M0 9h50M0 55h50" stroke="#1e3a6d" stroke-width="1.2" opacity=".35"/>` +
      `<circle cx="25" cy="31" r="12.5" fill="#ffffff" stroke="#64748b" stroke-width="1.2"/>` +
      `<path d="M18.8 21.6c3.4 3.4 3.4 15.4 0 18.8M31.2 21.6c-3.4 3.4-3.4 15.4 0 18.8" fill="none" stroke="#d92b3a" stroke-width="1.7" stroke-linecap="round"/>` +
      `</g></svg>`;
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
    target.querySelectorAll('[data-flag-icon]').forEach(node => {
      node.innerHTML = flagIcon(node.getAttribute('data-flag-icon'), {
        className: node.getAttribute('data-flag-class') || '',
        width: node.getAttribute('data-flag-width') || undefined,
      });
    });
  }

  root.uiIcon = uiIcon;
  root.flagIcon = flagIcon;
  root.packCoverSVG = packCoverSVG;
  root.uiIconFromToken = uiIconFromToken;
  root.hydrateUiIcons = hydrateUiIcons;
  root.UI_ICON_TOKENS = TOKENS;

  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => hydrateUiIcons(), { once: true });
    else hydrateUiIcons();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { uiIcon, flagIcon, packCoverSVG, uiIconFromToken, hydrateUiIcons, ICONS, FLAGS, TOKENS };
})(typeof window !== 'undefined' ? window : globalThis);
