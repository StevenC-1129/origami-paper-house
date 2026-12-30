import {
  Vec3,
  CameraState,
  add,
  sub,
  scale,
  lerp,
  lerp3,
  clamp,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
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

/**
 * Exact Bird Base face builder (single side: either front z>0 or back z<0).
 * Centered at waist y = 0:
 *   Top wing apex = (0, +h) where h = √2 * s
 *   Bottom leg tip = (0, -h)
 *   Waist corners  = (±w, 0) where w = (2 - √2) * s
 */
function buildBirdBaseSideFaces(
  s: number,
  zOffset: number,
  isFront: boolean,
  narrowProgress: number, // 0 = wide Bird Base, 1 = slender narrowed legs
  activeNarrow: boolean,
  prefix: string
): PaperFace[] {
  const h = SQRT2 * s;
  const w = (2 - SQRT2) * s;
  const t225 = SQRT2 - 1;
  const t1125 = Math.tan(Math.PI / 16);
  const yN = (h * (t225 - t1125)) / (t225 + t1125);
  const xN = (yN + h) * t1125;
  const signZ = isFront ? 1 : -1;
  const z = zOffset;
  const layerBase = isFront ? 3 : 0;

  const Top: Vec3 = [0, h, z];
  const Bot: Vec3 = [0, -h, z];
  const WL: Vec3 = [-w, 0, z];
  const WR: Vec3 = [w, 0, z];
  const NL: Vec3 = [-xN, yN, z];
  const NR: Vec3 = [xN, yN, z];
  const Mid: Vec3 = [0, yN, z];

  const ang = easeInOutCubic(narrowProgress) * Math.PI * 0.99;
  const leftFlapAxis: Vec3 = sub(NL, Bot);
  const rightFlapAxis: Vec3 = sub(NR, Bot);

  // Rotate left & right lower flaps toward center line (+signZ direction = valley toward viewer on that side)
  const WL_rot = rotateAroundAxis(WL, Bot, leftFlapAxis, -signZ * ang);
  const WR_rot = rotateAroundAxis(WR, Bot, rightFlapAxis, signZ * ang);
  const flapZBump = signZ * Math.sin(ang * 0.5) * 0.014;
  WL_rot[2] += flapZBump;
  WR_rot[2] += flapZBump;

  const mkVerts = (a: Vec3, b: Vec3, c: Vec3): Vec3[] =>
    isFront ? [a, b, c] : [a, c, b];

  return [
    // Exact area-conserving upper wing triangle
    { id: `${prefix}-ut`, verts: mkVerts(Top, NL, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-wing`, layer: layerBase },
    // Lower fixed center narrow kite body
    { id: `${prefix}-cl`, verts: mkVerts(Mid, NL, Bot), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-body`, layer: layerBase },
    { id: `${prefix}-cr`, verts: mkVerts(Mid, Bot, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-body`, layer: layerBase },
    // Lower side triangles that narrow inward along exact 11.25° bisectors
    { id: `${prefix}-fl`, verts: mkVerts(Bot, NL, WL_rot), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-narrow-l`, layer: layerBase + signZ * 1, active: activeNarrow },
    { id: `${prefix}-fr`, verts: mkVerts(Bot, WR_rot, NR), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-narrow-r`, layer: layerBase + signZ * 1, active: activeNarrow },
  ];
}

/**
 * Stage 4 Petal Fold: front layer transitions continuously from exact Square Base diamond
 * onto exact Bird Base vertices (0, ±h), (±w, 0) where h = √2*s, w = (2-√2)*s.
 */
function buildPetalFoldLayer(
  s: number,
  zOffset: number,
  isFront: boolean,
  pRaw: number,
  active: boolean,
  prefix: string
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
  const w = (2 - SQRT2) * s;
  const kp = kitePoints(s, zOffset);

  const KL_cur: Vec3 = [lerp(kp.KL[0], -w, p), lerp(kp.KL[1], 0, p), zOffset];
  const KR_cur: Vec3 = [lerp(kp.KR[0], w, p), lerp(kp.KR[1], 0, p), zOffset];
  const MK_cur: Vec3 = [0, lerp(kp.MK[1], 0, p), zOffset];
  const C_cur: Vec3 = [0, lerp(kp.C[1], h, p), zOffset - signZ * 0.002];
  const B_low: Vec3 = [0, lerp(kp.B[1], -h, p), zOffset];

  // Rising petal tip rotating 0° -> 180° up through +signZ
  const ang = p * Math.PI;
  const rad = lerp(kp.MK[1] - kp.B[1], h, p);
  const B_pos: Vec3 = [
    0,
    MK_cur[1] - rad * Math.cos(ang),
    zOffset + signZ * (rad * Math.sin(ang) + 0.008 * p),
  ];

  // Side wings sweep cleanly in a 3D +signZ arch from (±s, 0) to (0, 0)
  const arch = Math.sin(p * Math.PI) * 0.34 * signZ;
  const L_pos: Vec3 = [
    lerp(kp.L[0], 0, p),
    lerp(kp.L[1], 0, p),
    zOffset + arch + signZ * 0.006 * p,
  ];
  const R_pos: Vec3 = [
    lerp(kp.R[0], 0, p),
    lerp(kp.R[1], 0, p),
    zOffset + arch + signZ * 0.006 * p,
  ];

  const mkVerts = (a: Vec3, b: Vec3, c: Vec3): Vec3[] =>
    isFront ? [a, b, c] : [a, c, b];

  const faces: PaperFace[] = [
    { id: `${prefix}-top`, verts: mkVerts(C_cur, KL_cur, KR_cur), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-top`, layer: layerBase - signZ * 0.6 },
    { id: `${prefix}-pocket`, verts: mkVerts(KL_cur, B_low, KR_cur), frontIsColored: false, doubleSidedColor: 'white', group: `${prefix}-pocket`, layer: layerBase - signZ * 0.4 },
    { id: `${prefix}-sl`, verts: mkVerts(KL_cur, L_pos, B_low), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-side-l`, layer: layerBase + signZ * 0.6, active },
    { id: `${prefix}-sr`, verts: mkVerts(KR_cur, B_low, R_pos), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-side-r`, layer: layerBase + signZ * 0.6, active },
    { id: `${prefix}-pet-l`, verts: mkVerts(KL_cur, B_pos, MK_cur), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-petal`, layer: layerBase + signZ * 1.2, active },
    { id: `${prefix}-pet-r`, verts: mkVerts(MK_cur, B_pos, KR_cur), frontIsColored: true, doubleSidedColor: 'colored', group: `${prefix}-petal`, layer: layerBase + signZ * 1.2, active },
  ];

  const target: Vec3 = [0, h, zOffset + signZ * 0.02];

  return { faces, tip: kp.B, target, kl: KL_cur, kr: KR_cur, bLow: B_low, w, h };
}

/**
 * Stage 6: Full 3D Paper Crane starting VERTEX-FOR-VERTEX from Stage 5 (sIdx=15, t=1)
 * exact narrowed Bird Base (sRef = 0.90, hBB = √2*0.90, wBB = (2-√2)*0.90, yN = 0.4469, xN = 0.3421).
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

  // Core puffed 3D diamond body (flush inside narrowed Bird Base at wg=0, puffs along ±Z at wg=1)
  const bodyZ = lerp(0.024, 0.24, wg);
  const bodyXL = -lerp(xN, 0.44, wg);
  const bodyXR = lerp(xN, 0.44, wg);
  const bodyYMid = lerp(yN, -0.06, wg);

  const BF: Vec3 = [0, lerp(yN * 0.3, -0.02, wg), bodyZ];
  const BB: Vec3 = [0, lerp(yN * 0.3, -0.02, wg), -bodyZ];
  const BL: Vec3 = [bodyXL, bodyYMid, 0];
  const BR: Vec3 = [bodyXR, bodyYMid, 0];
  const BTop: Vec3 = [0, lerp(yN + 0.14, 0.14, wg), 0];
  const BBot: Vec3 = [0, -0.34, 0];
  const bodyBoundary = (side: 1 | -1, sParam: number, z = 0): Vec3 => {
    if (sParam <= 1) {
      return [side * sParam * bodyXR, lerp(BBot[1], bodyYMid, sParam), z];
    }
    const u = sParam - 1;
    return [side * lerp(bodyXR, 0, u), lerp(bodyYMid, BTop[1], u), z];
  };

  // Symmetric 3-triangle front & back wings matching [Top(0, hBB), NL(-xN, yN), NR(+xN, yN)] at wg=0
  const wingHalfW = lerp(xN, 0.44, wg);
  const wingBaseY = lerp(yN, -0.04, wg);
  const wingBaseZ = lerp(0.028, bodyZ * 0.58, wg);
  const wingTilt = lerp(Math.PI * 0.5, -0.08, wg) + flapAngle;
  const wingSpan = lerp(hBB - yN, 1.08, wg);
  const wingTipX = lerp(0, -0.06, wg);
  const wingTipY = wingBaseY + Math.sin(wingTilt) * wingSpan;
  const wingTipZ = Math.cos(wingTilt) * wingSpan;
  const wingMidY = wingBaseY + Math.sin(wingTilt + 0.12 * wg) * (wingSpan * 0.52);
  const wingMidZ = Math.cos(wingTilt + 0.12 * wg) * (wingSpan * 0.52);

  // Front wing (+Z side)
  const WFL_base: Vec3 = [-wingHalfW, wingBaseY, wingBaseZ];
  const WFR_base: Vec3 = [wingHalfW, wingBaseY, wingBaseZ];
  const WFMid: Vec3 = [wingTipX * 0.4, wingMidY, wingBaseZ + wingMidZ];
  const WFTip: Vec3 = [wingTipX, wingTipY, wingBaseZ + wingTipZ];

  // Back wing (-Z side)
  const WBL_base: Vec3 = [-wingHalfW, wingBaseY, -wingBaseZ];
  const WBR_base: Vec3 = [wingHalfW, wingBaseY, -wingBaseZ];
  const WBMid: Vec3 = [wingTipX * 0.4, wingMidY, -wingBaseZ - wingMidZ];
  const WBTip: Vec3 = [wingTipX, wingTipY, -wingBaseZ - wingTipZ];

  // Neck: exact tapered bottom tip at (0.015, -hBB) when n=0, hd=0, root locked on right body edge
  const wgLead = Math.pow(wg, 0.75);
  const sTopN = lerp(1.0, lerp(0.72, 1.5, wgLead), n);
  const sLowN = lerp(0.03, lerp(0.16, 0.88, wg), n);
  const neckRootTop: Vec3 = bodyBoundary(1, sTopN, 0);
  const neckRootL: Vec3 = bodyBoundary(1, sLowN, 0.026);
  const neckRootR: Vec3 = bodyBoundary(1, sLowN, -0.026);
  const neckStart: Vec3 = [
    lerp(0.015, 0.5 * (neckRootTop[0] + neckRootL[0]), n),
    lerp(-0.08, 0.5 * (neckRootTop[1] + neckRootL[1]), n),
    0,
  ];
  const neckAngle = lerp(-Math.PI * 0.5, lerp(1.02, 0.96, wg), n);
  const neckLen = lerp(hBB - 0.08, lerp(1.06, 0.96, wg), n);
  const neckDir: Vec3 = [Math.cos(neckAngle), Math.sin(neckAngle), 0];
  const neckPerp: Vec3 = [-Math.sin(neckAngle), Math.cos(neckAngle), 0];

  const neckTipBase: Vec3 = add(neckStart, scale(neckDir, neckLen * 0.72));
  const neckJointF: Vec3 = add(neckTipBase, [0, 0, 0.024]);
  const neckJointB: Vec3 = add(neckTipBase, [0, 0, -0.024]);
  const neckJointOuter: Vec3 = add(neckTipBase, scale(neckPerp, lerp(0.048, -0.055, n)));

  // Head & Beak: smooth straight neck when hd=0, crisp head crown when hd=1
  const headAngle = neckAngle - lerp(0, 1.98, hd);
  const headLen = neckLen * 0.28;
  const headPerp: Vec3 = [-Math.sin(headAngle), Math.cos(headAngle), 0];
  const beakTip: Vec3 = add(neckTipBase, [Math.cos(headAngle) * headLen, Math.sin(headAngle) * headLen, 0]);
  const headCrown: Vec3 = add(lerp3(neckTipBase, beakTip, 0.22), scale(headPerp, lerp(0.046, 0.086, hd)));

  // Tail: symmetric mirror at (-0.015, -hBB) when tl=0, root locked on left body edge
  const sTopT = lerp(1.0, lerp(0.72, 1.5, wgLead), tl);
  const sLowT = lerp(0.03, lerp(0.16, 0.88, wg), tl);
  const tailRootTop: Vec3 = bodyBoundary(-1, sTopT, 0);
  const tailRootL: Vec3 = bodyBoundary(-1, sLowT, 0.024);
  const tailRootR: Vec3 = bodyBoundary(-1, sLowT, -0.024);
  const tailStart: Vec3 = [
    lerp(-0.015, 0.5 * (tailRootTop[0] + tailRootL[0]), tl),
    lerp(-0.08, 0.5 * (tailRootTop[1] + tailRootL[1]), tl),
    0,
  ];
  const tailAngle = lerp(-Math.PI * 0.5, Math.PI - lerp(1.02, 0.9, wg), tl);
  const tailLen = lerp(hBB - 0.08, lerp(1.08, 0.98, wg), tl);
  const tailTip: Vec3 = add(tailStart, [Math.cos(tailAngle) * tailLen, Math.sin(tailAngle) * tailLen, 0]);

  const faces: PaperFace[] = [
    // Puffed 3D central diamond body (colored outward)
    { id: 'cr-body-fl', verts: [BTop, BL, BF], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-fr', verts: [BTop, BF, BR], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-bl', verts: [BF, BL, BBot], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },
    { id: 'cr-body-br', verts: [BF, BBot, BR], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 2 },

    { id: 'cr-back-fl', verts: [BTop, BB, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-fr', verts: [BTop, BR, BB], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-bl', verts: [BB, BBot, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },
    { id: 'cr-back-br', verts: [BB, BR, BBot], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1 },

    // Back Wing (3 symmetric colored triangles)
    { id: 'cr-wb-1', verts: [WBR_base, WBL_base, WBMid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },
    { id: 'cr-wb-2', verts: [WBL_base, WBTip, WBMid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },
    { id: 'cr-wb-3', verts: [WBR_base, WBMid, WBTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 0, active: highlightGroup === 'wings' },

    // Tail (two crisp colored triangular channels)
    { id: 'cr-tail-f', verts: [tailRootTop, tailTip, tailRootL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tail', layer: 2, active: highlightGroup === 'tail' },
    { id: 'cr-tail-b', verts: [tailRootTop, tailRootR, tailTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'tail', layer: 1, active: highlightGroup === 'tail' },

    // Neck (lower shaft inside-reverse-folded V-channel)
    { id: 'cr-neck-f', verts: [neckRootTop, neckRootL, neckJointF], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 2, active: highlightGroup === 'neck' },
    { id: 'cr-neck-b', verts: [neckRootTop, neckJointB, neckRootR], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 1, active: highlightGroup === 'neck' },
    { id: 'cr-neck-sp', verts: [neckRootL, neckJointOuter, neckJointF], frontIsColored: true, doubleSidedColor: 'colored', group: 'neck', layer: 1.5, active: highlightGroup === 'neck' },

    // Head & pointed beak
    { id: 'cr-head-f', verts: [headCrown, neckJointF, beakTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'head', layer: 3, active: highlightGroup === 'head' },
    { id: 'cr-head-b', verts: [headCrown, beakTip, neckJointB], frontIsColored: true, doubleSidedColor: 'colored', group: 'head', layer: 2.5, active: highlightGroup === 'head' },
    ...(hd > 0.08
      ? [{ id: 'cr-head-side', verts: [neckJointOuter, beakTip, neckJointF], frontIsColored: false, group: 'head', layer: 2.2, active: highlightGroup === 'head' }]
      : []),

    // Front Wing (3 symmetric colored triangles)
    { id: 'cr-wf-1', verts: [WFL_base, WFR_base, WFMid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
    { id: 'cr-wf-2', verts: [WFL_base, WFMid, WFTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
    { id: 'cr-wf-3', verts: [WFR_base, WFTip, WFMid], frontIsColored: true, doubleSidedColor: 'colored', group: 'wings', layer: 4, active: highlightGroup === 'wings' },
  ];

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
    creases.push({ from: bodyBoundary(1, 0.16, 0.08), to: bodyBoundary(1, 0.72, 0.08), kind: 'mountain' });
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
    creases.push({ from: bodyBoundary(-1, 0.16, 0.08), to: bodyBoundary(-1, 0.72, 0.08), kind: 'mountain' });
    arrows.push({
      path: sampleQuadBezier(startP, [-0.92, -0.35, 0.18], endP),
      arrowCurve: sampleQuadBezier([-0.18, -1.0, 0.22], [-1.02, -0.18, 0.28], [-0.7, 0.78, 0.22]),
      kind: 'fold',
    });
    dragGuide = { from: startP, to: endP };
    defaultCamera = { yaw: 0.22, pitch: 0.22, zoom: 0.96 };
  } else if (highlightGroup === 'head') {
    const startP: Vec3 = add(neckTipBase, [0.06, 0.22, 0.12]);
    const endP: Vec3 = add(neckTipBase, [0.34, -0.12, 0.12]);
    creases.push({ from: add(neckTipBase, [-0.08, 0.02, 0.1]), to: add(neckTipBase, [0.1, -0.06, 0.1]), kind: 'mountain' });
    arrows.push({
      path: sampleQuadBezier(startP, add(neckTipBase, [0.38, 0.24, 0.22]), endP),
      arrowCurve: sampleQuadBezier(add(startP, [0.02, 0.04, 0.18]), add(neckTipBase, [0.46, 0.26, 0.26]), add(endP, [0.04, 0.02, 0.18])),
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
  const a = 0.96; // square half-side so paper spans comfortably inside #FAF2D4 circle

  // ── STAGE 1: Pre-creasing (+ and X) ────────────────────────────
  if (sIdx === 0) {
    // White side UP initially -> fold bottom to top (0..0.68) and unfold (0.68..1.0) leaving crease!
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const BL = rotateAroundAxis([-a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [1, 0, 0], -ang);
    BL[2] += Math.sin(ang * 0.5) * 0.015;
    BR[2] += Math.sin(ang * 0.5) * 0.015;
    return {
      faces: [
        { id: 's0-top', verts: [[-a, 0, 0], [a, 0, 0], [a, a, 0], [-a, a, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 's0-bot', verts: [BL, BR, [a, 0, 0], [-a, 0, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [{ from: [-a * 1.06, 0, 0.02], to: [a * 1.06, 0, 0.02], kind: 'valley' }],
      targets: [{ verts: [[-a, 0, 0.025], [a, 0, 0.025], [a, a, 0.025], [-a, a, 0.025]], label: '上邊' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -a, 0.06], [0, 0, 0.72], [0, a, 0.06]),
          arrowCurve: sampleQuadBezier([0.14, -a * 0.88, 0.14], [0.22, -0.05, 0.85], [0.14, a * 0.88, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -a, 0], to: [0, a, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.36, zoom: 0.98 },
    };
  }

  if (sIdx === 1) {
    // Unfolded with horizontal crease; right half valley-folds left (0..0.68) and unfolds (0.68..1.0)!
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const TR = rotateAroundAxis([a, a, 0], [0, 0, 0], [0, 1, 0], -ang);
    const BR = rotateAroundAxis([a, -a, 0], [0, 0, 0], [0, 1, 0], -ang);
    TR[2] += Math.sin(ang * 0.5) * 0.015;
    BR[2] += Math.sin(ang * 0.5) * 0.015;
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
          path: sampleQuadBezier([a, 0, 0.06], [0, 0, 0.72], [-a, 0, 0.06]),
          arrowCurve: sampleQuadBezier([a * 0.88, -0.14, 0.14], [0, -0.22, 0.85], [-a * 0.88, -0.14, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [a, 0, 0], to: [-a, 0, 0] },
      defaultCamera: { yaw: 0.24, pitch: 0.34, zoom: 0.98 },
    };
  }

  const dDiamond = 1.02 * 0.72 * SQRT2; // Exact match to computeSquareBaseVertices(0, 1.02) diagonal half-length!
  const aDiamond = dDiamond * S2;

  if (sIdx === 2) {
    // Phase A (0..0.78): Flip 180° around Y axis so Colored side faces UP!
    // Phase B (0.78..1.0): Rotate 45° around Z and gently scale to Step 3 diamond!
    const flipT = Math.min(1, e / 0.78);
    const spinT = e > 0.78 ? easeInOutCubic((e - 0.78) / 0.22) : 0;
    const sCur = lerp(a, aDiamond, spinT);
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
          path: sampleQuadBezier([-0.68, 0.0, 0.28], [0, 0.52, 0.82], [0.68, 0.0, 0.28]),
          arrowCurve: sampleQuadBezier([-0.72, 0.05, 0.3], [0, 0.62, 0.92], [0.72, 0.05, 0.3]),
          kind: 'flip',
        },
      ],
      dragGuide: { from: [-0.7, 0, 0], to: [0.7, 0, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.32, zoom: 0.98 },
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
    // Colored side UP, exact diamond matching Step 4 computeSquareBaseVertices(0, 1.02)
    // Fold bottom corner UP to top corner (0..0.68) and unfold (0.68..1.0) leaving diagonal X creases!
    const d = dDiamond;
    const fFrac = e <= 0.68 ? easeInOutCubic(e / 0.68) : 1 - easeInOutCubic((e - 0.68) / 0.32);
    const ang = fFrac * Math.PI * 0.985;
    const Bot = rotateAroundAxis([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.02;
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
          path: sampleQuadBezier([0, -d, 0.06], [0, 0, 0.78], [0, d, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -d * 0.85, 0.16], [0.24, 0, 0.92], [0.16, d * 0.85, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, d, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.34, zoom: 0.96 },
    };
  }

  // ── STAGE 2: Exact Rigid-Origami Square Base Collapse ──────────
  if (sIdx === 4) {
    const theta = lerp(0.02 * Math.PI, 0.62 * Math.PI, e);
    const v = computeSquareBaseVertices(theta, 1.02);
    return {
      faces: buildSquareBaseMesh(theta, 1.02, true),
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
          path: sampleQuadBezier([-0.92, 0.25, 0.08], [-0.52, -0.58, 0.36], [-0.14, -0.76, 0.12]),
          arrowCurve: sampleQuadBezier([-0.98, 0.26, 0.2], [-0.62, -0.56, 0.45], [-0.2, -0.76, 0.2]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.92, 0.25, 0.08], [0.52, -0.58, 0.36], [0.14, -0.76, 0.12]),
          arrowCurve: sampleQuadBezier([0.98, 0.26, 0.2], [0.62, -0.56, 0.45], [0.2, -0.76, 0.2]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.85, 0.2, 0], to: [0, -0.65, 0] },
      defaultCamera: { yaw: -0.38, pitch: 0.42, zoom: 1.05 },
    };
  }

  if (sIdx === 5) {
    const theta = lerp(0.62 * Math.PI, 0.99 * Math.PI, e);
    const sScale = lerp(1.02, 1.77, e);
    const halfD = sScale * 0.72 * SQRT2;
    const v = computeSquareBaseVertices(theta, sScale);
    return {
      faces: buildSquareBaseMesh(theta, sScale, false),
      creases: [
        { from: v.C, to: v.L, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.B, kind: 'valley', label: '谷', labelT: 0.56 },
        { from: v.C, to: v.TL, kind: 'mountain', label: '山', labelT: 0.6 },
        { from: v.C, to: v.BR, kind: 'mountain', label: '山', labelT: 0.6 },
      ],
      targets: [{ verts: [[0, halfD * 0.5, 0.08], [-halfD * 0.5, 0, 0.08], [0, -halfD * 0.5, 0.08], [halfD * 0.5, 0, 0.08]] }],
      arrows: [
        {
          path: sampleQuadBezier([0, 0.1, 0.72], [0, 0.04, 0.4], [0, -0.02, 0.08]),
          arrowCurve: sampleQuadBezier([0.2, 0.18, 0.72], [0.14, 0.1, 0.42], [0.08, 0.0, 0.12]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0, 0.3, 0.4], to: [0, -0.25, 0] },
      defaultCamera: { yaw: -0.32, pitch: 0.28, zoom: lerp(1.05, 1.0, e) },
    };
  }

  // ── STAGE 3: Kite Pre-creases on Square Base (exact s = 0.90) ──
  const ks = 0.9;
  const kp = kitePoints(ks, 0.025);
  const backSB = buildSquareBaseSideFaces(ks, -0.025, 0, 'sb-back', false).map((f) => ({
    ...f,
    doubleSidedColor: 'colored' as const,
  }));

  if (sIdx === 6) {
    // Right side edge valley-folds inward to centerline
    const ang = e * Math.PI * 0.992;
    const axis = sub(kp.KR, kp.B);
    const R_rot = rotateAroundAxis(kp.R, kp.B, axis, -ang);
    R_rot[2] += Math.sin(ang * 0.5) * 0.015;
    return {
      faces: [
        ...backSB,
        { id: 'k-top', verts: [kp.C, kp.KL, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fl', verts: [kp.B, kp.KL, kp.L], frontIsColored: true, group: 'left', layer: 1.2 },
        { id: 'k-fr', verts: [kp.B, R_rot, kp.KR], frontIsColored: true, group: 'right', layer: 2, active: true },
      ],
      creases: [{ from: kp.B, to: kp.KR, kind: 'valley' }],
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
    // Right stays folded; Left folds inward to form Kite!
    const angR = Math.PI * 0.992;
    const R_folded = rotateAroundAxis(kp.R, kp.B, sub(kp.KR, kp.B), -angR);
    R_folded[2] += 0.012;
    const angL = e * Math.PI * 0.992;
    const L_rot = rotateAroundAxis(kp.L, kp.B, sub(kp.KL, kp.B), angL);
    L_rot[2] += Math.sin(angL * 0.5) * 0.018;
    return {
      faces: [
        ...backSB,
        { id: 'k-top', verts: [kp.C, kp.KL, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kp.B, R_folded, kp.KR], frontIsColored: true, group: 'right', layer: 1.8 },
        { id: 'k-fl', verts: [kp.B, kp.KL, L_rot], frontIsColored: true, group: 'left', layer: 2.2, active: true },
      ],
      creases: [{ from: kp.B, to: kp.KL, kind: 'valley' }],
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
    // Top triangle valley-folds down across horizontal line KL-KR
    const angR = Math.PI * 0.992;
    const R_folded = rotateAroundAxis(kp.R, kp.B, sub(kp.KR, kp.B), -angR);
    R_folded[2] += 0.012;
    const L_folded = rotateAroundAxis(kp.L, kp.B, sub(kp.KL, kp.B), angR);
    L_folded[2] += 0.015;
    const topAng = e * Math.PI * 0.988;
    const C_rot = rotateAroundAxis(kp.C, kp.KL, sub(kp.KR, kp.KL), topAng);
    C_rot[2] += Math.sin(topAng * 0.5) * 0.025 + 0.02;
    return {
      faces: [
        ...backSB,
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kp.B, R_folded, kp.KR], frontIsColored: true, group: 'right', layer: 1.8 },
        { id: 'k-fl', verts: [kp.B, kp.KL, L_folded], frontIsColored: true, group: 'left', layer: 2.0 },
        { id: 'k-top', verts: [C_rot, kp.KL, kp.KR], frontIsColored: true, group: 'top', layer: 2.8, active: true },
      ],
      creases: [{ from: kp.KL, to: kp.KR, kind: 'valley' }],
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
    // Unfold all 3 kite flaps smoothly back to Square Base showing crisp pre-creases!
    const inv = (1 - e) * Math.PI * 0.99;
    const R_rot = rotateAroundAxis(kp.R, kp.B, sub(kp.KR, kp.B), -inv);
    R_rot[2] += Math.sin(inv * 0.5) * 0.015;
    const L_rot = rotateAroundAxis(kp.L, kp.B, sub(kp.KL, kp.B), inv);
    L_rot[2] += Math.sin(inv * 0.5) * 0.015;
    const C_rot = rotateAroundAxis(kp.C, kp.KL, sub(kp.KR, kp.KL), inv);
    C_rot[2] += Math.sin(inv * 0.5) * 0.022;
    return {
      faces: [
        ...backSB,
        { id: 'k-mid', verts: [kp.KL, kp.B, kp.KR], frontIsColored: true, group: 'base', layer: 1 },
        { id: 'k-fr', verts: [kp.B, R_rot, kp.KR], frontIsColored: true, group: 'right', layer: 1.8, active: true },
        { id: 'k-fl', verts: [kp.B, kp.KL, L_rot], frontIsColored: true, group: 'left', layer: 2.0, active: true },
        { id: 'k-top', verts: [C_rot, kp.KL, kp.KR], frontIsColored: true, group: 'top', layer: 2.8, active: true },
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

  // ── STAGE 4: Petal Fold → Bird Base ────────────────────────────
  if (sIdx === 10) {
    const petal = buildPetalFoldLayer(ks, 0.03, true, e, true, 'pf-f');
    return {
      faces: [...backSB, ...petal.faces],
      creases: [
        { from: [petal.kl[0], petal.kl[1], 0.05], to: [petal.kr[0], petal.kr[1], 0.05], kind: 'valley' },
        { from: [0, petal.bLow[1], 0.05], to: [petal.kl[0], petal.kl[1], 0.05], kind: 'valley' },
        { from: [0, petal.bLow[1], 0.05], to: [petal.kr[0], petal.kr[1], 0.05], kind: 'valley' },
      ],
      targets: [{ verts: [[-petal.w, 0, 0.045], [0, petal.h, 0.045], [petal.w, 0, 0.045]] }],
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
    // Flip 180° around Y axis so untouched Square Base side faces viewer
    const frontBird = buildBirdBaseSideFaces(ks, 0.03, true, 0, false, 'bb-f');
    const flipScene: PaperScene = {
      faces: [...backSB, ...frontBird],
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
    rotated.arrows = flipScene.arrows;
    rotated.dragGuide = flipScene.dragGuide;
    return rotated;
  }

  if (sIdx === 12) {
    // Back side (now facing +Z after 180° flip) performs Petal Fold -> Complete Bird Base!
    const frontDone = buildBirdBaseSideFaces(ks, -0.03, false, 0, false, 'bb-back');
    const petalFront = buildPetalFoldLayer(ks, 0.03, true, e, true, 'pf-b');
    return {
      faces: [...frontDone, ...petalFront.faces],
      creases: [
        { from: [petalFront.kl[0], petalFront.kl[1], 0.05], to: [petalFront.kr[0], petalFront.kr[1], 0.05], kind: 'valley' },
        { from: [0, petalFront.bLow[1], 0.05], to: [petalFront.kl[0], petalFront.kl[1], 0.05], kind: 'valley' },
        { from: [0, petalFront.bLow[1], 0.05], to: [petalFront.kr[0], petalFront.kr[1], 0.05], kind: 'valley' },
      ],
      targets: [{ verts: [[-petalFront.w, 0, 0.045], [0, petalFront.h, 0.045], [petalFront.w, 0, 0.045]] }],
      arrows: [
        {
          path: sampleQuadBezier(kp.B, [0, 0.15, 0.92], petalFront.target),
          arrowCurve: sampleQuadBezier([0.16, kp.B[1] * 0.86, 0.18], [0.24, 0.18, 1.05], [0.16, petalFront.target[1] * 0.88, 0.18]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: kp.B, to: petalFront.target },
      sortByLayer: true,
      defaultCamera: { yaw: -0.32, pitch: 0.24, zoom: 0.94 },
    };
  }

  // ── STAGE 5: Narrowing Lower Legs (exact 11.25° bisectors) ─────
  const hBB = SQRT2 * ks;
  const wBB = (2 - SQRT2) * ks;
  const t225 = SQRT2 - 1;
  const t1125 = Math.tan(Math.PI / 16);
  const yN = (hBB * (t225 - t1125)) / (t225 + t1125);
  const xN = (yN + hBB) * t1125;

  if (sIdx === 13) {
    return {
      faces: [
        ...buildBirdBaseSideFaces(ks, -0.03, false, 0, false, 'n-b'),
        ...buildBirdBaseSideFaces(ks, 0.03, true, e, true, 'n-f'),
      ],
      creases: [
        { from: [0, -hBB, 0.05], to: [-xN, yN, 0.05], kind: 'valley' },
        { from: [0, -hBB, 0.05], to: [xN, yN, 0.05], kind: 'valley' },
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
        ...buildBirdBaseSideFaces(ks, -0.03, false, 0, false, 'n-b'),
        ...buildBirdBaseSideFaces(ks, 0.03, true, 1, false, 'n-f'),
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
        ...buildBirdBaseSideFaces(ks, -0.03, false, 1, false, 'n2-b'),
        ...buildBirdBaseSideFaces(ks, 0.03, true, e, true, 'n2-f'),
      ],
      creases: [
        { from: [0, -hBB, 0.05], to: [-xN, yN, 0.05], kind: 'valley' },
        { from: [0, -hBB, 0.05], to: [xN, yN, 0.05], kind: 'valley' },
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
