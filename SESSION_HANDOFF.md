# Diamond Nations session handoff

更新日期：2026-09-20（Asia/Taipei）

## 接手時先做

1. 執行 `git status --short`，保留「既有使用者變更」列出的檔案。
2. 執行本文件的測試命令；全部通過才開始下一項修改。
3. 若要公開部署，先處理「剩餘高優先事項」中的正式身分驗證。

完成條件：能分辨既有使用者工作與本次安全／抽卡修復，且基準測試為綠燈。

## 專案現況

Diamond Nations 是 WBC 棒球卡牌 PWA：

- 前端：原生 HTML、CSS、classic JavaScript。
- 後端：FastAPI，提供遊戲資產、資料與存檔端點。
- 資料：`data/*.json`，目前有 1,365 名球員、8 個國家、5 種卡包。
- 啟動：`uvicorn main:app --reload`，由 `index.html` → `data-loader.js` → `bootstrap.js` 載入遊戲。
- 前端主要模組位於 `game/`；抽卡邏輯已集中於 `game/gacha.js`。

## 原始使用者變更的處理

本次修復開始前的四項使用者工作，已依使用者後續「整理資料夾」指示處理：

- `GAME_ARCHITECTURE.md` 保留內容並修正為實際的 `game/core.js` 至 `game/app.js` 路徑。
- `.vscode/` 與 `AI_ML_causality.py` 是另一組 CelebA／ML 工作，已一起移至 `/Users/cindy/Downloads/ai-ml-causality/`。
- 未被任何執行期程式引用的根目錄空 `game.js` 已移至 macOS 垃圾桶 `Diamond-Nations-root-cleanup-20260920/`，可復原。

## 本次已完成

### 後端安全與存檔隔離

- `main.py` 改成根檔與 `game/` 檔案白名單；`data/`、`icons/` 為必要靜態目錄。
- `.git`、Python、Excel、測試檔及其他 repo 內容不再經 HTTP 公開。
- 存檔要求合法 `X-Diamond-Owner` UUID，依 owner 分目錄保存。
- 瀏覽器 save request 只接受同源或 localhost Origin；`null`／不可信 Origin 回 403。
- save envelope 只接受 v6、禁止額外頂層欄位，並限制為 1 MB。
- `game/api.js` 會產生、持久化、自癒 owner UUID，並附在 save request。
- 目前不支援直接以 `file://` 開啟：資料載入會嘗試跨來源讀取 localhost，但 `Origin: null` 不在允許清單，瀏覽器會阻擋。請一律由 FastAPI 的 `http://127.0.0.1:8000/` 或 localhost 網址開啟。

### 抽卡

- 新增 `game/gacha.js`，公開介面為：
  `draw({ pack, players, count, pity, rng }) -> { cards, pity }`。
- 實作 `packs.json` 的 rates、`tenGuarantee`、跨稀有度 UP、soft/hard pity。
- RETRO pity 保證 OVR 99、rarity `x`。
- `[年份]` UP 使用精確年份，不再模糊命中其他年度球員。
- `game/app.js` 先取得完整最終結果，再一次寫入收藏；十連保底畫面與收藏一致。
- `bootstrap.js` 與 `sw.js` 已在 `game/app.js` 前載入／快取 `game/gacha.js`。

### PWA 與資料

- Service Worker cache 升至 `diamond-nations-v126`，並納入本機 SVG 圖示系統。
- 移除不存在的 `portfolio.html`、`portfolio.css` 預快取與首頁入口。
- 三個 PWA app icon 可選擇性快取；其他核心資產任一失敗時會拒絕安裝殘缺新版。
- 帶 query 的資產採 network-first，離線時才忽略 query 回退。
- 2023 `Hiromi Itoh` 的錯誤中文名已更正為「伊藤大海」。
- `INF` 正規化成四個內野守位；`UT` 正規化成內野加 `OF`，未杜撰單一具體守位。
- 球員 runtime ID 加入國家 namespace，避免跨國同名碰撞。

### 視覺 smoke 與招募入口修復

- 2026-09-20 以真實瀏覽器完成新遊戲、單抽、十連、重載、後端同步與離線啟動。
- 視覺 smoke 發現卡包程式仍在，但 UI 只顯示球探／教練，無法進入單抽與十連；已補回「卡包／球探」分頁、五種卡包、保底進度與抽卡歷史。
- 修正卡包摘要的鑽石餘額不同步；單抽、十連與重載後，頂部和摘要餘額一致。
- 舊平面 `~/.diamond_nations/saves/slot_0.json` 已匯入目前唯一的 owner `47709fd8-dcf7-4380-99e4-f697517dadd1`；瀏覽器實際讀取並重載後維持台灣、3,000 鑽、30 張收藏。
- 匯入前兩份存檔均保留 `.bak-20260920-013209`；owner 原本的 smoke 存檔（0 鑽、41 張）可由備份復原。
- `game/api.js` 的「從後端讀取」現在也會更新本機 slot，避免重載後又回到舊 localStorage 狀態。

### UI 圖示系統

- 新增 `game/icons.js`，以本機 `currentColor` SVG 取代導覽、按鈕、貨幣、警告、卡包、教練、球探與比賽畫面的裝飾 emoji；不依賴外部 CDN。
- `data/players.json`、`data/coaches.json`、`data/packs.json` 的既有 token 在呈現邊界轉成 SVG，避免改動大型來源資料；國旗與 `★／☆` 評分仍保留。
- 返回與關閉控制補上 button 語意及 `aria-label`，SVG 尺寸與對齊集中在 `style.css`。
- `tests/icons.test.mjs` 固定圖示安全 fallback、資料 token 覆蓋、載入／離線順序及 UI emoji 防回歸規則。
- 本機 HTTP 視覺 smoke 驗證 onboarding、卡包視窗白色 SVG 與招募分頁左右鍵操作；`main.py` 已公開白名單中的 `game/icons.js`，並有 200 回歸測試。

