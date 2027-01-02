import { ModelDef, StepCopyDef } from '../../engine/origamiFoldEngine';
import {
  createWave5StarBoxSeq,
  makeSonobeDihedralCreaseOp,
  makeStellatedOctahedronAssemblyOp,
} from '../../engine/wave5RealFoldBuilders';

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

// 1. star_box — 四角星形盤 (medium / life, 1 sheet, 10 steps = 5+5)
const sb5Seq = createWave5StarBoxSeq();

const starBoxDef: ModelDef = {
  id: 'star_box',
  name: '四角星形盤',
  shortName: '星形盤',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '四隻尖挺星角向外燦爛綻放，中央寬闊好收納的立體星星小盤！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E8A838',
  thumbCamera: { yaw: 0.34, pitch: 0.54, zoom: 1.02 },
  stages: [
    {
      id: 'stbx-s1',
      title: '階段 1：十字基礎與座墊定位（5 步）',
      shortTitle: '星盤定位',
      summary: '壓出對角與水平參考線，摺出對稱方格定位星盤盤底',
      holdPill: '中心點壓清楚，四顆星角才會一樣對稱閃亮',
      steps: [
        sCopy('1 對角一', '預折', '右上往左下對角壓線後展開', '白色面朝上，沿對角線對摺壓出清楚摺痕後展開平放。', '準備摺出閃亮四角星形盤', '尖角碰尖角壓平最工整', '乾淨俐落的基礎斜線，是讓星盤四隻尖角筆直放射的第一步。', {
          type: 'fold', p1: [-1.1, -1.1], p2: [1.1, 1.1], movePt: [-0.8, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('2 對角二', '預折', '左上往右下對角壓線後展開', '換另一條對角線對摺壓平再展開，紙面出現整齊的斜叉叉線。', '中心交會點就是盤底中心', '壓清楚再翻到另一面', '兩條對角線等一下會剛好成為四顆星芒尖角的中心脊樑！', {
          type: 'fold', p1: [-1.1, 1.1], p2: [1.1, -1.1], movePt: [0.8, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('3 翻面', '翻面', '整張紙翻到有色面朝上', '輕輕把色紙整個翻到背面，讓溫暖的蜂蜜黃彩色面朝上。', '彩色面朝上壓出水平中線', '正反交錯折收合超順手', '透過正反面相反的預折方向，盤壁與星尖會自然立起展開。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('4 橫中線', '預折', '上下對摺壓出水平中線後展開', '將上邊對齊下邊壓平再展開，完成完整的米字預折網格。', '整齊米字折線完成囉', '邊對邊貼齊壓實摺痕', '均勻的米字格能確保星盤四面盒壁等寬、四隻星角等長。', {
          type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], movePt: [0, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('5 縱中線', '預折', '左右對摺壓出垂直中線後展開', '將左邊對齊右邊壓平再展開，標出星盤四向對稱軸。', '獲得工整四向對稱基準', '準備立起四面星盤壁', '清楚的十字與斜叉線，讓等下的四角外展星盤超級對稱！', {
          type: 'fold', p1: [0, -1.1], p2: [0, 1.1], movePt: [-0.8, 0], kind: 'valley', unfold: true,
        }),
      ],
    },
    {
      id: 'stbx-s2',
      title: '階段 2：立起盤壁與外展星尖（5 步）',
      shortTitle: '四角星盤',
      summary: '沿盤底四邊立起斜壁，再把四隻星尖大角度向外翻展綻放',
      holdPill: '四隻星角同步往外拉展開，中央就會自然浮現寬敞方形凹盤',
      steps: [
        sCopy('6 盤緣折', '預折', '四邊外緣往盤心輕壓參考線後展開', '沿著距離中心等距的四條邊線輕壓折痕再平放。', '標記出中央方形盤底', '四條線等距最方正', '中央正方形等一下就是托住小物件的平坦凹槽底部。', {
          type: 'multi',
          folds: [
            { p1: [-1.1, 0.5], p2: [1.1, 0.5], movePt: [0, 0.85], kind: 'valley', unfold: true },
            { p1: [-1.1, -0.5], p2: [1.1, -0.5], movePt: [0, -0.85], kind: 'valley', unfold: true },
          ],
        }),
        sCopy('7 盤壁折', '預折', '左右兩側也壓出盤緣參考線後展開', '壓好左右盤壁折線再打開，紙面出現清楚井字星盤格。', '完整星盤摺痕網格完成', '準備立起四面盤壁', '井字外圍的四個大角落，馬上就要翻展成尖挺星角囉！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.1], p2: [-0.5, 1.1], movePt: [-0.85, 0], kind: 'valley', unfold: true },
            { p1: [0.5, -1.1], p2: [0.5, 1.1], movePt: [0.85, 0], kind: 'valley', unfold: true },
          ],
        }),
        sCopy('8 撐起盤壁', '立體折', '沿盤底四邊折線將四面盒壁立起', '順著方形底邊轉折線，將前後與左右四面盒壁同時向上拉立，露出中央凹盤底。', '中央方形盤底露出來囉', '四面盤壁立直像小方碗', '先把四面盤壁挺直立起，就能看到寬敞實用的中央收納凹槽！', sb5Seq.step({
          phase: 'walls', fromTilt: 0, toTilt: 0.42, fromYaw: 0, toYaw: 0.22,
        })),
        sCopy('9 外展星尖', '立體折', '四隻尖長星角大角度向外翻展綻放', '將四個角落的尖挺星翼沿盤緣大角度往四周外翻壓實，呈現璀璨 C4 四角星！', '哇！四隻星角像陽光綻放', '四個尖角向外伸得一樣長', '大角度外翻的四隻尖角與內凹方盤形成鮮明對比，就是四角星形盤的靈魂！', sb5Seq.step({
          phase: 'flare', fromTilt: 0.42, toTilt: 0.56, fromYaw: 0.22, toYaw: 0.34,
        })),
        sCopy('10 完成', '完成', '璀璨實用的四角星形盤閃亮完工！', '壓平中央方形底面，放進橡皮擦、髮夾或幾顆小糖果，書桌立刻亮眼起來！', '蜂蜜黃星形盤溫暖又實用', '多摺幾個大小疊放超好看', '完成了！免剪免膠就能摺出既美觀又能裝小物的經典四角星形收納盤喔！', sb5Seq.step({
          phase: 'finish', fromTilt: 0.56, toTilt: 0.52, fromYaw: 0.34, toYaw: 0.34, idle: true,
        })),
      ],
    },
  ],
};

// 2. sonobe_star — 12 片索諾貝星芒球 (modular / modular, 12 sheets, 10 steps = 8+2)
// Exact 3D Stellated Octahedron (dihedral = 38.942°, 3 colors meeting at EVERY pyramid tip!)
const sonobeStarDef: ModelDef = {
  id: 'sonobe_star',
  name: '12 片索諾貝星芒球',
  shortName: '星芒球',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 12,
  sheetSummary: '12張・7.5×7.5 cm（免膠水互鎖）',
  prepPill: '紙材：12 張 7.5×7.5 cm 色紙（3 色各 4 張）・白色面朝上',
  subtitle: '致敬園部光伸經典單元，12 張免膠水互鎖拼出 3D 立體多面體星芒球！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  thumbCamera: { yaw: 0.42, pitch: 0.32, zoom: 0.88 },
  stages: [
    {
      id: 'ss-unit',
      title: '階段 1：摺出 1 片索諾貝星芒單元（8 步）',
      shortTitle: '星芒單元',
      summary: '致敬園部光伸經典單元折法，並加壓中央對角星芒山脊，共準備 12 片',
      holdPill: '12 張 7.5 cm 小紙折同一個斜向，三色互插才會緊實對稱',
      steps: [
        sCopy('1 中線', '預折', '上下對摺壓出水平中線後展開', '白色面朝上，把 7.5×7.5 cm 小色紙上邊對齊下邊壓平再展開。', '致敬園部光伸經典單元', '3 張 15 cm 對裁剛好 12 張', '這套單元延伸自主站六色方塊，多折 6 片就能升級成震撼 3D 星芒球！', {
          type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], movePt: [0, 0.8], kind: 'valley', unfold: true,
        }),
        sCopy('2 門摺', '谷折', '上下兩邊同時往水平中線對摺', '將上邊與下邊各自往正中央橫線對齊壓平，變成雙層彩色長條。', '白色全收在裡面變彩色', '上下貼齊中線不留縫', '門摺形成的雙層側邊能創造牢靠口袋，免膠水就能緊緊咬合其他單元。', {
          type: 'multi',
          folds: [
            { p1: [-1.1, 0.5], p2: [1.1, 0.5], movePt: [0, 0.9], kind: 'valley' },
            { p1: [-1.1, -0.5], p2: [1.1, -0.5], movePt: [0, -0.9], kind: 'valley' },
          ],
        }),
        sCopy('3 左斜折', '谷折', '左側整段沿 45° 斜線折下壓平', '把左端沿 45° 斜線往下摺齊底邊，做出俐落的 45° 幾何斜邊。', '左端出現銳利斜角', '12 片都要維持同一方向', '保持 12 片手性完全一致，組裝成星芒球時每個插槽都會剛剛好對上！', {
          type: 'fold', p1: [-1, 0], p2: [-0.5, 0.5], movePt: [-0.95, 0.42], kind: 'valley',
        }),
        sCopy('4 右斜折', '谷折', '右側整段沿 45° 斜線折上壓平', '把右端沿 45° 斜線往上摺齊頂邊，完成經典索諾貝平行四邊形。', '經典平行四邊形單元誕生', '一上一下呈現旋轉對稱', '平行四邊形中央藏著兩個相背口袋，左右兩尖就是等會要插入的舌片。', {
          type: 'fold', p1: [0.5, -0.5], p2: [1, 0], movePt: [0.95, -0.42], kind: 'valley',
        }),
        sCopy('5 翻面', '翻面', '整片平行四邊形翻到光滑彩色背面', '輕輕把平行四邊形整個翻到背面，露出平整彩色紙面與兩側三角尖。', '看見乾淨平滑的彩色面', '準備折出左右兩片插舌', '翻到背面後，我們就能順著中央正方形邊界摺出清楚的插舌折線。', {
          type: 'flip', axis: 'y',
        }),
        sCopy('6 收舌片', '谷折', '左右兩端尖角沿中央方格邊緣摺起', '把左尖角與右尖角對齊中央正方形兩側邊往內摺實，形成清晰插舌。', '中央浮現工整正方形', '左右兩側各有一片插舌', '這個中央小正方形馬上會沿著對角折起，變成閃亮星芒的立體稜脊！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -0.6], p2: [-0.5, 0.6], movePt: [-0.9, 0], kind: 'valley' },
            { p1: [0.5, -0.6], p2: [0.5, 0.6], movePt: [0.9, 0], kind: 'valley' },
          ],
        }),
        sCopy('7 壓星線', '預折', '沿中央正方形對角壓出星芒斜痕', '沿中央正方形的斜對角線壓出一道清楚摺痕再微微打開，準備立起星角。', '對角斜線就是星芒山脊', '壓實折痕角錐才尖挺', '6 片方塊的中央面是平的，多加這道對角山脊就是變身立體星芒球的關鍵！', {
          type: 'fold', p1: [-0.5, -0.5], p2: [0.5, 0.5], movePt: [-0.35, 0.35], kind: 'valley', unfold: true,
        }),
        sCopy('8 立錐角', '山折', '沿中央對角線折出立體山脊與插舌角度', '順著對角線把中央方格折出約 38.94° 立體山脊角，第 1 片星芒單元完成！', '完成 1 片立體星芒積木', '親子一人摺 6 片超快集滿', '12 片都折成這個立體山脊角度後，待會一互插就會自動隆起成 3D 多面體！', makeSonobeDihedralCreaseOp()),
      ],
    },
    {
      id: 'ss-join',
      title: '階段 2：12 片 3D 互鎖成星芒球（2 步）',
      shortTitle: '星芒合體',
      summary: '以 3 色單元互插立起第一座 3D 三角錐，依規律扣滿 12 片免膠水成球',
      holdPill: '牢記口訣「每 3 種不同顏色圍成 1 座立體三角星尖」',
      steps: [
        sCopy('9 拼三角錐', '立體折', '3 色單元互插拼出第一座 3D 三角錐星芒', '取霧靛藍、陶橘與蜂蜜黃 3 片不同色單元，將插舌依序滑進下一片口袋，立起第一座立體三角星尖！', '三色交會立起立體金字塔', '口訣：三色互插圍成一尖', '每 3 片不同顏色互相插扣就會自然構成一座穩固的 3D 三角錐尖角喔！', makeStellatedOctahedronAssemblyOp({ shownCount: 3 })),
        sCopy('10 完成', '完成', '12 片索諾貝星芒球立體完工！', '依循「三色圍一尖」規則免膠水扣滿全部 12 片，把最後插舌推入口袋鎖緊，欣賞八方綻放的立體多面體！', '8 座星芒尖錐震撼完工', '致敬園部光伸經典幾何', '恭喜親子合力完成這顆致敬園部光伸的 12 片立體星芒球，轉動 3D 舞台欣賞每個角度的對稱之美吧！', makeStellatedOctahedronAssemblyOp({ shownCount: 12, idleSpin: true })),
      ],
    },
  ],
};

export const WAVE5A_MODEL_DEFS: ModelDef[] = [
  starBoxDef,
  sonobeStarDef,
];
