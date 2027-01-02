import {
  CameraState,
  Vec3,
  add,
  dist,
  easeInOutCubic,
  faceNormal,
  lerp,
  lerp3,
  norm,
  rotateAroundAxis,
  sampleQuadBezier,
  triangleArea,
} from './math3d';
import type {
  CreaseOverlay,
  MotionArrow,
  PaperFace,
  PaperScene,
  SceneDecoration,
  TargetOutline,
} from './craneGeometry';
import type {
  CreaseLine2D,
  DifficultyTier,
  OrigamiCategory,
  PaperFormat,
  UnifiedStage,
  UnifiedStep,
} from '../data/origamiCatalog';

const EPS = 1e-4;
const MIN_POLY_AREA = 5e-4;

export interface PolyVertex {
  p: Vec3;
  uv: [number, number];
}

export interface SheetPoly {
  id: string;
  verts: PolyVertex[];
  frontIsColored: boolean;
  layer: number;
  sheetIndex: number;
  customHex?: string;
  group: string;
  tags: string[];
}

export interface FoldSpec {
  /** Directed line in XY world space (looking down +Z). */
  p1: [number, number];
  p2: [number, number];
  /** Which side of directed line (p1 -> p2) moves (or inferred from movePt). */
  side?: 'left' | 'right';
  /** Optional world-space point lying strictly on the side that moves. */
  movePt?: [number, number];
  /** Fold direction facing viewer (+Z): valley folds UP toward viewer, mountain folds BACK away. */
  kind: 'valley' | 'mountain';
  /** Default 180° for flat fold; < 175° stays 3D (marks is3DFold). */
  angleDeg?: number;
  /** If true, animates fold and unfolds back to flat reference crease (isPrecreasedRef). */
  unfold?: boolean;
  /** Which sheet layers participate in this fold. */
  layers?: 'all' | 'top' | 'bottom' | { tag: string } | { notTag: string } | { tags: string[] };
  /** Optional tag assigned to moving polygons after fold (for subsequent targeted folds / 3D posing). */
  assignTag?: string;
  /** Optional group name override for moving polygons. */
  assignGroup?: string;
  /** Optional override to skip auto-target outline on noisy folds. */
  hideTarget?: boolean;
  /** Optional arrow arc z-lift multiplier. */
  arrowLift?: number;
  /** Optional crease badge label override. */
  label?: '谷' | '山';
}

export type LayerTransform = {
  /** Rotate polygons matching tag around axis through origin. */
  tag?: string;
  /** Or filter by group prefix / exact id. */
  idPrefix?: string;
  p1: Vec3;
  p2: Vec3;
  angleDeg: number;
  /** Optional extra Z offset during 3D lift. */
  zOffset?: number;
  active?: boolean;
};

export interface CustomOpContext {
  prevPolys: SheetPoly[];
  rawT: number;
  e: number;
  primaryHex: string;
  bobPhase: number;
  paperFormat: PaperFormat;
}

export interface CustomOpResult {
  endPolys: SheetPoly[];
  scene: PaperScene;
  /** Optional CP lines to add on top of carried-over existing lines. */
  cpDelta?: CreaseLine2D[];
}

export type StepOp =
  | ({ type: 'fold' } & FoldSpec & { camera?: CameraState })
  | {
      type: 'multi';
      folds: FoldSpec[];
      camera?: CameraState;
    }
  | {
      type: 'sequence';
      first: StepOp;
      second: StepOp;
      camera?: CameraState;
    }
  | {
      type: 'flip';
      axis: 'x' | 'y';
      camera?: CameraState;
    }
  | {
      type: 'rotate';
      angleDeg: number;
      camera?: CameraState;
    }
  | {
      type: 'pose3d';
      /** Hinge transforms interpolated from 0 -> 1. */
      hinges?: LayerTransform[];
      /** Whole-model camera-friendly 3D rotation (Euler X, Y, Z in degrees). */
      rotXDeg?: number;
      rotYDeg?: number;
      rotZDeg?: number;
      scale?: number;
      shift?: Vec3;
      /** Static or animated decorations (eyes, nose, windows, stars, etc.). */
      decorations?: (ctx: { e: number; bob: number; rawT: number }) => SceneDecoration[];
      /** Idle completion motion after rawT >= 0.99. */
      idleMotion?: 'bob' | 'spin' | 'sway' | 'hop' | 'flap' | 'none';
      /** Whether to force sortByLayer off (default true for 3D poses with hinges/rotation). */
      sortByLayer?: boolean;
      camera?: CameraState;
    }
  | {
      type: 'custom';
      /** Precomputed end state (used for fast compilation & next-step chaining). */
      computeEnd: (prevPolys: SheetPoly[], paperFormat: PaperFormat) => SheetPoly[];
      /** Precomputed CP delta emitted at this step (in UV sheet bounds). */
      cpDelta: CreaseLine2D[];
      /** Build animated scene at rawT in [0..1]. */
      buildScene: (ctx: CustomOpContext) => PaperScene;
    };

export interface StepCopyDef {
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
  op: StepOp;
}

export interface StageDef {
  id: string;
  title: string;
  shortTitle: string;
  summary: string;
  holdPill: string;
  steps: StepCopyDef[];
}

export interface ModelDef {
  id: string;
  name: string;
  shortName: string;
  difficulty: DifficultyTier;
  category: OrigamiCategory;
  paperFormat: PaperFormat;
  sheetCount: number;
  sheetSummary: string;
  prepPill: string;
  subtitle: string;
  starsReward?: number;
  /** Initial sheet options */
  coloredUp?: boolean;
  diamond?: boolean;
  /** Default display color for auto-generated thumbnail */
  thumbHex: string;
  /** Optional camera override for thumbnail projection */
  thumbCamera?: CameraState;
  stages: StageDef[];
}

export interface CompiledModel {
  def: ModelDef;
  stages: UnifiedStage[];
  steps: UnifiedStep[];
  totalSteps: number;
  states: SheetPoly[][];
  twoPhaseSteps: Set<number>;
  buildScene: (
    stepIdx: number,
    rawT: number,
    opts?: { flapPhase?: number; primaryHex?: string }
  ) => PaperScene;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function paperBounds(format: PaperFormat): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  if (format === 'a4-or-square' || format === 'rect-a4') {
    return { minX: 21, maxX: 79, minY: 10, maxY: 90 };
  }
  return { minX: 10, maxX: 90, minY: 10, maxY: 90 };
}

