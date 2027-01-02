import {
  ModelDef,
  StepCopyDef,
  makeCuteFace,
} from '../../engine/origamiFoldEngine';
import {
  makeButterflySculptOp,
  makeCenteredHalfFoldOp,
  makeDoubleWaterbombFrogOp,
  makeSwanSculptOp,
} from '../../engine/origamiSpecialBuilders';
import type { SceneDecoration } from '../../engine/craneGeometry';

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

// 1. 垂耳小狗 (puppy, easy, 5 steps)
const puppyDef: ModelDef = {
  id: 'puppy',
  name: '垂耳小狗',
  shortName: '小狗',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '摺出可愛垂耳朵與圓鼻子的小狗狗',
  coloredUp: false,
  diamond: true,
  thumbHex: '#C98A55',
  stages: [
    {
      id: 'puppy-main',
      title: '垂耳小狗（5 步）',
      shortTitle: '小狗',
      summary: '對摺大三角形後折下兩隻垂耳朵與可愛下巴',
      holdPill: '雙手輕扶上方平邊',
      steps: [
        sCopy('1 對摺', '谷折', '上角往下對摺成三角形', '把最上面的尖角往下拉，對齊最下面的尖角壓平。', '先摺出三角形底邊', '尖角對尖角，出現溫暖狗毛色', '把白色面收在裡面，小狗外層就會顯示雙面色紙的顏色。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '壓出左右中線後打開', '將左尖角往右對齊再輕輕打開，記住正中間位置。', '先做一條中心參考線', '輕輕壓折再打開，耳朵更好對齊', '預折線可以幫助兩隻小狗耳朵保持一樣高、一樣寬。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 垂耳', '谷折', '左右兩角斜向下摺成垂耳朵', '順著斜線把左右兩側尖角往下摺，變成垂垂的大耳朵。', '兩隻耳朵對稱往下垂', '像戴上可愛垂耳帽一樣貼著兩旁', '利用對稱斜線摺出立體耳朵，讓小狗臉型更溫柔可愛。', {
          type: 'multi',
          folds: [
            { p1: [-0.3, 0], p2: [-0.62, -0.42], side: 'right', kind: 'valley', assignTag: 'ear-l' },
            { p1: [0.3, 0], p2: [0.62, -0.42], side: 'left', kind: 'valley', assignTag: 'ear-r' },
          ],
        }),
        sCopy('4 鼻頭', '谷折', '下尖角往上摺出小嘴巴', '把最下面的尖角往上摺一小段，做出可愛的嘴角與鼻子。', '往上小摺做出嘴巴輪廓', '不要摺太高，留一點圓圓下巴', '下巴折起能創造小狗臉部層次，也能讓立體感更鮮明。', {
          type: 'fold',
          p1: [-0.6, -0.68],
          p2: [0.6, -0.68],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('5 完成', '完成', '畫上眼睛與黑鼻子完成！', '輕輕晃一晃，你的垂耳小狗正開心對你搖尾巴呢。', '雙手欣賞完成的作品', '邊角對齊就是最可愛的小狗狗', '完成了！你也可以幫小狗點上不同顏色的斑點喔。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.25, eyeY: -0.26, eyeR: 0.056, noseY: -0.5, noseSize: 0.075, mouth: 'triangle' }),
        }),
      ],
    },
  ],
};

// 2. 尖耳小貓咪 (kitty, easy, 6 steps)
const kittyDef: ModelDef = {
  id: 'kitty',
  name: '尖耳小貓咪',
  shortName: '小貓',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '尖尖雙耳與平額頭的萌萌小貓臉',
  coloredUp: false,
  diamond: true,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'kitty-main',
      title: '尖耳小貓咪（6 步）',
      shortTitle: '小貓',
      summary: '往上摺出尖尖貓耳朵與平額頭，翻面完成',
      holdPill: '食指壓穩三角形底邊中點',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成三角形', '把最下面的尖角往上對齊最上方尖角，整齊壓平。', '白色收進裡面，彩色朝外', '尖角對齊，底邊壓平平', '從菱形對摺開始，三角形底邊就是貓咪可愛的下巴線。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 貓耳', '谷折', '左右兩角斜向上摺成尖耳', '把左右兩個底角往斜上方摺，尖尖朝上露出貓耳朵。', '兩隻耳朵角度一樣大', '耳朵高高翹起像在聽聲音', '從底部往斜上方摺可以形成挺立的小貓耳輪廓。', {
          type: 'multi',
          folds: [
            { p1: [-0.24, 0], p2: [-0.58, 0.46], side: 'left', kind: 'valley', assignTag: 'ear-l' },
            { p1: [0.24, 0], p2: [0.58, 0.46], side: 'right', kind: 'valley', assignTag: 'ear-r' },
          ],
        }),
        sCopy('3 額頭', '谷折', '頂端尖角往下折出平額頭', '把最上面的尖角往下摺平，變成小貓咪圓潤的額頭。', '額頭平平的更可愛', '稍微往下摺過兩耳之間就好', '收起正中央的尖角，就能突顯左右兩隻尖尖的貓耳朵。', {
          type: 'fold',
          p1: [-0.7, 0.62],
          p2: [0.7, 0.62],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 翻面', '翻面', '把整隻小貓咪翻到背面', '雙手拿穩兩隻耳朵，左右翻面看到乾淨的貓咪臉。', '準備翻看光滑正面', '像翻書一樣輕輕翻過去', '折痕藏在背面，正面的小貓咪臉龐就會變得非常平滑。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('5 下巴', '山折', '下巴尖角往後折圓一點', '把底端的小三角形往後折收起來，貓咪臉變圓嘟嘟。', '往後山折收起尖下巴', '圓臉貓咪看起來好親切', '山折能隱藏多餘的角，讓臉蛋比例更接近可愛小貓。', {
          type: 'fold',
          p1: [-0.6, 0.14],
          p2: [0.6, 0.14],
          side: 'right',
          kind: 'mountain',
        }),
        sCopy('6 完成', '完成', '小貓咪完成囉！喵嗚～', '看著圓圓雙眼與粉紅小鼻子，幫小貓咪拍張紀念照吧。', '小貓耳朵左右對稱', '加上三根小鬍鬚更生動', '你可以換成橘色或灰色和紙，摺出不同花色的小貓家族。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] => {
            const base = makeCuteFace({ eyeX: 0.22, eyeY: 0.44, eyeR: 0.052, noseY: 0.3, noseSize: 0.05, noseFill: '#E06D43', mouth: 'triangle' })({ e, bob });
            if (e <= 0.2) return base;
            const by = bob * 0.04;
            return [
              ...base,
              { kind: 'poly', verts: [[-0.5, 0.34 + by, 0.06], [-0.26, 0.31 + by, 0.06], [-0.5, 0.30 + by, 0.06]], fill: '#3B281E', layer: 8 },
              { kind: 'poly', verts: [[0.5, 0.34 + by, 0.06], [0.26, 0.31 + by, 0.06], [0.5, 0.30 + by, 0.06]], fill: '#3B281E', layer: 8 },
            ];
          },
        }),
      ],
    },
  ],
};

