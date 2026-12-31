# Diamond Nations session handoff

更新日期：2026-12-31（v229）

## 接手時先做

1. `git fetch origin`，從最新的 `origin/main` 開分支；`git status --short` 若有內容，視為使用者的修改並保留。
2. **看一次還沒合併的 PR**，避免改到同一段程式或用到同一個版本號。
3. 執行下方測試，全部通過才開始修改。
4. 發布流程一律照 `AGENTS.md`。合併到 `main` 就會更新正式站。

## 目前狀態

- 正式站：https://diamond-nations-cindy77149.vercel.app （純靜態，沒有 FastAPI）
- 本機開發：`uvicorn main:app --reload`，開 `http://localhost:8000`
- 資料：1,393 張球員卡、8 個國家、5 種卡包。更新方式見 `scripts/SOURCES.md`
- 存檔格式：v7，可讀 v6 與更舊的格式
- 系統說明見 `GAME_ARCHITECTURE.md`

## 未完成事項

1. **手機實機檢查**：收藏頁捲動與啟動速度目前只用瀏覽器模擬手機尺寸測過。
2. **公開同步前的登入驗證**：owner UUID 只用來區分本機存檔，不是登入。正式站沒有後端，目前不受影響。
3. **資料無法從零重建**：爬蟲仍需要既有的工作簿。

## 已完成的階段

