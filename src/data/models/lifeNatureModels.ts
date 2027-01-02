import {
  ModelDef,
  StepCopyDef,
  makeCuteFace,
} from '../../engine/origamiFoldEngine';
import {
  makeFortuneTellerOpenOp,
  makeHouseRoofSquashOp,
  makeMasuBoxAssembleOp,
  makePaperFanOp,
  makePianoStandOp,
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
    gentleRetryHint: '沒關係，拖動滑桿回到展開位置再試一次喔！',
    op,
  };
}

// 1. 春天鬱金香 (tulip, easy, nature, 5 steps)
const tulipDef: ModelDef = {
  id: 'tulip',
  name: '春天鬱金香',
  shortName: '鬱金香',
  difficulty: 'easy',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '簡單五步盛開的三瓣鬱金香花朵',
  coloredUp: false,
  diamond: true,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'tulip-main',
      title: '春天鬱金香（5 步）',
      shortTitle: '鬱金香',
      summary: '往上摺出三片花瓣並把花苞兩角往後修圓',
      holdPill: '雙手輕扶底部中央點',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成大三角形', '把最下面尖角往上對齊頂端尖角，壓平底邊。', '白色收在裡面，花朵變彩色', '大三角形像盛開的基礎', '折起後兩層色紙會讓鬱金香花瓣更挺立飽滿。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '左右對摺壓出垂直中線後打開', '輕輕碰齊左右兩尖角，壓出中間花瓣對稱線再打開。', '這條線幫左右花瓣一樣高', '壓一下再打開就可以', '有了中線，兩片側花瓣展開的張角就會非常優美。', {
          type: 'fold',
          p1: [0, -0.2],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 花瓣', '谷折', '左右兩角斜向上摺出花瓣', '從底邊中央兩旁將左右角往斜上方摺，露出三片尖花瓣。', '左一片、中一片、右一片', '角度斜向外打開像鬱金香', '這個簡單斜折馬上創造出鬱金香經典的三瓣剪影！', {
          type: 'multi',
          folds: [
            { p1: [-0.08, 0], p2: [-0.46, 0.56], side: 'left', kind: 'valley' },
            { p1: [0.08, 0], p2: [0.46, 0.56], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('4 修圓', '山折', '左右最外側角往後折圓', '把花朵左右兩旁尖尖的角往後山折一小塊，變成圓圓花杯。', '花苞兩側圓滾滾真溫柔', '後面折一點就好很穩固', '收起外緣尖角，鬱金香會看起來像含苞待放的可愛杯子。', {
          type: 'multi',
          folds: [
            { p1: [-0.36, 0.0], p2: [-0.36, 0.9], side: 'left', kind: 'mountain' },
            { p1: [0.36, 0.0], p2: [0.36, 0.9], side: 'right', kind: 'mountain' },
          ],
        }),
        sCopy('5 完成', '完成', '春天鬱金香盛開囉！', '用綠紙捲一根小花莖接在下面，就成了一束可愛花朵！', '紅、粉、黃色和紙都超好看', '隨春風輕輕搖曳真療癒', '試著摺三朵不同顏色的鬱金香送給家人當驚喜吧。', {
          type: 'pose3d',
          idleMotion: 'sway',
        }),
      ],
    },
  ],
};

