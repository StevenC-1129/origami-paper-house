import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CreaseLine2D, PaperFormat } from '../data/origamiCatalog';
import type { PaperScene } from '../engine/craneGeometry';
import { CameraState, clamp, projectPoint } from '../engine/math3d';
import { PaperViewMode, renderPaperScene } from '../engine/paperRenderer';

interface PaperStageProps {
  scene: PaperScene;
  paperHex: string;
  viewMode: PaperViewMode;
  camera: CameraState;
  onCameraChange?: (next: CameraState) => void;
  interactiveFold?: boolean;
  foldProgress?: number;
  onFoldDrag?: (progress: number) => void;
  onFoldRelease?: (finalProgress: number) => void;
  onWrongGesture?: () => void;
  blingKey?: number;
  sizeClassName?: string;
  cpLines?: CreaseLine2D[];
  paperFormat?: PaperFormat;
  showCornerDiagram?: boolean;
  diagramKey?: string;
}

const SPARKLES = [
  { dx: '-96px', dy: '-82px', color: '#F2B84B', size: 22, delay: '0ms' },
  { dx: '98px', dy: '-74px', color: '#E06D43', size: 20, delay: '60ms' },
  { dx: '-108px', dy: '18px', color: '#4F759B', size: 18, delay: '110ms' },
  { dx: '110px', dy: '24px', color: '#E8A838', size: 22, delay: '80ms' },
  { dx: '-46px', dy: '-112px', color: '#EC7FA9', size: 18, delay: '140ms' },
  { dx: '48px', dy: '104px', color: '#F2B84B', size: 20, delay: '100ms' },
  { dx: '-64px', dy: '94px', color: '#E06D43', size: 16, delay: '160ms' },
  { dx: '68px', dy: '-106px', color: '#4F759B', size: 16, delay: '40ms' },
];

