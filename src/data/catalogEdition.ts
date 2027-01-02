import { ORIGAMI_MODEL_ORDER, OrigamiModelId } from './origamiCatalog';

export type AppEdition = 'main' | 'archive';
export type ArchiveReason = 'custom' | 'adapted' | 'redundant';

export const ARCHIVE_REASON_META: Record<
  ArchiveReason,
  { label: string; badgeClass: string }
> = {
  custom: {
    label: '自創',
    badgeClass: 'bg-[#FCECE2] text-[#A6421F] border border-[#E7B79C]',
  },
  adapted: {
    label: '改編',
    badgeClass: 'bg-[#E9F0F6] text-[#355A7A] border border-[#B8CDE0]',
  },
  redundant: {
    label: '重複延伸',
    badgeClass: 'bg-[#F5EEDB] text-[#7A5B21] border border-[#DFCCA2]',
  },
};

/**
 * Curated Main edition (24 models):
 * Traditional public-domain classics, iconic modern classics, and the brand mascot fox.
 */
export const MAIN_MODEL_ORDER: OrigamiModelId[] = [
  'fox',
  'cup',
  'heart',
  'bookmark',
  'cicada',
  'dart_plane',
  'ring_glider',
  'fan',
  'boat',
  'boomerang_plane',
  'kabuto',
  'house',
  'piano',
  'tshirt',
  'lotus',
  'swan',
  'fortune_teller',
  'distance_plane',
  'crane',
  'frog',
  'masu_box',
  'shuriken',
  'sonobe',
  'magicstar',
  // Wave 4 (3 verified full-UV models)
  'sanbo_box',
  'kusudama_flower',
  'fireworks',
  // Wave 5A (2 STRONG-APPROVE full-UV classic 3D models; 7 candidates in Wave 5B)
  'star_box',
  'sonobe_star',
];

/**
 * Archived showcase metadata (32 models):
 * Custom designs, simplified adaptations, and redundant variants moved out of the Main site.
 */
export const ARCHIVE_META: Partial<
  Record<OrigamiModelId, { reason: ArchiveReason; note: string }>
> = {
  // Redundant variants (5)
  yacht: { reason: 'redundant', note: '與經典小帆船主題重複' },
  glider_plane: { reason: 'redundant', note: '與平頭寬翼滑翔機重複' },
  loop_plane: { reason: 'redundant', note: '前 4 步與中村鎖滑翔機高度重複' },
  jet_plane: { reason: 'redundant', note: '與經典飛鏢紙飛機重複' },
  stealth_plane: { reason: 'redundant', note: '與中村鎖滑翔機結構重複' },

  // Simplified adaptations (15)
  puppy: { reason: 'adapted', note: '動物臉簡化改編（與狐狸臉重疊）' },
  kitty: { reason: 'adapted', note: '動物臉簡化改編（含繪製裝飾）' },
  tulip: { reason: 'adapted', note: '單張簡化花苞改編' },
  icecream: { reason: 'adapted', note: '兒童簡化改編款' },
  mushroom: { reason: 'adapted', note: '兒童簡化改編款' },
  envelope: { reason: 'adapted', note: '簡化信封改編款' },
  crown: { reason: 'adapted', note: '兒童簡化皇冠改編' },
  whale: { reason: 'adapted', note: '風箏折簡化改編款' },
  piggy: { reason: 'adapted', note: '動物臉簡化改編（含繪製裝飾）' },
  koala: { reason: 'adapted', note: '動物臉簡化改編（與狐狸臉重疊）' },
  penguin: { reason: 'adapted', note: '雙色簡化改編款' },
  fish: { reason: 'adapted', note: '基礎簡化改編款' },
  bunny: { reason: 'adapted', note: '動物臉簡化改編（與狐狸臉重疊）' },
  butterfly: { reason: 'adapted', note: '8 步簡化版蝴蝶改編' },
  pinwheel_mod: { reason: 'adapted', note: '4 片環狀組合改編（與飛鏢環重疊）' },

  // Custom / heavily decorated designs (12)
  panda: { reason: 'custom', note: '專案自創（高度依賴 9 項手繪五官）' },
  strawberry: { reason: 'custom', note: '專案自創（高度依賴 10 項繪製裝飾）' },
  ghost: { reason: 'custom', note: '專案自創簡折款' },
  car: { reason: 'custom', note: '專案自創（依賴 6 項車輪／車窗裝飾）' },
  rocket: { reason: 'custom', note: '專案自創簡化火箭' },
  dress: { reason: 'custom', note: '專案自創簡化洋裝' },
  christmas_tree: { reason: 'custom', note: '專案自創（含 4 項繪製裝飾）' },
  owl: { reason: 'custom', note: '專案自創雙風箏改編' },
  lantern: { reason: 'custom', note: '專案自創（含 6 項外掛提把／流蘇）' },
  wreath: { reason: 'custom', note: '專案自創 8 片花圈（與八片飛鏢環重疊）' },
  spinning_top: { reason: 'custom', note: '專案自創三件式簡化陀螺' },
  clover_ring: { reason: 'custom', note: '專案自創 4 片花環（與環狀組合重疊）' },
};

export const ARCHIVE_MODEL_ORDER: OrigamiModelId[] = ORIGAMI_MODEL_ORDER.filter(
  (id) => Boolean(ARCHIVE_META[id])
);

export const ARCHIVE_REASON_COUNTS: Record<ArchiveReason, number> = {
  custom: ARCHIVE_MODEL_ORDER.filter((id) => ARCHIVE_META[id]?.reason === 'custom').length,
  adapted: ARCHIVE_MODEL_ORDER.filter((id) => ARCHIVE_META[id]?.reason === 'adapted').length,
  redundant: ARCHIVE_MODEL_ORDER.filter((id) => ARCHIVE_META[id]?.reason === 'redundant').length,
};

export function getAppEdition(): AppEdition {
  const injected = (globalThis as { __ORIGAMI_EDITION__?: string }).__ORIGAMI_EDITION__;
  if (injected === 'archive') return 'archive';
  if (injected === 'main') return 'main';
  if (typeof window !== 'undefined') {
    const query = new URLSearchParams(window.location.search).get('edition');
    if (query === 'archive') return 'archive';
  }
  return 'main';
}

export const ACTIVE_EDITION: AppEdition = getAppEdition();

export const ACTIVE_MODEL_ORDER: OrigamiModelId[] =
  ACTIVE_EDITION === 'archive' ? ARCHIVE_MODEL_ORDER : MAIN_MODEL_ORDER;

const ACTIVE_MODEL_SET = new Set<string>(ACTIVE_MODEL_ORDER);

export function isActiveModelId(value: unknown): value is OrigamiModelId {
  return typeof value === 'string' && ACTIVE_MODEL_SET.has(value);
}