// 2. 冰淇淋甜筒 (icecream, easy, life, 5 steps)
const icecreamDef: ModelDef = {
  id: 'icecream',
  name: '冰淇淋甜筒',
  shortName: '冰淇淋',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝上',
  subtitle: '雙色反轉！彩色冰淇淋球＋奶油脆餅甜筒',
  coloredUp: true,
  diamond: true,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'ice-main',
      title: '冰淇淋甜筒（5 步）',
      shortTitle: '冰淇淋',
      summary: '有色面朝上摺風箏型，自動變成白色脆甜筒',
      holdPill: '這件作品有色面要先朝上喔',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '有色面朝上，把左角對齊右角輕壓展開。', '有色面朝上就會露白甜筒', '中線壓清楚兩邊一樣寬', '和紙雙面配色讓上面是彩色冰淇淋球，下面是奶油脆甜筒！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 甜筒', '谷折', '下面兩邊往中線靠攏摺好', '把左下邊與右下邊往中間對齊壓平，露出雪白甜筒。', '下方變成尖尖酥脆餅乾筒', '上方露出香濃彩色冰球', '兩側向內折起後，白色面剛好覆蓋成美味的冰淇淋甜筒！', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.431, 0.609], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.431, 0.609], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 圓頂', '山折', '上方尖角往後折平變圓球', '把頂端尖尖的角往後山折一小塊，做出冰淇淋球圓頂。', '頭頂圓圓的超想咬一口', '往後折藏在背面很平整', '收起上方尖角後，冰淇淋立刻顯得圓滾滾又飽滿。', {
          type: 'fold',
          p1: [-0.6, 0.62],
          p2: [0.6, 0.62],
          side: 'left',
          kind: 'mountain',
        }),
        sCopy('4 修邊', '山折', '冰淇淋兩側尖角稍微往後折', '將左右兩旁最凸出的角往後折收起來，冰球變超圓。', '把兩邊修圓像剛挖出來的球', '邊邊壓平就不易彈開', '簡單兩道修飾折線，就完成了香甜可口的幾何甜筒！', {
          type: 'multi',
          folds: [
            { p1: [-0.32, 0.0], p2: [-0.32, 0.72], side: 'left', kind: 'mountain' },
            { p1: [0.32, 0.0], p2: [0.32, 0.72], side: 'right', kind: 'mountain' },
          ],
        }),
        sCopy('5 完成', '完成', '冰淇淋甜筒開動囉！', '用粉色做草莓、綠色做抹茶、黃色做芒果口味吧。', '快畫上彩色糖米和網格紋路', '看起來清爽又可口', '你也可以試著疊摺兩球口味，變成雙球特大號甜筒！', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e }): SceneDecoration[] =>
            e > 0.25
              ? [
                  { kind: 'dot', center: [-0.14, 0.44, 0.06], radius: 0.04, fill: '#E8A838', layer: 8 },
                  { kind: 'dot', center: [0.16, 0.36, 0.06], radius: 0.04, fill: '#4F759B', layer: 8 },
                  { kind: 'dot', center: [0.02, 0.52, 0.06], radius: 0.04, fill: '#FFFDF7', layer: 8 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 3. 可愛小香菇 (mushroom, easy, nature, 5 steps)
const mushroomDef: ModelDef = {
  id: 'mushroom',
  name: '可愛小香菇',
  shortName: '小香菇',
  difficulty: 'easy',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '彩色大傘蓋＋雪白圓香菇柄超療癒',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'mush-main',
      title: '可愛小香菇（5 步）',
      shortTitle: '小香菇',
      summary: '摺下彩色大菇傘，把兩側往後折出白白香菇柄',
      holdPill: '中線剛好分成菇傘與菇柄',
      steps: [
        sCopy('1 菇傘', '谷折', '上半部往下對摺露出菇傘', '把最上面橫邊往下拉齊正中央橫線壓平，做出彩色菇傘。', '上半部變成彩色香菇傘', '下面雪白部分當小香菇柄', '只需往內摺到正中間，彩色與白色的雙層比例剛剛好。', {
          type: 'fold',
          p1: [-1.1, 0.5],
          p2: [1.1, 0.5],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('2 修傘', '山折', '上方左右兩角往後折圓', '將彩色菇傘的左上與右上尖角往後折成斜圓角。', '傘頂圓圓超可愛', '左右折一樣多就會對稱', '原本正方形的角收起來之後，立刻出現可愛圓蘑菇頭。', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0.2], p2: [-0.55, 0.55], side: 'left', kind: 'mountain' },
            { p1: [1.0, 0.2], p2: [0.55, 0.55], side: 'right', kind: 'mountain' },
          ],
        }),
        sCopy('3 菇柄', '山折', '下方左右兩側往後斜折收窄', '沿著斜線把下面白色左右邊往後折進去，露出細細香菇柄。', '白色菇柄在傘蓋底下出來囉', '不會越過中間橫線很好折', '傘蓋寬、菇柄窄的對比，正是童話故事小蘑菇的招牌造型。', {
          type: 'multi',
          folds: [
            { p1: [-1.0, -0.02], p2: [-0.36, -1.0], side: 'right', kind: 'mountain' },
            { p1: [1.0, -0.02], p2: [0.36, -1.0], side: 'left', kind: 'mountain' },
          ],
        }),
        sCopy('4 平底', '山折', '把底部左右尖尖稍微往後折平', '將香菇柄最下方輕輕往後折一點點，讓底邊圓穩平貼。', '底邊平整可以站得很穩', '一點點就好不要摺太多', '簡單的收底折痕，讓整朵香菇看起來立體圓潤。', {
          type: 'fold',
          p1: [-0.6, -0.82],
          p2: [0.6, -0.82],
          side: 'right',
          kind: 'mountain',
        }),
        sCopy('5 完成', '完成', '森林可愛小香菇長出來囉！', '加上三顆白點點裝飾傘蓋，是不是像繪本裡的蘑菇？', '紅橘色配白點點超級可愛', '快和青蛙、鬱金香擺在一起', '你也可以幫香菇畫上微笑的小臉蛋喔！', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [
                  { kind: 'dot', center: [-0.32, 0.28 + bob * 0.04, 0.06], radius: 0.09 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                  { kind: 'dot', center: [0.06, 0.34 + bob * 0.04, 0.06], radius: 0.08 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                  { kind: 'dot', center: [0.35, 0.22 + bob * 0.04, 0.06], radius: 0.08 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 4. 三角角書籤 (bookmark, easy, life, 5 steps)
const bookmarkDef: ModelDef = {
  id: 'bookmark',
  name: '三角角書籤',
  shortName: '角書籤',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '套在書頁角落的實用小書籤！',
  coloredUp: false,
  diamond: true,
  thumbHex: '#E8A838',
  stages: [
    {
      id: 'bm-main',
      title: '三角角書籤（5 步）',
      shortTitle: '角書籤',
      summary: '兩側尖角往頂端收折，折成可以夾書頁的小口袋',
      holdPill: '每一條折邊都要壓緊壓平整',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成大三角形', '把最下面尖角往上拉齊頂端尖角，壓平底邊。', '先摺出雙層大三角形', '尖角要好好對齊頂點', '對折後上面的兩片獨立層次，等會會做成夾書頁的小口袋。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 上翻', '谷折', '左右兩角往最上方尖角折上去', '把左邊與右邊尖角同時往上摺，碰齊頂端尖角變成菱形。', '折成端正的小菱形', '左右邊緣緊靠中央不重疊', '先把兩個翅膀折起來預定位置，讓書籤尺寸非常精準。', {
          type: 'multi',
          folds: [
            { p1: [-0.52, 0.52], p2: [0, 0], side: 'right', kind: 'valley' },
            { p1: [0.52, 0.52], p2: [0, 0], side: 'left', kind: 'valley' },
          ],
        }),
        sCopy('3 前袋', '谷折', '把中間最前層頂角往下折到底', '只抓起最前面那一層的頂尖往下拉，對齊底部橫邊中點。', '中間出現可愛白色小口袋', '下面那層維持尖尖的喔', '這塊折下來的三角形正是書本角落滑進去的地方！', {
          type: 'fold',
          p1: [-0.65, 0.52],
          p2: [0.65, 0.52],
          side: 'left',
          kind: 'valley',
          layers: 'bottom',
        }),
        sCopy('4 塞入', '谷折', '壓緊兩側三角口袋固定形狀', '沿著小口袋把左右翼片服貼壓平，變成緊實三角角書籤。', '口袋開口在下面就能套書角', '壓平壓緊書籤更耐用', '做完之後立刻拿一本繪本，把書籤套在書頁右上角試試看！', {
          type: 'fold',
          p1: [-0.55, 0.3],
          p2: [0.55, 0.3],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('5 完成', '完成', '三角角書籤完成啦！', '可以在上面貼一顆小星星貼紙或畫上小眼睛變成怪獸書籤！', '讀到哪一頁都不會忘記', '輕輕夾住書角超級實用', '你可以用各種顏色的和紙多做幾個，送給同學一起閱讀。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [{ kind: 'dot', center: [0, 0.44 + bob * 0.04, 0.07], radius: 0.08 * Math.min(1, e * 1.4), fill: '#FFFDF7', layer: 8 }]
              : [],
        }),
      ],
    },
  ],
};

// 5. 愛心小信封 (envelope, easy, life, 5 steps)
const envelopeDef: ModelDef = {
  id: 'envelope',
  name: '愛心小信封',
  shortName: '小信封',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '寫一句謝謝塞進去，摺成彩色小信封',
  coloredUp: false,
  diamond: true,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'env-main',
      title: '愛心小信封（5 步）',
      shortTitle: '小信封',
      summary: '左右收進再折上信袋，蓋上信封封口蓋完成',
      holdPill: '裡面白色空間可以先寫上祝福',
      steps: [
        sCopy('1 左右', '谷折', '左右兩個尖角往中間摺靠齊', '把左角和右角往中間垂直線靠攏，兩邊稍微交會壓平。', '先做出信封的左右折邊', '白色面記得留給寫字用', '兩側折進來後會把信紙牢牢包在中間不掉出來。', {
          type: 'multi',
          folds: [
            { p1: [-0.46, -0.8], p2: [-0.46, 0.8], side: 'left', kind: 'valley' },
            { p1: [0.46, -0.8], p2: [0.46, 0.8], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('2 信袋', '谷折', '下方大尖角往上折到中心上方', '把底部尖角往上折超過橫向中線，形成穩固的信袋口袋。', '口袋越深卡片越不容易掉', '邊緣左右對稱整齊壓平', '這個步驟決定了小信封的下半袋身深度。', {
          type: 'fold',
          p1: [-0.6, -0.26],
          p2: [0.6, -0.26],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('3 尖塞', '谷折', '下袋露出來的尖頭往下折平', '把剛折上來的最上緣小尖角向下小摺，留出平平信袋口。', '整理出漂亮的信封開口', '小小折一下更精緻', '整理好袋口後，等會信封蓋翻下來就會非常服貼整齊。', {
          type: 'fold',
          p1: [-0.4, 0.2],
          p2: [0.4, 0.2],
          side: 'left',
          kind: 'valley',
          layers: 'top',
        }),
        sCopy('4 封口', '谷折', '最上面大尖角往下蓋上信封', '把頂端三角形信封蓋往下折好壓平，小信封就密封囉！', '三角形蓋子剛好蓋滿口袋', '貼上圓貼紙就是蠟封章', '加上一小顆愛心貼紙，立刻變成手作溫度滿分的小卡片。', {
          type: 'fold',
          p1: [-0.6, 0.36],
          p2: [0.6, 0.36],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('5 完成', '完成', '愛心小信封封口完成！', '送給爸爸媽媽或好朋友，裝進一張甜甜的感謝小紙條吧。', '封口貼上一顆愛心印章', '雙色紙配色超有手作質感', '打開上方蓋子就可以放進摺好的小愛心或祝福紙條喔！', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [{ kind: 'dot', center: [0, -0.14 + bob * 0.04, 0.07], radius: 0.095 * Math.min(1, e * 1.4), fill: '#EC7FA9', layer: 8 }]
              : [],
        }),
      ],
    },
  ],
};

// 6. 小小皇冠 (crown, easy, life, 5 steps)
const crownDef: ModelDef = {
  id: 'crown',
  name: '小小皇冠',
  shortName: '小皇冠',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '三個金色尖角加上對比色頭帶的華麗小皇冠',
  coloredUp: false,
  diamond: true,
  thumbHex: '#E8A838',
  stages: [
    {
      id: 'crown-main',
      title: '小小皇冠（5 步）',
      shortTitle: '小皇冠',
      summary: '往上對折做出三尖角王冠，最後捲起白色頭帶',
      holdPill: '使用黃色或金色色紙超級耀眼',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成大三角形', '把下方尖角往上拉齊頂端尖角，壓平底邊。', '先摺出雙層等腰大三角', '壓得越平尖角越帥氣', '從這個基本三角形就可以變化出皇冠的三座尖尖塔頂喔。', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 上翻', '谷折', '左右兩角往最上方尖角折上去', '把左角和右角沿著斜線往上摺，碰齊頂端尖角。', '出現三個尖角準備打開', '邊緣緊靠中央不歪斜', '等一下將這兩片往外翻開，就會出現超氣派的皇冠側塔！', {
          type: 'multi',
          folds: [
            { p1: [-0.52, 0.52], p2: [0, 0], movePt: [-1.04, 0], kind: 'valley', assignTag: 'crown-l' },
            { p1: [0.52, 0.52], p2: [0, 0], movePt: [1.04, 0], kind: 'valley', assignTag: 'crown-r' },
          ],
        }),
        sCopy('3 雙翼', '谷折', '剛折好的兩翼往外斜翻拉出', '把左右兩片尖角往左右兩側斜斜打開，亮出三座皇冠尖峰。', '左、中、右三個漂亮尖角', '角度對稱王冠更威風', '這招讓中間一尖角搭配左右兩尖角，一秒成為童話國王皇冠！', {
          type: 'multi',
          folds: [
            { p1: [-0.26, 0.78], p2: [0, 0.36], movePt: [0, 1.04], kind: 'valley', layers: { tag: 'crown-l' } },
            { p1: [0.26, 0.78], p2: [0, 0.36], movePt: [0, 1.04], kind: 'valley', layers: { tag: 'crown-r' } },
          ],
        }),
        sCopy('4 頭帶', '谷折', '底邊往上折起做出裝飾邊框', '把下方橫邊向上折一小條邊，形成立體皇冠額帶。', '下方邊框讓皇冠超穩固', '貼上彩色圓貼紙當寶石', '捲起厚邊既像皇冠的金邊滾邊，又能幫紙片穩穩站立桌上。', {
          type: 'fold',
          p1: [-0.8, 0.24],
          p2: [0.8, 0.24],
          movePt: [0, 0],
          kind: 'valley',
        }),
        sCopy('5 完成', '完成', '華麗小小皇冠閃亮登場！', '點綴紅藍綠三顆小寶石，幫你的玩偶戴上當國王吧。', '蜂蜜黃和紙像黃金一樣亮', '擺在書桌當迷你獎盃也很棒', '完成了！你也可以用雙倍大的長條紙做一頂真的能戴的大皇冠。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [
                  { kind: 'dot', center: [-0.28, 0.34 + bob * 0.04, 0.07], radius: 0.055 * Math.min(1, e * 1.4), fill: '#4F759B', layer: 8 },
                  { kind: 'dot', center: [0, 0.34 + bob * 0.04, 0.07], radius: 0.068 * Math.min(1, e * 1.4), fill: '#E06D43', layer: 8 },
                  { kind: 'dot', center: [0.28, 0.34 + bob * 0.04, 0.07], radius: 0.055 * Math.min(1, e * 1.4), fill: '#669472', layer: 8 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 7. 可愛小幽靈 (ghost, easy, life, 6 steps)
const ghostDef: ModelDef = {
  id: 'ghost',
  name: '可愛小幽靈',
  shortName: '小幽靈',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '翻面變白白圓圓、尾巴歪歪的俏皮小幽靈',
  coloredUp: false,
  diamond: true,
  thumbHex: '#8C9BA5',
  stages: [
    {
      id: 'ghost-main',
      title: '可愛小幽靈（6 步）',
      shortTitle: '小幽靈',
      summary: '風箏基本型修圓頭頂，尾巴斜折翻面變白幽靈',
      holdPill: '最後翻面就會變成純白可愛面喔',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線', '把左角對右角輕輕對摺再打開，留出正中間軸線。', '先畫好左右對稱中線', '準備折風箏基本型', '這條中心線能幫小幽靈左右一樣胖嘟嘟的喔。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 風箏', '谷折', '下面兩邊靠向中央垂直線', '把左下邊緣和右下邊緣同時往中間對齊壓平。', '頭寬尾細很像飄浮幽靈', '下方尖角等等變歪尾巴', '風箏基本型是做出飄逸鬼魂尾巴最快速的魔法折法。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.431, 0.609], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.431, 0.609], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 圓頭', '谷折', '頭頂尖角往下折圓', '將最上面白色尖角往下折收一點，讓頭頂變圓滑。', '小幽靈頭頂圓圓超親切', '折平一點不扎人', '收圓頭頂後立刻褪去尖銳感，變得超討喜可愛。', {
          type: 'fold',
          p1: [-0.6, 0.62],
          p2: [0.6, 0.62],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 歪尾', '谷折', '底部細尾巴斜往旁邊翹起來', '把下面尖尖的尾巴往右斜折出去，好像在空中飄動一樣！', '歪歪的小尾巴超級俏皮', '想往左飄也可以反向折', '斜折的小尾巴為靜止色紙帶來滿滿飄浮動感。', {
          type: 'fold',
          p1: [-0.08, -0.58],
          p2: [0.5, -0.34],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('5 翻面', '翻面', '把小幽靈翻到純白光滑面', '雙手拿穩翻過來，哇～出現一隻白白軟軟的小幽靈！', '翻過來藏住彩色背面', '只露出可愛的白肚皮臉蛋', '反轉利用和紙背面白色，就不需要另外買白色色紙囉！', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('6 完成', '完成', '可愛小幽靈嗚～登場囉！', '畫上黑黑圓圓眼和小 O 嘴巴，跟著節奏輕輕飄浮吧。', '完全不可怕反而萌萌的', '萬聖節佈置必摺小可愛', '也可以用不同顏色紙折出一整排害羞小幽靈裝飾牆壁。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: makeCuteFace({ eyeX: 0.16, eyeY: 0.34, eyeR: 0.056, noseY: 0.16, noseSize: 0.055, mouth: 'dot' }),
        }),
      ],
    },
  ],
};

// 8. 雙帆小遊艇 (yacht, easy, vehicle, 5 steps)
const yachtDef: ModelDef = {
  id: 'yacht',
  name: '雙帆小遊艇',
  shortName: '小遊艇',
  difficulty: 'easy',
  category: 'vehicle',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '一高一矮雙風帆加上白色船身！',
  coloredUp: false,
  diamond: true,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'yacht-main',
      title: '雙帆小遊艇（5 步）',
      shortTitle: '小遊艇',
      summary: '摺出雙帆斜角後把底邊折上變成白色船身',
      holdPill: '雙帆高度稍微錯開更好看',
      steps: [
        sCopy('1 對摺', '谷折', '下角往上對摺成大三角形', '把最下面尖角往上拉齊頂端尖角，壓平底邊。', '先摺出雙層大三角形', '尖角齊整船帆最挺拔', '這艘遊艇和帆船一樣好摺，而且兩面風帆非常立體！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '左右輕碰壓出垂直中線打開', '將左尖角對齊右尖角壓出記號後打開平放。', '幫船帆找到站立中心點', '輕輕壓折就可以', '中心折線就是遊艇直挺挺的大桅杆位置喔。', {
          type: 'fold',
          p1: [0, -0.2],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 主帆', '谷折', '右邊大角往左上斜摺出前帆', '把右邊尖角斜向上拉起，摺出高高的三角形前風帆。', '前帆稍微低一點點更帥氣', '壓平壓緊不要滑開', '一高一低錯落的兩片風帆，正是海上迎風前行的雙帆遊艇！', {
          type: 'fold',
          p1: [0.16, 0.0],
          p2: [0.46, 0.62],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('4 船身', '谷折', '下方邊緣整條往上折成船底', '把底邊平行往上摺起一小段，變成堅固平底船身。', '平平的船底乘風破浪', '可以靠著這條邊穩穩站立', '船底的寬折邊讓小遊艇能直接立在藍色桌布上航行喔！', {
          type: 'fold',
          p1: [-1.1, 0.24],
          p2: [1.1, 0.24],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('5 完成', '完成', '雙帆小遊艇啟航囉！', '輕輕搖晃像在海浪上航行一樣，準備環遊世界吧。', '霧藍、陶橘和黃色都很配海', '快跟小金魚、小鯨魚當夥伴', '你可以用一張藍紙當海面，擺出一整隊海上船隊喔！', {
          type: 'pose3d',
          idleMotion: 'sway',
        }),
      ],
    },
  ],
};

// 9. 夏日摺疊紙扇 (fan, easy, life, rect-a4, 6 steps)
const fanDef: ModelDef = {
  id: 'fan',
  name: '夏日摺疊紙扇',
  shortName: '摺疊扇',
  difficulty: 'easy',
  category: 'life',
  paperFormat: 'rect-a4',
  sheetCount: 1,
  sheetSummary: '1張 A4 紙',
  prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
  subtitle: '山谷交替手風琴摺，打開扇出涼涼微風',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E8A838',
  stages: [
    {
      id: 'fan-main',
      title: '夏日摺疊紙扇（6 步）',
      shortTitle: '摺疊扇',
      summary: '一來一回交替摺出手風琴摺痕再扇形張開',
      holdPill: '每條摺痕寬度差不多扇起來最美',
      steps: [
        sCopy('1 谷折', '谷折', '把最下面邊緣往上折一格', '從底邊往上翻起約五分之一高，整齊壓平一條摺線。', '開始第一條手風琴褶皺', '寬度大約兩指寬就剛剛好', '一正一反交替折疊，紙張就會變得充滿彈性又有立體感。', {
          type: 'fold',
          p1: [-0.75, -0.58],
          p2: [0.75, -0.58],
          movePt: [0, -0.96],
          kind: 'valley',
        }),
        sCopy('2 山折', '山折', '再往後翻折同樣寬度一格', '沿著上一層上緣往背面山折回去，形成 zigzag 褶皺。', '前谷後山像樓梯一樣交替', '對齊邊緣壓平整', '反向交替折疊叫做「風琴折」，可以大幅增加紙張的挺度！', {
          type: 'fold',
          p1: [-0.75, -0.20],
          p2: [0.75, -0.20],
          movePt: [0, -0.58],
          kind: 'mountain',
        }),
        sCopy('3 再谷', '谷折', '繼續往前谷折一格上來', '再把上方紙面往前折下去壓齊褶邊，摺層越來越厚。', '厚厚一疊越折越順手', '慢慢壓平保持兩邊一樣高', '每一層越整齊，打開時半圓弧度就越像工藝品！', {
          type: 'fold',
          p1: [-0.75, 0.18],
          p2: [0.75, 0.18],
          movePt: [0, -0.20],
          kind: 'valley',
        }),
        sCopy('4 再山', '山折', '最後往後山折收成整齊紙條', '完成最後一道交替褶皺，變成一條緊實扁平的長條。', '側面看起來像閃電波浪', '全部壓緊準備對半彎起', '整張長方形紙現在都乖乖收進一條充滿折痕的細條裡囉。', {
          type: 'fold',
          p1: [-0.75, 0.56],
          p2: [0.75, 0.56],
          movePt: [0, 0.18],
          kind: 'mountain',
        }),
        sCopy('5 對摺', '谷折', '整條風琴摺左右對摺出握柄', '拿著紙條從正中央往左對折，握住底端折痕處準備展開。', '下方握緊處當成紙扇把手', '可以用小膠帶貼穩握柄', '捏住下方中點把褶皺往左右拉開，馬上變成涼爽紙扇！', {
          type: 'fold',
          p1: [0, 0.4],
          p2: [0, 1.05],
          movePt: [0.5, 0.76],
          kind: 'valley',
        }),
        sCopy('6 展開', '完成', '夏日摺疊紙扇涼快登場！', '左右輕輕張開變成半圓扇面，快幫自己扇扇涼風吧。', '手風琴褶皺超挺超涼快', '雙色交替看起來很有和風感', '你還可以先在白紙上畫好西瓜或煙火，再摺起來展開超驚喜！', makePaperFanOp()),
      ],
    },
  ],
};

// 10. 溫馨小房子 (house, medium, vehicle, 6 steps)
const houseDef: ModelDef = {
  id: 'house',
  name: '溫馨小房子',
  shortName: '小房子',
  difficulty: 'medium',
  category: 'vehicle',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '門扉折＋雙屋頂壓折的可愛三角屋頂房子',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'house-main',
      title: '溫馨小房子（6 步）',
      shortTitle: '小房子',
      summary: '門扉折收進左右牆壁，壓開屋頂變斜屋簷',
      holdPill: '中線參考幫助兩邊大門一樣寬',
      steps: [
        sCopy('1 對摺', '谷折', '頂邊往下對摺成長方形', '把最上面邊緣往下對齊底邊壓平，變成橫長方形。', '白色收進裡面屋頂會上色', '壓齊底邊準備畫中線', '上半面雙層結構等會就能神奇壓開成斜斜大屋頂喔！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '左右對摺壓出垂直中線後打開', '輕輕碰齊左右兩短邊壓出折痕，再打開平放。', '中心線像兩扇門的接縫', '壓好打開準備門扉折', '有了這條中線，兩側對折進來就能剛好碰在一起。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 0.2],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 左牆', '谷折', '左邊往中間垂直線對齊摺入', '將左側邊緣往正中央虛線折好壓平，完成左半邊牆壁。', '像關上左邊木門一樣整齊', '邊緣緊靠中間線不重疊', '這招叫做「門扉折」，是房子、鋼琴、襯衫都愛用的基本功。', {
          type: 'fold',
          p1: [-0.5, -1.1],
          p2: [-0.5, 0.1],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 右牆', '谷折', '右邊也往中間垂直線對齊摺入', '將右側邊緣折向中央碰齊左門，兩邊牆壁對稱又穩固。', '兩扇大門緊緊關上囉', '接下來神奇打開尖屋頂', '左右口袋已經準備好了，手指伸進去壓開就是大斜屋頂！', {
          type: 'fold',
          p1: [0.5, -1.1],
          p2: [0.5, 0.1],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('5 屋頂', '立體折', '把左右口袋往外拉平壓出屋頂', '手指輕輕撐開上面兩個側袋，順著斜線壓平成大三角屋簷。', '一拉一壓變出彩色大屋頂', '兩邊一樣尖就完成囉', '這個經典的壓開折法把窄門扉瞬間展寬成寬闊屋簷！', makeHouseRoofSquashOp({ withDoors: false })),
        sCopy('6 完成', '完成', '溫馨小房子住進幸福啦！', '畫上小木門與藍色窗戶，你專屬的紙上小鎮誕生囉。', '陶橘紅屋頂配暖白牆面最搭', '可以多摺幾間排成小街道', '試著畫上煙囪和小花園，幫這間房子編一個可愛故事吧！', makeHouseRoofSquashOp({ withDoors: true, settled: true })),
      ],
    },
  ],
};

// 11. 迷你立體鋼琴 (piano, medium, life, 7 steps)
const pianoDef: ModelDef = {
  id: 'piano',
  name: '迷你立體鋼琴',
  shortName: '小鋼琴',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '門扉折＋打開黑白琴鍵與立體側腳站立演奏',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'piano-main',
      title: '迷你立體鋼琴（7 步）',
      shortTitle: '小鋼琴',
      summary: '門扉折打好琴身結構，折出立體琴鍵與兩腳',
      holdPill: '兩側琴腳往前轉開 90° 就能站穩',
      steps: [
        sCopy('1 對摺', '谷折', '頂邊往下對摺成長方形', '把上邊緣對齊底邊壓平，變成橫向長方形。', '先把紙摺成厚實雙層', '準備進行門扉折', '和小房子前幾步相同，這套結構超級萬用！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '左右輕對摺壓出垂直中線', '輕輕對折再打開，記住中間那條對稱直線。', '門扉會靠在正中央線旁', '壓清楚方便對齊兩側', '垂直線幫小鋼琴左右琴腳保持一模一樣寬度。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 0.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 門扉', '谷折', '左右兩邊同時折向中間線', '把左邊與右邊都往正中央虛線靠齊壓平。', '左右對稱合起來像琴蓋', '壓平壓緊兩邊邊緣', '兩側摺層稍後往前打開就是站穩桌面的鋼琴兩腳！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.1], p2: [-0.5, 0.1], side: 'left', kind: 'valley' },
            { p1: [0.5, -1.1], p2: [0.5, 0.1], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('4 琴蓋', '立體折', '把上方口袋往兩側拉開壓平', '伸手進去撐開左右口袋，壓平變成穩固的寬琴身面板。', '跟屋頂一樣打開壓平', '上面寬寬的可以放樂譜', '這一步把紙面變成有厚度支撐的立體琴箱結構。', makeHouseRoofSquashOp({ withDoors: false })),
        sCopy('5 鍵盤', '谷折', '預折出白色琴鍵台的位置', '從琴身正面往下輕輕壓好一條水平鍵盤折線。', '留出一截白色長方條當琴鍵', '等一下要往前 90° 展開', '清楚的水平預折線可以讓琴鍵台平整不歪斜。', {
          type: 'fold',
          p1: [-0.55, -0.5],
          p2: [0.55, -0.5],
          movePt: [0, -0.8],
          kind: 'valley',
          unfold: true,
        }),
        sCopy('6 轉開', '立體折', '往前轉開兩側琴腳與琴鍵台', '將左、右兩側往前折 90°，同時把中間白色琴鍵水平拉出。', '哇！真的立體站起來了', '旋轉視角看背後也很挺拔', '雙腳撐地＋垂直琴背＋水平琴鍵台，構成超穩的立體直立琴。', makePianoStandOp()),
        sCopy('7 完成', '完成', '迷你立體鋼琴叮咚登場！', '拖曳 3D 畫面轉轉看黑白琴鍵，一起舉辦桌上音樂會吧。', '黑鍵白鍵排排站超療癒', '用靛藍或深褐和紙超有氣質', '完成了！你還可以搭配小木屋和小紙人演一場演奏會喔。', makePianoStandOp({ settled: true, camera: { yaw: -0.35, pitch: 0.25, zoom: 1.0 } })),
      ],
    },
  ],
};

// 12. 沖天小火箭 (rocket, medium, vehicle, 7 steps)
const rocketDef: ModelDef = {
  id: 'rocket',
  name: '沖天小火箭',
  shortName: '小火箭',
  difficulty: 'medium',
  category: 'vehicle',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '尖錐鼻頭＋修長箭身＋雙側尾翼一起升空',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'rocket-main',
      title: '沖天小火箭（7 步）',
      shortTitle: '小火箭',
      summary: '折尖頂鼻錐、縮窄機身、翻開推進尾翼升空',
      holdPill: '尾翼張開角度對稱就能穩穩站',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '先讓左右兩長邊對齊輕壓，打開留下正中央線。', '箭頭與機身都要對齊中線', '輕壓展開就有參考線', '太空火箭飛得又直又穩的秘訣就是左右完全對稱！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 鼻錐', '谷折', '上方兩角斜向中間線摺好', '把左上角和右上角 45° 往下摺靠齊垂直中線，變成尖尖鼻頭。', '尖錐頭減少空氣阻力', '尖尖處慢慢對齊壓平', '這個火箭頭和紙飛機機頭是同一個超強空氣力學起手式！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0.0], p2: [0.0, 1.0], side: 'left', kind: 'valley' },
            { p1: [1.0, 0.0], p2: [0.0, 1.0], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 箭身', '谷折', '左右長邊再往中間靠攏折窄', '把兩側直邊再折向垂直中線，箭身立刻變得又長又俐落。', '像真正的太空火箭筒一樣瘦長', '記得上下都保持平行直線', '雙層加厚的箭身可以讓小火箭堅固直挺挺不會軟掉。', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.1], p2: [-0.5, 0.6], movePt: [-1.0, -0.5], kind: 'valley', assignTag: 'door-l' },
            { p1: [0.5, -1.1], p2: [0.5, 0.6], movePt: [1.0, -0.5], kind: 'valley', assignTag: 'door-r' },
          ],
        }),
        sCopy('4 尾翼', '谷折', '下半部兩側斜向外折開成尾翼', '把下方左右兩邊往外斜翻拉出，做出威風的火箭穩定翼！', '兩片穩定尾翼張開囉', '角度對稱看起來超帥氣', '尾翼能讓火箭垂直飛向星空時保持筆直不亂轉。', {
          type: 'multi',
          folds: [
            { p1: [0, -0.40], p2: [-0.34, -1.0], movePt: [0, -1.0], kind: 'valley', layers: { tag: 'door-l' } },
            { p1: [0, -0.40], p2: [0.34, -1.0], movePt: [0, -1.0], kind: 'valley', layers: { tag: 'door-r' } },
          ],
        }),
        sCopy('5 翻面', '翻面', '把整架小火箭翻到光滑正面', '輕輕扶住鼻錐和尾翼翻面，看看帥氣光滑的火箭外殼。', '正面光滑漂亮準備貼舷窗', '雙翼左右對齊好好看', '正面隱藏了所有折線接縫，只留下簡潔科幻的太空船外型。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('6 修平', '山折', '底部微微往後折平準備發射', '將火箭最下面邊緣稍微往後山折一小條，站得更穩固。', '發射台準備完畢！', '稍微壓平不晃動', '整齊平底讓火箭可以直立站在書桌上隨時準備啟航。', {
          type: 'fold',
          p1: [-0.8, -0.84],
          p2: [0.8, -0.84],
          movePt: [0, -1.0],
          kind: 'mountain',
        }),
        sCopy('7 升空', '完成', '沖天小火箭轟隆隆升空啦！', '畫上圓圓藍色太空舷窗，跟著想像一起飛向外太空探險吧。', '點上圓形小窗戶超有科技感', '霧藍與陶橘紅都很適合', '你可以用黃紙剪一條火焰貼在下面，看起來就像真的在噴射！', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [
                  { kind: 'dot', center: [0, 0.22 + bob * 0.04, 0.07], radius: 0.14 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                  { kind: 'dot', center: [0, 0.22 + bob * 0.04, 0.075], radius: 0.095 * Math.min(1, e * 1.4), fill: '#4F759B', layer: 9 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 13. 和紙小襯衫 (tshirt, medium, life, square, 7 steps)
const tshirtDef: ModelDef = {
  id: 'tshirt',
  name: '和紙小襯衫',
  shortName: '小襯衫',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '帥氣翻領＋小短袖，可以當父親節卡片！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'shirt-main',
      title: '和紙小襯衫（7 步）',
      shortTitle: '小襯衫',
      summary: '門扉折後斜開短袖，折出帥氣襯衫領口',
      holdPill: '領口折尖角度一樣高最帥氣',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '正方形色紙白色面朝上，把右邊靠齊左邊壓出中線再打開。', '這條線是襯衫鈕扣的中心', '先找好正中對稱線', '所有翻領和短袖都要以這條線對齊，穿起來才體面！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 門扉', '谷折', '左右兩長邊往中間線對齊摺入', '把左右兩側直邊同時折到垂直中線並壓平。', '兩側緊靠像剛燙好的衣服', '邊邊要平直齊整喔', '雙邊收合完成襯衫的平整衣身，接下來折出帥氣短袖！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.0], p2: [-0.5, 1.0], movePt: [-1.0, 0], kind: 'valley', assignTag: 'door-l' },
            { p1: [0.5, -1.0], p2: [0.5, 1.0], movePt: [1.0, 0], kind: 'valley', assignTag: 'door-r' },
          ],
        }),
        sCopy('3 短袖', '谷折', '上方兩角往左右斜翻拉出袖子', '把靠上方內側兩角往左右兩旁斜折出來，伸出兩隻短袖！', '小短袖往兩旁展開囉', '兩隻袖子一樣長最可愛', '這個拉袖子的動作瞬間讓長條紙變成一件衣服的模樣。', {
          type: 'multi',
          folds: [
            { p1: [0, 0.44], p2: [-0.40, 1.0], movePt: [0, 1.0], kind: 'valley', layers: { tag: 'door-l' } },
            { p1: [0, 0.44], p2: [0.40, 1.0], movePt: [0, 1.0], kind: 'valley', layers: { tag: 'door-r' } },
          ],
        }),
        sCopy('4 翻面', '翻面', '整件小襯衫翻到背面', '雙手拿穩兩肩翻過來，準備折一小截後領邊。', '翻到背面準備折領台', '小短袖已張開在兩旁', '把後領小邊折起再翻回正面，才能做出立體翻領喔。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('5 領台', '谷折', '頂端窄邊往下折一小條邊', '將最上面邊緣往下折一小截，形成襯衫後領厚度。', '露出雙色對比領邊超好看', '只要折一點點不用太寬', '厚實的領台是襯衫領口自然挺立的小秘訣。', {
          type: 'fold',
          p1: [-0.95, 0.82],
          p2: [0.95, 0.82],
          movePt: [0, 1.0],
          kind: 'valley',
        }),
        sCopy('6 翻領', '谷折', '翻回正面斜折出 V 字領口', '把上方左右兩角往下斜折到胸前中央碰在一起，變成小翻領。', '帥氣 V 字襯衫領出現啦', '兩個領尖碰在一起最俐落', '可以再用色筆畫上領帶或三顆可愛小鈕扣喔！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, 0.56], p2: [-0.08, 0.82], movePt: [-0.5, 0.82], kind: 'valley' },
            { p1: [0.5, 0.56], p2: [0.08, 0.82], movePt: [0.5, 0.82], kind: 'valley' },
          ],
        }),
        sCopy('7 完成', '完成', '和紙小襯衫整齊摺好囉！', '加上三顆可愛小鈕扣，貼在賀卡上送給最愛的人吧。', '條紋色紙或淺藍超有襯衫感', '也可以在衣服背面寫悄悄話', '完成了！你也可以把袖子稍微折短一點變身夏日小背心。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [
                  { kind: 'dot', center: [0, 0.14 + bob * 0.04, 0.06], radius: 0.036 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                  { kind: 'dot', center: [0, -0.14 + bob * 0.04, 0.06], radius: 0.036 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                  { kind: 'dot', center: [0, -0.42 + bob * 0.04, 0.06], radius: 0.036 * Math.min(1, e * 1.4), fill: '#FFF8EC', layer: 8 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 14. 公主小洋裝 (dress, medium, life, 7 steps)
const dressDef: ModelDef = {
  id: 'dress',
  name: '公主小洋裝',
  shortName: '小洋裝',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '腰線收窄＋傘狀澎裙，超可愛手作小禮服',
  coloredUp: false,
  diamond: false,
  thumbHex: '#EC7FA9',
  stages: [
    {
      id: 'dress-main',
      title: '公主小洋裝（7 步）',
      shortTitle: '小洋裝',
      summary: '門扉折後斜開澎澎裙襬，再收出優雅腰身',
      holdPill: '使用花色或櫻花粉色紙超夢幻',
      steps: [
        sCopy('1 門扉', '谷折', '左右兩邊同時折向正中央', '先找正中間線，把左邊與右邊對稱往內靠齊壓平。', '整理出禮服的中央裙摺', '兩側邊緣整齊貼齊中線', '中間這道直線剛好變成優雅的公主百褶裙縫線。', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.1], p2: [-0.5, 1.1], movePt: [-1.0, 0], kind: 'valley', assignTag: 'door-l' },
            { p1: [0.5, -1.1], p2: [0.5, 1.1], movePt: [1.0, 0], kind: 'valley', assignTag: 'door-r' },
          ],
        }),
        sCopy('2 裙襬', '谷折', '下半部兩側斜向外拉開成澎裙', '把下面兩片對摺線稍微往兩旁斜推拉開，形成 A 字傘裙！', '澎澎的圓裙展開來囉', '兩邊外張一樣寬更優雅', '斜斜展開的裙襬像隨時要旋轉跳舞一樣輕盈。', {
          type: 'multi',
          folds: [
            { p1: [0, -0.05], p2: [-0.38, -1.0], movePt: [0, -1.0], kind: 'valley', layers: { tag: 'door-l' } },
            { p1: [0, -0.05], p2: [0.38, -1.0], movePt: [0, -1.0], kind: 'valley', layers: { tag: 'door-r' } },
          ],
        }),
        sCopy('3 腰線', '山折', '在腰部位置往後折一下收腰', '順著腰身高度輕輕往後摺一小折，區隔出上半身與裙子。', '做出漂亮的上下身比例', '輕輕壓平形成腰帶折線', '有明確腰線後，整件小洋裝立刻像專櫃設計的迷你禮服。', {
          type: 'fold',
          p1: [-0.6, 0.22],
          p2: [0.6, 0.22],
          movePt: [0, 1.0],
          kind: 'mountain',
          unfold: true,
        }),
        sCopy('4 翻面', '翻面', '把小洋裝翻到光滑正面', '小心扶穩裙襬左右翻面，看看光滑的洋裝正面輪廓。', '翻面露出優雅色紙表面', '兩側準備收緊做出上身', '翻面後就能修飾肩帶和領口，讓洋裝細節更細膩。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('5 收腰', '山折', '左右上側腰邊微微往後斜折', '把上半身兩邊往後斜折一點點，讓小蠻腰線條更明顯。', '上窄下寬的經典公主線', '折進去一點點就非常修長', '修身剪裁靠的就是這兩道溫柔的對稱山折線！', {
          type: 'multi',
          folds: [
            { p1: [-0.50, 0.22], p2: [-0.34, 1.0], movePt: [-0.50, 1.0], kind: 'mountain' },
            { p1: [0.50, 0.22], p2: [0.34, 1.0], movePt: [0.50, 1.0], kind: 'mountain' },
          ],
        }),
        sCopy('6 肩角', '山折', '領口左右頂端稍微往後修圓', '把最上面兩邊角輕輕往後折小角，變成柔和圓肩洋裝。', '肩線圓潤好看很多', '完成準備去參加舞會囉', '每個小圓角都讓作品質感大大加分喔！', {
          type: 'multi',
          folds: [
            { p1: [-0.42, 0.78], p2: [-0.16, 1.0], movePt: [-0.34, 1.0], kind: 'mountain' },
            { p1: [0.42, 0.78], p2: [0.16, 1.0], movePt: [0.34, 1.0], kind: 'mountain' },
          ],
        }),
        sCopy('7 完成', '完成', '公主小洋裝轉圈登場啦！', '在腰間貼一顆金黃小蝴蝶結貼紙，輕輕搖擺像在跳舞呢。', '粉紅、霧藍或鵝黃都超夢幻', '可以做成獨一無二的生日卡', '試著跟和紙小襯衫一起貼在相框裡當可愛裝飾吧！', {
          type: 'pose3d',
          idleMotion: 'sway',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [{ kind: 'dot', center: [0, 0.2 + bob * 0.03, 0.07], radius: 0.072 * Math.min(1, e * 1.4), fill: '#E8A838', layer: 8 }]
              : [],
        }),
      ],
    },
  ],
};

// 15. 聖誕小松樹 (christmas_tree, medium, nature, 6 steps)
const christmasTreeDef: ModelDef = {
  id: 'christmas_tree',
  name: '聖誕小松樹',
  shortName: '聖誕樹',
  difficulty: 'medium',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '層層松葉＋頂端金星裝飾的節慶小樹',
  coloredUp: false,
  diamond: true,
  thumbHex: '#669472',
  stages: [
    {
      id: 'tree-main',
      title: '聖誕小松樹（6 步）',
      shortTitle: '聖誕樹',
      summary: '風箏型加兩次水平段折，做出層次松樹枝葉',
      holdPill: '使用綠色和紙最有聖誕節氣氛',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '先把左尖角對右尖角壓折再打開，留出樹幹中心軸。', '聖誕樹需要直挺挺的中軸', '輕壓展開就很好對齊', '有清楚的中心線，三層松樹枝葉才會層層筆直排列。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 風箏', '谷折', '上方兩側向中央垂直線靠攏摺', '把左上邊與右上邊沿著中線斜折壓平，尖端朝上。', '尖尖高高的松樹塔出現啦', '像一把倒過來的小綠傘', '這會形成松樹尖塔形的整體輪廓。', {
          type: 'multi',
          folds: [
            { p1: [0, 1.04], p2: [-0.430, -0.610], movePt: [-1.04, 0], kind: 'valley' },
            { p1: [0, 1.04], p2: [0.430, -0.610], movePt: [1.04, 0], kind: 'valley' },
          ],
        }),
        sCopy('3 收窄', '谷折', '下半部兩旁微微向內斜折', '將下面寬寬的邊緣再稍微往內收平，露出對稱樹身底邊。', '樹底寬寬穩穩很好裝飾', '左右留白一樣多', '等會加上水平段折後，松樹就會一階一階展開超可愛。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.46, 0.0], movePt: [-0.430, -0.610], kind: 'valley' },
            { p1: [0, -1.04], p2: [0.46, 0.0], movePt: [0.430, -0.610], kind: 'valley' },
          ],
        }),
        sCopy('4 上層', '山折', '上半部做一道水平段折分層', '在中上部輕輕往後山折一小層，做出第一道茂密松葉階層。', '樹梢出現第一層立體階梯', '不用折太大，一小層就超美', '水平階梯褶皺會創造像真的針葉樹一樣的層次陰影喔！', {
          type: 'fold',
          p1: [-0.55, 0.22],
          p2: [0.55, 0.22],
          movePt: [0, 1.04],
          kind: 'mountain',
          unfold: true,
        }),
        sCopy('5 樹幹', '谷折', '把最下方尖角往上折成平底', '將底部尖角往上折平留出一截小空間，整棵松樹能穩穩擺好。', '平平底邊不會東倒西歪', '也能貼在卡片封面裝飾', '穩固的底邊讓聖誕樹可以直直站立當桌面節慶擺飾。', {
          type: 'fold',
          p1: [-0.6, -0.62],
          p2: [0.6, -0.62],
          movePt: [0, -1.04],
          kind: 'valley',
        }),
        sCopy('6 完成', '完成', '聖誕小松樹亮晶晶完成囉！', '掛上紅黃藍彩色圓彩球與頂端金星星，聖誕快樂！', '青苔綠配金星貼紙超應景', '可以排成一座迷你冬季森林', '你還可以幫它剪一小塊咖啡色紙當作粗壯小樹幹黏在下面。', {
          type: 'pose3d',
          idleMotion: 'sway',
          decorations: ({ e, bob }): SceneDecoration[] =>
            e > 0.2
              ? [
                  { kind: 'dot', center: [0, 0.88 + bob * 0.03, 0.07], radius: 0.082 * Math.min(1, e * 1.4), fill: '#E8A838', layer: 8 },
                  { kind: 'dot', center: [-0.16, 0.34 + bob * 0.03, 0.07], radius: 0.052 * Math.min(1, e * 1.4), fill: '#E06D43', layer: 8 },
                  { kind: 'dot', center: [0.18, 0.08 + bob * 0.03, 0.07], radius: 0.052 * Math.min(1, e * 1.4), fill: '#EC7FA9', layer: 8 },
                  { kind: 'dot', center: [-0.22, -0.22 + bob * 0.03, 0.07], radius: 0.052 * Math.min(1, e * 1.4), fill: '#4F759B', layer: 8 },
                ]
              : [],
        }),
      ],
    },
  ],
};

