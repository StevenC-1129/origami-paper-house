import React from 'react';
import {
  ORIGAMI_MODELS,
  OrigamiModelId,
  buildOrigamiScene,
} from '../data/origamiCatalog';
import { CameraState, Vec3, dot, norm, rotateCamera } from '../engine/math3d';
import { sortFacesForCamera } from '../engine/paperRenderer';

interface OrigamiThumbProps {
  modelId: OrigamiModelId;
  className?: string;
}

const LEGACY_THUMB_IDS = new Set<OrigamiModelId>([
  'fox',
  'cup',
  'heart',
  'dart_plane',
  'loop_plane',
  'boomerang_plane',
  'distance_plane',
  'boat',
  'kabuto',
  'crane',
  'shuriken',
  'sonobe',
  'magicstar',
]);

interface ProjectedThumbData {
  polys: Array<{ points: string; fill: string }>;
  decos: Array<
    | { kind: 'dot'; cx: number; cy: number; r: number; fill: string }
    | { kind: 'poly'; points: string; fill: string }
  >;
}

const THUMB_CACHE = new Map<OrigamiModelId, ProjectedThumbData>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeThumbColor(rgb: [number, number, number], factor: number): string {
  const r = Math.round(Math.max(0, Math.min(255, rgb[0] * factor)));
  const g = Math.round(Math.max(0, Math.min(255, rgb[1] * factor)));
  const b = Math.round(Math.max(0, Math.min(255, rgb[2] * factor)));
  return `rgb(${r},${g},${b})`;
}

function getProjectedThumb(modelId: OrigamiModelId): ProjectedThumbData {
  const cached = THUMB_CACHE.get(modelId);
  if (cached) return cached;

  const spec = ORIGAMI_MODELS[modelId];
  const primaryHex = spec.thumbHex || '#E06D43';
  const scene = buildOrigamiScene(modelId, spec.totalSteps - 1, 1, {
    primaryHex,
  });
  const cam: CameraState = spec.thumbCamera ?? {
    yaw: scene.defaultCamera.yaw,
    pitch: scene.defaultCamera.pitch * 0.65,
    zoom: 1,
  };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const expand = (v: Vec3) => {
    const r = rotateCamera(v, cam.yaw, cam.pitch);
    if (r[0] < minX) minX = r[0];
    if (r[0] > maxX) maxX = r[0];
    if (-r[1] < minY) minY = -r[1];
    if (-r[1] > maxY) maxY = -r[1];
  };

  for (const f of scene.faces) {
    for (const v of f.verts) expand(v);
  }
  if (!Number.isFinite(minX)) {
    const empty: ProjectedThumbData = { polys: [], decos: [] };
    THUMB_CACHE.set(modelId, empty);
    return empty;
  }

  const size = 80;
  const targetSpan = 58;
  const span = Math.max(1e-4, Math.max(maxX - minX, maxY - minY));
  const scale = targetSpan / span;
  const cx0 = (minX + maxX) * 0.5;
  const cy0 = (minY + maxY) * 0.5;
  const half = size * 0.5;

  const sorted = sortFacesForCamera(
    scene.faces,
    cam,
    size,
    Boolean(scene.sortByLayer),
    'ortho',
    { cx0, cy0, scale, half }
  );

  const coloredRgb = hexToRgb(primaryHex);
  const whiteRgb: [number, number, number] = [255, 248, 236];
  const lightDir = norm([-0.36, 0.58, 0.74]);

  const polys = sorted.map((item) => {
    const { face, screenVerts, nCam } = item;
    const frontFacing = nCam[2] >= 0;
    const frontIsColored = face.frontIsColored !== false;
    let isColored = frontFacing ? frontIsColored : !frontIsColored;
    if (face.doubleSidedColor === 'colored') isColored = true;
    if (face.doubleSidedColor === 'white') isColored = false;

    const rgb = face.customHex ? hexToRgb(face.customHex) : coloredRgb;
    const absN: Vec3 = [nCam[0], nCam[1], Math.abs(nCam[2])];
    const lambert = Math.max(0, dot(absN, lightDir));
    const shade = isColored ? 0.88 + lambert * 0.16 : 0.94 + lambert * 0.08;
    const points = screenVerts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return {
      points,
      fill: shadeThumbColor(isColored ? rgb : whiteRgb, shade),
    };
  });

  const decos: ProjectedThumbData['decos'] = [];
  if (scene.decorations) {
    for (const dec of scene.decorations) {
      if (dec.kind === 'dot') {
        const r = rotateCamera(dec.center, cam.yaw, cam.pitch);
        decos.push({
          kind: 'dot',
          cx: half + (r[0] - cx0) * scale,
          cy: half + (-r[1] - cy0) * scale,
          r: Math.max(1.4, dec.radius * scale),
          fill: dec.fill,
        });
      } else {
        const pts = dec.verts
          .map((v) => {
            const r = rotateCamera(v, cam.yaw, cam.pitch);
            return `${(half + (r[0] - cx0) * scale).toFixed(1)},${(half + (-r[1] - cy0) * scale).toFixed(1)}`;
          })
          .join(' ');
        decos.push({ kind: 'poly', points: pts, fill: dec.fill });
      }
    }
  }

  const built: ProjectedThumbData = { polys, decos };
  THUMB_CACHE.set(modelId, built);
  return built;
}

