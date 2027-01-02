import React, { useEffect, useMemo, useState } from 'react';
import { Layers, Search, Star, X } from 'lucide-react';
import {
  DIFFICULTY_META,
  DifficultyTier,
  HOME_COPY,
  ORIGAMI_MODELS,
  OrigamiModelId,
} from '../data/origamiCatalog';
import {
  ACTIVE_EDITION,
  ACTIVE_MODEL_ORDER,
  ARCHIVE_META,
  ARCHIVE_REASON_COUNTS,
  ARCHIVE_REASON_META,
  ArchiveReason,
} from '../data/catalogEdition';
import {
  formatDailyRecommendLabel,
  getDailyRecommendedModelId,
  getLocalDateKey,
} from '../utils/dailyRecommendation';
import { OrigamiThumb } from '../components/OrigamiThumb';
import { TopBar } from '../components/TopBar';
import { AudioControls } from '../components/AudioControls';
import { BottomNav, NavTab } from '../components/BottomNav';

interface HomeScreenProps {
  totalStars: number;
  watchedModels: OrigamiModelId[];
  photographedModels: OrigamiModelId[];
  lastSelectedModelId: OrigamiModelId | null;
  bgmMuted: boolean;
  voiceMuted: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
  onStartModel: (modelId: OrigamiModelId) => void;
  onNavigateTab: (tab: NavTab) => void;
}

type FilterId =
  | 'all'
  | ArchiveReason
  | DifficultyTier
  | 'animal'
  | 'plane'
  | 'life'
  | 'nature_vehicle';