export function createInitialSheet(
  format: PaperFormat,
  opts?: { coloredUp?: boolean; diamond?: boolean; sheetIndex?: number; customHex?: string }
): SheetPoly[] {
  const frontIsColored = Boolean(opts?.coloredUp);
  const sheetIndex = opts?.sheetIndex ?? 0;
  const customHex = opts?.customHex;

  if (opts?.diamond) {
    const d = 1.04;
    // CCW around +Z: (-d,0) -> (0,-d) -> (d,0) -> (0,d)
    return [
      {
        id: `s${sheetIndex}-0`,
        verts: [
          { p: [-d, 0, 0], uv: [10, 90] },
          { p: [0, -d, 0], uv: [90, 90] },
          { p: [d, 0, 0], uv: [90, 10] },
          { p: [0, d, 0], uv: [10, 10] },
        ],
        frontIsColored,
        layer: 0,
        sheetIndex,
        customHex,
        group: `sheet-${sheetIndex}`,
        tags: [],
      },
    ];
  }

  if (format === 'a4-or-square' || format === 'rect-a4') {
    const W = 0.696;
    const H = 0.96;
    return [
      {
        id: `s${sheetIndex}-0`,
        verts: [
          { p: [-W, -H, 0], uv: [21, 90] },
          { p: [W, -H, 0], uv: [79, 90] },
          { p: [W, H, 0], uv: [79, 10] },
          { p: [-W, H, 0], uv: [21, 10] },
        ],
        frontIsColored,
        layer: 0,
        sheetIndex,
        customHex,
        group: `sheet-${sheetIndex}`,
        tags: [],
      },
    ];
  }

  return [
    {
      id: `s${sheetIndex}-0`,
      verts: [
        { p: [-1, -1, 0], uv: [10, 90] },
        { p: [1, -1, 0], uv: [90, 90] },
        { p: [1, 1, 0], uv: [90, 10] },
        { p: [-1, 1, 0], uv: [10, 10] },
      ],
      frontIsColored,
      layer: 0,
      sheetIndex,
      customHex,
      group: `sheet-${sheetIndex}`,
      tags: [],
    },
  ];
}

function clonePoly(poly: SheetPoly): SheetPoly {
  return {
    ...poly,
    verts: poly.verts.map((v) => ({
      p: [v.p[0], v.p[1], v.p[2]],
      uv: [v.uv[0], v.uv[1]],
    })),
    tags: [...poly.tags],
  };
}

function clonePolys(polys: SheetPoly[]): SheetPoly[] {
  return polys.map(clonePoly);
}

function polyArea3D(verts: PolyVertex[]): number {
  if (verts.length < 3) return 0;
  let sum = 0;
  for (let i = 1; i < verts.length - 1; i++) {
    sum += triangleArea(verts[0].p, verts[i].p, verts[i + 1].p);
  }
  return sum;
}

function cleanPolyVerts(raw: PolyVertex[]): PolyVertex[] {
  const dedup: PolyVertex[] = [];
  for (const v of raw) {
    const prev = dedup[dedup.length - 1];
    if (!prev || dist(prev.p, v.p) > 2e-4) {
      dedup.push(v);
    }
  }
  while (dedup.length > 2 && dist(dedup[0].p, dedup[dedup.length - 1].p) <= 2e-4) {
    dedup.pop();
  }
  if (dedup.length < 3) return dedup;

  // Rotate vertex ring so verts[0..2] forms the largest non-degenerate triangle
  let bestIdx = 0;
  let bestArea = -1;
  const n = dedup.length;
  for (let i = 0; i < n; i++) {
    const a = triangleArea(dedup[i].p, dedup[(i + 1) % n].p, dedup[(i + 2) % n].p);
    if (a > bestArea) {
      bestArea = a;
      bestIdx = i;
    }
  }
  if (bestIdx === 0) return dedup;
  return [...dedup.slice(bestIdx), ...dedup.slice(0, bestIdx)];
}

export function splitPolyByLine(
  poly: SheetPoly,
  p1: [number, number],
  p2: [number, number]
): {
  left: SheetPoly | null;
  right: SheetPoly | null;
  crease3D: [Vec3, Vec3] | null;
  creaseUV: [[number, number], [number, number]] | null;
  wasSplit: boolean;
} {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const lineLen = Math.hypot(dx, dy);
  if (lineLen < 1e-8) {
    return { left: clonePoly(poly), right: null, crease3D: null, creaseUV: null, wasSplit: false };
  }
  const nx = -dy / lineLen;
  const ny = dx / lineLen;

  const dists = poly.verts.map((v) => (v.p[0] - p1[0]) * nx + (v.p[1] - p1[1]) * ny);
  const allLeft = dists.every((d) => d >= -EPS);
  const allRight = dists.every((d) => d <= EPS);

  if (allLeft || allRight) {
    // Check if an existing boundary edge lies along the fold line
    let bestEdge: { a: PolyVertex; b: PolyVertex; len: number } | null = null;
    const n = poly.verts.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (Math.abs(dists[i]) <= 3e-3 && Math.abs(dists[j]) <= 3e-3) {
        const l = dist(poly.verts[i].p, poly.verts[j].p);
        if (l > 5e-3 && (!bestEdge || l > bestEdge.len)) {
          bestEdge = { a: poly.verts[i], b: poly.verts[j], len: l };
        }
      }
    }
    const crease3D = bestEdge ? ([bestEdge.a.p, bestEdge.b.p] as [Vec3, Vec3]) : null;
    const creaseUV = bestEdge
      ? ([bestEdge.a.uv, bestEdge.b.uv] as [[number, number], [number, number]])
      : null;

    return {
      left: allLeft ? clonePoly(poly) : null,
      right: allLeft ? null : clonePoly(poly),
      crease3D,
      creaseUV,
      wasSplit: false,
    };
  }

  const leftRaw: PolyVertex[] = [];
  const rightRaw: PolyVertex[] = [];
  const hits: PolyVertex[] = [];
  const n = poly.verts.length;

  const lerpVert = (a: PolyVertex, b: PolyVertex, t: number): PolyVertex => ({
    p: [lerp(a.p[0], b.p[0], t), lerp(a.p[1], b.p[1], t), lerp(a.p[2], b.p[2], t)],
    uv: [lerp(a.uv[0], b.uv[0], t), lerp(a.uv[1], b.uv[1], t)],
  });

  const pushHit = (hv: PolyVertex) => {
    if (!hits.some((h) => dist(h.p, hv.p) < 5e-4)) {
      hits.push(hv);
    }
  };

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = poly.verts[i];
    const b = poly.verts[j];
    const da = dists[i];
    const db = dists[j];

    if (da >= -EPS) leftRaw.push({ p: [...a.p], uv: [...a.uv] });
    if (da <= EPS) rightRaw.push({ p: [...a.p], uv: [...a.uv] });
    if (Math.abs(da) <= EPS) pushHit({ p: [...a.p], uv: [...a.uv] });

    if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) {
      const t = da / (da - db);
      const mid = lerpVert(a, b, t);
      leftRaw.push(mid);
      rightRaw.push({ p: [...mid.p], uv: [...mid.uv] });
      pushHit(mid);
    }
  }

  const leftVerts = cleanPolyVerts(leftRaw);
  const rightVerts = cleanPolyVerts(rightRaw);

  const validLeft =
    leftVerts.length >= 3 &&
    polyArea3D(leftVerts) >= MIN_POLY_AREA &&
    triangleArea(leftVerts[0].p, leftVerts[1].p, leftVerts[2].p) >= 2e-4;
  const validRight =
    rightVerts.length >= 3 &&
    polyArea3D(rightVerts) >= MIN_POLY_AREA &&
    triangleArea(rightVerts[0].p, rightVerts[1].p, rightVerts[2].p) >= 2e-4;

  if (!validLeft && validRight) {
    return { left: null, right: clonePoly(poly), crease3D: null, creaseUV: null, wasSplit: false };
  }
  if (validLeft && !validRight) {
    return { left: clonePoly(poly), right: null, crease3D: null, creaseUV: null, wasSplit: false };
  }

  let crease3D: [Vec3, Vec3] | null = null;
  let creaseUV: [[number, number], [number, number]] | null = null;
  if (hits.length >= 2) {
    let bestA = hits[0];
    let bestB = hits[1];
    let bestD = dist(bestA.p, bestB.p);
    for (let i = 0; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length; j++) {
        const d = dist(hits[i].p, hits[j].p);
        if (d > bestD) {
          bestD = d;
          bestA = hits[i];
          bestB = hits[j];
        }
      }
    }
    if (bestD > 5e-3) {
      crease3D = [bestA.p, bestB.p];
      creaseUV = [bestA.uv, bestB.uv];
    }
  }

  return {
    left: validLeft ? { ...poly, id: `${poly.id}L`, verts: leftVerts, tags: [...poly.tags] } : null,
    right: validRight ? { ...poly, id: `${poly.id}R`, verts: rightVerts, tags: [...poly.tags] } : null,
    crease3D,
    creaseUV,
    wasSplit: validLeft && validRight,
  };
}

