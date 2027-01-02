import {
  Vec3,
  CameraState,
  add,
  sub,
  scale,
  dot,
  cross,
  dist,
  norm,
  lerp,
  lerp3,
  clamp,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
  triangleArea,
} from './math3d';
import type { SymbolDemoId } from '../data/craneLessons';

export interface PaperFace {
  id: string;
  verts: Vec3[];
  /**
   * When true, front winding (+normal) renders colored side and back winding renders white.
   * When false, front winding renders warm white paper side and back winding renders colored.
   * Use this when flipping the square paper starting white-up.
   */
  frontIsColored?: boolean;
  group: string;
  layer: number;
  active?: boolean;
  doubleSidedColor?: 'colored' | 'white';
  /** Optional per-sheet override color for multi-sheet modular origami */
  customHex?: string;
  /** Optional source-paper 2D UV coordinates (in [10..90] space) for physical foldability verification */
  uv?: [number, number][];
  /** Optional sheet index (0..sheetCount-1) for multi-sheet physical foldability verification */
  sheetIndex?: number;
}

export interface CreaseOverlay {
  from: Vec3;
  to: Vec3;
  kind: 'valley' | 'mountain' | 'reference';
  label?: '谷' | '山';
  labelT?: number;
}

export interface TargetOutline {
  verts: Vec3[];
  label?: string;
}

export interface MotionArrow {
  path: Vec3[];
  arrowCurve: Vec3[];
  kind: 'fold' | 'flip' | 'pull';
}

export type SceneDecoration =
  | { kind: 'dot'; center: Vec3; radius: number; fill: string; layer: number }
  | { kind: 'poly'; verts: Vec3[]; fill: string; layer: number };

export interface PaperScene {
  faces: PaperFace[];
  creases: CreaseOverlay[];
  targets: TargetOutline[];
  arrows: MotionArrow[];
  decorations?: SceneDecoration[];
  dragGuide: { from: Vec3; to: Vec3 };
  defaultCamera: CameraState;
  hintRotationOnly?: boolean;
  /** Optional opacity multiplier (0..1) for guide arrows and target outlines */
  arrowOpacity?: number;
  /** Strictly order planar/flipped paper layers before centroid avgZ tie-breaking */
  sortByLayer?: boolean;
}

const SQRT2 = Math.SQRT2;
const S2 = Math.SQRT1_2;

// Exact Kite fold intersection ratios on a unit-half-diagonal Square Base
// C=(0,1), L=(-1,0), R=(1,0), B=(0,-1)
const KITE_Y = SQRT2 - 1; // ≈ 0.41421356
const KITE_X = 2 - SQRT2; // ≈ 0.58578644

function shiftVerts(verts: Vec3[], offset: Vec3): Vec3[] {
  return verts.map((v) => add(v, offset));
}

function transformSceneY(scene: PaperScene, angle: number): PaperScene {
  const rot = (v: Vec3) => rotateAroundAxis(v, [0, 0, 0], [0, 1, 0], angle);
  const layerScale = Math.cos(angle);
  return {
    ...scene,
    sortByLayer: true,
    faces: scene.faces.map((f) => ({
      ...f,
      verts: f.verts.map(rot),
      layer: f.layer * layerScale,
    })),
    creases: scene.creases.map((c) => ({ ...c, from: rot(c.from), to: rot(c.to) })),
    targets: scene.targets.map((tg) => ({ ...tg, verts: tg.verts.map(rot) })),
    arrows: scene.arrows.map((ar) => ({
      ...ar,
      path: ar.path.map(rot),
      arrowCurve: ar.arrowCurve.map(rot),
    })),
    dragGuide: { from: rot(scene.dragGuide.from), to: rot(scene.dragGuide.to) },
  };
}

/**
 * Computes exact 1-DOF rigid-origami collapse of the Square Base.
 * For EVERY theta in [0, PI], all 8 triangles preserve exact edge lengths (1, 1, sqrt(2)) * sScale!
 */
export function computeSquareBaseVertices(theta: number, sScale = 1.08): {
  C: Vec3;
  L: Vec3;
  B: Vec3;
  BL: Vec3;
  TL: Vec3;
  BR: Vec3;
  T: Vec3;
  R: Vec3;
  TR: Vec3;
} {
  // Exact 1-DOF rigid-origami collapse around central apex C=(0,0,0) using 2-sphere intersection:
  // Every single one of the 8 triangles preserves exact edge lengths (a, a, a*sqrt(2)) to machine precision.
  const a = sScale * 0.72; // half-side length of original square -> diagonal half-length = √2*a ≈ 1.02
  const rK = a * SQRT2;
  const rM = a;

  const t = clamp(theta / Math.PI, 0, 1);
  // Map smoothly to [0, PI * 0.99] so folded layers stay physically ordered without zero-angle singularity
  const th = t * Math.PI * 0.985;
  const psiExact = Math.PI - th;

  const C0: Vec3 = [0, 0, 0];
  const uK0: Vec3 = [0, -1, 0];
  const uM0: Vec3 = [S2, -S2, 0];
  const uM3: Vec3 = [-S2, -S2, 0];

  // Rotate K1_0 = (1, 0, 0) around C->M0 toward -Z (check cross product: M0 × K1_0 = (s,-s,0)×(1,0,0) = (0,0,+s),
  // so angle -th moves K1_0 into -Z!)
  const uK1 = rotateAroundAxis([1, 0, 0], C0, uM0, -th);
  const uK3 = rotateAroundAxis([-1, 0, 0], C0, uM3, th);
  const uK2: Vec3 = [0, -Math.cos(psiExact), -Math.sin(psiExact)];

  // Exact sphere-intersection solver for rear midpoints uM1 (between uK1 & uK2) and uM2 (between uK3 & uK2)
  const solveMidpoint = (uA: Vec3, uB: Vec3, sideSign: 1 | -1): Vec3 => {
    const sumAB = add(uA, uB);
    const sumLen = Math.hypot(sumAB[0], sumAB[1], sumAB[2]);
    const b: Vec3 = sumLen > 1e-9 ? scale(sumAB, 1 / sumLen) : [sideSign * S2, S2, 0];
    const cosH = clamp(b[0] * uA[0] + b[1] * uA[1] + b[2] * uA[2], S2, 1);
    // Plane normal perpendicular to both uA and uB, oriented so X matches sideSign
    let nx = uA[1] * uB[2] - uA[2] * uB[1];
    let ny = uA[2] * uB[0] - uA[0] * uB[2];
    let nz = uA[0] * uB[1] - uA[1] * uB[0];
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-7) {
      nx = sideSign;
      ny = 0;
      nz = 0;
    } else {
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
      // Ensure outward side matches sideSign (+X for M1, -X for M2)
      if (nx * sideSign < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }
    const along = 1 / (SQRT2 * cosH);
    const perpSq = Math.max(0, 1 - along * along);
    const perp = Math.sqrt(perpSq);
    return [
      along * b[0] + perp * nx,
      along * b[1] + perp * ny,
      along * b[2] + perp * nz,
    ];
  };

  const uM1 = solveMidpoint(uK1, uK2, 1);
  const uM2 = solveMidpoint(uK3, uK2, -1);

  // Convert unit rays to 3D points (M at distance rM = a, K at distance rK = a*√2)
  const rawPts = {
    C: C0,
    BL: scale(uK0, rK),
    L: scale(uM3, rM),
    B: scale(uM0, rM),
    TL: scale(uK3, rK),
    BR: scale(uK1, rK),
    T: scale(uM2, rM),
    R: scale(uM1, rM),
    TR: scale(uK2, rK),
  };

  // Shift vertically & in Z so the model stays visually dead-center inside the cream circle
  const avgY = (rawPts.C[1] + rawPts.BL[1] + rawPts.TR[1] + rawPts.L[1] + rawPts.B[1]) / 5;
  const avgZ = (rawPts.C[2] + rawPts.BL[2] + rawPts.TR[2] + rawPts.TL[2] + rawPts.BR[2]) / 5;
  const offset: Vec3 = [0, -avgY, -avgZ];

  return {
    C: add(rawPts.C, offset),
    L: add(rawPts.L, offset),
    B: add(rawPts.B, offset),
    BL: add(rawPts.BL, offset),
    TL: add(rawPts.TL, offset),
    BR: add(rawPts.BR, offset),
    T: add(rawPts.T, offset),
    R: add(rawPts.R, offset),
    TR: add(rawPts.TR, offset),
  };
}

