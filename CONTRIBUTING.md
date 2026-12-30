# 貢獻指南（CONTRIBUTING）

感謝你想一起改善「摺摺小紙屋」或新增新的摺紙作品！

---

## 開發原則

1. **零壓力、零計時**：不加入計時器、倒數、扣分、排行榜或「失敗」字樣。
2. **純淺色暖陽和紙風格**：維持 `#FAF4E8` 畫布、`#FFFDF7` 卡片、`#E06D43` 主色與統一的折痕色碼（谷折霧藍 `#4F759B`、山折深陶紅 `#C4532E`、箭頭蜂蜜黃 `#F2B84B`）。
3. **雙手友善觸控尺寸**：所有可點擊按鈕高度 `≥ 48px`，教學頁步驟控制鈕 `≥ 52px`。
4. **剛體連續與無退化三角形**：3D 折疊動畫於 `t ∈ [0, 1]` 任一時刻均應保持座標有限（`Number.isFinite`）且三角形面積大於 `1e-4`。
5. **去識別化與隱私**：請勿在程式碼、文件或 commit 中加入私人電子郵件、金鑰或雲端專案憑證；作品櫃照片一律只保留於使用者瀏覽器本地端。

---

## 新增一款摺紙作品的步驟

### 1. 建立 3D 幾何引擎
在 `src/engine/` 新增或擴充幾何檔案（例如 `src/engine/myModelGeometry.ts`），輸出符合 `PaperScene` 介面的函式：

```ts
export function buildMyModelScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene
```

- 優先使用 `src/engine/math3d.ts` 的 `rotateAroundAxis` 製作剛體翻折動畫。
- 多張組合作品可使用 `pickContrastHex(primaryHex, slot)` 與每個面的 `customHex` 呈現清楚的配色區隔。
- 避免使用會造成面積歸零的線性插值（例如讓頂點穿越折痕線），改以 3D 繞軸旋轉抬升。

### 2. 登錄作品資料與步驟
編輯 `src/data/origamiCatalog.ts`：
- 將作品 ID 加入 `OrigamiModelId` 與 `ORIGAMI_MODEL_ORDER`（依簡單 → 進階 → 挑戰 → 多張組合排列）。
- 設定 `difficulty`、`sheetCount`、`sheetSummary`、`prepPill`、`subtitle` 與每一步的：
  - `chipLabel`、`badge`、`actionTitle`、`prompt`、`introPill`
  - `mnemonic`、`whyCard`、`lookCue`、`guideCue`、`gentleRetryHint`
  - 對應幾何折痕的 2D `cpLines`（座標範圍 `10..90`）。
- 在 `buildOrigamiScene` 的 `switch` 分支接上新引擎。

### 3. 新增縮圖
在 `src/components/OrigamiThumb.tsx` 加入 `viewBox="0 0 80 80"` 的暖陽和紙幾何 SVG 縮圖（使用 `#FBF0DD` 底色與 `#3B281E` 線條）。

### 4. 補上測試並驗證
在 `src/engine/__tests__/craneGeometry.test.ts` 更新作品總數與總步數斷言（確認每步在 `t ∈ [0, 0.25, 0.5, 0.75, 1]` 皆無退化三角形），然後執行：

```bash
bun test
npm run build
node --check server.js
```

---

## 提交 Pull Request 前的檢查清單

- [ ] `bun test` 全部通過
- [ ] `npm run build` 無任何 TypeScript 或 Vite 錯誤
- [ ] 桌面與手機直向畫面皆無按鈕截斷、重疊或水平溢出
- [ ] 維持現有免版稅循環配樂設定（勿覆蓋 `public/audio/` 或新增私人環境設定檔）
- [ ] 提交訊息簡潔說明變更內容與測試結果

若採匿名貢獻，建議在 Git 中設定專案專用化名與匿名信箱後再 commit，例如：

```bash
git config user.name "Origami Contributor"
git config user.email "noreply@example.invalid"
```