const FILTER_OPTIONS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: `全部 (${ACTIVE_MODEL_ORDER.length})` },
  ...(ACTIVE_EDITION === 'archive'
    ? ([
        { id: 'custom', label: `自創 (${ARCHIVE_REASON_COUNTS.custom})` },
        { id: 'adapted', label: `改編 (${ARCHIVE_REASON_COUNTS.adapted})` },
        { id: 'redundant', label: `重複延伸 (${ARCHIVE_REASON_COUNTS.redundant})` },
      ] as Array<{ id: FilterId; label: string }>)
    : []),
  { id: 'easy', label: '簡單' },
  { id: 'medium', label: '進階' },
  { id: 'hard', label: '挑戰' },
  { id: 'animal', label: '動物' },
  { id: 'plane', label: '紙飛機' },
  { id: 'life', label: '生活小物' },
  { id: 'nature_vehicle', label: '花草建築' },
  { id: 'modular', label: '多張組合' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  totalStars,
  watchedModels,
  photographedModels,
  lastSelectedModelId,
  bgmMuted,
  voiceMuted,
  onToggleBgm,
  onToggleVoice,
  onStartModel,
  onNavigateTab,
}) => {
  const [filter, setFilter] = useState<FilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const copy = HOME_COPY;

  useEffect(() => {
    const syncToday = () => {
      const nextKey = getLocalDateKey();
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
    };

    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1
    );
    const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timerId = window.setTimeout(syncToday, delayMs);

    const onVisibility = () => {
      if (!document.hidden) {
        syncToday();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [todayKey]);

  const { dailyModel, dailyLabel } = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    const localDate = new Date(y, (m || 1) - 1, d || 1);
    const modelId = getDailyRecommendedModelId(ACTIVE_MODEL_ORDER, localDate);
    return {
      dailyModel: ORIGAMI_MODELS[modelId],
      dailyLabel: formatDailyRecommendLabel(localDate),
    };
  }, [todayKey]);

  const dailyCtaText = `開始摺（${
    dailyModel.sheetCount > 1 ? `${dailyModel.sheetCount} 張・` : ''
  }${dailyModel.totalSteps} 步）›`;

  const visibleModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ACTIVE_MODEL_ORDER.map((id) => ORIGAMI_MODELS[id]).filter((m) => {
      const archiveInfo = ARCHIVE_META[m.id];
      const matchFilter =
        filter === 'all' ||
        (filter === 'custom' || filter === 'adapted' || filter === 'redundant'
          ? archiveInfo?.reason === filter
          : filter === 'animal'
          ? m.category === 'animal'
          : filter === 'plane'
          ? m.category === 'plane'
          : filter === 'life'
          ? m.category === 'life'
          : filter === 'nature_vehicle'
          ? m.category === 'nature' || m.category === 'vehicle'
          : m.difficulty === filter);
      if (!matchFilter) return false;
      if (!q) return true;
      const reasonLabel =
        ACTIVE_EDITION === 'archive' && archiveInfo
          ? ARCHIVE_REASON_META[archiveInfo.reason].label
          : '';
      const archiveNote =
        ACTIVE_EDITION === 'archive' && archiveInfo ? archiveInfo.note : '';
      return (
        m.name.toLowerCase().includes(q) ||
        m.shortName.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.sheetSummary.toLowerCase().includes(q) ||
        reasonLabel.toLowerCase().includes(q) ||
        archiveNote.toLowerCase().includes(q)
      );
    });
  }, [filter, searchQuery]);

  return (
    <div className="app-shell">
      <TopBar
        title={ACTIVE_EDITION === 'archive' ? '摺摺小紙屋・封存展示館' : '摺摺小紙屋'}
        rightExtra={
          <AudioControls
            bgmMuted={bgmMuted}
            voiceMuted={voiceMuted}
            onToggleBgm={onToggleBgm}
            onToggleVoice={onToggleVoice}
          />
        }
      />

      <main className="flex-1 min-h-0 home-scroll-safe w-full max-w-[720px] lg:max-w-[1040px] mx-auto px-[15px] sm:px-6 pt-3 pb-4 flex flex-col gap-[12px]">
        <div className="flex flex-col gap-[12px] sm:gap-4 w-full">
          {ACTIVE_EDITION === 'archive' && (
            <aside
              aria-label="封存展示館說明"
              className="rounded-[16px] bg-[#FFF8EC] border border-[#E7D8C0] px-3.5 py-2.5 text-[12px] sm:text-[12.5px] font-bold text-[#7C5E4B] leading-relaxed shadow-[0_2px_8px_rgba(120,82,48,0.06)]"
            >
              📦 <strong className="font-black text-[#3B281E]">獨立封存展示館</strong>
              — 收錄由主站移出的自創（{ARCHIVE_REASON_COUNTS.custom} 件）、改編（
              {ARCHIVE_REASON_COUNTS.adapted} 件）與重複延伸（
              {ARCHIVE_REASON_COUNTS.redundant} 件）作品，共 {ACTIVE_MODEL_ORDER.length}{' '}
              件皆保留完整 3D 互動摺紙教學。
            </aside>
          )}

          {/* 1. Hero Bento Card (#FFF8EC + dashed #DD9A74 + translucent honey washi tape) */}
          <section className="washi-hero-card p-[14px] sm:p-5 flex items-center gap-3 sm:gap-5">
            <span className="washi-tape" aria-hidden="true" />
            <OrigamiThumb
              modelId={dailyModel.id}
              className="w-[84px] h-[84px] sm:w-[112px] sm:h-[112px] rounded-[20px] shrink-0 object-contain shadow-[0_4px_10px_rgba(120,82,48,0.12)]"
            />
            <div className="min-w-0 flex-1 flex flex-col items-start gap-1.5 sm:gap-2">
              <span className="text-[11px] font-black text-[#C4532E] leading-none">
                {dailyLabel}
              </span>
              <span className="washi-prep-pill max-w-full whitespace-normal break-words leading-tight !rounded-[10px] sm:!rounded-full py-1">
                {dailyModel.prepPill}
              </span>
              <h1 className="hero-title font-black text-[#3B281E] m-0">
                今天來摺{dailyModel.name}！
              </h1>
              <p className="text-[11.5px] sm:text-[13px] font-bold text-[#7C5E4B] leading-snug m-0">
                {dailyModel.subtitle}
              </p>
              <button
                type="button"
                onClick={() => onStartModel(dailyModel.id)}
                className="washi-cta w-full sm:w-auto sm:min-w-[200px] text-[13.5px] sm:text-[15px] mt-0.5"
              >
                {dailyCtaText}
              </button>
            </div>
          </section>

          {/* 2. 主題作品庫 (Search + Filter chips + model grid ordered Easy -> Hard -> Modular) */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 className="text-[11.5px] sm:text-xs font-black tracking-[0.03em] text-[#7C5E4B] m-0">
                {ACTIVE_EDITION === 'archive'
                  ? `封存作品展示庫（共 ${ACTIVE_MODEL_ORDER.length} 件）`
                  : `主題作品庫（共 ${ACTIVE_MODEL_ORDER.length} 件）`}
              </h2>
              <span className="text-[11px] font-extrabold text-[#7C5E4B] tabular-nums">
                已收集 {totalStars} / {ACTIVE_MODEL_ORDER.length * 2} ★
              </span>
            </div>

            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#7C5E4B] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="home-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  ACTIVE_EDITION === 'archive'
                    ? '搜尋封存作品（例如：小狗、草莓、蝴蝶、花圈）'
                    : '搜尋作品名稱（例如：小狐狸、鋼琴、青蛙、紙飛機）'
                }
                aria-label="搜尋摺紙作品"
                className="w-full min-h-[48px] pl-10 pr-12 rounded-[14px] bg-[#FFFDF7] border-[1.5px] border-[#E7D8C0] text-[13px] font-bold text-[#3B281E] placeholder:text-[#9B846C] focus:outline-none focus:border-[#E06D43] shadow-[inset_0_1px_2px_rgba(120,82,48,0.06)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清除搜尋文字"
                  className="absolute right-0 w-12 h-12 min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl text-[#7C5E4B] hover:bg-[#FBF0DD]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className="flex flex-nowrap overflow-x-auto gap-1.5 pb-0.5 chips-scroll"
              role="tablist"
              aria-label="篩選摺紙難度與分類"
            >
              {FILTER_OPTIONS.map((opt) => {
                const isAct = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isAct}
                    onClick={() => setFilter(opt.id)}
                    className={`washi-chip !min-h-[48px] shrink-0 whitespace-nowrap ${
                      isAct ? 'is-active' : ''
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {visibleModels.length === 0 ? (
              <div className="washi-card p-6 text-center flex flex-col items-center gap-2.5">
                <div className="font-black text-sm text-[#3B281E]">
                  找不到符合「{searchQuery}」的作品喔
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilter('all');
                  }}
                  className="washi-btn washi-btn-tint !min-h-[48px] text-xs"
                >
                  顯示全部 {ACTIVE_MODEL_ORDER.length} 件作品
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-[10px] sm:gap-3">
              {visibleModels.map((m) => {
                const isSelected = m.id === lastSelectedModelId;
                const meta = DIFFICULTY_META[m.difficulty];
                const earnedStars =
                  (watchedModels.includes(m.id) ? 1 : 0) +
                  (photographedModels.includes(m.id) ? 1 : 0);
                const isMulti = m.sheetCount > 1;
                const isA4OrSquare = m.paperFormat === 'a4-or-square';
                const isRectA4 = m.paperFormat === 'rect-a4';
                const archiveInfo =
                  ACTIVE_EDITION === 'archive' ? ARCHIVE_META[m.id] : undefined;
                const archiveReasonMeta = archiveInfo
                  ? ARCHIVE_REASON_META[archiveInfo.reason]
                  : undefined;

                return (
                  <button
                    key={m.id}
                    type="button"
                    data-model-id={m.id}
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => onStartModel(m.id)}
                    className={`${
                      isSelected
                        ? 'washi-card--primary'
                        : 'washi-card washi-card--dogear hover:bg-[#FFF8EC]'
                    } p-3 pr-5 sm:p-3.5 sm:pr-6 text-left flex flex-col justify-between gap-2 min-h-[122px] cursor-pointer active:translate-y-0.5 transition-all`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <OrigamiThumb
                        modelId={m.id}
                        className="w-12 h-12 rounded-[12px] shrink-0 shadow-[0_2px_6px_rgba(120,82,48,0.12)]"
                      />
                      {earnedStars > 0 && (
                        <span
                          className={`inline-flex items-center justify-center gap-0.5 px-1.5 h-6 rounded-full shrink-0 ${
                            isSelected
                              ? 'bg-[#FFFDF7] text-[#E8A838]'
                              : 'bg-[#FDF3DC] border border-[#E6C987] text-[#E8A838]'
                          }`}
                          aria-label={`已獲得 ${earnedStars} 顆星`}
                        >
                          <Star className="w-3 h-3 fill-current" />
                          {earnedStars === 2 && <Star className="w-3 h-3 fill-current" />}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 w-full flex flex-col gap-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span
                          className="px-1.5 py-[1px] rounded-full text-[10px] font-extrabold border leading-tight"
                          style={
                            isSelected
                              ? {
                                  backgroundColor: 'rgba(255, 248, 236, 0.22)',
                                  color: '#FFFFFF',
                                  borderColor: 'rgba(255, 248, 236, 0.45)',
                                }
                              : {
                                  backgroundColor: meta.badgeBg,
                                  color: meta.badgeText,
                                  borderColor: meta.badgeBorder,
                                }
                          }
                        >
                          {meta.shortLabel}
                        </span>
                        {archiveReasonMeta && (
                          <span
                            className={`inline-flex items-center px-1.5 py-[1px] rounded-full text-[10px] font-extrabold leading-tight whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#FFF8EC]/20 text-white border border-[#FFF8EC]/45'
                                : archiveReasonMeta.badgeClass
                            }`}
                          >
                            {archiveReasonMeta.label}
                          </span>
                        )}
                        {(isA4OrSquare || isRectA4) && (
                          <span
                            className={`inline-flex items-center px-1.5 py-[1px] rounded-full text-[10px] font-extrabold border leading-tight whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#FFF8EC]/20 text-white border-[#FFF8EC]/45'
                                : 'bg-[#FBF0DD] text-[#7C3F21] border-[#DFB775]'
                            }`}
                          >
                            A4 紙
                          </span>
                        )}
                        {isMulti && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full text-[10px] font-extrabold border leading-tight ${
                              isSelected
                                ? 'bg-[#FFF8EC]/20 text-white border-[#FFF8EC]/45'
                                : 'bg-[#EBF1F6] text-[#355473] border-[#B8CDE0]'
                            }`}
                          >
                            <Layers className="w-2.5 h-2.5" />
                            {m.sheetCount} 張
                          </span>
                        )}
                      </div>

                      <div
                        className={`font-black text-[13.5px] sm:text-[14.5px] leading-tight ${
                          isSelected ? 'text-white' : 'text-[#3B281E]'
                        }`}
                      >
                        {m.name}
                      </div>

                      <div
                        className={`text-[11px] font-bold leading-snug tabular-nums ${
                          isSelected ? 'text-white/90' : 'text-[#7C5E4B]'
                        }`}
                      >
                        {isMulti ? `${m.sheetSummary}・` : ''}
                        {m.totalSteps} 步
                      </div>
                      {archiveInfo && (
                        <div
                          className={`text-[10.5px] font-bold leading-snug truncate ${
                            isSelected ? 'text-white/85' : 'text-[#8C6D56]'
                          }`}
                          title={archiveInfo.note}
                        >
                          {archiveInfo.note}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </section>

          {/* 3. 安心小提醒（底部常駐導覽已提供「折法教室」與「作品櫃」，不重複擺放入口卡） */}
          <div className="washi-tip-bar mt-0.5">{copy.tipBar}</div>
        </div>
      </main>

      <BottomNav
        activeTab="library"
        onSelect={onNavigateTab}
        totalStars={totalStars}
      />
    </div>
  );
};