export function compactLayers(polys: SheetPoly[]): SheetPoly[] {
  const uniq = [...new Set(polys.map((p) => p.layer))].sort((a, b) => a - b);
  const map = new Map<number, number>();
  uniq.forEach((l, i) => map.set(l, i));
  return polys.map((p) => ({ ...p, layer: map.get(p.layer) ?? p.layer }));
}

function selectLayerFilter(polys: SheetPoly[], spec: FoldSpec): Set<number> {
  const mode = spec.layers ?? 'all';
  const eligible = new Set<number>();
  if (mode === 'all') {
    polys.forEach((_, idx) => eligible.add(idx));
    return eligible;
  }
  if (typeof mode === 'object' && 'tag' in mode) {
    polys.forEach((p, idx) => {
      if (p.tags.includes(mode.tag)) eligible.add(idx);
    });
    return eligible;
  }
  if (typeof mode === 'object' && 'notTag' in mode) {
    polys.forEach((p, idx) => {
      if (!p.tags.includes(mode.notTag)) eligible.add(idx);
    });
    return eligible;
  }
  if (typeof mode === 'object' && 'tags' in mode) {
    polys.forEach((p, idx) => {
      if (mode.tags.some((t) => p.tags.includes(t))) eligible.add(idx);
    });
    return eligible;
  }

  // 'top' or 'bottom': inspect polygons that actually split across the crease line
  const crossingIndices: number[] = [];
  polys.forEach((p, idx) => {
    const res = splitPolyByLine(p, spec.p1, spec.p2);
    if (res.wasSplit) crossingIndices.push(idx);
  });
  if (crossingIndices.length === 0) {
    polys.forEach((_, idx) => eligible.add(idx));
    return eligible;
  }
  const layers = crossingIndices.map((idx) => polys[idx].layer);
  const targetLayer = mode === 'top' ? Math.max(...layers) : Math.min(...layers);
  for (const idx of crossingIndices) {
    if (Math.abs(polys[idx].layer - targetLayer) < 0.01) {
      eligible.add(idx);
    }
  }
  return eligible;
}

function resolveSide(spec: FoldSpec): 'left' | 'right' {
  if (spec.movePt) {
    const dx = spec.p2[0] - spec.p1[0];
    const dy = spec.p2[1] - spec.p1[1];
    const signed = (spec.movePt[0] - spec.p1[0]) * -dy + (spec.movePt[1] - spec.p1[1]) * dx;
    return signed >= 0 ? 'left' : 'right';
  }
  return spec.side ?? 'left';
}

function foldSign(spec: FoldSpec): number {
  const sideSign = resolveSide(spec) === 'left' ? 1 : -1;
  const kindSign = spec.kind === 'valley' ? 1 : -1;
  return sideSign * kindSign;
}

function toPaperFace(poly: SheetPoly, primaryHex: string, active = false): PaperFace {
  return {
    id: poly.id,
    verts: poly.verts.map((v) => [v.p[0], v.p[1], v.p[2]] as Vec3),
    frontIsColored: poly.frontIsColored,
    group: poly.group,
    layer: poly.layer,
    active,
    customHex: poly.customHex ?? primaryHex,
    uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
    sheetIndex: poly.sheetIndex,
  };
}

export function toPaperFaces(
  polys: SheetPoly[],
  primaryHex: string,
  activeIds?: Set<string>
): PaperFace[] {
  return polys.map((p) => toPaperFace(p, primaryHex, activeIds ? activeIds.has(p.id) : false));
}

function mergeCrease3D(segs: Array<[Vec3, Vec3]>): [Vec3, Vec3] | null {
  if (segs.length === 0) return null;
  if (segs.length === 1) return segs[0];
  const a0 = segs[0][0];
  const b0 = segs[0][1];
  const dir = norm([b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]]);
  let minP = 0;
  let maxP = 0;
  let minV = a0;
  let maxV = a0;
  for (const [u, v] of segs) {
    for (const pt of [u, v]) {
      const proj = (pt[0] - a0[0]) * dir[0] + (pt[1] - a0[1]) * dir[1] + (pt[2] - a0[2]) * dir[2];
      if (proj < minP) {
        minP = proj;
        minV = pt;
      }
      if (proj > maxP) {
        maxP = proj;
        maxV = pt;
      }
    }
  }
  return [minV, maxV];
}

function uvSegOverlap(a: CreaseLine2D, b: CreaseLine2D): boolean {
  const vx = a.x2 - a.x1;
  const vy = a.y2 - a.y1;
  const len = Math.hypot(vx, vy);
  if (len < 1e-4) return false;
  const ux = vx / len;
  const uy = vy / len;
  const d1 = Math.abs((b.x1 - a.x1) * -uy + (b.y1 - a.y1) * ux);
  const d2 = Math.abs((b.x2 - a.x1) * -uy + (b.y2 - a.y1) * ux);
  if (d1 > 0.25 || d2 > 0.25) return false;
  const p1 = (b.x1 - a.x1) * ux + (b.y1 - a.y1) * uy;
  const p2 = (b.x2 - a.x1) * ux + (b.y2 - a.y1) * uy;
  const lo = Math.max(0, Math.min(p1, p2));
  const hi = Math.min(len, Math.max(p1, p2));
  return (hi - lo) / len >= 0.96;
}

function uvSegCovers(outer: CreaseLine2D, inner: CreaseLine2D): boolean {
  return uvSegOverlap(inner, outer);
}

export function normalizeCpLine(ln: CreaseLine2D, format: PaperFormat): CreaseLine2D | null {
  const b = paperBounds(format);
  const cx = (v: number, lo: number, hi: number) => round2(Math.max(lo, Math.min(hi, v)));
  const x1 = cx(ln.x1, b.minX, b.maxX);
  const y1 = cx(ln.y1, b.minY, b.maxY);
  const x2 = cx(ln.x2, b.minX, b.maxX);
  const y2 = cx(ln.y2, b.minY, b.maxY);
  if (Math.hypot(x2 - x1, y2 - y1) < 0.8) return null;
  const out: CreaseLine2D = { x1, y1, x2, y2, kind: ln.kind };
  if (ln.is3DFold) out.is3DFold = true;
  if (ln.isPrecreasedRef) out.isPrecreasedRef = true;
  return out;
}

