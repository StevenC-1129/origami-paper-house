# 摺摺小紙屋（Origami Paper House）

> 拿一張色紙，慢慢摺出小驚喜。
> 互動式 3D 步驟摺紙教學網頁應用（暖陽和紙淺色版 · 繁體中文語音導讀 · 零計時零壓力）。

線上體驗：**https://origami-crane.cloud.run**

> *English summary*: **Origami Paper House** is a calm, light-only interactive 3D origami tutorial web app built with React, TypeScript, Tailwind CSS, Vite, and a custom zero-dependency 3D rigid-body canvas renderer. It features **50 step-by-step models (331 total steps)** — 23 easy, 16 medium, 5 hard, and 6 multi-sheet modular toys including 8 paper airplanes (A4 / square) — plus interactive fold scrubbing, verified 2D crease patterns, looping background music (`音樂`) with HTTP byte-range streaming and automatic ducking, separate Taiwanese Mandarin female TTS (`人聲`) narration, and v2 step-continuity & 3D sculpting upgrades — licensed under the MIT License.

---

## 作品總覽（50 款 · 共 331 步）

- **簡單（23 款）**：和紙小狐狸、小紙杯、立體愛心、經典飛鏢紙飛機、折紙小狗、小貓咪、大鯨魚、圓滾滾小豬、可愛無尾熊、企鵝寶寶、小金魚、夏日小蟬、可愛小幽靈、雙帆小遊艇、寬翼慢飛滑翔機、紙筒火箭滑翔器、夏日摺疊紙扇等
- **進階（16 款）**：經典小帆船、垂直 360° 筋斗特技機、水平 360° 迴旋飛鏢機、武士頭盔、超音速噴射戰機、蝙蝠翼隱形戰機、溫馨小房子、迷你立體鋼琴、沖天小火箭、和紙小襯衫、公主小洋裝、聖誕小松樹、長耳小白兔、森林貓頭鷹、優雅白天鵝等
- **挑戰（5 款）**：經典千紙鶴（20 步）、冠軍超遠滑翔機、彈跳小青蛙、翩翩立體蝴蝶等
- **多張組合（6 款）**：雙色忍者飛鏢、索諾貝六色立體方塊、八片變形飛鏢環、彩虹和紙花圈等

*(完整 50 款名稱、步驟數與幾何定義請見 `src/data/origamiCatalog.ts` 與 `src/data/models/`。)*

---

## 設計特色與更新重點

- **暖陽和紙淺色視覺（Warm Washi Craft）**：純淺色和紙纖維畫布（`#FAF4E8`）、厚磅紙卡頂亮邊與折角細節，僅以暖陶橘標記當前或上次選擇的作品卡。
- **自研輕量 3D 摺紙引擎與 v2 連續性強化**：純 Canvas 2D + Rodrigues 軸角旋轉剛體幾何，零龐大 WebGL 相依；涵蓋紙飛機共用 `bodyFold → wingFold` 管線、鎖定機翼後視角與有色翼端小翼、忍者飛鏢兩段式內摺轉向十字拼合、索諾貝與變形飛鏢環層級修正、鋼琴前掀琴鍵、立體白天鵝與彈跳青蛙等 3D 造型收尾。
- **獨立背景音樂（`音樂`）與台灣腔女聲導讀（`人聲`）雙開關**：頂部導覽列內建兩個 `≥ 48px` 獨立開關並記憶於 `localStorage`；`server.js` 支援 `.ogg`/`.m4a`/`.mp3` HTTP `206 Partial Content` Range 串流，人聲播放時背景音樂自動降低音量（ducking `0.32 → 0.10`），分頁切背景自動暫停。
- **清晰步驟動畫與導引淡出**：每切換步驟平滑預覽折痕與箭頭，並於動畫末尾（`t ∈ [0.85, 1.0]`）自動淡出歸零（亦支援 `?hideGuides=1` 純淨截圖模式）；搭配「展開 ──●── 摺好」拉桿可來回拖動觀察。
- **展開折痕圖（CP）與自動化驗證**：所有 50 款作品皆通過 `verifyCreasePatterns.test.ts`（偶數度數、Kawasaki、Maekawa、單調性）與 `craneGeometry.test.ts`（連續性、非退化面、360° 拓樸深度排序、G5 構圖比例、v2 C1–C6 回歸測試）。
- **雙手友善大按鈕與安心作品櫃**：全域按鈕 `≥ 48px`、教學步驟控制鈕 `≥ 52px`；本地端 `localStorage` 記錄完成星星與紀念照片，不會上傳至任何伺服器；全程無計時器、無倒數、無扣分。

---

## 快速開始

需要環境：Node.js 22+（測試使用 [Bun](https://bun.sh/)，也可自行改接其他 runner）。

```bash
# 安裝相依套件
npm install

# 啟動開發伺服器
npm run dev

# 執行幾何、展開折痕圖與語音／BGM 單元測試
bun test

# 型別檢查與正式建置
npm run build

# 啟動零相依靜態伺服器（支援音訊 Range 串流，預設埠號 8080）
npm start
```

---

## 專案結構

```text
.
├── index.html                  # 網頁入口與 PWA / 圖示設定
├── server.js                   # 零相依 Node ESM 靜態伺服器（含音訊 HTTP 206 Range 串流）
├── public/
│   ├── audio/                  # 循環背景音樂（origami_bgm_loop.{ogg,m4a,mp3}）
│   ├── icons/                  # 雙面和紙小狐狸圖示（SVG / PNG / ICO）
│   ├── textures/               # 和紙纖維無縫貼圖
│   └── manifest.webmanifest    # PWA 清單
└── src/
    ├── App.tsx                 # 頁面路由與 localStorage 狀態管理
    ├── components/             # AudioControls、PaperStage、OrigamiThumb、TopBar、BottomNav、ModalDialog
    ├── data/                   # origamiCatalog.ts（50 款作品）、models/、craneLessons.ts
    ├── engine/                 # math3d、paperRenderer、origamiFoldEngine、origamiSpecialBuilders、各模型 3D 幾何與單元測試
    ├── screens/                # HomeScreen、TutorialPlayer、FoldClassroomScreen、GalleryScreen
    ├── styles/theme.css        # 暖陽和紙 Design Tokens 與元件樣式
    └── utils/                  # bgm.ts（BGM 播放與 ducking）、speech.ts（台灣腔女聲 zh-TW TTS）與單元測試
```

---

## 參與貢獻

非常歡迎大家一起新增更多摺紙作品、修正幾何折疊動畫或改善無障礙與介面體驗！請先閱讀 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 授權條款

本專案採用 [MIT License](LICENSE) 釋出，歡迎自由使用、修改與分享。
