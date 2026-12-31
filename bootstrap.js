/* ============================================================
   Diamond Nations — bootstrap.js
   先載資料，再依序載入遊戲腳本
   ============================================================ */

(function () {
  const SCRIPT_ORDER = [
    'game/icons.js?v=127',
    'players-data.js?v=90',
    'nations-data.js?v=90',
    'game/appearance.js?v=223',
    'game/core.js?v=229',
    'game/api.js?v=187',
    'game/home.js?v=228',
    'game/team.js?v=222',
    'game/gacha.js?v=90',
    'game/app.js?v=228',
    'game/sound.js?v=225',
    'game/weekly.js?v=228',
    'game/match.js?v=228', // 最後載入：結尾會結算上次沒打完的比賽，其他檔案要先準備好
  ];

  function ensureBootSplash() {
    let splash = document.getElementById('boot-splash');
    if (splash) return splash;
    const isDark = document.documentElement.dataset.theme === 'dark';
    splash = document.createElement('div');
    splash.id = 'boot-splash';
    splash.style.cssText = `position:fixed;inset:0;z-index:9998;background:${isDark ? '#101a30' : '#f3f6fb'};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:"Noto Sans TC",sans-serif;text-align:center;padding:24px`;
    splash.innerHTML =
      `<div id="boot-splash-icon" style="width:44px;height:44px;color:${isDark ? '#bdf469' : '#127858'}"></div>` +
      `<div style="font-size:20px;font-weight:900;letter-spacing:.03em;color:${isDark ? '#f4f8ff' : '#152640'}">DIAMOND NATIONS</div>` +
      `<div id="boot-splash-text" style="font-size:12px;color:${isDark ? '#9cb1d0' : '#5c6f8c'};line-height:1.7">正在載入球員資料與遊戲系統...</div>`;
    document.body.appendChild(splash);
    return splash;
  }

  function setBootText(text) {
    const el = document.getElementById('boot-splash-text');
    if (el) el.textContent = text;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error('載入腳本失敗：' + src));
      document.body.appendChild(script);
    });
  }

  // 腳本要依序執行，但可以同時下載；先預載，後面的 loadScript 就不用一支一支等網路。
  function preloadScripts() {
    for (const src of SCRIPT_ORDER) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.href = src;
      document.head.appendChild(link);
    }
  }

  async function boot() {
    ensureBootSplash();
    preloadScripts();
    const dataReady = window.loadStaticGameData();
    dataReady.catch(() => {}); // 錯誤在下面 await 時處理
    try {
      setBootText('正在連接資料來源...');
      await loadScript(SCRIPT_ORDER[0]);
      document.getElementById('boot-splash-icon').innerHTML = window.uiIcon('ball', { size: 42 });
      await dataReady;
      for (const src of SCRIPT_ORDER.slice(1)) {
        setBootText('正在載入 ' + src.replace(/\?.*$/, '') + ' ...');
        await loadScript(src);
      }
      // 主頁在 match.js 之前就畫好了，賽季進度要等全部載入再補上
      window.refreshSeasonBannerSub?.();
      document.getElementById('boot-splash')?.remove();
    } catch (err) {
      console.error('[bootstrap] 啟動失敗：', err);
      setBootText('啟動失敗，請確認 FastAPI 與靜態資料是否可用。');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
