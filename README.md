# 摺摺小紙屋（Origami Paper House）

> 拿一張色紙，慢慢摺出小驚喜。
> 互動式 3D 步驟摺紙教學網頁應用（暖陽和紙淺色版 · 繁體中文語音導讀 · 零計時零壓力）。

線上體驗：**https://origami-crane.cloud.run**

> *English summary*: **Origami Paper House** is a calm, light-only interactive 3D origami tutorial web app built with React, TypeScript, Tailwind CSS, Vite, and a custom zero-dependency 3D rigid-body canvas renderer. It features 9 step-by-step models (from 4-step single-sheet warm-ups to 8-sheet modular toys), interactive fold scrubbing, 2D crease patterns, and Traditional Chinese (`zh-TW`) voice narration — licensed under the MIT License.

---

## 作品清單（9 款 · 共 71 步）

| 編號 | 作品 | 難度 | 張數 | 步驟數 | 特色說明 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | **和紙小狐狸** | 簡單 | 1 張 | 4 步 | 連續剛體雙耳翻折與雙面色紙對比 |
| 2 | **小紙杯** | 簡單 | 1 張 | 5 步 | 交叉斜角互鎖，折出可站立紙杯 |
| 3 | **立體愛心** | 簡單 | 1 張 | 6 步 | 十字壓痕基準＋山折修圓角 |
| 4 | **經典小帆船** | 進階 | 1 張 | 7 步 | 紙帽撐開 90° 變身菱形與白帆 |
| 5 | **武士頭盔** | 進階 | 1 張 | 8 步 | 雙角斜翻展開＋雙層有色護額帶 |
| 6 | **經典千紙鶴** | 挑戰 | 1 張 | 20 步 | 6 段拆解，含剛性方型基本型與花瓣摺 |
| 7 | **雙色忍者飛鏢** | 多張組合 | 2 張 | 7 步 | 鏡像 Z 字零件，免膠水十字互鎖 |
| 8 | **索諾貝六色立體方塊** | 多張組合 | 6 張 | 8 步 | 3 色各 2 張，12 支插舌扣合立方體 |
| 9 | **八片變形飛鏢環** | 多張組合 | 8 張 | 6 步 | 2 色各 4 張，推拉連動圓環 ⇄ 八芒星 |

---

## 設計特色

- **暖陽和紙淺色視覺（Warm Washi Craft）**：純淺色和紙纖維畫布（`#FAF4E8`）、厚磅紙卡頂亮邊與折角細節，不使用深色模式或粗黑框。
- **自研輕量 3D 摺紙引擎**：純 Canvas 2D + Rodrigues 軸角旋轉剛體幾何，零龐大 WebGL 相依，支援自由拖動視角與多色模組上色。
- **清晰步驟動畫與手動進度拉桿**：每切換步驟自動預覽折痕線後平滑播放 3D 摺疊動畫，搭配「展開 ──●── 摺好」拉桿可來回拖動觀察。
- **展開折痕圖（CP）與原理說明**：谷折（霧藍虛線）、山折（深陶紅點劃線）、既有折痕（淡暖褐細線），並附繁體中文 `zh-TW` TTS 語音自動導讀。
- **雙手友善大按鈕**：全域按鈕 `≥ 48px`、教學步驟控制鈕 `≥ 52px` 整合於教學卡底部，方便雙手拿色紙操作。
- **安心作品櫃**：本地端 `localStorage` 記錄完成星星與紀念照片，不會上傳至任何伺服器；全程無計時器、無倒數、無扣分。

---

## 快速開始

需要環境：Node.js 22+（測試使用 [Bun](https://bun.sh/)，也可自行改接其他 runner）。

```bash
# 安裝相依套件
npm install

# 啟動開發伺服器
npm run dev

# 執行幾何與資料完整性測試
bun test

# 型別檢查與正式建置
npm run build

# 啟動零相依靜態伺服器（預設埠號 8080）
npm start
```

---

## 專案結構

```text
.
├── index.html                  # 網頁入口與 PWA / 圖示設定
├── server.js                   # 零相依 Node ESM 靜態伺服器（Cloud Run 使用）
├── public/
│   ├── icons/                  # 雙面和紙小狐狸圖示（SVG / PNG / ICO）
│   ├── textures/               # 和紙纖維無縫貼圖
│   └── manifest.webmanifest    # PWA 清單
└── src/
    ├── App.tsx                 # 頁面路由與 localStorage 狀態管理
    ├── components/             # PaperStage、OrigamiThumb、TopBar、BottomNav、ModalDialog
    ├── data/                   # origamiCatalog.ts（9 款作品與步驟）、craneLessons.ts
    ├── engine/                 # math3d、paperRenderer、各作品 3D 幾何引擎與單元測試
    ├── screens/                # HomeScreen、TutorialPlayer、FoldClassroomScreen、GalleryScreen
    ├── styles/theme.css        # 暖陽和紙 Design Tokens 與元件樣式
    └── utils/speech.ts         # zh-TW 語音合成導讀工具
```

---

## 參與貢獻

非常歡迎大家一起新增更多摺紙作品、修正幾何折疊動畫或改善無障礙與介面體驗！請先閱讀 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 授權條款

本專案採用 [MIT License](LICENSE) 釋出，歡迎自由使用、修改與分享。