export const PaperStage: React.FC<PaperStageProps> = ({
  scene,
  paperHex,
  viewMode,
  camera,
  onCameraChange,
  interactiveFold = false,
  foldProgress = 0,
  onFoldDrag,
  onFoldRelease,
  onWrongGesture,
  blingKey = 0,
  sizeClassName,
  cpLines,
  paperFormat = 'square',
  showCornerDiagram = false,
  diagramKey,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageSize, setStageSize] = useState(300);
  const [pipExpanded, setPipExpanded] = useState(false);

  const hideGuides = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('hideGuides') === '1';
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    setPipExpanded(false);
  }, [diagramKey]);

  const isRectPaper = paperFormat === 'rect-a4' || paperFormat === 'a4-or-square';

  const dragRef = useRef<{
    pointerId: number;
    mode: 'orbit' | 'fold';
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
    startFold: number;
    guideDx: number;
    guideDy: number;
    guideLen: number;
    triggeredWrong: boolean;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const s = Math.max(160, Math.round(Math.min(rect.width, rect.height)));
      setStageSize(s);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.round(stageSize * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderPaperScene(ctx, scene, {
      paperHex,
      camera,
      size: stageSize,
      viewMode,
      showShadow: true,
      hideGuides,
    });
  }, [scene, paperHex, camera, stageSize, viewMode, hideGuides]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    let mode: 'orbit' | 'fold' = 'orbit';
    let guideDx = 0;
    let guideDy = -1;
    let guideLen = 120;

    if (interactiveFold && viewMode !== 'target' && onFoldDrag) {
      const fromPt = projectPoint(scene.dragGuide.from, camera, stageSize);
      const toPt = projectPoint(scene.dragGuide.to, camera, stageSize);
      const vx = toPt.x - fromPt.x;
      const vy = toPt.y - fromPt.y;
      const vLen = Math.hypot(vx, vy);
      const distFromHandle = Math.hypot(lx - fromPt.x, ly - fromPt.y);

      if (vLen > 16 && distFromHandle < stageSize * 0.26) {
        mode = 'fold';
        guideDx = vx / vLen;
        guideDy = vy / vLen;
        guideLen = Math.max(72, Math.min(stageSize * 0.56, vLen));
      }
    }

    dragRef.current = {
      pointerId: e.pointerId,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: camera.yaw,
      startPitch: camera.pitch,
      startFold: foldProgress,
      guideDx,
      guideDy,
      guideLen,
      triggeredWrong: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.mode === 'fold' && onFoldDrag) {
      const proj = dx * drag.guideDx + dy * drag.guideDy;
      if (proj < -32 && !drag.triggeredWrong) {
        drag.triggeredWrong = true;
        onWrongGesture?.();
      }
      const next = clamp(drag.startFold + proj / drag.guideLen, 0, 1);
      onFoldDrag(next);
    } else if (onCameraChange) {
      const yaw = drag.startYaw + dx * 0.011;
      const pitch = clamp(drag.startPitch + dy * 0.009, -1.2, 1.25);
      onCameraChange({ ...camera, yaw, pitch });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (drag.mode === 'fold' && onFoldRelease) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const proj = dx * drag.guideDx + dy * drag.guideDy;
      const finalProgress = clamp(drag.startFold + proj / drag.guideLen, 0, 1);
      onFoldRelease(finalProgress);
    }
    dragRef.current = null;
    if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      className={
        sizeClassName ||
        'relative w-[min(70vw,272px)] h-[min(70vw,272px)] sm:w-[300px] sm:h-[300px] lg:w-[356px] lg:h-[356px] shrink-0 select-none'
      }
    >
      {/* Warm Washi backdrop circle with soft dashed fold ring */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="47" fill="#FBF0DD" />
        <circle
          cx="50"
          cy="50"
          r="46.2"
          fill="none"
          stroke="#DD9A74"
          strokeWidth="0.9"
          strokeDasharray="3.2 2.8"
          strokeOpacity="0.65"
        />
      </svg>

      <canvas
        ref={canvasRef}
        className="paper-canvas relative z-10"
        data-yaw={camera.yaw.toFixed(3)}
        data-pitch={camera.pitch.toFixed(3)}
        data-zoom={camera.zoom.toFixed(2)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      {showCornerDiagram && Array.isArray(cpLines) && (
        <button
          id="corner-pip"
          type="button"
          onClick={() => setPipExpanded((v) => !v)}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={pipExpanded ? '縮小摺痕圖' : '放大摺痕圖'}
          aria-expanded={pipExpanded}
          className={`absolute top-0 right-0 z-20 w-[62px] h-[64px] sm:w-[78px] sm:h-[80px] rounded-[12px] bg-[#FFFDF9]/95 border border-[#DFC9AB] shadow-[0_4px_12px_rgba(102,68,38,0.16)] flex flex-col items-center justify-center p-1 cursor-pointer transition-transform duration-200 origin-top-right focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4F759B] ${
            pipExpanded ? 'scale-[1.7]' : 'scale-100 hover:scale-105'
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full flex-1 min-h-0 block"
            aria-hidden="true"
          >
            <rect
              x={isRectPaper ? '21' : '10'}
              y="10"
              width={isRectPaper ? '58' : '80'}
              height="80"
              fill="#FFFDF7"
              stroke="#B9A692"
              strokeWidth="1.6"
            />
            {cpLines.map((ln, idx) => (
              <line
                key={idx}
                x1={ln.x1}
                y1={ln.y1}
                x2={ln.x2}
                y2={ln.y2}
                strokeWidth={ln.kind === 'existing' ? '1.4' : '2.5'}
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
          <span className="text-[8px] sm:text-[9px] font-black leading-none text-[#7C5E4B] tracking-tight pt-0.5">
            摺痕圖
          </span>
        </button>
      )}

      {blingKey > 0 && (
        <div
          key={blingKey}
          className="absolute inset-0 pointer-events-none z-20 overflow-visible"
          aria-hidden="true"
        >
          {SPARKLES.map((s, idx) => (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              className="bling-star"
              style={
                {
                  width: s.size,
                  height: s.size,
                  '--dx': s.dx,
                  '--dy': s.dy,
                  animationDelay: s.delay,
                } as React.CSSProperties
              }
            >
              <path
                d="M12 1l2.8 7.5L22 12l-7.2 3.5L12 23l-2.8-7.5L2 12l7.2-3.5L12 1z"
                fill={s.color}
                stroke="#3B281E"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
};
