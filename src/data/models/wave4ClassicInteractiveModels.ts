import { ModelDef, StepCopyDef } from '../../engine/origamiFoldEngine';
import { createRealSanboSeq } from '../../engine/wave4RealFoldBuilders';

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

// 日本傳統三方盒 (sanbo_box, medium, life, 1 sheet, 11 steps = 2 stages: 5 + 6)
// 100% full-UV real double blintz -> grid creases -> real hinged walls UP + pedestal feet DOWN!
const sanboSeq = createRealSanboSeq();

const sanboBoxDef: ModelDef = {
  id: 'sanbo_box',
  name: '日本傳統三方盒',
  shortName: '三方盒',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙層座墊折起四面方盤與高腳底座的經典日式點心盤！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#C96B8C',
  thumbCamera: { yaw: 0.46, pitch: 0.42, zoom: 1.04 },
  stages: [
    {
      id: 'sb-s1',
      title: '階段 1：雙層座墊基礎（5 步）',
      shortTitle: '雙層座墊',
      summary: '壓出參考線並完成兩層厚實座墊折，打好穩固基礎',
      holdPill: '四角對準中心交點，盒子才會端正對稱',
      steps: [
        sCopy('1 中線', '預折', '上下對摺壓出水平中線後展開', '白色面朝上，把上邊對齊下邊壓平再打開平放。', '找到正方形中央參考線', '邊對邊貼齊最方正', '日本三方盒（Sanbo）是傳統節慶用來擺放供品與點心的高腳紙盤。', {
          type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], movePt: [0, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('2 座墊一', '谷折', '四個角落全部折向中央', '把四個角依序對準正中央交會點壓平，折成小菱形。', '第 1 層厚實座墊折', '四角緊靠不留大縫隙', '雙層摺疊會讓三方盒的盤壁厚實又耐用。', {
          type: 'multi',
          folds: [
            { p1: [-1, 0], p2: [0, 1], movePt: [-0.9, 0.9], kind: 'valley' },
            { p1: [0, 1], p2: [1, 0], movePt: [0.9, 0.9], kind: 'valley' },
            { p1: [1, 0], p2: [0, -1], movePt: [0.9, -0.9], kind: 'valley' },
            { p1: [0, -1], p2: [-1, 0], movePt: [-0.9, -0.9], kind: 'valley' },
          ],
        }),
        sCopy('3 翻面', '翻面', '翻到背面準備做第二層座墊', '整張座墊折翻到背面，露出平整光滑的一面。', '待會再折一層更穩固', '雙手平托翻面不折歪', '翻面再座墊折，正好會露出內外雙色對比的漂亮盤緣。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('4 座墊二', '谷折', '四個新角落再折向正中央', '把上下左右四個角再次對齊中心點壓平，變成小正方形。', '得到雙層厚實小方塊', '每個尖角都收進中心', '這四片三角將成為盒盤內側的裝飾邊緣。', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1], p2: [-0.5, 1], movePt: [-0.9, 0], kind: 'valley' },
            { p1: [0.5, -1], p2: [0.5, 1], movePt: [0.9, 0], kind: 'valley' },
            { p1: [-1, 0.5], p2: [1, 0.5], movePt: [0, 0.9], kind: 'valley' },
            { p1: [-1, -0.5], p2: [1, -0.5], movePt: [0, -0.9], kind: 'valley' },
          ],
        }),
        sCopy('5 翻回', '翻面', '翻回正面壓出盒子折壁線', '把正方形再翻回正面，準備標出四等分折線。', '正面整齊劃分成對稱區塊', '待會摺出盒子四面側壁', '清楚的對稱分格讓盒身與高腳底座比例剛剛好。', {
          type: 'flip', axis: 'y',
        }),
      ],
    },
    {
      id: 'sb-s2',
      title: '階段 2：折起方盤與高腳（6 步）',
      shortTitle: '方盤高腳',
      summary: '壓好井字等分線後，依序立起前後盤壁、左右盤壁與下方高腳裙腳',
      holdPill: '一步步沿折線立起，就能看到方盤與高腳同時成形',
      steps: [
        sCopy('6 橫等分', '預折', '上下兩邊折向中線後展開', '把上邊與下邊往水平中線對摺壓實，再展開平放。', '橫向出現四等分參考線', '輕壓保留清晰摺痕', '這兩條橫線等下就是三方盒的前後盤緣轉折線。', {
          type: 'multi',
          folds: [
            { p1: [-0.6, 0.25], p2: [0.6, 0.25], movePt: [0, 0.45], kind: 'valley', unfold: true },
            { p1: [-0.6, -0.25], p2: [0.6, -0.25], movePt: [0, -0.45], kind: 'valley', unfold: true },
          ],
        }),
        sCopy('7 縱等分', '預折', '左右兩邊折向中線後展開', '把左邊與右邊往垂直中線對摺壓實，再展開平放。', '紙面完成整齊井字格', '中央方格就是盤底喔', '井字格中央的正方形，等會會成為托起點心的平坦盤面。', {
          type: 'multi',
          folds: [
            { p1: [-0.25, -0.6], p2: [-0.25, 0.6], movePt: [-0.45, 0], kind: 'valley', unfold: true },
            { p1: [0.25, -0.6], p2: [0.25, 0.6], movePt: [0.45, 0], kind: 'valley', unfold: true },
          ],
        }),
        sCopy('8 立前後壁', '谷折', '把前後兩側上層盤壁垂直折起', '沿著橫向等分線，將前後兩面盤壁穩穩向上折起！', '前後兩壁立起來囉', '中央白色盤底慢慢露出來', '真正使用上層紙張折起盤壁，就能看見清晰的盒內空間。', sanboSeq.step({
          phase: 'walls_fb', fromTilt: 0, toTilt: 0.22, fromYaw: 0, toYaw: -0.14,
        })),
        sCopy('9 立左右壁', '谷折', '把左右兩側上層盤壁垂直折起', '順著縱向等分線，把左右兩側也向上折起圍成方盤！', '四面方盤壁圍好啦', '厚實紙緣挺拔又整齊', '四面盤壁互相支撐，不需要膠水也能形成穩固小盤。', sanboSeq.step({
          phase: 'walls_lr', fromTilt: 0.22, toTilt: 0.36, fromYaw: -0.14, toYaw: -0.28,
        })),
        sCopy('10 翻高腳', '山折', '將下層四面裙腳向下翻出高腳', '把外層底部的四片三角形往下翻折，形成雅緻高腳底座！', '高腳台座出現囉', '上方方盤下方高腳好典雅', '上層做方盤、下層做底座，就是日本傳統三方盒最聰明的結構！', sanboSeq.step({
          phase: 'feet', fromTilt: 0.36, toTilt: 0.48, fromYaw: -0.28, toYaw: -0.34,
        })),
        sCopy('11 完成', '完成', '日本傳統三方盒精緻完工！', '放上幾顆小糖果、小橡皮擦或紙星星，擺在桌上超有儀式感。', '日式節慶高腳點心盤', '搭配紅白金和紙超典雅', '恭喜完成經典傳統三方盒！你也可以再折一個小一點當內盤喔。', sanboSeq.step({
          phase: 'settle', fromTilt: 0.48, toTilt: 0.52, fromYaw: -0.34, toYaw: -0.36, idle: true,
        })),
      ],
    },
  ],
};

export const WAVE4A_MODEL_DEFS: ModelDef[] = [
  sanboBoxDef,
];
