import React, { useEffect, useState } from 'react';
import { Play, Square } from 'lucide-react';
import {
  PLAN_A_WASHI_COLORS,
  SYMBOL_DEMOS,
  SymbolDemoId,
  buildSymbolDemoScene,
} from '../data/origamiCatalog';
import { CameraState, computeFitCamera } from '../engine/math3d';
import { speakZhTW, stopSpeech } from '../utils/speech';
import { PaperStage } from '../components/PaperStage';
import { TopBar } from '../components/TopBar';
import { AudioControls } from '../components/AudioControls';
import { BottomNav, NavTab } from '../components/BottomNav';

interface FoldClassroomScreenProps {
  paperHex: string;
  onChangeColor: (hex: string) => void;
  totalStars: number;
  bgmMuted: boolean;
  voiceMuted: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
  onNavigateTab: (tab: NavTab) => void;
}

function getFittedSymbolCamera(symbolId: SymbolDemoId): CameraState {
  const samples = [0, 0.25, 0.5, 0.75, 1].map((t) => buildSymbolDemoScene(symbolId, t));
  return computeFitCamera(samples, samples[0].defaultCamera);
}

export const FoldClassroomScreen: React.FC<FoldClassroomScreenProps> = ({
  paperHex,
  onChangeColor,
  totalStars,
  bgmMuted,
  voiceMuted,
  onToggleBgm,
  onToggleVoice,
  onNavigateTab,
}) => {
  const [symbolId, setSymbolId] = useState<SymbolDemoId>('valley');
  const [demoT, setDemoT] = useState(0);
  const [camera, setCamera] = useState<CameraState>(() => getFittedSymbolCamera('valley'));
  const [speaking, setSpeaking] = useState(false);

  const active = SYMBOL_DEMOS.find((s) => s.id === symbolId) || SYMBOL_DEMOS[0];
  const displayTitle = active.title.replace(/摺/g, '折');
  const displaySummary = active.summary
    .replace(/藍色虛線/g, '霧藍虛線')
    .replace(/紅橘色點劃線/g, '深陶紅點劃線');

  useEffect(() => {
    setCamera(getFittedSymbolCamera(symbolId));

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const cycle = ((now - start) / 2600) % 1.4;
      setDemoT(cycle <= 1 ? cycle : 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [symbolId]);

  useEffect(() => {
    if (voiceMuted) {
      stopSpeech();
      setSpeaking(false);
    }
  }, [voiceMuted]);

  useEffect(() => () => stopSpeech(), []);

  const handleSpeak = () => {
    if (speaking) {
      stopSpeech();
      return;
    }
    speakZhTW(`${displayTitle}。${displaySummary}`, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const scene = buildSymbolDemoScene(symbolId, demoT);

  return (
    <div className="app-shell">
      <TopBar
        title="折法小教室"
        rightExtra={
          <AudioControls
            bgmMuted={bgmMuted}
            voiceMuted={voiceMuted}
            onToggleBgm={onToggleBgm}
            onToggleVoice={onToggleVoice}
          />
        }
      />

      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain lg:overflow-hidden w-full max-w-[1040px] mx-auto px-[15px] sm:px-6 pb-2 flex flex-col justify-evenly lg:grid lg:grid-cols-[minmax(0,48fr)_minmax(0,52fr)] lg:gap-7 lg:items-center gap-2">
        <section className="flex flex-col items-center gap-1.5 shrink-0">
          <PaperStage
            scene={scene}
            paperHex={paperHex}
            viewMode="guide"
            camera={camera}
            onCameraChange={setCamera}
            sizeClassName="relative w-[min(78vw,340px,34dvh)] h-[min(78vw,340px,34dvh)] sm:w-[320px] sm:h-[320px] lg:w-[clamp(320px,34vw,440px)] lg:h-[clamp(320px,34vw,440px)] shrink-0 select-none"
          />
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-extrabold text-[#7C5E4B]">
            <span className="inline-flex items-center gap-1.5">
              <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true">
                <line x1="0" y1="4" x2="20" y2="4" stroke="#4F759B" strokeWidth="2.4" strokeDasharray="6 5" strokeLinecap="round" />
              </svg>
              谷折（霧藍虛線）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="24" height="8" viewBox="0 0 24 8" aria-hidden="true">
                <line x1="0" y1="4" x2="24" y2="4" stroke="#C4532E" strokeWidth="2.4" strokeDasharray="8 4 2 4" strokeLinecap="round" />
              </svg>
              山折（點劃線）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
                <line x1="0" y1="4" x2="18" y2="4" stroke="#B9A692" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              既有折痕
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-2.5 w-full shrink-0">
          <div className="washi-card washi-card--dogear p-3.5 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5 pr-4">
              {SYMBOL_DEMOS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSymbolId(item.id)}
                  className={`washi-chip ${symbolId === item.id ? 'is-active' : 'is-done'}`}
                >
                  {item.badge.replace('摺', '折')}
                </button>
              ))}
            </div>

            <div className="rounded-[14px] bg-[#FFF8EC] border border-dashed border-[#DD9A74] p-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-black text-base text-[#3B281E] m-0">
                  {displayTitle}
                </h1>
                <button
                  type="button"
                  onClick={handleSpeak}
                  aria-label={speaking ? '停止語音說明' : '朗讀折法說明'}
                  className={`washi-btn !min-h-[48px] !px-3 text-xs shrink-0 ${
                    speaking ? 'washi-btn-soft-active' : ''
                  }`}
                >
                  {speaking ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>{speaking ? '停止' : '朗讀'}</span>
                </button>
              </div>
              <p className="text-xs sm:text-[13px] font-bold text-[#7C5E4B] leading-snug m-0">
                {displaySummary}
              </p>
              <div className="text-xs font-extrabold text-[#A6421F]">
                💡 {active.tip}
              </div>
            </div>

            {/* Washi Paper Color Selector */}
            <div className="pt-1 border-t border-dashed border-[#E7D8C0] flex flex-col gap-1.5">
              <span className="text-[11px] font-black text-[#7C5E4B]">
                切換色紙顏色（同步套用到所有作品）
              </span>
              <div className="flex items-center justify-between gap-1">
                {PLAN_A_WASHI_COLORS.map((preset) => {
                  const isSel = preset.hex.toLowerCase() === paperHex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-label={`選擇${preset.name}`}
                      aria-pressed={isSel}
                      onClick={() => onChangeColor(preset.hex)}
                      className={`min-h-[48px] flex-1 rounded-[12px] border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#FCECE2] border-[#E06D43]'
                          : 'bg-[#FFFDF7] border-[#E7D8C0] hover:bg-[#FFF8EC]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-[#3B281E]/30 block"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span className="text-[10px] font-extrabold text-[#3B281E] leading-none">
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <BottomNav
        activeTab="classroom"
        onSelect={onNavigateTab}
        totalStars={totalStars}
      />
    </div>
  );
};