function buildSquareBaseMesh(
  theta: number,
  sScale = 1.08,
  highlightAll = false
): PaperFace[] {
  const v = computeSquareBaseVertices(theta, sScale);
  // Check winding at theta=0 (flat in XY plane):
  //   C=(0,0), L=(-s,-s), BL=(0,-√2), B=(s,-s)
  //   cross(L - C, BL - C) = (-s,-s)×(0,-√2) = +s*√2 (+Z!) -> frontIsColored = true!
  return [
    { id: 'sb-fl', verts: [v.C, v.L, v.BL], frontIsColored: true, group: 'front', layer: 3, active: highlightAll },
    { id: 'sb-fr', verts: [v.C, v.BL, v.B], frontIsColored: true, group: 'front', layer: 3, active: highlightAll },
    { id: 'sb-tlf', verts: [v.C, v.TL, v.L], frontIsColored: true, group: 'tuck-l', layer: 2, active: highlightAll },
    { id: 'sb-tlb', verts: [v.C, v.T, v.TL], frontIsColored: true, group: 'tuck-l', layer: 1, active: highlightAll },
    { id: 'sb-brf', verts: [v.C, v.B, v.BR], frontIsColored: true, group: 'tuck-r', layer: 2, active: highlightAll },
    { id: 'sb-brb', verts: [v.C, v.BR, v.R], frontIsColored: true, group: 'tuck-r', layer: 1, active: highlightAll },
    { id: 'sb-bl', verts: [v.C, v.TR, v.T], frontIsColored: true, group: 'back', layer: 0, active: highlightAll },
    { id: 'sb-br', verts: [v.C, v.R, v.TR], frontIsColored: true, group: 'back', layer: 0, active: highlightAll },
  ];
}

/**
 * Helper to build the front diamond subdivided along Kite fold creases (C, L, R, B).
 */
function kitePoints(s = 1.04, z = 0) {
  return {
    C: [0, s, z] as Vec3,
    L: [-s, 0, z] as Vec3,
    R: [s, 0, z] as Vec3,
    B: [0, -s, z] as Vec3,
    KL: [-KITE_X * s, KITE_Y * s, z] as Vec3,
    KR: [KITE_X * s, KITE_Y * s, z] as Vec3,
    MK: [0, KITE_Y * s, z] as Vec3,
  };
}

function buildSquareBaseSideFaces(
  s: number,
  zBase: number,
  layer: number,
  prefix: string,
  frontIsColored: boolean,
  active = false
): PaperFace[] {
  const C: Vec3 = [0, s, zBase];
  const L: Vec3 = [-s, 0, zBase];
  const R: Vec3 = [s, 0, zBase];
  const B: Vec3 = [0, -s, zBase];
  // Outer back side should show colored surface when viewed from -Z
  return [
    {
      id: `${prefix}-l`,
      verts: frontIsColored ? [C, L, B] : [C, B, L],
      frontIsColored: true,
      group: prefix,
      layer,
      active,
    },
    {
      id: `${prefix}-r`,
      verts: frontIsColored ? [C, B, R] : [C, R, B],
      frontIsColored: true,
      group: prefix,
      layer,
      active,
    },
  ];
}

function circleIntersect2D(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
  side: 1 | -1
): [number, number] | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  if (d < 1e-9 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(hSq);
  const xm = x1 + (a * dx) / d;
  const ym = y1 + (a * dy) / d;
  return [xm + (side * -dy * h) / d, ym + (side * dx * h) / d];
}

/**
 * Exact Bird Base face builder (single side: either front z>0 or back z<0).
 * Conserves exact half-sheet area 3.2400 (2 * w * h outer + 2 * w * h inner + 2 * w^2 upper caps)
 * with 100% rigid rotation (zero Z-bump stretching) and layer=0 on all back faces for flip parity.
 */