| 版本 | PR | 內容 |
|---|---|---|
| v153–v154 | #2、#3 | 傳奇三選一、30 人不重複名單、資料一致性檢查 |
| v157–v158 | #4 | Phase 1：換投、國家加成、技能、投手能力、招募介面 |
| v159 | #5 | Phase 3A：突破星級與重複卡碎片 |
| v160 | #6 | Phase 3C：組合加成 |
| v161 | #7 | Phase 3B：培養方向 |
| v162–v172 | #8 等 | 介面改版、球員故事、造型編輯、傳奇卡進階數據 |
| v173 | #9 | 造型質感 |
| v174 | #10 | Phase 3 收尾：組合計入 OVR、賽後 MVP、碎片總覽 |
| v175 | #11 | 國家與組合加成套到能力值 |
| v176 | #12 | Phase 4B：先發輪值與跨場疲勞 |
| v177 | #14 | 收藏頁分批載入、修正本機啟動失敗 |
| v178 | #15 | Phase 4C：跑者依速度多跑一個壘包 |
| v179 | #16 | 啟動加速：腳本同時下載、正式站直接讀靜態資料 |
| v180 | #13 | Phase 4A：代跑、打帶跑、強迫取分、守備佈陣 |
| v181 | #18 | Phase 4D：對手也會用代跑、打帶跑、強迫取分 |
| v182 | #19 | 賽後每局比分與投手成績、平衡模擬腳本 |
| v183 | #20 | 修正 WBC 賽後把國旗程式碼顯示成文字 |
| v184 | #21 | 全站小字放大、結算頁按鈕固定在底部、比賽中離開先確認 |
| v185 | #22 | 收藏頁拿掉碎片區塊；可突破的球員在卡片上標記，碎片數量放在養成頁 |
| v186 | #23 | 球員詳情加高、字再放大，傳奇卡能力頁補上數據，拿掉重複的外觀按鈕 |
| v187 | #24 | 修正橫幅對手、教練費用、球員總數等錯誤資訊，拿掉重複與用不到的區塊；移除球員後不再自動補人 |
| v188 | #25 | 花寶石前先確認（培養方向、教練升級、球探升級、招募教練）；刪掉多數說明文字 |
| v189 | #26 | 養成頁重新設計：配色跟卡片稀有度一致，選方向先預覽能力變化，按按鈕才變更；對手卡、王朝卡、球探派遣、進階與外觀分頁、教練、賽後頁同步精簡 |
| v190 | #27 | 養成頁改顯示升下一級後的數值（計入 99 上限），修正重複卡規則說明；加點溢出補到最低能力，力量／威力／耐力型重新配點，舊卡可免費改一次方向 |
| v191 | #28 | 賽季獎金（冠軍 500／亞軍 200／四強 100）與奪冠畫面；賽季中途離開算 0:9 落敗；征途推薦對手、由弱到強排序；模式卡顯示進度 |
| v192 | #29 | 「看關鍵」為主按鈕，每場至少停一次；賽後先看獎勵與下一隊，數據收合；征途贏了直接接下一隊 |
| v193 | #30 | 重新整理後主頁橫幅保留賽季進度、底部「主頁」亮起；標題不再被寶石數字蓋住 |
| v194 | #31 | 底部選單移到所有頁面共用，全螢幕畫面會蓋住；四個分頁拿掉左上角返回鍵 |
| v195 | #32 | 比賽按鈕同一排並避開手機底部橫條；關鍵打席先停一下再揭曉結果，該半局放慢 |
| v196 | #33 | 比賽畫面改成轉播：逐局比分、目前對決與機率、按半局分組的紀錄（最新在上）；關鍵時刻在同一畫面選戰術與揭曉 |
| v197 | #34 | 賽後「下一隊」與比賽頁推薦一致、不連續推薦同一國；賽後背景不透出、比分表等寬；投手疲勞收合；底部選單留白縮小 |
| v198 | #35 | 比賽按鈕順序改為 戰術｜下一打席｜看關鍵｜快轉到底 |
| v199 | #36 | 先攻後攻（賽季照賽程、其他輪流，`myTurn()` 判斷我方打擊）與再見勝利；所有模式 10 局起二壘有人；賽季賽後顯示同組／同輪比分 |
| v200 | #37 | 賽季記錄奪冠次數（`GameState.wbc.titles`），每奪冠一次下一屆對手 +2、最多 +10；看關鍵一場停 2～5 次，只挑最關鍵的打席 |
| v201 | #38 | 王朝改成連闖 6 關（`GameState.run`）：過關選打線 +8／投手 +8／保險，輸了從第 1 關重來；首次過關獎金 50～500 |
| v202 | #39 | 收藏頁分球員／圖鑑／獎盃三個 tab；圖鑑一次看一國，每隊 5／10／20 人與收齊各領一次（`rewards.album`） |
| v203 | #40 | 教練換成人像（國家隊插圖裁頭像，`COACH_FACES`）；圖鑑年份下面顯示收集張數 |
| v204 | #41 | 招募教練後跳出教練卡，可直接裝備；全部滿級時不再扣寶石 |
| v205 | #42 | 球員詳細頁新增「生涯」tab，累積每張卡在隊上的成績（`GameState.career`，存檔欄位 `career`） |
| v206 | #43 | 王朝全破後進下一輪：對手每輪 +2（最多 +10）、獎金每輪 +20%，同一輪每關只給一次（`run.paid`）；第 7 輪起只有全破給 500 |
| v207 | #44 | 球探拿掉沒有球員的歐洲／澳洲、全球補上台灣和古巴、地區收集完不扣寶石；`spendAndSave` 存檔失敗退回；讓賽季／王朝打到一半重開算落敗；十連抽 RETRO 分開算；九局上強迫取分不用再見機率；模擬腳本修好並加進測試 |
| v208 | #45 | 進行中的比賽改記在 `dn_live`（不放存檔），打完存檔失敗也不會變落敗；重開也照算投手疲勞和輪值；球探機率只由等級算出（幅度不變），重新開局會歸零；模擬腳本輪流先後攻、不打自己國家 |
| v209 | #46 | 組隊「排最強陣容」（`bestTeam`：守位＋能力＋組合加成，先預覽再換、可還原、標最弱一格）；換人比較加全隊變化（`teamPower`，和比賽同一套加成）；返回鍵 44×44 |
| v210 | #47 | 十連抽名字顯示完整、第一次拿到標「新」、國旗移到圖上；全站小於 12px 的字調到 12（十連抽特長英文名除外）；守備圖名字兩行、拿掉小人圖 |
| v211 | #48 | 投手頁加「換先發的時機」（早點換／正常／投久一點，`PITCH_PLANS`、存檔欄位 `pitchPlan`）；分頁顯示先發與牛棚平均。模擬：先發強選投久一點、牛棚強選早點換、平均選正常；對手固定用正常 |
| v212 | #49 | 清掉重複：教練卡「能力」不再重複職位、招募頁免費抽併入標準卡包（卡上標「免費」，點開後取代單抽）、比賽頁不再顯示組合加成 |
| v213 | #50 | 組隊名單的等級標籤同寬，OVR 數字上下對齊 |
| v214 | #51 | 名單滿時按「加入」沒反應：改成問「換下誰？」再看比較；有空位時加入會提示加到哪裡 |
| v215 | #52 | 「換下誰？」的候補改顯示守備位置，不再顯示 B1–B7 |
| v216 | #53 | 球探卡、派遣視窗加人像（`icons/scouts/`，使用者提供的半身圖）；搜尋結果顯示球員人像 |
| v217 | #54 | 球探改為虛構人物（陳思妤、Roberto Silva、Marcus Delacroix）並換新人像；六種教練改用職務圖（`icons/coaches/`，同類型共用）；七位體能訓練師改為虛構人物，配合女性人像 |
| v218 | #55 | 教練必須是現實中的真人（使用者要求）：體能訓練師恢復原名，查無此人的三位換成 José Vázquez、Andrea Hayden、Perry Hill；30 位教練每人一張不同的臉 |
| v219 | #56 | 全面檢查第一批：外國球員名字拆成姓、名兩行不再被切；組隊頁守位移到第二行、英文名不重複；移除鈕與首頁右上按鈕放大；教練加成文字改深色；刪除 eras.json 沒在用且有錯的歷屆名單；更正彭政閔、王建民教練介紹 |
| v220 | #57 | WBC 2026 的 12 支客隊改用真實球員名單（強度不變）；新增 2009 台灣隊 28 張球員卡；補上 Yoendrys Gómez 背號 94 |
| v221 | #58 | 歷屆征途 2009 加入台灣隊；27 位教練的介紹逐條查證後重寫（不寫背號和「現任」）；不是教練的 Tony Gwynn Jr.、吳瑀政換成 Kevin Long、吳秉軒（編號、能力、加成不變） |
| v222 | #59 | 教練加成改為同等級時稀有度越高越強（只調高不調低）；教練頁點名字可看介紹；修正 2009 台灣隊三張卡、統一跨屆球員名字（沿用舊編號，存檔不受影響）；小手機的組隊頁名字完整顯示、結算頁字放大 |
| v223 | 直接推 main（317ee54） | 30 位教練各有專屬半身像（`icons/coaches/`）；5 張備用姿勢圖換新畫風；教練分類改兩排、比賽模式加圖示、限定 WBC 卡包改橫式、球探標籤重排 |
| v224 | #60 | 組隊頁第二行文字改回 12px；補上 v223 紀錄 |
| v225 | #61 | 比賽音效與震動（`game/sound.js`，Web Audio 即時合成，不用音檔）；設定頁可分開關閉，偏好存在 `dn_sound`、`dn_vibrate`；快轉時不出聲 |
| v226 | #62 | 30 位教練各有 1 個比賽中生效的專長（`data/coaches.json` 的 `perk`，效果在 `game/match.js` 的 `applyCoachPerks`、`perkStamina` 等），取代原本沒作用的技能文字；模擬滿裝 H 級約 +3 個百分點勝率 |
| v227 | #63 | 打完比賽但輸球固定給 20 顆寶石（`LOSS_REWARD`），中途離開不給 |
| v228 | #64 | 每週挑戰（`game/weekly.js`）：8 種組隊條件輪流，三個對手 100／150／250 顆，自動排符合條件的最強陣容且不動平常陣容；進度在 `rewards.weekly.challenge`，完成週數在 `rewards.challenges`；卡包 UP 名單完整顯示 |
| v229 | #65 | `match.js` 改為最後載入：王朝打到一半關掉再開時，不再出現 Weekly is not defined |

