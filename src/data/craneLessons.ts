export interface WashiColorPreset {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
  desc: string;
}

export interface CraneStep {
  globalIndex: number;
  stageIndex: number;
  localIndex: number;
  chipLabel: string;
  badge: string;
  actionTitle: string;
  actionSubtitle: string;
  introPill: string;
  mnemonic: string;
  lookCue: string;
  guideCue: string;
  wrongDirHint: string;
}

export interface CraneStage {
  id: string;
  index: number; // 1..6
  title: string;
  shortTitle: string;
  summary: string;
  holdPill: string;
  stepStart: number;
  steps: CraneStep[];
}

export type SymbolDemoId = 'valley' | 'mountain' | 'flip' | 'petal' | 'reverse';

export interface SymbolDemoItem {
  id: SymbolDemoId;
  title: string;
  badge: string;
  summary: string;
  tip: string;
}

export const WASHI_COLORS: WashiColorPreset[] = [
  { id: 'coral', name: '珊瑚紅', hex: '#E85D4A', accentHex: '#B83929', desc: '經典和風紅紙' },
  { id: 'sakura', name: '櫻花粉', hex: '#EC7FA9', accentHex: '#BE4E7B', desc: '柔和粉嫩色系' },
  { id: 'sky', name: '晴空藍', hex: '#4F94D4', accentHex: '#2C6BA8', desc: '清爽天空藍' },
  { id: 'matcha', name: '抹茶綠', hex: '#4E9F72', accentHex: '#2E724C', desc: '沉穩森林綠' },
  { id: 'sun', name: '向日葵', hex: '#EAB308', accentHex: '#B58302', desc: '明亮溫暖黃' },
];

export const SYMBOL_DEMOS: SymbolDemoItem[] = [
  {
    id: 'valley',
    title: '谷摺（往前對摺）',
    badge: '谷摺',
    summary: '藍色虛線表示把紙往自己這側摺過來，形成像山谷一樣的凹線。',
    tip: '記法：摺線凹進去＝山谷（Valley Fold）',
  },
  {
    id: 'mountain',
    title: '山摺（往後反摺）',
    badge: '山摺',
    summary: '紅橘色點劃線表示把紙往背後反摺，摺痕尖尖朝上像山頂。',
    tip: '記法：摺線凸出來＝山頂（Mountain Fold）',
  },
  {
    id: 'flip',
    title: '翻面（轉到另一側）',
    badge: '翻面',
    summary: '雙向彎曲箭頭表示把整張色紙像翻書頁一樣翻到背面繼續摺。',
    tip: '秘訣：左右翻面時上下方向不會顛倒！',
  },
  {
    id: 'petal',
    title: '花瓣摺（拉起菱形）',
    badge: '花瓣摺',
    summary: '沿水平摺痕把底角向上翻起，左右兩翼自動往中間收成尖菱形。',
    tip: '這一步是把「方型基本型」變成「鶴基本型」的關鍵！',
  },
  {
    id: 'reverse',
    title: '內翻摺（鶴頸與尾巴）',
    badge: '內翻摺',
    summary: '把尖角塞進兩層翅膀中間往斜上方折出，用來做紙鶴的脖子、頭和尾巴。',
    tip: '先壓出清楚摺痕，再撐開兩側往內翻就會超平整。',
  },
];