// 3. 噴水小鯨魚 (whale, easy, 6 steps)
const whaleDef: ModelDef = {
  id: 'whale',
  name: '噴水小鯨魚',
  shortName: '鯨魚',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '使用風箏基本型折出圓滾滾的大鯨魚',
  coloredUp: false,
  diamond: true,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'whale-main',
      title: '噴水小鯨魚（6 步）',
      shortTitle: '鯨魚',
      summary: '風箏基本型對摺再翹起尾巴，做出大鯨魚',
      holdPill: '中線參考清楚就好壓平',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線', '把左邊尖角對齊右邊尖角壓折，再輕輕展開。', '先找好正中間的對稱軸', '一條清楚中線讓風箏更好摺', '這是經典風箏基本型的第一步，兩側邊緣都會往這裡靠攏。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 風箏', '谷折', '下面兩邊往中線靠攏摺好', '把左下邊緣和右下邊緣分別向中間中線對齊壓平。', '摺出瘦長的風箏基本型', '尖角在下、寬頭在上', '把兩邊收進去後，上方白色圓弧就會成為鯨魚寬寬的肚子。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.431, 0.609], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.431, 0.609], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 圓頭', '谷折', '最上面尖角往下摺平', '將頂端白色小尖角往下摺一小段，變成鯨魚圓頭。', '鯨魚額頭圓圓的不尖銳', '摺下來的三角形會當成小肚肚', '圓潤的頭部線條正是藍鯨與虎鯨的招牌特徵喔。', {
          type: 'fold',
          p1: [-0.7, 0.56],
          p2: [0.7, 0.56],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 合身', '谷折', '整隻鯨魚左右對半合起來', '沿著正中央垂直線對摺，變成一側深色流線魚身。', '白色肚子被包在下面', '背上平平的方便游泳', '對摺後形成側面視角，等一下只要把尾巴翹起來就大功告成！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 0.8],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('5 尾鰭', '谷折', '細細尾巴尖端斜向上翹起', '把下方尖尖的尾巴往右上斜摺起來，做出可愛尾鰭。', '尾巴高高翹起像準備拍水', '角度稍微斜一點更有動感', '翹起的尾巴是鯨魚換氣時最迷人的剪影。', {
          type: 'fold',
          p1: [-0.02, -0.58],
          p2: [0.55, -0.78],
          movePt: [0, -1.04],
          kind: 'valley',
        }),
        sCopy('6 完成', '完成', '橫過來遊進大海吧！', '轉成橫向游泳姿態，點上眼睛就完成可愛小鯨魚囉。', '藍色或灰色和紙都很適合', '跟著波浪一起輕輕游動', '可以摺一大一小兩隻鯨魚組成大海家庭喔！', {
          type: 'pose3d',
          rotZDeg: 85,
          idleMotion: 'sway',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [{ kind: 'dot', center: [-0.34, 0.22 + bob * 0.03, 0.08], radius: 0.055 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 8 }]
              : [],
        }),
      ],
    },
  ],
};