## 修改時要注意

- **版本號**：改了 JS 或 CSS，要更新 `bootstrap.js` 或 `index.html` 裡該檔案的 `?v=`；改了 `bootstrap.js` 也要更新 `index.html`。每次發布都要改 `sw.js` 的 `CACHE`。
- **新增遊戲腳本**：同時加到 `bootstrap.js` 的 `SCRIPT_ORDER`、`sw.js` 的 `ASSETS`、`main.py` 的白名單。漏掉白名單會讓本機無法啟動，測試會檢查。
- **收藏頁**：`renderCollection()` 只在收藏頁開著時才畫，每批 60 張。
- **資料讀取**：localhost 先讀 `/api/data`，其他網址先讀 `/data`。
- **版本號**：設定頁顯示 `game/core.js` 的 `APP_VERSION`，要和 `sw.js` 一起改（有測試檢查）。
- **字級**：手機上最小約 10.5–11px，內文 12px 以上；新增文字不要更小。
- **平衡**：改比賽規則時，用 `node scripts/simulate_balance.mjs 1000` 比較改前、改後（24,000 場，約 40 秒；舊版用 `git worktree` 取出，目錄當第二個參數），結果寫進 PR。
  - 輪值與疲勞必須跨場累積。#15 與 #18 說明裡的勝率每場重設輪值，等於王牌天天先發，數字偏差，請以下表為準。
  - 各國強弱不同是刻意的，不必拉平。起始陣容稀有度配額相同，所以差距較小；真正的差距在完整卡池。

  | 版本 | 平均勝率（±0.6） | 得分／失分 | 完封勝 |
  |---|---|---|---|
  | v177 | 45.4% | 3.98／4.44 | 8.5% |
  | v178、v180 | 45.5% | 4.71／5.13 | 5.5% |
  | v181 | 45.2% | 4.68／5.10 | 5.9% |

