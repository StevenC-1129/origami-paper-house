# 摺摺小紙屋（Origami Paper House）

> 拿一張色紙，慢慢摺出小驚喜。
> 互動式 3D 步驟摺紙教學網頁應用（暖陽和紙淺色版 · 繁體中文語音導讀 · 零計時零壓力）。

線上體驗：**https://origami-crane.cloud.run**

> *English summary*: **Origami Paper House** is a calm, light-only interactive 3D origami tutorial web app built with React, TypeScript, Tailwind CSS, Vite, and a custom zero-dependency 3D rigid-body canvas renderer. It features 13 step-by-step models (classic origami, 4 paper airplanes supporting A4 or square paper, and multi-sheet modular toys totaling 100 steps), interactive fold scrubbing, 2D crease patterns, and Traditional Chinese (`zh-TW`) voice narration — licensed under the MIT License.

---

## 作品清單（13 款 · 共 100 步）

| 編號 | 作品 | 難度 | 紙張／張數 | 步驟數 | 特色說明 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | **和紙小狐狸** | 簡單 | 1 張色紙 | 4 步 | 連續剛體雙耳翻折與雙面色紙對比 |
| 2 | **小紙杯** | 簡單 | 1 張色紙 | 5 步 | 交叉斜角互鎖，折出可站立紙杯 |
| 3 | **立體愛心** | 簡單 | 1 張色紙 | 6 步 | 十字壓痕基準＋山折修圓角 |
| 4 | **經典飛鏢紙飛機** | 簡單 | A4 / 色紙 1 張 | 6 步 | 雙重銳角機鼻與微上反機翼 |
| 5 | **經典小帆船** | 進階 | 1 張色紙 | 7 步 | 紙帽撐開 90° 變身菱形與白帆 |
| 6 | **垂直 360° 筋斗特技機** | 進階 | A4 / 色紙 1 張 | 7 步 | 平頭配重機鼻＋上翹尾舵翻筋斗 |
| 7 | **水平 360° 迴旋飛鏢機** | 進階 | A4 / 色紙 1 張 | 7 步 | 雙折機頭＋垂直翼端小翼水平迴旋 |
| 8 | **武士頭盔** | 進階 | 1 張色紙 | 8 步 | 雙角斜翻展開＋雙層有色護額帶 |
| 9 | **冠軍超遠滑翔機** | 挑戰 | A4 / 色紙 1 張 | 8 步 | 鼻端三角鎖定＋12° 上反角滑翔 |
| 10 | **經典千紙鶴** | 挑戰 | 1 張色紙 | 20 步 | 6 段拆解，含剛性方型基本型與花瓣摺 |
| 11 | **雙色忍者飛鏢** | 多張組合 | 2 張色紙 | 7 步 | 剛體鏡像 Z 字零件，免膠水十字互鎖 |
| 12 | **索諾貝六色立體方塊** | 多張組合 | 6 張色紙 | 8 步 | 3 色各 2 張，12 支插舌扣合立方體 |
| 13 | **八片變形飛鏢環** | 多張組合 | 8 張色紙 | 7 步 | 連續對摺與真實 3D 內翻斜角，推拉變身 |

---

## 設計特色

- **暖陽和紙淺色視覺（Warm Washi Craft）**：純淺色和紙纖維畫布（`#FAF4E8`）、厚磅紙卡頂亮邊與折角細節，不使用深色模式或粗黑框。
- **自研輕量 3D 摺紙引擎**：純 Canvas 2D + Rodrigues 軸角旋轉剛體幾何，零龐大 WebGL 相依，支援自由拖動視角與多色模組上色。
- **清晰步驟動畫與手動進度拉桿**：每切換步驟自動預覽折痕線後平滑播放 3D 摺疊動畫，強化移動紙片對比描邊與起終點圓環，搭配「展開 ──●── 摺好」拉桿可來回拖動觀察。
- **展開折痕圖（CP）與原理說明**：谷折（霧藍虛線）、山折（深陶紅點劃線）、既有折痕（淡暖褐細線），支援正方形與 A4 比例展開圖，並附繁體中文 `zh-TW` TTS 語音自動導讀。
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
    ├── data/                   # origamiCatalog.ts（13 款作品與步驟）、craneLessons.ts
    ├── engine/                 # math3d、paperRenderer、各作品 3D 幾何引擎（含 airplaneModelsGeometry.ts）與單元測試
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