// 4. 圓臉小豬 (piggy, easy, 6 steps)
const piggyDef: ModelDef = {
  id: 'piggy',
  name: '圓臉小豬',
  shortName: '小豬',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '粉嫩垂耳朵加上可愛圓圓豬鼻子',
  coloredUp: false,
  diamond: true,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'piggy-main',
      title: '圓臉小豬（6 步）',
      shortTitle: '小豬',
      summary: '收進上下尖角後摺出垂耳與粉紅豬鼻子',
      holdPill: '使用十字中心記號對齊',
      steps: [
        sCopy('1 十字', '預折', '上下左右各對摺一次後打開', '先壓出十字參考線再展開，找到正中央中心點。', '十字交叉點就是臉中心', '輕壓展開就有漂亮引導線', '有十字中線後，上下兩尖角都可以精準靠向中心。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'left', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 上下', '谷折', '上方和下方尖角摺向中央', '把最上面與最下面的尖角往內摺到十字中心點。', '頭頂與下巴先變成平平的', '露出兩個彩色的三角形', '上下收合後會得到橫向長六角形，很適合做成小豬寬寬的臉。', {
          type: 'multi',
          folds: [
            { p1: [-1.1, 0.52], p2: [1.1, 0.52], side: 'left', kind: 'valley' },
            { p1: [-1.1, -0.52], p2: [1.1, -0.52], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 垂耳', '谷折', '左右上側耳角斜往下摺', '把左右兩側偏上的角稍微往下斜摺，做出小豬垂耳。', '小耳朵朝兩頰輕輕點頭', '左右盡量對稱就可愛', '往下摺的小角剛好重疊在臉頰上方，呈現圓嘟嘟的豬耳朵。', {
          type: 'multi',
          folds: [
            { p1: [-0.36, 0.52], p2: [-0.72, 0.0], side: 'right', kind: 'valley' },
            { p1: [0.36, 0.52], p2: [0.72, 0.0], side: 'left', kind: 'valley' },
          ],
        }),
        sCopy('4 豬鼻', '谷折', '把下方尖角往上摺出豬鼻子', '將下緣正中央一小段往上折起，形成顯眼的小豬鼻。', '往上折一小塊當豬鼻子', '留出圓潤的嘴邊肉', '雙面色紙讓鼻子呈現白色底，畫上兩個小黑點立刻超傳神！', {
          type: 'fold',
          p1: [-0.6, -0.26],
          p2: [0.6, -0.26],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('5 修圓', '山折', '左右兩頰往後收圓一點', '將左右最外緣微微往後折一點，讓小豬臉龐圓滾滾。', '兩側往後折把尖角藏起來', '臉型越圓越像小豬喔', '簡單的修飾山折，能讓幾何折紙瞬間變得柔和討喜。', {
          type: 'multi',
          folds: [
            { p1: [-0.82, -0.55], p2: [-0.82, 0.55], side: 'left', kind: 'mountain' },
            { p1: [0.82, -0.55], p2: [0.82, 0.55], side: 'right', kind: 'mountain' },
          ],
        }),
        sCopy('6 完成', '完成', '粉嫩圓臉小豬完成囉！', '畫上笑眼與兩顆可愛鼻孔，幫牠拍張照片吧。', '兩顆小黑點就是萌萌鼻孔', '粉紅和紙摺起來特別討喜', '完成了！你也可以摺一隻棕色小野豬當牠的好朋友。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.28, eyeY: 0.14, eyeR: 0.05, noseY: -0.1, noseSize: 0.072, mouth: 'snout' }),
        }),
      ],
    },
  ],
};

// 5. 圓耳無尾熊 (koala, easy, 6 steps)
const koalaDef: ModelDef = {
  id: 'koala',
  name: '圓耳無尾熊',
  shortName: '無尾熊',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '澎澎大圓耳朵與大大橢圓黑鼻子',
  coloredUp: false,
  diamond: true,
  thumbHex: '#8C9BA5',
  stages: [
    {
      id: 'koala-main',
      title: '圓耳無尾熊（6 步）',
      shortTitle: '無尾熊',
      summary: '往內折再外翻折出蓬鬆圓耳朵與大鼻子',
      holdPill: '兩側耳朵用段折做出立體寬度',
      steps: [
        sCopy('1 上下', '谷折', '上下兩角折向正中央', '把最上面與最下面的尖角往內對折到中間水平線。', '先把臉部上下收平', '上下都露出彩色三角形', '這樣能讓臉蛋變得圓寬，為待會的大耳朵留出好位置。', {
          type: 'multi',
          folds: [
            { p1: [-1.1, 0.52], p2: [1.1, 0.52], side: 'left', kind: 'valley' },
            { p1: [-1.1, -0.52], p2: [1.1, -0.52], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('2 內摺', '谷折', '左右尖角往內摺進臉頰旁', '將左右兩個最外側尖角往內對折到垂直虛線位置。', '雙頰先收進來一點點', '對稱折進來再翻回去', '這個折法叫「段折」，可以讓無尾熊耳朵澎澎地長在兩旁。', {
          type: 'multi',
          folds: [
            { p1: [-0.52, -0.6], p2: [-0.52, 0.6], side: 'left', kind: 'valley' },
            { p1: [0.52, -0.6], p2: [0.52, 0.6], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 外翻', '谷折', '耳朵尖角往外側翻折出來', '把剛才收進來的左右小角，再往外斜翻出去一點。', '大大的耳朵伸出來囉', '留出一小段疊層更有立體感', '內摺再外翻的雙層結構，就像無尾熊毛茸茸的大耳朵。', {
          type: 'multi',
          folds: [
            { p1: [-0.34, -0.55], p2: [-0.34, 0.55], movePt: [0, 0], kind: 'valley', layers: 'top' },
            { p1: [0.34, -0.55], p2: [0.34, 0.55], movePt: [0, 0], kind: 'valley', layers: 'top' },
          ],
        }),
        sCopy('4 翻面', '翻面', '整隻無尾熊翻到光滑正面', '雙手輕扶兩旁圓耳，翻過來看看平滑的無尾熊臉龐。', '翻到正面準備修額頭', '大耳朵左右看起來好平衡', '翻面之後所有折邊都藏在後面，臉部看起來超級乾淨。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('5 額頭', '山折', '頭頂兩側微微往後修圓', '將頭頂上方兩側小邊緣稍微往後折一點點，臉更可愛。', '額頭圓弧像絨毛娃娃', '只要折一點點就很有效果', '微調輪廓線是動物摺紙傳神的秘密武器喔！', {
          type: 'fold',
          p1: [-0.7, 0.42],
          p2: [0.7, 0.42],
          side: 'left',
          kind: 'mountain',
        }),
        sCopy('6 完成', '完成', '圓耳無尾熊抱樹睡覺囉！', '加上大大橢圓黑鼻子與溫柔雙眼，超級療癒！', '大黑鼻子是無尾熊招牌', '灰色或藍灰和紙最像無尾熊', '把作品貼在樹葉畫紙上，就是超可愛的澳洲小風景。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.25, eyeY: 0.14, eyeR: 0.048, noseY: -0.08, noseSize: 0.09, mouth: 'oval' }),
        }),
      ],
    },
  ],
};

// 6. 企鵝寶寶 (penguin, easy, 6 steps)
const penguinDef: ModelDef = {
  id: 'penguin',
  name: '企鵝寶寶',
  shortName: '企鵝',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '黑背白肚皮搖搖擺擺的可愛企鵝',
  coloredUp: false,
  diamond: true,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'penguin-main',
      title: '企鵝寶寶（6 步）',
      shortTitle: '企鵝',
      summary: '雙翼內摺露出白色肚皮，頂端折下成小嘴頭',
      holdPill: '中線參考能幫企鵝左右對稱',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線', '把左角對右角輕壓再展開，留下一條垂直對稱軸。', '找好企鵝肚皮的正中心', '打開後準備把翅膀摺進來', '等會兩邊翅膀摺進來留出空隙，就是企鵝胖嘟嘟的白肚皮。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 翅膀', '谷折', '左右兩側斜摺進來當翅膀', '沿著斜線把左右兩個尖角往內摺，中間留出白色三角形肚皮。', '中間白白的像穿小背心', '左右角度一樣就會站得挺', '利用雙面色紙對比，一次同時做出彩色雙翼和雪白肚皮！', {
          type: 'multi',
          folds: [
            { p1: [-0.30, 0.74], p2: [-0.48, -0.56], movePt: [-1.04, 0], kind: 'valley', assignTag: 'wing-l' },
            { p1: [0.30, 0.74], p2: [0.48, -0.56], movePt: [1.04, 0], kind: 'valley', assignTag: 'wing-r' },
          ],
        }),
        sCopy('3 小鰭', '谷折', '把雙翼外側往外輕折打開', '將兩側翅尖微微往下外摺，伸出可愛搖擺的小翅膀。', '小翅膀像要拍手歡迎你', '記得兩邊一樣高最可愛', '小小外張的雙翼，會讓企鵝看起來更有搖搖擺擺的活力。', {
          type: 'multi',
          folds: [
            { p1: [-0.14, 0.42], p2: [-0.22, -0.28], movePt: [0.30, 0.08], kind: 'valley', layers: { tag: 'wing-l' } },
            { p1: [0.14, 0.42], p2: [0.22, -0.28], movePt: [-0.30, 0.08], kind: 'valley', layers: { tag: 'wing-r' } },
          ],
        }),
        sCopy('4 企鵝頭', '谷折', '把上方尖角往下折出企鵝頭', '將頂端尖角往下折一小段，露出彩色頭頂和小尖嘴方向。', '頭頂圓圓低低的像小寶寶', '壓平壓緊讓頭型服貼', '上方折下來後，深色頭罩與白肚皮立刻形成超萌反差。', {
          type: 'fold',
          p1: [-0.65, 0.52],
          p2: [0.65, 0.52],
          movePt: [0, 1.04],
          kind: 'valley',
        }),
        sCopy('5 站穩', '山折', '把底部小尖角往後折平', '將最下面的尖角往後山折一小段，企鵝寶寶就能穩穩站好。', '平底讓企鵝不容易倒下', '輕輕壓平底邊就可以', '把尖角收在身後，企鵝身形就會變成可愛胖圓筒。', {
          type: 'fold',
          p1: [-0.65, -0.76],
          p2: [0.65, -0.76],
          movePt: [0, -1.04],
          kind: 'mountain',
        }),
        sCopy('6 完成', '完成', '企鵝寶寶搖擺登場！', '點上圓滾滾雙眼與黃色小嘴巴，好像在雪地上散步喔。', '深藍或深灰和紙超像真企鵝', '輕輕左右搖晃超可愛', '試著摺一排企鵝寶寶，排出迷你南極小隊伍吧！', {
          type: 'pose3d',
          idleMotion: 'sway',
          decorations: makeCuteFace({ eyeX: 0.14, eyeY: 0.36, eyeR: 0.044, noseY: 0.24, noseSize: 0.056, mouth: 'beak' }),
        }),
      ],
    },
  ],
};

