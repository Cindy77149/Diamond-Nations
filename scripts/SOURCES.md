# 資料來源與重建說明

這個目錄保存 Diamond Nations 球員資料的採集、補充與產生流程。正式資料來源工作簿是
`scripts/source/wbc_roster.xlsx`；前端使用的 `data/players.json` 由資料產生腳本轉換而來。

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
4. `gen_player_js.py`：從正式工作簿產生遊戲球員資料。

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