const RAW_STAGES: Array<{
  id: string;
  title: string;
  shortTitle: string;
  summary: string;
  holdPill: string;
  steps: Array<Omit<CraneStep, 'globalIndex' | 'stageIndex' | 'localIndex'>>;
}> = [
  {
    id: 'precrease',
    title: 'Step 1：十字與米字預摺',
    shortTitle: '米字預摺',
    summary: '先打出橫、直與對角摺痕，後面收合就會像拉鍊一樣自動合起來。',
    holdPill: '方向說明 ⬜白面朝上 → 翻面後 🎨色面朝上',
    steps: [
      {
        chipLabel: '橫摺',
        badge: '谷摺',
        actionTitle: '底邊向上對摺',
        actionSubtitle: '白面朝上，把下面這條邊往上對齊上邊壓平',
        introPill: '🎯 預計「底邊對齊上邊」→ 綠虛線（谷摺）',
        mnemonic: '口訣：邊對邊壓出第一條橫中線！',
        lookCue: '👀 看下半部發亮的紙面與藍色虛線',
        guideCue: '🧭 白面朝上，沿藍色箭頭往上摺並壓緊摺痕',
        wrongDirHint: '方向反囉！這步要把下邊「往上」對齊上邊。',
      },
      {
        chipLabel: '直摺',
        badge: '谷摺',
        actionTitle: '打開再左右對摺',
        actionSubtitle: '展開回正方形，把右邊向左對齊左邊壓出直中線',
        introPill: '🎯 預計「右邊對齊左邊」→ 綠虛線（十字）',
        mnemonic: '口訣：橫一條、直一條，正方形出現十字！',
        lookCue: '👀 看右半邊發亮的紙面與直的藍色虛線',
        guideCue: '🧭 沿藍色箭頭把右邊往左對摺，角對角壓平',
        wrongDirHint: '方向反囉！這步要把右邊「往左」對齊左邊。',
      },
      {
        chipLabel: '翻面',
        badge: '翻面',
        actionTitle: '整張翻到色面朝上',
        actionSubtitle: '像翻書一樣把色紙翻過來，讓彩色面朝向自己',
        introPill: '🎯 預計「白面翻到背面」→ 色面朝上準備對角摺',
        mnemonic: '口訣：十字打好翻個身，色面朝上笑嘻嘻！',
        lookCue: '👀 兩面已留下清楚的十字壓痕',
        guideCue: '🧭 沿雙向藍色箭頭把整張紙左右翻轉 180°',
        wrongDirHint: '試著向右拉動紙面，把彩色面翻過來喔！',
      },
      {
        chipLabel: '對角摺',
        badge: '谷摺',
        actionTitle: '尖角對尖角打米字',
        actionSubtitle: '轉成菱形，下角往上對齊上角（另一條對角也同樣摺過）',
        introPill: '🎯 預計「下角對上角」→ 綠虛線（形成米字）',
        mnemonic: '口訣：十字配叉叉，米字摺痕就完成！',
        lookCue: '👀 看下半個三角形與水平藍色虛線',
        guideCue: '🧭 色面朝上，把底部尖角往上摺到頂端尖角',
        wrongDirHint: '方向反囉！要把下面的尖角「往上」摺。',
      },
    ],
  },
  {
    id: 'square-base',
    title: 'Step 2：收合方型基本型',
    shortTitle: '方型基本型',
    summary: '順著米字摺痕把左右兩角往中間收進去，壓成四層的小菱形。',
    holdPill: '記憶口訣 🎨色面在外 ⬜開口朝下',
    steps: [
      {
        chipLabel: '向內收',
        badge: '收合',
        actionTitle: '左右兩角向內收攏',
        actionSubtitle: '把左右兩個邊角順著對角線往中間與底部拉近',
        introPill: '🎯 預計「四片變立體星形」→ 準備壓平',
        mnemonic: '口訣：兩邊往中間抱抱，紙會自己站起來！',
        lookCue: '👀 可拖曳空白處 360° 轉動觀察立體折角怎麼收進口袋',
        guideCue: '🧭 沿著預先打好的米字痕，把兩側輕輕推向正下方',
        wrongDirHint: '往內推才會收起來喔，沿藍色箭頭向中間拉！',
      },
      {
        chipLabel: '壓平',
        badge: '壓平',
        actionTitle: '壓平成方型基本型',
        actionSubtitle: '把收攏的菱形輕輕壓扁，開口尖角保持朝正下方',
        introPill: '🎯 預計「壓平小菱形」→ 4 層開口朝下',
        mnemonic: '口訣：開口朝下對自己，上方尖角是封閉的！',
        lookCue: '👀 確認四條折邊都對齊整齊，上下都呈現彩色菱形',
        guideCue: '🧭 手掌輕壓把紙面撫平，完成「方型基本型」',
        wrongDirHint: '再往下壓一點點，就能把四層完全壓平囉！',
      },
    ],
  },
  {
    id: 'kite-precrease',
    title: 'Step 3：左右內摺成風箏形',
    shortTitle: '風箏預摺',
    summary: '先摺出像風箏一樣的兩側三角形與上方橫線，替花瓣摺打好軌道。',
    holdPill: '開口朝下 🔺底角可打開 🔸頂角固定',
    steps: [
      {
        chipLabel: '右內摺',
        badge: '谷摺',
        actionTitle: '右下邊摺向中線',
        actionSubtitle: '只抓最上層右邊角，沿中線對齊折過去露出白面',
        introPill: '🎯 預計「右邊貼齊中線」→ 綠虛線（露出白色）',
        mnemonic: '口訣：只抓第一層，右下斜邊靠緊中線！',
        lookCue: '👀 看右側發亮三角形，斜邊要對到垂直中線',
        guideCue: '🧭 沿藍色虛線往左摺上，壓平後右邊變尖尖的',
        wrongDirHint: '方向反囉！要把右邊往「左上方中線」摺進去。',
      },
      {
        chipLabel: '左內摺',
        badge: '谷摺',
        actionTitle: '左下邊摺向中線',
        actionSubtitle: '對稱抓最上層左邊角，往右摺貼齊垂直中線',
        introPill: '🎯 預計「左邊貼齊中線」→ 變身對稱風箏形',
        mnemonic: '口訣：左邊也靠攏，中間變成一隻漂亮風箏！',
        lookCue: '👀 左側與右側會在中線接在一起，像冰淇淋甜筒',
        guideCue: '🧭 沿左側藍色虛線往右摺，兩邊縫隙越貼齊越漂亮',
        wrongDirHint: '方向反囉！要把左邊往「右上方中線」摺進去。',
      },
      {
        chipLabel: '頂角摺',
        badge: '谷摺',
        actionTitle: '上方三角形往下壓',
        actionSubtitle: '順著兩側頂端連線，把尖角往下壓出一條橫摺痕',
        introPill: '🎯 預計「頂角壓在橫線上」→ 打好花瓣摺轉軸',
        mnemonic: '口訣：上面小帽子往下壓，摺線要壓得超清楚！',
        lookCue: '👀 看頂端三角形底下的水平藍色虛線',
        guideCue: '🧭 把上方尖角往下折蓋住兩片白三角，用力壓線',
        wrongDirHint: '要把上方尖角「往下」折壓出橫線喔！',
      },
      {
        chipLabel: '展開',
        badge: '展開',
        actionTitle: '展開三片留下折痕',
        actionSubtitle: '把剛剛摺的頂角、左邊與右邊打開回菱形，準備花瓣摺',
        introPill: '🎯 預計「回到菱形」→ 看到 3 條清楚預摺痕',
        mnemonic: '口訣：打開不是白做工，折痕就是好軌道！',
        lookCue: '👀 注意菱形上已印出清楚的三角形虛線軌道',
        guideCue: '🧭 輕輕打開剛剛的三片折角，恢復成小菱形',
        wrongDirHint: '把三片往外打開，準備進行最神奇的花瓣摺！',
      },
    ],
  },
  {
    id: 'bird-base',
    title: 'Step 4：花瓣摺完成鶴基本型',
    shortTitle: '鶴基本型',
    summary: '紙鶴最酷的關鍵步驟！正反各做一次花瓣摺，就會出現兩翼與雙腳。',
    holdPill: '重點動作 🌸只掀開最上層第一張紙',
    steps: [
      {
        chipLabel: '花瓣摺',
        badge: '花瓣摺',
        actionTitle: '拉起底角往上翻平',
        actionSubtitle: '抓第一層下角沿橫線向上拉高，左右邊會自動往內合',
        introPill: '🎯 預計「菱形變長菱形」→ 彩色細長花瓣',
        mnemonic: '口訣：抓起下嘴唇往上翻，兩旁耳朵往內收！',
        lookCue: '👀 看藍色箭頭，底部尖角會一路翻越橫線升到最高點',
        guideCue: '🧭 慢慢拉起第一層下角，兩側順著舊摺痕壓平成長菱形',
        wrongDirHint: '要把第一層下角「往上掀翻」到頂端喔！',
      },
      {
        chipLabel: '翻背面',
        badge: '翻面',
        actionTitle: '翻到背面準備重複',
        actionSubtitle: '整張左右翻 180°，背面還是原本的方型基本型',
        introPill: '🎯 預計「換到背面」→ 等一下做一樣的花瓣摺',
        mnemonic: '口訣：正面完成翻個面，背面一樣拉起來！',
        lookCue: '👀 翻過來後就能看到還沒開花的方型背面',
        guideCue: '🧭 沿雙向箭頭把整個模型左右翻轉 180°',
        wrongDirHint: '向右拖曳把背面轉到正前方吧！',
      },
      {
        chipLabel: '背花瓣',
        badge: '花瓣摺',
        actionTitle: '背面重複花瓣摺',
        actionSubtitle: '同樣摺出風箏痕後拉起底角翻高，完成「鶴基本型」',
        introPill: '🎯 預計「完成鶴基本型」→ 上兩翅、下雙腿',
        mnemonic: '口訣：前後兩朵長花瓣，這就是經典鶴基本型！',
        lookCue: '👀 上面是寬大的連身雙翅，下面分成兩隻開岔細腿',
        guideCue: '🧭 沿橫線把背面底角拉高壓平，兩面長得一模一樣',
        wrongDirHint: '沿箭頭往上拉起背面底角，壓平就能完成基本型！',
      },
    ],
  },
  {
    id: 'narrow-legs',
    title: 'Step 5：摺細脖子與尾巴',
    shortTitle: '細脖子尾巴',
    summary: '把下半部兩隻粗粗的腿再各對摺變細，這樣脖子與尾巴才會優雅挺立。',
    holdPill: '上下方向 🔼寬翅在上 🔽分岔雙腳在下',
    steps: [
      {
        chipLabel: '正面收細',
        badge: '谷摺',
        actionTitle: '正面下半左右內摺',
        actionSubtitle: '把下方兩條外斜邊往中間線對摺，讓腿部變修長',
        introPill: '🎯 預計「雙邊貼中線」→ 下半部變瘦變尖',
        mnemonic: '口訣：兩隻小腳再折瘦，脖子和尾巴就出現！',
        lookCue: '👀 看下方左右兩個發亮的窄三角形',
        guideCue: '🧭 左右兩斜邊同時往中間垂直線對摺並壓緊',
        wrongDirHint: '把左右兩邊「往中間」靠攏對摺喔！',
      },
      {
        chipLabel: '翻背面',
        badge: '翻面',
        actionTitle: '翻到背面收細另一側',
        actionSubtitle: '把整張左右翻過來，讓還沒摺細的背面朝向自己',
        introPill: '🎯 預計「換到背面」→ 把另一隻腳也折細',
        mnemonic: '口訣：正面變瘦翻個身，背面也要變苗條！',
        lookCue: '👀 翻過來檢查背面下半部還是寬寬的菱形',
        guideCue: '🧭 沿藍色雙向箭頭翻面 180°',
        wrongDirHint: '向右拖曳把背面轉過來吧！',
      },
      {
        chipLabel: '背面收細',
        badge: '谷摺',
        actionTitle: '背面下半左右內摺',
        actionSubtitle: '同樣把背面左右兩斜邊摺向中線，前後完全對稱',
        introPill: '🎯 預計「完成瘦身鶴型」→ 準備翻折頭尾',
        mnemonic: '口訣：前後對稱瘦長型，接下來就要飛起來！',
        lookCue: '👀 完成後下面兩條尖尖細腳可以自由張開',
        guideCue: '🧭 把左右斜邊往中線貼齊壓平，壓出立體摺痕',
        wrongDirHint: '沿藍色箭頭把兩邊往中間摺進去喔！',
      },
    ],
  },
  {
    id: 'finish-crane',
    title: 'Step 6：內翻摺頭尾與展翅',
    shortTitle: '完成紙鶴',
    summary: '用內翻摺折出修長脖子、尾巴和尖嘴，最後拉開雙翅讓紙鶴展翅起飛！',
    holdPill: '3D 視角 🕊️可隨時拖曳空白處 360° 欣賞',
    steps: [
      {
        chipLabel: '折脖子',
        badge: '內翻摺',
        actionTitle: '右角內翻摺出脖子',
        actionSubtitle: '撐開右側兩層翅膀中間，把右細腳斜向上內翻折出',
        introPill: '🎯 預計「右側斜上舉」→ 優雅的鶴脖子',
        mnemonic: '口訣：塞進翅膀肚子裡，斜斜往上變長頸！',
        lookCue: '👀 看右側細腳沿着藍色 3D 弧線往上翻折進入側邊夾層',
        guideCue: '🧭 把右尖角夾進兩翅之間，斜向上約 55° 後壓平固定',
        wrongDirHint: '把右邊那隻細腳「往右上」抬起來喔！',
      },
      {
        chipLabel: '折尾巴',
        badge: '內翻摺',
        actionTitle: '左角內翻摺出尾巴',
        actionSubtitle: '對稱撐開左側夾層，把左細腳斜向上內翻做成尾巴',
        introPill: '🎯 預計「左側斜上舉」→ 平衡的鶴尾巴',
        mnemonic: '口訣：左邊一樣塞進去，尾巴翹高超好看！',
        lookCue: '👀 左邊尾巴和右邊脖子呈對稱 V 字形站起',
        guideCue: '🧭 把左尖角往左上方斜折約 55° 壓平',
        wrongDirHint: '把左邊那隻細腳「往左上」抬起來喔！',
      },
      {
        chipLabel: '折鶴頭',
        badge: '內翻摺',
        actionTitle: '脖子頂端折出尖嘴',
        actionSubtitle: '抓住脖子最上面一小截，向前下方內翻折出鶴頭與嘴尖',
        introPill: '🎯 預計「頂端前折」→ 俏皮的尖尖鶴頭',
        mnemonic: '口訣：脖子尖尖點個頭，可愛紙鶴有眼睛！',
        lookCue: '👀 看右上方脖子的前 1/4 尖端與向下折角虛線',
        guideCue: '🧭 撐開頸尖兩側，把頂端往右前方壓折出尖喙',
        wrongDirHint: '把脖子尖端「往右下方」折出小鳥頭喔！',
      },
      {
        chipLabel: '展雙翅',
        badge: '展翅',
        actionTitle: '拉開雙翅完成紙鶴',
        actionSubtitle: '輕輕把前後兩片大翅膀往兩側拉開，身體鼓起就完成囉！',
        introPill: '🎯 預計「展開雙翅」→ 3D 經典紙鶴完成！',
        mnemonic: '口訣：翅膀張開輕輕吹，祝福紙鶴飛高高！',
        lookCue: '👀 前後大翅膀優雅外展，中央身體也變得立體澎澎的',
        guideCue: '🧭 左右輕拉兩片翅膀向下展開，拖曳空白處欣賞 360° 紙鶴！',
        wrongDirHint: '把翅膀往外拉開壓出弧度，就能起飛囉！',
      },
    ],
  },
];

let runningIndex = 0;
export const CRANE_STAGES: CraneStage[] = RAW_STAGES.map((stage, sIdx) => {
  const stepStart = runningIndex;
  const steps: CraneStep[] = stage.steps.map((st, lIdx) => {
    const item: CraneStep = {
      ...st,
      globalIndex: runningIndex,
      stageIndex: sIdx,
      localIndex: lIdx,
    };
    runningIndex += 1;
    return item;
  });
  return {
    id: stage.id,
    index: sIdx + 1,
    title: stage.title,
    shortTitle: stage.shortTitle,
    summary: stage.summary,
    holdPill: stage.holdPill,
    stepStart,
    steps,
  };
});

export const CRANE_STEPS: CraneStep[] = CRANE_STAGES.flatMap((s) => s.steps);
export const TOTAL_CRANE_STEPS = CRANE_STEPS.length; // 20