// 7. 熱帶小金魚 (fish, easy, 5 steps)
const fishDef: ModelDef = {
  id: 'fish',
  name: '熱帶小金魚',
  shortName: '小金魚',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '簡單五步摺出尖嘴叉尾熱帶小金魚',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'fish-main',
      title: '熱帶小金魚（5 步）',
      shortTitle: '小金魚',
      summary: '收出尖尖魚嘴與分叉魚尾，翻面點睛完成',
      holdPill: '水平中線幫上下魚鰭對齊',
      steps: [
        sCopy('1 中線', '預折', '上下對摺壓出水平中線', '把底邊往上對齊頂邊壓折後展開，畫出金魚身體中線。', '水平中線分成上下兩半', '打開後準備摺出小尖嘴', '等下魚嘴和尾鰭都會靠著這條中線保持左右平衡喔。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 魚嘴', '谷折', '左邊上下兩角往中線對齊摺', '把左上角和左下角沿著斜線摺到水平中線，變成尖尖魚嘴。', '左邊變尖尖準備親水泡', '尖角靠齊中間虛線壓平', '這個對稱折法瞬間做出流線的魚頭造型，阻力最小游最快！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0], p2: [0.0, 1.0], side: 'left', kind: 'valley' },
            { p1: [-1.0, 0], p2: [0.0, -1.0], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 魚尾', '谷折', '右邊上下兩角斜向內摺', '將右上角與右下角往內斜折，做出金魚優雅的小蠻腰。', '身體後方收細接上大尾巴', '尾巴慢慢變窄變輕盈', '收窄魚身中後段後，右邊尖角自然突出成擺動的魚尾巴。', {
          type: 'multi',
          folds: [
            { p1: [0.0, 1.0], p2: [1.0, 0.35], side: 'left', kind: 'valley' },
            { p1: [0.0, -1.0], p2: [1.0, -0.35], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('4 翻面', '翻面', '整條小金魚翻到背面', '雙手拿穩魚頭與尾鰭，翻面看見光滑彩色的魚身體。', '翻面看漂亮彩色金魚', '魚身一片亮色超級美', '翻到正面後所有折邊都藏在裡面，看起來像真的紙雕小魚。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('5 完成', '完成', '熱帶小金魚悠游完成！', '點上一顆黑亮亮小眼睛，你的小金魚開始吐泡泡游水囉。', '橘色或黃色和紙超亮眼', '可以一次摺出整群小魚兒', '貼在藍色色紙上，就變成屬於你的迷你水族箱！', {
          type: 'pose3d',
          idleMotion: 'sway',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [{ kind: 'dot', center: [0.46, 0.14 + bob * 0.03, 0.07], radius: 0.056 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 8 }]
              : [],
        }),
      ],
    },
  ],
};

// 8. 夏日小蟬 (cicada, easy, 6 steps)
const cicadaDef: ModelDef = {
  id: 'cicada',
  name: '夏日小蟬',
  shortName: '小蟬',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '外張薄翅與圓頭，夏天的經典小昆蟲',
  coloredUp: false,
  diamond: true,
  thumbHex: '#669472',
  stages: [
    {
      id: 'cicada-main',
      title: '夏日小蟬（6 步）',
      shortTitle: '小蟬',
      summary: '下摺再斜開做出蟬翼，兩層頭蓋展現立體感',
      holdPill: '食指輕壓中心點分開左右翼',
      steps: [
        sCopy('1 對摺', '谷折', '上角往下對摺成大三角形', '把最上方尖角往下拉到最下面尖角，壓平邊緣。', '先摺成倒三角形', '彩色面朝外超有精神', '從倒三角形開始，左右兩角往下面匯合就能做出蟬翼。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          movePt: [0, 1.04],
          kind: 'valley',
        }),
        sCopy('2 下翼', '谷折', '左右兩角往下對齊底尖', '把左右兩個尖角分別往下對折到最下面的尖角旁。', '折成一個小菱形身體', '邊緣緊靠中央垂直線', '雙翼先往下折緊收齊，等會再斜開就會超級對稱。', {
          type: 'multi',
          folds: [
            { p1: [0, 0], p2: [-0.52, -0.52], movePt: [-1.04, 0], kind: 'valley', assignTag: 'wing-l' },
            { p1: [0, 0], p2: [0.52, -0.52], movePt: [1.04, 0], kind: 'valley', assignTag: 'wing-r' },
          ],
        }),
        sCopy('3 展翅', '谷折', '把雙翼尖角往兩旁斜打開', '將剛剛折下來的兩片尖角向外斜翻，變成小蟬漂亮的薄翼。', '像張開半透明的小翅膀', '留一點空隙看起來更有層次', '翅膀略微外八張開，就能一眼認出夏天在樹上唱歌的小蟬！', {
          type: 'multi',
          folds: [
            { p1: [0, -0.28], p2: [-0.26, -0.78], movePt: [0, -1.04], kind: 'valley', layers: { tag: 'wing-l' } },
            { p1: [0, -0.28], p2: [0.26, -0.78], movePt: [0, -1.04], kind: 'valley', layers: { tag: 'wing-r' } },
          ],
        }),
        sCopy('4 頭蓋', '谷折', '上頂角往下折出可愛蟬頭', '把最上方中間尖角往下折一小段，折出可愛圓潤的蟬頭。', '往下折形成可愛蟬頭紋路', '留出對稱弧度壓平', '雙層不同高度的摺疊，讓小蟬背部出現逼真的昆蟲節理。', {
          type: 'fold',
          p1: [-0.55, -0.20],
          p2: [0.55, -0.20],
          movePt: [0, 0],
          kind: 'valley',
        }),
        sCopy('5 修側', '山折', '左右邊緣往後微折收緊身形', '將兩側外邊緣輕輕往後折一點，變成修長的夏日小蟬。', '身體更窄更像樹枝上的蟬', '兩邊一樣寬就完成了', '微調側邊輪廓後，整隻小蟬的比例就像博物館標本一樣帥氣。', {
          type: 'multi',
          folds: [
            { p1: [-0.46, -1.0], p2: [-0.46, 0.05], movePt: [-0.52, -0.52], kind: 'mountain' },
            { p1: [0.46, -1.0], p2: [0.46, 0.05], movePt: [0.52, -0.52], kind: 'mountain' },
          ],
        }),
        sCopy('6 完成', '完成', '夏日小蟬知了知了完成囉！', '加上兩顆圓圓小複眼，可以停在書桌邊陪你讀書喔。', '青苔綠或琥珀棕超逼真', '把翅膀輕輕撥起來更立體', '你認識了昆蟲對稱展翅折法，接下來試試更棒的蝴蝶吧！', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.19, eyeY: -0.34, eyeR: 0.044, mouth: 'none' }),
        }),
      ],
    },
  ],
};

// 9. 長耳小白兔 (bunny, medium, 7 steps)
const bunnyDef: ModelDef = {
  id: 'bunny',
  name: '長耳小白兔',
  shortName: '小兔',
  difficulty: 'medium',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '長長耳朵立起來，溫柔可愛的小白兔',
  coloredUp: false,
  diamond: true,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'bunny-main',
      title: '長耳小白兔（7 步）',
      shortTitle: '小兔',
      summary: '捲起底邊當頭帶，再把兩隻長耳朵高高摺起',
      holdPill: '壓緊底部折邊讓耳朵更挺',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成大三角形', '把最下面尖角往上拉到頂端尖角，壓平邊緣。', '先做出彩色大三角形', '底邊壓平平當頭帶基礎', '這個作品只要用一張單色或粉色紙，就可以摺出萌萌長耳兔。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 頭帶', '谷折', '把最底部橫邊往上折一條窄帶', '將下方橫邊往上摺約五分之一高，壓成一條平整窄帶。', '這條邊會把長耳朵牢牢卡住', '壓平壓緊等會不容易鬆', '捲起底邊增加厚度，讓兩隻長耳朵可以又直又挺地立著。', {
          type: 'fold',
          p1: [-1.1, 0.2],
          p2: [1.1, 0.2],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('3 中線', '預折', '左右對摺壓出垂直中線後打開', '將左尖角往右角輕碰壓出中心折線，再打開平放。', '中心線幫兩隻耳朵靠齊', '壓好再打開準備摺耳朵', '垂直中線就是兔寶寶兩隻長耳朵碰在一起的參考線喔。', {
          type: 'fold',
          p1: [0, -0.2],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('4 長耳', '谷折', '左右兩邊沿中線高高往上摺', '把左下角與右下角順著斜線拉高，豎起兩隻長長兔耳朵。', '兩隻長耳高高並排真可愛', '記得底部要貼齊中心線', '陡峭的折線角度決定了兔耳朵的長度，高高豎起超有精神！', {
          type: 'multi',
          folds: [
            { p1: [0, 0], p2: [-0.45, 0.59], side: 'left', kind: 'valley', assignTag: 'ear-l' },
            { p1: [0, 0], p2: [0.45, 0.59], side: 'right', kind: 'valley', assignTag: 'ear-r' },
          ],
        }),
        sCopy('5 翻面', '翻面', '整隻小白兔翻到光滑正面', '小心扶住兩隻長長耳朵，左右翻面看到平滑臉龐。', '翻面露出溫柔小兔臉', '長耳挺挺地立在頭頂', '翻面後正面完全沒有雜亂接縫，只留下乾淨的臉蛋與長耳。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('6 修圓', '山折', '下巴尖端往後折平一點', '把臉蛋最下方的小尖角往後折收起來，臉頰變圓潤。', '小圓下巴超像絨毛小兔子', '折一小塊就剛剛好', '收掉尖角讓小白兔的圓臉蛋比例更加生動可愛。', {
          type: 'fold',
          p1: [-0.6, 0.34],
          p2: [0.6, 0.34],
          side: 'right',
          kind: 'mountain',
        }),
        sCopy('7 完成', '完成', '長耳小白兔蹦蹦跳完成啦！', '畫上黑亮眼睛和粉紅小圓鼻，幫牠拍張照吧。', '兔耳朵一高一低也很俏皮', '粉色與奶油白都是人氣色', '試著把其中一隻耳朵稍微折彎，就變成超萌的垂耳兔囉！', {
          type: 'pose3d',
          idleMotion: 'hop',
          decorations: makeCuteFace({ eyeX: 0.18, eyeY: 0.56, eyeR: 0.048, noseY: 0.44, noseSize: 0.052, noseFill: '#E06D43', mouth: 'dot' }),
        }),
      ],
    },
  ],
};

