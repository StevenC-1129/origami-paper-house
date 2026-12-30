export type Vec3 = [number, number, number];

export interface CameraState {
  yaw: number;
  pitch: number;
  zoom: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function len(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function norm(a: Vec3): Vec3 {
  const l = len(a);
  if (l < 1e-12) return [0, 0, 1];
  return [a[0] / l, a[1] / l, a[2] / l];
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(t: number): number {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
}

export function easeInOutCubic(t: number): number {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * Rodrigues' rotation formula: rotates point p around line (origin, axis) by angleRad.
 */
export function rotateAroundAxis(
  point: Vec3,
  origin: Vec3,
  axis: Vec3,
  angleRad: number
): Vec3 {
  const k = norm(axis);
  const v = sub(point, origin);
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const kCrossV = cross(k, v);
  const kDotV = dot(k, v);
  const rotated: Vec3 = [
    v[0] * c + kCrossV[0] * s + k[0] * kDotV * (1 - c),
    v[1] * c + kCrossV[1] * s + k[1] * kDotV * (1 - c),
    v[2] * c + kCrossV[2] * s + k[2] * kDotV * (1 - c),
  ];
  return add(origin, rotated);
}

/**
 * Rotate point from world space (X right, Y up, Z toward viewer) into camera space.
 * Positive yaw rotates camera right (world rotates left around Y).
 * Positive pitch tilts camera down from above (world tilts forward around X).
 */
export function rotateCamera(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p[0] * cy + p[2] * sy;
  const z1 = -p[0] * sy + p[2] * cy;
  const y1 = p[1];

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  return [x1, y2, z2];
}

export function projectPoint(
  p: Vec3,
  cam: CameraState,
  stageSize: number
): ProjectedPoint {
  const r = rotateCamera(p, cam.yaw, cam.pitch);
  const focal = 6.2;
  const perspective = focal / Math.max(1.2, focal - r[2]);
  const unit = stageSize * 0.285 * cam.zoom;
  return {
    x: stageSize * 0.5 + r[0] * unit * perspective,
    y: stageSize * 0.5 - r[1] * unit * perspective,
    z: r[2],
    scale: perspective,
  };
}

/**
 * Computes a fitted camera zoom so sampled scenes' union bounding radius fills
 * `targetFill` (default 68%) of the dashed stage ring inner diameter (r = 0.462),
 * while keeping vertices and fold arrows safely inside the ring and clear of the
 * top-right 2D PiP badge.
 */
export function computeFitCamera(
  scenes: Array<{
    faces: Array<{ verts: Vec3[] }>;
    arrows?: Array<{ path: Vec3[]; arrowCurve?: Vec3[] }>;
  }>,
  baseCam: CameraState,
  opts?: {
    targetFill?: number;
    maxRadiusRatio?: number;
    minZoom?: number;
    maxZoom?: number;
  }
): CameraState {
  const stageSize = 1000;
  const ringRadius = stageSize * 0.462; // matches PaperStage dashed circle r=46.2
  const cam1: CameraState = { yaw: baseCam.yaw, pitch: baseCam.pitch, zoom: 1 };
  const targetFill = opts?.targetFill ?? 0.68;
  const maxRadiusRatio = opts?.maxRadiusRatio ?? 0.9;

  let maxFaceR = 0;
  let maxAllR = 0;
  let maxTopRightRatio = 0;

  for (const s of scenes) {
    for (const f of s.faces) {
      for (const v of f.verts) {
        const p = projectPoint(v, cam1, stageSize);
        const dx = p.x - stageSize * 0.5;
        const dy = p.y - stageSize * 0.5;
        const r = Math.hypot(dx, dy);
        if (r > maxFaceR) maxFaceR = r;
        if (r > maxAllR) maxAllR = r;
        // Guard top-right 2D PiP zone (avoid faces entering corner under zoomed view)
        if (dx > 0 && dy < 0) {
          const pipDist = Math.hypot(dx, dy);
          if (pipDist > maxTopRightRatio) maxTopRightRatio = pipDist;
        }
      }
    }
    if (s.arrows) {
      for (const a of s.arrows) {
        for (const v of a.path) {
          const p = projectPoint(v, cam1, stageSize);
          const r = Math.hypot(p.x - stageSize * 0.5, p.y - stageSize * 0.5);
          if (r > maxAllR) maxAllR = r;
        }
        if (a.arrowCurve) {
          for (const v of a.arrowCurve) {
            const p = projectPoint(v, cam1, stageSize);
            const r = Math.hypot(p.x - stageSize * 0.5, p.y - stageSize * 0.5);
            if (r > maxAllR) maxAllR = r;
          }
        }
      }
    }
  }

  if (maxFaceR < 1) {
    return baseCam;
  }

  const zoomFromFaces = (ringRadius * targetFill) / maxFaceR;
  const zoomFromAll = maxAllR > 1 ? (ringRadius * maxRadiusRatio) / maxAllR : zoomFromFaces;
  const zoomFromPip =
    maxTopRightRatio > 1 ? (ringRadius * 0.84) / maxTopRightRatio : zoomFromFaces;
  const rawZoom = Math.min(zoomFromFaces, zoomFromAll, zoomFromPip);
  const minZoom = opts?.minZoom ?? Math.max(0.58, Math.min(0.86, baseCam.zoom * 0.92, zoomFromAll));
  const maxZoom = opts?.maxZoom ?? Math.min(1.52, baseCam.zoom * 1.5);
  const finalZoom = clamp(rawZoom, minZoom, maxZoom);

  return {
    yaw: baseCam.yaw,
    pitch: baseCam.pitch,
    zoom: Number(finalZoom.toFixed(3)),
  };
}

export function sampleQuadBezier(
  p0: Vec3,
  ctrl: Vec3,
  p2: Vec3,
  steps = 18
): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    pts.push([
      inv * inv * p0[0] + 2 * inv * t * ctrl[0] + t * t * p2[0],
      inv * inv * p0[1] + 2 * inv * t * ctrl[1] + t * t * p2[1],
      inv * inv * p0[2] + 2 * inv * t * ctrl[2] + t * t * p2[2],
    ]);
  }
  return pts;
}

export function faceNormal(verts: Vec3[]): Vec3 {
  if (verts.length < 3) return [0, 0, 1];
  return norm(cross(sub(verts[1], verts[0]), sub(verts[2], verts[0])));
}

export function triangleArea(a: Vec3, b: Vec3, c: Vec3): number {
  return len(cross(sub(b, a), sub(c, a))) * 0.5;
}