function mergeStepCpLines(
  prevLines: CreaseLine2D[],
  deltaLines: CreaseLine2D[],
  format: PaperFormat
): CreaseLine2D[] {
  const carried: CreaseLine2D[] = [];
  for (const prev of prevLines) {
    const base: CreaseLine2D = {
      x1: prev.x1,
      y1: prev.y1,
      x2: prev.x2,
      y2: prev.y2,
      kind: 'existing',
    };
    if (prev.isPrecreasedRef) base.isPrecreasedRef = true;
    if (prev.is3DFold) base.is3DFold = true;
    carried.push(base);
  }

  const normalizedDelta: CreaseLine2D[] = [];
  for (const raw of deltaLines) {
    const n = normalizeCpLine(raw, format);
    if (!n) continue;
    // Deduplicate identical delta segments (prefer real non-ref crease, prefer active polarity)
    const dupIdx = normalizedDelta.findIndex(
      (ex) => uvSegOverlap(ex, n) && uvSegOverlap(n, ex)
    );
    if (dupIdx >= 0) {
      const ex = normalizedDelta[dupIdx];
      const keepNew =
        (ex.isPrecreasedRef && !n.isPrecreasedRef) ||
        (ex.is3DFold && !n.is3DFold) ||
        (ex.kind === 'existing' && n.kind !== 'existing');
      if (keepNew) normalizedDelta[dupIdx] = n;
    } else {
      normalizedDelta.push(n);
    }
  }

  // Filter out carried lines that are completely replaced by an upgraded delta line
  // (e.g., an unfolded pre-crease upgraded to a real valley/mountain fold)
  const keptCarried = carried.filter((old) => {
    const upgraded = normalizedDelta.some(
      (d) =>
        uvSegCovers(d, old) &&
        ((old.isPrecreasedRef && !d.isPrecreasedRef) || (old.is3DFold && !d.is3DFold))
    );
    if (upgraded) return false;
    const exactDup = normalizedDelta.some(
      (d) => uvSegOverlap(old, d) && uvSegOverlap(d, old)
    );
    return !exactDup;
  });

  return [...keptCarried, ...normalizedDelta];
}

interface FoldPartition {
  staticPolys: SheetPoly[];
  movingPolys: SheetPoly[];
  endPolys: SheetPoly[];
  hinge3D: [Vec3, Vec3] | null;
  cpDelta: CreaseLine2D[];
  movingSideAngleSign: number;
  origin: Vec3;
  axis: Vec3;
  angleRad: number;
}

function partitionForFold(
  polys: SheetPoly[],
  spec: FoldSpec,
  format: PaperFormat
): FoldPartition {
  const eligible = selectLayerFilter(polys, spec);
  const staticPolys: SheetPoly[] = [];
  const movingPolys: SheetPoly[] = [];
  const creaseSegs: Array<[Vec3, Vec3]> = [];
  const cpDelta: CreaseLine2D[] = [];
  const is3D = (spec.angleDeg ?? 180) < 175;
  const isRef = Boolean(spec.unfold);

  const resolvedSide = resolveSide(spec);

  polys.forEach((poly, idx) => {
    if (!eligible.has(idx)) {
      staticPolys.push(clonePoly(poly));
      return;
    }

    const res = splitPolyByLine(poly, spec.p1, spec.p2);
    const keepPoly = resolvedSide === 'left' ? res.right : res.left;
    const movePoly = resolvedSide === 'left' ? res.left : res.right;

    if (keepPoly) {
      staticPolys.push(keepPoly);
    }
    if (movePoly) {
      if (spec.assignTag && !movePoly.tags.includes(spec.assignTag)) {
        movePoly.tags.push(spec.assignTag);
      }
      if (spec.assignGroup) {
        movePoly.group = spec.assignGroup;
      }
      movingPolys.push(movePoly);
    }

    if ((res.wasSplit || (movePoly && res.crease3D)) && res.crease3D) {
      creaseSegs.push(res.crease3D);
    }
    // Emit CP crease ONLY when polygon actually splits (avoids overwriting existing creases touching hinge line)
    if (res.wasSplit && res.crease3D && res.creaseUV) {
      const nZ = faceNormal(poly.verts.map((v) => v.p))[2];
      const cpKind: 'valley' | 'mountain' =
        nZ >= 0 ? spec.kind : spec.kind === 'valley' ? 'mountain' : 'valley';
      const ln = normalizeCpLine(
        {
          x1: res.creaseUV[0][0],
          y1: res.creaseUV[0][1],
          x2: res.creaseUV[1][0],
          y2: res.creaseUV[1][1],
          kind: cpKind,
          ...(isRef ? { isPrecreasedRef: true } : {}),
          ...(is3D && !isRef ? { is3DFold: true } : {}),
        },
        format
      );
      if (ln) cpDelta.push(ln);
    }
  });

  const sign = foldSign(spec);
  const angleRad = sign * (((spec.angleDeg ?? 180) * Math.PI) / 180);
  const origin: Vec3 = [spec.p1[0], spec.p1[1], 0];
  const axis: Vec3 = norm([spec.p2[0] - spec.p1[0], spec.p2[1] - spec.p1[1], 0]);

  let endPolys: SheetPoly[];
  if (isRef) {
    // Pre-crease returns to exact original flat state!
    endPolys = clonePolys(polys);
  } else {
    const allPolys = [...staticPolys, ...movingPolys];
    const minAll = allPolys.length ? Math.min(...allPolys.map((p) => p.layer)) : 0;
    const maxAll = allPolys.length ? Math.max(...allPolys.map((p) => p.layer)) : 0;
    const minMov = movingPolys.length ? Math.min(...movingPolys.map((p) => p.layer)) : 0;
    const maxMov = movingPolys.length ? Math.max(...movingPolys.map((p) => p.layer)) : 0;

    const rotatedMoving = movingPolys.map((m) => {
      const verts = m.verts.map((v) => {
        const rp = rotateAroundAxis(v.p, origin, axis, angleRad);
        if (!is3D) rp[2] = 0;
        return { p: rp, uv: [...v.uv] as [number, number] };
      });
      const newLayer = is3D
        ? m.layer
        : spec.kind === 'valley'
        ? maxAll + 1 + (maxMov - m.layer)
        : minAll - 1 - (m.layer - minMov);
      return {
        ...m,
        verts: cleanPolyVerts(verts),
        layer: newLayer,
      };
    });

    endPolys = compactLayers([...staticPolys, ...rotatedMoving]);
  }

  return {
    staticPolys,
    movingPolys,
    endPolys,
    hinge3D: mergeCrease3D(creaseSegs),
    cpDelta,
    movingSideAngleSign: sign,
    origin,
    axis,
    angleRad,
  };
}

function defaultCameraForPolys(polys: SheetPoly[], fallback?: CameraState): CameraState {
  if (fallback) return fallback;
  void polys;
  return { yaw: -0.18, pitch: 0.28, zoom: 0.96 };
}