// 10. 智慧貓頭鷹 (owl, medium, 7 steps)
const owlDef: ModelDef = {
  id: 'owl',
  name: '智慧貓頭鷹',
  shortName: '貓頭鷹',
  difficulty: 'medium',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙風箏摺法做出尖嘴羽翼與圓滾大眼',
  coloredUp: false,
  diamond: true,
  thumbHex: '#8A5612',
  stages: [
    {
      id: 'owl-main',
      title: '智慧貓頭鷹（7 步）',
      shortTitle: '貓頭鷹',
      summary: '上下雙風箏折出身體，翻下尖嘴再修圓底部',
      holdPill: '中線參考對齊整齊最耐看',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線', '先將左右尖角輕碰壓出垂直折線再打開。', '整隻貓頭鷹都靠這條軸線', '打開後上下各折一次風箏', '貓頭鷹是左右完全對稱的鳥類，壓準中線就成功一半！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 上風箏', '谷折', '上方兩邊靠向中央垂直線', '把左上邊緣和右上邊緣向中間線折攏壓平。', '露出雙色羽翼的尖尖輪廓', '上部變細準備接鳥頭', '上半部折進來後，剛好形成貓頭鷹俐落的頭頂和肩線。', {
          type: 'multi',
          folds: [
            { p1: [0, 1.04], p2: [-0.431, -0.609], side: 'right', kind: 'valley' },
            { p1: [0, 1.04], p2: [0.431, -0.609], side: 'left', kind: 'valley' },
          ],
        }),
        sCopy('3 下風箏', '谷折', '下方左右尖角稍微往內收', '把下方兩側角往內折一點，讓貓頭鷹肚子胖呼呼的。', '留出一點圓潤肚子寬度', '記得兩側收得一樣多', '上尖下圓的輪廓會非常有森林貓頭鷹站在樹枝上的感覺。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.42, 0.0], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.42, 0.0], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('4 鳥喙', '谷折', '頂端尖角往下折出可愛鳥嘴', '把上方最尖的三角形往下折一截，露出對比色鳥喙。', '尖嘴朝下正好停在胸前', '雙色紙讓嘴巴特別明顯', '雙面色紙讓貓頭鷹額頭與喙的自然層次一次到位。', {
          type: 'fold',
          p1: [-0.5, 0.44],
          p2: [0.5, 0.44],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('5 羽尖', '谷折', '兩側小角稍微往外拉開', '把中間最凸出的兩個小角輕輕往兩側微壓出羽翼折痕。', '像張開羽翼打招呼', '左右對稱最帥氣', '微張的羽毛細節能讓原本平面的身軀瞬間充滿生命力。', {
          type: 'multi',
          folds: [
            { p1: [-0.24, 0.08], p2: [-0.42, -0.45], side: 'right', kind: 'valley', unfold: true },
            { p1: [0.24, 0.08], p2: [0.42, -0.45], side: 'left', kind: 'valley', unfold: true },
          ],
        }),
        sCopy('6 修腳', '山折', '底部小尖角往後折平站穩', '將底端細尖角往後折起來，像貓頭鷹穩穩站在樹枝上。', '底部平平可以擺在桌上', '收在背後不影響正面花紋', '把底端折平後，貓頭鷹整個站姿變得穩重又可愛。', {
          type: 'fold',
          p1: [-0.6, -0.68],
          p2: [0.6, -0.68],
          side: 'right',
          kind: 'mountain',
        }),
        sCopy('7 完成', '完成', '智慧貓頭鷹完成囉！', '加上一雙大大的圓眼睛與金黃鳥喙，守護你的書桌吧。', '大圓眼是貓頭鷹招牌喔', '琥珀橘和深藍都超好看', '完成了！你也可以摺一隻小一號的貓頭鷹寶寶放在旁邊。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.16, eyeY: 0.24, eyeR: 0.068, noseY: 0.09, noseSize: 0.056, mouth: 'beak' }),
        }),
      ],
    },
  ],
};

