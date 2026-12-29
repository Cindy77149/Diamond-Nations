# 資料來源與重建說明

## 更新球員卡

| 要改的內容 | 維護位置 |
| --- | --- |
| 一般卡的名單、成績、評分欄位 | [wbc_roster.xlsx](source/wbc_roster.xlsx) 的 Sheet1 |
| 傳奇卡的背號、能力、故事和特殊技能 | [legends.json](source/legends.json) |
| 每隊三選一的隊長名稱與顯示順序 | [nations.json](../data/nations.json) 的 legends |
| 一般卡能力換算與技能規則 | calc_ratings.py、gen_player_js.py |

更新工作簿成績時，先備份工作簿並視需要執行評分程式。只改傳奇卡時，直接編輯設定檔即可。
在專案根目錄執行以下指令。產生球員卡僅需 Python 與 openpyxl。

```bash
python3 scripts/gen_player_js.py
python3 scripts/gen_player_js.py --check
```

第一行會先驗證再產生 data/players.json 與 scripts/source/catalog.lock.json。
第二行只比對，不會改檔。舊工具若需要 players-all.js，可加上 --legacy-js。
請將來源與產生檔一起提交，勿直接編輯產生檔。更新上線資料時同步調整 sw.js 快取版本。
Vercel 建置前的 Node 測試會比對工作簿、設定檔、產生程式與輸出檔，內容不一致時會擋下發布。

傳奇卡的 name、nat 與 year 用於辨識舊存檔，請勿任意改動。背號用一至兩位數字字串，
例如 `"00"`。每張傳奇卡需具備五項能力與三項技能。保留卡片陣列順序，選卡頁順序由各隊名單決定。
柳賢振的 2013 年卡沿用既有識別，edition 設為 career，顯示「經典 2013」。
背號 99 參考工作簿內 2009、2026 年紀錄及 [MLB 道奇隊背號資料](https://www.mlb.com/news/best-dodgers-players-by-uniform-number)。
[該屆賽前報導](https://www.koreatimes.co.kr/sports/20130102/new-year-can-excite-sports-fans)記載他缺席 2013 WBC。

## 2026 客隊名單與 2009 台灣隊

`data/eras.json` 2026 的 `guests` 是 WBC 2026 模式 12 支客隊的真實名單（各 9 名打者、6 名投手，皆有實際出賽），
2009 台灣隊 28 人則在工作簿 Sheet1。兩者於 2026-12-29 取自 MLB statsapi 的名單與單場紀錄，並與維基百科
[2026](https://en.wikipedia.org/wiki/2026_World_Baseball_Classic_rosters)、[2009](https://en.wikipedia.org/wiki/2009_World_Baseball_Classic_rosters) 名單核對。
客隊強度仍由 `game/match.js` 的 `guests` 設定。2009 新增列的評分只取新列結果，舊列未重算。

## MLB World Baseball Classic

- 名單頁：`https://www.mlb.com/world-baseball-classic/roster/{team_slug}?season={year}`
- 統計頁：`https://www.mlb.com/world-baseball-classic/stats/{team_slug}`
- 現役採集入口：`scripts/wbc_scraper.py`
- 歷史原型：`scripts/archive/wbc_roster_to_excel_legacy.py`

歷史原型的檔案時間為 2026-03-27，SHA-256 為
`80b98788a9707a5c193fd826e4ba9b85750b98b0f709e1c9b28640dc9ca8ce08`。它以 Chinese Taipei
為預設隊伍，逐年讀取 MLB roster 頁面，收集年份、守位群組、姓名、背號、B/T 與 H/W。
這段程式很可能是台灣名單基本資料的早期來源，因此保留作為來源沿革，而不是現役產生器。

## 使用界線

`wbc_roster_to_excel_legacy.py` 每次都會建立新的單一 `roster` 工作表，只有六個欄位。
不要把它的 `--output` 指向 `scripts/source/wbc_roster.xlsx`，否則會覆蓋目前包含 91 欄與多個
工作表的正式來源。若需重跑歷史採集器，請輸出到 `/tmp` 或新的草稿檔。

現役 `wbc_scraper.py` 支援八國的打擊／投球統計，並為其中七國回填 roster；台灣的
`roster_years` 目前未設定。它仍假設正式工作簿已存在，
因此目前的流程是「補充既有來源」，不是從空白完全重建。

## 後續資料處理

相關腳本位於 `scripts/`：

1. `wbc_scraper.py`：MLB WBC stats 與 roster 資料。
2. `fill_team_from_wiki.py`、`fill_player_names_zh.py`、`fill_positions.py`：補充球隊、中文名與守位。
3. `normalize_teams_leagues.py`、`calc_ratings.py`：正規化與評分。
4. `gen_player_js.py`：合併一般卡與傳奇設定，產生遊戲球員資料。

資料工具需要 `numpy`、`pandas`、`openpyxl`、`playwright`，以及 Playwright 的 Chromium runtime。
這些工具刻意不放進正式伺服器使用的 `requirements.txt`；建立資料處理環境時請在專案根目錄執行：

```bash
python -m pip install -r requirements-data.txt
python -m playwright install chromium
```

第一行會一併安裝伺服器 runtime 與資料腳本所需套件，第二行則安裝採集腳本使用的瀏覽器。

## 已修正的資料差異

正式工作簿 `Sheet1` 第 189 列的 2023 `Hiromi Itoh`，`player_name_zh` 已修正為
「伊藤大海」，並以自動測試確認工作簿與 `data/players.json` 保持一致。