/**
 * Warm Washi geometric origami badge thumbnails for all 50 models.
 * Reuses handcrafted SVGs for the 13 legacy models and memoized orthographic
 * 3D projections for the 37 engine-compiled models.
 */
export const OrigamiThumb: React.FC<OrigamiThumbProps> = React.memo(({ modelId, className = 'w-12 h-12 rounded-[12px] shrink-0' }) => {
  if (modelId === 'fox') {
    return (
      <img
        src="/icons/hero_fox_step.svg"
        alt="和紙小狐狸"
        width={80}
        height={80}
        className={`${className} object-contain bg-[#FBF0DD]`}
      />
    );
  }

  if (!LEGACY_THUMB_IDS.has(modelId)) {
    const thumb = getProjectedThumb(modelId);
    return (
      <svg
        viewBox="0 0 80 80"
        className={`${className} bg-[#FBF0DD]`}
        role="img"
        aria-hidden="true"
        shapeRendering="geometricPrecision"
      >
        <rect width="80" height="80" rx="14" fill="#FBF0DD" />
        <g stroke="#3B281E" strokeWidth="1.45" strokeLinejoin="round">
          {thumb.polys.map((poly, i) => (
            <polygon key={i} points={poly.points} fill={poly.fill} />
          ))}
        </g>
        {thumb.decos.map((dec, i) =>
          dec.kind === 'dot' ? (
            <circle key={i} cx={dec.cx} cy={dec.cy} r={dec.r} fill={dec.fill} />
          ) : (
            <polygon key={i} points={dec.points} fill={dec.fill} />
          )
        )}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 80 80"
      className={`${className} bg-[#FBF0DD]`}
      role="img"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      <rect width="80" height="80" rx="14" fill="#FBF0DD" />

      {modelId === 'cup' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="16,24 64,24 54,64 26,64" fill="#E06D43" />
          <polygon points="16,24 64,24 50,34 30,34" fill="#FFF8EC" />
          <polygon points="16,24 64,24 40,50" fill="#EB8258" />
          <line x1="20" y1="24" x2="60" y2="24" stroke="#4F759B" strokeWidth="1.4" strokeDasharray="3 2.5" />
          <polygon points="28,42 52,42 40,56" fill="#FFF8EC" opacity="0.28" stroke="none" />
        </g>
      )}

      {modelId === 'heart' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="40,66 15,37 22,20 35,20 40,28" fill="#EC7FA9" />
          <polygon points="40,66 65,37 58,20 45,20 40,28" fill="#DF6794" />
          <polygon points="22,20 35,20 31,26 19,28" fill="#F5A7C4" />
          <polygon points="45,20 58,20 61,28 49,26" fill="#F5A7C4" />
          <line x1="40" y1="28" x2="40" y2="63" stroke="#FFF8EC" strokeWidth="1.3" strokeDasharray="3 2.5" />
        </g>
      )}

      {/* G3: Symmetric orange/colored top wings with white outer keel */}
      {modelId === 'dart_plane' && (
        <g stroke="#3B281E" strokeWidth="1.7" strokeLinejoin="round">
          <polygon points="68,16 12,42 34,47" fill="#E06D43" />
          <polygon points="68,16 34,47 42,63" fill="#FFF8EC" />
          <polygon points="68,16 34,47 47,43" fill="#E06D43" opacity="0.35" stroke="none" />
          <polygon points="68,16 42,63 56,50" fill="#EB8258" />
          <polygon points="68,16 34,47 45,42" fill="#E06D43" />
          <line x1="15" y1="57" x2="31" y2="50" stroke="#4F759B" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round" />
        </g>
      )}

      {/* Loop plane: flat nose + symmetric colored top wings + white outer keel */}
      {modelId === 'loop_plane' && (
        <g stroke="#3B281E" strokeWidth="1.6" strokeLinejoin="round">
          <circle cx="38" cy="40" r="22" fill="none" stroke="#C4532E" strokeWidth="1.7" strokeDasharray="4 3" />
          <path d="M55 25 L60 19 L65 26" fill="none" stroke="#C4532E" strokeWidth="1.9" strokeLinecap="round" />
          <polygon points="60,30 62,36 15,43 34,49" fill="#E06D43" />
          <polygon points="62,36 34,49 41,61" fill="#FFF8EC" />
          <polygon points="62,36 53,42 42,50 48,40" fill="#C4532E" stroke="none" />
          <polygon points="62,36 41,61 54,51" fill="#EB8258" />
          <line x1="25" y1="46" x2="36" y2="54" stroke="#C4532E" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      )}

      {modelId === 'boomerang_plane' && (
        <g stroke="#3B281E" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M18,52 C14,22 52,14 64,34 C72,48 56,64 34,62" fill="none" stroke="#4F759B" strokeWidth="1.8" strokeDasharray="4 3" strokeLinecap="round" />
          <polygon points="34,62 41,56 41,66" fill="#4F759B" stroke="none" />
          <polygon points="63,25 17,40 36,46" fill="#669472" />
          <polygon points="63,25 36,46 43,58" fill="#FFF8EC" />
          <polygon points="63,25 43,58 56,49" fill="#5A8766" />
          <polygon points="17,40 21,30 28,37" fill="#E8A838" />
          <polygon points="56,49 62,40 60,52" fill="#E8A838" />
        </g>
      )}

      {/* Distance glider (Condor/Nakamura flat nose) + symmetric colored top wings + white keel */}
      {modelId === 'distance_plane' && (
        <g stroke="#3B281E" strokeWidth="1.6" strokeLinejoin="round">
          <line x1="10" y1="54" x2="26" y2="54" stroke="#E8A838" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="14" y1="62" x2="36" y2="62" stroke="#4F759B" strokeWidth="1.5" strokeDasharray="3 2.5" strokeLinecap="round" />
          <polygon points="66,21 71,27 11,36 33,44" fill="#E06D43" />
          <polygon points="71,27 33,44 38,57" fill="#FFF8EC" />
          <polygon points="71,27 59,34 49,40 56,31" fill="#C4532E" stroke="none" />
          <polygon points="71,27 38,57 62,40" fill="#EB8258" />
        </g>
      )}

      {/* D3=A Boat: White hull + Orange sail */}
      {modelId === 'boat' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="40,15 40,48 22,48" fill="#E06D43" />
          <polygon points="40,15 58,48 40,48" fill="#EB8258" />
          <polygon points="10,45 70,45 55,63 25,63" fill="#FFF8EC" />
          <polygon points="10,45 40,49 25,63" fill="#FFF8EC" />
          <polygon points="70,45 40,49 55,63" fill="#F4E6CE" />
          <line x1="18" y1="68" x2="62" y2="68" stroke="#4F759B" strokeWidth="1.8" strokeDasharray="4 3" strokeLinecap="round" />
        </g>
      )}

      {modelId === 'kabuto' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="40,28 14,15 28,45" fill="#E8A838" />
          <polygon points="40,28 66,15 52,45" fill="#D99426" />
          <polygon points="40,19 16,52 64,52" fill="#4F759B" />
          <polygon points="40,19 16,52 40,52" fill="#5D84AB" />
          <polygon points="18,49 62,49 57,62 23,62" fill="#FFF8EC" />
          <polygon points="21,54 59,54 57,62 23,62" fill="#C4532E" />
        </g>
      )}

      {modelId === 'crane' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="33,44 13,20 45,38" fill="#F4E6CE" />
          <polygon points="28,44 65,18 48,47" fill="#E06D43" />
          <polygon points="31,42 46,42 42,60 28,53" fill="#D05C33" />
          <polygon points="28,48 16,22 23,46" fill="#E06D43" />
          <polygon points="16,22 10,25 18,27" fill="#E8A838" />
          <polygon points="48,46 69,56 44,54" fill="#C4532E" />
          <line x1="34" y1="42" x2="45" y2="52" stroke="#FFF8EC" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      )}

      {modelId === 'shuriken' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="40,10 49,31 31,31" fill="#E06D43" />
          <polygon points="40,70 31,49 49,49" fill="#E06D43" />
          <polygon points="10,40 31,31 31,49" fill="#4F759B" />
          <polygon points="70,40 49,49 49,31" fill="#4F759B" />
          <rect x="31" y="31" width="18" height="18" fill="#FFF8EC" />
          <polygon points="31,31 49,31 40,40" fill="#E06D43" />
          <polygon points="49,49 31,49 40,40" fill="#E06D43" />
          <polygon points="31,31 31,49 40,40" fill="#4F759B" />
          <polygon points="49,49 49,31 40,40" fill="#4F759B" />
        </g>
      )}

      {/* Sonobe cube: all 3 visible face diagonals meet at central vertex (40,41) => degree 3 */}
      {modelId === 'sonobe' && (
        <g stroke="#3B281E" strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="40,15 64,28 40,41 16,28" fill="#E8A838" />
          <line x1="40" y1="15" x2="40" y2="41" stroke="#3B281E" strokeWidth="1.1" strokeDasharray="3 2.5" />
          <polygon points="16,28 40,41 40,66 16,53" fill="#E06D43" />
          <line x1="40" y1="41" x2="16" y2="53" stroke="#3B281E" strokeWidth="1.1" strokeDasharray="3 2.5" />
          <polygon points="40,41 64,28 64,53 40,66" fill="#4F759B" />
          <line x1="40" y1="41" x2="64" y2="53" stroke="#3B281E" strokeWidth="1.1" strokeDasharray="3 2.5" />
        </g>
      )}

      {modelId === 'magicstar' && (
        <g stroke="#3B281E" strokeWidth="1.4" strokeLinejoin="round">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const ang = (i * 45 * Math.PI) / 180;
            const c = i % 2 === 0 ? '#E06D43' : '#669472';
            const r1 = 16;
            const r2 = 31;
            const x0 = 40 + Math.cos(ang) * r1;
            const y0 = 40 + Math.sin(ang) * r1;
            const xTip = 40 + Math.cos(ang + 0.14) * r2;
            const yTip = 40 + Math.sin(ang + 0.14) * r2;
            const xL = 40 + Math.cos(ang - 0.34) * 23;
            const yL = 40 + Math.sin(ang - 0.34) * 23;
            const xR = 40 + Math.cos(ang + 0.34) * 23;
            const yR = 40 + Math.sin(ang + 0.34) * 23;
            return (
              <polygon
                key={i}
                points={`${x0.toFixed(1)},${y0.toFixed(1)} ${xL.toFixed(1)},${yL.toFixed(1)} ${xTip.toFixed(1)},${yTip.toFixed(1)} ${xR.toFixed(1)},${yR.toFixed(1)}`}
                fill={c}
              />
            );
          })}
          <circle cx="40" cy="40" r="10.5" fill="#FBF0DD" stroke="#3B281E" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
});
