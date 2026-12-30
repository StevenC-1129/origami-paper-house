import React, { useState } from 'react';
import { FileText, Image as ImageIcon, Layers, Star } from 'lucide-react';
import {
  DIFFICULTY_META,
  DifficultyTier,
  HOME_COPY,
  ORIGAMI_MODELS,
  ORIGAMI_MODEL_ORDER,
  OrigamiModelId,
} from '../data/origamiCatalog';
import { OrigamiThumb } from '../components/OrigamiThumb';
import { TopBar } from '../components/TopBar';
import { BottomNav, NavTab } from '../components/BottomNav';

interface HomeScreenProps {
  totalStars: number;
  watchedModels: OrigamiModelId[];
  photographedModels: OrigamiModelId[];
  onStartModel: (modelId: OrigamiModelId) => void;
  onNavigateTab: (tab: NavTab) => void;
}

type FilterId = 'all' | DifficultyTier | 'plane';

const FILTER_OPTIONS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: `全部 (${ORIGAMI_MODEL_ORDER.length})` },
  { id: 'easy', label: '簡單' },
  { id: 'medium', label: '進階' },
  { id: 'hard', label: '挑戰' },
  { id: 'plane', label: '紙飛機' },
  { id: 'modular', label: '多張組合' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  totalStars,
  watchedModels,
  photographedModels,
  onStartModel,
  onNavigateTab,
}) => {
  const [filter, setFilter] = useState<FilterId>('all');
  const copy = HOME_COPY;

  const visibleModels = ORIGAMI_MODEL_ORDER.map((id) => ORIGAMI_MODELS[id]).filter(
    (m) =>
      filter === 'all' ||
      (filter === 'plane' ? m.category === 'plane' : m.difficulty === filter)
  );

  return (
    <div className="app-shell">
      <TopBar />

      <main className="flex-1 min-h-0 home-scroll-safe w-full max-w-[720px] lg:max-w-[960px] mx-auto px-[15px] sm:px-6 pt-3 pb-4 flex flex-col gap-[12px]">
        <div className="flex flex-col gap-[12px] sm:gap-4 w-full">
          {/* 1. Hero Bento Card (#FFF8EC + dashed #DD9A74 + translucent honey washi tape) */}
          <section className="washi-hero-card p-[14px] sm:p-5 flex items-center gap-3 sm:gap-5">
            <span className="washi-tape" aria-hidden="true" />
            <img
              src="/icons/hero_fox_step.svg"
              alt="和紙小狐狸步驟插圖"
              width={100}
              height={100}
              className="w-[84px] h-[84px] sm:w-[112px] sm:h-[112px] rounded-[20px] shrink-0 object-contain shadow-[0_4px_10px_rgba(120,82,48,0.12)]"
            />
            <div className="min-w-0 flex-1 flex flex-col items-start gap-1.5 sm:gap-2">
              <span className="washi-prep-pill">{copy.heroPaper}</span>
              <h1 className="hero-title font-black text-[#3B281E] m-0">
                {copy.heroTitle}
              </h1>
              <p className="text-[11.5px] sm:text-[13px] font-bold text-[#7C5E4B] leading-snug m-0">
                {copy.heroSub}
              </p>
              <button
                type="button"
                onClick={() => onStartModel('fox')}
                className="washi-cta w-full sm:w-auto sm:min-w-[200px] text-[13.5px] sm:text-[15px] mt-0.5"
              >
                {copy.heroCta}
              </button>
            </div>
          </section>

          {/* 2. 主題作品庫 (Filter chips + 13-model grid ordered Easy -> Hard -> Modular) */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 className="text-[11.5px] sm:text-xs font-black tracking-[0.03em] text-[#7C5E4B] m-0">
                主題作品庫
              </h2>
              <span className="text-[11px] font-extrabold text-[#7C5E4B] tabular-nums">
                已收集 {totalStars} / {ORIGAMI_MODEL_ORDER.length * 2} ★
              </span>
            </div>

            <div
              className="flex flex-nowrap overflow-x-auto gap-1.5 pb-0.5 chips-scroll"
              role="tablist"
              aria-label="篩選摺紙難度"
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

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-[10px] sm:gap-3">
              {visibleModels.map((m) => {
                const isFox = m.id === 'fox';
                const meta = DIFFICULTY_META[m.difficulty];
                const earnedStars =
                  (watchedModels.includes(m.id) ? 1 : 0) +
                  (photographedModels.includes(m.id) ? 1 : 0);
                const isMulti = m.sheetCount > 1;
                const isA4OrSquare = m.paperFormat === 'a4-or-square';
                const isRectA4 = m.paperFormat === 'rect-a4';

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onStartModel(m.id)}
                    className={`${
                      isFox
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
                            isFox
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
                            isFox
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
                        {isA4OrSquare && (
                          <span className="inline-flex items-center px-1.5 py-[1px] rounded-full text-[10px] font-extrabold bg-[#FBF0DD] text-[#7C3F21] border border-[#DFB775] leading-tight whitespace-nowrap">
                            A4 / 色紙
                          </span>
                        )}
                        {isRectA4 && (
                          <span className="inline-flex items-center px-1.5 py-[1px] rounded-full text-[10px] font-extrabold bg-[#FBF0DD] text-[#7C3F21] border border-[#DFB775] leading-tight whitespace-nowrap">
                            長方形／A4
                          </span>
                        )}
                        {isMulti && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full text-[10px] font-extrabold bg-[#EBF1F6] text-[#355473] border border-[#B8CDE0] leading-tight">
                            <Layers className="w-2.5 h-2.5" />
                            {m.sheetCount} 張
                          </span>
                        )}
                      </div>

                      <div
                        className={`font-black text-[13.5px] sm:text-[14.5px] leading-tight ${
                          isFox ? 'text-white' : 'text-[#3B281E]'
                        }`}
                      >
                        {m.name}
                      </div>

                      <div
                        className={`text-[11px] font-bold leading-snug tabular-nums ${
                          isFox ? 'text-white/90' : 'text-[#7C5E4B]'
                        }`}
                      >
                        {isMulti ? `${m.sheetSummary}・` : ''}
                        {m.totalSteps} 步
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. 摺紙小工具 */}
          <section className="flex flex-col gap-1.5 sm:gap-2">
            <h2 className="text-[11.5px] sm:text-xs font-black tracking-[0.03em] text-[#7C5E4B] px-0.5 m-0">
              摺紙小工具
            </h2>
            <div className="grid grid-cols-2 gap-[10px] sm:gap-3.5">
              <button
                type="button"
                onClick={() => onNavigateTab('classroom')}
                className="washi-card washi-card--dogear p-[14px] pr-6 sm:p-4 sm:pr-6 text-left flex flex-col justify-between gap-2 min-h-[92px] sm:min-h-[104px] cursor-pointer hover:bg-[#FFF8EC] active:translate-y-0.5 transition-colors"
              >
                <FileText className="w-[21px] h-[21px] text-[#4F759B]" strokeWidth={2.2} />
                <div>
                  <div className="font-black text-[14px] sm:text-[15px] text-[#3B281E] leading-tight">
                    折法小教室
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#7C5E4B] mt-0.5 leading-snug">
                    山折・谷折・翻面示範
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('gallery')}
                className="washi-card washi-card--dogear p-[14px] pr-6 sm:p-4 sm:pr-6 text-left flex flex-col justify-between gap-2 min-h-[92px] sm:min-h-[104px] cursor-pointer hover:bg-[#FFF8EC] active:translate-y-0.5 transition-colors"
              >
                <ImageIcon className="w-[21px] h-[21px] text-[#4F759B]" strokeWidth={2.2} />
                <div>
                  <div className="font-black text-[14px] sm:text-[15px] text-[#3B281E] leading-tight">
                    我的作品櫃
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#7C5E4B] mt-0.5 leading-snug">
                    拍下作品集滿星星貼紙
                  </div>
                </div>
              </button>
            </div>

            <div className="washi-tip-bar mt-0.5">{copy.tipBar}</div>
          </section>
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