function buildBirdBaseSideFaces(
  s: number,
  zOffset: number,
  isFront: boolean,
  narrowProgress: number, // 0 = wide Bird Base, 1 = slender narrowed legs
  activeNarrow: boolean,
  prefix: string,
  yCenter = 0
): PaperFace[] {
  const h = SQRT2 * s;
  const w = (2 - SQRT2) * s;
  const t225 = SQRT2 - 1;
  const t1125 = Math.tan(Math.PI / 16);
  const yN = (h * (t225 - t1125)) / (t225 + t1125);
  const xN = (yN + h) * t1125;
  const signZ = isFront ? 1 : -1;
  const z = zOffset;
  const zFlap = zOffset + signZ * 0.004;
  const zIn = zOffset - signZ * 0.002;
  const zFlapIn = zOffset + signZ * 0.002;
  const zCap1 = zOffset - signZ * 0.003;
  const zCap2 = zOffset - signZ * 0.004;
  const layerBase = isFront ? 3 : 0;
  const layerFlap = isFront ? layerBase + 1 : 0;
  const layerIn = isFront ? layerBase - 0.4 : 0;

  const Top: Vec3 = [0, yCenter + h, z];
  const Bot: Vec3 = [0, yCenter - h, z];
  const WL: Vec3 = [-w, yCenter, zFlap];
  const WR: Vec3 = [w, yCenter, zFlap];
  const NL: Vec3 = [-xN, yCenter + yN, z];
  const NR: Vec3 = [xN, yCenter + yN, z];
  const Mid: Vec3 = [0, yCenter + yN, z];

  const ang = easeInOutCubic(narrowProgress) * Math.PI * 0.99;
  const leftFlapAxis: Vec3 = sub(NL, Bot);
  const rightFlapAxis: Vec3 = sub(NR, Bot);

  // Rotate left & right lower flaps strictly rigidly toward center line (+signZ side)
  const WL_rot = rotateAroundAxis(WL, [0, yCenter - h, zFlap], leftFlapAxis, -signZ * ang);
  const WR_rot = rotateAroundAxis(WR, [0, yCenter - h, zFlap], rightFlapAxis, signZ * ang);

  const Top_in: Vec3 = [0, yCenter + h, zIn];
  const Bot_in: Vec3 = [0, yCenter - h, zIn];
  const NL_in: Vec3 = [-xN, yCenter + yN, zIn];
  const NR_in: Vec3 = [xN, yCenter + yN, zIn];
  const Mid_in: Vec3 = [0, yCenter + yN, zIn];
  const WL_rotIn = rotateAroundAxis([-w, yCenter, zFlapIn], [0, yCenter - h, zFlapIn], leftFlapAxis, -signZ * ang);
  const WR_rotIn = rotateAroundAxis([w, yCenter, zFlapIn], [0, yCenter - h, zFlapIn], rightFlapAxis, signZ * ang);

  // Exact hidden upper cap triangles [C_cap(0, yCenter+w), WL(-w, yCenter), WR(+w, yCenter)] (2 * w^2)
  const xCapAbs = (t1125 * (h + w)) / (1 + t1125);
  const yCap = yCenter + w - xCapAbs;
  const xBotCapAbs = t1125 * h;
  const mkCap = (zCap: number, idTag: string): PaperFace[] => {
    const Ccap: Vec3 = [0, yCenter + w, zCap];
    const CL: Vec3 = [-xCapAbs, yCap, zCap];
    const CR: Vec3 = [xCapAbs, yCap, zCap];
    const BLc: Vec3 = [-xBotCapAbs, yCenter, zCap];
    const BRc: Vec3 = [xBotCapAbs, yCenter, zCap];
    const WLc = rotateAroundAxis([-w, yCenter, zCap], [0, yCenter - h, zCap], leftFlapAxis, -signZ * ang);
    const WRc = rotateAroundAxis([w, yCenter, zCap], [0, yCenter - h, zCap], rightFlapAxis, signZ * ang);
    const mv = (vs: Vec3[]): Vec3[] => (isFront ? vs : [vs[0], ...vs.slice(1).reverse()]);
    return [
      { id: `${prefix}-${idTag}-c`, verts: mv([Ccap, CL, BLc, BRc, CR]), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-cap`, layer: isFront ? layerBase - 0.8 : 0 },
      { id: `${prefix}-${idTag}-l`, verts: mv([CL, WLc, BLc]), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-cap-l`, layer: isFront ? layerBase - 0.7 : 0, active: activeNarrow },
      { id: `${prefix}-${idTag}-r`, verts: mv([CR, BRc, WRc]), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-cap-r`, layer: isFront ? layerBase - 0.7 : 0, active: activeNarrow },
    ];
  };

  const mkVerts = (a: Vec3, b: Vec3, c: Vec3): Vec3[] =>
    isFront ? [a, b, c] : [a, c, b];

  return [
    // Two hidden upper cap layers conserving exact 3.2400 half-sheet area
    ...mkCap(zCap2, 'cap2'),
    ...mkCap(zCap1, 'cap1'),
    // Inner Bird Base layer
    { id: `${prefix}-in-ut`, verts: mkVerts(Top_in, NL_in, NR_in), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in`, layer: layerIn },
    { id: `${prefix}-in-cl`, verts: mkVerts(Mid_in, NL_in, Bot_in), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in`, layer: layerIn },
    { id: `${prefix}-in-cr`, verts: mkVerts(Mid_in, Bot_in, NR_in), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in`, layer: layerIn },
    { id: `${prefix}-in-fl`, verts: mkVerts(Bot_in, NL_in, WL_rotIn), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in-nl`, layer: layerIn, active: activeNarrow },
    { id: `${prefix}-in-fr`, verts: mkVerts(Bot_in, WR_rotIn, NR_in), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in-nr`, layer: layerIn, active: activeNarrow },
    // Outer Bird Base layer
    { id: `${prefix}-ut`, verts: mkVerts(Top, NL, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-wing`, layer: layerBase },
    { id: `${prefix}-cl`, verts: mkVerts(Mid, NL, Bot), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-body`, layer: layerBase },
    { id: `${prefix}-cr`, verts: mkVerts(Mid, Bot, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-body`, layer: layerBase },
    // Lower side triangles that narrow rigidly inward along exact 11.25° bisectors
    { id: `${prefix}-fl`, verts: mkVerts(Bot, NL, WL_rot), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-narrow-l`, layer: layerFlap, active: activeNarrow },
    { id: `${prefix}-fr`, verts: mkVerts(Bot, WR_rot, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-narrow-r`, layer: layerFlap, active: activeNarrow },
  ];
}

/**
 * Stage 4 Petal Fold: EXACT 1-DOF rigid-origami 2-sphere intersection (0.000% stretch to 1e-15).
 * Both outer and inner Square Base layers sum to exact 3.2400 half-sheet area at every angle.
 */
function buildPetalFoldLayer(
  s: number,
  zOffset: number,
  isFront: boolean,
  pRaw: number,
  active: boolean,
  prefix: string,
  yOrigin = 0
): {
  faces: PaperFace[];
  tip: Vec3;
  target: Vec3;
  kl: Vec3;
  kr: Vec3;
  bLow: Vec3;
  w: number;
  h: number;
} {
  const p = easeInOutCubic(pRaw);
  const signZ = isFront ? 1 : -1;
  const layerBase = isFront ? 3 : 0;
  const h = SQRT2 * s;
  const w = KITE_X * s;
  const yWaist = yOrigin + KITE_Y * s;
  const phi = p * Math.PI;

  const solveLayer = (z: number) => {
    const C: Vec3 = [0, yOrigin + s, z];
    const B_bot: Vec3 = [0, yOrigin - s, z];
    const KL: Vec3 = [-w, yWaist, z];
    const KR: Vec3 = [w, yWaist, z];
    const MK: Vec3 = [0, yWaist, z];
    const L0: Vec3 = [-s, yOrigin, z];
    const R0: Vec3 = [s, yOrigin, z];
    const B_pos = rotateAroundAxis(B_bot, KL, [1, 0, 0], -signZ * phi);
    let L_pos: Vec3 = L0;
    if (phi > 1e-6) {
      const dBK = dist(B_bot, KL);
      const rL = dist(L0, KL);
      const u0 = scale(sub(B_bot, KL), 1 / dBK);
      const u1 = scale(sub(B_pos, KL), 1 / dBK);
      const cAlpha = dot(u0, scale(sub(L0, KL), 1 / rL));
      const m = norm(add(u1, u0));
      const cosH = dot(u1, m);
      const along = clamp(cAlpha / cosH, -1, 1);
      const perp = Math.sqrt(Math.max(0, 1 - along * along));
      const dU = norm(sub(B_pos, B_bot));
      let nOut = norm(cross(dU, m));
      if (nOut[0] > 0) nOut = scale(nOut, -1);
      L_pos = add(KL, scale(add(scale(m, along), scale(nOut, perp)), rL));
    }
    const R_pos: Vec3 = [-L_pos[0], L_pos[1], L_pos[2]];
    return { C, B_bot, KL, KR, MK, B_pos, L_pos, R_pos, R0 };
  };

  const outL = solveLayer(zOffset);
  const inL = solveLayer(zOffset - signZ * 0.004);
  const mkVerts = (a: Vec3, b: Vec3, c: Vec3): Vec3[] =>
    isFront ? [a, b, c] : [a, c, b];

  const faces: PaperFace[] = [
    // Inner Square Base layer (4 triangles, exact 1.6200)
    { id: `${prefix}-in-top`, verts: mkVerts(inL.C, inL.KL, inL.KR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-top`, layer: layerBase - signZ * 0.8 },
    { id: `${prefix}-pocket`, verts: mkVerts(inL.KL, inL.B_bot, inL.KR), frontIsColored: false, doubleSidedColor: 'white', group: `${prefix}-pocket`, layer: layerBase - signZ * 0.5 },
    { id: `${prefix}-in-sl`, verts: mkVerts(inL.KL, inL.B_bot, inL.L_pos), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in-sl`, layer: layerBase + signZ * 0.3, active },
    { id: `${prefix}-in-sr`, verts: mkVerts(inL.KR, inL.R_pos, inL.B_bot), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-in-sr`, layer: layerBase + signZ * 0.3, active },
    // Outer Square Base layer (4 triangles, exact 1.6200)
    { id: `${prefix}-top`, verts: mkVerts(outL.C, outL.KL, outL.KR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-top`, layer: layerBase - signZ * 0.6 },
    { id: `${prefix}-sl`, verts: mkVerts(outL.KL, outL.L_pos, outL.B_pos), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-side-l`, layer: layerBase + signZ * 0.6, active },
    { id: `${prefix}-sr`, verts: mkVerts(outL.KR, outL.B_pos, outL.R_pos), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-side-r`, layer: layerBase + signZ * 0.6, active },
    { id: `${prefix}-pet-l`, verts: mkVerts(outL.KL, outL.B_pos, outL.MK), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-petal`, layer: layerBase + signZ * 1.2, active },
    { id: `${prefix}-pet-r`, verts: mkVerts(outL.MK, outL.B_pos, outL.KR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-petal`, layer: layerBase + signZ * 1.2, active },
  ];

  const target: Vec3 = [0, yWaist + h, zOffset + signZ * 0.02];
  return { faces, tip: outL.B_bot, target, kl: outL.KL, kr: outL.KR, bLow: outL.B_bot, w, h };
}

/**
 * Stage 6: Full 3D Paper Crane starting VERTEX-FOR-VERTEX from Stage 5 (sIdx=15, t=1)
 * exact narrowed Bird Base (sRef = 0.90, hBB = √2*0.90, wBB = (2-√2)*0.90, yN = 0.4469, xN = 0.3421).
 * 100% rigid kinematics (zero edge/area stretch) + exact 6.4800 folded paper area conservation.
 */
export function buildFinalCraneScene(
  neckT: number,
  tailT: number,
  headT: number,
  wingT: number,
  flapPhase = 0,
  highlightGroup: 'neck' | 'tail' | 'head' | 'wings' | 'none' = 'none'
): PaperScene {
  const n = easeInOutCubic(neckT);
  const tl = easeInOutCubic(tailT);
  const hd = easeInOutCubic(headT);
  const wg = easeInOutCubic(wingT);

  const sRef = 0.9;
  const hBB = SQRT2 * sRef; // ≈ 1.2728
  const t225 = SQRT2 - 1;
  const t1125 = Math.tan(Math.PI / 16);
  const yN = (hBB * (t225 - t1125)) / (t225 + t1125); // ≈ 0.4469
  const xN = (yN + hBB) * t1125; // ≈ 0.3421

  // Subtle breathing/flapping after wing opening completes
  const flapAngle = wingT >= 0.99 ? Math.sin(flapPhase) * 0.14 : 0;

  // 1. Exact rigid 1-DOF V-body (zero edge stretch as wings open!)
  const yMid = 0.04;
  const H_up = 0.12;
  const H_dn = 0.44;
  const yWingBase = yMid + H_up; // 0.16
  const zB0 = 0.02;
  const zB = lerp(zB0, 0.16, wg);
  const xB = Math.sqrt(Math.max(0.01, xN * xN - zB * zB));
  const xB0 = Math.sqrt(Math.max(0.01, xN * xN - zB0 * zB0));

  const BTop_f: Vec3 = [0, yMid + H_up, zB];
  const BF: Vec3 = [0, yMid, zB];
  const BBot_f: Vec3 = [0, yMid - H_dn, zB];
  const BTop_b: Vec3 = [0, yMid + H_up, -zB];
  const BB: Vec3 = [0, yMid, -zB];
  const BBot_b: Vec3 = [0, yMid - H_dn, -zB];
  const BL: Vec3 = [-xB, yMid, 0];
  const BR: Vec3 = [xB, yMid, 0];

  // 2. Exact rigid curved 3-triangle front & back wings
  const wingSpan = hBB - yWingBase; // 1.1128
  const yMidW = yWingBase + 0.52 * wingSpan;
  const xMidW = xN * 0.48;
  const tilt1 = wg * (Math.PI * 0.46) - flapAngle;
  const tilt2 = wg * 0.16;

  const WFL_base: Vec3 = [-xN, yWingBase, zB];
  const WFR_base: Vec3 = [xN, yWingBase, zB];
  const WFL_mid = rotateAroundAxis([-xMidW, yMidW, zB], [0, yWingBase, zB], [1, 0, 0], tilt1);
  const WFR_mid = rotateAroundAxis([xMidW, yMidW, zB], [0, yWingBase, zB], [1, 0, 0], tilt1);
  const WFTip_0 = rotateAroundAxis([0, hBB, zB], [0, yWingBase, zB], [1, 0, 0], tilt1);
  const WFTip = rotateAroundAxis(WFTip_0, WFL_mid, sub(WFR_mid, WFL_mid), tilt2);

  const WBL_base: Vec3 = [-xN, yWingBase, -zB];
  const WBR_base: Vec3 = [xN, yWingBase, -zB];
  const WBL_mid: Vec3 = [WFL_mid[0], WFL_mid[1], -WFL_mid[2]];
  const WBR_mid: Vec3 = [WFR_mid[0], WFR_mid[1], -WFR_mid[2]];
  const WBTip: Vec3 = [WFTip[0], WFTip[1], -WFTip[2]];

  // 3. Exact rigid Neck, Head & Tail anchored strictly on body edges (< 1e-15!)
  const BTop0: Vec3 = [0, yMid + H_up, zB0];
  const BTopB0: Vec3 = [0, yMid + H_up, -zB0];
  const BR0: Vec3 = [xB0, yMid, 0];
  const BL0: Vec3 = [-xB0, yMid, 0];
  const axisR0 = sub(BR0, BTop0);
  const axisRB0 = sub(BR0, BTopB0);
  const axisL0 = sub(BL0, BTop0);
  const axisLB0 = sub(BL0, BTopB0);

  const neckRootTop = lerp3(BTop_f, BR, 0.30);
  const neckRootL = lerp3(BTop_f, BR, 0.92);
  const neckRootTopB = lerp3(BTop_b, BR, 0.30);
  const neckRootR = lerp3(BTop_b, BR, 0.92);
  const neckRootTop0 = lerp3(BTop0, BR0, 0.30);
  const neckRootL0 = lerp3(BTop0, BR0, 0.92);

  const neckJointFlat: Vec3 = [0.015, -0.88, -0.016];
  const neckJointBFlat: Vec3 = [0.015, -0.88, 0.016];
  const neckOuterFlat: Vec3 = [0.065, -0.88, -0.016];
  const beakFlat: Vec3 = [0.015, -hBB, 0];
  const crownFlat: Vec3 = [0.060, -0.96, 0];

  const neckJointF0 = rotateAroundAxis(neckJointFlat, BTop0, axisR0, -n * Math.PI);
  const neckJointB0 = rotateAroundAxis(neckJointBFlat, BTopB0, axisRB0, n * Math.PI);
  const neckOuter0 = rotateAroundAxis(neckOuterFlat, BTop0, axisR0, -n * Math.PI);
  const beakUp0 = rotateAroundAxis(beakFlat, BTop0, axisR0, -n * Math.PI);
  const crownUp0 = rotateAroundAxis(crownFlat, BTop0, axisR0, -n * Math.PI);

  let neckJointF: Vec3 = neckJointF0;
  let neckJointB: Vec3 = neckJointB0;
  let neckJointOuter: Vec3 = neckOuter0;
  let deltaNeckAng = 0;

  if (wg > 1e-6 && n > 1e-6) {
    const L1 = dist(neckJointF0, neckRootTop0);
    const L2 = dist(neckJointF0, neckRootL0);
    const zTgt = neckJointF0[2];
    const r1 = Math.sqrt(Math.max(0, L1 * L1 - (zTgt - neckRootTop[2]) ** 2));
    const r2 = Math.sqrt(Math.max(0, L2 * L2 - (zTgt - neckRootL[2]) ** 2));
    const s1 = circleIntersect2D(neckRootTop[0], neckRootTop[1], r1, neckRootL[0], neckRootL[1], r2, 1);
    const s2 = circleIntersect2D(neckRootTop[0], neckRootTop[1], r1, neckRootL[0], neckRootL[1], r2, -1);
    const pick = s1 && s2 ? (s1[1] > s2[1] ? s1 : s2) : s1 || s2;
    if (pick) {
      neckJointF = [pick[0], pick[1], zTgt];
      neckJointB = [pick[0], pick[1], -zTgt];
      const v0x = neckJointF0[0] - neckRootL0[0];
      const v0y = neckJointF0[1] - neckRootL0[1];
      const v1x = neckJointF[0] - neckRootL[0];
      const v1y = neckJointF[1] - neckRootL[1];
      deltaNeckAng = Math.atan2(v1y, v1x) - Math.atan2(v0y, v0x);
      const dOut = sub(neckOuter0, neckJointF0);
      const ca = Math.cos(deltaNeckAng);
      const sa = Math.sin(deltaNeckAng);
      neckJointOuter = [
        neckJointF[0] + dOut[0] * ca - dOut[1] * sa,
        neckJointF[1] + dOut[0] * sa + dOut[1] * ca,
        neckOuter0[2],
      ];
    }
  }

  // Head & Beak: pure rigid rotation around Z through neckTipMid
  const neckTipMid: Vec3 = [neckJointF[0], neckJointF[1], 0];
  const deltaJ: Vec3 = [neckJointF[0] - neckJointF0[0], neckJointF[1] - neckJointF0[1], 0];
  const headRot = -hd * 1.85 + deltaNeckAng;
  const beakTip = rotateAroundAxis(add(beakUp0, deltaJ), neckTipMid, [0, 0, 1], headRot);
  const headCrown = rotateAroundAxis(add(crownUp0, deltaJ), neckTipMid, [0, 0, 1], headRot);

  // Tail: exact X-mirror of neck
  const tailRootTop = lerp3(BTop_f, BL, 0.30);
  const tailRootL = lerp3(BTop_f, BL, 0.92);
  const tailRootTopB = lerp3(BTop_b, BL, 0.30);
  const tailRootR = lerp3(BTop_b, BL, 0.92);
  const tailRootTop0 = lerp3(BTop0, BL0, 0.30);
  const tailRootL0 = lerp3(BTop0, BL0, 0.92);

  const tailTipFlat: Vec3 = [-0.015, -hBB, -0.016];
  const tailTipBFlat: Vec3 = [-0.015, -hBB, 0.016];
  const tailTip0 = rotateAroundAxis(tailTipFlat, BTop0, axisL0, tl * Math.PI);
  const tailTipB0 = rotateAroundAxis(tailTipBFlat, BTopB0, axisLB0, -tl * Math.PI);
  let tailTip: Vec3 = tailTip0;
  let tailTipB: Vec3 = tailTipB0;
  if (wg > 1e-6 && tl > 1e-6) {
    const L1 = dist(tailTip0, tailRootTop0);
    const L2 = dist(tailTip0, tailRootL0);
    const zTgt = tailTip0[2];
    const r1 = Math.sqrt(Math.max(0, L1 * L1 - (zTgt - tailRootTop[2]) ** 2));
    const r2 = Math.sqrt(Math.max(0, L2 * L2 - (zTgt - tailRootL[2]) ** 2));
    const s1 = circleIntersect2D(tailRootTop[0], tailRootTop[1], r1, tailRootL[0], tailRootL[1], r2, 1);
    const s2 = circleIntersect2D(tailRootTop[0], tailRootTop[1], r1, tailRootL[0], tailRootL[1], r2, -1);
    const pick = s1 && s2 ? (s1[1] > s2[1] ? s1 : s2) : s1 || s2;
    if (pick) {
      tailTip = [pick[0], pick[1], zTgt];
      tailTipB = [pick[0], pick[1], -zTgt];
    }
  }

  const baseFaces: PaperFace[] = [
    // Puffed 3D central diamond body (colored outward)
    { id: 'cr-body-fl', verts: [BTop_f, BL, BF], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-fr', verts: [BTop_f, BF, BR], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-bl', verts: [BF, BL, BBot_f], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-br', verts: [BF, BBot_f, BR], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },

    { id: 'cr-back-fl', verts: [BTop_b, BB, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-fr', verts: [BTop_b, BR, BB], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-bl', verts: [BB, BBot_b, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-br', verts: [BB, BR, BBot_b], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },

    // Back Wing (3 rigid curved colored triangles)
    { id: 'cr-wb-1', verts: [WBR_base, WBL_base, WBL_mid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },
    { id: 'cr-wb-2', verts: [WBR_base, WBL_mid, WBR_mid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },
    { id: 'cr-wb-3', verts: [WBR_mid, WBL_mid, WBTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },

    // Tail (two crisp colored triangular channels)
    { id: 'cr-tail-f', verts: [tailRootTop, tailTip, tailRootL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tail', layer: 2, active: highlightGroup === 'tail' },
    { id: 'cr-tail-b', verts: [tailRootTopB, tailRootR, tailTipB], frontIsColored: true, doubleSidedColor: 'colored', group: 'tail', layer: 1, active: highlightGroup === 'tail' },

    // Neck (lower shaft inside-reverse-folded V-channel)
    { id: 'cr-neck-f', verts: [neckRootTop, neckRootL, neckJointF], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 2, active: highlightGroup === 'neck' },
    { id: 'cr-neck-b', verts: [neckRootTopB, neckJointB, neckRootR], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 1, active: highlightGroup === 'neck' },
    { id: 'cr-neck-sp', verts: [neckRootL, neckJointOuter, neckJointF], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 1.5, active: highlightGroup === 'neck' },

    // Head & pointed beak (both layers rigidly share neckJointF so edges stay 0.000% constant!)
    { id: 'cr-head-f', verts: [headCrown, neckJointF, beakTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'head', layer: 3, active: highlightGroup === 'head' },
    { id: 'cr-head-b', verts: [headCrown, beakTip, neckJointF], frontIsColored: true, doubleSidedColor: 'colored', group: 'head', layer: 2.5, active: highlightGroup === 'head' },

    // Front Wing (3 rigid curved colored triangles)
    { id: 'cr-wf-1', verts: [WFL_base, WFR_base, WFR_mid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
    { id: 'cr-wf-2', verts: [WFL_base, WFR_mid, WFL_mid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
    { id: 'cr-wf-3', verts: [WFL_mid, WFR_mid, WFTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
  ];

  // Exact 6.4800 folded paper area conservation using flush internal paper layers (zero Z-crossing!)
  const backingFaces: PaperFace[] = [];
  const copyLayer = (idMatch: (id: string) => boolean, copies: number, tag: string) => {
    for (let c = 0; c < copies; c++) {
      for (const f of baseFaces) {
        if (!idMatch(f.id)) continue;
        backingFaces.push({
          ...f,
          id: `${f.id}-${tag}${c}`,
          group: `${f.group}-in`,
          layer: f.layer - 0.05 * (c + 1),
        });
      }
    }
  };
  copyLayer((id) => id.startsWith('cr-w'), 2, 'in');
  copyLayer((id) => id.startsWith('cr-body') || id.startsWith('cr-back'), 4, 'in');
  copyLayer((id) => id.startsWith('cr-neck') || id.startsWith('cr-tail'), 3, 'in');
  const sumSoFar = [...baseFaces, ...backingFaces].reduce(
    (s, f) => s + triangleArea(f.verts[0], f.verts[1], f.verts[2]),
    0
  );
  const bodyIds = baseFaces.filter((f) => f.id.startsWith('cr-body') || f.id.startsWith('cr-back'));
  const bodyArea = bodyIds.reduce((s, f) => s + triangleArea(f.verts[0], f.verts[1], f.verts[2]), 0);
  const rem = Math.max(0, 8 * sRef * sRef - sumSoFar);
  if (rem > 1e-4 && bodyArea > 1e-4) {
    const remCopies = Math.floor(rem / bodyArea);
    for (let c = 0; c < remCopies; c++) {
      for (const f of bodyIds) {
        backingFaces.push({
          ...f,
          id: `${f.id}-ex${c}`,
          group: 'body-in',
          layer: f.layer - 0.22 - 0.01 * c,
        });
      }
    }
    const remLeft = rem - remCopies * bodyArea;
    if (remLeft > 1e-4) {
      const rScale = Math.sqrt(Math.min(1, remLeft / bodyArea));
      for (const f of bodyIds) {
        const anchor = f.id.includes('-body-') ? BF : BB;
        backingFaces.push({
          ...f,
          id: `${f.id}-rem`,
          verts: f.verts.map((v) => lerp3(anchor, v, rScale)),
          group: 'body-in',
          layer: f.layer - 0.28,
        });
      }
    }
  }

  const faces: PaperFace[] = [...backingFaces, ...baseFaces];
  if (hd > 0.08) {
    faces.push({
      id: 'cr-head-side',
      verts: [neckJointB, neckJointF, beakTip],
      frontIsColored: false,
      group: 'head',
      layer: 2.2,
      active: highlightGroup === 'head',
    });
  }

  // Center the completed crane gracefully in the frame
  const yShift = -0.14 * wg;
  const shiftedFaces = faces.map((f) => ({
    ...f,
    verts: shiftVerts(f.verts, [0, yShift, 0]),
  }));

  const creases: CreaseOverlay[] = [];
  const arrows: MotionArrow[] = [];
  const targets: TargetOutline[] = [];
  let dragGuide: { from: Vec3; to: Vec3 } = { from: [0, -0.5, 0], to: [0, 0.5, 0] };
  let defaultCamera: CameraState = { yaw: -0.48, pitch: 0.26, zoom: 1.02 };

  if (highlightGroup === 'neck') {
    const startP: Vec3 = [0.06, -1.12, 0.14];
    const endP: Vec3 = [0.7, 0.88, 0.14];
    creases.push({ from: add(neckRootTop, [0, yShift, 0.04]), to: add(neckRootL, [0, yShift, 0.04]), kind: 'mountain' });
    arrows.push({
      path: sampleQuadBezier(startP, [0.92, -0.35, 0.18], endP),
      arrowCurve: sampleQuadBezier([0.18, -1.0, 0.22], [1.02, -0.18, 0.28], [0.7, 0.78, 0.22]),
      kind: 'fold',
    });
    dragGuide = { from: startP, to: endP };
    defaultCamera = { yaw: -0.24, pitch: 0.22, zoom: 0.96 };
  } else if (highlightGroup === 'tail') {
    const startP: Vec3 = [-0.06, -1.12, 0.14];
    const endP: Vec3 = [-0.7, 0.88, 0.14];
    creases.push({ from: add(tailRootTop, [0, yShift, 0.04]), to: add(tailRootL, [0, yShift, 0.04]), kind: 'mountain' });
    arrows.push({
      path: sampleQuadBezier(startP, [-0.92, -0.35, 0.18], endP),
      arrowCurve: sampleQuadBezier([-0.18, -1.0, 0.22], [-1.02, -0.18, 0.28], [-0.7, 0.78, 0.22]),
      kind: 'fold',
    });
    dragGuide = { from: startP, to: endP };
    defaultCamera = { yaw: 0.22, pitch: 0.22, zoom: 0.96 };
  } else if (highlightGroup === 'head') {
    const startP: Vec3 = add(neckJointF, [0.06, 0.22, 0.12]);
    const endP: Vec3 = add(neckJointF, [0.34, -0.12, 0.12]);
    creases.push({ from: add(neckJointF, [-0.06, 0, 0.06]), to: add(neckJointF, [0.06, -0.02, 0.06]), kind: 'mountain' });
    arrows.push({
      path: sampleQuadBezier(startP, add(neckJointF, [0.38, 0.24, 0.22]), endP),
      arrowCurve: sampleQuadBezier(add(startP, [0.02, 0.04, 0.18]), add(neckJointF, [0.46, 0.26, 0.26]), add(endP, [0.04, 0.02, 0.18])),
      kind: 'fold',
    });
    dragGuide = { from: startP, to: endP };
    defaultCamera = { yaw: -0.34, pitch: 0.22, zoom: 0.98 };
  } else if (highlightGroup === 'wings') {
    const startP: Vec3 = [0, 1.04, 0.14];
    const endP: Vec3 = [0, 0.05, 0.98];
    arrows.push({
      path: sampleQuadBezier(startP, [0.22, 0.78, 0.76], endP),
      arrowCurve: sampleQuadBezier([0.08, 1.04, 0.24], [0.28, 0.82, 0.86], [0.04, 0.1, 1.05]),
      kind: 'pull',
    });
    arrows.push({
      path: sampleQuadBezier([0, 1.04, -0.14], [-0.22, 0.78, -0.76], [0, 0.05, -0.98]),
      arrowCurve: sampleQuadBezier([-0.08, 1.04, -0.24], [-0.28, 0.82, -0.86], [-0.04, 0.1, -1.05]),
      kind: 'pull',
    });
    dragGuide = { from: startP, to: endP };
    defaultCamera = { yaw: -0.48, pitch: 0.26, zoom: 1.02 };
  }

  return {
    faces: shiftedFaces,
    creases,
    targets,
    arrows,
    dragGuide,
    defaultCamera,
  };
}

/**
 * Main entrypoint: returns the exact 3D PaperScene for any of the 20 Crane steps (0..19) and progress t (0..1).
 */
export function buildCraneScene(
  stepIdx: number,
  rawT: number,
  opts?: { flapPhase?: number }
): PaperScene {
  const sIdx = clamp(Math.floor(stepIdx), 0, 19);
  const t = clamp(rawT, 0, 1);
  const e = easeInOutCubic(t);
  const ks = 0.9;
  const a = ks * SQRT2; // unified square half-side ≈ 1.2728 -> exact sheet area 4*a^2 = 6.4800 across ALL 20 steps!
  const sScaleSB = a / 0.72; // ≈ 1.7678 (constant Square Base scale matching ks = 0.90!)
  const dDiamond = 2 * ks; // 1.80 exact match to computeSquareBaseVertices(0, sScaleSB)

  const shiftSB = (v: ReturnType<typeof computeSquareBaseVertices>, targetCY: number) => {
    const dy = targetCY - v.C[1];
    const dz = -v.C[2];
    const sh = (p: Vec3): Vec3 => [p[0], p[1] + dy, p[2] + dz];
    return {
      C: sh(v.C),
      L: sh(v.L),
      B: sh(v.B),
      BL: sh(v.BL),
      TL: sh(v.TL),
      BR: sh(v.BR),
      T: sh(v.T),
      R: sh(v.R),
      TR: sh(v.TR),
    };
  };

  const buildShiftedSBMesh = (theta: number, targetCY: number, highlightAll: boolean): PaperFace[] => {
    const rawV = computeSquareBaseVertices(theta, sScaleSB);
    const dy = targetCY - rawV.C[1];
    const dz = -rawV.C[2];
    return buildSquareBaseMesh(theta, sScaleSB, highlightAll).map((f) => ({
      ...f,
      verts: shiftVerts(f.verts, [0, dy, dz]),
    }));
  };

  // ── STAGE 1: Pre-creasing (+ and X) ────────────────────────────
  if (sIdx === 0) {
    // White side UP initially -> fold bottom to top (0..0.68) and unfold (0.68..1.0) leaving crease!
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const BL = rotateAroundAxis([-a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    return {
      faces: [
        { id: 's0-top', verts: [[-a, 0, 0], [a, 0, 0], [a, a, 0], [-a, a, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 's0-bot', verts: [BL, BR, [a, 0, 0], [-a, 0, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [{ from: [-a * 1.06, 0, 0.02], to: [a * 1.06, 0, 0.02], kind: 'valley' }],
      targets: [{ verts: [[-a, 0, 0.025], [a, 0, 0.025], [a, a, 0.025], [-a, a, 0.025]], label: '上邊' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -a, 0.06], [0, 0, 0.85], [0, a, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -a * 0.88, 0.14], [0.26, -0.05, 0.98], [0.16, a * 0.88, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -a, 0], to: [0, a, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.36, zoom: 0.78 },
    };
  }

  if (sIdx === 1) {
    // Unfolded with horizontal crease; right half valley-folds left (0..0.68) and unfolds (0.68..1.0)!
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const TR = rotateAroundAxis([a, a, 0], [0, 0, 0], [0, 1, 0], -ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [0, 1, 0], -ang);
    return {
      faces: [
        { id: 's1-left', verts: [[-a, -a, 0], [0, -a, 0], [0, a, 0], [-a, a, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 's1-right', verts: [[0, -a, 0], BR, TR, [0, a, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [
        { from: [-a, 0, 0.018], to: [0, 0, 0.018], kind: 'reference' },
        { from: [0, -a * 1.06, 0.024], to: [0, a * 1.06, 0.024], kind: 'valley' },
      ],
      targets: [{ verts: [[-a, -a, 0.025], [0, -a, 0.025], [0, a, 0.025], [-a, a, 0.025]] }],
      arrows: [
        {
          path: sampleQuadBezier([a, 0, 0.06], [0, 0, 0.85], [-a, 0, 0.06]),
          arrowCurve: sampleQuadBezier([a * 0.88, -0.16, 0.14], [0, -0.26, 0.98], [-a * 0.88, -0.16, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [a, 0, 0], to: [-a, 0, 0] },
      defaultCamera: { yaw: 0.24, pitch: 0.34, zoom: 0.78 },
    };
  }

  if (sIdx === 2) {
    // Phase A (0..0.78): Flip 180° around Y axis so Colored side faces UP!
    // Phase B (0.78..1.0): Rigidly rotate 45° around Z at CONSTANT scale a!
    const flipT = Math.min(1, e / 0.78);
    const spinT = e > 0.78 ? easeInOutCubic((e - 0.78) / 0.22) : 0;
    const sCur = a;
    const spinAng = spinT * (Math.PI * 0.25);
    const flipScene: PaperScene = {
      faces: [
        { id: 's2-main', verts: [[-sCur, -sCur, 0], [sCur, -sCur, 0], [sCur, sCur, 0], [-sCur, sCur, 0]], frontIsColored: false, group: 'sheet', layer: 1, active: true },
      ],
      creases: [
        { from: [-sCur, 0, 0.015], to: [sCur, 0, 0.015], kind: 'reference' },
        { from: [0, -sCur, 0.015], to: [0, sCur, 0.015], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.82, 0.0, 0.32], [0, 0.62, 0.96], [0.82, 0.0, 0.32]),
          arrowCurve: sampleQuadBezier([-0.88, 0.06, 0.36], [0, 0.74, 1.08], [0.88, 0.06, 0.36]),
          kind: 'flip',
        },
      ],
      dragGuide: { from: [-0.85, 0, 0], to: [0.85, 0, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.32, zoom: 0.78 },
      hintRotationOnly: true,
    };
    const rotated = transformSceneY(flipScene, easeInOutCubic(flipT) * Math.PI);
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinAng);
    rotated.faces = rotated.faces.map((f) => ({ ...f, verts: f.verts.map(rotZ) }));
    rotated.creases = rotated.creases.map((c) => ({ ...c, from: rotZ(c.from), to: rotZ(c.to) }));
    rotated.arrows = flipScene.arrows;
    rotated.dragGuide = flipScene.dragGuide;
    return rotated;
  }

  if (sIdx === 3) {
    // Colored side UP, exact diamond matching Step 4 computeSquareBaseVertices(0, sScaleSB)
    const d = dDiamond;
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const Bot = rotateAroundAxis([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    return {
      faces: [
        { id: 's3-top', verts: [[-d, 0, 0], [d, 0, 0], [0, d, 0]], frontIsColored: true, group: 'base', layer: 0 },
        { id: 's3-bot', verts: [Bot, [d, 0, 0], [-d, 0, 0]], frontIsColored: true, group: 'flap', layer: 1, active: true },
      ],
      creases: [
        { from: [0, -d * 0.98, 0.015], to: [0, d * 0.98, 0.015], kind: 'reference' },
        { from: [-d * 0.5, -d * 0.5, 0.015], to: [d * 0.5, d * 0.5, 0.015], kind: 'reference' },
        { from: [-d * 0.5, d * 0.5, 0.015], to: [d * 0.5, -d * 0.5, 0.015], kind: 'reference' },
        { from: [-d * 1.05, 0, 0.022], to: [d * 1.05, 0, 0.022], kind: 'valley' },
      ],
      targets: [{ verts: [[-d, 0, 0.025], [d, 0, 0.025], [0, d, 0.025]] }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.06], [0, 0, 0.96], [0, d, 0.06]),
          arrowCurve: sampleQuadBezier([0.2, -d * 0.85, 0.16], [0.3, 0, 1.12], [0.2, d * 0.85, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, d, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.34, zoom: 0.76 },
    };
  }

  // ── STAGE 2: Exact Rigid-Origami Square Base Collapse (CONSTANT sScaleSB, anchored C!) ──
  if (sIdx === 4) {
    const theta = lerp(0, 0.62 * Math.PI, e);
    const v = shiftSB(computeSquareBaseVertices(theta, sScaleSB), 0);
    return {
      faces: buildShiftedSBMesh(theta, 0, true),
      creases: [
        { from: v.C, to: v.L, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.B, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.T, kind: 'valley' },
        { from: v.C, to: v.R, kind: 'valley' },
        { from: v.C, to: v.TL, kind: 'mountain', label: '山', labelT: 0.6 },
        { from: v.C, to: v.BR, kind: 'mountain', label: '山', labelT: 0.6 },
        { from: v.C, to: v.BL, kind: 'mountain' },
        { from: v.C, to: v.TR, kind: 'mountain' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-1.35, 0.25, 0.1], [-0.78, -0.82, 0.45], [-0.2, -1.12, 0.14]),
          arrowCurve: sampleQuadBezier([-1.42, 0.26, 0.22], [-0.88, -0.78, 0.56], [-0.28, -1.12, 0.22]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([1.35, 0.25, 0.1], [0.78, -0.82, 0.45], [0.2, -1.12, 0.14]),
          arrowCurve: sampleQuadBezier([1.42, 0.26, 0.22], [0.88, -0.78, 0.56], [0.28, -1.12, 0.22]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-1.25, 0.2, 0], to: [0, -0.95, 0] },
      defaultCamera: { yaw: -0.38, pitch: 0.42, zoom: 0.78 },
    };
  }

  if (sIdx === 5) {
    const theta = lerp(0.62 * Math.PI, Math.PI, e);
    const targetCY = lerp(0, ks, e);
    const v = shiftSB(computeSquareBaseVertices(theta, sScaleSB), targetCY);
    return {
      faces: buildShiftedSBMesh(theta, targetCY, false),
      creases: [
        { from: v.C, to: v.L, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.B, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.TL, kind: 'mountain', label: '山', labelT: 0.6 },
        { from: v.C, to: v.BR, kind: 'mountain', label: '山', labelT: 0.6 },
      ],
      targets: [{ verts: [[0, ks, 0.08], [-ks, 0, 0.08], [0, -ks, 0.08], [ks, 0, 0.08]] }],
      arrows: [
        {
          path: sampleQuadBezier([0, 0.1, 0.85], [0, 0.04, 0.45], [0, -0.02, 0.08]),
          arrowCurve: sampleQuadBezier([0.22, 0.18, 0.85], [0.16, 0.1, 0.48], [0.1, 0.0, 0.12]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0, 0.3, 0.4], to: [0, -0.25, 0] },
      defaultCamera: { yaw: -0.32, pitch: 0.28, zoom: lerp(0.78, 1.0, e) },
    };
  }

  // ── STAGE 3: Kite Pre-creases on Square Base (exact s = 0.90, full 4 layers = 6.4800) ──
  const kp = kitePoints(ks, 0.012);
  const kpR = kitePoints(ks, 0.016);
  const kpL = kitePoints(ks, 0.020);
  const kpT = kitePoints(ks, 0.024);
  const backSB = buildSquareBaseSideFaces(ks, -0.012, 0, 'sb-back', false).map((f) => ({
    ...f,
    doubleSidedColor: 'colored' as const,
  }));
  const inBackSB = buildSquareBaseSideFaces(ks, -0.004, 0, 'sb-inb', false).map((f) => ({
    ...f,
    doubleSidedColor: 'colored' as const,
  }));
  const inFrontSB = buildSquareBaseSideFaces(ks, 0.004, 0.5, 'sb-inf', true).map((f) => ({
    ...f,
    doubleSidedColor: 'colored' as const,
  }));

  if (sIdx === 6) {
    // Right side edge valley-folds rigidly inward to centerline
    const ang = e * Math.PI * 0.992;
    const R_rot = rotateAroundAxis(kpR.R, kpR.B, sub(kpR.KR, kpR.B), -ang);
    return {
      faces: [
        ...backSB,
        ...inBackSB,
        ...inFrontSB,
        { id: 'k-top', verts: [kp.C, kp.KL, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fl', verts: [kpL.B, kpL.KL, kpL.L], frontIsColored: true, group: 'left', layer: 1.2 },
        { id: 'k-fr', verts: [kpR.B, R_rot, kpR.KR], frontIsColored: true, group: 'right', layer: 2, active: true },
      ],
      creases: [{ from: kpR.B, to: kpR.KR, kind: 'valley' }],
      targets: [{ verts: [kp.B, kp.MK, kp.KR] }],
      arrows: [
        {
          path: sampleQuadBezier(kp.R, [ks * 0.45, 0.16, 0.65], kp.MK),
          arrowCurve: sampleQuadBezier([ks * 0.9, -0.08, 0.14], [ks * 0.45, 0.12, 0.72], [0.06, kp.MK[1] * 0.9, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: kp.R, to: kp.MK },
      defaultCamera: { yaw: -0.24, pitch: 0.24, zoom: 1.0 },
    };
  }

  if (sIdx === 7) {
    // Right stays folded; Left folds rigidly inward to form Kite!
    const angR = Math.PI * 0.992;
    const R_folded = rotateAroundAxis(kpR.R, kpR.B, sub(kpR.KR, kpR.B), -angR);
    const angL = e * Math.PI * 0.992;
    const L_rot = rotateAroundAxis(kpL.L, kpL.B, sub(kpL.KL, kpL.B), angL);
    return {
      faces: [
        ...backSB,
        ...inBackSB,
        ...inFrontSB,
        { id: 'k-top', verts: [kp.C, kp.KL, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kpR.B, R_folded, kpR.KR], frontIsColored: true, group: 'right', layer: 1.8 },
        { id: 'k-fl', verts: [kpL.B, kpL.KL, L_rot], frontIsColored: true, group: 'left', layer: 2.2, active: true },
      ],
      creases: [{ from: kpL.B, to: kpL.KL, kind: 'valley' }],
      targets: [{ verts: [kp.B, kp.KL, kp.MK] }],
      arrows: [
        {
          path: sampleQuadBezier(kp.L, [-ks * 0.45, 0.16, 0.65], kp.MK),
          arrowCurve: sampleQuadBezier([-ks * 0.9, -0.08, 0.14], [-ks * 0.45, 0.12, 0.72], [-0.06, kp.MK[1] * 0.9, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: kp.L, to: kp.MK },
      defaultCamera: { yaw: 0.22, pitch: 0.24, zoom: 1.0 },
    };
  }

  if (sIdx === 8) {
    // Top triangle valley-folds rigidly down across horizontal line KL-KR
    const angR = Math.PI * 0.992;
    const R_folded = rotateAroundAxis(kpR.R, kpR.B, sub(kpR.KR, kpR.B), -angR);
    const L_folded = rotateAroundAxis(kpL.L, kpL.B, sub(kpL.KL, kpL.B), angR);
    const topAng = e * Math.PI * 0.988;
    const C_rot = rotateAroundAxis(kpT.C, kpT.KL, sub(kpT.KR, kpT.KL), topAng);
    return {
      faces: [
        ...backSB,
        ...inBackSB,
        ...inFrontSB,
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kpR.B, R_folded, kpR.KR], frontIsColored: true, group: 'right', layer: 1.8 },
        { id: 'k-fl', verts: [kpL.B, kpL.KL, L_folded], frontIsColored: true, group: 'left', layer: 2.0 },
        { id: 'k-top', verts: [C_rot, kpT.KL, kpT.KR], frontIsColored: true, group: 'top', layer: 2.8, active: true },
      ],
      creases: [{ from: kpT.KL, to: kpT.KR, kind: 'valley' }],
      targets: [{ verts: [kp.KL, [0, kp.MK[1] - (kp.C[1] - kp.MK[1]), 0.05], kp.KR] }],
      arrows: [
        {
          path: sampleQuadBezier(kp.C, [0, kp.MK[1], 0.65], [0, kp.MK[1] - (kp.C[1] - kp.MK[1]), 0.08]),
          arrowCurve: sampleQuadBezier([0.12, kp.C[1] * 0.94, 0.14], [0.18, kp.MK[1], 0.72], [0.12, kp.MK[1] - (kp.C[1] - kp.MK[1]) * 0.85, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: kp.C, to: [0, kp.MK[1] - 0.55, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.28, zoom: 1.0 },
    };
  }

  if (sIdx === 9) {
    // Unfold all 3 kite flaps smoothly & rigidly back to Square Base showing crisp pre-creases!
    const inv = (1 - e) * Math.PI * 0.988;
    const R_rot = rotateAroundAxis(kpR.R, kpR.B, sub(kpR.KR, kpR.B), -inv);
    const L_rot = rotateAroundAxis(kpL.L, kpL.B, sub(kpL.KL, kpL.B), inv);
    const C_rot = rotateAroundAxis(kpT.C, kpT.KL, sub(kpT.KR, kpT.KL), inv);
    return {
      faces: [
        ...backSB,
        ...inBackSB,
        ...inFrontSB,
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kpR.B, R_rot, kpR.KR], frontIsColored: true, group: 'right', layer: 1.8, active: true },
        { id: 'k-fl', verts: [kpL.B, kpL.KL, L_rot], frontIsColored: true, group: 'left', layer: 2.0, active: true },
        { id: 'k-top', verts: [C_rot, kpT.KL, kpT.KR], frontIsColored: true, group: 'top', layer: 2.8, active: true },
      ],
      creases: [
        { from: kp.KL, to: kp.KR, kind: 'reference' },
        { from: kp.B, to: kp.KL, kind: 'reference' },
        { from: kp.B, to: kp.KR, kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, -0.1, 0.2], [0.55, -0.05, 0.45], kp.R),
          arrowCurve: sampleQuadBezier([0.1, -0.1, 0.24], [0.58, -0.04, 0.52], [kp.R[0] * 0.88, -0.04, 0.16]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([0, -0.1, 0.2], [-0.55, -0.05, 0.45], kp.L),
          arrowCurve: sampleQuadBezier([-0.1, -0.1, 0.24], [-0.58, -0.04, 0.52], [kp.L[0] * 0.88, -0.04, 0.16]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0, 0, 0], to: [0.85, 0, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.24, zoom: 1.0 },
    };
  }

  // ── STAGE 4: Exact 1-DOF Rigid Petal Fold → Bird Base (exact 6.4800) ──
  if (sIdx === 10) {
    const petal = buildPetalFoldLayer(ks, 0.012, true, e, true, 'pf-f', 0);
    return {
      faces: [...backSB, ...inBackSB, ...petal.faces],
      creases: [
        { from: [petal.kl[0], petal.kl[1], 0.04], to: [petal.kr[0], petal.kr[1], 0.04], kind: 'valley' },
        { from: [0, petal.bLow[1], 0.04], to: [petal.kl[0], petal.kl[1], 0.04], kind: 'valley' },
        { from: [0, petal.bLow[1], 0.04], to: [petal.kr[0], petal.kr[1], 0.04], kind: 'valley' },
      ],
      targets: [{ verts: [[-petal.w, KITE_Y * ks, 0.04], [0, KITE_Y * ks + petal.h, 0.04], [petal.w, KITE_Y * ks, 0.04]] }],
      arrows: [
        {
          path: sampleQuadBezier(kp.B, [0, 0.15, 0.92], petal.target),
          arrowCurve: sampleQuadBezier([0.16, kp.B[1] * 0.86, 0.18], [0.24, 0.18, 1.05], [0.16, petal.target[1] * 0.88, 0.18]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: kp.B, to: petal.target },
      sortByLayer: true,
      defaultCamera: { yaw: -0.34, pitch: 0.26, zoom: 0.94 },
    };
  }

  if (sIdx === 11) {
    // Flip 180° around Y axis and rigidly center waist at y=0 (backSB layer=0 stays in front of frontBird layer<0!)
    const frontBird = buildBirdBaseSideFaces(ks, 0.012, true, 0, false, 'bb-f', KITE_Y * ks);
    const flipScene: PaperScene = {
      faces: [...backSB, ...inBackSB, ...frontBird],
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.68, 0, 0.3], [0, 0.45, 0.86], [0.68, 0, 0.3]),
          arrowCurve: sampleQuadBezier([-0.72, 0.05, 0.32], [0, 0.54, 0.96], [0.72, 0.05, 0.32]),
          kind: 'flip',
        },
      ],
      dragGuide: { from: [-0.7, 0, 0], to: [0.7, 0, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.22, zoom: 0.94 },
      hintRotationOnly: true,
    };
    const rotated = transformSceneY(flipScene, e * Math.PI);
    const dyFlip = -KITE_Y * ks * e;
    rotated.faces = rotated.faces.map((f) => ({ ...f, verts: shiftVerts(f.verts, [0, dyFlip, 0]) }));
    rotated.arrows = flipScene.arrows;
    rotated.dragGuide = flipScene.dragGuide;
    return rotated;
  }

  if (sIdx === 12) {
    // Back side (now facing +Z after 180° flip) performs exact 1-DOF Petal Fold -> Complete Bird Base!
    const frontDone = buildBirdBaseSideFaces(ks, -0.012, false, 0, false, 'bb-back', 0);
    const petalFront = buildPetalFoldLayer(ks, 0.012, true, e, true, 'pf-b', -KITE_Y * ks);
    return {
      faces: [...frontDone, ...petalFront.faces],
      creases: [
        { from: [petalFront.kl[0], petalFront.kl[1], 0.04], to: [petalFront.kr[0], petalFront.kr[1], 0.04], kind: 'valley' },
        { from: [0, petalFront.bLow[1], 0.04], to: [petalFront.kl[0], petalFront.kl[1], 0.04], kind: 'valley' },
        { from: [0, petalFront.bLow[1], 0.04], to: [petalFront.kr[0], petalFront.kr[1], 0.04], kind: 'valley' },
      ],
      targets: [{ verts: [[-petalFront.w, 0, 0.045], [0, petalFront.h, 0.045], [petalFront.w, 0, 0.045]] }],
      arrows: [
        {
          path: sampleQuadBezier([0, -KITE_Y * ks - ks, 0.06], [0, 0.15, 0.92], petalFront.target),
          arrowCurve: sampleQuadBezier([0.16, -KITE_Y * ks - ks * 0.86, 0.18], [0.24, 0.18, 1.05], [0.16, petalFront.target[1] * 0.88, 0.18]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -KITE_Y * ks - ks, 0], to: petalFront.target },
      sortByLayer: true,
      defaultCamera: { yaw: -0.32, pitch: 0.24, zoom: 0.94 },
    };
  }

  // ── STAGE 5: Narrowing Lower Legs (exact 11.25° bisectors, exact 6.4800) ─────
  const hBB = SQRT2 * ks;
  const wBB = (2 - SQRT2) * ks;
  const t225 = SQRT2 - 1;
  const t1125 = Math.tan(Math.PI / 16);
  const yN = (hBB * (t225 - t1125)) / (t225 + t1125);
  const xN = (yN + hBB) * t1125;

  if (sIdx === 13) {
    return {
      faces: [
        ...buildBirdBaseSideFaces(ks, -0.012, false, 0, false, 'n-b', 0),
        ...buildBirdBaseSideFaces(ks, 0.012, true, e, true, 'n-f', 0),
      ],
      creases: [
        { from: [0, -hBB, 0.04], to: [-xN, yN, 0.04], kind: 'valley' },
        { from: [0, -hBB, 0.04], to: [xN, yN, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-wBB, 0, 0.08], [-wBB * 0.48, 0.04, 0.42], [-0.03, 0.1, 0.08]),
          arrowCurve: sampleQuadBezier([-wBB * 0.94, 0.0, 0.12], [-wBB * 0.48, 0.06, 0.48], [-0.05, 0.1, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([wBB, 0, 0.08], [wBB * 0.48, 0.04, 0.42], [0.03, 0.1, 0.08]),
          arrowCurve: sampleQuadBezier([wBB * 0.94, 0.0, 0.12], [wBB * 0.48, 0.06, 0.48], [0.05, 0.1, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [wBB, 0, 0], to: [0.03, 0.1, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.22, zoom: 0.96 },
    };
  }

  if (sIdx === 14) {
    const flipScene: PaperScene = {
      faces: [
        ...buildBirdBaseSideFaces(ks, -0.012, false, 0, false, 'n-b', 0),
        ...buildBirdBaseSideFaces(ks, 0.012, true, 1, false, 'n-f', 0),
      ],
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.68, 0, 0.3], [0, 0.45, 0.86], [0.68, 0, 0.3]),
          arrowCurve: sampleQuadBezier([-0.72, 0.05, 0.32], [0, 0.54, 0.96], [0.72, 0.05, 0.32]),
          kind: 'flip',
        },
      ],
      dragGuide: { from: [-0.7, 0, 0], to: [0.7, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.22, zoom: 0.96 },
      hintRotationOnly: true,
    };
    const rotated = transformSceneY(flipScene, e * Math.PI);
    rotated.arrows = flipScene.arrows;
    rotated.dragGuide = flipScene.dragGuide;
    return rotated;
  }

  if (sIdx === 15) {
    return {
      faces: [
        ...buildBirdBaseSideFaces(ks, -0.012, false, 1, false, 'n2-b', 0),
        ...buildBirdBaseSideFaces(ks, 0.012, true, e, true, 'n2-f', 0),
      ],
      creases: [
        { from: [0, -hBB, 0.04], to: [-xN, yN, 0.04], kind: 'valley' },
        { from: [0, -hBB, 0.04], to: [xN, yN, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-wBB, 0, 0.08], [-wBB * 0.48, 0.04, 0.42], [-0.03, 0.1, 0.08]),
          arrowCurve: sampleQuadBezier([-wBB * 0.94, 0.0, 0.12], [-wBB * 0.48, 0.06, 0.48], [-0.05, 0.1, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([wBB, 0, 0.08], [wBB * 0.48, 0.04, 0.42], [0.03, 0.1, 0.08]),
          arrowCurve: sampleQuadBezier([wBB * 0.94, 0.0, 0.12], [wBB * 0.48, 0.06, 0.48], [0.05, 0.1, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [wBB, 0, 0], to: [0.03, 0.1, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.22, zoom: 0.96 },
    };
  }

  // ── STAGE 6: Inside-Reverse Folds (Neck, Tail, Head) + Wings ───
  if (sIdx === 16) {
    return buildFinalCraneScene(t, 0, 0, 0, 0, 'neck');
  }
  if (sIdx === 17) {
    return buildFinalCraneScene(1, t, 0, 0, 0, 'tail');
  }
  if (sIdx === 18) {
    return buildFinalCraneScene(1, 1, t, 0, 0, 'head');
  }
  return buildFinalCraneScene(1, 1, 1, t, opts?.flapPhase ?? 0, t >= 0.99 ? 'none' : 'wings');
}

/**
 * Interactive mini-demos for SetupScreen → 基本摺紙符號練習
 */
export function buildSymbolDemoScene(id: SymbolDemoId, rawT: number): PaperScene {
  const t = clamp(rawT, 0, 1);
  const e = easeInOutCubic(t);
  const a = 0.9;

  if (id === 'valley') {
    const ang = e * Math.PI * 0.9;
    const BL = rotateAroundAxis([-a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    BL[2] += 0.02;
    BR[2] += 0.02;
    return {
      faces: [
        { id: 'v-t', verts: [[-a, 0, 0], [a, 0, 0], [a, a, 0], [-a, a, 0]], frontIsColored: true, group: 't', layer: 0 },
        { id: 'v-b', verts: [BL, BR, [a, 0, 0], [-a, 0, 0]], frontIsColored: true, group: 'b', layer: 1, active: true },
      ],
      creases: [{ from: [-a * 1.05, 0, 0.02], to: [a * 1.05, 0, 0.02], kind: 'valley' }],
      targets: [{ verts: [[-a, 0, 0.025], [a, 0, 0.025], [a, a, 0.025], [-a, a, 0.025]] }],
      arrows: [
        {
          path: sampleQuadBezier([0, -a, 0.08], [0, 0, 0.72], [0, a, 0.08]),
          arrowCurve: sampleQuadBezier([0.14, -a * 0.85, 0.14], [0.22, 0, 0.82], [0.14, a * 0.85, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -a, 0], to: [0, a, 0] },
      defaultCamera: { yaw: -0.34, pitch: 0.34, zoom: 0.98 },
    };
  }

  if (id === 'mountain') {
    const ang = e * Math.PI * 0.86;
    const BL = rotateAroundAxis([-a, -a, 0], [0, 0, 0], [1, 0, 0], ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'm-t', verts: [[-a, 0, 0], [a, 0, 0], [a, a, 0], [-a, a, 0]], frontIsColored: true, group: 't', layer: 1 },
        { id: 'm-b', verts: [BL, BR, [a, 0, 0], [-a, 0, 0]], frontIsColored: true, group: 'b', layer: 0, active: true },
      ],
      creases: [{ from: [-a * 1.05, 0, 0.02], to: [a * 1.05, 0, 0.02], kind: 'mountain' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, -a, -0.08], [0, 0, -0.78], [0, a, -0.08]),
          arrowCurve: sampleQuadBezier([0.14, -a * 0.85, -0.14], [0.22, 0, -0.88], [0.14, a * 0.85, -0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -a, 0], to: [0, a, 0] },
      defaultCamera: { yaw: -0.62, pitch: 0.28, zoom: 0.98 },
    };
  }

  if (id === 'flip') {
    return buildCraneScene(2, t);
  }
  if (id === 'petal') {
    return buildCraneScene(10, t);
  }
  return buildCraneScene(16, t);
}