function buildFoldGuides(
  part: FoldPartition,
  spec: FoldSpec
): {
  creases: CreaseOverlay[];
  targets: TargetOutline[];
  arrows: MotionArrow[];
  dragGuide: { from: Vec3; to: Vec3 };
} {
  const creases: CreaseOverlay[] = [];
  const targets: TargetOutline[] = [];
  const arrows: MotionArrow[] = [];

  if (part.hinge3D) {
    creases.push({
      from: [part.hinge3D[0][0], part.hinge3D[0][1], 0.035],
      to: [part.hinge3D[1][0], part.hinge3D[1][1], 0.035],
      kind: spec.kind,
      label: spec.label ?? (spec.kind === 'valley' ? '谷' : '山'),
      labelT: 0.5,
    });
  }

  let dragFrom: Vec3 = [0, -0.5, 0];
  let dragTo: Vec3 = [0, 0.5, 0];

  if (part.movingPolys.length > 0) {
    const lineDir = part.axis;
    let bestPt: Vec3 | null = null;
    let bestDist = -1;

    for (const m of part.movingPolys) {
      if (!spec.hideTarget && !spec.unfold) {
        const destVerts = m.verts.map((v) => {
          const rp = rotateAroundAxis(v.p, part.origin, lineDir, part.angleRad);
          return [rp[0], rp[1], spec.kind === 'valley' ? 0.032 : -0.025] as Vec3;
        });
        targets.push({ verts: destVerts });
      }
      for (const v of m.verts) {
        const vx = v.p[0] - part.origin[0];
        const vy = v.p[1] - part.origin[1];
        const proj = vx * lineDir[0] + vy * lineDir[1];
        const perpX = vx - proj * lineDir[0];
        const perpY = vy - proj * lineDir[1];
        const d = Math.hypot(perpX, perpY);
        if (d > bestDist) {
          bestDist = d;
          bestPt = v.p;
        }
      }
    }

    if (bestPt && bestDist > 0.04) {
      const dest = rotateAroundAxis(bestPt, part.origin, lineDir, part.angleRad);
      const lift = (spec.arrowLift ?? 0.65) * Math.min(1, bestDist * 0.95);
      const midZ = spec.kind === 'valley' ? Math.max(0.28, lift) : -Math.max(0.22, lift * 0.8);
      const mid: Vec3 = [
        (bestPt[0] + dest[0]) * 0.5,
        (bestPt[1] + dest[1]) * 0.5,
        midZ,
      ];
      const zPad = spec.kind === 'valley' ? 0.05 : -0.04;
      const startP: Vec3 = [bestPt[0], bestPt[1], zPad];
      const endP: Vec3 = [dest[0], dest[1], zPad];
      arrows.push({
        path: sampleQuadBezier(startP, mid, endP, 16),
        arrowCurve: sampleQuadBezier(
          lerp3(startP, mid, 0.14),
          [mid[0], mid[1], mid[2] + (spec.kind === 'valley' ? 0.06 : -0.06)],
          lerp3(endP, mid, 0.14),
          16
        ),
        kind: 'fold',
      });
      dragFrom = bestPt;
      dragTo = dest;
    }
  }

  return { creases, targets, arrows, dragGuide: { from: dragFrom, to: dragTo } };
}

function buildSingleFoldScene(
  polys: SheetPoly[],
  part: FoldPartition,
  spec: FoldSpec,
  rawT: number,
  primaryHex: string,
  camera?: CameraState
): PaperScene {
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const is3D = (spec.angleDeg ?? 180) < 175;
  const isRef = Boolean(spec.unfold);
  const fullAng = spec.unfold
    ? Math.sin(e * Math.PI) * ((138 * Math.PI) / 180) * part.movingSideAngleSign
    : e * (is3D ? part.angleRad : part.angleRad * 0.992);

  // Small subtle lift away from z=0 while rotating so z-buffer / painter sort never fights
  const zLiftSign = spec.kind === 'valley' ? 1 : -1;
  const allLayers = polys.map((p) => p.layer);
  const minAll = allLayers.length ? Math.min(...allLayers) : 0;
  const maxAll = allLayers.length ? Math.max(...allLayers) : 0;
  const activeLayerShift =
    e > 0.01 ? (spec.kind === 'valley' ? maxAll + 2 : minAll - 2) : 0;

  const faces: PaperFace[] = [];
  for (const s of part.staticPolys) {
    faces.push(toPaperFace(s, primaryHex, false));
  }
  const movLayers = part.movingPolys.map((m) => m.layer);
  const minMov = movLayers.length ? Math.min(...movLayers) : 0;
  const maxMov = movLayers.length ? Math.max(...movLayers) : 0;

  for (const m of part.movingPolys) {
    const verts = m.verts.map((v) => {
      const rp = rotateAroundAxis(v.p, part.origin, part.axis, fullAng);
      if (e > 0.01 && e < 0.99) {
        rp[2] += Math.sin(e * Math.PI) * 0.025 * zLiftSign;
      } else if (!is3D && !isRef && e >= 0.99) {
        rp[2] += 0.002 * zLiftSign;
      }
      return rp;
    });
    const dynamicLayer =
      !is3D && !isRef && e > 0.5
        ? spec.kind === 'valley'
          ? activeLayerShift + (maxMov - m.layer)
          : activeLayerShift - (m.layer - minMov)
        : m.layer + (e > 0.01 ? 0.4 * zLiftSign : 0);

    faces.push({
      id: m.id,
      verts,
      frontIsColored: m.frontIsColored,
      group: m.group,
      layer: dynamicLayer,
      active: !isRef || e > 0.02,
      customHex: m.customHex ?? primaryHex,
      uv: m.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
      sheetIndex: m.sheetIndex,
    });
  }

  const guides = buildFoldGuides(part, spec);
  return {
    faces,
    creases: guides.creases,
    targets: guides.targets,
    arrows: guides.arrows,
    dragGuide: guides.dragGuide,
    sortByLayer: !is3D,
    defaultCamera: defaultCameraForPolys(polys, camera),
  };
}

interface MultiPartition {
  staticPolys: SheetPoly[];
  groups: Array<{
    spec: FoldSpec;
    part: FoldPartition;
  }>;
  endPolys: SheetPoly[];
  cpDelta: CreaseLine2D[];
}

function partitionForMultiFold(
  polys: SheetPoly[],
  folds: FoldSpec[],
  format: PaperFormat
): MultiPartition {
  // Sequentially split remaining static polygons so non-overlapping symmetric flaps move together.
  let remaining = clonePolys(polys);
  const groups: Array<{ spec: FoldSpec; part: FoldPartition }> = [];
  const cpDelta: CreaseLine2D[] = [];

  for (const spec of folds) {
    const part = partitionForFold(remaining, spec, format);
    groups.push({ spec, part });
    cpDelta.push(...part.cpDelta);
    remaining = part.staticPolys;
  }

  // Compute combined end state by folding each moving group onto its exact destination layer
  const isAny3D = folds.some((f) => (f.angleDeg ?? 180) < 175);
  const allLayers = polys.map((p) => p.layer);
  const minAll = allLayers.length ? Math.min(...allLayers) : 0;
  const maxAll = allLayers.length ? Math.max(...allLayers) : 0;
  const finalMoving: SheetPoly[] = [];

  groups.forEach(({ spec, part }, gIdx) => {
    const is3D = (spec.angleDeg ?? 180) < 175;
    if (spec.unfold) {
      finalMoving.push(...part.movingPolys);
      return;
    }
    const movLayers = part.movingPolys.map((p) => p.layer);
    const minMov = movLayers.length ? Math.min(...movLayers) : 0;
    const maxMov = movLayers.length ? Math.max(...movLayers) : 0;
    for (const m of part.movingPolys) {
      const verts = m.verts.map((v) => {
        const rp = rotateAroundAxis(v.p, part.origin, part.axis, part.angleRad);
        if (!is3D) rp[2] = 0;
        return { p: rp, uv: [...v.uv] as [number, number] };
      });
      const newLayer = is3D
        ? m.layer
        : spec.kind === 'valley'
        ? maxAll + 1 + gIdx * 0.1 + (maxMov - m.layer)
        : minAll - 1 - gIdx * 0.1 - (m.layer - minMov);
      finalMoving.push({
        ...m,
        verts: cleanPolyVerts(verts),
        layer: newLayer,
      });
    }
  });

  const endPolys = isAny3D
    ? [...remaining, ...finalMoving]
    : compactLayers([...remaining, ...finalMoving]);

  return { staticPolys: remaining, groups, endPolys, cpDelta };
}

