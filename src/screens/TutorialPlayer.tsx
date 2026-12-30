import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  List,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Star,
  Undo2,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  DifficultyTier,
  ORIGAMI_MODELS,
  ORIGAMI_MODEL_ORDER,
  OrigamiModelId,
  buildOrigamiScene,
  getStepDiagramT,
} from '../data/origamiCatalog';
import { CameraState, computeFitCamera } from '../engine/math3d';
import { speakZhTW, stopSpeech } from '../utils/speech';
import { PaperStage } from '../components/PaperStage';
import { OrigamiThumb } from '../components/OrigamiThumb';
import { ModalDialog } from '../components/ModalDialog';
import { TopBar } from '../components/TopBar';
import { AudioControls } from '../components/AudioControls';

interface TutorialPlayerProps {
  modelId: OrigamiModelId;
  initialStepIndex?: number;
  paperHex: string;
  bgmMuted: boolean;
  voiceMuted: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
  onBackHome: () => void;
  onSwitchModel: (modelId: OrigamiModelId) => void;
  onCompleteModel: (modelId: OrigamiModelId) => void;
  onOpenGallery: () => void;
}

function computeFittedStepCamera(
  modelId: OrigamiModelId,
  stepIdx: number,
  paperHex: string,
  prevZoom?: number
): CameraState {
  const samples = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    buildOrigamiScene(modelId, stepIdx, t, { primaryHex: paperHex })
  );
  const fit = computeFitCamera(samples, samples[0].defaultCamera);
  if (prevZoom !== undefined && prevZoom > 0 && fit.zoom > prevZoom * 1.12) {
    return {
      ...fit,
      zoom: Number((prevZoom * 1.12).toFixed(3)),
    };
  }
  return fit;
}

