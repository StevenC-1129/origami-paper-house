import {
  ModelDef,
  StepCopyDef,
} from '../../engine/origamiFoldEngine';
import {
  makeModularRingAssemblyOp,
  makeSpinningTopAssemblyOp,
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
    gentleRetryHint: '沒關係，慢慢拖動滑桿回到展開位置再試一次！',
    op,
  };
}

// 1. 彩虹和紙花圈 (wreath, modular, 8 sheets, 6 steps)
const wreathDef: ModelDef = {
  id: 'wreath',
  name: '彩虹和紙花圈',
  shortName: '紙花圈',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 8,
  sheetSummary: '8張・7.5×7.5 cm',
  prepPill: '紙材：8 張 7.5×7.5 cm 色紙（2～4 色交替）・白色面朝上',
  subtitle: '簡單小單元套滿 8 張就變身華麗節慶花圈！',
  coloredUp: false,
  diamond: true,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'wr-unit',
      title: '階段 1：摺出 1 個花圈單元',
      shortTitle: '花圈單元',
      summary: '風箏型對折出簡單插槽，同樣摺法準備 8 片',
      holdPill: '8 張紙都摺成一模一樣大小最圓',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '先把左尖角對右尖角壓平打開，畫出中心參考線。', '先用 1 張示範單元摺法', '準備摺出 8 張花圈葉片', '這是最親民的多張組合作品，只要會風箏折就完全難不倒！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 風箏', '谷折', '下面兩邊向中央垂直線靠齊', '將左下邊與右下邊對齊中線壓平，形成漂亮風箏基本型。', '露出尖尖葉片前端', '8 張顏色交替超繽紛', '每一個風箏單元都自帶兩個開口，等一下剛好能相互插扣！', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.431, 0.609], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.431, 0.609], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 上角', '谷折', '上方尖角往下折收形成插袋', '把頂端三角形往下折下來，正好創造出穩固的水平袋口。', '出現可以互扣的小口袋', '折緊壓平插起來不會鬆', '將 8 張紙全部做到這裡，馬上就可以開始好玩組裝啦！', {
          type: 'fold',
          p1: [-0.6, 0.5],
          p2: [0.6, 0.5],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 單元成', '谷折', '單元左右對折做出俐落葉尖', '沿著正中央垂直線將單元對摺，尖尖一端就是插入舌片！', '恭喜完成第 1 個花圈單元', '同樣再摺出 7 個備用喔', '對折後每一片單元都像一隻迷你立體葉子，準備手牽手連成圓。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 0.7],
          side: 'left',
          kind: 'valley',
        }),
      ],
    },
    {
      id: 'wr-join',
      title: '階段 2：8 張串接成彩虹花圈',
      shortTitle: '花圈組裝',
      summary: '兩兩依序插進彼此口袋，頭尾相連圍成圓',
      holdPill: '每插進一片就輕推到底更緊實',
      steps: [
        sCopy('5 接 2 片', '立體折', '拿第 2 片順著角度滑入第 1 片', '把另一種顏色的單元尖端塞進前一片的袋口，自然轉出弧度。', '撞色排列超級亮眼', '一片接著一片往前串連', '固定一樣的插法角度，圈起來後自然就是一圈圓潤漂亮的大花圈！', makeModularRingAssemblyOp({ unitCount: 8, shownCount: 2, style: 'wreath' })),
        sCopy('6 完成', '完成', '8 色彩虹和紙花圈圓滿完成！', '將第 8 片接回第 1 片鎖好，綁上一段棉繩就能掛門飾囉。', '零膠水也能牢牢圈成圓', '換紅綠配就是聖誕花圈', '完成了！你可以跟家人一人折四張一起合力完成這件超美裝飾。', makeModularRingAssemblyOp({ unitCount: 8, shownCount: 8, style: 'wreath', idleSpin: true })),
      ],
    },
  ],
};

