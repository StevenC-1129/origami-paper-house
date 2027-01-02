import {
  ModelDef,
  StepCopyDef,
} from '../../engine/origamiFoldEngine';
import {
  makeAirplaneOpenOp,
  makeRingGliderHoopOp,
} from '../../engine/origamiSpecialBuilders';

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
    gentleRetryHint: '沒關係，拖動滑桿回到展開位置再慢慢試一次！',
    op,
  };
}

// 1. 寬翼慢飛滑翔機 (glider_plane, easy, plane, a4-or-square, 6 steps)
const gliderPlaneDef: ModelDef = {
  id: 'glider_plane',
  name: '寬翼慢飛滑翔機',
  shortName: '寬翼滑翔',
  difficulty: 'easy',
  category: 'plane',
  paperFormat: 'a4-or-square',
  sheetCount: 1,
  sheetSummary: '1張 A4 紙',
  prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
  subtitle: '平頭寬大機翼，輕輕一推就穩穩滑翔好久',
  coloredUp: false,
  diamond: false,
  thumbHex: '#669472',
  stages: [
    {
      id: 'glider-main',
      title: '寬翼慢飛滑翔機（6 步）',
      shortTitle: '寬翼機',
      summary: '折平頭重心＋寬大機翼，展現穩定長滑翔',
      holdPill: '雙翼微微上揚像淺 V 字飛最穩',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '把右邊長邊對齊左邊長邊壓折，打開留下中央線。', '左右對稱飛起來才會筆直', '壓平打開準備摺機頭', '中線就是整架滑翔機的機身脊樑喔！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 機頭', '谷折', '上方兩角 45° 摺到垂直中線', '把左上角與右上角往下斜摺靠齊中央線，壓平整。', '兩側三角形一樣大', '尖尖處碰在中線上', '先摺兩個三角幫飛機頭增加重量，重心向前更好飛。', {
          type: 'multi',
          folds: [
            { p1: [-0.696, 0.264], p2: [0.0, 0.96], movePt: [-0.696, 0.96], kind: 'valley' },
            { p1: [0.696, 0.264], p2: [0.0, 0.96], movePt: [0.696, 0.96], kind: 'valley' },
          ],
        }),
        sCopy('3 平頭', '谷折', '把頂端尖角往下折變成寬平頭', '將最上面的三角尖頭往下折平，做出厚實的前端重心。', '平平機頭撞到牆也不會歪', '重心在前面飛得平穩又遠', '厚實平頭不但更安全，也能讓升力中心往機翼後方移！', {
          type: 'fold',
          p1: [-0.72, 0.16],
          p2: [0.72, 0.16],
          movePt: [0, 0.96],
          kind: 'valley',
        }),
        sCopy('4 合身', '山折', '沿中線向後山折對半合起機身', '將整張紙沿著中央垂直線往後對折，形成平整龍骨。', '從側面看是流線平頭機身', '把兩邊邊緣貼緊壓平', '機身合起來之後，準備把超寬大機翼往左右拉開囉！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 0.3],
          side: 'left',
          kind: 'mountain',
        }),
        sCopy('5 寬翼', '立體折', '把寬大機翼往兩側打開展開', '順著斜折線將左右機翼展開成大面積滑翔翼，彩色翼面朝上！', '超寬大翼面產生滿滿浮力', '記得露出白色中央底骨喔', '寬機翼能抓住更多空氣，就算輕輕一推也能飄得又慢又遠！', makeAirplaneOpenOp({
          phase: 'wings',
          wing: {
            noseY: 0.72,
            tailY: -0.96,
            keelH: 0.24,
            noseKeelH: 0.18,
            noseFlatSpan: 0.14,
            wingSpan: 0.96,
            wingSweepRatio: 0.52,
            dihedralDeg: 8,
          },
        })),
        sCopy('6 試飛', '完成', '寬翼慢飛滑翔機準備起飛！', '讓雙翼維持約 8° 微上反角，水平輕輕往前推就能優雅滑行。', '輕推就會自己往前浮起來', '綠色和紙像草原滑翔翼', '太棒了！在沒有風的室內長廊最能享受它悠長滑翔的姿態。', makeAirplaneOpenOp({
          phase: 'flight',
          flightMode: 'glide',
          wing: {
            noseY: 0.72,
            tailY: -0.96,
            keelH: 0.24,
            noseKeelH: 0.18,
            noseFlatSpan: 0.14,
            wingSpan: 0.96,
            wingSweepRatio: 0.52,
            dihedralDeg: 8,
          },
        })),
      ],
    },
  ],
};