function buildMultiFoldScene(
  polys: SheetPoly[],
  mp: MultiPartition,
  folds: FoldSpec[],
  rawT: number,
  primaryHex: string,
  camera?: CameraState
): PaperScene {
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const isAny3D = folds.some((f) => (f.angleDeg ?? 180) < 175);
  const allLayers = polys.map((p) => p.layer);
  const minAll = allLayers.length ? Math.min(...allLayers) : 0;
  const maxAll = allLayers.length ? Math.max(...allLayers) : 0;

  const faces: PaperFace[] = mp.staticPolys.map((s) => toPaperFace(s, primaryHex, false));
  const creases: CreaseOverlay[] = [];
  const targets: TargetOutline[] = [];
  const arrows: MotionArrow[] = [];
  let dragGuide = { from: [0, -0.5, 0] as Vec3, to: [0, 0.5, 0] as Vec3 };

  mp.groups.forEach(({ spec, part }, gIdx) => {
    const is3D = (spec.angleDeg ?? 180) < 175;
    const isRef = Boolean(spec.unfold);
    const fullAng = isRef
      ? Math.sin(e * Math.PI) * ((135 * Math.PI) / 180) * part.movingSideAngleSign
      : e * (is3D ? part.angleRad : part.angleRad * 0.992);
    const zLiftSign = spec.kind === 'valley' ? 1 : -1;
    const movLayers = part.movingPolys.map((m) => m.layer);
    const minMov = movLayers.length ? Math.min(...movLayers) : 0;
    const maxMov = movLayers.length ? Math.max(...movLayers) : 0;

    for (const m of part.movingPolys) {
      const verts = m.verts.map((v) => {
        const rp = rotateAroundAxis(v.p, part.origin, part.axis, fullAng);
        if (e > 0.01 && e < 0.99) {
          rp[2] += Math.sin(e * Math.PI) * (0.025 + gIdx * 0.005) * zLiftSign;
        } else if (!is3D && !isRef && e >= 0.99) {
          rp[2] += (0.002 + gIdx * 0.0008) * zLiftSign;
        }
        return rp;
      });
      const layer =
        !is3D && !isRef && e > 0.5
          ? spec.kind === 'valley'
            ? maxAll + 2 + gIdx * 0.1 + (maxMov - m.layer)
            : minAll - 2 - gIdx * 0.1 - (m.layer - minMov)
          : m.layer + (e > 0.01 ? (0.3 + gIdx * 0.05) * zLiftSign : 0);

      faces.push({
        id: m.id,
        verts,
        frontIsColored: m.frontIsColored,
        group: m.group,
        layer,
        active: !isRef || e > 0.02,
        customHex: m.customHex ?? primaryHex,
        uv: m.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: m.sheetIndex,
      });
    }

    const g = buildFoldGuides(part, spec);
    creases.push(...g.creases);
    targets.push(...g.targets);
    arrows.push(...g.arrows);
    if (gIdx === 0) dragGuide = g.dragGuide;
  });

  return {
    faces,
    creases,
    targets,
    arrows,
    dragGuide,
    sortByLayer: !isAny3D,
    defaultCamera: defaultCameraForPolys(polys, camera),
  };
}

function applyPose3DTransforms(
  polys: SheetPoly[],
  op: Extract<StepOp, { type: 'pose3d' }>,
  e: number,
  bob: number
): { vertsById: Map<string, Vec3[]>; activeIds: Set<string>; centers: [Vec3, Vec3] } {
  const activeIds = new Set<string>();
  const vertsById = new Map<string, Vec3[]>();
  const scaleVal = lerp(1, op.scale ?? 1, e);
  const shift = op.shift ?? [0, 0, 0];
  const rx = ((op.rotXDeg ?? 0) * Math.PI * e) / 180;
  const ry = ((op.rotYDeg ?? 0) * Math.PI * e) / 180;
  const rz = ((op.rotZDeg ?? 0) * Math.PI * e) / 180;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const poly of polys) {
    let vs: Vec3[] = poly.verts.map((v) => [v.p[0], v.p[1], v.p[2]]);
    if (op.hinges) {
      for (const h of op.hinges) {
        const matchTag = h.tag ? poly.tags.includes(h.tag) : false;
        const matchPrefix = h.idPrefix ? poly.id.startsWith(h.idPrefix) : false;
        if (matchTag || matchPrefix) {
          const ang = ((h.angleDeg * Math.PI) / 180) * e;
          const axis = norm([h.p2[0] - h.p1[0], h.p2[1] - h.p1[1], h.p2[2] - h.p1[2]]);
          vs = vs.map((p) => {
            const rp = rotateAroundAxis(p, h.p1, axis, ang);
            if (h.zOffset) rp[2] += h.zOffset * e;
            return rp;
          });
          if (h.active !== false) activeIds.add(poly.id);
        }
      }
    }
    vs = vs.map((p) => {
      let q: Vec3 = [p[0] * scaleVal, p[1] * scaleVal, p[2] * scaleVal];
      if (Math.abs(rx) > 1e-5) q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], rx);
      if (Math.abs(ry) > 1e-5) q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], ry);
      if (Math.abs(rz) > 1e-5) q = rotateAroundAxis(q, [0, 0, 0], [0, 0, 1], rz);
      q = [q[0] + shift[0] * e, q[1] + shift[1] * e, q[2] + shift[2] * e];
      if (op.idleMotion === 'bob') q = [q[0], q[1] + bob * 0.04, q[2]];
      else if (op.idleMotion === 'hop') q = [q[0], q[1] + Math.max(0, bob) * 0.09, q[2]];
      else if (op.idleMotion === 'sway') q = rotateAroundAxis(q, [0, -0.5, 0], [0, 0, 1], bob * 0.06);
      else if (op.idleMotion === 'spin') q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], bob * 0.45);
      else if (op.idleMotion === 'flap') q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], bob * 0.05);
      if (q[0] < minX) minX = q[0];
      if (q[0] > maxX) maxX = q[0];
      if (q[1] < minY) minY = q[1];
      if (q[1] > maxY) maxY = q[1];
      return q;
    });
    vertsById.set(poly.id, vs);
  }
  return {
    vertsById,
    activeIds,
    centers: [
      [minX, (minY + maxY) * 0.5, 0],
      [maxX, (minY + maxY) * 0.5, 0],
    ],
  };
}