// 16. 東西南北占卜盒 (fortune_teller, medium, life, 7 steps)
const fortuneTellerDef: ModelDef = {
  id: 'fortune_teller',
  name: '東西南北占卜盒',
  shortName: '東西南北',
  difficulty: 'medium',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '雙層座墊折！套在手指上開合玩問答遊戲',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E8A838',
  stages: [
    {
      id: 'ft-main',
      title: '東西南北占卜盒（7 步）',
      shortTitle: '東西南北',
      summary: '正反兩次四角折向中心，最後撐開四個手指口袋',
      holdPill: '每一次摺角都要對準十字中心點',
      steps: [
        sCopy('1 十字', '預折', '上下左右對摺壓出十字參考線', '把紙上下對齊壓平打開，再左右對齊壓平打開。', '十字正中央是魔法定位點', '四角待會都要來這裡集合', '精準的中心點可以讓最後四個手指袋張合超級順滑！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 座墊一', '谷折', '四個角落全部折向十字正中央', '把左上、右上、右下、左下四個角都折進中間碰在一起。', '變身整齊彩色小正方形', '這是超經典的「座墊基本型」', '四個角落整齊對齊後，中間接縫越細，成品就越漂亮喔！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0.0], p2: [0.0, 1.0], side: 'left', kind: 'valley' },
            { p1: [0.0, 1.0], p2: [1.0, 0.0], side: 'left', kind: 'valley' },
            { p1: [1.0, 0.0], p2: [0.0, -1.0], side: 'left', kind: 'valley' },
            { p1: [0.0, -1.0], p2: [-1.0, 0.0], side: 'left', kind: 'valley' },
          ],
        }),
        sCopy('3 翻面', '翻面', '小心把整張小正方形翻到背面', '雙手拿穩邊緣翻面，看見光滑空白的背面正方形。', '準備做第二次四角折向中心', '四個摺角平穩壓在底下', '現在要再做一次座墊折，增加手指放進去的四個小口袋！', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('4 座墊二', '谷折', '背面的四個角落再折向中央', '一樣把四個外角都折進中間線交會處，變成更厚實的小方塊。', '四角整齊收成迷你正方形', '壓緊一點點口袋更好撐開', '做完第二次座墊折，背後已經出現四格整齊的小口袋囉。', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.0], p2: [-0.5, 1.0], movePt: [-1.0, 0], kind: 'valley' },
            { p1: [0.5, -1.0], p2: [0.5, 1.0], movePt: [1.0, 0], kind: 'valley' },
            { p1: [-1.0, 0.5], p2: [1.0, 0.5], movePt: [0, 1.0], kind: 'valley' },
            { p1: [-1.0, -0.5], p2: [1.0, -0.5], movePt: [0, -1.0], kind: 'valley' },
          ],
        }),
        sCopy('5 折鬆', '預折', '上下對折壓鬆再打開', '把小正方形對折起來讓紙變軟更好張合，然後輕輕展開。', '讓機關張開關上不卡卡', '先上下壓一下再打開', '這個小動作能軟化紙纖維，套上手指開合就像變魔術一樣順！', {
          type: 'fold',
          p1: [-1.0, 0],
          p2: [1.0, 0],
          side: 'right',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('6 左右鬆', '預折', '左右也對折壓鬆再打開', '這次換左右對折壓平一次再展開，四格口袋全部準備好。', '左右也要活動開來喔', '拇指食指準備伸進去', '兩條方向都壓鬆後，只要輕輕往內推就能立刻立體彈起！', {
          type: 'fold',
          p1: [0, -1.0],
          p2: [0, 1.0],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('7 完成', '完成', '東西南北占卜盒開合完成啦！', '手指伸進四個小口袋裡張合，寫上可愛小幸運任務一起玩吧。', '畫上顏色跟祝福小驚喜', '記得裡面寫鼓勵的好話喔', '完成了！這是下課時間最受小朋友歡迎的經典互動紙玩具。', makeFortuneTellerOpenOp()),
      ],
    },
  ],
};