// 2. 紙筒火箭滑翔器 (ring_glider, easy, plane, rect-a4, 5 steps)
const ringGliderDef: ModelDef = {
  id: 'ring_glider',
  name: '紙筒火箭滑翔器',
  shortName: '紙筒滑翔',
  difficulty: 'easy',
  category: 'plane',
  paperFormat: 'rect-a4',
  sheetCount: 1,
  sheetSummary: '1張 A4 紙',
  prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
  subtitle: '捲成空心圓環就能筆直旋轉滑翔的神奇紙飛機！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'ring-main',
      title: '紙筒火箭滑翔器（5 步）',
      shortTitle: '紙筒滑翔',
      summary: '三次前折加厚重邊，捲成圓筒套起來就能飛',
      holdPill: '擲出時帶一點旋轉飛得最遠',
      steps: [
        sCopy('1 第一折', '谷折', '把最上方邊緣往下折一條窄帶', '從頂邊往下折出約四分之一高的平整橫條，壓緊。', '先摺出重重的前端頭環', '每一次寬度盡量一樣喔', '這三道連續前折會讓前端變成又重又穩的飛行環圈！', {
          type: 'fold',
          p1: [-0.74, 0.52],
          p2: [0.74, 0.52],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('2 第二折', '谷折', '同一條邊再往下翻折第二次', '把剛折好的厚邊繼續往下折一格，重量再增加一倍。', '前端變得越來越扎實囉', '雙手順著折條往兩邊推平', '重心越集中在前環，飛出去就越不會翻跟斗亂轉！', {
          type: 'fold',
          p1: [-0.74, 0.08],
          p2: [0.74, 0.08],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('3 第三折', '谷折', '最後往前再折一次加厚環邊', '再翻折一次完成厚實的前端滾邊，露出對比色加厚帶。', '彩色厚邊就是滑翔器的車頭', '壓緊邊緣避免鬆開', '沒有尖頭也沒有翅膀，卻是物理學裡超會飛的圓筒機！', {
          type: 'fold',
          p1: [-0.74, -0.34],
          p2: [0.74, -0.34],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 捲圓筒', '立體折', '把整條紙彎成圓滾滾的飛環', '輕輕把左右兩端彎向彼此，讓厚厚彩色邊圈朝向正前方。', '像戴在手腕上的圓紙環', '兩端稍微重疊一點更好鎖', '圓環讓四周都產生均勻空氣升力，就像會旋轉的小太空站！', makeRingGliderHoopOp({ lockPhase: false })),
        sCopy('5 試飛', '完成', '紙筒火箭滑翔器鎖緊完成！', '兩端套緊或貼一小段膠帶，厚邊朝前輕輕帶旋丟出試試看！', '重邊朝前旋轉滑翔超神奇', '飛得遠遠的完全不用尖機頭', '恭喜解鎖超酷飛行設計！試著和傳統尖頭紙飛機一起飛，看看能飛得多直多遠！', makeRingGliderHoopOp({ lockPhase: true })),
      ],
    },
  ],
};

// 3. 超音速噴射戰機 (jet_plane, medium, plane, a4-or-square, 7 steps)
const jetPlaneDef: ModelDef = {
  id: 'jet_plane',
  name: '超音速噴射戰機',
  shortName: '噴射戰機',
  difficulty: 'medium',
  category: 'plane',
  paperFormat: 'a4-or-square',
  sheetCount: 1,
  sheetSummary: '1張 A4 紙',
  prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
  subtitle: '極細超音速針頭＋雙垂直尾翼帥氣破空',
  coloredUp: false,
  diamond: false,
  thumbHex: '#C4532E',
  stages: [
    {
      id: 'jet-main',
      title: '超音速噴射戰機（7 步）',
      shortTitle: '噴射戰機',
      summary: '兩次收窄針形機頭，展開後掠翼與垂直尾翼',
      holdPill: '雙側垂直尾翼折成 90° 飛行最穩',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '先讓左右長邊碰齊壓平再展開，畫出中央對稱軸。', '噴射機最要求筆直中線', '輕壓展開就有參考軸', '細細筆直的中線讓這架戰機飛得又快又直不偏航！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 鼻頭', '谷折', '上方兩角 45° 摺向垂直中線', '把左上與右上角往下對齊中線壓平，做出三角形前翼。', '基本三角頭完成囉', '頂端尖點務必對齊不歪', '第一層尖頭提供穩固的機首支撐結構。', {
          type: 'multi',
          folds: [
            { p1: [-0.696, 0.264], p2: [0.0, 0.96], movePt: [-0.696, 0.96], kind: 'valley' },
            { p1: [0.696, 0.264], p2: [0.0, 0.96], movePt: [0.696, 0.96], kind: 'valley' },
          ],
        }),
        sCopy('3 針鼻', '谷折', '兩條斜邊再往中線摺一次變超尖', '將剛摺好的左右斜邊再次對準中央中線摺緊，形成細長針鼻。', '流線型超音速尖頭出現啦', '雙層尖頭要壓緊壓平', '更窄的機身大幅減少空氣阻力，適合高速筆直衝刺！', {
          type: 'multi',
          folds: [
            { p1: [-0.696, -0.68], p2: [0.0, 0.96], movePt: [-0.696, 0.264], kind: 'valley' },
            { p1: [0.696, -0.68], p2: [0.0, 0.96], movePt: [0.696, 0.264], kind: 'valley' },
          ],
        }),
        sCopy('4 合身', '山折', '沿中線向後山折對半合起來', '順著正中央線往後折起來，兩片機翼上下對齊。', '把細長機身合起來', '白色底骨藏在下面中央', '壓緊機背折痕之後，就能帥氣打開戰機雙翼與垂直尾翼！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'mountain',
        }),
        sCopy('5 展翼', '立體折', '把後掠三角翼往左右兩側展開', '沿著斜摺線展開機翼，讓機翼與地面大致平行、彩色面朝上。', '尖頭配上帥氣大後掠翼', '左右兩片機翼保持對稱', '三角形後掠翼正是超音速戰機突破氣流的經典外形。', makeAirplaneOpenOp({
          phase: 'wings',
          wing: {
            noseY: 0.96,
            tailY: -0.96,
            keelH: 0.26,
            wingSpan: 0.88,
            wingSweepRatio: 0.86,
            dihedralDeg: 2,
          },
        })),
        sCopy('6 尾翼', '立體折', '兩側翼尖往上折成 90° 垂直尾翼', '將左右翼端各折起一小片垂直立起，就像帥氣雙尾舵！', '雙垂直尾翼讓高速飛行更穩', '兩片垂直翅翼站直直的', '垂直小翼能防止高速飛行時機身左右搖晃喔。', makeAirplaneOpenOp({
          phase: 'flight',
          wingletRatio: 1.0,
          wing: {
            noseY: 0.96,
            tailY: -0.96,
            keelH: 0.26,
            wingSpan: 0.88,
            wingSweepRatio: 0.86,
            dihedralDeg: 2,
          },
        })),
        sCopy('7 試飛', '完成', '超音速噴射戰機出擊！', '輕扶白色底骨、水平朝前加速擲出，感受破風飛行的快感！', '深紅或霧藍配雙尾翼超帥', '在空曠操場順風試飛最過癮', '完成了！記住飛行前調整兩邊尾翼對稱，航線就會筆直如箭。', makeAirplaneOpenOp({
          phase: 'flight',
          flightMode: 'swoop',
          wingletRatio: 1.0,
          settled: true,
          wing: {
            noseY: 0.96,
            tailY: -0.96,
            keelH: 0.26,
            wingSpan: 0.88,
            wingSweepRatio: 0.86,
            dihedralDeg: 2,
          },
        })),
      ],
    },
  ],
};

// 4. 蝙蝠翼隱形戰機 (stealth_plane, medium, plane, a4-or-square, 7 steps)
const stealthPlaneDef: ModelDef = {
  id: 'stealth_plane',
  name: '蝙蝠翼隱形戰機',
  shortName: '隱形戰機',
  difficulty: 'medium',
  category: 'plane',
  paperFormat: 'a4-or-square',
  sheetCount: 1,
  sheetSummary: '1張 A4 紙',
  prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
  subtitle: '寬平機首鎖扣＋蝙蝠後掠寬翼，穩重又帥氣！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'stealth-main',
      title: '蝙蝠翼隱形戰機（7 步）',
      shortTitle: '隱形戰機',
      summary: '平頭鎖扣強化機身，展開寬厚蝙蝠三角翼',
      holdPill: '小上翹翼尖能增加飛行穩定度',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '先把左右邊緣對齊輕壓打開，記住中央對稱軸線。', '中線是隱形機的對稱核心', '壓平打開準備折機首', '穩定的對稱軸可以讓這架寬翼機飛得又平又穩！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 機頭', '谷折', '上方兩角 45° 摺向垂直中線', '把左上與右上角往下斜折靠齊中線，壓平整。', '兩側三角形對稱貼合', '頂端保持俐落尖點', '這兩片重疊紙層可以增加前緣厚度，抗撞擊又穩重心。', {
          type: 'multi',
          folds: [
            { p1: [-0.696, 0.264], p2: [0.0, 0.96], movePt: [-0.696, 0.96], kind: 'valley' },
            { p1: [0.696, 0.264], p2: [0.0, 0.96], movePt: [0.696, 0.96], kind: 'valley' },
          ],
        }),
        sCopy('3 下折', '谷折', '把機首尖頭整個往下拉折平', '將上方尖尖三角形往下拉到底端約中央上方，壓平寬前緣。', '變成寬寬的隱形機平頭前緣', '像未來科技戰機的前鼻', '折下的三角形重心很扎實，讓它飛行時不會抬頭失速。', {
          type: 'fold',
          p1: [-0.72, 0.264],
          p2: [0.72, 0.264],
          movePt: [0, 0.96],
          kind: 'valley',
        }),
        sCopy('4 鎖扣', '谷折', '上方兩小角內折後再小扣固定', '將上邊靠外左右兩角往內輕折留出平頭寬度，加強前翼鎖扣。', '機首更緊實不易吹開', '兩側對稱留出寬平頭', '扁平前緣＋加厚內層正是隱形戰機最迷人的幾何造型！', {
          type: 'multi',
          folds: [
            { p1: [-0.696, 0.024], p2: [-0.456, 0.264], movePt: [-0.696, 0.264], kind: 'valley' },
            { p1: [0.696, 0.024], p2: [0.456, 0.264], movePt: [0.696, 0.264], kind: 'valley' },
          ],
        }),
        sCopy('5 合身', '山折', '沿中線向後山折對半合起機身', '整張紙沿著垂直線往後山折對半合攏，壓緊背部龍骨。', '合起來準備展開蝙蝠寬翼', '檢查前頭平平的很對稱', '厚實平頭龍骨握在手上很有份量，出手穩穩的！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 0.3],
          side: 'left',
          kind: 'mountain',
        }),
        sCopy('6 寬翼', '立體折', '把蝙蝠寬翼打開成優美平飛角度', '沿著機翼折線往兩側翻開，露出彩色寬翼面與白色底骨。', '超寬大翼展像夜空中的蝙蝠', '兩片機翼水平微上揚', '巨大的翼面積搭配向前集中重心，讓滑行姿態超平穩帥氣。', makeAirplaneOpenOp({
          phase: 'wings',
          noseLock: true,
          wing: {
            noseY: 0.68,
            tailY: -0.96,
            keelH: 0.22,
            noseKeelH: 0.16,
            noseFlatSpan: 0.22,
            wingSpan: 0.98,
            wingSweepRatio: 0.64,
            dihedralDeg: 5,
          },
        })),
        sCopy('7 試飛', '完成', '蝙蝠翼隱形戰機起飛囉！', '加上兩側微翹小翼尖穩住航線，輕柔水平推出去吧。', '科技感滿分寬平隱形機', '可以試試輕推與平拋兩種力道', '太帥了！收集齊全全部 8 架紙飛機，和家人一起在空曠空間慢慢試飛欣賞吧。', makeAirplaneOpenOp({
          phase: 'flight',
          flightMode: 'stealth',
          noseLock: true,
          wingletRatio: 0.45,
          wing: {
            noseY: 0.68,
            tailY: -0.96,
            keelH: 0.22,
            noseKeelH: 0.16,
            noseFlatSpan: 0.22,
            wingSpan: 0.98,
            wingSweepRatio: 0.64,
            dihedralDeg: 5,
          },
        })),
      ],
    },
  ],
};

export const PLANE_MODEL_DEFS: ModelDef[] = [
  gliderPlaneDef,
  ringGliderDef,
  jetPlaneDef,
  stealthPlaneDef,
];