function compileOpStep(
  polys: SheetPoly[],
  op: StepOp,
  format: PaperFormat
): {
  endPolys: SheetPoly[];
  cpDelta: CreaseLine2D[];
  isTwoPhase: boolean;
  build: (rawT: number, opts?: { flapPhase?: number; primaryHex?: string }) => PaperScene;
} {
  if (op.type === 'fold') {
    const part = partitionForFold(polys, op, format);
    return {
      endPolys: part.endPolys,
      cpDelta: part.cpDelta,
      isTwoPhase: false,
      build: (rawT, opts) =>
        buildSingleFoldScene(polys, part, op, rawT, opts?.primaryHex || '#E06D43', op.camera),
    };
  }

  if (op.type === 'multi') {
    const mp = partitionForMultiFold(polys, op.folds, format);
    return {
      endPolys: mp.endPolys,
      cpDelta: mp.cpDelta,
      isTwoPhase: false,
      build: (rawT, opts) =>
        buildMultiFoldScene(polys, mp, op.folds, rawT, opts?.primaryHex || '#E06D43', op.camera),
    };
  }

  if (op.type === 'sequence') {
    const c1 = compileOpStep(polys, op.first, format);
    const c2 = compileOpStep(c1.endPolys, op.second, format);
    return {
      endPolys: c2.endPolys,
      cpDelta: [...c1.cpDelta, ...c2.cpDelta],
      isTwoPhase: true,
      build: (rawT, opts) => {
        const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
        const scene =
          e <= 0.48
            ? c1.build(e / 0.48, opts)
            : c2.build((e - 0.48) / 0.52, opts);
        return op.camera ? { ...scene, defaultCamera: op.camera } : scene;
      },
    };
  }

  if (op.type === 'flip') {
    const axisVec: Vec3 = op.axis === 'y' ? [0, 1, 0] : [1, 0, 0];
    const endPolys = compactLayers(
      polys.map((poly) => ({
        ...poly,
        verts: cleanPolyVerts(
          poly.verts.map((v) => {
            const rp = rotateAroundAxis(v.p, [0, 0, 0], axisVec, Math.PI);
            rp[2] = 0;
            return { p: rp, uv: [...v.uv] as [number, number] };
          })
        ),
        layer: -poly.layer,
      }))
    );

    return {
      endPolys,
      cpDelta: [],
      isTwoPhase: false,
      build: (rawT, opts) => {
        const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
        const ang = e * Math.PI;
        const layerScale = Math.cos(ang);
        const primaryHex = opts?.primaryHex || '#E06D43';
        const faces: PaperFace[] = polys.map((poly) => ({
          id: poly.id,
          verts: poly.verts.map((v) => rotateAroundAxis(v.p, [0, 0, 0], axisVec, ang)),
          frontIsColored: poly.frontIsColored,
          group: poly.group,
          layer: poly.layer * layerScale,
          customHex: poly.customHex ?? primaryHex,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
        }));
        const flipArrow: MotionArrow =
          op.axis === 'y'
            ? {
                path: sampleQuadBezier([-0.72, 0.05, 0.3], [0, 0.55, 0.85], [0.72, 0.05, 0.3]),
                arrowCurve: sampleQuadBezier([-0.76, 0.1, 0.36], [0, 0.62, 0.92], [0.76, 0.1, 0.36]),
                kind: 'flip',
              }
            : {
                path: sampleQuadBezier([0.05, -0.72, 0.3], [0.55, 0, 0.85], [0.05, 0.72, 0.3]),
                arrowCurve: sampleQuadBezier([0.1, -0.76, 0.36], [0.62, 0, 0.92], [0.1, 0.76, 0.36]),
                kind: 'flip',
              };
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const poly of polys) {
          for (const v of poly.verts) {
            if (v.p[0] < minX) minX = v.p[0];
            if (v.p[0] > maxX) maxX = v.p[0];
            if (v.p[1] < minY) minY = v.p[1];
            if (v.p[1] > maxY) maxY = v.p[1];
          }
        }
        const flipCreases =
          rawT < 0.95 && Number.isFinite(minX)
            ? [
                op.axis === 'y'
                  ? { from: [0, Math.max(-1, Math.min(1, minY)), 0.02] as Vec3, to: [0, Math.max(-1, Math.min(1, maxY)), 0.02] as Vec3, kind: 'reference' as const }
                  : { from: [Math.max(-1, Math.min(1, minX)), 0, 0.02] as Vec3, to: [Math.max(-1, Math.min(1, maxX)), 0, 0.02] as Vec3, kind: 'reference' as const },
              ]
            : [];
        return {
          faces,
          creases: flipCreases,
          targets: [],
          arrows: [flipArrow],
          dragGuide: op.axis === 'y' ? { from: [-0.7, 0, 0], to: [0.7, 0, 0] } : { from: [0, -0.7, 0], to: [0, 0.7, 0] },
          hintRotationOnly: true,
          sortByLayer: true,
          defaultCamera: defaultCameraForPolys(polys, op.camera),
        };
      },
    };
  }

  if (op.type === 'rotate') {
    const rad = (op.angleDeg * Math.PI) / 180;
    const endPolys = polys.map((poly) => ({
      ...poly,
      verts: cleanPolyVerts(
        poly.verts.map((v) => ({
          p: rotateAroundAxis(v.p, [0, 0, 0], [0, 0, 1], rad),
          uv: [...v.uv] as [number, number],
        }))
      ),
    }));
    return {
      endPolys,
      cpDelta: [],
      isTwoPhase: false,
      build: (rawT, opts) => {
        const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
        const curRad = e * rad;
        const primaryHex = opts?.primaryHex || '#E06D43';
        const faces = polys.map((poly) => ({
          id: poly.id,
          verts: poly.verts.map((v) => rotateAroundAxis(v.p, [0, 0, 0], [0, 0, 1], curRad)),
          frontIsColored: poly.frontIsColored,
          group: poly.group,
          layer: poly.layer,
          customHex: poly.customHex ?? primaryHex,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
        }));
        const a0 = -Math.PI * 0.35;
        const aMid = a0 + rad * 0.5;
        const a1 = a0 + rad * 0.92;
        const r = 0.76;
        const arc = sampleQuadBezier(
          [Math.cos(a0) * r, Math.sin(a0) * r, 0.14],
          [Math.cos(aMid) * (r + 0.18), Math.sin(aMid) * (r + 0.18), 0.22],
          [Math.cos(a1) * r, Math.sin(a1) * r, 0.14]
        );
        return {
          faces,
          creases: [],
          targets: [],
          arrows: [{ path: arc, arrowCurve: arc, kind: 'pull' }],
          dragGuide: { from: [Math.cos(a0) * r, Math.sin(a0) * r, 0], to: [Math.cos(a1) * r, Math.sin(a1) * r, 0] },
          hintRotationOnly: true,
          sortByLayer: true,
          defaultCamera: defaultCameraForPolys(polys, op.camera),
        };
      },
    };
  }

  if (op.type === 'pose3d') {
    const endCalc = applyPose3DTransforms(polys, op, 1, 0);
    const endPolys = polys.map((poly) => ({
      ...poly,
      verts: poly.verts.map((v, idx) => ({
        p: endCalc.vertsById.get(poly.id)?.[idx] ?? v.p,
        uv: [...v.uv] as [number, number],
      })),
    }));
    const hasMotion = Boolean(op.hinges?.length || op.rotXDeg || op.rotYDeg || op.rotZDeg || op.scale !== undefined || op.shift);
    const useSortByLayer = op.sortByLayer ?? !(op.hinges?.length || op.rotXDeg || op.rotYDeg);

    return {
      endPolys,
      cpDelta: [],
      isTwoPhase: false,
      build: (rawT, opts) => {
        const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
        const bob =
          rawT >= 0.99 && opts?.flapPhase
            ? Math.sin(opts.flapPhase)
            : !hasMotion
            ? Math.sin(e * Math.PI) * 0.55
            : 0;
        const calc = applyPose3DTransforms(polys, op, e, bob);
        const primaryHex = opts?.primaryHex || '#E06D43';
        const faces: PaperFace[] = polys.map((poly) => ({
          id: poly.id,
          verts: calc.vertsById.get(poly.id) ?? poly.verts.map((v) => v.p),
          frontIsColored: poly.frontIsColored,
          group: poly.group,
          layer: poly.layer,
          active: calc.activeIds.has(poly.id) && e < 0.99,
          customHex: poly.customHex ?? primaryHex,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
        }));
        const decorations = op.decorations ? op.decorations({ e, bob, rawT }) : undefined;
        return {
          faces,
          creases: [],
          targets: [],
          arrows: [],
          decorations,
          dragGuide: { from: calc.centers[0], to: calc.centers[1] },
          sortByLayer: useSortByLayer,
          defaultCamera: defaultCameraForPolys(polys, op.camera),
        };
      },
    };
  }

  // custom op
  const endPolys = op.computeEnd(polys, format);
  return {
    endPolys,
    cpDelta: op.cpDelta,
    isTwoPhase: false,
    build: (rawT, opts) => {
      const clampedT = Math.max(0, Math.min(1, rawT));
      return op.buildScene({
        prevPolys: polys,
        rawT: clampedT,
        e: easeInOutCubic(clampedT),
        primaryHex: opts?.primaryHex || '#E06D43',
        bobPhase: opts?.flapPhase ?? 0,
        paperFormat: format,
      });
    },
  };
}

