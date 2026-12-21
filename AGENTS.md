# Diamond Nations 發布流程

正式版一律先更新 GitHub 的 Cindy77149/Diamond-Nations，讓 Vercel 從 main 自動部署。
不要從本機、舊的輸出資料夾或預覽分支直接發正式版。推送失敗就停下來處理 GitHub。

1. 先抓取 origin/main，保留遠端的新修改。檢查要提交的差異和檔案，避免提交憑證、dist 或預覽素材。
2. 執行下列測試與本機建置。新增遊戲資源時同步更新 sw.js 的 ASSETS 和快取版本。
3. 推送到 GitHub main，或先推分支，確認預覽成功後合併到 main。禁止強制推送。
4. 讀取 GitHub main 的最新提交 SHA，等待 Vercel 專案 express-magenta-70rhlmx 的同一筆提交顯示 Ready。
5. 確認 https://diamond-nations-cindy77149.vercel.app/version.txt 與 GitHub main 的 SHA 相同。核對正式站首頁、manifest.json 的 start_url 和這次改動的檔案，再回報上線。
6. 如需回復舊版，在 GitHub 建立還原提交，沿用同一流程。

## 本機檢查

```sh
node --test tests/*.mjs tests/game_api_owner.test.js game/gacha.test.js
python3 -m unittest discover -s tests -p 'test_*.py'
node build.mjs
```
