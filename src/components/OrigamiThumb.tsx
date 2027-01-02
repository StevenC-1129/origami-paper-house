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
 * Warm Washi geometric origami badge thumbnails for all 56 models.
 * Every thumbnail is a memoized orthographic 3D projection directly from the
 * finished tutorial scene (Single Source of Truth).
 */
export const OrigamiThumb: React.FC<OrigamiThumbProps> = React.memo(({ modelId, className = 'w-12 h-12 rounded-[12px] shrink-0' }) => {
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
});