// 2. 四色旋轉大風車 (pinwheel_mod, modular, 4 sheets, 6 steps)
const pinwheelModDef: ModelDef = {
  id: 'pinwheel_mod',
  name: '四色旋轉大風車',
  shortName: '四色風車',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 4,
  sheetSummary: '4張・15×15 cm',
  prepPill: '紙材：4 張 15×15 cm 色紙（4 種顏色）・白色面朝上',
  subtitle: '四片撞色葉片互鎖成會轉動的經典大風車！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  thumbCamera: { yaw: 0, pitch: 0.08, zoom: 0.94 },
  stages: [
    {
      id: 'pw-unit',
      title: '階段 1：摺出 1 片風車葉片',
      shortTitle: '風車葉片',
      summary: '兩次對摺成細長條，做出插袋與 45° 羽葉共 4 片',
      holdPill: '4 張葉片方向必須折得一模一樣',
      steps: [
        sCopy('1 對摺', '谷折', '底邊往上對摺成長方形', '把底邊往上對齊頂邊壓平，露出明亮彩色紙面。', '先用 1 張示範單片葉片', '準備一樣折法共 4 張喔', '4 種顏色搭配起來轉動時會非常絢麗奪目！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          movePt: [0, -0.5],
          kind: 'valley',
        }),
        sCopy('2 再對摺', '谷折', '上邊往下再對摺成細長條', '把長方形上邊往下對齊底邊壓實，摺成四層厚實細長條。', '四層厚度讓葉片更挺實', '每條折邊都要對齊壓平', '摺成細長條後，風車轉動起來更有彈性、不易軟垂！', {
          type: 'fold',
          p1: [-1.1, 0.5],
          p2: [1.1, 0.5],
          movePt: [0, 0.9],
          kind: 'valley',
        }),
        sCopy('3 折口袋', '谷折', '右端往左折入形成雙層插袋', '把右側四分之一長條往左折向正中央，做出穩固的套筒口袋。', '右半變成可以互扣的口袋', '壓緊右側折邊更好插合', '這個真實雙層口袋能讓下一片的羽葉穩穩滑進去鎖住喔！', {
          type: 'fold',
          p1: [0.5, -0.1],
          p2: [0.5, 0.6],
          movePt: [0.9, 0.25],
          kind: 'valley',
          assignTag: 'pocket-flap',
        }),
        sCopy('4 風車葉', '谷折', '左上角往下斜折出 45° 羽葉', '把左上角沿 45° 斜線折到底邊，完成單片真實風車單元。', '第 1 片真實風車單元完成！', '同樣方式再摺 3 片備用', '左端是斜斜的羽葉，中段是舌片，右側則是互扣口袋！', {
          type: 'fold',
          p1: [-1.0, 0.0],
          p2: [-0.5, 0.5],
          movePt: [-0.9, 0.4],
          kind: 'valley',
        }),
      ],
    },
    {
      id: 'pw-join',
      title: '階段 2：4 色組裝轉起來',
      shortTitle: '風車組裝',
      summary: '四片葉片旋轉 90° 依序互鎖成會轉的大風車',
      holdPill: '最後一片卡回第一片口袋鎖緊',
      steps: [
        sCopy('5 接 2 片', '立體折', '拿第 2 片轉 90° 扣上第 1 片', '把另一色葉片垂直轉 90° 滑進口袋，中心慢慢浮現正方形。', '紅藍撞色超級清晰', '順時針一格一格插進去', '旋轉 90° 互扣能把四張紙牢牢拉住，揮動都不會散開喔！', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 2, style: 'pinwheel', camera: { yaw: 0, pitch: 0.14, zoom: 0.94 } })),
        sCopy('6 完成', '完成', '四色旋轉大風車迎風轉起來！', '把 4 片全部扣好後壓平中心，呼呼吹口氣欣賞它旋轉吧。', '四種和紙色彩超有活力', '插根吸管或紙棒就能舉著玩', '完成了！你已經掌握了 4 單元旋轉幾何對稱的組裝精髓囉。', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 4, style: 'pinwheel', idleSpin: true, camera: { yaw: 0, pitch: 0.12, zoom: 0.94 } })),
      ],
    },
  ],
};