### 目錄整理

- 15 張未被程式引用的生成圖片（約 44.45 MiB）已移出 repo，集中到 `/Users/cindy/Downloads/Diamond-Nations-drafts/generated-images/`。
- `.DS_Store`、三處 `__pycache__` 與未被 Excel 使用的 `~$wbc_roster.xlsx` 已移到 macOS 垃圾桶的 `Diamond-Nations-cleanup-20260920-013209/`，可復原。
- 本機 `chromedriver-146` 已移到 `~/Library/Caches/diamond-nations/`，不再佔用 repo 根目錄。
- 資料來源 `wbc_roster.xlsx` 已歸檔到 `scripts/source/`，相關資料腳本皆改讀新路徑；該目錄仍不會經 HTTP 公開。
- 早期單隊 MLB roster 採集器已原封不動歸檔為 `scripts/archive/wbc_roster_to_excel_legacy.py`；來源 URL、欄位、用途、SHA-256 與覆寫風險記錄於 `scripts/SOURCES.md`。
- 新增的根目錄 `__pycache__/` 只包含可重建 bytecode，且部分來自另一個 CrewAI 專案；已連同 `.DS_Store` 移到垃圾桶 `Diamond-Nations-source-review-20260920/`。

## 新增測試

- `tests/test_http_security.py`：HTTP 白名單、Origin、owner 隔離與 save schema。
- `tests/game_api_owner.test.js`：前端 owner adapter 與後端讀取落地本機 slot。
- `tests/pwa-data.test.mjs`：PWA 資產與球員 catalog 契約。
- `tests/pwa-data.test.mjs` 另固定卡包／球探入口與單抽、十連 UI 契約。
- `tests/icons.test.mjs`：本機 SVG helper、token 對照、UI emoji 掃描與離線載入契約。
- `game/gacha.test.js`：rates、UP、保底、pity 與卡池資格。

基準命令：

```bash
python3 -m unittest discover -s tests -p 'test_*.py'
node --test game/gacha.test.js tests/*.test.js tests/*.test.mjs
git diff --check
```

最後一次 fresh-context 驗收的自動基準結果：

- Python：8/8 passed。
- Node：22/22 passed。

同次驗收的一次性 ad-hoc smoke 結果（尚無對應持久命令）：

- 五種卡包共 5,000 次額外抽卡 smoke passed。
- 32 次啟動／PWA HTTP 請求（23 個唯一資產）全部 200。
- 10 個敏感或非白名單路徑全部 HTTP 404；自動測試固定覆蓋其中 5 個代表路徑。
- VM smoke 驗證舊 localStorage save 遷移、年份 reference、傳奇舊名稱與 `INF/UT` 還原 passed；目前尚未將這些案例全部收進持久測試。
- 真實瀏覽器視覺 UI smoke 已完成；涵蓋新遊戲、單抽、十連、重載、後端同步與離線啟動。

## 剩餘高優先事項

1. **正式認證**：UUID owner 只提供隔離，不是登入或不可偽造的認證；公開多使用者部署前需加入帳號/session、授權及衝突策略。
2. **教練升級**：目前升級主要改顯示資料，等級未完整持久化，比賽加成也沒有一致使用升級結果。
3. **存檔演進**：補明確的 v6 → 未來版本 migration 與 golden-save 測試，避免新增欄位後靜默遺失。
4. **工具依賴**：`requirements.txt` 尚未列入 numpy、pandas、openpyxl、playwright 等資料腳本依賴；建議拆 runtime/dev requirements。
5. **資料可重現性**：`scripts/source/wbc_roster.xlsx` 的 2023 `Hiromi Itoh` 中文名仍是錯誤的「山本由伸」，但 `data/players.json` 已修成「伊藤大海」；重跑產生器前要先修正上游工作簿。現有 scraper 也以既有工作簿為前提，尚不能從空白完整重建。

完成下一階段的建議順序：教練升級修復 → 正式認證或存檔 migration。

## Git 注意事項

本次變更尚未 commit。本次修改／新增為：

- `bootstrap.js`
- `data-loader.js`
- `data/players.json`
- `GAME_ARCHITECTURE.md`
- `game/api.js`
- `game/app.js`
- `game/core.js`
- `game/gacha.js`
- `game/gacha.test.js`
- `game/home.js`
- `game/icons.js`
- `game/match.js`
- `game/team.js`
- `index.html`
- `main.py`
- `players-data.js`
- `scripts/calc_ratings.py`
- `scripts/archive/wbc_roster_to_excel_legacy.py`
- `scripts/fill_player_names_zh.py`
- `scripts/fill_positions.py`
- `scripts/fill_team_from_wiki.py`
- `scripts/gen_player_js.py`
- `scripts/normalize_teams_leagues.py`
- `scripts/wbc_scraper.py`
- `scripts/source/wbc_roster.xlsx`（由根目錄移入）
- `scripts/SOURCES.md`
- `style.css`
- `sw.js`
- `SESSION_HANDOFF.md`
- `tests/game_api_owner.test.js`
- `tests/icons.test.mjs`
- `tests/pwa-data.test.mjs`
- `tests/test_http_security.py`

在 commit、還原或搬檔前，再次核對 `git status --short`；不要移除存檔與垃圾桶中的可復原備份。