export const TutorialPlayer: React.FC<TutorialPlayerProps> = ({
  modelId,
  initialStepIndex = 0,
  paperHex,
  bgmMuted,
  voiceMuted,
  onToggleBgm,
  onToggleVoice,
  onBackHome,
  onSwitchModel,
  onCompleteModel,
  onOpenGallery,
}) => {
  const spec = ORIGAMI_MODELS[modelId];
  const [stepIdx, setStepIdx] = useState(
    Math.max(0, Math.min(spec.totalSteps - 1, initialStepIndex))
  );
  const [progressT, setProgressT] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [segmentDone, setSegmentDone] = useState(false);
  const [gentleHint, setGentleHint] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogDiff, setCatalogDiff] = useState<'all' | DifficultyTier>('all');
  const [blingKey, setBlingKey] = useState(0);
  const [flapPhase, setFlapPhase] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [showCp, setShowCp] = useState(false);

  const hideGuides = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('hideGuides') === '1';
    } catch {
      return false;
    }
  }, []);

  const step = spec.steps[Math.min(stepIdx, spec.totalSteps - 1)];
  const stage = spec.stages[step.stageIndex];
  const isFinalStep = stepIdx === spec.totalSteps - 1;
  const allComplete = isFinalStep && segmentDone;

  const [camera, setCamera] = useState<CameraState>(() =>
    computeFittedStepCamera(modelId, stepIdx, paperHex)
  );

  const prevStepRef = useRef<{ modelId: OrigamiModelId; stepIdx: number; zoom: number } | null>(
    null
  );
  const animRafRef = useRef<number | null>(null);
  const autoDelayRef = useRef<number | null>(null);
  const flapRafRef = useRef<number | null>(null);
  const awardedRef = useRef<boolean>(false);
  const visitedStepsRef = useRef<Set<number>>(
    new Set([Math.max(0, Math.min(spec.totalSteps - 1, initialStepIndex))])
  );
  const isFinalStepRef = useRef<boolean>(isFinalStep);
  isFinalStepRef.current = isFinalStep;

  const cancelAnim = useCallback(() => {
    if (autoDelayRef.current !== null) {
      window.clearTimeout(autoDelayRef.current);
      autoDelayRef.current = null;
    }
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const animateToEnd = useCallback(
    (fromT: number) => {
      cancelAnim();
      setGentleHint(null);
      setIsPlaying(true);
      const startTime = performance.now();
      const duration = Math.max(520, (1 - fromT) * 2000);

      const tick = (now: number) => {
        const frac = Math.min(1, (now - startTime) / duration);
        const nextT = fromT + (1 - fromT) * frac;
        setProgressT(nextT);
        if (frac < 1) {
          animRafRef.current = requestAnimationFrame(tick);
        } else {
          animRafRef.current = null;
          setIsPlaying(false);
          if (isFinalStepRef.current) {
            setSegmentDone(true);
            setBlingKey((k) => k + 1);
          }
        }
      };
      animRafRef.current = requestAnimationFrame(tick);
    },
    [cancelAnim]
  );

  // Reset state when switching models
  useEffect(() => {
    const startIdx = Math.max(0, Math.min(ORIGAMI_MODELS[modelId].totalSteps - 1, initialStepIndex));
    setStepIdx(startIdx);
    prevStepRef.current = null;
    awardedRef.current = false;
    visitedStepsRef.current = new Set([startIdx]);
    setShowWhy(false);
    setShowCp(false);
  }, [modelId, initialStepIndex]);

  // Reset view & auto-play clear step demonstration (380ms crease preview -> 2000ms smooth 3D fold)
  useEffect(() => {
    visitedStepsRef.current.add(stepIdx);
    cancelAnim();
    const prev = prevStepRef.current;
    const prevZoom =
      prev && prev.modelId === modelId && stepIdx === prev.stepIdx + 1
        ? prev.zoom
        : undefined;
    const nextCam = computeFittedStepCamera(modelId, stepIdx, paperHex, prevZoom);
    prevStepRef.current = { modelId, stepIdx, zoom: nextCam.zoom };
    setCamera(nextCam);
    setProgressT(0);
    setSegmentDone(false);
    setGentleHint(null);
    autoDelayRef.current = window.setTimeout(() => {
      autoDelayRef.current = null;
      animateToEnd(0);
    }, 380);
    return () => {
      cancelAnim();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelId, stepIdx, cancelAnim, animateToEnd]);

  // Auto-speak whenever step changes (unless muted)
  useEffect(() => {
    if (!voiceMuted) {
      speakZhTW(`${step.actionTitle}。${step.prompt}`, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
    return () => stopSpeech();
  }, [voiceMuted, stepIdx, modelId, step.actionTitle, step.prompt]);

  // Award watched star (+1) strictly once every step 0..totalSteps-1 has been visited
  useEffect(() => {
    if (
      allComplete &&
      !awardedRef.current &&
      visitedStepsRef.current.size >= spec.totalSteps
    ) {
      awardedRef.current = true;
      onCompleteModel(modelId);
    }
  }, [allComplete, modelId, onCompleteModel, spec.totalSteps]);

  // Idle flapping / happy bob / spin / morph after completion
  useEffect(() => {
    if (!allComplete) {
      if (flapRafRef.current !== null) {
        cancelAnimationFrame(flapRafRef.current);
        flapRafRef.current = null;
      }
      return;
    }
    const start = performance.now();
    const loop = (now: number) => {
      setFlapPhase(((now - start) / 1000) * 2.5);
      flapRafRef.current = requestAnimationFrame(loop);
    };
    flapRafRef.current = requestAnimationFrame(loop);
    return () => {
      if (flapRafRef.current !== null) {
        cancelAnimationFrame(flapRafRef.current);
        flapRafRef.current = null;
      }
    };
  }, [allComplete]);

  useEffect(
    () => () => {
      cancelAnim();
      stopSpeech();
    },
    [cancelAnim]
  );

  const handleReplaySpeech = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    speakZhTW(`${step.actionTitle}。${step.prompt}`, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      cancelAnim();
      stopSpeech();
      return;
    }
    const startFrom = progressT >= 0.99 ? 0 : progressT;
    if (startFrom === 0) {
      setProgressT(0);
      if (!voiceMuted) {
        speakZhTW(`${step.actionTitle}。${step.prompt}`, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    }
    setSegmentDone(false);
    animateToEnd(startFrom);
  };

  const handlePrev = () => {
    cancelAnim();
    stopSpeech();
    if (segmentDone) {
      setSegmentDone(false);
      setProgressT(0);
      return;
    }
    if (stepIdx > 0) setStepIdx((i) => i - 1);
  };

  const handleNext = () => {
    cancelAnim();
    stopSpeech();
    if (isFinalStep) {
      if (!segmentDone) {
        setProgressT(1);
        setSegmentDone(true);
        setBlingKey((k) => k + 1);
      } else {
        setStepIdx(0);
        awardedRef.current = false;
      }
      return;
    }
    setStepIdx((i) => Math.min(spec.totalSteps - 1, i + 1));
  };

  const displayT = segmentDone ? 1 : progressT;
  const watchedAllSteps = visitedStepsRef.current.size >= spec.totalSteps;
  const diagramT = getStepDiagramT(modelId, stepIdx, displayT);
  const activeScene = buildOrigamiScene(modelId, stepIdx, displayT, {
    flapPhase,
    primaryHex: paperHex,
  });
  const diagramScene = buildOrigamiScene(modelId, stepIdx, diagramT, {
    primaryHex: paperHex,
  });
  const diagramKey = `${modelId}-${stepIdx}-${diagramT}`;
  const headerProgress =
    ((stepIdx + (segmentDone ? 1 : displayT)) / spec.totalSteps) * 100;

  return (
    <div className="app-shell">
      <TopBar
        title={
          spec.stages.length > 1
            ? `${spec.shortName}・${stage.index}/${spec.stages.length}`
            : spec.name
        }
        leftAction={
          <button
            type="button"
            id="go-back"
            onClick={() => {
              stopSpeech();
              onBackHome();
            }}
            aria-label="返回作品庫"
            className="washi-btn !min-h-[48px] !min-w-[48px] !px-0 sm:!px-2.5 text-xs shrink-0"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2.6} />
            <span className="hidden sm:inline">返回</span>
          </button>
        }
        rightExtra={
          <div className="flex items-center gap-1.5">
            <AudioControls
              bgmMuted={bgmMuted}
              voiceMuted={voiceMuted}
              onToggleBgm={onToggleBgm}
              onToggleVoice={onToggleVoice}
              compactOnMobile
            />
            <button
              type="button"
              id="header-action"
              onClick={() => setCatalogOpen(true)}
              aria-label="開啟目錄"
              className="washi-btn !min-h-[48px] !min-w-[48px] !px-0 sm:!px-2.5 text-xs shrink-0"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">目錄</span>
            </button>
          </div>
        }
      />

      <div className="washi-progress-wrap">
        <div
          className="washi-progress-bar"
          style={{ width: `${Math.min(100, Math.max(5, headerProgress))}%` }}
        />
      </div>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain lg:overflow-hidden w-full max-w-[1120px] mx-auto px-[15px] sm:px-6 py-2 flex flex-col justify-start lg:justify-center gap-2">
        <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[minmax(0,48fr)_minmax(0,52fr)] lg:gap-7 lg:items-center justify-start sm:justify-evenly lg:justify-center gap-2.5">
          {/* Left 3D Stage + Interactive Fold Scrubber */}
          <section className="flex flex-col items-center justify-center gap-1.5 shrink-0">
            <div className="washi-prep-pill max-w-full truncate shrink-0">
              {spec.prepPill}
            </div>

            <PaperStage
              scene={activeScene}
              paperHex={paperHex}
              viewMode={segmentDone ? 'target' : 'guide'}
              camera={camera}
              onCameraChange={setCamera}
              interactiveFold={!segmentDone}
              foldProgress={progressT}
              onFoldDrag={(next) => {
                cancelAnim();
                setProgressT(next);
              }}
              onFoldRelease={(finalT) => {
                if (finalT >= 0.42) animateToEnd(finalT);
                else setProgressT(0);
              }}
              onWrongGesture={() => setGentleHint(step.gentleRetryHint)}
              blingKey={blingKey}
              cpLines={step.cpLines}
              paperFormat={spec.paperFormat}
              showCornerDiagram={!allComplete && !segmentDone}
              diagramScene={diagramScene}
              diagramKey={diagramKey}
              sizeClassName="relative w-[min(80vw,340px,35dvh)] h-[min(80vw,340px,35dvh)] sm:w-[320px] sm:h-[320px] lg:w-[clamp(320px,34vw,440px)] lg:h-[clamp(320px,34vw,440px)] shrink-0 select-none"
            />

            {/* Dynamic Yoshizawa-Randlett crease legend strip (shows only active kinds) */}
            {!allComplete && (() => {
              const hasValley = activeScene.creases.some((c) => c.kind === 'valley');
              const hasMountain = activeScene.creases.some((c) => c.kind === 'mountain');
              const hasRef = activeScene.creases.some((c) => c.kind === 'reference');
              if (!hasValley && !hasMountain) return null;
              const legendOpacity = hideGuides ? 0 : (activeScene.arrowOpacity ?? 1);
              return (
                <div
                  id="stage-crease-legend"
                  aria-hidden={hideGuides || legendOpacity <= 0.02}
                  style={{
                    opacity: legendOpacity,
                    transition: 'opacity 120ms linear',
                    pointerEvents: 'none',
                  }}
                  className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-2.5 py-0.5 rounded-full bg-[#FFFDF7]/95 border border-[#E7D8C0] text-[10.5px] sm:text-[11px] font-extrabold text-[#5E4535] shadow-[0_2px_6px_rgba(108,70,36,0.08)] shrink-0"
                >
                  {hasValley && (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true">
                        <line x1="0" y1="4" x2="20" y2="4" stroke="#4F759B" strokeWidth="2.3" strokeDasharray="6 5" strokeLinecap="round" />
                      </svg>
                      谷折
                    </span>
                  )}
                  {hasMountain && (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <svg width="24" height="8" viewBox="0 0 24 8" aria-hidden="true">
                        <line x1="0" y1="4" x2="24" y2="4" stroke="#C4532E" strokeWidth="2.3" strokeDasharray="8 4 2 4" strokeLinecap="round" />
                      </svg>
                      山折
                    </span>
                  )}
                  {hasRef && (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <svg width="14" height="8" viewBox="0 0 14 8" aria-hidden="true">
                        <line x1="0" y1="4" x2="14" y2="4" stroke="#B9A692" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                      參考線
                    </span>
                  )}
                </div>
              );
            })()}

            {/* Interactive fold scrubber */}
            <div className="max-w-[300px] sm:max-w-[320px] lg:max-w-[clamp(300px,32vw,410px)] w-full flex items-center gap-2 px-1 shrink-0">
              <span className="text-[11px] font-extrabold text-[#7C5E4B] shrink-0">展開</span>
              <input
                id="fold-scrubber"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={Number(displayT.toFixed(2))}
                aria-label="手動拖動觀看摺疊過程"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  cancelAnim();
                  setGentleHint(null);
                  setProgressT(next);
                  if (next < 0.99) setSegmentDone(false);
                }}
                className="washi-slider flex-1"
              />
              <span className="text-[11px] font-extrabold text-[#7C5E4B] shrink-0">摺好</span>
            </div>

            {gentleHint ? (
              <div className="min-h-[48px] pl-3 pr-0 py-0 rounded-[24px] bg-[#FBE6D8] border border-[#DD9A74] text-[#A6421F] text-xs font-extrabold max-w-full flex items-center gap-2 shrink-0">
                <span className="flex-1 min-w-0 leading-tight truncate">{gentleHint}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGentleHint(null);
                    setProgressT(0);
                  }}
                  className="inline-flex items-center justify-center gap-1 min-h-[48px] min-w-[48px] px-3 rounded-full bg-[#FFFDF7] border border-[#DD9A74] text-[#C4532E] shrink-0"
                >
                  <Undo2 className="w-3 h-3" />
                  重試
                </button>
              </div>
            ) : (
              <div className="px-3 py-0.5 sm:py-1 rounded-full bg-[#FFFDF7] border border-[#E7D8C0] text-[#7C5E4B] text-[11px] sm:text-xs font-extrabold text-center max-w-full truncate shrink-0 shadow-[0_2px_8px_rgba(108,70,36,0.09)]">
                {allComplete
                  ? watchedAllSteps
                    ? `🎉 ${spec.name}看完教學囉！獲得 1 顆星星（拍照再＋1★）`
                    : '🎉 抵達最後一步！從頭完整看完每一步可獲得 1 顆星星'
                  : step.introPill}
              </div>
            )}
          </section>

          {/* Right Coach Card with Integrated 3 Large Step Buttons */}
          <section className="flex flex-col w-full shrink-0">
            <div className="washi-card washi-card--dogear p-3 sm:p-5 flex flex-col gap-2">
              {/* Stage title + counter */}
              <div className="flex items-start justify-between gap-2 pr-4">
                <h1 className="font-black text-[14.5px] sm:text-lg text-[#3B281E] leading-tight m-0">
                  {stage.title}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0 ${
                    allComplete
                      ? 'bg-[#E8A838] text-[#3B281E]'
                      : 'bg-[#F4E6CE] text-[#7C3F21]'
                  }`}
                >
                  {allComplete
                    ? '完成 ✓'
                    : `第 ${step.globalIndex + 1} / ${spec.totalSteps} 步`}
                </span>
              </div>

              {/* Action hero + voice replay */}
              <div className="flex items-center gap-2.5">
                <div className="px-2.5 py-1.5 rounded-[12px] bg-[#FBF0DD] border border-[#E7D4B3] font-black text-xs sm:text-sm text-[#7C3F21] shrink-0">
                  {allComplete ? '完成' : step.badge}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-black text-[14.5px] sm:text-lg text-[#3B281E] leading-tight">
                    {allComplete ? `🎉 ${spec.name}完成啦！` : step.actionTitle}
                  </div>
                  <div className="text-[11.5px] sm:text-[13px] font-bold text-[#7C5E4B] leading-snug mt-0.5">
                    {allComplete
                      ? '可以拍張照收進作品櫃，或再摺一次送給家人！'
                      : step.prompt}
                  </div>
                </div>
                <button
                  type="button"
                  id="pl-speak"
                  onClick={handleReplaySpeech}
                  aria-label={isSpeaking ? '停止語音說明' : '重聽這一步的語音說明'}
                  className={`washi-btn w-12 min-h-[48px] !p-1 flex flex-col items-center justify-center gap-0.5 text-[10px] leading-none sm:w-auto sm:flex-row sm:!px-3 sm:gap-1.5 sm:text-xs shrink-0 ${
                    isSpeaking ? 'washi-btn-soft-active' : 'washi-btn-tint'
                  }`}
                >
                  {isSpeaking ? (
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  ) : (
                    <RotateCcw className="w-4 h-4 shrink-0" />
                  )}
                  <span className="whitespace-nowrap font-extrabold">
                    {isSpeaking ? '停止' : '重聽'}
                  </span>
                </button>
              </div>

              {/* Step chips */}
              <div
                className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5 max-h-[96px] chips-scroll py-0.5"
                role="tablist"
                aria-label="本段步驟"
              >
                {stage.steps.map((st) => {
                  const isAct = st.globalIndex === stepIdx;
                  const isPast = st.globalIndex < stepIdx || allComplete;
                  return (
                    <button
                      key={st.globalIndex}
                      type="button"
                      role="tab"
                      aria-selected={isAct}
                      onClick={() => setStepIdx(st.globalIndex)}
                      className={`washi-chip shrink-0 ${
                        isAct ? 'is-active' : isPast ? 'is-done' : ''
                      }`}
                    >
                      {st.chipLabel}
                    </button>
                  );
                })}
              </div>

              {/* Tip bar */}
              <div className="washi-tip-bar !py-1.5 sm:!py-2.5">
                {allComplete
                  ? watchedAllSteps
                    ? '✨ 看完所有步驟已得 1 顆星！幫作品拍張照再拿第 2 顆星'
                    : '✨ 幫作品拍張照可領 1 顆星；從第 1 步完整看完也能再拿 1 顆星'
                  : step.mnemonic}
              </div>

              {/* Expandable Why & Crease Pattern toggles (G4: keep CP accessible on completion screen) */}
              <div className="flex flex-col gap-1.5">
                {!allComplete ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowWhy((v) => !v)}
                      aria-expanded={showWhy}
                      className={`washi-btn !min-h-[48px] text-xs ${
                        showWhy ? 'washi-btn-blue' : ''
                      }`}
                    >
                      <Lightbulb className="w-4 h-4 text-[#E8A838]" />
                      <span>為什麼這樣折？</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCp((v) => !v)}
                      aria-expanded={showCp}
                      className={`washi-btn !min-h-[48px] text-xs ${
                        showCp ? 'washi-btn-blue' : ''
                      }`}
                    >
                      <Compass className="w-4 h-4 text-[#4F759B]" />
                      <span>展開折痕圖</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    id="cp-toggle-complete"
                    onClick={() => setShowCp((v) => !v)}
                    aria-expanded={showCp}
                    className={`washi-btn !min-h-[48px] text-xs w-full ${
                      showCp ? 'washi-btn-blue' : ''
                    }`}
                  >
                    <Compass className="w-4 h-4 text-[#4F759B]" />
                    <span>展開折痕圖</span>
                  </button>
                )}

                {!allComplete && showWhy && (
                  <div className="rounded-[12px] bg-[#EFF4F8] border border-[#C8D7E6] p-2.5 text-xs font-bold text-[#355473] leading-snug">
                    💡 {step.whyCard}
                  </div>
                )}

                {showCp && (
                  <div className="rounded-[12px] bg-[#FFF8EC] border border-[#E7D8C0] p-2.5 flex items-center gap-3">
                    <svg
                      viewBox="0 0 100 100"
                      className="w-20 h-20 shrink-0 bg-[#FFFDF7] rounded-lg border border-[#E7D4B3]"
                      aria-label="展開折痕圖預覽"
                    >
                      <rect
                        x={
                          spec.paperFormat === 'a4-or-square' || spec.paperFormat === 'rect-a4'
                            ? '21'
                            : '10'
                        }
                        y="10"
                        width={
                          spec.paperFormat === 'a4-or-square' || spec.paperFormat === 'rect-a4'
                            ? '58'
                            : '80'
                        }
                        height="80"
                        fill="#FFFDF7"
                        stroke="#B9A692"
                        strokeWidth="1.5"
                      />
                      {step.cpLines.map((ln, idx) => (
                        <line
                          key={idx}
                          x1={ln.x1}
                          y1={ln.y1}
                          x2={ln.x2}
                          y2={ln.y2}
                          strokeWidth={ln.kind === 'existing' ? '1.4' : '2.4'}
                          className={
                            ln.kind === 'valley'
                              ? 'crease-valley'
                              : ln.kind === 'mountain'
                              ? 'crease-mountain'
                              : 'crease-existing'
                          }
                        />
                      ))}
                    </svg>
                    <div className="text-[11px] font-bold text-[#7C5E4B] leading-snug">
                      <div className="font-black text-[#3B281E] mb-0.5">
                        {spec.paperFormat === 'rect-a4' || spec.paperFormat === 'a4-or-square'
                          ? '展開折痕圖（整張紙還原攤平・A4）'
                          : spec.sheetCount >= 6
                          ? '展開折痕圖（整張紙還原攤平・7.5×7.5 cm）'
                          : '展開折痕圖（整張紙還原攤平・15×15 cm）'}
                      </div>
                      <div>藍虛線＝谷折・深陶紅點劃線＝山折・細褐＝既有折痕</div>
                      {modelId === 'shuriken' ? (
                        <div className="text-[#A6421F] mt-0.5">
                          ※ 此為零件 A；零件 B 的折痕為左右鏡像對稱。
                        </div>
                      ) : spec.sheetCount > 1 ? (
                        <div className="text-[#A6421F] mt-0.5">
                          ※ 此為單張零件的展開折痕圖，共需摺出 {spec.sheetCount} 張零件組合。
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>

              {/* Integrated 3 Large Step Buttons (>= 52px hands-busy friendly) */}
              <div className="pt-2 border-t border-dashed border-[#E7D8C0] grid grid-cols-3 gap-2">
                <button
                  type="button"
                  id="pl-prev"
                  onClick={handlePrev}
                  disabled={stepIdx === 0 && !segmentDone}
                  className="washi-btn washi-btn-step !px-1.5 !gap-1 text-[13px] sm:text-[15px] whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4 hidden sm:inline shrink-0" />
                  <span>上一步</span>
                </button>

                <button
                  type="button"
                  id="pl-play"
                  onClick={allComplete ? onOpenGallery : handleTogglePlay}
                  className="washi-btn washi-btn-step washi-btn-tint !px-1.5 !gap-1 text-[13px] sm:text-[15px] whitespace-nowrap"
                >
                  {allComplete ? (
                    <>
                      <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C4532E] shrink-0" />
                      <span>拍照收藏</span>
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current text-[#C4532E] shrink-0" />
                      <span>暫停</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current text-[#C4532E] shrink-0" />
                      <span>重播動畫</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  id="pl-next"
                  onClick={handleNext}
                  className="washi-cta washi-btn-step !px-1.5 !gap-1 text-[13px] sm:text-[15px] whitespace-nowrap"
                >
                  <span>
                    {allComplete
                      ? '再摺一次'
                      : isFinalStep
                      ? '完成作品'
                      : '下一步'}
                  </span>
                  {!allComplete && <ChevronRight className="w-4 h-4 hidden sm:inline shrink-0" />}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Catalog Modal — current model stages first + searchable 50-model switcher */}
      <ModalDialog
        open={catalogOpen}
        title="段落導覽與切換作品"
        onClose={() => setCatalogOpen(false)}
      >
        <div className="flex flex-col gap-3">
          {spec.stages.length > 1 && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-black text-[#7C5E4B]">
                {spec.name}・段落導覽
              </div>
              {spec.stages.map((st) => {
                const isCurrent = st.index === stage.index;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setStepIdx(st.stepStart);
                      setCatalogOpen(false);
                    }}
                    className={`w-full min-h-[48px] text-left p-3 rounded-[14px] border flex items-start justify-between gap-2 cursor-pointer ${
                      isCurrent
                        ? 'bg-[#FFF8EC] border-[#DD9A74]'
                        : 'bg-[#FFFDF7] border-[#E7D8C0] hover:bg-[#FFF8EC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black text-sm text-[#3B281E]">{st.title}</div>
                      <p className="text-xs font-bold text-[#7C5E4B] mt-0.5 leading-snug m-0">
                        {st.summary}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 tabular-nums flex items-center gap-0.5 ${
                        isCurrent
                          ? 'bg-[#E06D43] text-white'
                          : 'bg-[#F4E6CE] text-[#7C3F21]'
                      }`}
                    >
                      {isCurrent ? (
                        <>
                          <Star className="w-3 h-3 fill-current" />
                          目前
                        </>
                      ) : (
                        `${st.steps.length} 步`
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className={`${spec.stages.length > 1 ? 'pt-2 border-t border-dashed border-[#E7D8C0] ' : ''}flex flex-col gap-2`}>
            <div className="text-xs font-black text-[#7C5E4B]">
              切換其他作品（共 {ORIGAMI_MODEL_ORDER.length} 件）
            </div>

            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#7C5E4B] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="搜尋作品..."
                aria-label="搜尋切換作品"
                className="w-full min-h-[48px] pl-9 pr-12 rounded-[12px] bg-[#FFFDF7] border border-[#E7D8C0] text-xs font-bold text-[#3B281E] focus:outline-none focus:border-[#E06D43]"
              />
              {catalogQuery && (
                <button
                  type="button"
                  onClick={() => setCatalogQuery('')}
                  aria-label="清除搜尋"
                  className="absolute right-0 w-12 h-12 min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-lg text-[#7C5E4B]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-nowrap overflow-x-auto gap-1.5 chips-scroll pb-0.5">
              {(
                [
                  ['all', '全部'],
                  ['easy', '簡單'],
                  ['medium', '進階'],
                  ['hard', '挑戰'],
                  ['modular', '組合'],
                ] as const
              ).map(([fid, label]) => (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setCatalogDiff(fid)}
                  className={`washi-chip shrink-0 whitespace-nowrap ${
                    catalogDiff === fid ? 'is-active' : ''
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-0.5">
              {ORIGAMI_MODEL_ORDER.filter((id) => {
                const m = ORIGAMI_MODELS[id];
                if (catalogDiff !== 'all' && m.difficulty !== catalogDiff) return false;
                const q = catalogQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  m.name.toLowerCase().includes(q) ||
                  m.shortName.toLowerCase().includes(q) ||
                  m.subtitle.toLowerCase().includes(q)
                );
              }).map((id) => {
                const m = ORIGAMI_MODELS[id];
                const meta = DIFFICULTY_META[m.difficulty];
                const active = modelId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSwitchModel(id);
                      setCatalogOpen(false);
                    }}
                    className={`p-2 min-h-[48px] rounded-[14px] border text-left cursor-pointer flex items-center gap-2 transition-colors ${
                      active
                        ? 'bg-[#FCECE2] border-[#E06D43]'
                        : 'bg-[#FFFDF7] border-[#E7D8C0] hover:bg-[#FFF8EC]'
                    }`}
                  >
                    <OrigamiThumb
                      modelId={id}
                      className="w-10 h-10 rounded-[10px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-xs text-[#3B281E] truncate">
                        {m.name}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                        <span
                          className="px-1.5 py-[1px] rounded-full text-[10px] font-extrabold border"
                          style={{
                            backgroundColor: meta.badgeBg,
                            color: meta.badgeText,
                            borderColor: meta.badgeBorder,
                          }}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="text-[10px] font-bold text-[#7C5E4B] tabular-nums">
                          {m.sheetCount > 1 ? `${m.sheetCount}張・` : ''}{m.totalSteps}步
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
