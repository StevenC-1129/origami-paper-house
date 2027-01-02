import { CRANE_STAGES, CRANE_STEPS, SYMBOL_DEMOS, SymbolDemoId } from './craneLessons';
import { buildCraneScene, buildSymbolDemoScene, PaperScene } from '../engine/craneGeometry';
import { buildFoxScene } from '../engine/foxGeometry';
import {
  buildCupScene,
  buildHeartScene,
  buildBoatScene,
  buildKabutoScene,
} from '../engine/classicModelsGeometry';
import {
  buildShurikenScene,
  buildSonobeScene,
  buildMagicStarScene,
} from '../engine/modularModelsGeometry';
import {
  buildDartPlaneScene,
  buildLoopPlaneScene,
  buildBoomerangPlaneScene,
  buildDistancePlaneScene,
} from '../engine/airplaneModelsGeometry';
import type { CameraState } from '../engine/math3d';
import {
  CompiledModel,
  ModelDef,
  compileOrigamiModel,
} from '../engine/origamiFoldEngine';
import { ANIMAL_MODEL_DEFS } from './models/animalModels';
import { LIFE_NATURE_MODEL_DEFS } from './models/lifeNatureModels';
import { PLANE_MODEL_DEFS } from './models/planeModels';
import { MODULAR_NEW_MODEL_DEFS } from './models/modularNewModels';
import { WAVE4A_MODEL_DEFS } from './models/wave4ClassicInteractiveModels';
import { WAVE4B_MODEL_DEFS } from './models/wave4FloraGlobalModels';
import { WAVE4C_MODEL_DEFS } from './models/wave4ChallengeModels';
import { WAVE5A_MODEL_DEFS } from './models/wave5Models';

export type OrigamiModelId =
  // 13 legacy audited models
  | 'fox'
  | 'cup'
  | 'heart'
  | 'dart_plane'
  | 'boat'
  | 'loop_plane'
  | 'boomerang_plane'
  | 'kabuto'
  | 'distance_plane'
  | 'crane'
  | 'shuriken'
  | 'sonobe'
  | 'magicstar'
  // 14 animal & butterfly models
  | 'puppy'
  | 'kitty'
  | 'whale'
  | 'piggy'
  | 'koala'
  | 'penguin'
  | 'fish'
  | 'cicada'
  | 'bunny'
  | 'owl'
  | 'swan'
  | 'butterfly'
  | 'frog'
  | 'panda'
  // 21 life, nature, vehicle & box models
  | 'tulip'
  | 'icecream'
  | 'mushroom'
  | 'bookmark'
  | 'envelope'
  | 'crown'
  | 'ghost'
  | 'yacht'
  | 'fan'
  | 'house'
  | 'piano'
  | 'rocket'
  | 'tshirt'
  | 'dress'
  | 'christmas_tree'
  | 'fortune_teller'
  | 'masu_box'
  | 'strawberry'
  | 'car'
  | 'lotus'
  | 'lantern'
  // 4 new plane models
  | 'glider_plane'
  | 'ring_glider'
  | 'jet_plane'
  | 'stealth_plane'
  // 4 new modular models
  | 'wreath'
  | 'pinwheel_mod'
  | 'spinning_top'
  | 'clover_ring'
  // 3 verified full-UV Wave 4 models + 2 Wave 5A models (7 candidates in Wave 5B)
  | 'sanbo_box'
  | 'kusudama_flower'
  | 'fireworks'
  | 'star_box'
  | 'sonobe_star';

export type DifficultyTier = 'easy' | 'medium' | 'hard' | 'modular';
export type OrigamiCategory = 'animal' | 'plane' | 'life' | 'nature' | 'vehicle' | 'modular';
export type PaperFormat = 'square' | 'a4-or-square' | 'rect-a4';

export const ORIGAMI_MODEL_ORDER: OrigamiModelId[] = [
  // Easy (27)
  'fox',
  'cup',
  'heart',
  'puppy',
  'kitty',
  'panda',
  'tulip',
  'strawberry',
  'icecream',
  'mushroom',
  'bookmark',
  'envelope',
  'crown',
  'whale',
  'piggy',
  'koala',
  'penguin',
  'fish',
  'cicada',
  'ghost',
  'yacht',
  'car',
  'dart_plane',
  'glider_plane',
  'ring_glider',
  'fan',
  // Medium (20)
  'boat',
  'loop_plane',
  'boomerang_plane',
  'kabuto',
  'jet_plane',
  'stealth_plane',
  'house',
  'piano',
  'rocket',
  'tshirt',
  'dress',
  'christmas_tree',
  'lotus',
  'bunny',
  'owl',
  'swan',
  'fortune_teller',
  'sanbo_box',
  'star_box',
  // Hard (6)
  'distance_plane',
  'crane',
  'butterfly',
  'frog',
  'masu_box',
  'lantern',
  // Modular (10)
  'shuriken',
  'sonobe',
  'magicstar',
  'wreath',
  'pinwheel_mod',
  'spinning_top',
  'clover_ring',
  'kusudama_flower',
  'sonobe_star',
  'fireworks',
];

export function isOrigamiModelId(value: unknown): value is OrigamiModelId {
  return (
    typeof value === 'string' &&
    (ORIGAMI_MODEL_ORDER as string[]).includes(value)
  );
}

export const DIFFICULTY_META: Record<
  DifficultyTier,
  {
    label: string;
    shortLabel: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    stars: number;
  }
> = {
  easy: {
    label: '簡單',
    shortLabel: '簡單',
    badgeBg: '#EDF4EC',
    badgeText: '#3A6343',
    badgeBorder: '#BCD4B8',
    stars: 1,
  },
  medium: {
    label: '進階',
    shortLabel: '進階',
    badgeBg: '#FDF3DC',
    badgeText: '#8A5612',
    badgeBorder: '#E6C987',
    stars: 2,
  },
  hard: {
    label: '挑戰',
    shortLabel: '挑戰',
    badgeBg: '#FCECE2',
    badgeText: '#A6421F',
    badgeBorder: '#E5A98A',
    stars: 3,
  },
  modular: {
    label: '多張組合',
    shortLabel: '組合',
    badgeBg: '#EBF1F6',
    badgeText: '#355473',
    badgeBorder: '#B8CDE0',
    stars: 3,
  },
};

export interface WashiColorPreset {
  id: string;
  name: string;
  hex: string;
  desc: string;
}

export interface CreaseLine2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'valley' | 'mountain' | 'existing';
  is3DFold?: boolean;
  isPrecreasedRef?: boolean;
}

export interface UnifiedStep {
  globalIndex: number;
  stageIndex: number;
  localIndex: number;
  chipLabel: string;
  badge: string;
  actionTitle: string;
  prompt: string;
  introPill: string;
  mnemonic: string;
  whyCard: string;
  lookCue: string;
  guideCue: string;
  gentleRetryHint: string;
  cpLines: CreaseLine2D[];
}

export interface UnifiedStage {
  id: string;
  index: number;
  title: string;
  shortTitle: string;
  summary: string;
  holdPill: string;
  stepStart: number;
  steps: UnifiedStep[];
}

export interface OrigamiModelSpec {
  id: OrigamiModelId;
  name: string;
  shortName: string;
  difficulty: DifficultyTier;
  category: OrigamiCategory;
  paperFormat: PaperFormat;
  sheetCount: number;
  sheetSummary: string;
  totalSteps: number;
  starsReward: number;
  prepPill: string;
  subtitle: string;
  thumbHex?: string;
  thumbCamera?: CameraState;
  stages: UnifiedStage[];
  steps: UnifiedStep[];
}

export const PLAN_A_WASHI_COLORS: WashiColorPreset[] = [
  { id: 'terracotta', name: '陶橘紅', hex: '#E06D43', desc: '小狐狸預設和紙' },
  { id: 'sakura', name: '櫻花粉', hex: '#EC7FA9', desc: '柔和粉嫩和紙' },
  { id: 'slate', name: '霧靛藍', hex: '#4F759B', desc: '沉靜藍染和紙' },
  { id: 'matcha', name: '青苔綠', hex: '#669472', desc: '溫潤草木綠' },
  { id: 'honey', name: '蜂蜜黃', hex: '#E8A838', desc: '明亮暖陽黃' },
];

export const HOME_COPY = {
  heroPaper: '紙材：1 張 15×15 cm 色紙・有色面朝下',
  heroTitle: '今天摺一隻小狐狸！',
  heroSub: '🔊 會念出每一步，雙手安心拿紙',
  heroCta: '開始摺（4 步）›',
  tipBar: '小提醒：邊角對齊再壓平 ✨',
};

type RawStep = Omit<UnifiedStep, 'globalIndex' | 'stageIndex' | 'localIndex'>;

function buildStages(
  stageDefs: Array<{
    id: string;
    title: string;
    shortTitle: string;
    summary: string;
    holdPill: string;
    steps: RawStep[];
  }>
): { stages: UnifiedStage[]; steps: UnifiedStep[] } {
  let cursor = 0;
  const stages: UnifiedStage[] = stageDefs.map((def, sIdx) => {
    const stepStart = cursor;
    const mappedSteps: UnifiedStep[] = def.steps.map((st, lIdx) => ({
      ...st,
      globalIndex: cursor++,
      stageIndex: sIdx,
      localIndex: lIdx,
    }));
    return {
      id: def.id,
      index: sIdx + 1,
      title: def.title,
      shortTitle: def.shortTitle,
      summary: def.summary,
      holdPill: def.holdPill,
      stepStart,
      steps: mappedSteps,
    };
  });
  return { stages, steps: stages.flatMap((s) => s.steps) };
}