// 17. 日式和紙收納盒 (masu_box, hard, life, 9 steps)
const masuBoxDef: ModelDef = {
  id: 'masu_box',
  name: '日式和紙收納盒',
  shortName: '收納盒',
  difficulty: 'hard',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '不用膠水！穩固又漂亮的經典枡形和紙盒',
  coloredUp: false,
  diamond: true,
  thumbHex: '#C4532E',
  stages: [
    {
      id: 'masu-fold',
      title: '階段 1：座墊折與井字格',
      shortTitle: '井字格',
      summary: '四角折向中央後壓出上下左右四條牆壁折痕',
      holdPill: '壓得越筆直，盒子邊緣越挺立',
      steps: [
        sCopy('1 十字', '預折', '上下左右各對摺一次後打開', '先壓出十字參考折線再展開，找到正中央。', '十字線是盒底對稱基準', '壓好展開準備座墊折', '先找準中心，盒子四面牆壁才會一模一樣高喔！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 座墊折', '谷折', '四個角落全部折向十字中心', '將四個角同時對準中央交會點壓平，折成小正方形。', '做出經典座墊基本型', '每個尖角緊靠不重疊', '座墊折把紙張加厚，讓盒子裝橡皮擦或貼紙都不軟塌！', {
          type: 'multi',
          folds: [
            { p1: [-0.52, -1.04], p2: [-0.52, 1.04], movePt: [-1.0, 0], kind: 'valley' },
            { p1: [0.52, -1.04], p2: [0.52, 1.04], movePt: [1.0, 0], kind: 'valley' },
            { p1: [-1.04, 0.52], p2: [1.04, 0.52], movePt: [0, 1.0], kind: 'valley', assignTag: 'tb-top' },
            { p1: [-1.04, -0.52], p2: [1.04, -0.52], movePt: [0, -1.0], kind: 'valley', assignTag: 'tb-bot' },
          ],
        }),
        sCopy('3 上下折', '預折', '上下兩條邊折向中間再打開', '把上邊與下邊同時折到中間水平線壓好，等一下留著當牆壁。', '壓出清楚的橫向牆壁線', '壓折完記得先展開平放', '這兩條線會定義收納盒的前面和後面兩面牆壁！', {
          type: 'multi',
          folds: [
            { p1: [-0.6, 0.26], p2: [0.6, 0.26], side: 'left', kind: 'valley', unfold: true },
            { p1: [-0.6, -0.26], p2: [0.6, -0.26], side: 'right', kind: 'valley', unfold: true },
          ],
        }),
        sCopy('4 左右折', '預折', '左右兩條邊折向中間再打開', '把左邊與右邊同時折到垂直中線壓好再展開。', '出現漂亮的九宮格參考線', '中央正方形就是盒子底部', '九宮格完成！待會只要把牆壁立起來再翻入兩片鎖扣即可。', {
          type: 'multi',
          folds: [
            { p1: [-0.26, -0.6], p2: [-0.26, 0.6], side: 'left', kind: 'valley', unfold: true },
            { p1: [0.26, -0.6], p2: [0.26, 0.6], side: 'right', kind: 'valley', unfold: true },
          ],
        }),
        sCopy('5 打開', '谷折', '先掀開前後對角準備立起牆壁', '檢查四周折痕都非常清晰後，將上下兩片角輕輕掀開平放。', '準備把盒身從平面變 3D！', '兩側先留在中間當底邊', '不用急，確認盒底小正方形折線都挺挺的就非常容易立起來。', {
          type: 'multi',
          folds: [
            { p1: [-0.6, 0.52], p2: [0.6, 0.52], movePt: [0, 0.2], kind: 'valley', layers: { tag: 'tb-top' } },
            { p1: [-0.6, -0.52], p2: [0.6, -0.52], movePt: [0, -0.2], kind: 'valley', layers: { tag: 'tb-bot' } },
          ],
        }),
        sCopy('6 立左右', '立體折', '把左牆與右牆垂直立起 90°', '順著剛剛壓好的左右折線，把兩側牆壁挺挺立成直角！', '盒子開始有立體空間囉', '兩面牆壁像小圍牆一樣', '直角立起來後，接著就把前片與後片翻進來包住紙邊。', makeMasuBoxAssembleOp({ phase: 'walls' })),
      ],
    },
    {
      id: 'masu-lock',
      title: '階段 2：免膠水包邊上鎖',
      shortTitle: '包邊鎖',
      summary: '前後盒翼越過盒緣折入盒底，鎖緊不散開',
      holdPill: '壓緊盒底三角形就不怕彈開',
      steps: [
        sCopy('7 扣前邊', '立體折', '把前牆立起並將三角舌片扣入盒底', '前牆立成 90°，把上方大舌片越過頂緣貼到盒底平壓。', '神奇免膠水扣法第一邊', '三角尖尖剛好碰盒中心', '這個包邊結構把接縫完全藏在盒底，超級堅固美觀！', makeMasuBoxAssembleOp({ phase: 'front' })),
        sCopy('8 扣後邊', '立體折', '後牆也同樣立起包進盒底鎖牢', '最後把後方盒牆立起，三角舌片越過頂緣蓋進盒底完成！', '兩片三角形合攏成完整盒底', '四面牆壁方方正正超挺拔', '不用一滴膠水或膠帶，就能做出扎實漂亮的日本傳統枡形盒！', makeMasuBoxAssembleOp({ phase: 'back' })),
        sCopy('9 完成', '完成', '日式和紙收納盒完成啦！', '旋轉 3D 畫面看看厚實盒底與方正盒壁，裝進你的星星貼紙吧！', '再摺一個稍大 3mm 的當盒蓋', '拿來收迴紋針或橡皮擦超棒', '恭喜完成挑戰級代表作！這是每個摺紙迷書桌必備的實用好物。', makeMasuBoxAssembleOp({ phase: 'back', settled: true, camera: { yaw: -0.36, pitch: 0.34, zoom: 1.0 } })),
      ],
    },
  ],
};