## 測試

```sh
node --test tests/*.mjs tests/game_api_owner.test.js game/gacha.test.js
python3 -m unittest discover -s tests -p 'test_*.py'
node build.mjs
```

2026-12-27（v218）結果：Node 171 項、Python 18 項通過，建置成功。
2026-12-29（v219）結果：Node 173 項、Python 18 項通過，建置成功。
2026-12-31（v229）結果：Node 191 項、Python 18 項通過，建置成功。

---

# 歷史紀錄：2026-09-20 交接內容

以下保留當時的紀錄，版本號、測試數字與待辦可能已過時，以上方為準。

## 專案現況

Diamond Nations 是 WBC 棒球卡牌 PWA：

- 前端：原生 HTML、CSS、classic JavaScript。
- 後端：FastAPI，提供遊戲資產、資料與存檔端點。
- 資料：`data/*.json`，目前有 1,393 名球員、8 個國家、5 種卡包。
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
- save envelope 接受 v6／v7、禁止額外頂層欄位，並限制為 1 MB；前端會把舊格式遷移為 v7。
- `game/api.js` 會產生、持久化、自癒 owner UUID，並附在 save request。
- 設定頁可顯示、複製、下載與復原 owner UUID；復原只做唯讀健康檢查，不會自動讀寫或刪除存檔。
- owner 切換會遞增 generation；切換前仍在等待的 health／sync／load 回應會被忽略，不能污染新 owner 的狀態或本機 slot。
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

- Service Worker cache 升至 `diamond-nations-v127`，並納入本機 SVG 圖示系統。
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

### 教練、存檔與操作完整性

- 教練等級改以 coach ID 獨立持久化，不再修改靜態 catalog；升級與重複招募都使用同一份衍生狀態。
- 打擊、投手、守備、體能、心理與調度六種教練效果都已接入比賽，評分加成與預覽統一封頂 99。
- 存檔格式升為 v7；`migrateSave()` 明確遷移 v6／legacy，未知未來版本會拒絕，player reference 以 `player.id` 為主並保留 name/year fallback。
- 新增 golden v6 fixture、round-trip、跨國同名 ID、未知版本與後端 v6／v7 acceptance 測試。
- 重新開始會立刻寫入 local-only v7 onboarding autosave，重載仍保留寶石與教練，且不把空狀態同步到舊後端；卡包卡片改為原生 button，具備 `aria-pressed` 與可見鍵盤焦點。
- 已新增本機 favicon 宣告，真實瀏覽器 smoke 無 HTTP、console 或 page error。

### 目錄整理