// ============================================================================
// 1. 和紙小狐狸 (Easy · 1 sheet · 4 steps)
// ============================================================================
const FOX_DATA = buildStages([
  {
    id: 'fox-main',
    title: '和紙小狐狸（4 步完成）',
    shortTitle: '小狐狸',
    summary: '用對角谷折與雙耳對稱折，4 步做出暖陽小狐狸。',
    holdPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    steps: [
      {
        chipLabel: '對角摺',
        badge: '谷折',
        actionTitle: '先壓中央直折痕，再下角往上摺',
        prompt: '把色紙擺成菱形、有色面朝下，先左右對角對折壓出中央直折痕再展開，接著把下角往上對齊上角壓平。',
        introPill: '目標：先壓中央對稱中線，再對角折成大三角形',
        mnemonic: '小提醒：先壓一條直中線再打開，接著角對角抱抱變成小帳篷！',
        whyCard: '先預摺出垂直對角線當臉中線，就能讓第二步兩隻耳朵與五官左右對稱；橫向對角線則將紙摺成雙層三角形。',
        lookCue: '動畫前半段先預摺中央直折痕並展開，後半段順著橫向霧藍虛線把下角往上折。',
        guideCue: '先左右輕折壓線打開，再把下角往上摺到上角。',
        gentleRetryHint: '輕輕往上拉，讓下角碰到上角喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'valley' },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
        ],
      },
      {
        chipLabel: '摺耳朵',
        badge: '谷折',
        actionTitle: '兩邊尖角往上摺出耳朵',
        prompt: '保持大三角形平放，把左右兩隻尖角對稱往上斜摺，做出小狐狸尖耳。',
        introPill: '目標：對稱折出左右尖尖狐狸耳',
        mnemonic: '小提醒：左邊一隻耳、右邊一隻耳，從中間點斜斜往上！',
        whyCard: '兩條耳折線都從底邊中點出發、左右鏡像對稱，耳朵才會一樣高。',
        lookCue: '看從底邊中間往左上與右上延伸的兩條霧藍虛線。',
        guideCue: '順著兩條蜂蜜黃箭頭，把左右兩角同時往上斜摺。',
        gentleRetryHint: '可以拖動下方進度拉桿，看清楚兩隻耳朵怎麼翻上來喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 55.3, x2: 50, y2: 50, kind: 'valley' },
          { x1: 44.7, y1: 90, x2: 50, y2: 50, kind: 'mountain' },
          { x1: 50, y1: 50, x2: 55.3, y2: 10, kind: 'valley' },
          { x1: 50, y1: 50, x2: 90, y2: 44.7, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '翻面',
        badge: '翻面',
        actionTitle: '整張翻到正面整理臉型',
        prompt: '像翻書一樣，把整張小狐狸左右翻過來，露出平滑可愛的狐狸臉龐！',
        introPill: '目標：翻過來露出平滑對稱的小狐狸臉',
        mnemonic: '小提醒：翻個身笑嘻嘻，小狐狸出現囉！',
        whyCard: '翻面後會把剛剛摺出的耳片折縫收在背面，正面就能看到乾淨平滑的小狐狸臉與對稱立起的尖耳。',
        lookCue: '看橫跨中間的蜂蜜黃雙向翻面箭頭。',
        guideCue: '左右輕翻整張色紙到平滑那一面。',
        gentleRetryHint: '輕輕往右滑動就能幫小狐狸翻面喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 55.3, x2: 50, y2: 50, kind: 'existing' },
          { x1: 44.7, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 55.3, y2: 10, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 44.7, kind: 'existing' },
        ],
      },
      {
        chipLabel: '完成臉',
        badge: '畫臉',
        actionTitle: '加上眼睛與小黑鼻',
        prompt: '點上兩隻圓眼睛和三角形小鼻子，完成你的雙面和紙小狐狸！',
        introPill: '目標：可愛和紙小狐狸完成囉！',
        mnemonic: '小提醒：摺好作品最開心，拍張照收進作品櫃！',
        whyCard: '利用三個三角形與中線壓痕，就能表現生動的幾何動物臉譜。',
        lookCue: '左右眼睛距離中線一樣寬就會很可愛。',
        guideCue: '按「下一步」或「拍照收藏」留念吧！',
        gentleRetryHint: '再輕推一下就完成可愛的小狐狸囉 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 55.3, x2: 50, y2: 50, kind: 'existing' },
          { x1: 44.7, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 55.3, y2: 10, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 44.7, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 2. 小紙杯 (Easy · 1 sheet · 5 steps)
// ============================================================================
const CUP_DATA = buildStages([
  {
    id: 'cup-main',
    title: '小紙杯（5 步完成）',
    shortTitle: '小紙杯',
    summary: '學會交叉斜角互鎖的技巧，做出能立起來的小紙杯。',
    holdPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    steps: [
      {
        chipLabel: '對角摺',
        badge: '谷折',
        actionTitle: '下角往上摺成大三角',
        prompt: '菱形擺放、有色面朝下，把下角往上對齊上角壓平。',
        introPill: '目標：摺出大三角形杯身底稿',
        mnemonic: '小提醒：尖角對尖角，底邊摸起來要平平的！',
        whyCard: '對角摺出雙層三角形，能讓之後的紙杯壁更有厚度與支撐力。',
        lookCue: '看中央橫向霧藍虛線。',
        guideCue: '把下角往蜂蜜黃箭頭方向摺到頂點。',
        gentleRetryHint: '輕輕往上拉到上尖角就好 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'valley' },
        ],
      },
      {
        chipLabel: '右角斜摺',
        badge: '谷折',
        actionTitle: '右角往左邊斜邊摺過去',
        prompt: '把右邊尖角跨過中間，尖端貼在左邊斜邊上，讓上緣保持水平。',
        introPill: '目標：右尖角貼齊左斜邊',
        mnemonic: '小提醒：拉出一條平平的杯口線！',
        whyCard: '水平的上邊緣決定紙杯開口是否端正平穩。',
        lookCue: '看右側斜斜的霧藍虛線與左側目標框。',
        guideCue: '往左上方拉動右尖角，對齊左邊斜邊。',
        gentleRetryHint: '試著往左上方輕拉一下喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 43, y1: 10, x2: 57, y2: 43, kind: 'valley' },
          { x1: 57, y1: 43, x2: 90, y2: 57, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '左角斜摺',
        badge: '谷折',
        actionTitle: '左角往右邊斜邊疊過去',
        prompt: '把左邊尖角也跨過中間，疊在右邊斜邊上，尖端正好碰在對面角。',
        introPill: '目標：左右兩側交叉對稱',
        mnemonic: '小提醒：兩邊交叉抱緊緊，杯身才不會散開！',
        whyCard: '左右互相交疊形成等腰梯形，是傳統紙杯最穩固的幾何鎖定結構。',
        lookCue: '看左側霧藍虛線與右邊目標位置。',
        guideCue: '順著箭頭把左尖角往右上方斜摺壓平。',
        gentleRetryHint: '往右上方拉到對面邊緣喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 43, y1: 10, x2: 57, y2: 43, kind: 'existing' },
          { x1: 57, y1: 43, x2: 90, y2: 57, kind: 'existing' },
          { x1: 10, y1: 43, x2: 43, y2: 57, kind: 'valley' },
          { x1: 43, y1: 57, x2: 57, y2: 90, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '折杯口',
        badge: '前後反折',
        actionTitle: '前後頂端小三角往下翻',
        prompt: '頂端有兩層小三角，前面那層往前翻下，後面那層往後翻下卡好。',
        introPill: '目標：前後杯口邊緣反折固定',
        mnemonic: '小提醒：一片往前蓋、一片往後蓋，杯口圓圓好安全！',
        whyCard: '把上尖角反折塞住交疊的斜翼，就像卡榫一樣固定杯口形狀。',
        lookCue: '看杯口橫向的霧藍虛線。',
        guideCue: '順著箭頭把上方兩片三角形分別往前後翻下來。',
        gentleRetryHint: '輕輕往下推到前緣線就能卡住喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 43, y1: 10, x2: 57, y2: 43, kind: 'existing' },
          { x1: 57, y1: 43, x2: 90, y2: 57, kind: 'existing' },
          { x1: 10, y1: 43, x2: 43, y2: 57, kind: 'existing' },
          { x1: 43, y1: 57, x2: 57, y2: 90, kind: 'existing' },
          { x1: 57, y1: 90, x2: 90, y2: 57, kind: 'mountain' },
          { x1: 10, y1: 43, x2: 43, y2: 10, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '撐開杯身',
        badge: '完成',
        actionTitle: '輕輕撐開變成小紙杯',
        prompt: '用手指從上方輕輕撐開杯口，再壓一下底部，小紙杯完成啦！',
        introPill: '目標：立體小紙杯完成囉！',
        mnemonic: '小提醒：可以拿來裝小迴紋針或紙星星喔 ✨',
        whyCard: '撐開後雙層紙面形成四角柱錐形，能平穩擺在桌面上。',
        lookCue: '觀察杯口內部露出的和紙奶油白襯層。',
        guideCue: '拖動轉動畫面，從上面看看撐開的杯口吧！',
        gentleRetryHint: '再輕拉一點點，杯口就會打開囉 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 43, y1: 10, x2: 57, y2: 43, kind: 'existing' },
          { x1: 57, y1: 43, x2: 90, y2: 57, kind: 'existing' },
          { x1: 10, y1: 43, x2: 43, y2: 57, kind: 'existing' },
          { x1: 43, y1: 57, x2: 57, y2: 90, kind: 'existing' },
          { x1: 57, y1: 90, x2: 90, y2: 57, kind: 'existing' },
          { x1: 10, y1: 43, x2: 43, y2: 10, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 3. 立體愛心 (Easy · 1 sheet · 5 steps)
// ============================================================================
const HEART_DATA = buildStages([
  {
    id: 'heart-main',
    title: '立體愛心（5 步完成）',
    shortTitle: '立體愛心',
    summary: '先做出十字中心參考線，再折出圓潤飽滿的小愛心。',
    holdPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    steps: [
      {
        chipLabel: '十字壓痕',
        badge: '預摺',
        actionTitle: '兩條對角對折再打開',
        prompt: '菱形擺放、有色面朝下，上下對角和左右對角各對折壓平後打開。',
        introPill: '目標：找到正方形最中間的十字點',
        mnemonic: '小提醒：摺一下、打開來，出現一個小叉叉！',
        whyCard: '十字對角折痕交會點正是幾何中心，幫後面所有折線精準對位。',
        lookCue: '看水平與垂直兩條霧藍虛線。',
        guideCue: '上下對摺壓出折痕後再展開。',
        gentleRetryHint: '輕輕壓出中間的十字折痕吧 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'valley', isPrecreasedRef: true },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'valley', isPrecreasedRef: true },
        ],
      },
      {
        chipLabel: '上角摺中',
        badge: '谷折',
        actionTitle: '上角往下摺到中心點',
        prompt: '把最上面的尖角往下摺，尖端剛好碰在中間的十字交叉點上。',
        introPill: '目標：上尖角精準對齊中心點',
        mnemonic: '小提醒：上角低下頭，親親正中間！',
        whyCard: '這個頂折把愛心的凹槽高度先定出來，左右兩翼才好對齊。',
        lookCue: '看上半部的霧藍虛線和正中央的目標三角。',
        guideCue: '順著箭頭把上角往下拉到正中間。',
        gentleRetryHint: '對準十字交點輕輕壓平喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'valley' },
        ],
      },
      {
        chipLabel: '下角摺上',
        badge: '谷折',
        actionTitle: '下角往上摺到最上緣',
        prompt: '把最下面的尖角一路往上摺，尖端剛好貼齊剛剛摺出來的上平邊。',
        introPill: '目標：下尖角碰到最上面平邊',
        mnemonic: '小提醒：下角長高高，摸到最上面的屋頂！',
        whyCard: '大幅度往上反摺會形成愛心背面平滑的雙層底面。',
        lookCue: '看偏下方長長的霧藍橫線。',
        guideCue: '沿著蜂蜜黃箭頭把下角拉到最上邊緣。',
        gentleRetryHint: '往上拉到底，碰到上邊緣就好 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 30, y1: 90, x2: 90, y2: 30, kind: 'valley' },
        ],
      },
      {
        chipLabel: '摺兩翼',
        badge: '谷折',
        actionTitle: '左右下斜邊往中線摺上',
        prompt: '沿著中間線，把左右兩側斜斜往上摺上去，愛心的輪廓出現囉！',
        introPill: '目標：對稱折出左右兩片愛心瓣',
        mnemonic: '小提醒：兩邊像蝴蝶翅膀一樣往上收！',
        whyCard: '左右兩瓣共用中央直線，只要對準同一點就能折出漂亮的心形弧線。',
        lookCue: '看底部往左上與右上展開的兩條霧藍斜線。',
        guideCue: '順著兩條箭頭把左右翼同時往上折起。',
        gentleRetryHint: '輕輕把左右兩翼往上靠攏吧 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 30, y1: 90, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 60, x2: 60, y2: 60, kind: 'valley' },
          { x1: 60, y1: 60, x2: 60, y2: 90, kind: 'mountain' },
          { x1: 60, y1: 10, x2: 60, y2: 60, kind: 'valley' },
          { x1: 60, y1: 60, x2: 90, y2: 60, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '修圓角',
        badge: '完成',
        actionTitle: '尖角往後山折修圓，立體愛心完成',
        prompt: '把愛心最上面的兩個小尖角與左右兩側突出的尖點往背面輕輕折進去藏好，眼前就是乾淨飽滿的立體愛心正面囉！',
        introPill: '目標：藏起尖角，圓潤立體愛心完成囉！',
        mnemonic: '小提醒：藏起四個小尖角，不用翻面就能看到可愛愛心 ✨',
        whyCard: '所有折疊收納與口袋都已經自然藏在背後，四個山折讓正面呈現圓潤對稱的心形輪廓。',
        lookCue: '看上方與左右四條深陶紅山折點劃線，往背面折起後即完成。',
        guideCue: '把四個小尖角往背面（山折）折進去藏好，就可以拍照收藏囉！',
        gentleRetryHint: '慢慢把角角往背後摺一點點就好 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 10, x2: 90, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 30, y1: 90, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 60, x2: 60, y2: 60, kind: 'existing' },
          { x1: 60, y1: 60, x2: 60, y2: 90, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 60, kind: 'existing' },
          { x1: 60, y1: 60, x2: 90, y2: 60, kind: 'existing' },
          { x1: 10, y1: 81.5, x2: 18.5, y2: 90, kind: 'valley' },
          { x1: 81.5, y1: 10, x2: 90, y2: 18.5, kind: 'valley' },
          { x1: 10, y1: 51.5, x2: 18.5, y2: 60, kind: 'mountain' },
          { x1: 10, y1: 68.5, x2: 18.5, y2: 60, kind: 'valley' },
          { x1: 51.5, y1: 10, x2: 60, y2: 18.5, kind: 'mountain' },
          { x1: 60, y1: 18.5, x2: 68.5, y2: 10, kind: 'valley' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 4. 經典小帆船 (Medium · 1 sheet · 7 steps)
// ============================================================================
const BOAT_DATA = buildStages([
  {
    id: 'boat-main',
    title: '經典小帆船（7 步完成）',
    shortTitle: '小帆船',
    summary: '先做出小帽子造型，再撐開變形拉出一艘立體小帆船！',
    holdPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    steps: [
      {
        chipLabel: '上下對摺',
        badge: '谷折',
        actionTitle: '上邊往下對摺成一半',
        prompt: '把 A4 紙平放（正反面皆可），上邊往下對齊下邊壓平，變成雙層長方形。',
        introPill: '目標：開口朝下對齊壓平',
        mnemonic: '小提醒：打開的那一邊要朝向自己喔！',
        whyCard: '把開口留在底部，後面翻起船緣時才會有兩片獨立的帽簷可以摺。',
        lookCue: '看中央橫向霧藍虛線。',
        guideCue: '把上邊往蜂蜜黃箭頭方向摺到下邊。',
        gentleRetryHint: '讓上下兩邊對整齊再壓平 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'valley' },
        ],
      },
      {
        chipLabel: '屋頂三角',
        badge: '谷折',
        actionTitle: '左右上角往中間斜摺',
        prompt: '把左上角和右上角都往下摺到中央線，變成尖尖的小屋頂。',
        introPill: '目標：摺出對稱的屋頂三角形',
        mnemonic: '小提醒：兩邊靠攏不重疊，中間留一條直線！',
        whyCard: '中央兩斜邊密合能讓船帆的桅杆直直挺立不歪斜。',
        lookCue: '看從上方中點往左右斜出的霧藍虛線。',
        guideCue: '順著兩條箭頭同時往中央線摺下來。',
        gentleRetryHint: '左右角都往中間靠齊喔 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'valley' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'valley' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'mountain' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '摺起帽簷',
        badge: '谷折',
        actionTitle: '前後下邊長條往上翻',
        prompt: '底部留著兩片長條邊緣，前面一片往上摺、後面一片翻到背後往上摺。',
        introPill: '目標：摺出對稱的前後船緣',
        mnemonic: '小提醒：前面摺上去、後面也摺上去，變一頂小帽子！',
        whyCard: '前後反折的雙層帽簷就是小帆船兩側又厚又穩的船幫。',
        lookCue: '看下方橫跨整寬的霧藍虛線。',
        guideCue: '把下方開口處的長條往上蓋住屋頂下緣。',
        gentleRetryHint: '先摺前面那一片，再翻面摺後面那一片 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 21, x2: 79, y2: 21, kind: 'mountain' },
          { x1: 21, y1: 79, x2: 79, y2: 79, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '藏起小角',
        badge: '山折',
        actionTitle: '左右突出小角往後摺進',
        prompt: '把帽簷左右突出來的小尖角折向另一面藏好，變成整齊的紙帽。',
        introPill: '目標：收邊扣緊帽簷不彈開',
        mnemonic: '小提醒：四個小角往裡抱，紙帽變得超牢固！',
        whyCard: '角落反摺互鎖能鎖住前後帽簷，讓下一步撐開時不會鬆脫。（展開折痕圖以初始朝上面計算，故背面山折會顯示為藍虛線。）',
        lookCue: '看左右兩邊短短的深陶紅山折線。',
        guideCue: '把突出的尖角順著邊線往後摺進去。',
        gentleRetryHint: '輕輕把左右尖角往背後收好喔 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 21, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 79, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 32, y2: 10, kind: 'valley' },
          { x1: 79, y1: 21, x2: 68, y2: 10, kind: 'valley' },
          { x1: 21, y1: 79, x2: 32, y2: 90, kind: 'valley' },
          { x1: 79, y1: 79, x2: 68, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '撐開壓菱',
        badge: '撐平',
        actionTitle: '打開帽底壓成正方形菱形',
        prompt: '伸手打開帽子底部的口袋，把左右兩尖拉近碰一起，輕輕壓成菱形！',
        introPill: '目標：紙帽神奇變身成小菱形',
        mnemonic: '小提醒：拉開底部再壓平，三角形魔法變菱形！',
        whyCard: '這是摺紙經典的 90° 轉向變形，把原本水平摺線轉成對角骨架。',
        lookCue: '看從左右兩角往中間靠攏的蜂蜜黃箭頭。',
        guideCue: '慢慢拖動拉桿，觀察帽子怎麼撐開壓平變菱形。',
        gentleRetryHint: '慢慢拉開底部就會變成正方形囉 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 21, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 79, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 32, y2: 10, kind: 'existing' },
          { x1: 79, y1: 21, x2: 68, y2: 10, kind: 'existing' },
          { x1: 21, y1: 79, x2: 32, y2: 90, kind: 'existing' },
          { x1: 79, y1: 79, x2: 68, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 21, kind: 'valley' },
          { x1: 50, y1: 21, x2: 50, y2: 50, kind: 'mountain' },
          { x1: 50, y1: 50, x2: 50, y2: 79, kind: 'valley' },
          { x1: 50, y1: 79, x2: 50, y2: 90, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '下尖摺上',
        badge: '谷折',
        actionTitle: '前後下方尖角往上對齊',
        prompt: '把菱形前面那層的下尖角往上摺齊上尖角，背面那層也同樣往上摺。',
        introPill: '目標：摺回小巧厚實的三角形',
        mnemonic: '小提醒：前面親上去、後面也親上去！',
        whyCard: '雙層對稱再收攏一次，中間藏著的有色尖角就會變成挺拔的船帆。',
        lookCue: '看菱形中央的橫向霧藍虛線。',
        guideCue: '沿著蜂蜜黃箭頭把下尖角往上折到頂點。',
        gentleRetryHint: '尖端碰到最上面的角就對囉 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 21, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 79, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 32, y2: 10, kind: 'existing' },
          { x1: 79, y1: 21, x2: 68, y2: 10, kind: 'existing' },
          { x1: 21, y1: 79, x2: 32, y2: 90, kind: 'existing' },
          { x1: 79, y1: 79, x2: 68, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 21, kind: 'existing' },
          { x1: 50, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 79, kind: 'existing' },
          { x1: 50, y1: 79, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 50, x2: 35.5, y2: 35.5, kind: 'valley' },
          { x1: 35.5, y1: 35.5, x2: 50, y2: 21, kind: 'mountain' },
          { x1: 50, y1: 21, x2: 64.5, y2: 35.5, kind: 'mountain' },
          { x1: 64.5, y1: 35.5, x2: 79, y2: 50, kind: 'valley' },
          { x1: 21, y1: 50, x2: 35.5, y2: 64.5, kind: 'mountain' },
          { x1: 35.5, y1: 64.5, x2: 50, y2: 79, kind: 'valley' },
          { x1: 50, y1: 79, x2: 64.5, y2: 64.5, kind: 'valley' },
          { x1: 64.5, y1: 64.5, x2: 79, y2: 50, kind: 'mountain' },
          { x1: 39, y1: 10, x2: 50, y2: 21, kind: 'valley' },
          { x1: 61, y1: 10, x2: 50, y2: 21, kind: 'valley' },
          { x1: 39, y1: 90, x2: 50, y2: 79, kind: 'mountain' },
          { x1: 61, y1: 90, x2: 50, y2: 79, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '拉開帆船',
        badge: '完成',
        actionTitle: '拉開左右兩尖變成小帆船',
        prompt: '抓緊上方左右兩片小尖角，輕輕往兩側拉開，船身展開、中間的三角船帆就挺立起來囉！',
        introPill: '目標：經典立體小帆船出航囉！',
        mnemonic: '小提醒：整理一下船底，就能穩穩停在桌上乘風破浪 ✨',
        whyCard: '往兩側拉開時外層展開成船體，被夾在中央的三角形自然挺立成為船帆。',
        lookCue: '看左右兩側向外拉開的蜂蜜黃箭頭。',
        guideCue: '拉動進度拉桿或轉動畫面，看看搖晃的小帆船！',
        gentleRetryHint: '往兩邊輕輕一拉，三角船帆就會出現 ✨',
        cpLines: [
          { x1: 21, y1: 50, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 79, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 21, x2: 79, y2: 21, kind: 'existing' },
          { x1: 21, y1: 79, x2: 79, y2: 79, kind: 'existing' },
          { x1: 21, y1: 21, x2: 32, y2: 10, kind: 'existing' },
          { x1: 79, y1: 21, x2: 68, y2: 10, kind: 'existing' },
          { x1: 21, y1: 79, x2: 32, y2: 90, kind: 'existing' },
          { x1: 79, y1: 79, x2: 68, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 21, kind: 'existing' },
          { x1: 50, y1: 21, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 79, kind: 'existing' },
          { x1: 50, y1: 79, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 50, x2: 35.5, y2: 35.5, kind: 'existing' },
          { x1: 35.5, y1: 35.5, x2: 50, y2: 21, kind: 'existing' },
          { x1: 50, y1: 21, x2: 64.5, y2: 35.5, kind: 'existing' },
          { x1: 64.5, y1: 35.5, x2: 79, y2: 50, kind: 'existing' },
          { x1: 21, y1: 50, x2: 35.5, y2: 64.5, kind: 'existing' },
          { x1: 35.5, y1: 64.5, x2: 50, y2: 79, kind: 'existing' },
          { x1: 50, y1: 79, x2: 64.5, y2: 64.5, kind: 'existing' },
          { x1: 64.5, y1: 64.5, x2: 79, y2: 50, kind: 'existing' },
          { x1: 39, y1: 10, x2: 50, y2: 21, kind: 'existing' },
          { x1: 61, y1: 10, x2: 50, y2: 21, kind: 'existing' },
          { x1: 39, y1: 90, x2: 50, y2: 79, kind: 'existing' },
          { x1: 61, y1: 90, x2: 50, y2: 79, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 5. 武士頭盔 (Medium · 1 sheet · 8 steps)
// ============================================================================
const KABUTO_DATA = buildStages([
  {
    id: 'kabuto-main',
    title: '武士頭盔（8 步完成）',
    shortTitle: '武士頭盔',
    summary: '運用對角基準線與雙角翻折，摺出威風又立體的經典頭盔。',
    holdPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    steps: [
      {
        chipLabel: '對角摺',
        badge: '谷折',
        actionTitle: '上角往下摺成倒三角',
        prompt: '菱形擺放、有色面朝下，把最上面的尖角往下摺到下角壓平。',
        introPill: '目標：平邊朝上的大倒三角形',
        mnemonic: '小提醒：平平的邊放在上面，尖角朝向自己！',
        whyCard: '倒三角形擺放能直接從上緣中央折出帥氣的雙角。',
        lookCue: '看中央橫向霧藍虛線。',
        guideCue: '把上尖角順著箭頭往下對齊下尖角。',
        gentleRetryHint: '上角拉到底邊尖角就可以囉 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'valley' },
        ],
      },
      {
        chipLabel: '摺成菱形',
        badge: '谷折',
        actionTitle: '左右上角往下摺到下尖',
        prompt: '把左右兩個上角沿著中央線往下對稱摺，會變成一個整齊的菱形。',
        introPill: '目標：左右兩邊尖端都在最下方',
        mnemonic: '小提醒：左邊折下來、右邊折下來，變成小鑽石！',
        whyCard: '兩片摺下的三角形正是後面頭盔前額帥氣的雙角原料。',
        lookCue: '看從頂邊中點斜向左右邊的霧藍虛線。',
        guideCue: '沿著兩條蜂蜜黃箭頭把左右角同時折下來。',
        gentleRetryHint: '兩邊角角都往下碰到最底尖喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'valley' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'mountain' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'valley' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '雙角上翻',
        badge: '谷折',
        actionTitle: '前面兩片下尖翻回頂點',
        prompt: '抓起最下方開口的兩片前層三角，各自往頂點摺上去。',
        introPill: '目標：兩片前層重新指向上方',
        mnemonic: '小提醒：雙尖往上翻，準備變出頭盔角！',
        whyCard: '原本向下的角再反折向上，可以產生足夠的雙層厚度撐住頭盔角。',
        lookCue: '看菱形兩側斜向頂點的霧藍虛線。',
        guideCue: '順著箭頭把底部兩片前層翻回最上方。',
        gentleRetryHint: '只抓前面那一層往上折就好 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'valley' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'valley' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '展開雙角',
        badge: '谷折',
        actionTitle: '兩片角往外斜翻展開',
        prompt: '把剛剛翻上去的兩片三角形，左右對稱地斜斜往外翻出帥氣弧度。',
        introPill: '目標：帥氣對稱的頭盔雙角！',
        mnemonic: '小提醒：兩邊角度一樣大，頭盔雙角超威風！',
        whyCard: '外斜摺的角度決定雙角的展幅，從 30° 到 45° 最穩定挺立。',
        lookCue: '看額頭兩側斜斜展開的霧藍虛線。',
        guideCue: '順著兩條箭頭把雙角往左右外斜方拉開壓平。',
        gentleRetryHint: '兩隻角對稱往外張開就對了 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'existing' },
          { x1: 26.3, y1: 90, x2: 30, y2: 70, kind: 'valley' },
          { x1: 10, y1: 73.7, x2: 30, y2: 70, kind: 'mountain' },
          { x1: 70, y1: 30, x2: 90, y2: 26.3, kind: 'valley' },
          { x1: 70, y1: 30, x2: 73.7, y2: 10, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '帽緣上折',
        badge: '谷折',
        actionTitle: '前層下尖往上摺留窄邊',
        prompt: '底下有兩層下尖角，先把前面那一層往上摺，尖端略高於底緣即可。',
        introPill: '目標：摺出頭盔寬版前帽簷',
        mnemonic: '小提醒：不要折到底，留一點空間更立體！',
        whyCard: '分段上折會形成厚實的護額眉線，增加帽體前緣的立體感。',
        lookCue: '看下半部橫向霧藍虛線。',
        guideCue: '沿著蜂蜜黃箭頭把前層底尖往上折。',
        gentleRetryHint: '輕輕往上推到中段位置 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'existing' },
          { x1: 26.3, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 10, y1: 73.7, x2: 30, y2: 70, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 26.3, kind: 'existing' },
          { x1: 70, y1: 30, x2: 73.7, y2: 10, kind: 'existing' },
          { x1: 10, y1: 40, x2: 40, y2: 10, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '再折護額',
        badge: '谷折',
        actionTitle: '帽簷下邊再往上一摺',
        prompt: '沿著剛才形成的下邊，再往上面翻折一次，變成帥氣的有色護額帶！',
        introPill: '目標：有色護額橫帶完成',
        mnemonic: '小提醒：再摺一次露出正面顏色，超好看！',
        whyCard: '二次上折同時藏起白邊並露出雙面色紙的正面色塊，層次更鮮明。',
        lookCue: '看護額帶下緣的霧藍虛線。',
        guideCue: '順著箭頭再把下緣往上翻折壓平。',
        gentleRetryHint: '把白色帽簷再對折一次上去喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'existing' },
          { x1: 26.3, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 10, y1: 73.7, x2: 30, y2: 70, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 26.3, kind: 'existing' },
          { x1: 70, y1: 30, x2: 73.7, y2: 10, kind: 'existing' },
          { x1: 10, y1: 40, x2: 40, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'valley' },
        ],
      },
      {
        chipLabel: '後片塞入',
        badge: '山折',
        actionTitle: '後方三角形往內反折',
        prompt: '從背面把後層下尖角往帽身內側山折塞進去收齊。',
        introPill: '目標：收齊後緣方便站立',
        mnemonic: '小提醒：把後面小尾巴摺進口袋裡收好！',
        whyCard: '把後片收進內部能固定帽子圓環，讓頭盔不容易鬆散打開。',
        lookCue: '看背面橫向的深陶紅山折點劃線。',
        guideCue: '沿著箭頭把後面三角形往上折入內側。',
        gentleRetryHint: '可以拖動畫面轉到背面看清楚怎麼塞喔 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'existing' },
          { x1: 26.3, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 10, y1: 73.7, x2: 30, y2: 70, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 26.3, kind: 'existing' },
          { x1: 70, y1: 30, x2: 73.7, y2: 10, kind: 'existing' },
          { x1: 10, y1: 40, x2: 40, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 60, y1: 90, x2: 90, y2: 60, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '撐開完成',
        badge: '完成',
        actionTitle: '輕輕撐開立體武士頭盔',
        prompt: '從底部輕輕撐開帽身，帥氣的立體武士頭盔完成囉！',
        introPill: '目標：帥氣武士頭盔完成囉！',
        mnemonic: '小提醒：用大張色紙摺的話，還能當派對造型帽 ✨',
        whyCard: '前雙層護額與內收後片構成圓拱頂部，能自然保持立體弧度。',
        lookCue: '轉動 3D 畫面欣賞頭盔雙角與立體帽身。',
        guideCue: '按「拍照收藏」幫頭盔留下一張紀念照吧！',
        gentleRetryHint: '輕輕撐開底部就會變立體囉 ✨',
        cpLines: [
          { x1: 10, y1: 90, x2: 90, y2: 10, kind: 'existing' },
          { x1: 50, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'existing' },
          { x1: 26.3, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 10, y1: 73.7, x2: 30, y2: 70, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 26.3, kind: 'existing' },
          { x1: 70, y1: 30, x2: 73.7, y2: 10, kind: 'existing' },
          { x1: 10, y1: 40, x2: 40, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 60, y1: 90, x2: 90, y2: 60, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 6. 經典千紙鶴 (Hard · 1 sheet · 6 stages, 20 steps)
// ============================================================================
const CRANE_WHY_BY_STAGE: string[] = [
  '橫、直、對角四條中線都交會於正方形中心，是後續「方型基本型」的對稱骨架。',
  '方型基本型屬於剛性摺紙，8 個等腰直角三角形在收合時面積與邊長皆保持不變。',
  '風箏形預摺會確定花瓣摺的 22.5° 折線比例（√2 − 1），讓長菱形準確對齊。',
  '花瓣摺把原本外露的四片邊緣向內收攏，正反對稱後形成上下開岔的鶴基本型。',
  '將下肢左右斜邊再次二等分內折，可大幅提高頸部與尾巴的細長比例與支撐力。',
  '內翻摺（Inside Reverse Fold）把紙層反折進夾層中，產生能立體挺起的角度。',
];

function getCraneCpLines(globalIndex: number): CreaseLine2D[] {
  const g = globalIndex;
  const LO = 26.6;
  const HI = 73.4;

  // S1-S2: orthogonal midlines (V on white-up in S1, S2, S5, S6; outer halves unfold in Bird Base S11/S13!)
  const lines: CreaseLine2D[] = [];
  if (g < 10) {
    lines.push({ x1: 10, y1: 50, x2: 90, y2: 50, kind: g === 0 || g === 4 || g === 5 ? 'valley' : 'existing' });
    if (g >= 1) lines.push({ x1: 50, y1: 10, x2: 50, y2: 90, kind: g === 1 || g === 4 || g === 5 ? 'valley' : 'existing' });
  } else if (g < 12) {
    // After Front Petal Fold (S11), left/bottom outer halves unfold to 0° ref
    lines.push(
      { x1: 10, y1: 50, x2: LO, y2: 50, kind: 'existing', isPrecreasedRef: true },
      { x1: LO, y1: 50, x2: 90, y2: 50, kind: 'existing' },
      { x1: 50, y1: 10, x2: 50, y2: HI, kind: 'existing' },
      { x1: 50, y1: HI, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true }
    );
  } else {
    // After Back Petal Fold (S13), all 4 outer half-midlines are unfolded refs; inner cross stays folded V
    lines.push(
      { x1: 10, y1: 50, x2: LO, y2: 50, kind: 'existing', isPrecreasedRef: true },
      { x1: LO, y1: 50, x2: HI, y2: 50, kind: 'existing' },
      { x1: HI, y1: 50, x2: 90, y2: 50, kind: 'existing', isPrecreasedRef: true },
      { x1: 50, y1: 10, x2: 50, y2: LO, kind: 'existing', isPrecreasedRef: true },
      { x1: 50, y1: LO, x2: 50, y2: HI, kind: 'existing' },
      { x1: 50, y1: HI, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true }
    );
  }
  if (g <= 2) return lines;

  // S4 (g===3): diagonals pre-creased on orange side = [M] on white-side-up reference
  // S5-S6 (g===4,5): Square Base collapse keeps A-C [M] while B-D unfolds to 0° ref
  const dAC: CreaseLine2D['kind'] = g === 3 || g === 4 || g === 5 ? 'mountain' : 'existing';
  const dBD: CreaseLine2D['kind'] = g === 3 ? 'mountain' : 'existing';
  if (g < 16) {
    lines.push({ x1: 10, y1: 10, x2: 90, y2: 90, kind: dAC });
  } else {
    lines.push(
      { x1: 10, y1: 10, x2: 30.5, y2: 30.5, kind: g === 17 ? 'valley' : 'existing' },
      { x1: 30.5, y1: 30.5, x2: 69.5, y2: 69.5, kind: 'existing' }
    );
    if (g >= 18) {
      lines.push(
        { x1: 69.5, y1: 69.5, x2: 81.9, y2: 81.9, kind: 'existing' },
        { x1: 81.9, y1: 81.9, x2: 90, y2: 90, kind: g === 18 ? 'mountain' : 'existing' }
      );
    } else {
      lines.push({ x1: 69.5, y1: 69.5, x2: 90, y2: 90, kind: g === 16 ? 'valley' : 'existing' });
    }
  }
  lines.push({ x1: 90, y1: 10, x2: 10, y2: 90, kind: dBD, isPrecreasedRef: true });
  if (g <= 5) return lines;

  // Front & Back Petal Folds (white-side-up signs; NO ghost (LO,50)-(50,LO) or (HI,50)-(50,HI))
  if (g === 6) {
    lines.push({ x1: 10, y1: 90, x2: 50, y2: HI, kind: 'mountain' });
  } else if (g === 7) {
    lines.push(
      { x1: 10, y1: 90, x2: 50, y2: HI, kind: 'existing' },
      { x1: 10, y1: 90, x2: LO, y2: 50, kind: 'mountain' }
    );
  } else if (g === 8 || g === 9) {
    lines.push(
      { x1: 10, y1: 90, x2: 50, y2: HI, kind: 'existing' },
      { x1: 10, y1: 90, x2: LO, y2: 50, kind: 'existing' },
      { x1: LO, y1: 50, x2: 50, y2: HI, kind: g === 8 ? 'mountain' : 'existing' }
    );
  } else if (g === 10 || g === 11) {
    const kv: CreaseLine2D['kind'] = g === 10 ? 'valley' : 'existing';
    const km: CreaseLine2D['kind'] = g === 10 ? 'mountain' : 'existing';
    lines.push(
      { x1: 10, y1: 90, x2: 50, y2: HI, kind: kv },
      { x1: 10, y1: 90, x2: LO, y2: 50, kind: kv },
      { x1: LO, y1: 50, x2: 50, y2: HI, kind: km },
      { x1: 10, y1: 10, x2: LO, y2: 50, kind: kv },
      { x1: 90, y1: 90, x2: 50, y2: HI, kind: kv }
    );
  } else if (g >= 12) {
    const kv: CreaseLine2D['kind'] = g === 12 ? 'valley' : 'existing';
    const km: CreaseLine2D['kind'] = g === 12 ? 'mountain' : 'existing';
    // Only the two real petal hinges: Wing B (50,LO)-(HI,50) and Wing D (50,HI)-(LO,50)
    lines.push(
      { x1: 50, y1: LO, x2: HI, y2: 50, kind: g === 19 ? 'valley' : km, ...(g === 19 ? { is3DFold: true } : {}) },
      { x1: 50, y1: HI, x2: LO, y2: 50, kind: g === 19 ? 'valley' : 'existing', ...(g === 19 ? { is3DFold: true } : {}) },
      { x1: 10, y1: 10, x2: LO, y2: 50, kind: 'existing' },
      { x1: 10, y1: 10, x2: 50, y2: LO, kind: kv },
      { x1: 90, y1: 10, x2: 50, y2: LO, kind: kv },
      { x1: 90, y1: 10, x2: HI, y2: 50, kind: kv },
      { x1: 90, y1: 90, x2: HI, y2: 50, kind: kv },
      { x1: 90, y1: 90, x2: 50, y2: HI, kind: 'existing' },
      { x1: 10, y1: 90, x2: 50, y2: HI, kind: 'existing' },
      { x1: 10, y1: 90, x2: LO, y2: 50, kind: 'existing' }
    );
  }

  // S14 (g>=13): narrowing loops on Wing D side for legs A=(10,10) & C=(90,90)
  if (g >= 13) {
    const v: CreaseLine2D['kind'] = g === 13 ? 'valley' : 'existing';
    const m: CreaseLine2D['kind'] = g === 13 ? 'mountain' : 'existing';
    lines.push(
      // Leg A (D-side)
      { x1: 10, y1: 10, x2: 36.7, y2: 50, kind: v },
      { x1: 36.7, y1: 50, x2: 32.7, y2: 56.1, kind: m },
      { x1: 32.7, y1: 56.1, x2: 20.8, y2: 64.0, kind: v },
      { x1: 20.8, y1: 64.0, x2: 10, y2: 10, kind: m },
      // Leg C (D-side)
      { x1: 90, y1: 90, x2: 50, y2: 63.3, kind: v },
      { x1: 50, y1: 63.3, x2: 43.9, y2: 67.3, kind: m },
      { x1: 43.9, y1: 67.3, x2: 36.0, y2: 79.2, kind: v },
      { x1: 36.0, y1: 79.2, x2: 90, y2: 90, kind: m }
    );
  }

  // S16 (g>=15): narrowing loops on Wing B side for legs A=(10,10) & C=(90,90)
  if (g >= 15) {
    const v: CreaseLine2D['kind'] = g === 15 ? 'valley' : 'existing';
    const m: CreaseLine2D['kind'] = g === 15 ? 'mountain' : 'existing';
    lines.push(
      // Leg A (B-side)
      { x1: 10, y1: 10, x2: 50, y2: 36.7, kind: v },
      { x1: 50, y1: 36.7, x2: 56.1, y2: 32.7, kind: m },
      { x1: 56.1, y1: 32.7, x2: 64.0, y2: 20.8, kind: v },
      { x1: 64.0, y1: 20.8, x2: 10, y2: 10, kind: m },
      // Leg C (B-side)
      { x1: 90, y1: 90, x2: 63.3, y2: 50, kind: v },
      { x1: 63.3, y1: 50, x2: 67.3, y2: 43.9, kind: m },
      { x1: 67.3, y1: 43.9, x2: 79.2, y2: 36.0, kind: v },
      { x1: 79.2, y1: 36.0, x2: 90, y2: 90, kind: m }
    );
  }

  // Helper for exact 8-segment inside-reverse fold zig-zag
  const pushZig = (pts: [number, number][], active: boolean, startV: boolean) => {
    const polarities = [0, 1, 0, 1, 1, 0, 1, 0];
    for (let i = 0; i < 8; i++) {
      const isV = startV ? polarities[i] === 0 : polarities[i] === 1;
      lines.push({
        x1: pts[i][0],
        y1: pts[i][1],
        x2: pts[i + 1][0],
        y2: pts[i + 1][1],
        kind: active ? (isV ? 'valley' : 'mountain') : 'existing',
      });
    }
  };

  // S17 (g>=16): Neck inside-reverse fold on leg C=(90,90)
  if (g >= 16) {
    pushZig(
      [
        [61, 90],
        [63.8, 84.8],
        [63.2, 78.9],
        [67.8, 75.1],
        [69.5, 69.5],
        [75.1, 67.8],
        [78.9, 63.2],
        [84.8, 63.8],
        [90, 61],
      ],
      g === 16,
      true
    );
  }

  // S18 (g>=17): Tail inside-reverse fold on leg A=(10,10)
  if (g >= 17) {
    pushZig(
      [
        [39, 10],
        [36.2, 15.2],
        [36.8, 21.1],
        [32.2, 24.9],
        [30.5, 30.5],
        [24.9, 32.2],
        [21.1, 36.8],
        [15.2, 36.2],
        [10, 39],
      ],
      g === 17,
      true
    );
  }

  // S19 (g>=18): Head inside-reverse fold on tip of leg C=(90,90)
  if (g >= 18) {
    pushZig(
      [
        [78.5, 90],
        [79.9, 88.0],
        [79.4, 85.6],
        [81.4, 84.3],
        [81.9, 81.9],
        [84.3, 81.4],
        [85.6, 79.4],
        [88.0, 79.9],
        [90, 78.5],
      ],
      g === 18,
      false
    );
  }

  return lines;
}

const UNIFIED_CRANE_STAGES: UnifiedStage[] = CRANE_STAGES.map((st, sIdx) => ({
  id: st.id,
  index: st.index,
  title: st.title,
  shortTitle: st.shortTitle,
  summary: st.summary,
  holdPill: st.holdPill,
  stepStart: st.stepStart,
  steps: st.steps.map((s) => ({
    globalIndex: s.globalIndex,
    stageIndex: s.stageIndex,
    localIndex: s.localIndex,
    chipLabel: s.chipLabel,
    badge: s.badge.replace('摺', '折'),
    actionTitle: s.actionTitle,
    prompt: `${s.actionSubtitle}（${s.badge.replace('摺', '折')}）。`,
    introPill: s.introPill.replace(/^🎯\s*/, '').replace(/綠虛線/g, '霧藍虛線'),
    mnemonic: s.mnemonic.replace(/^口訣：/, '小提醒：'),
    whyCard: CRANE_WHY_BY_STAGE[sIdx] || CRANE_WHY_BY_STAGE[0],
    lookCue: s.lookCue.replace(/^👀\s*/, '').replace(/藍色虛線/g, '霧藍虛線'),
    guideCue: s.guideCue
      .replace(/^🧭\s*/, '')
      .replace(/藍色箭頭/g, '蜂蜜黃箭頭')
      .replace(/藍色虛線/g, '霧藍虛線'),
    gentleRetryHint: '沒關係，輕輕往蜂蜜黃箭頭方向拉試試看 ✨',
    cpLines: getCraneCpLines(s.globalIndex),
  })),
}));

const UNIFIED_CRANE_STEPS: UnifiedStep[] = UNIFIED_CRANE_STAGES.flatMap((s) => s.steps);

// ============================================================================
// 7. 雙色忍者飛鏢 (Modular · 2 sheets · 2 stages, 7 steps)
// ============================================================================
const SHURIKEN_DATA = buildStages([
  {
    id: 'shuriken-units',
    title: '第一段：摺兩片互鎖零件',
    shortTitle: '摺零件',
    summary: '準備兩張 15×15 cm 不同顏色的色紙，摺出左右對稱的 Z 字形零件。',
    holdPill: '紙材：2 張 15×15 cm 色紙・皆有色面朝下（建議雙色搭配）',
    steps: [
      {
        chipLabel: '對摺長條',
        badge: '谷折',
        actionTitle: '兩張色紙各自對摺成長條',
        prompt: '拿出兩張不同顏色的色紙，皆有色面朝下，分別左右對摺再對摺，做成兩條細長紙條。',
        introPill: '目標：兩張色紙各摺成寬度相同的長條',
        mnemonic: '小提醒：兩張紙條要摺得一樣寬，組起來才會緊密！',
        whyCard: '多張組合摺紙的第一原則是「單元尺寸一致」，讓接縫能夠緊緊咬合。',
        lookCue: '看兩條直向霧藍虛線，兩張色紙一起動手摺。',
        guideCue: '把右半邊往左摺齊左邊緣壓平。',
        gentleRetryHint: '可以先把一張摺好，再照著摺第二張 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '找中點線',
        badge: '預摺',
        actionTitle: '兩條長紙各自上下對折壓痕',
        prompt: '把兩條長紙上下對折壓出中間橫線，再輕輕展開。',
        introPill: '目標：標出兩條紙條的正中間線',
        mnemonic: '小提醒：摺一下再打開，中間就有參考線囉！',
        whyCard: '中心橫線能確保之後的兩隻手臂方向剛好彼此反轉 180°。',
        lookCue: '看兩條紙條正中央的霧藍橫線。',
        guideCue: '上下對齊壓出清楚的中線後展開。',
        gentleRetryHint: '輕輕壓一下折痕，打開就能看清楚囉 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'mountain' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'valley' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'mountain' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'valley' },
        ],
      },
      {
        chipLabel: '摺相反臂',
        badge: '谷折',
        actionTitle: '兩條各自摺成鏡像 Z 形',
        prompt: '第一張上半往右、下半往左折；第二張剛好相反，上半往左、下半往右折！',
        introPill: '目標：兩張摺成互為鏡像的形狀',
        mnemonic: '小提醒：一張向左彎、一張向右彎，像在照鏡子！',
        whyCard: '這是最關鍵的一步：只有互為鏡像的 Z 字零件才能十字交錯扣住。',
        lookCue: '比較左右兩張不同顏色紙條的方向箭頭。',
        guideCue: '沿著各自箭頭把兩端直角往相反方向摺出去。',
        gentleRetryHint: '把兩張排在桌上對比，長得剛好相反就對囉 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'mountain' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'valley' },
          { x1: 50, y1: 30, x2: 70, y2: 50, kind: 'mountain' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'valley' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'mountain' },
          { x1: 30, y1: 70, x2: 50, y2: 50, kind: 'valley' },
          { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'mountain' },
          { x1: 70, y1: 70, x2: 90, y2: 50, kind: 'valley' },
          { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'valley' },
          { x1: 30, y1: 30, x2: 50, y2: 10, kind: 'mountain' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'valley' },
          { x1: 70, y1: 30, x2: 90, y2: 10, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '斜角折尖',
        badge: '谷折',
        actionTitle: '把四個尾巴都折成尖刀角',
        prompt: '可視需要先把兩張零件翻面方便觀察，再把上下各突出的長條沿斜線折出銳利的三角形刀刃。',
        introPill: '目標：完成四個尖尖飛鏢刀刃',
        mnemonic: '小提醒：尖角對準直邊，每個刀尖都會一樣利落！',
        whyCard: '斜折 45° 會把長方形端點收成等腰直角三角形，剛好卡進中央正方形口袋。',
        lookCue: '看兩片零件上方的霧藍斜折線。',
        guideCue: '順著箭頭把上下兩端的角斜斜摺起來。',
        gentleRetryHint: '慢一點把斜邊壓平，角就會很漂亮 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 20, y2: 20, kind: 'valley' },
          { x1: 20, y1: 20, x2: 30, y2: 10, kind: 'mountain' },
          { x1: 30, y1: 10, x2: 40, y2: 20, kind: 'valley' },
          { x1: 40, y1: 20, x2: 50, y2: 30, kind: 'mountain' },
          { x1: 50, y1: 30, x2: 60, y2: 20, kind: 'valley' },
          { x1: 60, y1: 20, x2: 70, y2: 10, kind: 'mountain' },
          { x1: 70, y1: 10, x2: 80, y2: 20, kind: 'valley' },
          { x1: 80, y1: 20, x2: 90, y2: 30, kind: 'mountain' },
          { x1: 10, y1: 90, x2: 30, y2: 70, kind: 'valley' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 90, x2: 70, y2: 70, kind: 'valley' },
          { x1: 70, y1: 70, x2: 90, y2: 90, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '摺成Z塊',
        badge: '谷折',
        actionTitle: '把兩個尖角往中央方塊摺',
        prompt: '把每片零件的尖角往中心正方形摺進去壓出折痕，兩組零件都準備好囉！',
        introPill: '目標：兩片立體雙色零件準備完畢',
        mnemonic: '小提醒：先預壓一下，等等插口袋會超順手！',
        whyCard: '預先折過三角舌片，組裝時可以輕鬆滑入另一片零件的口袋內。',
        lookCue: '看中央正方形旁的斜向霧藍折線。',
        guideCue: '把上下尖角各自往中間摺壓一下。',
        gentleRetryHint: '壓好兩個零件就準備進組裝段囉 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 20, y2: 20, kind: 'existing' },
          { x1: 20, y1: 20, x2: 30, y2: 10, kind: 'existing' },
          { x1: 30, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 40, y1: 20, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 60, y2: 20, kind: 'existing' },
          { x1: 60, y1: 20, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 80, y2: 20, kind: 'existing' },
          { x1: 80, y1: 20, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 90, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 30, kind: 'valley' },
          { x1: 30, y1: 30, x2: 50, y2: 30, kind: 'mountain' },
          { x1: 50, y1: 30, x2: 70, y2: 30, kind: 'valley' },
          { x1: 70, y1: 30, x2: 90, y2: 30, kind: 'mountain' },
          { x1: 10, y1: 70, x2: 30, y2: 70, kind: 'valley' },
          { x1: 30, y1: 70, x2: 50, y2: 70, kind: 'mountain' },
          { x1: 50, y1: 70, x2: 70, y2: 70, kind: 'valley' },
          { x1: 70, y1: 70, x2: 90, y2: 70, kind: 'mountain' },
        ],
      },
    ],
  },
  {
    id: 'shuriken-assemble',
    title: '第二段：十字交錯嵌合',
    shortTitle: '十字組裝',
    summary: '不用一滴膠水，把兩片互鎖零件插進對方的口袋裡！',
    holdPill: '紙材：2 片剛才摺好的互鎖零件',
    steps: [
      {
        chipLabel: '十字疊合',
        badge: '組裝',
        actionTitle: '把兩片零件轉成十字疊好',
        prompt: '一張平放、另一張轉 90° 疊在上面，把兩片三角舌片塞進下方口袋。',
        introPill: '目標：十字對齊插入第一面口袋',
        mnemonic: '小提醒：一片直放、一片橫放，角角滑進口袋裡！',
        whyCard: '正交（90°）交錯讓兩張紙的摩擦力互相牽制，形成免膠水結構。',
        lookCue: '看兩片不同顏色的零件往中心靠攏的箭頭。',
        guideCue: '拖動拉桿觀看兩片零件怎麼合成十字星。',
        gentleRetryHint: '先塞一邊，再把另一邊輕輕推進去 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 20, y2: 20, kind: 'existing' },
          { x1: 20, y1: 20, x2: 30, y2: 10, kind: 'existing' },
          { x1: 30, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 40, y1: 20, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 60, y2: 20, kind: 'existing' },
          { x1: 60, y1: 20, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 80, y2: 20, kind: 'existing' },
          { x1: 80, y1: 20, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 90, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
      {
        chipLabel: '翻面鎖緊',
        badge: '完成',
        actionTitle: '翻面塞進另外兩個口袋',
        prompt: '翻到背面，把最後兩片三角舌片也塞進中間口袋，雙色飛鏢完成啦！',
        introPill: '目標：雙色忍者飛鏢完成囉！',
        mnemonic: '小提醒：記得安全玩耍，在桌上輕輕轉給大家看 ✨',
        whyCard: '正反共 4 片互鎖舌片全部壓緊後，即使旋轉也不會散開。',
        lookCue: '欣賞正反雙色交織的中心方塊。',
        guideCue: '轉動 3D 畫面看看旋轉中的雙色飛鏢吧！',
        gentleRetryHint: '四片尖角都塞進口袋就超牢靠 ✨',
        cpLines: [
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 50, kind: 'existing' },
          { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 10, kind: 'existing' },
          { x1: 10, y1: 30, x2: 20, y2: 20, kind: 'existing' },
          { x1: 20, y1: 20, x2: 30, y2: 10, kind: 'existing' },
          { x1: 30, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 40, y1: 20, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 60, y2: 20, kind: 'existing' },
          { x1: 60, y1: 20, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 80, y2: 20, kind: 'existing' },
          { x1: 80, y1: 20, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 90, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 90, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 30, kind: 'existing' },
          { x1: 30, y1: 30, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 70, y1: 30, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 70, kind: 'existing' },
          { x1: 30, y1: 70, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 70, kind: 'existing' },
          { x1: 70, y1: 70, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 8. 索諾貝六色立體方塊 (Modular · 6 sheets · 2 stages, 8 steps)
// ============================================================================
const SONOBE_DATA = buildStages([
  {
    id: 'sonobe-unit',
    title: '第一段：摺出單片索諾貝零件',
    shortTitle: '單片零件',
    summary: '學習最經典的幾何多面體模組，同樣做法重複摺 6 片（3 種顏色各 2 片）。',
    holdPill: '紙材：6 張 7.5×7.5 cm 色紙（3 色各 2 張）・有色面朝下',
    steps: [
      {
        chipLabel: '對門摺',
        badge: '谷折',
        actionTitle: '左右兩邊往中間線對摺',
        prompt: '有色面朝下，先對摺找出中線，再把左右兩邊往中間線摺齊，像兩扇小門。',
        introPill: '目標：左右兩邊對稱靠在中央線',
        mnemonic: '小提醒：開兩扇門再關起來，折成細細長方形！',
        whyCard: '對門摺把正方形寬度切成四等分，為後面口袋與插舌預留精準寬度。',
        lookCue: '看左右各一條垂直的霧藍虛線。',
        guideCue: '順著兩條箭頭同時往中心線對摺。',
        gentleRetryHint: '讓左右兩邊緊挨中線不重疊就好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'valley' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '對角小折',
        badge: '谷折',
        actionTitle: '左上角與右下角往內折 45°',
        prompt: '只折對角兩個角：左上角往內折成小三角，右下角也往內折成小三角。',
        introPill: '目標：左上與右下成對角三角形',
        mnemonic: '小提醒：左邊折上面、右邊折下面，兩邊斜斜對應！',
        whyCard: '這兩個 45° 小折會成為組裝後立方體每一個面的漂亮對角縫線。',
        lookCue: '看左上角與右下角的兩條 45° 霧藍斜線。',
        guideCue: '沿著箭頭把對角兩個小三角往內折齊。',
        gentleRetryHint: '注意方向喔：是左上和右下兩個對角 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'valley' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'valley' },
        ],
      },
      {
        chipLabel: '翻成平行',
        badge: '谷折',
        actionTitle: '把左右翼摺進夾層變平行四邊形',
        prompt: '把兩邊突出的門板往中間斜角裡壓好，形成中間方形、兩側尖翼的平行四邊形。',
        introPill: '目標：形成斜翼平行四邊形模組',
        mnemonic: '小提醒：中間像正方形，兩邊各長出一隻小尖翅！',
        whyCard: '斜邊剛好夾進紙層中，讓單片模組就算還沒組裝也不容易攤開。',
        lookCue: '看中間正方形的兩條垂直邊與斜角。',
        guideCue: '沿著箭頭將兩側斜翼往中間壓齊。',
        gentleRetryHint: '壓清楚中間正方形的四條邊線 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'valley' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'mountain' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'valley' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '摺雙尖翼',
        badge: '山折',
        actionTitle: '把左右尖翅翻起垂直 90°',
        prompt: '先翻到平滑的有色背面，再沿著中央正方形的兩邊，把兩隻尖尖的插舌往後山折翻起 90°。',
        introPill: '目標：一片正方形面＋兩支插舌完成',
        mnemonic: '小提醒：正方形是牆壁，兩隻小翅膀是插頭！',
        whyCard: '90° 立起的兩片插舌，剛好負責扣進旁邊那兩片立方體面的口袋裡。',
        lookCue: '先看翻面箭頭，再看兩條深陶紅山折線。',
        guideCue: '把左右兩個三角插舌輕輕折起來成直角。',
        gentleRetryHint: '不用壓死，站直直的比較好插口袋 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'valley' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'mountain' },
          { x1: 50, y1: 30, x2: 70, y2: 10, kind: 'valley' },
          { x1: 70, y1: 10, x2: 90, y2: 30, kind: 'mountain' },
          { x1: 10, y1: 70, x2: 30, y2: 90, kind: 'mountain' },
          { x1: 30, y1: 90, x2: 50, y2: 70, kind: 'valley' },
          { x1: 50, y1: 70, x2: 70, y2: 50, kind: 'mountain' },
          { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'valley' },
        ],
      },
      {
        chipLabel: '集齊6片',
        badge: '準備',
        actionTitle: '同樣步驟重複摺滿 6 片零件',
        prompt: '把剛剛的步驟再重複 5 次！一共準備好 6 片一樣大小的索諾貝零件（可搭 3 種顏色）。',
        introPill: '目標：6 片 3 色模組全部就緒！',
        mnemonic: '小提醒：同一個顏色各摺兩片，對面同色超漂亮！',
        whyCard: '立方體有 6 個面，每組相對的兩面配同一顏色，就能得到經典三色立體方塊。',
        lookCue: '畫面一次展示了 6 片排排站好的三色零件。',
        guideCue: '6 片都折好了就按「下一步」開始組裝囉！',
        gentleRetryHint: '一次一片摺滿 6 片，每片方向要一樣喔 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 90, kind: 'existing' },
          { x1: 30, y1: 90, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
    ],
  },
  {
    id: 'sonobe-assemble',
    title: '第二段：六片組裝成立體方塊',
    shortTitle: '組裝方塊',
    summary: '把「插舌插進口袋」，一片接一片扣出不用膠水的彩色立方體！',
    holdPill: '紙材：6 片已完成的索諾貝零件',
    steps: [
      {
        chipLabel: '三片搭角',
        badge: '組裝',
        actionTitle: '先拿 3 種顏色扣出一個角落',
        prompt: '把第一片的插舌滑進第二片口袋，再把第三片互相扣住，形成立體直角！',
        introPill: '目標：3 片零件互鎖成一個正方體角',
        mnemonic: '小提醒：尖尖插頭滑進對角口袋，像蓋小房子！',
        whyCard: '每一面都有 2 個口袋和 2 支插舌，三片互鎖剛好穩固決定一個直角頂點。',
        lookCue: '看畫面中 3 種不同顏色的方塊面靠攏組合成角。',
        guideCue: '拖動拉桿或轉動角度，看清楚 3 片怎麼直角咬合。',
        gentleRetryHint: '先固定一個角，後面 3 片就會超簡單 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 90, kind: 'existing' },
          { x1: 30, y1: 90, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
      {
        chipLabel: '圍出五面',
        badge: '組裝',
        actionTitle: '依序加上第 4、第 5 片圍成盒子',
        prompt: '繼續把剩下兩側與底部零件的插舌互相滑入口袋，圍成缺蓋子的小紙盒。',
        introPill: '目標：5 面互相扣緊成無蓋方盒',
        mnemonic: '小提醒：對面用同一種顏色，看起來超有設計感！',
        whyCard: '前五片圍起來後，盒體已經具備完整的幾何強度。',
        lookCue: '轉動 3D 畫面檢視盒子的左右與底部接縫。',
        guideCue: '慢慢把第 4 與第 5 片都插緊。',
        gentleRetryHint: '輕扶住盒子側面再推插舌會更穩 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 90, kind: 'existing' },
          { x1: 30, y1: 90, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
      {
        chipLabel: '蓋上完成',
        badge: '完成',
        actionTitle: '蓋上第 6 片扣緊六色方塊',
        prompt: '最後把第 6 片蓋在頂部，把所有插舌依序塞入對應口袋，立方體完成囉！',
        introPill: '目標：索諾貝六色立體方塊完成囉！',
        mnemonic: '小提醒：每面都有斜斜的對角折痕，超有成就感 ✨',
        whyCard: '整個正方體共有 12 支插舌與 12 個口袋彼此拉住，完全不需膠帶！',
        lookCue: '從頂部觀察第 6 片蓋上鎖住整個立方體。',
        guideCue: '自由拖動旋轉欣賞六色立體方塊，並拍照收藏吧！',
        gentleRetryHint: '把最後一片小翅膀塞進去就大功告成 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 30, y1: 10, x2: 30, y2: 90, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 10, kind: 'existing' },
          { x1: 70, y1: 90, x2: 90, y2: 70, kind: 'existing' },
          { x1: 30, y1: 10, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'existing' },
          { x1: 30, y1: 50, x2: 70, y2: 90, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 50, kind: 'existing' },
          { x1: 10, y1: 30, x2: 30, y2: 50, kind: 'existing' },
          { x1: 30, y1: 50, x2: 50, y2: 30, kind: 'existing' },
          { x1: 50, y1: 30, x2: 70, y2: 10, kind: 'existing' },
          { x1: 70, y1: 10, x2: 90, y2: 30, kind: 'existing' },
          { x1: 10, y1: 70, x2: 30, y2: 90, kind: 'existing' },
          { x1: 30, y1: 90, x2: 50, y2: 70, kind: 'existing' },
          { x1: 50, y1: 70, x2: 70, y2: 50, kind: 'existing' },
          { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 9. 八片變形飛鏢環 (Modular · 8 sheets · 2 stages, 7 steps)
// ============================================================================
const MAGICSTAR_DATA = buildStages([
  {
    id: 'magicstar-units',
    title: '第一段：摺出 8 片滑動零件',
    shortTitle: '摺 8 片',
    summary: '準備兩色各 4 張 7.5×7.5 cm 色紙，一步一步摺出會滑動的平行四邊形單元。',
    holdPill: '紙材：8 張 7.5×7.5 cm 色紙（2 色各 4 張）・有色面朝下',
    steps: [
      {
        chipLabel: '屋頂折形',
        badge: '谷折',
        actionTitle: '壓出中線並將上兩角摺向中央',
        prompt: '有色面朝下，先找出垂直中線，再把左上角和右上角往下摺齊中央線，像一棟尖頂小房子。',
        introPill: '目標：對稱的小房子形狀',
        mnemonic: '小提醒：兩個屋頂角靠攏中間，下面保持平平正方形！',
        whyCard: '對稱的斜屋頂角度剛好 45°，串接成圓環時才會在 360° 完美閉合。',
        lookCue: '看左右兩條斜向中央的霧藍虛線。',
        guideCue: '順著兩條箭頭同時往中心線摺下來。',
        gentleRetryHint: '兩邊角角對準中線壓平就對了 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing', isPrecreasedRef: true },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'valley' },
        ],
      },
      {
        chipLabel: '左右對摺',
        badge: '谷折',
        actionTitle: '把小房子左右對摺成直角梯形',
        prompt: '保持小房子直立，把左半邊整個往右翻折蓋齊右半邊壓平，變成左邊直立、上邊斜斜的梯形！',
        introPill: '目標：摺出雙層直角梯形（斜屋頂在右上方）',
        mnemonic: '小提醒：把剛摺好的屋頂三角形包在裡面，外面是完整顏色！',
        whyCard: '先獨立做好左右對摺，就能清楚看見等一下要從哪裡撐開做內翻斜角。',
        lookCue: '看正中央垂直的霧藍虛線，左半邊會完整蓋住右半邊。',
        guideCue: '順著蜂蜜黃箭頭把左邊翻折到右邊邊緣。',
        gentleRetryHint: '可以拖動進度拉桿，反覆觀看左半邊蓋過去的動作 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
        ],
      },
      {
        chipLabel: '內翻斜角',
        badge: '內翻折',
        actionTitle: '撐開兩層紙，把下角往內反摺進去',
        prompt: '先把梯形的兩層紙輕輕打開露出白色夾層，再把左下直角沿著斜線往上推入夾層中壓平，做成平行四邊形！',
        introPill: '目標：把下方尖角收進白色夾層形成雙軌滑塊',
        mnemonic: '小提醒：先張開嘴巴露出白色裡面，再把尖角推進去合起來！',
        whyCard: '真正的內翻折（Inside Reverse Fold）會留出雙層凹槽軌道，讓下一片能滑動變形。',
        lookCue: '留意兩側下斜線改為霧藍谷折、下中線為深陶紅山折，先打開紙層再將尖角往內反摺。',
        guideCue: '拖動拉桿到中間，轉動畫面就能看清白色夾層和翻折方向！',
        gentleRetryHint: '不用急，先在斜線上壓好摺痕，再撐開推進去就會很順 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 10, y1: 90, x2: 50, y2: 50, kind: 'valley' },
          { x1: 90, y1: 90, x2: 50, y2: 50, kind: 'valley' },
        ],
      },
      {
        chipLabel: '備齊8片',
        badge: '準備',
        actionTitle: '重複摺出 8 片交錯雙色零件',
        prompt: '用同樣方法摺出 8 片平行四邊形滑塊！建議兩種顏色各 4 片，轉動時花紋最炫目。',
        introPill: '目標：8 片雙色零件圍成一圈準備串接！',
        mnemonic: '小提醒：每片都要留好打開的雙軌開口，顏色一深一淺最好看！',
        whyCard: '360° ÷ 8 = 45°，每兩片零件剛好相差 45° 旋轉角形成正八邊形環。',
        lookCue: '觀察畫面上排成一圈、兩色交錯的 8 片零件。',
        guideCue: '8 片都折好了就按「下一步」開始串接！',
        gentleRetryHint: '記得 8 片的大小與摺疊方向都要一樣喔 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 90, kind: 'existing' },
          { x1: 10, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 90, y1: 90, x2: 50, y2: 50, kind: 'existing' },
        ],
      },
    ],
  },
  {
    id: 'magicstar-assemble',
    title: '第二段：環形串接與變形',
    shortTitle: '串接變形',
    summary: '把尖角滑進前一片的雙軌開口裡，再反折兩個小尖角扣住滑動！',
    holdPill: '紙材：8 片剛才摺好的滑動零件',
    steps: [
      {
        chipLabel: '兩片串接',
        badge: '組裝',
        actionTitle: '第 2 片滑入軌道，再折入兩小角鎖住',
        prompt: '先把第 2 片平平滑進第 1 片的雙層軌道中，再把第 1 片右側突出的兩個小尖角往內折包住第 2 片！',
        introPill: '目標：掌握「先滑進夾層 → 再折角卡住」兩段手勢',
        mnemonic: '小提醒：滑進雙軌後，上下兩個小角各折進去才不會掉出來！',
        whyCard: '折角只包住邊緣而不夾死中軸，才能同時「勾住」又「自由來回滑動」。',
        lookCue: '動畫前半段展示第二色滑入夾層，後半段高亮顯示兩隻鎖角往內翻。',
        guideCue: '拖動拉桿到中間偏後，反覆看清楚兩個鎖角怎麼包進去。',
        gentleRetryHint: '不要壓太緊，稍微試拉看看能不能前後滑動 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 90, kind: 'existing' },
          { x1: 10, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 90, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 74, x2: 26, y2: 74, kind: 'valley' },
          { x1: 26, y1: 74, x2: 26, y2: 90, kind: 'mountain' },
          { x1: 74, y1: 74, x2: 90, y2: 74, kind: 'valley' },
          { x1: 74, y1: 74, x2: 74, y2: 90, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '接成圓環',
        badge: '組裝',
        actionTitle: '依序交錯配色接完 8 片成環',
        prompt: '一色接一色依序串起來，最後把第 8 片接回第 1 片的雙軌開口，圍成完整八邊環！',
        introPill: '目標：8 片首尾相連成活動圓環',
        mnemonic: '小提醒：顏色一深一淺輪流接，變身超好看！',
        whyCard: '閉合後 8 個接點會互相分擔應力，來回推拉數十次都不容易鬆脫。',
        lookCue: '觀察零件依序一塊塊扣合成完整八角環的動畫。',
        guideCue: '慢慢接完最後一個接頭，試著轉動看看。',
        gentleRetryHint: '第 8 片接第 1 片時稍微彎一下圓環會很好插 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 90, kind: 'existing' },
          { x1: 10, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 90, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 74, x2: 26, y2: 74, kind: 'existing' },
          { x1: 26, y1: 74, x2: 26, y2: 90, kind: 'existing' },
          { x1: 74, y1: 74, x2: 90, y2: 74, kind: 'existing' },
          { x1: 74, y1: 74, x2: 74, y2: 90, kind: 'existing' },
        ],
      },
      {
        chipLabel: '推拉變形',
        badge: '完成',
        actionTitle: '往中間輕推變身八角飛鏢！',
        prompt: '雙手握住圓環兩邊同時往中間輕推，圓環馬上變形出 8 個尖角飛鏢！拉開又變回圓環！',
        introPill: '目標：會變形的八片飛鏢環完成囉！',
        mnemonic: '小提醒：推一下變星星、拉一下變甜甜圈，超療癒 ✨',
        whyCard: '8 個連動平行四邊形構成單自由度機構，推兩邊就能同步帶動全圈變形。',
        lookCue: '觀察畫面上八角環與八芒星來回平滑變形的動態！',
        guideCue: '拖動下方進度拉桿，自由感受圓環 ⇄ 飛鏢的變形吧！',
        gentleRetryHint: '第一次推稍微轉一下讓接點順暢就超好拉 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 50, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 90, y2: 50, kind: 'existing' },
          { x1: 50, y1: 50, x2: 50, y2: 90, kind: 'existing' },
          { x1: 10, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 90, y1: 90, x2: 50, y2: 50, kind: 'existing' },
          { x1: 10, y1: 74, x2: 26, y2: 74, kind: 'existing' },
          { x1: 26, y1: 74, x2: 26, y2: 90, kind: 'existing' },
          { x1: 74, y1: 74, x2: 90, y2: 74, kind: 'existing' },
          { x1: 74, y1: 74, x2: 74, y2: 90, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 10. 經典飛鏢紙飛機 (Plane · A4 or Square · 6 steps, Easy)
// ============================================================================
const DART_PLANE_DATA = buildStages([
  {
    id: 'dart-plane-main',
    title: '經典飛鏢紙飛機（6 步完成）',
    shortTitle: '經典飛鏢機',
    summary: '最快上手的經典款！尖銳雙折機頭穿透空氣，用 A4 紙摺最好飛。',
    holdPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可（直放）',
    steps: [
      {
        chipLabel: '中線壓痕',
        badge: '預摺',
        actionTitle: '左右對折壓出中線後打開',
        prompt: '把 A4 紙直放（正反面皆可），左右長邊對齊壓出正中間折痕，再輕輕展開。',
        introPill: '目標：標出紙飛機正中央對稱中線',
        mnemonic: '小提醒：中線壓直壓清楚，飛機才會飛直線！',
        whyCard: '左右翼面積完全對稱，空氣阻力平衡就不會偏左或偏右。',
        lookCue: '看正中央直直的霧藍虛線。',
        guideCue: '右邊往左對折壓出折痕後再攤開。',
        gentleRetryHint: '對齊邊緣輕輕壓平中線就好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '機鼻三角',
        badge: '谷折',
        actionTitle: '左上與右上角往下摺齊中線',
        prompt: '把上面左右兩個角對稱往中間摺下來，兩條上邊緊靠中央線不重疊。',
        introPill: '目標：折出尖尖的三角形機鼻',
        mnemonic: '小提醒：兩個屋頂角並排站好，中間留一點點縫隙更好摺！',
        whyCard: '45° 斜折讓重心往機鼻集中，起飛時能穩穩朝前衝。',
        lookCue: '看左右兩條斜向頂點的霧藍虛線。',
        guideCue: '順著兩條箭頭同時往中線摺齊。',
        gentleRetryHint: '兩角齊平就會有帥氣的機頭喔 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '再折銳角',
        badge: '谷折',
        actionTitle: '左右斜邊再往中線摺細',
        prompt: '把剛才形成的左右斜邊，再一次對齊中央線往內摺，做成流線型銳利飛鏢頭！',
        introPill: '目標：尖尖的雙層流線飛鏢機頭',
        mnemonic: '小提醒：最尖的鼻子要小心對齊，不要折歪囉！',
        whyCard: '22.5° 窄角機頭能降低迎風阻力，同時增加前方紙層重量讓飛行更筆直。',
        lookCue: '看從頂點延伸向底部兩側的窄角霧藍虛線。',
        guideCue: '把左右兩側再往中央線緊緊收攏。',
        gentleRetryHint: '慢慢撫平機頭多層摺痕，飛起來更穩 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 80, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 79, y2: 80, kind: 'valley' },
          { x1: 21, y1: 22, x2: 50, y2: 10, kind: 'mountain' },
          { x1: 50, y1: 10, x2: 79, y2: 22, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '對摺機身',
        badge: '山折',
        actionTitle: '沿中線向後對摺出機身龍骨',
        prompt: '沿著中央線把整張紙向後山折對合，剛才摺的三角形會收在機身外側整齊對齊。',
        introPill: '目標：左右合起形成流線機身',
        mnemonic: '小提醒：兩邊機尾切齊，準備展開大翅膀！',
        whyCard: '山折龍骨讓所有紙層貼合在下緣，形成堅挺又好手握的投擲柄。',
        lookCue: '看正中央的深陶紅山折點劃線。',
        guideCue: '把左右兩半往後對折合起來。',
        gentleRetryHint: '稍微旋轉視角就能清楚看見機身龍骨 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 80, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 80, kind: 'existing' },
          { x1: 21, y1: 22, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 22, kind: 'existing' },
        ],
      },
      {
        chipLabel: '摺出雙翼',
        badge: '谷折',
        actionTitle: '左右機翼對齊底緣往下摺平',
        prompt: '分別把左右兩片機翼沿著機身下緣留一小段握柄高度，對稱往下翻摺壓平。',
        introPill: '目標：展開兩片寬度一致的三角形翅膀',
        mnemonic: '小提醒：翻到另一面照著同高度壓平，左右才對稱！',
        whyCard: '保留下方適當機身深度（龍骨），能在空中產生方向穩定力不亂翻滾。',
        lookCue: '看機身側邊的霧藍直線折痕。',
        guideCue: '兩片翅膀分別向外下方平平展開。',
        gentleRetryHint: '兩翼邊緣重疊齊平就超級帥 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 80, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 80, kind: 'existing' },
          { x1: 21, y1: 22, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 22, kind: 'existing' },
          { x1: 59, y1: 31.72, x2: 59, y2: 90, kind: 'valley' },
          { x1: 59, y1: 31.72, x2: 79, y2: 51.72, kind: 'mountain' },
          { x1: 71.75, y1: 19, x2: 79, y2: 19, kind: 'mountain' },
          { x1: 71.75, y1: 19, x2: 79, y2: 26.25, kind: 'valley' },
          { x1: 41, y1: 31.72, x2: 41, y2: 90, kind: 'valley' },
          { x1: 21, y1: 51.72, x2: 41, y2: 31.72, kind: 'mountain' },
          { x1: 21, y1: 19, x2: 28.25, y2: 19, kind: 'mountain' },
          { x1: 21, y1: 26.25, x2: 28.25, y2: 19, kind: 'valley' },
        ],
      },
      {
        chipLabel: '微調試飛',
        badge: '完成',
        actionTitle: '張開微上反角，準備起飛！',
        prompt: '把兩片機翼從正面看輕輕微調成淺淺的「Y 字上反角（約 10°）」，水平輕推出手吧！',
        introPill: '目標：經典飛鏢紙飛機完成囉！',
        mnemonic: '小提醒：微上反角最抗晃動，記得在空曠處安全試飛喔 ✨',
        whyCard: '當飛機輕微傾斜時，上反角讓低側機翼產生較大升力，自動幫飛機回正水平！',
        lookCue: '轉動 3D 視角看看機翼淡淡的 Y 字形角度。',
        guideCue: '試飛時保持機身水平、順勢往前輕推。',
        gentleRetryHint: '如果略微下栽，可以把機尾後緣輕輕往上扳一點點 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 80, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 80, kind: 'existing' },
          { x1: 21, y1: 22, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 22, kind: 'existing' },
          { x1: 59, y1: 31.72, x2: 59, y2: 90, kind: 'existing' },
          { x1: 59, y1: 31.72, x2: 79, y2: 51.72, kind: 'existing' },
          { x1: 71.75, y1: 19, x2: 79, y2: 19, kind: 'existing' },
          { x1: 71.75, y1: 19, x2: 79, y2: 26.25, kind: 'existing' },
          { x1: 41, y1: 31.72, x2: 41, y2: 90, kind: 'existing' },
          { x1: 21, y1: 51.72, x2: 41, y2: 31.72, kind: 'existing' },
          { x1: 21, y1: 19, x2: 28.25, y2: 19, kind: 'existing' },
          { x1: 21, y1: 26.25, x2: 28.25, y2: 19, kind: 'existing' },
        ],
      },
    ],
  },
]);

// ============================================================================
// 11. 垂直 360° 筋斗特技機 (Plane · A4 or Square · 7 steps, Medium)
// ============================================================================
const LOOP_PLANE_DATA = buildStages([
  {
    id: 'loop-plane-main',
    title: '垂直 360° 筋斗特技機（7 步完成）',
    shortTitle: '垂直筋斗機',
    summary: '寬機翼配重平頭加上翹尾舵，擲出就能劃出帥氣垂直 360° 大圓圈！',
    holdPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    steps: [
      {
        chipLabel: '中線壓痕',
        badge: '預摺',
        actionTitle: '左右對折壓出中心直線後打開',
        prompt: 'A4 紙直放（正反面皆可），左右對齊折出垂直中線再展開。',
        introPill: '目標：標出垂直對稱中線',
        mnemonic: '小提醒：中心線筆直，翻筋斗才不會歪掉喔！',
        whyCard: '對稱軸決定垂直翻轉時是否能沿著同一個鉛直平面繞圈。',
        lookCue: '看中央直向霧藍虛線。',
        guideCue: '右邊往左對折壓平後打開。',
        gentleRetryHint: '輕壓中線讓摺痕清楚就好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '機鼻三角',
        badge: '谷折',
        actionTitle: '左上與右上角往下摺齊中線',
        prompt: '把左上角和右上角斜摺下來靠齊中心線，形成尖頂小屋形狀。',
        introPill: '目標：摺出對稱三角形前翼',
        mnemonic: '小提醒：兩邊斜邊靠緊緊，保持左右一樣長！',
        whyCard: '先把紙張上端質量集中並摺出厚實的三角結構。',
        lookCue: '看上方兩條 45° 霧藍虛線。',
        guideCue: '把左右上角同時往中線摺齊。',
        gentleRetryHint: '頂端尖點對準中線壓平 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '折下機鼻',
        badge: '谷折',
        actionTitle: '把整個上三角往下反摺配重',
        prompt: '抓起最上面的尖角，沿著水平線整個往下摺到底端，變成平頭信封形狀！',
        introPill: '目標：做出重重的平頭滑翔機鼻',
        mnemonic: '小提醒：機頭重一點，翻到最高點才不會失速！',
        whyCard: '平頭雙摺把重心往前拉，搭配大機翼與尾舵就能漂亮完成 360° 迴圈。',
        lookCue: '看橫向霧藍虛線與下方目標三角。',
        guideCue: '把上方尖角沿箭頭整個往下摺平。',
        gentleRetryHint: '對齊正中央垂直線往下拉壓平 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '鎖住機頭',
        badge: '谷折',
        actionTitle: '左右角保留平頭斜摺，並上翻小三角鎖住',
        prompt: '把左上、右上角往下斜摺交於中央下方（最前面保留一段平頭寬度），底部會露出小三角形，再把小三角往上折蓋住固定！',
        introPill: '目標：雙重鎖定的穩固特技機鼻',
        mnemonic: '小提醒：小三角形像皮帶扣一樣，把兩邊牢牢卡住！',
        whyCard: '鼻端卡榫讓機頭在翻筋斗高速轉彎時絕不會張開散掉。',
        lookCue: '前半段看左右斜折，後半段看小三角往上扣住。',
        guideCue: '慢慢拖動進度拉桿，看清楚最後往上鎖住的小三角。',
        gentleRetryHint: '折完用力壓平，鎖得更穩 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'valley' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'mountain' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'valley' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'valley' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'mountain' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'valley' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'mountain' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'valley' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'valley' },
        ],
      },
      {
        chipLabel: '對摺機身',
        badge: '山折',
        actionTitle: '沿中線向後對摺出寬厚機身',
        prompt: '沿著中央線向後對摺，把平頭機頭收在兩側，做成堅挺寬闊的滑翔機身。',
        introPill: '目標：平頭高升力機身完成',
        mnemonic: '小提醒：機身厚實，翻轉力量才夠集中！',
        whyCard: '集中於中軸下方的紙層厚度，帶來絕佳的抗扭轉剛性。',
        lookCue: '看正中央深陶紅山折線。',
        guideCue: '左右兩半向後摺合壓平。',
        gentleRetryHint: '稍微壓實機鼻處的多層摺痕喔 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'valley' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'mountain' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
        ],
      },
      {
        chipLabel: '寬翼展開',
        badge: '谷折',
        actionTitle: '摺出寬寬的高升力雙翼',
        prompt: '把左右兩片寬大的機翼沿著水平線對稱往下摺開，留出舒服好拿的機腹高度。',
        introPill: '目標：寬翼高升力造型出現！',
        mnemonic: '小提醒：翅膀寬大升力強，翻筋斗又圓又好看！',
        whyCard: '寬大的翼面積在同樣速度下能產生更大的向上升力，順利完成迴圈。',
        lookCue: '看兩側機翼水平的霧藍折痕。',
        guideCue: '把左右兩翼平整地向外打開。',
        gentleRetryHint: '兩邊翅膀對齊同一條線壓平 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
          { x1: 60, y1: 39.5, x2: 60, y2: 90, kind: 'valley' },
          { x1: 60, y1: 39.5, x2: 79, y2: 39.5, kind: 'mountain' },
          { x1: 60, y1: 20, x2: 60, y2: 38.5, kind: 'mountain' },
          { x1: 60, y1: 38.5, x2: 78.5, y2: 38.5, kind: 'valley' },
          { x1: 60, y1: 20, x2: 78.5, y2: 20, kind: 'valley' },
          { x1: 78.5, y1: 20, x2: 78.5, y2: 38.5, kind: 'mountain' },
          { x1: 40, y1: 39.5, x2: 40, y2: 90, kind: 'valley' },
          { x1: 21, y1: 39.5, x2: 40, y2: 39.5, kind: 'mountain' },
          { x1: 40, y1: 20, x2: 40, y2: 38.5, kind: 'mountain' },
          { x1: 21.5, y1: 38.5, x2: 40, y2: 38.5, kind: 'valley' },
          { x1: 21.5, y1: 20, x2: 40, y2: 20, kind: 'valley' },
          { x1: 21.5, y1: 20, x2: 21.5, y2: 38.5, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '上翹尾舵',
        badge: '完成',
        actionTitle: '把機翼後緣往上翹起約 40°！',
        prompt: '把左右兩片機翼最後面約 2 公分的邊緣一起往上折起 40°，稍微用力往斜上方推出就能垂直 360° 翻筋斗！',
        introPill: '目標：垂直 360° 筋斗特技機完成囉！',
        mnemonic: '小提醒：圈太小就把尾舵放平一點，想翻更高就再往上翹一點 ✨',
        whyCard: '上翹的尾舵（Elevator）會把氣流往上導、壓低機尾並抬高機頭，帶動飛機連續繞出垂直圓圈！',
        lookCue: '從機尾視角看兩片高亮尾舵往上折起的角度。',
        guideCue: '動畫最後會示範垂直 360° 翻筋斗飛行軌跡！',
        gentleRetryHint: '試飛時微調左右尾舵一樣高，就能翻出漂亮正圓 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
          { x1: 60, y1: 39.5, x2: 60, y2: 90, kind: 'existing' },
          { x1: 60, y1: 39.5, x2: 79, y2: 39.5, kind: 'existing' },
          { x1: 60, y1: 20, x2: 60, y2: 38.5, kind: 'existing' },
          { x1: 60, y1: 38.5, x2: 78.5, y2: 38.5, kind: 'existing' },
          { x1: 60, y1: 20, x2: 78.5, y2: 20, kind: 'existing' },
          { x1: 78.5, y1: 20, x2: 78.5, y2: 38.5, kind: 'existing' },
          { x1: 40, y1: 39.5, x2: 40, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39.5, x2: 40, y2: 39.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 40, y2: 38.5, kind: 'existing' },
          { x1: 21.5, y1: 38.5, x2: 40, y2: 38.5, kind: 'existing' },
          { x1: 21.5, y1: 20, x2: 40, y2: 20, kind: 'existing' },
          { x1: 21.5, y1: 20, x2: 21.5, y2: 38.5, kind: 'existing' },
          { x1: 21, y1: 78, x2: 40, y2: 78, kind: 'valley', is3DFold: true },
          { x1: 60, y1: 78, x2: 79, y2: 78, kind: 'valley', is3DFold: true },
        ],
      },
    ],
  },
]);

// ============================================================================
// 12. 水平 360° 迴旋飛鏢機 (Plane · A4 or Square · 7 steps, Medium)
// ============================================================================
const BOOMERANG_PLANE_DATA = buildStages([
  {
    id: 'boomerang-plane-main',
    title: '水平 360° 迴旋飛鏢機（7 步完成）',
    shortTitle: '水平迴旋機',
    summary: '配重雙折機頭＋垂直翼端小翼，斜角輕擲就能水平繞 360° 飛回來！',
    holdPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    steps: [
      {
        chipLabel: '中線壓痕',
        badge: '預摺',
        actionTitle: '左右對折壓出中線後展開',
        prompt: 'A4 紙直放（正反面皆可），左右長邊對齊壓出垂直中線再輕輕展開。',
        introPill: '目標：標出垂直中心對稱線',
        mnemonic: '小提醒：中線壓平，後面左右小翼才能精準對稱！',
        whyCard: '基準中線讓後續雙折配重機頭居中不偏斜。',
        lookCue: '看正中央垂直霧藍虛線。',
        guideCue: '右半邊往左對折壓平後打開。',
        gentleRetryHint: '輕輕壓清楚這條中線就好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '機鼻三角',
        badge: '谷折',
        actionTitle: '左上與右上角往下摺齊中線',
        prompt: '把左右兩個上角對稱往中線斜摺，做成經典屋頂三角形。',
        introPill: '目標：尖頂三角前翼完成',
        mnemonic: '小提醒：左右對稱站好，準備把重心移到最前面！',
        whyCard: '前翼斜摺為雙折迴旋機頭奠定平衡的幾何邊界。',
        lookCue: '看兩條 45° 霧藍斜折線。',
        guideCue: '同時把左右兩角摺到中線。',
        gentleRetryHint: '角尖貼齊中線就剛剛好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '雙折機頭',
        badge: '谷折',
        actionTitle: '機頭往下摺，再往下反摺一次加重',
        prompt: '先把上三角形整個往下摺，接著沿平邊再往下摺約 2 公分寬度，把重量集中到機頭！',
        introPill: '目標：加重前緣做出穩定的迴旋重心',
        mnemonic: '小提醒：摺兩次變厚一點，才會在轉彎時飛回你身邊！',
        whyCard: '迴旋飛鏢機需要靠前緣配重配合側傾升力，才能維持平滑的水平大圓軌道。',
        lookCue: '觀察動畫先摺下大三角、再往下反折一條厚邊。',
        guideCue: '拉動進度拉桿可以清楚看到兩段配重折法。',
        gentleRetryHint: '用手掌輕壓機頭折痕讓它更平整 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'valley' },
          { x1: 21, y1: 48, x2: 79, y2: 48, kind: 'valley' },
          { x1: 30, y1: 30, x2: 70, y2: 30, kind: 'mountain' },
          { x1: 30, y1: 10, x2: 30, y2: 30, kind: 'valley' },
          { x1: 70, y1: 10, x2: 70, y2: 30, kind: 'valley' },
        ],
      },
      {
        chipLabel: '對摺機身',
        badge: '山折',
        actionTitle: '沿中線向後對摺收緊機鼻',
        prompt: '沿著中央線向後對折合起，把厚實的雙折機頭包夾在中央龍骨裡。',
        introPill: '目標：穩固紮實的迴旋機身',
        mnemonic: '小提醒：確認左右機尾完全重合對齊喔！',
        whyCard: '對摺後厚重機頭鎖在龍骨前段，不會受轉彎離心力變形。',
        lookCue: '看中央深陶紅山折線。',
        guideCue: '把左右兩側向後對折合攏。',
        gentleRetryHint: '把機身前段輕捏紮實會飛更遠 ✨',
        cpLines: [
          { x1: 50, y1: 48, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 39, x2: 50, y2: 48, kind: 'valley' },
          { x1: 50, y1: 30, x2: 50, y2: 39, kind: 'mountain' },
          { x1: 50, y1: 10, x2: 50, y2: 30, kind: 'valley' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 48, x2: 79, y2: 48, kind: 'existing' },
          { x1: 30, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 30, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 30, kind: 'existing' },
        ],
      },
      {
        chipLabel: '摺出寬翼',
        badge: '谷折',
        actionTitle: '把左右寬機翼往下翻摺壓平',
        prompt: '留出適中的底部握柄，將兩片機翼分別對稱往下翻摺，壓平翼根。',
        introPill: '目標：寬大穩定的滑翔主翼',
        mnemonic: '小提醒：主翼平平寬寬的，滑翔時間會變得超長！',
        whyCard: '高展弦寬機翼能大幅降低轉彎時的速度流失，讓它有足夠動能繞回原點。',
        lookCue: '看機身兩側的霧藍摺痕。',
        guideCue: '把左右翅膀往兩側翻平展開。',
        gentleRetryHint: '左右邊緣對整齊就準備折小翼囉 ✨',
        cpLines: [
          { x1: 50, y1: 48, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 39, x2: 50, y2: 48, kind: 'existing' },
          { x1: 50, y1: 30, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 30, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 48, x2: 79, y2: 48, kind: 'existing' },
          { x1: 30, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 30, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 58, y1: 48, x2: 58, y2: 90, kind: 'valley' },
          { x1: 58, y1: 39, x2: 58, y2: 48, kind: 'mountain' },
          { x1: 58, y1: 30, x2: 58, y2: 39, kind: 'valley' },
          { x1: 58, y1: 18, x2: 58, y2: 30, kind: 'mountain' },
          { x1: 58, y1: 18, x2: 70, y2: 18, kind: 'valley' },
          { x1: 70, y1: 18, x2: 79, y2: 18, kind: 'mountain' },
          { x1: 42, y1: 48, x2: 42, y2: 90, kind: 'valley' },
          { x1: 42, y1: 39, x2: 42, y2: 48, kind: 'mountain' },
          { x1: 42, y1: 30, x2: 42, y2: 39, kind: 'valley' },
          { x1: 42, y1: 18, x2: 42, y2: 30, kind: 'mountain' },
          { x1: 30, y1: 18, x2: 42, y2: 18, kind: 'valley' },
          { x1: 21, y1: 18, x2: 30, y2: 18, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '翼端小翼',
        badge: '谷折',
        actionTitle: '把左右翼尖直直往上折 90°！',
        prompt: '把左右兩片機翼最外側約 2 公分寬度，整條直直往上折起成直角（90°），做出帥氣雙尾翼！',
        introPill: '目標：立起左右兩片垂直翼端小翼',
        mnemonic: '小提醒：垂直站立的翼端小翼是水平轉彎的秘密武器！',
        whyCard: '翼端小翼能減少翼尖渦流並提供橫向導引，讓側傾飛行時平滑畫出水平圓弧。',
        lookCue: '看機翼最外側兩條霧藍折痕與向上箭頭。',
        guideCue: '把左右翼尖一起往上立成漂亮的 90° 直角。',
        gentleRetryHint: '兩片小翼盡量垂直站立不外趴喔 ✨',
        cpLines: [
          { x1: 50, y1: 48, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 39, x2: 50, y2: 48, kind: 'existing' },
          { x1: 50, y1: 30, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 30, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 48, x2: 79, y2: 48, kind: 'existing' },
          { x1: 30, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 30, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 58, y1: 48, x2: 58, y2: 90, kind: 'existing' },
          { x1: 58, y1: 39, x2: 58, y2: 48, kind: 'existing' },
          { x1: 58, y1: 30, x2: 58, y2: 39, kind: 'existing' },
          { x1: 58, y1: 18, x2: 58, y2: 30, kind: 'existing' },
          { x1: 58, y1: 18, x2: 70, y2: 18, kind: 'existing' },
          { x1: 70, y1: 18, x2: 79, y2: 18, kind: 'existing' },
          { x1: 42, y1: 48, x2: 42, y2: 90, kind: 'existing' },
          { x1: 42, y1: 39, x2: 42, y2: 48, kind: 'existing' },
          { x1: 42, y1: 30, x2: 42, y2: 39, kind: 'existing' },
          { x1: 42, y1: 18, x2: 42, y2: 30, kind: 'existing' },
          { x1: 30, y1: 18, x2: 42, y2: 18, kind: 'existing' },
          { x1: 21, y1: 18, x2: 30, y2: 18, kind: 'existing' },
          { x1: 26, y1: 48, x2: 26, y2: 90, kind: 'valley', is3DFold: true },
          { x1: 74, y1: 48, x2: 74, y2: 90, kind: 'valley', is3DFold: true },
        ],
      },
      {
        chipLabel: '側傾試飛',
        badge: '完成',
        actionTitle: '微翹尾舵＋右小翼內收，水平 360° 迴旋！',
        prompt: '把機翼後緣輕輕往上扳約 30°，右側小翼微微往內收一點點；投擲時機身側傾約 30° 輕輕推出就能水平繞圈飛回來！',
        introPill: '目標：水平 360° 迴旋飛鏢機完成囉！',
        mnemonic: '小提醒：右傾出手會往右轉 360° 回來，左傾就往左轉喔 ✨',
        whyCard: '側傾時升力會產生水平向心力，加上微翹尾舵與小翼導向，自然劃出水平 360° 迴旋軌跡！',
        lookCue: '動畫最後會展示側傾水平 360° 繞圈迴旋飛行！',
        guideCue: '記得在寬敞空間試飛，感受紙飛機繞回面前的驚喜吧！',
        gentleRetryHint: '如果轉不夠圓，可以把尾舵再稍微往上彎一點點 ✨',
        cpLines: [
          { x1: 50, y1: 48, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 39, x2: 50, y2: 48, kind: 'existing' },
          { x1: 50, y1: 30, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 30, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 48, x2: 79, y2: 48, kind: 'existing' },
          { x1: 30, y1: 30, x2: 70, y2: 30, kind: 'existing' },
          { x1: 30, y1: 10, x2: 30, y2: 30, kind: 'existing' },
          { x1: 70, y1: 10, x2: 70, y2: 30, kind: 'existing' },
          { x1: 58, y1: 48, x2: 58, y2: 90, kind: 'existing' },
          { x1: 58, y1: 39, x2: 58, y2: 48, kind: 'existing' },
          { x1: 58, y1: 30, x2: 58, y2: 39, kind: 'existing' },
          { x1: 58, y1: 18, x2: 58, y2: 30, kind: 'existing' },
          { x1: 58, y1: 18, x2: 70, y2: 18, kind: 'existing' },
          { x1: 70, y1: 18, x2: 79, y2: 18, kind: 'existing' },
          { x1: 42, y1: 48, x2: 42, y2: 90, kind: 'existing' },
          { x1: 42, y1: 39, x2: 42, y2: 48, kind: 'existing' },
          { x1: 42, y1: 30, x2: 42, y2: 39, kind: 'existing' },
          { x1: 42, y1: 18, x2: 42, y2: 30, kind: 'existing' },
          { x1: 30, y1: 18, x2: 42, y2: 18, kind: 'existing' },
          { x1: 21, y1: 18, x2: 30, y2: 18, kind: 'existing' },
          { x1: 26, y1: 48, x2: 26, y2: 90, kind: 'existing', is3DFold: true },
          { x1: 74, y1: 48, x2: 74, y2: 90, kind: 'existing', is3DFold: true },
          { x1: 26, y1: 78, x2: 42, y2: 78, kind: 'valley', is3DFold: true },
          { x1: 58, y1: 78, x2: 74, y2: 78, kind: 'valley', is3DFold: true },
        ],
      },
    ],
  },
]);

// ============================================================================
// 13. 冠軍超遠滑翔機 (Plane · A4 or Square · 8 steps, Hard · Condor/Nakamura Lock)
// ============================================================================
const DISTANCE_PLANE_DATA = buildStages([
  {
    id: 'distance-plane-main',
    title: '冠軍超遠滑翔機（8 步完成）',
    shortTitle: '超遠滑翔機',
    summary: '採用 Condor 中村鎖配重平頭機鼻、低龍骨修長機翼與 12° 上反角，滑翔又平又遠。',
    holdPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    steps: [
      {
        chipLabel: '中線壓痕',
        badge: '預摺',
        actionTitle: '左右對折壓出中心直線後打開',
        prompt: 'A4 紙直放（正反面皆可），左右長邊對齊壓出垂直中線，再輕輕展開。',
        introPill: '目標：標出滑翔機正中央對稱軸',
        mnemonic: '小提醒：中線筆直，滑翔才會一直飛直線！',
        whyCard: '對稱中線確保左右翼升力完全一致，減少長距離滑翔時的偏航。',
        lookCue: '看正中央垂直霧藍虛線。',
        guideCue: '右半邊往左對折壓平後打開。',
        gentleRetryHint: '輕壓中線讓摺痕清楚就好 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' },
        ],
      },
      {
        chipLabel: '機鼻三角',
        badge: '谷折',
        actionTitle: '左上與右上角往下摺齊中線',
        prompt: '把左上角和右上角斜摺下來靠齊中心線，折成對稱的尖頂小屋形狀。',
        introPill: '目標：摺出對稱的雙層三角形前翼',
        mnemonic: '小提醒：兩邊斜邊靠緊緊，保持左右一樣長！',
        whyCard: '先收合上端兩角，為中村鎖機鼻累積足夠的紙層重量。',
        lookCue: '看上方兩條 45° 霧藍虛線。',
        guideCue: '把左右上角同時往中線摺齊。',
        gentleRetryHint: '頂端尖點對準中線壓平 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'valley' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '折下機鼻',
        badge: '谷折',
        actionTitle: '把整個上三角往下反摺配重',
        prompt: '抓起最上面的尖角，沿著水平線整個往下摺到底端，做成平頭信封形狀！',
        introPill: '目標：做好滑翔機重鼻基底',
        mnemonic: '小提醒：尖角對準中線往下摺，平頭寬度越整齊越好！',
        whyCard: '把質量集中在前緣，能維持穩定的滑翔攻角與遠距離續航。',
        lookCue: '看橫向霧藍虛線與下方目標三角。',
        guideCue: '把上方尖角沿箭頭整個往下摺平。',
        gentleRetryHint: '對齊正中央垂直線往下拉壓平 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'valley' },
        ],
      },
      {
        chipLabel: '中村鎖扣',
        badge: '谷折',
        actionTitle: '左右角保留平頭斜摺，並上翻小三角鎖住',
        prompt: '把左右上角往下斜摺交於中央下方（最前面保留平頭寬度），再把底部露出的小三角形往上折蓋住鎖緊！',
        introPill: '目標：完成 Condor 中村鎖防散開機頭',
        mnemonic: '小提醒：露出來的小三角像卡榫一樣，把兩側牢牢扣住！',
        whyCard: '中村鎖能鎖緊多層機頭紙張，讓機身在高速出手破風時不會張開。',
        lookCue: '前半段看左右斜折，後半段看小三角往上扣住。',
        guideCue: '慢慢拖動進度拉桿，看清楚最後往上鎖住的小三角。',
        gentleRetryHint: '折完用力壓平，鎖得更穩 ✨',
        cpLines: [
          { x1: 50, y1: 10, x2: 50, y2: 90, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'valley' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'mountain' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'valley' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'valley' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'mountain' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'valley' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'mountain' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'valley' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'valley' },
        ],
      },
      {
        chipLabel: '對摺機身',
        badge: '山折',
        actionTitle: '沿中線向後對摺出流線龍骨',
        prompt: '保持三角鎖扣朝外側，沿著中央線乾淨地向後山折對合，做出紮實平頭機身。',
        introPill: '目標：鎖扣收整完成的低阻機身',
        mnemonic: '小提醒：左右機尾仔細貼齊，阻力最小飛更遠！',
        whyCard: '閉合的中村鎖龍骨提供極佳的縱向剛性，飛行不扭曲。',
        lookCue: '看正中央深陶紅山折線。',
        guideCue: '左右兩半往後對折合起壓平。',
        gentleRetryHint: '輕刮整個機頭脊線讓它更紮實 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'mountain' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'valley' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'mountain' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
        ],
      },
      {
        chipLabel: '修長主翼',
        badge: '谷折',
        actionTitle: '從平頭機鼻摺出修長低龍骨雙翼',
        prompt: '從平頭機鼻兩側往後平行折出機翼，留下較低的機身龍骨，壓出寬長滑翔翼！',
        introPill: '目標：最大化翼展與滑翔升阻比',
        mnemonic: '小提醒：龍骨留低一點點，翅膀面積就能變得更大！',
        whyCard: '修長寬大的滑翔翼搭配低迎風阻力，能顯著延長滑翔距離。',
        lookCue: '看沿著機身下緣延伸的霧藍長折痕。',
        guideCue: '左右兩片機翼對稱往下折平。',
        gentleRetryHint: '盡量讓兩片翅膀折痕一模一樣喔 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
          { x1: 42, y1: 39, x2: 42, y2: 90, kind: 'valley' },
          { x1: 42, y1: 20, x2: 42, y2: 39, kind: 'mountain' },
          { x1: 42, y1: 18, x2: 42, y2: 20, kind: 'valley' },
          { x1: 21, y1: 18, x2: 40, y2: 18, kind: 'valley' },
          { x1: 40, y1: 18, x2: 42, y2: 18, kind: 'mountain' },
          { x1: 58, y1: 39, x2: 58, y2: 90, kind: 'valley' },
          { x1: 58, y1: 20, x2: 58, y2: 39, kind: 'mountain' },
          { x1: 58, y1: 18, x2: 58, y2: 20, kind: 'valley' },
          { x1: 60, y1: 18, x2: 79, y2: 18, kind: 'valley' },
          { x1: 58, y1: 18, x2: 60, y2: 18, kind: 'mountain' },
        ],
      },
      {
        chipLabel: '上反角',
        badge: '調整',
        actionTitle: '從正面微調出 12° 黃金 Y 字上反角',
        prompt: '從正前方看去，把兩片修長機翼輕輕往上抬起形成約 12° 的優雅 Y 字上反角。',
        introPill: '目標：自動修正側傾的黃金 Y 字角',
        mnemonic: '小提醒：不要平到像桌面，也不要翹太高成 V 字，12° 最遠！',
        whyCard: '適中的上反角讓飛機在長距離飛翔時自動維持水平，不易側翻。',
        lookCue: '從機鼻正面視角觀察雙翼輕輕上揚的箭頭。',
        guideCue: '輕推雙翼微調到對稱的淺 Y 字角度。',
        gentleRetryHint: '稍微轉動 3D 畫面檢視兩邊翅膀一樣高 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
          { x1: 42, y1: 39, x2: 42, y2: 90, kind: 'existing' },
          { x1: 42, y1: 20, x2: 42, y2: 39, kind: 'existing' },
          { x1: 42, y1: 18, x2: 42, y2: 20, kind: 'existing' },
          { x1: 21, y1: 18, x2: 40, y2: 18, kind: 'existing' },
          { x1: 40, y1: 18, x2: 42, y2: 18, kind: 'existing' },
          { x1: 58, y1: 39, x2: 58, y2: 90, kind: 'existing' },
          { x1: 58, y1: 20, x2: 58, y2: 39, kind: 'existing' },
          { x1: 58, y1: 18, x2: 58, y2: 20, kind: 'existing' },
          { x1: 60, y1: 18, x2: 79, y2: 18, kind: 'existing' },
          { x1: 58, y1: 18, x2: 60, y2: 18, kind: 'existing' },
        ],
      },
      {
        chipLabel: '尾緣微調',
        badge: '完成',
        actionTitle: '微翹後緣 15°，破風遠航！',
        prompt: '用指腹輕輕把兩片機翼最後 1 公分後緣微微往上提約 15°，穩穩朝前方水平滑出吧！',
        introPill: '目標：冠軍超遠滑翔機完成囉！',
        mnemonic: '小提醒：出手角度微微抬高 10° 平順往前推，不用死命用力甩喔 ✨',
        whyCard: '微微上揚的後緣（輕度配平）能抵銷前重機鼻的下俯趨勢，拉出筆直超長滑翔曲線！',
        lookCue: '看機尾兩側淡淡上翹的 15° 微調後緣與滑翔動畫。',
        guideCue: '先試飛一趟，覺得往下掉就再微翹一點後緣！',
        gentleRetryHint: '兩側調整一致就能飛得又平又遠 ✨',
        cpLines: [
          { x1: 50, y1: 39, x2: 50, y2: 90, kind: 'existing' },
          { x1: 50, y1: 20, x2: 50, y2: 39, kind: 'existing' },
          { x1: 50, y1: 10, x2: 50, y2: 20, kind: 'existing' },
          { x1: 21, y1: 39, x2: 50, y2: 10, kind: 'existing' },
          { x1: 50, y1: 10, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 39, x2: 79, y2: 39, kind: 'existing' },
          { x1: 21, y1: 58.5, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 30.8, y1: 29.2, x2: 40.5, y2: 39, kind: 'existing' },
          { x1: 21, y1: 19.5, x2: 30.8, y2: 29.2, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 79, y2: 58.5, kind: 'existing' },
          { x1: 59.5, y1: 39, x2: 69.2, y2: 29.2, kind: 'existing' },
          { x1: 69.2, y1: 29.2, x2: 79, y2: 19.5, kind: 'existing' },
          { x1: 40, y1: 20, x2: 60, y2: 20, kind: 'existing' },
          { x1: 40, y1: 10, x2: 40, y2: 20, kind: 'existing' },
          { x1: 60, y1: 10, x2: 60, y2: 20, kind: 'existing' },
          { x1: 42, y1: 39, x2: 42, y2: 90, kind: 'existing' },
          { x1: 42, y1: 20, x2: 42, y2: 39, kind: 'existing' },
          { x1: 42, y1: 18, x2: 42, y2: 20, kind: 'existing' },
          { x1: 21, y1: 18, x2: 40, y2: 18, kind: 'existing' },
          { x1: 40, y1: 18, x2: 42, y2: 18, kind: 'existing' },
          { x1: 58, y1: 39, x2: 58, y2: 90, kind: 'existing' },
          { x1: 58, y1: 20, x2: 58, y2: 39, kind: 'existing' },
          { x1: 58, y1: 18, x2: 58, y2: 20, kind: 'existing' },
          { x1: 60, y1: 18, x2: 79, y2: 18, kind: 'existing' },
          { x1: 58, y1: 18, x2: 60, y2: 18, kind: 'existing' },
          { x1: 21, y1: 82, x2: 42, y2: 82, kind: 'valley', is3DFold: true },
          { x1: 58, y1: 82, x2: 79, y2: 82, kind: 'valley', is3DFold: true },
        ],
      },
    ],
  },
]);

const ALL_NEW_MODEL_DEFS: ModelDef[] = [
  ...ANIMAL_MODEL_DEFS,
  ...LIFE_NATURE_MODEL_DEFS,
  ...PLANE_MODEL_DEFS,
  ...MODULAR_NEW_MODEL_DEFS,
  ...WAVE4A_MODEL_DEFS,
  ...WAVE4B_MODEL_DEFS,
  ...WAVE4C_MODEL_DEFS,
  ...WAVE5A_MODEL_DEFS,
];

const COMPILED_MODEL_MAP: Record<string, CompiledModel> = {};
for (const def of ALL_NEW_MODEL_DEFS) {
  COMPILED_MODEL_MAP[def.id] = compileOrigamiModel(def);
}

const COMPILED_SPECS = Object.fromEntries(
  ALL_NEW_MODEL_DEFS.map((def) => {
    const compiled = COMPILED_MODEL_MAP[def.id];
    const spec: OrigamiModelSpec = {
      id: def.id as OrigamiModelId,
      name: def.name,
      shortName: def.shortName,
      difficulty: def.difficulty,
      category: def.category,
      paperFormat: def.paperFormat,
      sheetCount: def.sheetCount,
      sheetSummary: def.sheetSummary,
      totalSteps: compiled.totalSteps,
      starsReward: def.starsReward ?? (def.difficulty === 'easy' ? 1 : def.difficulty === 'medium' ? 2 : 3),
      prepPill: def.prepPill,
      subtitle: def.subtitle,
      thumbHex: def.thumbHex,
      thumbCamera: def.thumbCamera,
      stages: compiled.stages,
      steps: compiled.steps,
    };
    return [def.id, spec];
  })
) as Record<Exclude<OrigamiModelId, 'fox' | 'cup' | 'heart' | 'dart_plane' | 'boat' | 'loop_plane' | 'boomerang_plane' | 'kabuto' | 'distance_plane' | 'crane' | 'shuriken' | 'sonobe' | 'magicstar'>, OrigamiModelSpec>;

export const ORIGAMI_MODELS: Record<OrigamiModelId, OrigamiModelSpec> = {
  fox: {
    id: 'fox',
    name: '和紙小狐狸',
    shortName: '小狐狸',
    difficulty: 'easy',
    category: 'animal',
    paperFormat: 'square',
    sheetCount: 1,
    sheetSummary: '1張 15×15 cm',
    totalSteps: FOX_DATA.steps.length,
    starsReward: 1,
    prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    subtitle: '4 步折出可愛雙面小狐狸',
    stages: FOX_DATA.stages,
    steps: FOX_DATA.steps,
  },
  cup: {
    id: 'cup',
    name: '小紙杯',
    shortName: '小紙杯',
    difficulty: 'easy',
    category: 'life',
    paperFormat: 'square',
    sheetCount: 1,
    sheetSummary: '1張 15×15 cm',
    totalSteps: CUP_DATA.steps.length,
    starsReward: 1,
    prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    subtitle: '5 步折出可站立的經典紙杯',
    stages: CUP_DATA.stages,
    steps: CUP_DATA.steps,
  },
  heart: {
    id: 'heart',
    name: '立體愛心',
    shortName: '愛心',
    difficulty: 'easy',
    category: 'life',
    paperFormat: 'square',
    sheetCount: 1,
    sheetSummary: '1張 15×15 cm',
    totalSteps: HEART_DATA.steps.length,
    starsReward: 1,
    prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    subtitle: '5 步折出圓潤飽滿小愛心',
    stages: HEART_DATA.stages,
    steps: HEART_DATA.steps,
  },
  dart_plane: {
    id: 'dart_plane',
    name: '經典飛鏢紙飛機',
    shortName: '經典飛鏢機',
    difficulty: 'easy',
    category: 'plane',
    paperFormat: 'a4-or-square',
    sheetCount: 1,
    sheetSummary: '1張 A4 紙',
    totalSteps: DART_PLANE_DATA.steps.length,
    starsReward: 1,
    prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    subtitle: '雙折銳利機鼻，筆直好飛最經典',
    stages: DART_PLANE_DATA.stages,
    steps: DART_PLANE_DATA.steps,
  },
  boat: {
    id: 'boat',
    name: '經典小帆船',
    shortName: '小帆船',
    difficulty: 'medium',
    category: 'vehicle',
    paperFormat: 'rect-a4',
    sheetCount: 1,
    sheetSummary: '1張 A4 紙',
    totalSteps: BOAT_DATA.steps.length,
    starsReward: 2,
    prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    subtitle: '7 步折出能乘風站立的小船',
    stages: BOAT_DATA.stages,
    steps: BOAT_DATA.steps,
  },
  loop_plane: {
    id: 'loop_plane',
    name: '垂直 360° 筋斗特技機',
    shortName: '垂直筋斗機',
    difficulty: 'medium',
    category: 'plane',
    paperFormat: 'a4-or-square',
    sheetCount: 1,
    sheetSummary: '1張 A4 紙',
    totalSteps: LOOP_PLANE_DATA.steps.length,
    starsReward: 2,
    prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    subtitle: '平頭配重＋上翹尾舵，垂直翻筋斗！',
    stages: LOOP_PLANE_DATA.stages,
    steps: LOOP_PLANE_DATA.steps,
  },
  boomerang_plane: {
    id: 'boomerang_plane',
    name: '水平 360° 迴旋飛鏢機',
    shortName: '水平迴旋機',
    difficulty: 'medium',
    category: 'plane',
    paperFormat: 'a4-or-square',
    sheetCount: 1,
    sheetSummary: '1張 A4 紙',
    totalSteps: BOOMERANG_PLANE_DATA.steps.length,
    starsReward: 2,
    prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    subtitle: '垂直翼端小翼，水平 360° 繞圈回來！',
    stages: BOOMERANG_PLANE_DATA.stages,
    steps: BOOMERANG_PLANE_DATA.steps,
  },
  kabuto: {
    id: 'kabuto',
    name: '武士頭盔',
    shortName: '武士頭盔',
    difficulty: 'medium',
    category: 'life',
    paperFormat: 'square',
    sheetCount: 1,
    sheetSummary: '1張 15×15 cm',
    totalSteps: KABUTO_DATA.steps.length,
    starsReward: 2,
    prepPill: '紙材：1 張 15×15 cm 色紙・有色面朝下',
    subtitle: '8 步折出威風立體雙角頭盔',
    stages: KABUTO_DATA.stages,
    steps: KABUTO_DATA.steps,
  },
  distance_plane: {
    id: 'distance_plane',
    name: '冠軍超遠滑翔機',
    shortName: '超遠滑翔機',
    difficulty: 'hard',
    category: 'plane',
    paperFormat: 'a4-or-square',
    sheetCount: 1,
    sheetSummary: '1張 A4 紙',
    totalSteps: DISTANCE_PLANE_DATA.steps.length,
    starsReward: 3,
    prepPill: '紙材：1 張 A4 紙（21×29.7 cm）・雙面皆白，正反皆可',
    subtitle: 'Condor 中村鎖機鼻＋12° 上反角超遠滑翔',
    stages: DISTANCE_PLANE_DATA.stages,
    steps: DISTANCE_PLANE_DATA.steps,
  },
  crane: {
    id: 'crane',
    name: '經典千紙鶴',
    shortName: '千紙鶴',
    difficulty: 'hard',
    category: 'animal',
    paperFormat: 'square',
    sheetCount: 1,
    sheetSummary: '1張 15×15 cm',
    totalSteps: UNIFIED_CRANE_STEPS.length,
    starsReward: 3,
    prepPill: '紙材：1 張 15×15 cm 色紙・白色面朝上',
    subtitle: '6 段 20 步逐格拆解，附語音導讀',
    stages: UNIFIED_CRANE_STAGES,
    steps: UNIFIED_CRANE_STEPS,
  },
  shuriken: {
    id: 'shuriken',
    name: '雙色忍者飛鏢',
    shortName: '忍者飛鏢',
    difficulty: 'modular',
    category: 'modular',
    paperFormat: 'square',
    sheetCount: 2,
    sheetSummary: '2張・15×15 cm',
    totalSteps: SHURIKEN_DATA.steps.length,
    starsReward: 3,
    prepPill: '紙材：2 張 15×15 cm 色紙・皆有色面朝下',
    subtitle: '免膠水十字互鎖，2 張拼出雙色飛鏢',
    stages: SHURIKEN_DATA.stages,
    steps: SHURIKEN_DATA.steps,
  },
  sonobe: {
    id: 'sonobe',
    name: '索諾貝六色立體方塊',
    shortName: '六色方塊',
    difficulty: 'modular',
    category: 'modular',
    paperFormat: 'square',
    sheetCount: 6,
    sheetSummary: '6張・7.5×7.5 cm',
    totalSteps: SONOBE_DATA.steps.length,
    starsReward: 3,
    prepPill: '紙材：6 張 7.5×7.5 cm 色紙（3 色各 2 張）・有色面朝下',
    subtitle: '經典幾何模組，6 張免膠水組立方體',
    stages: SONOBE_DATA.stages,
    steps: SONOBE_DATA.steps,
  },
  magicstar: {
    id: 'magicstar',
    name: '八片變形飛鏢環',
    shortName: '變形飛鏢環',
    difficulty: 'modular',
    category: 'modular',
    paperFormat: 'square',
    sheetCount: 8,
    sheetSummary: '8張・7.5×7.5 cm',
    totalSteps: MAGICSTAR_DATA.steps.length,
    starsReward: 3,
    prepPill: '紙材：8 張 7.5×7.5 cm 色紙（2 色各 4 張）・有色面朝下',
    subtitle: '8 張串接連動，推拉變身圓環 ⇄ 飛鏢',
    stages: MAGICSTAR_DATA.stages,
    steps: MAGICSTAR_DATA.steps,
  },
  ...COMPILED_SPECS,
};

export function getStepDiagramT(
  modelId: OrigamiModelId,
  stepIdx: number,
  displayT: number
): number {
  if (modelId === 'fox' && stepIdx === 0) {
    return displayT > 0.45 ? 0.52 : 0.02;
  }
  if (modelId === 'boomerang_plane' && stepIdx === 2) {
    return displayT > 0.52 ? 0.58 : 0.02;
  }
  if (modelId === 'loop_plane' && stepIdx === 3) {
    return displayT > 0.68 ? 0.72 : 0.02;
  }
  if (modelId === 'distance_plane' && stepIdx === 3) {
    return displayT > 0.68 ? 0.72 : 0.02;
  }
  if (modelId === 'magicstar' && stepIdx === 4) {
    return displayT > 0.55 ? 0.6 : 0.02;
  }
  if (modelId === 'shuriken' && stepIdx === 6) {
    return displayT > 0.48 ? 0.54 : 0.02;
  }
  if (modelId === 'sonobe' && stepIdx === 3) {
    return displayT > 0.32 ? 0.36 : 0.02;
  }
  if (modelId === 'crane' && (stepIdx === 4 || stepIdx === 5)) {
    return 0.35;
  }
  const compiled = COMPILED_MODEL_MAP[modelId];
  if (compiled?.twoPhaseSteps.has(stepIdx)) {
    return displayT > 0.48 ? 0.54 : 0.02;
  }
  return 0.02;
}

export function buildOrigamiScene(
  modelId: OrigamiModelId,
  stepIdx: number,
  rawT: number,
  opts?: { flapPhase?: number; primaryHex?: string }
): PaperScene {
  let scene: PaperScene;
  const compiled = COMPILED_MODEL_MAP[modelId];
  if (compiled) {
    scene = compiled.buildScene(stepIdx, rawT, opts);
  } else {
    switch (modelId) {
      case 'fox':
        scene = buildFoxScene(stepIdx, rawT, { bobPhase: opts?.flapPhase });
        break;
      case 'cup':
        scene = buildCupScene(stepIdx, rawT, { bobPhase: opts?.flapPhase });
        break;
      case 'heart':
        scene = buildHeartScene(stepIdx, rawT, { bobPhase: opts?.flapPhase });
        break;
      case 'dart_plane':
        scene = buildDartPlaneScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'loop_plane':
        scene = buildLoopPlaneScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'boomerang_plane':
        scene = buildBoomerangPlaneScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'distance_plane':
        scene = buildDistancePlaneScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'boat':
        scene = buildBoatScene(stepIdx, rawT, { bobPhase: opts?.flapPhase });
        break;
      case 'kabuto':
        scene = buildKabutoScene(stepIdx, rawT, { bobPhase: opts?.flapPhase });
        break;
      case 'shuriken':
        scene = buildShurikenScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'sonobe':
        scene = buildSonobeScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'magicstar':
        scene = buildMagicStarScene(stepIdx, rawT, {
          bobPhase: opts?.flapPhase,
          primaryHex: opts?.primaryHex,
        });
        break;
      case 'crane':
      default:
        scene = buildCraneScene(stepIdx, rawT, { flapPhase: opts?.flapPhase });
        break;
    }
  }

  const arrowOpacity =
    rawT <= 0.85 ? 1 : Math.max(0, 1 - (rawT - 0.85) / 0.15);

  return {
    ...scene,
    arrowOpacity,
  };
}

export { SYMBOL_DEMOS, CRANE_STEPS, buildSymbolDemoScene };
export type { SymbolDemoId };
