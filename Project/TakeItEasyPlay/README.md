# TakeItEasy Play

用本專案的教材做成的英文練習與測驗網站。

| 模式 | 資料來源 |
|---|---|
| 一般 | `TakeItEasy/`、`EngHelpHelpMe/`、`EnglishLearning/*.md`、`wordbook/`（只用檔名） |
| 孩童 for Kid | `TakeItEasyKid/` |

功能：短文與故事閱讀（含朗讀與中譯）、聽音選字、中英選擇、聽寫拼字、句子重組、翻牌配對（孩童版）。
朗讀使用瀏覽器內建語音，聲音依裝置而異。分數只存在自己的瀏覽器。

## 新增教材

照原本的位置與格式放入檔案，推送到 `master` 後網站會自動更新。

- 課程：`TakeItEasy/{年}/{季}/{yyyyMMdd}_{Weekday}.md`（兒童版放 `TakeItEasyKid/`）
- 單字：`wordbook/` 底下的圖片，檔名如 `adventure-[n]冒險.png`
- 筆記：`EngHelpHelpMe/` 或 `EnglishLearning/` 底下的 `.md`

建置紀錄會列出無法辨識的檔案。

## 在自己電腦上執行

需要 Node.js 22 以上，不需安裝套件。在本資料夾執行：

```
npm test
npm run build
```

網站產生在 `dist/`，需透過本機網頁伺服器開啟（直接點 `index.html` 讀不到資料）。

## 發布

由 `.github/workflows/pages.yml` 處理。第一次使用需到 GitHub 的 Settings → Pages，把 Source 設為 **GitHub Actions**。
網站公開後，任何人都能看到網站內的教材。
