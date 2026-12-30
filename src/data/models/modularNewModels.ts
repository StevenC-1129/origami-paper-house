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
  sheetSummary: '8張色紙',
  prepPill: '紙材：8 張正方形色紙（推薦 2～4 色交替）・白色面朝上',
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
  sheetSummary: '4張色紙',
  prepPill: '紙材：4 張正方形色紙（建議 4 種不同顏色）・白色面朝上',
  subtitle: '四片撞色葉片互鎖成會轉動的經典大風車！',
  coloredUp: false,
  diamond: false,
  thumbHex: '#4F759B',
  stages: [
    {
      id: 'pw-unit',
      title: '階段 1：摺出 1 片風車葉片',
      shortTitle: '風車葉片',
      summary: '對折成寬長條再折斜角，做出 4 片同型葉片',
      holdPill: '4 張葉片方向必須折得一模一樣',
      steps: [
        sCopy('1 對摺', '谷折', '上下對摺成長方形', '把底邊往上對齊頂邊壓平，露出明亮彩色紙面。', '先用 1 張示範單片葉片', '準備一樣折法共 4 張喔', '4 種顏色搭配起來轉動時會非常絢麗奪目！', {
          type: 'fold',
          p1: [-1.1, 0],
          p2: [1.1, 0],
          side: 'right',
          kind: 'valley',
        }),
        sCopy('2 中線', '預折', '左右輕碰壓出垂直中線後打開', '把右邊靠齊左邊壓折再打開，找到正中央對稱線。', '左半與右半準備反向斜折', '輕壓展開就有參考線', '中心線幫你精準控制每片風車葉片的角度。', {
          type: 'fold',
          p1: [0, -0.1],
          p2: [0, 1.1],
          side: 'left',
          kind: 'valley',
          unfold: true,
        }),
        sCopy('3 左斜', '谷折', '左下角往斜上方折出葉片卡舌', '把左側往右上 45° 斜折，留出尖尖亮眼的彩色風車羽尖。', '一片斜葉開始有旋轉感囉', '記得 4 張都折同一個方向', '斜角方向相同，等一下互鎖才會漂亮地順時針排成風車！', {
          type: 'fold',
          p1: [-1.0, 0.0],
          p2: [0.0, 1.0],
          side: 'left',
          kind: 'valley',
        }),
        sCopy('4 葉片成', '谷折', '右半邊往左上斜折完成卡槽', '將右側邊緣折成和左邊對稱呼應的斜邊插口，完成 1 片！', '第 1 片風車葉片完成囉', '同樣方式再摺 3 片備用', '這就是經典互鎖風車的 45° 葉片單元，結構超緊實。', {
          type: 'fold',
          p1: [0.0, 0.0],
          p2: [1.0, 1.0],
          side: 'right',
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
        sCopy('5 接 2 片', '立體折', '拿第 2 片轉 90° 扣上第 1 片', '把另一色葉片垂直轉 90° 滑進口袋，中心慢慢浮現正方形。', '紅藍撞色超級清晰', '順時針一格一格插進去', '旋轉 90° 互扣能把四張紙牢牢拉住，揮動都不會散開喔！', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 2, style: 'pinwheel' })),
        sCopy('6 完成', '完成', '四色旋轉大風車迎風轉起來！', '把 4 片全部扣好後壓平中心，呼呼吹口氣欣賞它旋轉吧。', '四種和紙色彩超有活力', '插根吸管或紙棒就能舉著玩', '完成了！你已經掌握了 4 單元旋轉幾何對稱的組裝精髓囉。', makeModularRingAssemblyOp({ unitCount: 4, shownCount: 4, style: 'pinwheel', idleSpin: true })),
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
  sheetSummary: '3張色紙',
  prepPill: '紙材：3 張正方形色紙（建議 3 種對比色）・白色面朝上',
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
        sCopy('7 旋轉', '完成', '三色和紙小陀螺飛快轉動！', '手指捏緊中間把手輕輕一扭，在光滑桌面上比賽誰轉最久吧。', '紅藍黃旋轉起來超夢幻', '經典日本懷舊手作玩具', '太厲害了！這是第 50 件作品里程碑，把你的摺紙小宇宙拍照收藏吧！', makeSpinningTopAssemblyOp({ stage: 'spin' })),
      ],
    },
  ],
};

export const MODULAR_NEW_MODEL_DEFS: ModelDef[] = [
  wreathDef,
  pinwheelModDef,
  spinningTopDef,
];