export function compileOrigamiModel(def: ModelDef): CompiledModel {
  let curPolys = createInitialSheet(def.paperFormat, {
    coloredUp: def.coloredUp,
    diamond: def.diamond,
    sheetIndex: 0,
  });
  let curCp: CreaseLine2D[] = [];
  const states: SheetPoly[][] = [curPolys];
  const builders: Array<(rawT: number, opts?: { flapPhase?: number; primaryHex?: string }) => PaperScene> = [];
  const twoPhaseSteps = new Set<number>();

  let cursor = 0;
  const stages: UnifiedStage[] = def.stages.map((stDef, sIdx) => {
    const stepStart = cursor;
    const mappedSteps: UnifiedStep[] = stDef.steps.map((stepDef, lIdx) => {
      const compiled = compileOpStep(curPolys, stepDef.op, def.paperFormat);
      curPolys = compiled.endPolys;
      curCp = mergeStepCpLines(curCp, compiled.cpDelta, def.paperFormat);
      states.push(curPolys);
      builders.push(compiled.build);
      if (compiled.isTwoPhase) twoPhaseSteps.add(cursor);

      const out: UnifiedStep = {
        globalIndex: cursor++,
        stageIndex: sIdx,
        localIndex: lIdx,
        chipLabel: stepDef.chipLabel,
        badge: stepDef.badge,
        actionTitle: stepDef.actionTitle,
        prompt: stepDef.prompt,
        introPill: stepDef.introPill,
        mnemonic: stepDef.mnemonic,
        whyCard: stepDef.whyCard,
        lookCue: stepDef.lookCue,
        guideCue: stepDef.guideCue,
        gentleRetryHint: stepDef.gentleRetryHint,
        cpLines: curCp.map((l) => ({ ...l })),
      };
      return out;
    });
    return {
      id: stDef.id,
      index: sIdx + 1,
      title: stDef.title,
      shortTitle: stDef.shortTitle,
      summary: stDef.summary,
      holdPill: stDef.holdPill,
      stepStart,
      steps: mappedSteps,
    };
  });

  const steps = stages.flatMap((s) => s.steps);

  return {
    def,
    stages,
    steps,
    totalSteps: steps.length,
    states,
    twoPhaseSteps,
    buildScene: (stepIdx, rawT, opts) => {
      const idx = Math.max(0, Math.min(builders.length - 1, Math.floor(stepIdx)));
      return builders[idx](rawT, opts);
    },
  };
}

/** Convenience helper to add symmetric eye dots and nose triangle facing +Z. */
export function makeCuteFace(opts: {
  eyeX: number;
  eyeY: number;
  eyeR?: number;
  noseY?: number;
  noseSize?: number;
  noseFill?: string;
  mouth?: 'triangle' | 'dot' | 'oval' | 'beak' | 'snout' | 'none';
  z?: number;
}): (ctx: { e: number; bob: number }) => SceneDecoration[] {
  return ({ e, bob }) => {
    if (e <= 0.12) return [];
    const k = Math.min(1, e * 1.4);
    const z = opts.z ?? 0.06;
    const by = bob * 0.04;
    const er = (opts.eyeR ?? 0.055) * k;
    const fill = '#3B281E';
    const out: SceneDecoration[] = [
      { kind: 'dot', center: [-opts.eyeX, opts.eyeY + by, z], radius: er, fill, layer: 8 },
      { kind: 'dot', center: [opts.eyeX, opts.eyeY + by, z], radius: er, fill, layer: 8 },
    ];
    const ny = opts.noseY ?? opts.eyeY - 0.18;
    const ns = (opts.noseSize ?? 0.065) * k;
    const nFill = opts.noseFill ?? fill;
    if (opts.mouth === 'triangle' || opts.mouth === undefined) {
      out.push({
        kind: 'poly',
        verts: [
          [-ns, ny + ns * 0.4 + by, z],
          [ns, ny + ns * 0.4 + by, z],
          [0, ny - ns * 0.75 + by, z],
        ],
        fill: nFill,
        layer: 8,
      });
    } else if (opts.mouth === 'dot') {
      out.push({ kind: 'dot', center: [0, ny + by, z], radius: ns * 0.72, fill: nFill, layer: 8 });
    } else if (opts.mouth === 'oval') {
      out.push({ kind: 'dot', center: [0, ny + by, z], radius: ns * 1.25, fill: nFill, layer: 8 });
    } else if (opts.mouth === 'beak') {
      out.push({
        kind: 'poly',
        verts: [
          [-ns * 0.85, ny + ns * 0.4 + by, z],
          [ns * 0.85, ny + ns * 0.4 + by, z],
          [0, ny - ns * 1.25 + by, z],
        ],
        fill: '#E8A838',
        layer: 8,
      });
    } else if (opts.mouth === 'snout') {
      out.push({
        kind: 'dot',
        center: [-ns * 0.55, ny + by, z],
        radius: ns * 0.34,
        fill,
        layer: 8,
      });
      out.push({
        kind: 'dot',
        center: [ns * 0.55, ny + by, z],
        radius: ns * 0.34,
        fill,
        layer: 8,
      });
    }
    return out;
  };
}

export function addPt(a: Vec3, b: Vec3): Vec3 {
  return add(a, b);
}