// 11. 優雅白天鵝 (swan, medium, 8 steps)
const swanDef: ModelDef = {
  id: 'swan',
  name: '優雅白天鵝',
  shortName: '天鵝',
  difficulty: 'medium',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙層風箏折出修長天鵝頸與優雅身姿',
  coloredUp: false,
  diamond: true,
  thumbHex: '#4F759B',
  thumbCamera: { yaw: -0.82, pitch: 0.52, zoom: 1.02 },
  stages: [
    {
      id: 'swan-main',
      title: '優雅白天鵝（8 步）',
      shortTitle: '天鵝',
      summary: '兩次收窄做出纖細天鵝頸，折出小鳥喙完成',
      holdPill: '中線收越準，脖子越優雅',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線', '把左角對齊右角壓出清晰折線，再展開平放。', '這是優雅天鵝的對稱軸', '雙邊收合靠它對齊', '先壓出準確中線，等會雙次收窄才會細長漂亮。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 風箏', '谷折', '下面兩邊向中線靠攏壓平', '將左下與右下邊緣對齊垂直中線，折出風箏基本型。', '尖端慢慢變得細長', '上方留著圓弧當身體', '第一層收窄先幫天鵝把身體兩側羽翼整齊折好。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.430, 0.610], movePt: [-1.04, 0], kind: 'valley' },
            { p1: [0, -1.04], p2: [0.430, 0.610], movePt: [1.04, 0], kind: 'valley' },
          ],
        }),
        sCopy('3 翻面', '翻面', '把風箏紙翻到背面', '雙手拿穩紙片左右翻面，準備做第二次收窄。', '翻到背面看見光滑一面', '準備摺出細長天鵝頸', '翻面再收窄是讓天鵝脖子既纖細又結實的經典技巧。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('4 再窄', '谷折', '下側兩斜邊再向中線摺一次', '將剛剛已經變細的下面兩條斜邊，再次對齊垂直中線壓平。', '脖子變得又長又優雅囉', '慢慢壓穩尖端別跑掉', '雙層折疊能增加天鵝脖子的厚度，讓它高高挺起不會軟塌。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.205, 0.610], movePt: [-0.430, 0.610], kind: 'valley' },
            { p1: [0, -1.04], p2: [0.205, 0.610], movePt: [0.430, 0.610], kind: 'valley' },
          ],
        }),
        sCopy('5 長頸', '谷折', '下端細長尖角往斜上方拉起', '把下方細細的長頸尖端往斜上方摺，拉高到與頭部同齊。', '長長的天鵝脖子伸起來囉', '可以調整自己喜歡的弧度', '往上提拉的角度可以決定天鵝是優雅低頭還是昂首眺望。', {
          type: 'fold',
          p1: [-0.6, 0.14],
          p2: [0.6, 0.14],
          movePt: [0, -1.04],
          kind: 'valley',
          assignTag: 'neck',
        }),
        sCopy('6 鳥喙', '谷折', '細尖頭往下折出一點小嘴', '把脖子頂端短短一小截往下折出來，做出天鵝的小嘴巴。', '短短的鳥喙非常生動', '不用折太多，一點點就好', '小小的嘴尖讓整體輪廓立刻從抽象幾何變成優雅白天鵝。', {
          type: 'fold',
          p1: [-0.4, 1.02],
          p2: [0.4, 1.02],
          movePt: [0, 1.32],
          kind: 'valley',
          assignTag: 'beak',
        }),
        sCopy('7 合身', '谷折', '整隻天鵝左右對摺合起來', '順著正中央垂直線把身體對半合攏，準備立在湖面上。', '對折後變成俐落側面剪影', '輕輕捏穩背脊線', '合起後把翅膀微微拉鬆，天鵝就能優雅滑行囉。', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.3],
          movePt: [-0.3, 0],
          kind: 'valley',
          assignTag: 'left-half',
        }),
        sCopy('8 完成', '完成', '優雅白天鵝滑行在水面上！', '微微旋轉側面欣賞天鵝長頸與挺拔羽翼，真漂亮。', '白色或淺藍和紙都超氣質', '像在平靜湖面上散步一樣', '你可以幫牠摺一片藍色紙船或小湖泊放在一起展示！', makeSwanSculptOp()),
      ],
    },
  ],
};