// 18. 甜美小草莓 (strawberry, easy, nature, 6 steps)
const strawberryDef: ModelDef = {
  id: 'strawberry',
  name: '甜美小草莓',
  shortName: '小草莓',
  difficulty: 'easy',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝上',
  subtitle: '摺出紅通通尖果身，點綴青苔綠蒂冠與蜂蜜黃籽點！',
  coloredUp: true,
  diamond: true,
  thumbHex: '#C4532E',
  thumbCamera: { yaw: 0, pitch: 0.08, zoom: 1 },
  stages: [
    {
      id: 'straw-main',
      title: '甜美小草莓（6 步）',
      shortTitle: '小草莓',
      summary: '有色面朝上收圓肩膀與果尖，做出飽滿可愛的小草莓',
      holdPill: '雙手輕扶果身兩旁，對稱收邊最可愛',
      steps: [
        sCopy('1 十字', '預折', '上下左右對角壓出十字線後打開', '先讓上下尖角、左右尖角輕碰壓平後打開，找到草莓中心線。', '先壓出十字參考折痕', '展開就能看清中線位置', '垂直中線可以幫兩側肩膀收得一樣圓潤對稱喔！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 尖底', '山折', '下方尖角往後輕收一點點', '把最下面的尖端往背後折進一小段，讓草莓底尖圓潤不刺手。', '保留鮮亮深陶草莓紅', '輕折一點點就很有弧度', '把尖端往背後藏起來，正面果身就會呈現飽滿可愛的圓尖。', {
          type: 'fold',
          p1: [-0.9, -0.78],
          p2: [0.9, -0.78],
          movePt: [0, -0.98],
          kind: 'mountain',
        }),
        sCopy('3 折蒂', '谷折', '上方尖角往下折出小蒂冠基底', '把最上方尖角往下折至高處，留出三角形白底襯出綠蒂冠。', '頂端出現俐落水平帽沿', '不要折太大，果身更飽滿', '待會兒在這道水平上緣點綴三片青苔綠葉，就是栩栩如生的小草莓！', {
          type: 'fold',
          p1: [-0.9, 0.56],
          p2: [0.9, 0.56],
          movePt: [0, 0.95],
          kind: 'valley',
        }),
        sCopy('4 側肩', '山折', '左右兩尖往後收進變身倒三角', '把左右兩側外角往背後山折進來，收出草莓豐盈的兩側曲線。', '果身越來越像小草莓啦', '左右兩邊折量保持一致', '收進兩側寬度後，草莓上寬下尖的甜美比例立刻呈現！', {
          type: 'multi',
          folds: [
            { p1: [-0.56, -0.8], p2: [-0.56, 0.8], movePt: [-0.95, 0], kind: 'mountain' },
            { p1: [0.56, -0.8], p2: [0.56, 0.8], movePt: [0.95, 0], kind: 'mountain' },
          ],
        }),
        sCopy('5 圓肩', '山折', '左上與右上肩膀再往後修圓', '把上方左右兩角輕輕往背後折小角，草莓肩膀變得澎澎圓滾滾。', '兩側肩線柔和又甜美', '最後一步馬上加上綠蒂', '柔和的圓肩讓草莓更有手作溫度與立體圓潤感！', {
          type: 'multi',
          folds: [
            { p1: [-0.56, 0.34], p2: [-0.24, 0.56], movePt: [-0.52, 0.52], kind: 'mountain' },
            { p1: [0.24, 0.56], p2: [0.56, 0.34], movePt: [0.52, 0.52], kind: 'mountain' },
          ],
        }),
        sCopy('6 完成', '完成', '甜美小草莓完成囉！', '戴上三片青苔綠葉冠與蜂蜜黃小籽點，看起來香甜可口！', '深陶紅配青苔綠好亮眼', '可以當可愛水果書籤裝飾', '恭喜完成甜美小草莓！多摺幾顆排在一起就像滿滿一籃水果派對。', {
          type: 'pose3d',
          idleMotion: 'sway',
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.12) return [];
            const k = Math.min(1, e * 1.4);
            const by = bob * 0.035;
            return [
              // 3 moss-green calyx leaf polygons (#669472) crowning the top edge
              {
                kind: 'poly',
                verts: [
                  [0, 0.58 + by, 0.068],
                  [-0.44 * k, 0.62 + by, 0.068],
                  [-0.14 * k, 0.38 + by, 0.068],
                ],
                fill: '#669472',
                layer: 8,
              },
              {
                kind: 'poly',
                verts: [
                  [0, 0.64 + by, 0.072],
                  [-0.18 * k, 0.38 + by, 0.072],
                  [0.18 * k, 0.38 + by, 0.072],
                ],
                fill: '#669472',
                layer: 9,
              },
              {
                kind: 'poly',
                verts: [
                  [0, 0.58 + by, 0.068],
                  [0.14 * k, 0.38 + by, 0.068],
                  [0.44 * k, 0.62 + by, 0.068],
                ],
                fill: '#669472',
                layer: 8,
              },
              // 7 honey-gold strawberry seed dots (#F2B84B), kept clear of the top white V-notch
              { kind: 'dot', center: [-0.30, 0.14 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [0.30, 0.14 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [-0.24, -0.14 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [0, -0.12 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [0.24, -0.14 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [0, -0.38 + by, 0.068], radius: 0.036 * k, fill: '#F2B84B', layer: 8 },
              { kind: 'dot', center: [0, -0.60 + by, 0.068], radius: 0.032 * k, fill: '#F2B84B', layer: 8 },
            ];
          },
        }),
      ],
    },
  ],
};

// 19. 嘟嘟小汽車 (car, easy, vehicle, 6 steps)
const carDef: ModelDef = {
  id: 'car',
  name: '嘟嘟小汽車',
  shortName: '小汽車',
  difficulty: 'easy',
  category: 'vehicle',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '首款陸上交通工具！摺出車頂、車頭與圓滾滾車輪',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E8A838',
  thumbCamera: { yaw: 0, pitch: 0.05, zoom: 1 },
  stages: [
    {
      id: 'car-main',
      title: '嘟嘟小汽車（6 步）',
      shortTitle: '小汽車',
      summary: '對摺車身、留出奶油白底邊並折出擋風玻璃斜線',
      holdPill: '雙手輕壓車頂，車輪穩穩向前出發',
      steps: [
        sCopy('1 對摺', '谷折', '底邊往上對摺成長方形車身', '把下面那一邊往上對齊最上緣壓平，露出亮眼的車身顏色。', '彩色面翻上來當車身', '邊緣對齊車身才平直', '雙層對摺後的紙身更加厚實，小汽車擺起來更挺拔！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          movePt: [0, -0.5],
          kind: 'valley',
        }),
        sCopy('2 車底', '谷折', '底邊往上小摺一條奶油白邊', '沿著下方長邊往上輕折一小條，形成可愛的雙色保險桿底邊。', '露出一條奶油白車底飾條', '折窄窄一條比例剛剛好', '雙面色紙的自然翻色，讓小汽車免畫線就帶有經典底飾條。', {
          type: 'fold',
          p1: [-1.1, 0.14],
          p2: [1.1, 0.14],
          movePt: [0, 0.05],
          kind: 'valley',
        }),
        sCopy('3 中線', '預折', '左右輕對摺壓出垂直參考線', '將左右邊輕碰一下再打開，記住車身正中央位置方便抓比例。', '標出前後車窗對稱線', '壓出淡淡摺痕就可以', '有這條參考線，等一下斜折擋風玻璃時就更容易抓角度囉。', {
          type: 'fold',
          p1: [0, -0.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('4 車頭', '山折', '左上斜折車頭、右上微折車尾', '左上角往背後斜折出擋風玻璃，右上角也往後小折收出車尾弧線。', '嘟嘟車頂與車頭出現囉', '前面斜一點、後面短一點', '一長一短兩道斜折，立刻讓長方形變身充滿朝氣的可愛轎車。', {
          type: 'multi',
          folds: [
            { p1: [-0.96, 0.48], p2: [-0.36, 0.96], movePt: [-0.9, 0.9], kind: 'mountain' },
            { p1: [0.54, 0.96], p2: [0.96, 0.62], movePt: [0.9, 0.9], kind: 'mountain' },
          ],
        }),
        sCopy('5 車輪', '山折', '左右下角往後微折出圓潤輪拱', '把車頭與車尾最下面兩個小尖角往背後折收，輪廓圓滾滾的。', '保險桿圓潤不刮手', '下一步裝上霧藍車窗雙輪', '收起下方尖角讓整體造型更俐落，宛如繪本裡的小黃計程車！', {
          type: 'multi',
          folds: [
            { p1: [-0.96, 0.3], p2: [-0.78, 0.14], movePt: [-0.92, 0.18], kind: 'mountain' },
            { p1: [0.78, 0.14], p2: [0.96, 0.3], movePt: [0.92, 0.18], kind: 'mountain' },
          ],
        }),
        sCopy('6 完成', '完成', '嘟嘟小汽車準備出發囉！', '裝上兩扇霧藍車窗與深胡桃圓滾車輪，陪你展開想像小旅行！', '蜂蜜黃配霧藍車窗超經典', '首款陸上交通工具完成', '太棒了！再摺一排不同顏色的汽車，就能在書桌上排成可愛車隊。', {
          type: 'pose3d',
          idleMotion: 'bob',
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.12) return [];
            const k = Math.min(1, e * 1.4);
            const by = bob * 0.03;
            return [
              // Front sloped slate-blue window (#4F759B)
              {
                kind: 'poly',
                verts: [
                  [-0.64 * k, 0.56 + by, 0.068],
                  [-0.08 * k, 0.56 + by, 0.068],
                  [-0.08 * k, 0.84 + by, 0.068],
                  [-0.36 * k, 0.84 + by, 0.068],
                ],
                fill: '#4F759B',
                layer: 8,
              },
              // Rear slate-blue window (#4F759B)
              {
                kind: 'poly',
                verts: [
                  [0.06 * k, 0.56 + by, 0.068],
                  [0.64 * k, 0.56 + by, 0.068],
                  [0.5 * k, 0.84 + by, 0.068],
                  [0.06 * k, 0.84 + by, 0.068],
                ],
                fill: '#4F759B',
                layer: 8,
              },
              // Tires (#3B281E) with cream hubcaps (#FBF0DD)
              { kind: 'dot', center: [-0.52, 0.16 + by, 0.072], radius: 0.15 * k, fill: '#3B281E', layer: 9 },
              { kind: 'dot', center: [0.52, 0.16 + by, 0.072], radius: 0.15 * k, fill: '#3B281E', layer: 9 },
              { kind: 'dot', center: [-0.52, 0.16 + by, 0.08], radius: 0.068 * k, fill: '#FBF0DD', layer: 10 },
              { kind: 'dot', center: [0.52, 0.16 + by, 0.08], radius: 0.068 * k, fill: '#FBF0DD', layer: 10 },
            ];
          },
        }),
      ],
    },
  ],
};

// 20. 靜謐小蓮花 (lotus, medium, nature, 7 steps)
const lotusDef: ModelDef = {
  id: 'lotus',
  name: '靜謐小蓮花',
  shortName: '小蓮花',
  difficulty: 'medium',
  category: 'nature',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
  subtitle: '經典座布團基本型變化，層層外翻綻放立體蓮花瓣！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#EC7FA9',
  thumbCamera: { yaw: 0.28, pitch: 0.62, zoom: 1 },
  stages: [
    {
      id: 'lotus-main',
      title: '靜謐小蓮花（7 步）',
      shortTitle: '小蓮花',
      summary: '兩層座墊折打底，翻轉花瓣露出柔和粉白層次與金黃花心',
      holdPill: '四角依序往正中央輕壓，花瓣才會整齊綻放',
      steps: [
        sCopy('1 十字', '預折', '上下左右各對摺一次後打開', '先壓出水平與垂直十字參考線再展開，找到正中央花心點。', '找到正中央花心交點', '十字壓得清楚四角好對齊', '座布團基本型的關鍵就是四個角落都精準碰在同一點！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 座墊一', '谷折', '四個角落全部折向十字中心', '把四個角同時對準中央交會點壓平，形成彩色菱形小座墊。', '第 1 層粉色花瓣收好', '四邊緊密靠近不重疊', '四個角都折進來後，就能看到整齊對稱的櫻花粉外瓣面！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0.0], p2: [0.0, 1.0], movePt: [-0.9, 0.9], kind: 'valley' },
            { p1: [0.0, 1.0], p2: [1.0, 0.0], movePt: [0.9, 0.9], kind: 'valley' },
            { p1: [1.0, 0.0], p2: [0.0, -1.0], movePt: [0.9, -0.9], kind: 'valley' },
            { p1: [0.0, -1.0], p2: [-1.0, 0.0], movePt: [-0.9, -0.9], kind: 'valley' },
          ],
        }),
        sCopy('3 翻面', '翻面', '翻到平整的背面準備再折一層', '像翻書一樣把小座墊翻過來，露出乾淨的奶油白底面。', '背面平平的方便繼續摺', '待會兒折出更細緻的內瓣', '翻面再做一次座墊折，會讓花朵擁有兩層厚實的立體層次。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('4 座墊二', '谷折', '再將四個新角落折回中心點', '把現在左右上下四個角再次對準中央點折齊，變成小巧正方形。', '出現雙層粉白花托結構', '壓實折線等一下更好綻放', '雙層座布團讓蓮花能穩穩坐在桌面上，花瓣不易攤塌！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.0], p2: [-0.5, 1.0], movePt: [-0.85, 0], kind: 'valley' },
            { p1: [0.5, -1.0], p2: [0.5, 1.0], movePt: [0.85, 0], kind: 'valley' },
            { p1: [-1.0, 0.5], p2: [1.0, 0.5], movePt: [0, 0.85], kind: 'valley' },
            { p1: [-1.0, -0.5], p2: [1.0, -0.5], movePt: [0, -0.85], kind: 'valley' },
          ],
        }),
        sCopy('5 內瓣', '立體折', '四個小角輕輕往內微折立起內瓣', '將四周四個尖角順著中線斜折微翹起，做出層層疊疊的花瓣弧度。', '花苞輪廓層次越來越美', '輕柔上翹保留蓬鬆立體感', '微微上翹的立體摺痕，讓蓮花從平面自然過渡成優雅綻放花杯。', {
          type: 'multi',
          folds: [
            { p1: [-0.5, 0.2], p2: [-0.2, 0.5], movePt: [-0.42, 0.42], kind: 'valley', angleDeg: 145 },
            { p1: [0.2, 0.5], p2: [0.5, 0.2], movePt: [0.42, 0.42], kind: 'valley', angleDeg: 145 },
            { p1: [0.5, -0.2], p2: [0.2, -0.5], movePt: [0.42, -0.42], kind: 'valley', angleDeg: 145 },
            { p1: [-0.2, -0.5], p2: [-0.5, -0.2], movePt: [-0.42, -0.42], kind: 'valley', angleDeg: 145 },
          ],
        }),
        sCopy('6 外瓣', '立體折', '微微轉動角度撐起立體花瓣', '輕輕把四周花瓣邊緣往上捧起，從斜上方欣賞盛開的立體蓮花！', '粉嫩花瓣一層層立起來', '動作溫柔保持圓弧美感', '旋轉 3D 舞台看看立體角度，每一片花瓣都像在微風中綻放。', {
          type: 'pose3d',
          idleMotion: 'sway',
          camera: { yaw: 0.28, pitch: 0.62, zoom: 1.35 },
        }),
        sCopy('7 完成', '完成', '靜謐小蓮花盛開啦！', '中央點綴溫暖蜂蜜黃花芯，擺在窗台或書桌角落好療癒。', '粉白花瓣襯出金黃花芯', '送一朵寧靜好心情給家人', '恭喜完成經典座布團變化作品！不同和紙色彩都能摺出優雅韻味。', {
          type: 'pose3d',
          idleMotion: 'sway',
          camera: { yaw: 0.28, pitch: 0.62, zoom: 1.35 },
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.12) return [];
            const k = Math.min(1, e * 1.4);
            const r = 0.105 * k;
            const by = bob * 0.02;
            return [
              // Layered honey-gold lotus stamen poly + surrounding dot petals (#F2B84B)
              {
                kind: 'poly',
                verts: [
                  [0, r + by, 0.06],
                  [-r * 0.72, r * 0.72 + by, 0.06],
                  [-r, by, 0.06],
                  [-r * 0.72, -r * 0.72 + by, 0.06],
                  [0, -r + by, 0.06],
                  [r * 0.72, -r * 0.72 + by, 0.06],
                  [r, by, 0.06],
                  [r * 0.72, r * 0.72 + by, 0.06],
                ],
                fill: '#F2B84B',
                layer: 8,
              },
              { kind: 'dot', center: [0, by, 0.07], radius: 0.05 * k, fill: '#FFF8EC', layer: 9 },
              { kind: 'dot', center: [0, by, 0.075], radius: 0.028 * k, fill: '#E8A838', layer: 10 },
            ];
          },
        }),
      ],
    },
  ],
};

