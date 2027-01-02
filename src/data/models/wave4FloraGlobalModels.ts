import { ModelDef, StepCopyDef } from '../../engine/origamiFoldEngine';
import {
  makeRealKusudamaBlossomOp,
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

// 五瓣櫻花藥玉 (kusudama_flower, modular, modular, 5 sheets, 9 steps = 7 unit + 2 assembly)
// 100% full-UV genuine C5 cherry blossom with harmonious sakura petals & dead-center golden stamen!
const kusudamaFlowerDef: ModelDef = {
  id: 'kusudama_flower',
  name: '五瓣櫻花藥玉',
  shortName: '櫻花藥玉',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 5,
  sheetSummary: '5張・15×15 cm（需微量膠水／雙面膠黏合）',
  prepPill: '紙材：5 張 15×15 cm 色紙（需微量白膠／雙面膠黏合）・白色面朝上',
  subtitle: '五片櫻花花瓣圍成對稱盛開大花，最適合親子分工合作！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E26D95',
  thumbCamera: { yaw: 0.0, pitch: 0.10, zoom: 0.90 },
  stages: [
    {
      id: 'ks-unit',
      title: '階段 1：摺出 1 片櫻花花瓣（7 步）',
      shortTitle: '櫻花花瓣',
      summary: '先用 1 張色紙折出立體微彎花瓣，同樣方式準備共 5 片',
      holdPill: '5 片大小一致拼起來花朵才會圓滿（本款需微量黏合）',
      steps: [
        sCopy('1 對角折', '谷折', '左下往右上對角對摺成三角形', '白色面朝上，沿對角線對摺壓平露出彩色三角。', '先用 1 張示範單片花瓣', '準備同樣折法共 5 張', '每片花瓣摺完只需幾分鐘，非常適合家人一人分幾張一起折！', {
          type: 'fold', p1: [-1.1, -1.1], p2: [1.1, 1.1], movePt: [-0.8, 0.8], kind: 'valley',
        }),
        sCopy('2 轉正向', '旋轉', '旋轉 135° 讓三角形底邊平放', '轉正角度讓斜邊平放、直角頂端朝上。', '花瓣中心垂直更好對折', '左右兩隻底角一模一樣', '擺正三角形後就能輕鬆對折出左右兩片櫻花瓣尖！', {
          type: 'rotate', angleDeg: 135,
        }),
        sCopy('3 上折瓣', '谷折', '左右兩隻底角向內對折收尖', '把左角與右角同時往中央對齊折入，形成整齊菱形。', '折出整齊的小菱形花芯', '對準中線慢慢壓實', '摺起後的兩片小三角將形成櫻花花瓣內側優雅的層次。', {
          type: 'multi',
          folds: [
            { p1: [-0.707, -0.5], p2: [-0.707, 1.0], movePt: [-1.2, 0.1], kind: 'valley' },
            { p1: [0.707, -0.5], p2: [0.707, 1.0], movePt: [1.2, 0.1], kind: 'valley' },
          ],
        }),
        sCopy('4 壓中線', '預折', '輕壓花瓣中央垂直軸線再展開', '稍微壓出花瓣正中央的直線折痕，幫花瓣保持立體弧度。', '找到花瓣中心彎曲軸', '等下微彎會超柔美', '清楚的中線讓花瓣像真的櫻花一樣帶有自然微凹。', {
          type: 'fold', p1: [0, -1.2], p2: [0, 1.6], movePt: [-0.5, 0.5], kind: 'valley', unfold: true,
        }),
        sCopy('5 翻面', '翻面', '翻到背面修飾外緣弧度', '輕輕把花瓣翻到背面，露出平整外側紙面。', '準備把兩側微微往內收', '讓櫻花花瓣圓潤柔美', '背面收起尖角，正面花瓣就會看起來飽滿又溫柔。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('6 翻回', '翻面', '翻回正面檢查對稱櫻花瓣', '把花瓣翻回正面，準備沿中線輕輕捧出花杯弧度。', '花瓣正面乾淨又柔嫩', '粉色、桃紅混搭超好看', '你可以試著混搭淺粉與深粉和紙，花朵層次會更迷人！', {
          type: 'flip', axis: 'y',
        }),
        sCopy('7 微捲瓣', '谷折', '沿垂直中線輕輕折出立體微凹花杯', '將左右兩側瓣翼輕輕向上折起約 26°，保留柔美蓬鬆弧度。', '完成第 1 片立體花瓣', '共準備 5 片（需微量黏合）', '就是這個溫柔的微凹弧度，讓藥玉大花像真花一樣盛開。', makeRealUnitHingeOp({
          p1: [0, -1.2], p2: [0, 1.4], angleDeg: 26, side: 'both', kind: 'valley', idPrefix: 'ksh', camera: { yaw: 0.24, pitch: 0.28, zoom: 1.02 },
        })),
      ],
    },
    {
      id: 'ks-join',
      title: '階段 2：5 片拼成五瓣櫻花（2 步）',
      shortTitle: '藥玉組裝',
      summary: '在花瓣側邊抹上微量白膠或雙面膠，依序黏成對稱 5 瓣大花',
      holdPill: '貼合後輕壓幾秒鐘等待固定會更牢固',
      steps: [
        sCopy('8 接 2 片', '立體折', '塗微量膠水黏合第 1 與第 2 片', '在兩片花瓣的接合側邊塗上微量白膠或貼雙面膠，對齊花心黏好。', '粉白漸層配色超溫柔', '依序繞圈把 5 片接起', '親子合作可以一人拿花瓣、一人輕按固定，一下子就能拼好！', makeRealKusudamaBlossomOp({ shownCount: 2 })),
        sCopy('9 五瓣成', '完成', '五瓣櫻花藥玉盛開完成啦！', '把 5 片花瓣依 72° 對稱黏合成圓滿花冠，中央點綴蜂蜜黃花芯。', '5 瓣對稱櫻花大功告成', '串上流蘇就變超美掛飾', '這朵作品需要微量白膠或雙面膠黏合，擺在房門或書桌旁超有春天氣息。', makeRealKusudamaBlossomOp({ shownCount: 5, idleSpin: true })),
      ],
    },
  ],
};

export const WAVE4B_MODEL_DEFS: ModelDef[] = [
  kusudamaFlowerDef,
];