// 12. 翩翩立體蝴蝶 (butterfly, hard, 8 steps)
const butterflyDef: ModelDef = {
  id: 'butterfly',
  name: '翩翩立體蝴蝶',
  shortName: '蝴蝶',
  difficulty: 'hard',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙對角預折＋對稱展開翅翼的立體蝴蝶',
  coloredUp: false,
  diamond: false,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'bfly-main',
      title: '翩翩立體蝴蝶（8 步）',
      shortTitle: '蝴蝶',
      summary: '十字與 X 預折後折出雙層對稱蝶翼並展翅',
      holdPill: '翅膀角度一樣大飛起來最美',
      steps: [
        sCopy('1 十字', '預折', '上下與左右對摺後全部打開', '先壓出垂直和水平兩條中線，再輕輕展開平放。', '先找到四等分的中心點', '折痕越清楚待會越好合', '這些折痕能讓四片蝴蝶翅膀完全對稱、比例完美。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 斜對折', '預折', '兩條斜對角線各壓折後打開', '左下對右上、左上對右下各壓一次折痕再展開。', '紙上出現漂亮的米字線', '每條線都交會於正中央', '完整米字線是許多經典立體動物和花朵的起點喔。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, -1.1], p2: [1.1, 1.1], side: 'left', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [-1.1, 1.1], p2: [1.1, -1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('3 對摺', '谷折', '底邊往上對齊頂邊摺成長方形', '把下面的邊往上拉齊上邊壓平，變成彩色長方形。', '白色收進裡面，準備做翅膀', '左右對齊壓成平長方形', '從這裡開始雙面色紙會把彩色翅膀秀在最外層喔！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('4 大三角', '谷折', '左右兩角往中央斜折成大三角', '沿著對稱斜線把左右角往中線折下，收成層次大三角。', '兩側變成等腰大翅膀', '邊緣整齊貼齊中央線', '這個雙層三角就是立體蝴蝶的經典翅膀毛坯。', {
          type: 'multi',
          folds: [
            { p1: [0, 0], p2: [-1.0, 1.0], side: 'left', kind: 'valley' },
            { p1: [0, 0], p2: [1.0, 1.0], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('5 上翅', '谷折', '兩片前翅尖往斜上方折起', '把左右兩側外角斜斜往上摺出一對圓挺的前翅翼。', '像蝴蝶輕輕舉起前翅膀', '左一片右一片一樣高', '分層摺起後，前翅和後翅會自然呈現雙層立體層次。', {
          type: 'multi',
          folds: [
            { p1: [-0.4, 0.0], p2: [-0.62, 0.62], side: 'left', kind: 'valley', unfold: true },
            { p1: [0.4, 0.0], p2: [0.62, 0.62], side: 'right', kind: 'valley', unfold: true },
          ],
        }),
        sCopy('6 翻面', '翻面', '整隻蝴蝶翻到背面', '輕輕把紙翻過來，準備將下端小尖角往上鎖住翅身。', '翻面把蝴蝶身體固定', '兩側翅膀已經成型囉', '從背面折上小三角形，就能穩穩把立體蝴蝶固定不會散開。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('7 鎖扣', '谷折', '把最下方尖角往上折固定蝴蝶', '將底端三角尖頭往上摺過中線，變成蝴蝶小觸角位置。', '尖頭往上露出小鎖扣', '折緊一點翅膀會自然翹起', '這個鎖扣技巧能讓蝴蝶身體產生自然的立體弧度。', {
          type: 'fold',
          p1: [-0.5, 0.35],
          p2: [0.5, 0.35],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('8 展翅', '完成', '翩翩立體蝴蝶振翅飛舞啦！', '雙翅微微立體張開，在暖陽和紙空中優雅拍動翅膀。', '櫻花粉或蜂蜜黃都超美', '每一隻花色都可以不同', '完成了！挑戰成功，你的立體蝴蝶就像停在花朵上一樣真。', makeButterflySculptOp()),
      ],
    },
  ],
};

// 13. 彈跳小青蛙 (frog, hard, square 15x15 cm, 14 steps — Neil Lin double-waterbomb + pocket lock)
const frogDef: ModelDef = {
  id: 'frog',
  name: '彈跳小青蛙',
  shortName: '小青蛙',
  difficulty: 'hard',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙水彈菱形基底＋四隻外展蛙腳＋尾袋鎖扣與 Z 字彈簧！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#669472',
  thumbCamera: { yaw: -0.24, pitch: 0.34, zoom: 1.32 },
  stages: [
    {
      id: 'frog-wb',
      title: '階段 1：雙水彈菱形基底',
      shortTitle: '雙水彈',
      summary: '先對摺成長條，再壓出上下兩組米字線收成彩色大菱形',
      holdPill: '使用 15×15 cm 色紙壓實折痕，收起來又平又漂亮',
      steps: [
        sCopy('1 對摺長條', '谷折', '左右對摺成長條形', '把左邊往右邊對齊壓平，變成長長彩色矩形並移到畫面中央。', '兩面都露出可愛彩色', '對準邊角壓得整齊', '對摺後兩層厚度能讓小青蛙更有彈性、跳得更穩喔！', makeCenteredHalfFoldOp()),
        sCopy('2 上下橫折', '預折', '上下兩段壓出橫中線', '分別把上方和下方各對摺到中央線，壓好再輕輕打開。', '幫上下兩個方塊找中線', '壓清楚摺痕等會好收', '這兩條橫線等一下會變成水彈收合時的關鍵彎折軸！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-0.6, 0.5], p2: [0.6, 0.5], movePt: [0, 0.9], kind: 'mountain', unfold: true },
          second: { type: 'fold', p1: [-0.6, -0.5], p2: [0.6, -0.5], movePt: [0, -0.9], kind: 'mountain', unfold: true },
        }),
        sCopy('3 上方X折', '預折', '上半正方形壓出 X 摺痕', '將右上角與左上角各往斜對角壓折再打開，做出交叉 X 線。', '只折上半正方形區域', '兩條斜線交會正中央', '折痕越清楚，待會往內推成三角形時就會又平又漂亮。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-0.5, 0], p2: [0.5, 1], movePt: [-0.4, 0.9], kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0.5, 0], p2: [-0.5, 1], movePt: [0.4, 0.9], kind: 'valley', unfold: true },
        }),
        sCopy('4 下方X折', '預折', '下半正方形也壓出 X 摺痕', '將右下角與左下角各往斜對角壓折再打開，完成上下兩組 X。', '上下兩邊對稱一起準備', '中心交會點都在正中間', '上下各一個水彈結構，就是這隻青蛙能一次長出四隻腳的秘密！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-0.5, -1], p2: [0.5, 0], movePt: [0.4, -0.9], kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0.5, -1], p2: [-0.5, 0], movePt: [-0.4, -0.9], kind: 'valley', unfold: true },
        }),
        sCopy('5 雙水彈', '立體折', '兩側往內推進收成菱形', '把上下兩組中線左右往內輕推，順勢壓平成對稱彩色大菱形。', '慢慢把左右中點往裡推', '上下各自收成三角形', '合起來剛好就是一顆超經典的雙水彈菱形基底囉！', makeDoubleWaterbombFrogOp()),
      ],
    },
    {
      id: 'frog-legs',
      title: '階段 2：四隻蛙腳外展',
      shortTitle: '四隻蛙腳',
      summary: '先將四個前層尖角往上下收齊，再往左右斜外翻展開',
      holdPill: '左右對稱折好，落地時四隻小腳站得最穩',
      steps: [
        sCopy('6 折出四腳', '谷折', '四個角分別往上下尖端折', '只抓最上層左右四個角，各往上方與下方頂點靠齊壓平。', '上下兩對小腳先收齊', '每隻腳邊緣對齊中線', '這四片靈活的小三角就是青蛙有力的兩隻前手和兩隻後腳！', {
          type: 'multi',
          folds: [
            { p1: [0, 0], p2: [-0.25, 0.25], movePt: [-0.4, 0.05], kind: 'valley', layers: { tag: 'top-front' }, assignTag: 'leg-fl' },
            { p1: [0, 0], p2: [0.25, 0.25], movePt: [0.4, 0.05], kind: 'valley', layers: { tag: 'top-front' }, assignTag: 'leg-fr' },
            { p1: [0, 0], p2: [-0.25, -0.25], movePt: [-0.4, -0.05], kind: 'valley', layers: { tag: 'bot-front' }, assignTag: 'leg-bl' },
            { p1: [0, 0], p2: [0.25, -0.25], movePt: [0.4, -0.05], kind: 'valley', layers: { tag: 'bot-front' }, assignTag: 'leg-br' },
          ],
        }),
        sCopy('7 四腳外翻', '谷折', '四隻小腳往左右兩側翻開', '把剛剛收起來的四個尖角再往外斜折，讓腳尖明顯伸出來。', '四隻腳張開更有活力', '左右對稱站得更穩固', '斜斜張開的四肢能讓小青蛙落地時穩穩抓住桌面喔。', {
          type: 'multi',
          folds: [
            { p1: [0, 0], p2: [-0.235, 0.441], movePt: [-0.02, 0.45], kind: 'valley', layers: { tag: 'leg-fl' } },
            { p1: [0, 0], p2: [0.235, 0.441], movePt: [0.02, 0.45], kind: 'valley', layers: { tag: 'leg-fr' } },
            { p1: [0, 0], p2: [-0.215, -0.451], movePt: [-0.02, -0.45], kind: 'valley', layers: { tag: 'leg-bl' } },
            { p1: [0, 0], p2: [0.215, -0.451], movePt: [0.02, -0.45], kind: 'valley', layers: { tag: 'leg-br' } },
          ],
        }),
      ],
    },
    {
      id: 'frog-lock',
      title: '階段 3：收腰鎖扣、翻面與彈簧完成',
      shortTitle: '彈簧完成',
      summary: '在腹側收窄後腰並鎖住尾袋，翻到光滑盾背再摺出 Z 字彈簧',
      holdPill: '尾端 Z 字折越緊實，輕按放開跳得越高',
      steps: [
        sCopy('8 收窄後腰', '谷折', '在腹側把兩側往後腰收窄', '避開四隻小腳，將菱形左右外角從尾尖斜斜往內折，保留寬寬的前額盾背。', '前頭寬厚、後腰收窄', '左右對稱讓後腿更突出', '從尾端收窄兩側，翻到正面就能看到光滑寬潤的青蛙背和四隻伸出的腳！', {
          type: 'multi',
          folds: [
            { p1: [0, -0.5], p2: [-0.2929, 0.2071], movePt: [-0.45, 0], kind: 'valley', layers: { tags: ['diamond-back', 'wb-mid'] } },
            { p1: [0, -0.5], p2: [0.2929, 0.2071], movePt: [0.45, 0], kind: 'valley', layers: { tags: ['diamond-back', 'wb-mid'] } },
          ],
        }),
        sCopy('9 尾袋鎖扣', '谷折', '下方尾尖往上折扣住兩側', '只把底層身體最下方的尾尖往上折起，壓住剛剛收進來的腰邊。', '像小口袋一樣穩穩扣住', '記得避開外展的後腳', '這個經典鎖扣能穩穩固定後腰，讓小青蛙跳躍時結構更扎實。', {
          type: 'fold',
          p1: [-0.4, -0.36],
          p2: [0.4, -0.36],
          movePt: [0, -0.46],
          kind: 'valley',
        }),
        sCopy('10 翻到正面', '翻面', '把小青蛙翻到光滑盾背！', '整隻作品翻過來，正面就會露出寬大光滑的青蛙背與四隻外展小腳。', '光滑寬闊的盾形背登場', '四隻小腳從兩側探出', '先把光滑背部朝上，接下來摺出 Z 字彈簧就能讓青蛙往前跳囉。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('11 段折上摺', '谷折', '下半部往上摺出彈簧底線', '把尾端整片順著水平線往上折起，用力壓實第一道彈簧折痕。', '先折出彈跳第一道摺痕', '層次較厚可多輕壓幾下', '厚實的紙層疊合後就像迷你彈簧板一樣蓄滿彈力。', {
          type: 'fold',
          p1: [-0.6, -0.14],
          p2: [0.6, -0.14],
          movePt: [0, -0.26],
          kind: 'valley',
          assignTag: 'spring',
        }),
        sCopy('12 段折彈簧', '山折', '再往下反折做出 Z 字彈簧', '把剛才往上折的那層往回山折下去，做出立體 Z 字型彈簧。', '側面看起來像個小 Z 字', '輕按這一段就能跳起來', '一上一下的雙重折線正是讓紙青蛙向前躍出的魔法機關！', {
          type: 'fold',
          p1: [-0.6, -0.09],
          p2: [0.6, -0.09],
          movePt: [0, 0.02],
          kind: 'mountain',
          layers: { tag: 'spring' },
        }),
        sCopy('13 立體站姿', '立體折', '微微前傾讓小青蛙站起來', '輕輕調整背部角度並壓實後腳，讓四隻小腳穩穩立在桌面上。', '立體前傾蓄勢待發', '四隻腳對稱貼合桌面', '擺在平坦桌面上輕按尾端彈簧再放開，牠就會開心向前躍起！', {
          type: 'pose3d',
          rotXDeg: -22,
          camera: { yaw: -0.24, pitch: 0.34, zoom: 1.32 },
        }),
        sCopy('14 完成', '完成', '彈跳小青蛙完成囉！呱呱～', '加上兩顆亮晶晶小眼睛，輕輕按壓後腿讓牠快樂向前跳吧！', '手指輕按尾端向前躍起', '青苔綠和紙超有小池塘感', '完成了！你也可以換不同顏色色紙，摺出一整個青蛙小家族。', {
          type: 'pose3d',
          idleMotion: 'hop',
          camera: { yaw: -0.24, pitch: 0.34, zoom: 1.32 },
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.15) return [];
            const k = Math.min(1, e * 1.4);
            const by = bob * 0.03;
            return [
              { kind: 'dot', center: [-0.11, 0.23 + by, 0.14], radius: 0.036 * k, fill: '#3B281E', layer: 12 },
              { kind: 'dot', center: [0.11, 0.23 + by, 0.14], radius: 0.036 * k, fill: '#3B281E', layer: 12 },
            ];
          },
        }),
      ],
    },
  ],
};