// 3. 三色和紙小陀螺 (spinning_top, modular, 3 sheets, 7 steps)
const spinningTopDef: ModelDef = {
  id: 'spinning_top',
  name: '三色和紙小陀螺',
  shortName: '小陀螺',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 3,
  sheetSummary: '3張・15×15 cm',
  prepPill: '紙材：3 張 15×15 cm 色紙（3 種對比色）・白色面朝上',
  subtitle: '外盤＋星芒中芯＋旋轉把手的經典三件式小陀螺',
  coloredUp: false,
  diamond: false,
  thumbHex: '#E06D43',
  stages: [
    {
      id: 'top-base',
      title: '階段 1：摺出陀螺外盤',
      shortTitle: '外盤底座',
      summary: '座墊折打好堅固底座，再疊入中芯與轉柄',
      holdPill: '外盤壓得越平陀螺轉越久',
      steps: [
        sCopy('1 十字', '預折', '上下左右各對摺一次後打開', '先壓出十字參考折線再展開，找到正中央中心點。', '陀螺轉得穩靠正中央', '中心越準旋轉越平穩', '三張色紙都從這個十字中心點開始對齊，最後才會平衡不偏！', {
          type: 'sequence',
          first: { type: 'fold', p1: [-1.1, 0], p2: [1.1, 0], side: 'right', kind: 'valley', unfold: true },
          second: { type: 'fold', p1: [0, -1.1], p2: [0, 1.1], side: 'left', kind: 'valley', unfold: true },
        }),
        sCopy('2 座墊一', '谷折', '四個角落全部折向十字中心', '把四個角同時對準中央交會點壓平，折成小正方形。', '第 1 層厚實底座成型', '四邊緊貼不留縫隙', '座墊折能把重量集中在外圍，產生更棒的旋轉慣性喔！', {
          type: 'multi',
          folds: [
            { p1: [-1.0, 0.0], p2: [0.0, 1.0], side: 'left', kind: 'valley' },
            { p1: [0.0, 1.0], p2: [1.0, 0.0], side: 'left', kind: 'valley' },
            { p1: [1.0, 0.0], p2: [0.0, -1.0], side: 'left', kind: 'valley' },
            { p1: [0.0, -1.0], p2: [-1.0, 0.0], side: 'left', kind: 'valley' },
          ],
        }),
        sCopy('3 翻面', '翻面', '把第 1 層底座翻到光滑正面', '輕輕把紙翻過來，準備再摺一次座墊折讓外盤更厚重。', '背面翻上來當外圍底盤', '中心十字依然很清楚', '多疊一層重量，小陀螺就可以在桌上轉好久好久呢。', {
          type: 'flip',
          axis: 'y',
        }),
        sCopy('4 外盤成', '谷折', '四個角再往中心折好壓平外盤', '把四個外角再度收向正中央，完成穩固彩色陀螺外盤！', '外盤底座厚實完成啦', '接著換第 2 色卡進中間', '外盤四邊藏著剛好四個口袋，馬上就能把中芯星芒卡進去！', {
          type: 'multi',
          folds: [
            { p1: [-0.5, -1.0], p2: [-0.5, 1.0], side: 'left', kind: 'valley' },
            { p1: [0.5, 1.0], p2: [0.5, -1.0], side: 'left', kind: 'valley' },
            { p1: [-1.0, 0.5], p2: [1.0, 0.5], side: 'left', kind: 'valley' },
            { p1: [1.0, -0.5], p2: [-1.0, -0.5], side: 'left', kind: 'valley' },
          ],
        }),
      ],
    },
    {
      id: 'top-assemble',
      title: '階段 2：三色合體轉不停',
      shortTitle: '三色合體',
      summary: '嵌入撞色星芒中芯，再插上金字塔轉柄',
      holdPill: '三種對比色轉起來像彩虹漩渦',
      steps: [
        sCopy('5 嵌入芯', '立體折', '把第 2 色星芒中芯嵌入外盤', '將摺好的第 2 張對比色小正方形旋轉 45° 卡進外盤四角口袋！', '雙層八角星花紋出現囉', '記得對準四個口袋邊緣', '兩層交錯 45° 不但像美麗的星星花紋，還大幅加強陀螺硬度。', makeSpinningTopAssemblyOp({ stage: 'core' })),
        sCopy('6 插轉柄', '立體折', '把第 3 色小轉柄插入最中央', '把摺好的立體四角錐小轉柄穩穩卡在中芯中央，雙指就能扭轉！', '終於有好捏的小把手囉', '壓緊中央對準重心點', '尖尖把手非常好抓，小朋友的小手指也能輕鬆轉出飛快旋轉！', makeSpinningTopAssemblyOp({ stage: 'handle' })),
        sCopy('7 旋轉', '完成', '三色和紙小陀螺飛快轉動！', '手指捏緊中間把手輕輕一扭，在光滑桌面上欣賞它悠然旋轉吧。', '紅藍黃旋轉起來超夢幻', '經典日本懷舊手作玩具', '太厲害了！這是第 50 件作品里程碑，把你的摺紙小宇宙拍照收藏吧！', makeSpinningTopAssemblyOp({ stage: 'spin' })),
      ],
    },
  ],
};