- 15 張未被程式引用的生成圖片（約 44.45 MiB）已移出 repo，集中到 `/Users/cindy/Downloads/Diamond-Nations-drafts/generated-images/`。
- `.DS_Store`、三處 `__pycache__` 與未被 Excel 使用的 `~$wbc_roster.xlsx` 已移到 macOS 垃圾桶的 `Diamond-Nations-cleanup-20260920-013209/`，可復原。
- 本機 `chromedriver-146` 已移到 `~/Library/Caches/diamond-nations/`，不再佔用 repo 根目錄。
- 資料來源 `wbc_roster.xlsx` 已歸檔到 `scripts/source/`，相關資料腳本皆改讀新路徑；該目錄仍不會經 HTTP 公開。
- 早期單隊 MLB roster 採集器已原封不動歸檔為 `scripts/archive/wbc_roster_to_excel_legacy.py`；來源 URL、欄位、用途、SHA-256 與覆寫風險記錄於 `scripts/SOURCES.md`。
- 新增的根目錄 `__pycache__/` 只包含可重建 bytecode，且部分來自另一個 CrewAI 專案；已連同 `.DS_Store` 移到垃圾桶 `Diamond-Nations-source-review-20260920/`。

## 新增測試

- `tests/test_http_security.py`：HTTP 白名單、Origin、owner 隔離、v6／v7 schema 與異常版本型別。
- `tests/game_api_owner.test.js`：前端 owner adapter、備份／復原、ephemeral fallback 與後端讀取落地本機 slot。
- `tests/save-migration.test.mjs` 與 `tests/fixtures/save-v6-golden.json`：v6→v7、legacy、ID 主鍵、未知版本與 round-trip。
- `tests/coach-system.test.mjs`：教練持久化、catalog immutability、六類加成與 OVR 上限。
- `tests/test_data_source.py`：工作簿與產出 JSON 的 Hiromi Itoh 中文名一致性。
- `tests/pwa-data.test.mjs`：PWA 資產、球員 catalog、卡包入口、原生按鈕鍵盤操作與重新開始寶石保留。
- `tests/restart-persistence.test.mjs`：重新開始後重載仍保留寶石／教練，且不觸發舊 owner 後端同步。
- `tests/icons.test.mjs`：本機 SVG helper、token 對照、UI emoji 掃描與離線載入契約。
- `game/gacha.test.js`：rates、UP、保底、pity 與卡池資格。

基準命令：

```bash
python3 -m unittest discover -s tests -p 'test_*.py'
node --test game/gacha.test.js tests/*.test.js tests/*.test.mjs
git diff --check
```

最後一次 fresh-context 驗收的自動基準結果：

- Python：12/12 passed。
- Node：37/37 passed。

同次驗收的一次性 ad-hoc smoke 結果（尚無對應持久命令）：

- 五種卡包共 5,000 次額外抽卡 smoke passed。
- 32 次啟動／PWA HTTP 請求（23 個唯一資產）全部 200。
- 10 個敏感或非白名單路徑全部 HTTP 404；自動測試固定覆蓋其中 5 個代表路徑。
- v6／legacy migration、player ID、跨國同名與 round-trip 已改為持久 golden tests。
- 2026-09-20 真實瀏覽器 smoke 已完成；涵蓋 onboarding、owner UI、卡包 Enter 操作、教練頁與比賽設定，HTTP 200 且無 console／page error。

## 剩餘高優先事項

1. **公開部署認證**：UUID owner 只提供本機隔離與復原，不是登入或不可偽造的認證；公開多使用者部署前需加入帳號/session、授權與衝突策略。
2. **完整資料重建**：上游工作簿的已知錯名與依賴已修正，但 scraper 仍以既有工作簿為前提，尚不能從空白完整重建。

本機單人遊戲的高優先缺陷已處理完畢；後續若要公開部署，先完成正式認證。

## Git 注意事項

- 穩定基準 checkpoint：`c5c23ce`（安全、抽卡、資料管線與 SVG UI）。
- 本文件之後的教練、v7 migration、owner 復原、資料上游與可及性修正應另有一個完成 commit。
- 接手時仍須先執行 `git status --short`；正常交接狀態應為乾淨工作樹，若不乾淨則視為新的使用者變更並保留。