// 14. 圓圓小熊貓 (panda, easy, animal, 6 steps)
const pandaDef: ModelDef = {
  id: 'panda',
  name: '圓圓小熊貓',
  shortName: '小熊貓',
  difficulty: 'easy',
  category: 'animal',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '善用雙面色差摺出圓耳朵與可愛黑眼圈臉蛋！',
  coloredUp: false,
  diamond: true,
  thumbHex: '#4A3E38',
  thumbCamera: { yaw: 0, pitch: 0.06, zoom: 1 },
  stages: [
    {
      id: 'panda-main',
      title: '圓圓小熊貓（6 步）',
      shortTitle: '小熊貓',
      summary: '雙面白色面朝上收圓臉頰，翻出對比色熊貓雙耳',
      holdPill: '雙手輕扶白臉中央，左右對稱修圓',
      steps: [
        sCopy('1 十字', '預折', '上下左右對角壓出十字線後打開', '先讓上下尖角與左右尖角輕碰壓平再展開，找到臉中心。', '找到正中央十字參考點', '十字線讓雙耳一樣高', '預折十字中線能幫我們輕鬆對齊熊貓圓滾滾的臉型與五官。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 下巴', '山折', '下尖角往後折平收出圓下巴', '把最下面的尖角往背後輕輕折上去，讓熊貓臉底部平穩圓潤。', '保留奶油白圓臉底色', '後面壓平更穩固好看', '往後山折可以把下巴收在背面，正面維持乾淨柔和的白臉。', {
          type: 'fold',
          p1: [-0.9, -0.58],
          p2: [0.9, -0.58],
          movePt: [0, -0.95],
          kind: 'mountain',
        }),
        sCopy('3 額頭', '山折', '上尖角往後折平做出圓圓頭頂', '把最上面的尖角往背後折下，臉型馬上變得胖乎乎。', '頭頂也收出柔和弧度', '和下巴一樣寬最勻稱', '上下都平平收邊，圓圓小熊貓的可愛頭型就出現雛形囉！', {
          type: 'fold',
          p1: [-0.9, 0.58],
          p2: [0.9, 0.58],
          movePt: [0, 0.95],
          kind: 'mountain',
        }),
        sCopy('4 側臉', '山折', '左右尖角往後收窄變成澎澎圓臉', '把最左與最右兩側尖角往背後輕折進來，收出可愛圓臉頰。', '白白胖胖的臉蛋出現啦', '兩側摺量盡量保持對稱', '八邊形的溫潤輪廓，最能表現小熊貓圓滾滾又療癒的氣質。', {
          type: 'multi',
          folds: [
            { p1: [-0.66, -0.7], p2: [-0.66, 0.7], movePt: [-0.96, 0], kind: 'mountain' },
            { p1: [0.66, -0.7], p2: [0.66, 0.7], movePt: [0.96, 0], kind: 'mountain' },
          ],
        }),
        sCopy('5 雙耳', '谷折', '上方左右角往前小摺翻出雙色耳', '沿著上方左右斜角往前翻折，露出深色雙面紙的圓可愛熊貓耳！', '翻出對比鮮明的雙耳', '不用剪貼就有雙色耳朵', '翻出背面顏色當作深色耳朵，正是雙面色紙最迷人的巧思！', {
          type: 'multi',
          folds: [
            { p1: [-0.66, 0.24], p2: [-0.26, 0.58], movePt: [-0.56, 0.54], kind: 'valley' },
            { p1: [0.26, 0.58], p2: [0.66, 0.24], movePt: [0.56, 0.54], kind: 'valley' },
          ],
        }),
        sCopy('6 完成', '完成', '圓圓小熊貓誕生啦！', '加上招牌黑眼圈、高光眼神、小鼻子與粉嫩腮紅，超級萌！', '暖炭×奶油白對比好討喜', '擺在書桌旁一起陪伴閱讀', '完成了！你也可以換成別的和紙色，摺出獨一無二的小熊貓家族。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.12) return [];
            const k = Math.min(1, e * 1.4);
            const by = bob * 0.035;
            return [
              { kind: 'dot', center: [-0.25, 0.05 + by, 0.06], radius: 0.135 * k, fill: '#4A3E38', layer: 8 },
              { kind: 'dot', center: [0.25, 0.05 + by, 0.06], radius: 0.135 * k, fill: '#4A3E38', layer: 8 },
              { kind: 'dot', center: [-0.23, 0.06 + by, 0.068], radius: 0.052 * k, fill: '#3B281E', layer: 9 },
              { kind: 'dot', center: [0.23, 0.06 + by, 0.068], radius: 0.052 * k, fill: '#3B281E', layer: 9 },
              { kind: 'dot', center: [-0.21, 0.08 + by, 0.075], radius: 0.02 * k, fill: '#FFFDF7', layer: 10 },
              { kind: 'dot', center: [0.25, 0.08 + by, 0.075], radius: 0.02 * k, fill: '#FFFDF7', layer: 10 },
              { kind: 'dot', center: [-0.38, -0.14 + by, 0.06], radius: 0.058 * k, fill: '#EC7FA9', layer: 8 },
              { kind: 'dot', center: [0.38, -0.14 + by, 0.06], radius: 0.058 * k, fill: '#EC7FA9', layer: 8 },
              {
                kind: 'poly',
                verts: [
                  [-0.08 * k, -0.11 + by, 0.07],
                  [0.08 * k, -0.11 + by, 0.07],
                  [0, -0.2 + by, 0.07],
                ],
                fill: '#3B281E',
                layer: 9,
              },
            ];
          },
        }),
      ],
    },
  ],
};

export const ANIMAL_MODEL_DEFS: ModelDef[] = [
  puppyDef,
  kittyDef,
  whaleDef,
  piggyDef,
  koalaDef,
  penguinDef,
  fishDef,
  cicadaDef,
  bunnyDef,
  owlDef,
  swanDef,
  butterflyDef,
  frogDef,
  pandaDef,
];