// 4. 四葉幸運花環 (clover_ring, modular, 4 sheets, 6 steps)
const cloverRingDef: ModelDef = {
  id: 'clover_ring',
  name: '四葉幸運花環',
  shortName: '幸運花環',
  difficulty: 'modular',
  category: 'modular',
  paperFormat: 'square',
  sheetCount: 4,
  sheetSummary: '4張・15×15 cm',
  prepPill: '紙材：4 張 15×15 cm 色紙（4 種和紙色）・白色面朝上',
  subtitle: '4 片小單元手牽手互扣，摺出帶來好運的四葉花環！',
  coloredUp: false,
  diamond: true,
  thumbHex: '#669472',
  thumbCamera: { yaw: 0, pitch: 0.08, zoom: 1 },
  stages: [
    {
      id: 'cl-unit',
      title: '階段 1：摺出 1 片幸運花瓣',
      shortTitle: '花瓣單元',
      summary: '先用 1 張摺出圓潤花瓣單元，共準備 4 片不同和紙色',
      holdPill: '4 片大小折整齊，花環對稱又飽滿',
      steps: [
        sCopy('1 中線', '預折', '左右對摺壓出垂直中線後打開', '把左尖角對右尖角輕壓打開，記住正中央對稱線。', '先用 1 張示範單元摺法', '準備 4 張不同色和紙', '這條垂直中線能讓等一下兩側葉緣對稱整齊。', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('2 葉身', '谷折', '下面兩邊向中線靠齊折風箏型', '把左下與右下邊緣對齊中央垂直線壓平，露出飽滿彩色葉身。', '做出尖尖漂亮的幸運葉身', '折齊邊角葉形才好看', '風箏基本型自帶對稱斜邊，等一下剛好作為插扣翅膀。', {
          type: 'multi',
          folds: [
            { p1: [0, -1.04], p2: [-0.431, 0.609], side: 'left', kind: 'valley' },
            { p1: [0, -1.04], p2: [0.431, 0.609], side: 'right', kind: 'valley' },
          ],
        }),
        sCopy('3 袋口', '谷折', '上角往下折形成水平插袋', '把上方頂角往下折下來，留下方便互扣的平穩口袋。', '出現好塞的水平小袋口', '輕輕壓實折線更牢靠', '口袋折好後，兩片花瓣就能免膠水穩穩手牽手。', {
          type: 'fold',
          p1: [-0.6, 0.5],
          p2: [0.6, 0.5],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 單元成', '谷折', '沿中線對摺完成第 1 片花瓣', '把單元左右對摺收攏，準備好同樣形狀共 4 片幸運花瓣。', '完成第 1 片花瓣單元', '再摺 3 片不同顏色備用', '四種溫潤和紙色排在一起就像春天裡盛開的小花園！', {
          type: 'fold',
          p1: [0, -1.1],
          p2: [0, 0.7],
          side: 'left',
          kind: 'valley',
        }),
      ],
    },
    {
      id: 'cl-join',
      title: '階段 2：4 片互扣成四葉花環',
      shortTitle: '花環組裝',
      summary: '依序把 4 片花瓣尖端滑入口袋，圍成圓潤幸運環',
      holdPill: '每片輕推到底，中央自然留出小圓孔',
      steps: [
        sCopy('5 接 2 片', '立體折', '把第 2 片輕滑入第 1 片袋口', '拿起另一種顏色的花瓣單元，將尖端順著角度塞進袋口。', '青苔綠搭暖橘超亮眼', '兩片貼合轉出柔和圓弧', '保持相同的旋轉方向依序插入，4 片剛好形成 90° 對稱。', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 2, style: 'clover', camera: { yaw: 0, pitch: 0.08, zoom: 1 } })),
        sCopy('6 完成', '完成', '四葉幸運花環溫柔綻放！', '把第 4 片扣回第 1 片，中央留出可愛圓孔，可以當書桌小飾品喔。', '四色和紙圓瓣溫潤飽滿', '免膠水也能穩穩互扣', '恭喜完成四葉幸運花環！送一片好運氣給喜歡的家人吧。', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 4, style: 'clover', idleSpin: true, camera: { yaw: 0, pitch: 0.08, zoom: 1 } })),
      ],
    },
  ],
};

export const MODULAR_NEW_MODEL_DEFS: ModelDef[] = [
  wreathDef,
  pinwheelModDef,
  spinningTopDef,
  cloverRingDef,
];
