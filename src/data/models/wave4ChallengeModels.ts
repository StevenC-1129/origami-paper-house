import { ModelDef, StepCopyDef } from '../../engine/origamiFoldEngine';
import {
  makeRealFireworksRingOp,
  makeRealUnitHingeOp,
} from '../../engine/wave4RealFoldBuilders';

function sCopy(
  chipLabel: string,
  badge: string,
  actionTitle: string,
  prompt: string,
  introPill: string,
  mnemonic: string,
  whyCard: string,
  op: StepCopyDef['op']
): StepCopyDef {
  return {
    chipLabel,
    badge,
    actionTitle,
    prompt,
    introPill,
    mnemonic,
    whyCard,
    lookCue: introPill,
    guideCue: prompt,
    gentleRetryHint: '沒關係，慢慢拖動滑桿回到展開位置再試一次喔！',
    op,
  };
}

// 12 片旋轉紙煙火 (fireworks, modular, modular, 12 sheets, 9 steps = 7 unit + 2 assembly)
// 致敬 Yami Yamauchi 經典動態紙煙火，100% full-UV + bright warm-washi hollow C12 ring!
const fireworksDef: ModelDef = {
  id: 'fireworks',
  name: '12 片旋轉紙煙火',
  shortName: '旋轉紙煙火',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 12,
  sheetSummary: '12張・7.5×7.5 cm（免膠水動態）',
  prepPill: '紙材：12 張 7.5×7.5 cm 彩虹色紙・白色面朝上',
  subtitle: '致敬 Yami Yamauchi 動態名作，免膠水拼出明亮中空彩虹煙火環！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E06D43',
  thumbCamera: { yaw: 0.0, pitch: 0.05, zoom: 0.72 },
  stages: [
    {
      id: 'fw-unit',
      title: '階段 1：摺出 1 片煙火單元（7 步）',
      shortTitle: '煙火單元',
      summary: '致敬 Yami Yamauchi 經典動態折法，準備 12 片彩虹單元',
      holdPill: '12 張折法完全相同，親子一人折 6 片最輕鬆',
      steps: [
        sCopy('1 中線', '預折', '上下對摺壓出水平中線後展開', '白色面朝上，先壓出水平參考線再打開。', '致敬 Yami Yamauchi 名作', '12 張彩虹色紙超繽紛', '旋轉紙煙火被稱為動態摺紙玩具之王，免膠水就能無限翻轉！', {
          type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], movePt: [0, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('2 對摺', '谷折', '上邊往下對摺成長方形', '把上邊對齊下邊壓平，變成雙層厚實長方形。', '露出明亮的彩色和紙', '邊緣對齊壓出俐落線', '這道雙層折疊能讓每一片煙火在翻轉時更有彈性與份量。', {
          type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], movePt: [0, 0.8], kind: 'valley',
        }),
        sCopy('3 兩角斜', '谷折', '左右兩角斜折出俐落楔形', '將左上角與右上角對稱斜折，形成彩色楔形扇片。', '露出可愛雙色三角形', '斜角會成為萬花筒紋路', '彩虹顏色交疊起來，翻動時就像煙火在夜空綻放一樣夢幻！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, -0.5], p2: [-0.5, 0.0], movePt: [-0.95, -0.05], kind: 'valley' },
            { p1: [0.5, 0.0], p2: [1.0, -0.5], movePt: [0.95, -0.05], kind: 'valley' },
          ],
        }),
        sCopy('4 翻面', '翻面', '翻到背面準備收摺側邊', '把梯形小片輕輕翻面，準備摺出連鎖活動關節。', '背面一樣整齊對稱', '每個單元都一樣精準', '對稱折疊是 12 片單元能夠順暢連環旋轉的秘密。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('5 兩側折', '谷折', '左右兩端往中央線靠攏壓平', '把左右兩側邊緣輕輕折向垂直中線，收成緊實折頁。', '折頁結構慢慢成型囉', '兩邊折好留一點彈性', '這兩片折頁等會會像手風琴一樣滑進下一片單元的插槽！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.0], p2: [-0.5, 0.1], movePt: [-0.85, -0.5], kind: 'valley' },
            { p1: [0.5, -1.0], p2: [0.5, 0.1], movePt: [0.85, -0.5], kind: 'valley' },
          ],
        }),
        sCopy('6 翻回', '翻面', '翻回正面壓出活動鉸鏈線', '把單元翻回正面，準備折出立體彎折角度。', '看到明亮彩色幾何紋路', '準備折出立體風琴角', '接下來輕輕折彎中央，單元就具備動態旋轉的生命力囉。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('7 鉸鏈折', '谷折', '沿中央折線微折出立體 V 型鉸鏈', '順著垂直中線輕折約 28°，保留明亮扇面與活動彈性！', '完成 1 片煙火單元', '彩虹漸層 12 色最夢幻', '正是這個明亮靈活的 V 型鉸鏈，讓 12 片串成中空圓環後無限外翻！', makeRealUnitHingeOp({
          p1: [0, -1.1], p2: [0, 0.2], angleDeg: 28, side: 'both', kind: 'valley', idPrefix: 'fwh', camera: { yaw: 0.22, pitch: 0.22, zoom: 1.02 },
        })),
      ],
    },
    {
      id: 'fw-join',
      title: '階段 2：12 片串接成旋轉煙火（2 步）',
      shortTitle: '煙火組裝',
      summary: '依彩虹順序把 12 片單元圍成明亮中空圓環，享受無限旋轉樂趣',
      holdPill: '每插進一片就輕推到底，最後一片連回第 1 片鎖定',
      steps: [
        sCopy('8 接 3 片', '立體折', '依彩虹順序串接前 3 片單元', '拿第 2、3 片單元順著斜角滑進前一片插槽，排出圓弧。', '溫暖彩虹漸層超療癒', '按照一樣方向依序串滿', '每串進一片都會自然彎出完美的 30° 弧度，排滿 12 片剛好一整圈！', makeRealFireworksRingOp({ shownCount: 3 })),
        sCopy('9 煙火成', '完成', '12 片旋轉紙煙火絢爛綻放！', '把第 12 片接回第 1 片鎖緊，欣賞中間透光的中空彩虹萬花筒環！', '12 色動態紙煙火大功告成', '致敬 Yami Yamauchi 經典名作', '太棒了！你已經親子合力完成了這件零膠水、明亮會旋轉的彩虹煙火玩具。', makeRealFireworksRingOp({ shownCount: 12, idleSpin: true })),
      ],
    },
  ],
};

export const WAVE4C_MODEL_DEFS: ModelDef[] = [
  fireworksDef,
];