// 21. 和紙小提燈 (lantern, hard, life, 8 steps)
const lanternDef: ModelDef = {
  id: 'lantern',
  name: '和紙小提燈',
  shortName: '小提燈',
  difficulty: 'hard',
  category: 'life',
  paperFormat: 'square',
  sheetCount: 1,
  sheetSummary: '1張 15×15 cm',
  prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝上',
  subtitle: '經典多層座墊折搭配立體燈身與流蘇提把，暖融融超應景！',
  coloredUp: true,
  diamond: false,
  thumbHex: '#E06D43',
  thumbCamera: { yaw: 0.34, pitch: 0.18, zoom: 1.12 },
  stages: [
    {
      id: 'lantern-main',
      title: '和紙小提燈（8 步）',
      shortTitle: '小提燈',
      summary: '壓出米字摺痕收攏成暖橘燈身，加上墨褐燈框與暖黃光帶',
      holdPill: '米字折線壓清楚，每一步折起來更俐落',
      steps: [
        sCopy('1 對角', '預折', '兩條對角線各對摺一次後打開', '把對面角落分別輕碰壓平後打開，紙上出現清楚大 X 線。', '先壓出兩條對角基準線', '角落對齊折痕更筆直', '對角線能幫你定位正中央，讓整盞小提燈端正漂亮！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, -1.1], p2: [1.1, 1.1], side: 'left', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [-1.1, 1.1], p2: [1.1, -1.1], side: 'right', kind: 'valley', unfold: true },
        }),
        sCopy('2 十字', '預折', '上下左右對摺壓出十字線後打開', '將上下邊與左右邊各自對齊壓折再展開，完成漂亮米字格。', '紙面出現對稱米字摺痕', '中心點八線交會好整齊', '米字折痕是很多立體和紙燈籠與傳統小物的萬用起手式。', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('3 翻面', '翻面', '翻到白色那一面準備收邊', '把色紙翻過來讓白色朝上，等一下把左右往內折就能露出暖橘燈身！', '白面朝上準備翻出彩色面', '米字參考線依然很清晰', '左右往中央對折後，背面的陶橘色就會漂亮翻到最前面。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('4 燈肚', '谷折', '左右兩側往中央線對稱折進', '把左右兩條外邊對齊中央垂直線折合，翻出暖融融的陶橘色燈身！', '出現溫暖橘色燈籠直筒', '左右兩邊貼齊不留縫隙', '雙層側邊讓和紙小提燈立起來後擁有立體挺拔的肋骨線條。', {
          type: 'multi',
          folds: [
            { p1: [-0.48, -1.1], p2: [-0.48, 1.1], movePt: [-0.8, 0], kind: 'valley' },
            { p1: [0.48, -1.1], p2: [0.48, 1.1], movePt: [0.8, 0], kind: 'valley' },
          ],
        }),
        sCopy('5 燈框', '山折', '上下兩緣往背後折出燈框厚度', '把頂邊與底邊各自往背後輕折一小條，正面維持完整暖橘色燈身。', '上下緣雙層加厚更穩固', '保留完整暖橘色燈腹', '往背後山折加厚上下邊緣，就像傳統竹編和紙提燈一樣雅致！', {
          type: 'multi',
          folds: [
            { p1: [-0.6, 0.72], p2: [0.6, 0.72], movePt: [0, 0.9], kind: 'mountain' },
            { p1: [-0.6, -0.72], p2: [0.6, -0.72], movePt: [0, -0.9], kind: 'mountain' },
          ],
        }),
        sCopy('6 收角', '山折', '四個外角落往背後折收變圓鼓', '將上下左右四個角落分別往背後輕折進來，燈籠變得圓滾滾！', '四角柔和像暖暖小燈籠', '每角折一點點就好飽滿', '微小的圓角收邊，馬上將方正長條轉化成溫潤圓弧燈籠剪影。', {
          type: 'multi',
          folds: [
            { p1: [-0.48, 0.5], p2: [-0.26, 0.72], movePt: [-0.44, 0.68], kind: 'mountain' },
            { p1: [0.26, 0.72], p2: [0.48, 0.5], movePt: [0.44, 0.68], kind: 'mountain' },
            { p1: [0.48, -0.5], p2: [0.26, -0.72], movePt: [0.44, -0.68], kind: 'mountain' },
            { p1: [-0.26, -0.72], p2: [-0.48, -0.5], movePt: [-0.44, -0.68], kind: 'mountain' },
          ],
        }),
        sCopy('7 撐開', '立體折', '微微旋轉撐起立體和紙燈身', '輕輕把左右紙緣拉松撐出厚度，轉到斜前方欣賞溫暖燈籠體積！', '燈身飽滿立體超有質感', '轉動 3D 畫面看側邊折層', '最後一步就要裝上墨褐燈框、暖黃光帶與可愛小流蘇囉。', {
          type: 'pose3d',
          idleMotion: 'sway',
          camera: { yaw: 0.34, pitch: 0.18, zoom: 1.12 },
        }),
        sCopy('8 完成', '完成', '和紙小提燈暖洋洋亮起來！', '點綴蜂蜜黃透光燈腹、深胡桃燈框、提把與底端流蘇，完成挑戰級作品！', '暖黃光帶在燈腹溫柔發亮', '綁條細棉線就能掛作擺飾', '恭喜完成和紙小提燈！在書房掛上幾盞，馬上充滿手作祭典氣息。', {
          type: 'pose3d',
          idleMotion: 'sway',
          camera: { yaw: 0.34, pitch: 0.18, zoom: 1.12 },
          decorations: ({ e, bob }): SceneDecoration[] => {
            if (e <= 0.12) return [];
            const k = Math.min(1, e * 1.4);
            const by = bob * 0.025;
            return [
              // Top wooden cap (#3B281E) flush to [-0.26, 0.26] at y=0.72
              {
                kind: 'poly',
                verts: [
                  [-0.264 * k, 0.724 + by, 0.12],
                  [0.264 * k, 0.724 + by, 0.12],
                  [0.264 * k, 0.618 + by, 0.12],
                  [-0.264 * k, 0.618 + by, 0.12],
                ],
                fill: '#3B281E',
                layer: 8,
              },
              // Bottom wooden cap (#3B281E) flush to [-0.26, 0.26] at y=-0.72
              {
                kind: 'poly',
                verts: [
                  [-0.264 * k, -0.618 + by, 0.12],
                  [0.264 * k, -0.618 + by, 0.12],
                  [0.264 * k, -0.724 + by, 0.12],
                  [-0.264 * k, -0.724 + by, 0.12],
                ],
                fill: '#3B281E',
                layer: 8,
              },
              // Top thin handle loop (#3B281E)
              {
                kind: 'poly',
                verts: [
                  [-0.151 * k, 0.716 + by, 0.12],
                  [-0.076 * k, 0.908 + by, 0.12],
                  [0.076 * k, 0.908 + by, 0.12],
                  [0.151 * k, 0.716 + by, 0.12],
                  [0.102 * k, 0.716 + by, 0.12],
                  [0.049 * k, 0.854 + by, 0.12],
                  [-0.049 * k, 0.854 + by, 0.12],
                  [-0.102 * k, 0.716 + by, 0.12],
                ],
                fill: '#3B281E',
                layer: 8,
              },
              // Warm honey-yellow glowing mid-band (#F2B84B) flush to lantern body width [-0.48, 0.48]
              {
                kind: 'poly',
                verts: [
                  [-0.478 * k, 0.156 + by, 0.12],
                  [0.478 * k, 0.156 + by, 0.12],
                  [0.478 * k, -0.156 + by, 0.12],
                  [-0.478 * k, -0.156 + by, 0.12],
                ],
                fill: '#F2B84B',
                layer: 8,
              },
              // Glowing center core (#FFF8EC)
              {
                kind: 'dot',
                center: [0, by, 0.126],
                radius: 0.08 * k,
                fill: '#FFF8EC',
                layer: 9,
              },
              // Bottom golden tassel (#E8A838)
              {
                kind: 'poly',
                verts: [
                  [-0.043 * k, -0.716 + by, 0.12],
                  [0.043 * k, -0.716 + by, 0.12],
                  [0.087 * k, -0.916 + by, 0.12],
                  [-0.087 * k, -0.916 + by, 0.12],
                ],
                fill: '#E8A838',
                layer: 8,
              },
            ];
          },
        }),
      ],
    },
  ],
};

export const LIFE_NATURE_MODEL_DEFS: ModelDef[] = [
  tulipDef,
  icecreamDef,
  mushroomDef,
  bookmarkDef,
  envelopeDef,
  crownDef,
  ghostDef,
  yachtDef,
  fanDef,
  houseDef,
  pianoDef,
  rocketDef,
  tshirtDef,
  dressDef,
  christmasTreeDef,
  fortuneTellerDef,
  masuBoxDef,
  strawberryDef,
  carDef,
  lotusDef,
  lanternDef,
];
