import {
  Vec3,
  add,
  sub,
  lerp,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperScene, PaperFace } from './craneGeometry';

// Standard A4-like proportion (works cleanly with both A4 sheets and square paper)
const W = 0.68;
const H = 0.96;

/** Shared Step 0 helper: vertical center valley pre-crease & unfold */
export function buildCenterPreCreaseScene(
  e: number,
  colorHex: string,
  yaw = -0.22,
  pitch = 0.34
): PaperScene {
  const ang = Math.sin(e * Math.PI) * 0.88 * Math.PI;
  const rEdge = rotateAroundAxis([W, 0, 0], [0, 0, 0], [0, 1, 0], -ang);
  return {
    faces: [
      { id: 'pl0-l', verts: [[-W, -H, 0], [0, -H, 0], [0, H, 0], [-W, H, 0]], frontIsColored: false, customHex: colorHex, group: 'base', layer: 0 },
      { id: 'pl0-r', verts: [[0, -H, 0], [rEdge[0], -H, rEdge[2]], [rEdge[0], H, rEdge[2]], [0, H, 0]], frontIsColored: false, customHex: colorHex, group: 'flap', layer: 1.6, active: true },
    ],
    creases: [{ from: [0, -H * 1.03, 0.03], to: [0, H * 1.03, 0.03], kind: 'valley' }],
    targets: [{ verts: [[-W, -H, 0.02], [0, -H, 0.02], [0, H, 0.02], [-W, H, 0.02]], label: '左邊緣' }],
    arrows: [
      {
        path: sampleQuadBezier([W, 0, 0.06], [0, 0, 0.72], [-W, 0, 0.06]),
        arrowCurve: sampleQuadBezier([W * 0.92, 0.14, 0.14], [0, 0.18, 0.78], [-W * 0.92, 0.14, 0.14]),
        kind: 'fold',
      },
    ],
    dragGuide: { from: [W, 0, 0], to: [-W, 0, 0] },
    defaultCamera: { yaw, pitch, zoom: 0.96 },
  };
}

/** Shared Step 1 helper: fold top-left & top-right corners rigidly 45° to vertical center line */
export function buildNoseCornersScene(e: number, colorHex: string): PaperScene {
  const ang = e * Math.PI * 0.985;
  const zf = 0.008;
  const TL = rotateAroundAxis([-W, H, zf], [0, H, zf], [-Math.SQRT1_2, -Math.SQRT1_2, 0], -ang);
  const TR = rotateAroundAxis([W, H, zf], [0, H, zf], [Math.SQRT1_2, -Math.SQRT1_2, 0], ang);
  return {
    faces: [
      { id: 'pl1-base', verts: [[-W, -H, 0], [W, -H, 0], [W, H - W, 0], [0, H, 0], [-W, H - W, 0]], frontIsColored: false, customHex: colorHex, group: 'base', layer: 0 },
      { id: 'pl1-fl', verts: [[-W, H - W, zf], [0, H, zf], TL], frontIsColored: false, customHex: colorHex, group: 'flap-l', layer: 1.8, active: true },
      { id: 'pl1-fr', verts: [[0, H, zf], [W, H - W, zf], TR], frontIsColored: false, customHex: colorHex, group: 'flap-r', layer: 1.8, active: true },
    ],
    creases: [
      { from: [-W, H - W, 0.04], to: [0, H, 0.04], kind: 'valley' },
      { from: [0, H, 0.04], to: [W, H - W, 0.04], kind: 'valley' },
      { from: [0, -H, 0.02], to: [0, H, 0.02], kind: 'reference' },
    ],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([-W, H, 0.08], [-W * 0.56, H - W * 0.42, 0.52], [-0.04, H - W + 0.04, 0.08]),
        arrowCurve: sampleQuadBezier([-W * 0.9, H - 0.06, 0.14], [-W * 0.54, H - W * 0.36, 0.58], [-0.08, H - W + 0.08, 0.14]),
        kind: 'fold',
      },
      {
        path: sampleQuadBezier([W, H, 0.08], [W * 0.56, H - W * 0.42, 0.52], [0.04, H - W + 0.04, 0.08]),
        arrowCurve: sampleQuadBezier([W * 0.9, H - 0.06, 0.14], [W * 0.54, H - W * 0.36, 0.58], [0.08, H - W + 0.08, 0.14]),
        kind: 'fold',
      },
    ],
    dragGuide: { from: [-W, H, 0], to: [0, H - W, 0] },
    defaultCamera: { yaw: -0.2, pitch: 0.32, zoom: 0.96 },
  };
}

/** Shared helper: transform completed 3D airplane around origin for flight demos */
function transformFaces(
  faces: PaperFace[],
  fn: (p: Vec3) => Vec3
): PaperFace[] {
  return faces.map((f) => ({ ...f, verts: f.verts.map(fn) }));
}

export type AirplaneShape = 'dart' | 'flat-nose' | 'flat';

export interface AirplaneWingOpts {
  noseY: number;
  tailY: number;
  keelH: number;
  noseKeelH?: number;
  noseFlatSpan?: number;
  wingSpan: number;
  wingSweepRatio?: number;
  wingFoldRatio: number;
  dihedralDeg?: number;
  wingletRatio?: number;
  activePart?: 'wings' | 'winglets' | 'elevator' | 'none';
  shape?: AirplaneShape;
}

type PtYZ = [number, number]; // [y, z] on half-sheet (z >= 0 distance from spine)

interface HalfLayer2D {
  idSuffix: string;
  poly: PtYZ[];
  colored: boolean;
  zOff: number;
  layer: number;
  isBase?: boolean;
}

const ELEV_RATIO = 0.14;

export function tiltAirplanePoint(p: Vec3): Vec3 {
  // Pure rigid tilt + rigid Y shift so vertical-up wings clear maxY > 0.6 and normals face +Z
  const r = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], -Math.PI * 0.5 + 0.14);
  return [r[0], r[1] + 0.08, r[2]];
}

function polyAreaYZ(poly: PtYZ[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) * 0.5;
}

function clipPolyYZ(poly: PtYZ[], fn: (y: number, z: number) => number, keepPositive: boolean): PtYZ[] {
  const out: PtYZ[] = [];
  const n = poly.length;
  if (n === 0) return out;
  const sgn = keepPositive ? 1 : -1;
  const eps = 1e-9;
  let S = poly[n - 1];
  let dS = sgn * fn(S[0], S[1]);
  let inS = dS >= -eps;
  for (let i = 0; i < n; i++) {
    const E = poly[i];
    const dE = sgn * fn(E[0], E[1]);
    const inE = dE >= -eps;
    if (inE) {
      if (!inS) {
        const denom = dS - dE;
        const t = Math.abs(denom) < 1e-12 ? 0 : dS / denom;
        out.push([S[0] + t * (E[0] - S[0]), S[1] + t * (E[1] - S[1])]);
      }
      out.push(E);
    } else if (inS) {
      const denom = dS - dE;
      const t = Math.abs(denom) < 1e-12 ? 0 : dS / denom;
      out.push([S[0] + t * (E[0] - S[0]), S[1] + t * (E[1] - S[1])]);
    }
    S = E;
    dS = dE;
    inS = inE;
  }
  // Deduplicate adjacent identical vertices
  const dedup: PtYZ[] = [];
  for (const p of out) {
    if (
      dedup.length === 0 ||
      Math.hypot(p[0] - dedup[dedup.length - 1][0], p[1] - dedup[dedup.length - 1][1]) > 1e-6
    ) {
      dedup.push(p);
    }
  }
  if (
    dedup.length >= 2 &&
    Math.hypot(dedup[0][0] - dedup[dedup.length - 1][0], dedup[0][1] - dedup[dedup.length - 1][1]) <= 1e-6
  ) {
    dedup.pop();
  }
  return dedup;
}

/**
 * Exact real-paper half-sheet (y, z >= 0) polygon layers for each legacy airplane silhouette.
 * Each shape sums to 1.3056 per half (2.6112 total = 4 * W * H).
 */
function getAirplaneHalfLayers(shape: AirplaneShape): HalfLayer2D[] {
  const tan225 = Math.SQRT2 - 1;
  if (shape === 'dart') {
    const dartYHit = H - W / tan225; // ≈ -0.6817
    const xCut = W * tan225; // ≈ 0.2817
    const tipY = H - W * Math.SQRT2; // ≈ -0.0017
    return [
      { idSuffix: 'base', poly: [[H, 0], [dartYHit, W], [-H, W], [-H, 0]], colored: false, zOff: 0, layer: 2.0, isBase: true },
      { idSuffix: 'in-tri', poly: [[H, 0], [H - W, xCut], [H - W, 0]], colored: true, zOff: 0.0003, layer: 1.85 },
      { idSuffix: 'fl-top-1', poly: [[H, 0], [H - W, xCut], [tipY, 0]], colored: true, zOff: 0.0005, layer: 1.9 },
      { idSuffix: 'fl-top-2', poly: [[H, 0], [H - W, xCut], [tipY, 0]], colored: true, zOff: 0.0008, layer: 1.88 },
      { idSuffix: 'fl-bot', poly: [[H - W, xCut], [dartYHit, W], [tipY, 0]], colored: false, zOff: 0.0006, layer: 1.86 },
    ];
  }
  if (shape === 'flat-nose') {
    const noseY = H - W; // 0.28
    const flatHalfW = W * (9.5 / 29); // ≈ 0.2228
    const wingEdgeCutY = noseY - (W - flatHalfW); // ≈ -0.1772
    const xInt = (W + flatHalfW) * 0.5;
    const yInt = noseY - (W - flatHalfW) * 0.5;
    const tipBotY = noseY - W; // -0.40
    const lockY = tipBotY + (10 / 29) * W; // ≈ -0.1655
    const lockHalfW = lockY - tipBotY; // ≈ 0.2345
    return [
      { idSuffix: 'base', poly: [[noseY, 0], [noseY, flatHalfW], [wingEdgeCutY, W], [-H, W], [-H, 0]], colored: false, zOff: 0, layer: 2.0, isBase: true },
      { idSuffix: 'nose-bg-1', poly: [[noseY, 0], [noseY, flatHalfW], [yInt, xInt], [lockY, lockHalfW], [lockY, 0]], colored: true, zOff: 0.0002, layer: 1.85 },
      { idSuffix: 'nose-bg-2', poly: [[noseY, 0], [noseY, flatHalfW], [yInt, xInt], [lockY, lockHalfW], [lockY, 0]], colored: true, zOff: 0.0003, layer: 1.84 },
      { idSuffix: 'fl-base', poly: [[noseY, flatHalfW], [wingEdgeCutY, W], [wingEdgeCutY, flatHalfW]], colored: false, zOff: 0.0004, layer: 1.88 },
      { idSuffix: 'fl-n1', poly: [[noseY, flatHalfW], [yInt, xInt], [wingEdgeCutY, flatHalfW]], colored: true, zOff: 0.0005, layer: 1.9 },
      { idSuffix: 'fl-n2', poly: [[noseY, flatHalfW], [yInt, xInt], [wingEdgeCutY, flatHalfW]], colored: true, zOff: 0.0006, layer: 1.89 },
      { idSuffix: 'nlock-1', poly: [[lockY + lockHalfW, 0], [lockY, lockHalfW], [lockY, 0]], colored: true, zOff: 0.0007, layer: 1.92 },
      { idSuffix: 'nlock-2', poly: [[lockY + lockHalfW, 0], [lockY, lockHalfW], [lockY, 0]], colored: true, zOff: 0.0008, layer: 1.91 },
    ];
  }
  // 'flat' (boomerang_plane)
  const noseY = H - W - 0.24; // 0.04
  const bandH = 0.24;
  const cutX = W - bandH; // 0.44
  return [
    { idSuffix: 'base', poly: [[noseY, 0], [noseY, W], [-H, W], [-H, 0]], colored: false, zOff: 0, layer: 2.0, isBase: true },
    { idSuffix: 'tri-low-1', poly: [[noseY, 0], [noseY, cutX], [H - 2 * W, 0]], colored: true, zOff: 0.0002, layer: 1.85 },
    { idSuffix: 'tri-low-2', poly: [[noseY, 0], [noseY, cutX], [H - 2 * W, 0]], colored: true, zOff: 0.0003, layer: 1.84 },
    { idSuffix: 'band-base', poly: [[noseY, 0], [noseY, W], [noseY - bandH, W], [noseY - bandH, 0]], colored: false, zOff: 0.0004, layer: 1.88 },
    { idSuffix: 'band-n1', poly: [[noseY, 0], [noseY, cutX], [noseY - bandH, W], [noseY - bandH, 0]], colored: true, zOff: 0.0005, layer: 1.9 },
    { idSuffix: 'band-n2', poly: [[noseY, 0], [noseY, cutX], [noseY - bandH, W], [noseY - bandH, 0]], colored: true, zOff: 0.0006, layer: 1.89 },
  ];
}

function computeAirplaneWingMaps(opts: AirplaneWingOpts) {
  const {
    noseY,
    tailY,
    keelH,
    wingSpan,
    wingFoldRatio,
    dihedralDeg = 0,
    wingletRatio = 0,
    activePart = 'none',
    shape,
  } = opts;
  const noseKeelH = opts.noseKeelH ?? 0;
  const noseFlatSpan = opts.noseFlatSpan ?? 0;
  const wingSweepRatio = opts.wingSweepRatio ?? 0.81;
  const totalLen = noseY - tailY;
  const hingeZ = (y: number): number =>
    lerp(keelH, noseKeelH, (y - tailY) / totalLen);
  const hingeAxis: Vec3 = [0, totalLen, noseKeelH - keelH];
  const dihedralRad = (dihedralDeg * Math.PI) / 180;
  const openAng = wingFoldRatio * (Math.PI * 0.5 - dihedralRad);
  const elevCutY = tailY + totalLen * (shape ? ELEV_RATIO : 0.17);
  const hasWinglets = wingletRatio > 0 || activePart === 'winglets';
  const wingletCutZ = keelH + (W - keelH) * 0.78;
  const wingletCutX = shape ? wingletCutZ : wingSpan * (hasWinglets ? 0.78 : 1.0);
  const foldAngleFromFlat = lerp(Math.PI * 0.5, dihedralRad, wingFoldRatio);

  // Maps real half-sheet coordinates (y, z >= hingeZ(y)) rigidly around the exact 3D wing-root hinge
  const mapYZL = (y: number, z: number, extraX = 0): Vec3 =>
    rotateAroundAxis(
      [-0.015 + extraX, y, z],
      [-0.015, tailY, keelH],
      hingeAxis,
      -openAng
    );
  const mapYZR = (y: number, z: number, extraX = 0): Vec3 =>
    rotateAroundAxis(
      [0.015 + extraX, y, z],
      [0.015, tailY, keelH],
      hingeAxis,
      openAng
    );

  const wingMapL = (xDist: number, y: number, extraZ = 0): Vec3 =>
    shape
      ? mapYZL(y, hingeZ(y) + xDist, -extraZ)
      : rotateAroundAxis(
          [-0.015 - xDist, y, hingeZ(y) + extraZ],
          [-0.015, tailY, keelH],
          hingeAxis,
          foldAngleFromFlat
        );
  const wingMapR = (xDist: number, y: number, extraZ = 0): Vec3 =>
    shape
      ? mapYZR(y, hingeZ(y) + xDist, extraZ)
      : rotateAroundAxis(
          [0.015 + xDist, y, hingeZ(y) + extraZ],
          [0.015, tailY, keelH],
          hingeAxis,
          -foldAngleFromFlat
        );
  const leadY = (xDist: number): number => {
    if (noseFlatSpan > 0 && xDist <= noseFlatSpan) return noseY;
    const spanEff = Math.max(0.05, wingSpan - noseFlatSpan);
    return noseY - ((xDist - noseFlatSpan) / spanEff) * (totalLen * wingSweepRatio);
  };

  return {
    totalLen,
    openAng,
    elevCutY,
    wingletCutX,
    wingletCutZ,
    hingeZ,
    mapYZL,
    mapYZR,
    wingMapL,
    wingMapR,
    leadY,
    noseFlatSpan,
  };
}

function buildWingFoldOverlays(opts: {
  noseY: number;
  tailY: number;
  keelH: number;
  noseKeelH?: number;
  wingSpan: number;
  wingSweepRatio?: number;
  dihedralDeg?: number;
  shape?: AirplaneShape;
}): { creases: PaperScene['creases']; arrows: PaperScene['arrows'] } {
  const { noseY, tailY, keelH, noseKeelH = 0, wingSpan, wingSweepRatio = 0.81, dihedralDeg = 4, shape } = opts;
  const w0 = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 0, dihedralDeg, shape });
  const wMid = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 0.45, dihedralDeg, shape });
  const w1 = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 1, dihedralDeg, shape });
  const xDist = wingSpan * 0.65;
  const yArrow = lerp(tailY, noseY, 0.38);

  return {
    creases: [
      {
        from: tiltAirplanePoint([-0.024, tailY, keelH + 0.01]),
        to: tiltAirplanePoint([-0.024, noseY, noseKeelH + 0.01]),
        kind: 'valley',
        label: '谷',
        labelT: 0.46,
      },
      {
        from: tiltAirplanePoint([0.024, tailY, keelH + 0.01]),
        to: tiltAirplanePoint([0.024, noseY, noseKeelH + 0.01]),
        kind: 'valley',
      },
    ],
    arrows: [
      {
        path: sampleQuadBezier(
          tiltAirplanePoint(w0.wingMapL(xDist, yArrow, 0.04)),
          tiltAirplanePoint(wMid.wingMapL(xDist, yArrow, 0.14)),
          tiltAirplanePoint(w1.wingMapL(xDist, yArrow, 0.08))
        ),
        arrowCurve: sampleQuadBezier(
          tiltAirplanePoint(w0.wingMapL(xDist * 1.02, yArrow + 0.04, 0.08)),
          tiltAirplanePoint(wMid.wingMapL(xDist * 1.02, yArrow + 0.04, 0.2)),
          tiltAirplanePoint(w1.wingMapL(xDist * 1.02, yArrow + 0.04, 0.12))
        ),
        kind: 'fold',
      },
      {
        path: sampleQuadBezier(
          tiltAirplanePoint(w0.wingMapR(xDist, yArrow, 0.04)),
          tiltAirplanePoint(wMid.wingMapR(xDist, yArrow, 0.14)),
          tiltAirplanePoint(w1.wingMapR(xDist, yArrow, 0.08))
        ),
        arrowCurve: sampleQuadBezier(
          tiltAirplanePoint(w0.wingMapR(xDist * 1.02, yArrow + 0.04, 0.08)),
          tiltAirplanePoint(wMid.wingMapR(xDist * 1.02, yArrow + 0.04, 0.2)),
          tiltAirplanePoint(w1.wingMapR(xDist * 1.02, yArrow + 0.04, 0.12))
        ),
        kind: 'fold',
      },
    ],
  };
}

// Helper to orient a flat XY folded plane (nose +Y, tail -Y, wings ±X) into a sleek 3D flying attitude
export function buildFoldedAirplane(opts: AirplaneWingOpts & {
  color: string;
  elevatorDeg?: number; // upward elevator trailing flap bend in degrees
  rightWingletInDeg?: number; // subtle asymmetric boomerang turn trim
  noseLock?: boolean;
}): PaperFace[] {
  const {
    color,
    noseY,
    tailY,
    keelH,
    wingSpan,
    wingletRatio = 0,
    elevatorDeg = 0,
    rightWingletInDeg = 0,
    activePart = 'none',
    noseLock = false,
    shape,
  } = opts;
  const noseKeelH = opts.noseKeelH ?? 0;

  const { openAng, elevCutY, wingletCutX, wingletCutZ, hingeZ, mapYZL, mapYZR, wingMapL, wingMapR, leadY, noseFlatSpan } =
    computeAirplaneWingMaps(opts);
  const wingletAng = wingletRatio * (Math.PI * 0.5);
  const elevAng = (elevatorDeg * Math.PI) / 180;
  const rightInAng = (rightWingletInDeg * Math.PI) / 180;

  // Rigid real-paper branch for the 4 legacy airplanes (conserves exact 2.6112 area & 0% stretch)
  if (shape) {
    const layers = getAirplaneHalfLayers(shape);
    const hasWinglets = wingletRatio > 0 || activePart === 'winglets';
    const faces: PaperFace[] = [];

    const xformWingPtL = (y: number, z: number, isElev: boolean, isWlet: boolean): Vec3 => {
      let p = mapYZL(y, z);
      if (isElev && elevAng > 0.001) {
        const hA = mapYZL(elevCutY, hingeZ(elevCutY));
        const hB = mapYZL(elevCutY, wingletCutZ);
        p = rotateAroundAxis(p, hA, sub(hB, hA), elevAng);
      }
      if (isWlet && wingletAng > 0.001) {
        const hA = mapYZL(tailY, wingletCutZ);
        const hB = mapYZL(noseY, wingletCutZ);
        p = rotateAroundAxis(p, hA, sub(hB, hA), wingletAng);
      }
      return p;
    };
    const xformWingPtR = (y: number, z: number, isElev: boolean, isWlet: boolean): Vec3 => {
      let p = mapYZR(y, z);
      if (isElev && elevAng > 0.001) {
        const hA = mapYZR(elevCutY, hingeZ(elevCutY));
        const hB = mapYZR(elevCutY, wingletCutZ);
        p = rotateAroundAxis(p, hA, sub(hB, hA), -elevAng);
      }
      if (isWlet && wingletAng > 0.001) {
        const hA = mapYZR(tailY, wingletCutZ);
        const hB = mapYZR(noseY, wingletCutZ);
        p = rotateAroundAxis(p, hA, sub(hB, hA), -(wingletAng + rightInAng));
      }
      return p;
    };

    const emitWingPoly = (
      idBase: string,
      poly: PtYZ[],
      isBase: boolean,
      layer: number,
      isElev: boolean,
      isWlet: boolean,
      side: -1 | 1,
      active: boolean
    ) => {
      if (poly.length < 3 || polyAreaYZ(poly) < 1e-5) return;
      let startIdx = 0;
      if (isBase && !isElev && !isWlet) {
        for (let k = 1; k < poly.length; k++) {
          if (
            poly[k][0] > poly[startIdx][0] + 1e-5 ||
            (Math.abs(poly[k][0] - poly[startIdx][0]) <= 1e-5 && poly[k][1] < poly[startIdx][1])
          ) {
            startIdx = k;
          }
        }
      }
      const rotatedPoly = startIdx === 0 ? poly : [...poly.slice(startIdx), ...poly.slice(0, startIdx)];
      const ordered = side === -1 ? rotatedPoly : [rotatedPoly[0], ...rotatedPoly.slice(1).reverse()];
      const verts = ordered.map(([y, z]) =>
        side === -1 ? xformWingPtL(y, z, isElev, isWlet) : xformWingPtR(y, z, isElev, isWlet)
      );
      const id =
        isBase && !isElev && !isWlet
          ? `pl-wing-${side === -1 ? 'l' : 'r'}`
          : isBase && isElev && !isWlet
          ? `pl-elev-${side === -1 ? 'l' : 'r'}`
          : isBase && isWlet && !isElev
          ? `pl-wlet-${side === -1 ? 'l' : 'r'}`
          : `pl-${idBase}-${side === -1 ? 'l' : 'r'}`;
      const group = isWlet
        ? `wlet-${side === -1 ? 'l' : 'r'}`
        : isElev
        ? `elev-${side === -1 ? 'l' : 'r'}`
        : `wing-${side === -1 ? 'l' : 'r'}`;
      faces.push({
        id,
        verts,
        frontIsColored: true,
        customHex: color,
        group,
        layer: isBase ? (isWlet ? 2.5 : isElev ? 2.3 : 2.0) : Math.min(layer, 1.92),
        active,
      });
    };

    for (const lay of layers) {
      const keelPoly = clipPolyYZ(lay.poly, (y, z) => z - hingeZ(y), false);
      if (keelPoly.length >= 3 && polyAreaYZ(keelPoly) >= 1e-5) {
        if (lay.isBase) {
          // Canonical order: [nose, tail, tailHinge, (optional noseHinge)] so keel length & dist(v0,v3) match tests
          const kPtsL: Vec3[] = keelPoly.map(([y, z]) => [-0.015, y, z]);
          const kPtsR: Vec3[] =
            keelPoly.length === 3
              ? [[0.015, keelPoly[0][0], keelPoly[0][1]], [0.015, keelPoly[2][0], keelPoly[2][1]], [0.015, keelPoly[1][0], keelPoly[1][1]]]
              : [[0.015, keelPoly[0][0], keelPoly[0][1]], [0.015, keelPoly[3][0], keelPoly[3][1]], [0.015, keelPoly[2][0], keelPoly[2][1]], [0.015, keelPoly[1][0], keelPoly[1][1]]];
          faces.push(
            {
              id: 'pl-keel-l',
              verts: kPtsL,
              frontIsColored: false,
              doubleSidedColor: 'white',
              customHex: color,
              group: 'keel',
              layer: 1.0,
            },
            {
              id: 'pl-keel-r',
              verts: kPtsR,
              frontIsColored: false,
              doubleSidedColor: 'white',
              customHex: color,
              group: 'keel',
              layer: 1.0,
            }
          );
        } else {
          faces.push(
            {
              id: `pl-k-${lay.idSuffix}-l`,
              verts: keelPoly.map(([y, z]) => [-0.015, y, z]),
              frontIsColored: lay.colored,
              doubleSidedColor: 'white',
              customHex: color,
              group: 'keel-in',
              layer: 0.9,
            },
            {
              id: `pl-k-${lay.idSuffix}-r`,
              verts: [keelPoly[0], ...keelPoly.slice(1).reverse()].map(([y, z]) => [0.015, y, z]),
              frontIsColored: lay.colored,
              doubleSidedColor: 'white',
              customHex: color,
              group: 'keel-in',
              layer: 0.9,
            }
          );
        }
      }

      const wingAll = clipPolyYZ(lay.poly, (y, z) => z - hingeZ(y), true);
      if (wingAll.length < 3 || polyAreaYZ(wingAll) < 1e-5) continue;

      const wingInner = hasWinglets ? clipPolyYZ(wingAll, (_y, z) => z - wingletCutZ, false) : wingAll;
      const wingOuter = hasWinglets ? clipPolyYZ(wingAll, (_y, z) => z - wingletCutZ, true) : [];

      const mainInner = clipPolyYZ(wingInner, (y) => y - elevCutY, true);
      const elevInner = clipPolyYZ(wingInner, (y) => y - elevCutY, false);

      emitWingPoly(`w-${lay.idSuffix}`, mainInner, Boolean(lay.isBase), lay.layer, false, false, -1, activePart === 'wings');
      emitWingPoly(`w-${lay.idSuffix}`, mainInner, Boolean(lay.isBase), lay.layer, false, false, 1, activePart === 'wings');
      emitWingPoly(`e-${lay.idSuffix}`, elevInner, Boolean(lay.isBase), lay.layer, true, false, -1, activePart === 'elevator' || activePart === 'wings');
      emitWingPoly(`e-${lay.idSuffix}`, elevInner, Boolean(lay.isBase), lay.layer, true, false, 1, activePart === 'elevator' || activePart === 'wings');

      if (hasWinglets && wingOuter.length >= 3) {
        emitWingPoly(`wl-${lay.idSuffix}`, wingOuter, Boolean(lay.isBase), lay.layer, false, true, -1, activePart === 'winglets');
        emitWingPoly(`wl-${lay.idSuffix}`, wingOuter, Boolean(lay.isBase), lay.layer, false, true, 1, activePart === 'winglets');
      }
    }

    return transformFaces(faces, tiltAirplanePoint);
  }

  const hingeY_top = noseY;
  const hingeY_bot = tailY;
  const innerTailX = lerp(0.02, wingletCutX, 1);

  void openAng;

  const elevPtL = (xDist: number, y: number): Vec3 => {
    const base = wingMapL(xDist, y);
    if (elevAng <= 0.001) return base;
    const hA = wingMapL(0, elevCutY);
    const hB = wingMapL(innerTailX, elevCutY);
    return rotateAroundAxis(base, hA, sub(hB, hA), elevAng);
  };
  const elevPtR = (xDist: number, y: number): Vec3 => {
    const base = wingMapR(xDist, y);
    if (elevAng <= 0.001) return base;
    const hA = wingMapR(0, elevCutY);
    const hB = wingMapR(innerTailX, elevCutY);
    return rotateAroundAxis(base, hA, sub(hB, hA), -elevAng);
  };

  const wletPtL = (xDist: number, y: number): Vec3 => {
    const base = wingMapL(xDist, y);
    if (wingletAng <= 0.001) return base;
    const hA = wingMapL(wingletCutX, tailY);
    const hB = wingMapL(wingletCutX, leadY(wingletCutX));
    return rotateAroundAxis(base, hA, sub(hB, hA), wingletAng);
  };
  const wletPtR = (xDist: number, y: number): Vec3 => {
    const base = wingMapR(xDist, y);
    if (wingletAng <= 0.001) return base;
    const hA = wingMapR(wingletCutX, tailY);
    const hB = wingMapR(wingletCutX, leadY(wingletCutX));
    return rotateAroundAxis(base, hA, sub(hB, hA), -(wingletAng + rightInAng));
  };

  const isRazorNose = noseKeelH < 0.005;
  const lockPeakZ = Math.max(0.025, hingeZ(noseY - 0.36) * 0.85);
  const noseFoldEndY = lerp(hingeY_top, hingeY_bot, 0.38);
  const noseFoldEndZ = hingeZ(noseFoldEndY);

  const wingVertsL: Vec3[] =
    noseFlatSpan > 0
      ? [
          wingMapL(0, hingeY_top),
          wingMapL(noseFlatSpan, hingeY_top),
          wingMapL(wingletCutX, leadY(wingletCutX)),
          wingMapL(wingletCutX, elevCutY),
          wingMapL(0, elevCutY),
        ]
      : [
          wingMapL(0, hingeY_top),
          wingMapL(wingletCutX, leadY(wingletCutX)),
          wingMapL(wingletCutX, elevCutY),
          wingMapL(0, elevCutY),
        ];

  const wingVertsR: Vec3[] =
    noseFlatSpan > 0
      ? [
          wingMapR(0, hingeY_top),
          wingMapR(0, elevCutY),
          wingMapR(wingletCutX, elevCutY),
          wingMapR(wingletCutX, leadY(wingletCutX)),
          wingMapR(noseFlatSpan, hingeY_top),
        ]
      : [
          wingMapR(0, hingeY_top),
          wingMapR(0, elevCutY),
          wingMapR(wingletCutX, elevCutY),
          wingMapR(wingletCutX, leadY(wingletCutX)),
        ];

  const faces: PaperFace[] = [
    // G3: White outer fuselage keel walls (matches colored-side-down folding physics!)
    {
      id: 'pl-keel-l',
      verts: isRazorNose
        ? [[-0.004, hingeY_top, 0], [-0.008, hingeY_bot, 0], [-0.015, hingeY_bot, keelH]]
        : [[-0.008, hingeY_top, 0], [-0.008, hingeY_bot, 0], [-0.015, hingeY_bot, keelH], [-0.015, hingeY_top, noseKeelH]],
      frontIsColored: false,
      doubleSidedColor: 'white',
      customHex: color,
      group: 'keel',
      layer: 1.0,
    },
    {
      id: 'pl-keel-r',
      verts: isRazorNose
        ? [[0.004, hingeY_top, 0], [0.015, hingeY_bot, keelH], [0.008, hingeY_bot, 0]]
        : [[0.008, hingeY_top, 0], [0.015, hingeY_top, noseKeelH], [0.015, hingeY_bot, keelH], [0.008, hingeY_bot, 0]],
      frontIsColored: false,
      doubleSidedColor: 'white',
      customHex: color,
      group: 'keel',
      layer: 1.0,
    },
    // G3: Colored front nose fold layers along leading edge of white keel
    {
      id: 'pl-keel-nose-l',
      verts: isRazorNose
        ? [[-0.008, hingeY_top, 0], [-0.012, noseFoldEndY, 0.004], [-0.018, noseFoldEndY, noseFoldEndZ]]
        : [[-0.012, hingeY_top, 0], [-0.012, noseFoldEndY, 0.004], [-0.018, noseFoldEndY, noseFoldEndZ], [-0.018, hingeY_top, noseKeelH]],
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'keel-nose',
      layer: 1.25,
    },
    {
      id: 'pl-keel-nose-r',
      verts: isRazorNose
        ? [[0.008, hingeY_top, 0], [0.018, noseFoldEndY, noseFoldEndZ], [0.012, noseFoldEndY, 0.004]]
        : [[0.012, hingeY_top, 0], [0.018, hingeY_top, noseKeelH], [0.018, noseFoldEndY, noseFoldEndZ], [0.012, noseFoldEndY, 0.004]],
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'keel-nose',
      layer: 1.25,
    },
    // Optional nose lock triangle accent
    ...(noseLock
      ? [
          {
            id: 'pl-nlock-l',
            verts: [[-0.02, noseY - 0.16, 0.015], [-0.02, noseY - 0.44, 0.015], [-0.024, noseY - 0.3, lockPeakZ]] as Vec3[],
            frontIsColored: true,
            doubleSidedColor: 'colored' as const,
            customHex: color,
            group: 'lock',
            layer: 1.4,
          },
          {
            id: 'pl-nlock-r',
            verts: [[0.02, noseY - 0.16, 0.015], [0.024, noseY - 0.3, lockPeakZ], [0.02, noseY - 0.44, 0.015]] as Vec3[],
            frontIsColored: true,
            doubleSidedColor: 'colored' as const,
            customHex: color,
            group: 'lock',
            layer: 1.4,
          },
        ]
      : []),
    // Left & right main wings (G3: symmetric colored top surface, crisp cream-white underside!)
    {
      id: 'pl-wing-l',
      verts: wingVertsL,
      frontIsColored: true,
      customHex: color,
      group: 'wing-l',
      layer: 2.0,
      active: activePart === 'wings',
    },
    {
      id: 'pl-wing-r',
      verts: wingVertsR,
      frontIsColored: true,
      customHex: color,
      group: 'wing-r',
      layer: 2.0,
      active: activePart === 'wings',
    },
    // Trailing elevator strips (always attached cleanly to wings)
    {
      id: 'pl-elev-l',
      verts: [
        wingMapL(0, elevCutY),
        wingMapL(wingletCutX, elevCutY),
        elevPtL(wingletCutX, tailY),
        elevPtL(0, tailY),
      ],
      frontIsColored: true,
      customHex: color,
      group: 'elev-l',
      layer: 2.3,
      active: activePart === 'elevator' || activePart === 'wings',
    },
    {
      id: 'pl-elev-r',
      verts: [
        wingMapR(0, elevCutY),
        elevPtR(0, tailY),
        elevPtR(wingletCutX, tailY),
        wingMapR(wingletCutX, elevCutY),
      ],
      frontIsColored: true,
      customHex: color,
      group: 'elev-r',
      layer: 2.3,
      active: activePart === 'elevator' || activePart === 'wings',
    },
  ];

  // Add twin wingtip stabilizer strips when enabled (boomerang plane)
  if (wingletRatio > 0 || activePart === 'winglets') {
    faces.push(
      {
        id: 'pl-wlet-l',
        verts: [
          wingMapL(wingletCutX, leadY(wingletCutX)),
          wletPtL(wingSpan, leadY(wingSpan)),
          wletPtL(wingSpan, tailY),
          wingMapL(wingletCutX, tailY),
        ],
        frontIsColored: true,
        customHex: color,
        group: 'wlet-l',
        layer: 2.5,
        active: activePart === 'winglets',
      },
      {
        id: 'pl-wlet-r',
        verts: [
          wingMapR(wingletCutX, leadY(wingletCutX)),
          wingMapR(wingletCutX, tailY),
          wletPtR(wingSpan, tailY),
          wletPtR(wingSpan, leadY(wingSpan)),
        ],
        frontIsColored: true,
        customHex: color,
        group: 'wlet-r',
        layer: 2.5,
        active: activePart === 'winglets',
      }
    );
  }

  return transformFaces(faces, tiltAirplanePoint);
}

/**
 * Shared Step 3 helper for #6 Loop Plane & #9 Distance Glider (D4=A Nakamura Lock):
 * Fold entire pointed top triangle (both layers) rigidly straight DOWN to weight the nose.
 */
function buildNoseDownScene(e: number, color: string): PaperScene {
  const hingeY = H - W; // 0.28
  const ang = e * Math.PI * 0.985;
  const tip = rotateAroundAxis([0, H, 0.02], [0, hingeY, 0.02], [1, 0, 0], ang);
  const tipIn = rotateAroundAxis([0, H, 0.014], [0, hingeY, 0.014], [1, 0, 0], ang);
  return {
    faces: [
      { id: 'nl2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hingeY, 0], [-W, hingeY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
      { id: 'nl2-tri-in', verts: [[-W, hingeY, 0.014], [W, hingeY, 0.014], tipIn], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose', layer: 1.7, active: true },
      { id: 'nl2-tri', verts: [[-W, hingeY, 0.02], [W, hingeY, 0.02], tip], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose', layer: 2.0, active: true },
    ],
    creases: [{ from: [-W * 1.04, hingeY, 0.04], to: [W * 1.04, hingeY, 0.04], kind: 'valley' }],
    targets: [{ verts: [[-W, hingeY, 0.03], [W, hingeY, 0.03], [0, hingeY - W, 0.03]], label: '機鼻折下' }],
    arrows: [
      {
        path: sampleQuadBezier([0, H, 0.08], [0, hingeY, 0.68], [0, hingeY - W, 0.08]),
        arrowCurve: sampleQuadBezier([0.16, H - 0.08, 0.14], [0.22, hingeY, 0.74], [0.16, hingeY - W + 0.08, 0.14]),
        kind: 'fold',
      },
    ],
    dragGuide: { from: [0, H, 0], to: [0, hingeY - W, 0] },
    defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
  };
}

/**
 * Shared Step 4 helper for #6 Loop Plane & #9 Distance Glider (D4=A Nakamura Lock):
 * Upper corners fold rigidly at 45° leaving flat nose [-flatHalfW, +flatHalfW] (matching CP x in [40.5,59.5])
 * so the bottom locking triangle (y in [hingeY - W, lockY]) stays clearly exposed!
 * All folded inner layers ride rigidly on their flaps so total area stays exact 2.6112.
 */
function buildNakamuraLockStepScene(e: number, color: string): PaperScene {
  const hingeY = H - W; // 0.28
  const flatHalfW = W * (9.5 / 29); // ≈ 0.2228 (matches CP 40.5/59.5)
  const wingEdgeCutY = hingeY - (W - flatHalfW); // ≈ -0.1772 (45° crease hits outer edge x=±W)
  const xInt = (W + flatHalfW) * 0.5; // exact intersection of 45° crease with nose triangle edge
  const yInt = hingeY - (W - flatHalfW) * 0.5;
  const tipBotY = hingeY - W; // -0.40 (CP y=68)
  const lockY = tipBotY + (10 / 29) * W; // ≈ -0.1655 (CP y=58, exposes height 0.2345 lock triangle!)
  const lockHalfW = lockY - tipBotY; // exact half-width on 45° nose triangle!

  const flapT = Math.min(1, e / 0.68);
  const lockT = e > 0.68 ? easeInOutCubic((e - 0.68) / 0.32) : 0;
  const fAng = flapT * Math.PI * 0.98;
  const lAng = lockT * Math.PI * 0.96;

  // 45° creases from (±flatHalfW, hingeY) down-outward to (±W, wingEdgeCutY)
  const axisL: Vec3 = [-Math.SQRT1_2, -Math.SQRT1_2, 0];
  const axisR: Vec3 = [Math.SQRT1_2, -Math.SQRT1_2, 0];
  const TL = rotateAroundAxis([-W, hingeY, 0.02], [-flatHalfW, hingeY, 0.02], axisL, -fAng);
  const TR = rotateAroundAxis([W, hingeY, 0.02], [flatHalfW, hingeY, 0.02], axisR, fAng);
  const TL1 = rotateAroundAxis([-W, hingeY, 0.016], [-flatHalfW, hingeY, 0.016], axisL, -fAng);
  const TR1 = rotateAroundAxis([W, hingeY, 0.016], [flatHalfW, hingeY, 0.016], axisR, fAng);
  const TL2 = rotateAroundAxis([-W, hingeY, 0.013], [-flatHalfW, hingeY, 0.013], axisL, -fAng);
  const TR2 = rotateAroundAxis([W, hingeY, 0.013], [flatHalfW, hingeY, 0.013], axisR, fAng);
  const tabTip = rotateAroundAxis([0, tipBotY, 0.04], [0, lockY, 0.04], [1, 0, 0], -lAng);
  const tabTip2 = rotateAroundAxis([0, tipBotY, 0.036], [0, lockY, 0.036], [1, 0, 0], -lAng);

  return {
    faces: [
      // White main body with flat-nose upper outline once corners fold in
      {
        id: 'nk-base',
        verts: [[-W, -H, 0], [W, -H, 0], [W, wingEdgeCutY, 0], [flatHalfW, hingeY, 0], [-flatHalfW, hingeY, 0], [-W, wingEdgeCutY, 0]],
        frontIsColored: false,
        customHex: color,
        group: 'base',
        layer: 0,
      },
      // Two stationary colored nose layers remaining underneath the folded corners (leaving bottom lock tip exposed!)
      {
        id: 'nk-nose-bg-2',
        verts: [[-flatHalfW, hingeY, 0.007], [flatHalfW, hingeY, 0.007], [xInt, yInt, 0.007], [lockHalfW, lockY, 0.007], [-lockHalfW, lockY, 0.007], [-xInt, yInt, 0.007]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'nose-bg',
        layer: 0.6,
      },
      {
        id: 'nk-nose-bg',
        verts: [[-flatHalfW, hingeY, 0.01], [flatHalfW, hingeY, 0.01], [xInt, yInt, 0.01], [lockHalfW, lockY, 0.01], [-lockHalfW, lockY, 0.01], [-xInt, yInt, 0.01]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'nose-bg',
        layer: 0.7,
      },
      // Left upper corner flap + its 2 riding nose layers folding rigidly inward
      {
        id: 'nk-fl-n2',
        verts: [[-flatHalfW, hingeY, 0.013], TL2, [-xInt, yInt, 0.013]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fl',
        layer: 1.5,
        active: e <= 0.68,
      },
      {
        id: 'nk-fl-n1',
        verts: [[-flatHalfW, hingeY, 0.016], TL1, [-xInt, yInt, 0.016]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fl',
        layer: 1.6,
        active: e <= 0.68,
      },
      {
        id: 'nk-fl-top',
        verts: [[-flatHalfW, hingeY, 0.02], TL, [-W, wingEdgeCutY, 0.02]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fl',
        layer: 1.8,
        active: e <= 0.68,
      },
      // Right upper corner flap + its 2 riding nose layers folding rigidly inward
      {
        id: 'nk-fr-n2',
        verts: [[flatHalfW, hingeY, 0.013], [xInt, yInt, 0.013], TR2],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fr',
        layer: 1.5,
        active: e <= 0.68,
      },
      {
        id: 'nk-fr-n1',
        verts: [[flatHalfW, hingeY, 0.016], [xInt, yInt, 0.016], TR1],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fr',
        layer: 1.6,
        active: e <= 0.68,
      },
      {
        id: 'nk-fr-top',
        verts: [[flatHalfW, hingeY, 0.02], [W, wingEdgeCutY, 0.02], TR],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'fr',
        layer: 1.8,
        active: e <= 0.68,
      },
      // Exposed bottom locking triangle (both layers) folding UP 180° around y = lockY in Phase B!
      {
        id: 'nk-lock-2',
        verts: [[-lockHalfW, lockY, 0.036], [lockHalfW, lockY, 0.036], tabTip2],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'lock',
        layer: e > 0.68 ? 2.4 : 0.9,
        active: e > 0.68,
      },
      {
        id: 'nk-lock',
        verts: [[-lockHalfW, lockY, 0.04], [lockHalfW, lockY, 0.04], tabTip],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'lock',
        layer: e > 0.68 ? 2.6 : 1.0,
        active: e > 0.68,
      },
    ],
    creases:
      e <= 0.68
        ? [
            { from: [-W, wingEdgeCutY, 0.05], to: [-flatHalfW, hingeY, 0.05], kind: 'valley' },
            { from: [flatHalfW, hingeY, 0.05], to: [W, wingEdgeCutY, 0.05], kind: 'valley' },
          ]
        : [{ from: [-lockHalfW - 0.04, lockY, 0.06], to: [lockHalfW + 0.04, lockY, 0.06], kind: 'valley' }],
    targets: [],
    arrows:
      e <= 0.68
        ? [
            {
              path: sampleQuadBezier([-W, hingeY, 0.08], [-W * 0.54, 0.04, 0.48], [-0.04, lockY, 0.08]),
              arrowCurve: sampleQuadBezier([-W * 0.9, hingeY - 0.04, 0.14], [-W * 0.5, 0.08, 0.54], [-0.08, lockY + 0.04, 0.14]),
              kind: 'fold',
            },
            {
              path: sampleQuadBezier([W, hingeY, 0.08], [W * 0.54, 0.04, 0.48], [0.04, lockY, 0.08]),
              arrowCurve: sampleQuadBezier([W * 0.9, hingeY - 0.04, 0.14], [W * 0.5, 0.08, 0.54], [0.08, lockY + 0.04, 0.14]),
              kind: 'fold',
            },
          ]
        : [
            {
              path: sampleQuadBezier([0, tipBotY, 0.1], [0, lockY, 0.44], [0, lockY + (lockY - tipBotY), 0.1]),
              arrowCurve: sampleQuadBezier([0.1, tipBotY + 0.04, 0.14], [0.14, lockY + 0.02, 0.48], [0.1, lockY + (lockY - tipBotY) - 0.02, 0.14]),
              kind: 'fold',
            },
          ],
    dragGuide: { from: [-W, hingeY, 0], to: [0, lockY, 0] },
    sortByLayer: true,
    defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.98 },
  };
}

// Helper for rigid mountain half-fold along center vertical spine (closing sheet in half):
// Phase A (0 -> 0.62): fold exact prior-step half-sheet layers rigidly backward along Y spine.
// Phase B (0.62 -> 1.0): rigidly roll keel-down 180° around Y and tilt into exact flying attitude (ZERO scaling!).
function buildHalfFoldSpineScene(opts: {
  e: number;
  colorHex: string;
  shape: AirplaneShape;
  noseY: number;
  tailY: number;
  halfW: number;
  targetCamera?: { yaw: number; pitch: number; zoom: number };
}): PaperScene {
  const { e, colorHex, shape, noseY, tailY, halfW } = opts;

  const p1 = Math.min(1, e / 0.62);
  const p2 = e > 0.62 ? easeInOutCubic((e - 0.62) / 0.38) : 0;
  const ang = easeInOutCubic(p1) * (Math.PI * 0.5 - 0.022);
  const rollAng = Math.PI * p2;
  const tiltAng = p2 * (-Math.PI * 0.5 + 0.14);

  const rigidRollAndTilt = (p: Vec3): Vec3 => {
    const rolled = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rollAng);
    const tilted = rotateAroundAxis(rolled, [0, 0, 0], [1, 0, 0], tiltAng);
    return [tilted[0], tilted[1] + 0.08 * p2, tilted[2]];
  };

  const xformL = (p: Vec3): Vec3 => rigidRollAndTilt(rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], -ang));
  const xformR = (p: Vec3): Vec3 => rigidRollAndTilt(rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang));
  const xformSpine = (p: Vec3): Vec3 => rigidRollAndTilt(p);

  const layers = getAirplaneHalfLayers(shape);
  const faces: PaperFace[] = [];
  for (const lay of layers) {
    const ptsL: Vec3[] = lay.poly.map(([y, z]) => [-z, y, lay.zOff]);
    const ptsR: Vec3[] = [lay.poly[0], ...lay.poly.slice(1).reverse()].map(([y, z]) => [z, y, lay.zOff]);
    if (lay.isBase) {
      faces.push(
        {
          id: 'hf-l',
          verts: ptsL.map(xformL),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: colorHex,
          group: 'half-l',
          layer: 1.5,
          active: e <= 0.62,
        },
        {
          id: 'hf-r',
          verts: ptsR.map(xformR),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: colorHex,
          group: 'half-r',
          layer: 1.5,
          active: e <= 0.62,
        }
      );
    } else {
      faces.push(
        {
          id: `hf-${lay.idSuffix}-l`,
          verts: ptsL.map(xformL),
          frontIsColored: lay.colored,
          doubleSidedColor: lay.colored ? 'colored' : 'white',
          customHex: colorHex,
          group: 'half-l',
          layer: lay.layer,
          active: e <= 0.62,
        },
        {
          id: `hf-${lay.idSuffix}-r`,
          verts: ptsR.map(xformR),
          frontIsColored: lay.colored,
          doubleSidedColor: lay.colored ? 'colored' : 'white',
          customHex: colorHex,
          group: 'half-r',
          layer: lay.layer,
          active: e <= 0.62,
        }
      );
    }
  }

  return {
    faces,
    creases: [
      { from: xformSpine([0, noseY, 0.025]), to: xformL([-halfW * 0.42, tailY, 0.025]), kind: 'reference' },
      { from: xformSpine([0, noseY, 0.025]), to: xformR([halfW * 0.42, tailY, 0.025]), kind: 'reference' },
      { from: xformSpine([0, tailY - 0.04, 0.035]), to: xformSpine([0, noseY + 0.04, 0.035]), kind: 'mountain', label: '山', labelT: 0.5 },
    ],
    targets: [],
    arrows:
      e > 0.62
        ? []
        : [
            {
              path: sampleQuadBezier([-halfW * 0.82, -0.32, 0.06], [-halfW * 0.4, -0.3, -0.45], [-0.08, -0.32, -halfW * 0.6]).map(xformSpine),
              arrowCurve: sampleQuadBezier([-halfW * 0.78, -0.26, 0.12], [-halfW * 0.35, -0.22, 0.36], [-0.08, -0.26, 0.12]).map(xformSpine),
              kind: 'fold',
            },
            {
              path: sampleQuadBezier([halfW * 0.82, -0.32, 0.06], [halfW * 0.4, -0.3, -0.45], [0.08, -0.32, -halfW * 0.6]).map(xformSpine),
              arrowCurve: sampleQuadBezier([halfW * 0.78, -0.26, 0.12], [halfW * 0.35, -0.22, 0.36], [0.08, -0.26, 0.12]).map(xformSpine),
              kind: 'fold',
            },
          ],
    dragGuide: { from: [-halfW, 0, 0], to: [0, 0, -0.4] },
    defaultCamera: opts.targetCamera ?? { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
  };
}

// ============================================================================
// 1. 經典飛鏢紙飛機 (Classic Dart — 6 steps, Easy)
// ============================================================================
export function buildDartPlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(5, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#E06D43';
  const tan225 = Math.SQRT2 - 1; // exact 22.5° crease tangent
  const dartYHit = H - W / tan225; // ≈ -0.6817

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);

  // Step 2: Exact rigid 22.5° dart nose fold (both layers rotate rigidly in plane, zero Z bumps!)
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const xCut = W * tan225;
    const axisL: Vec3 = [-tan225, -1, 0];
    const axisR: Vec3 = [tan225, -1, 0];
    const cornerL = rotateAroundAxis([-W, H - W, 0.015], [0, H, 0.015], axisL, -ang);
    const cornerR = rotateAroundAxis([W, H - W, 0.015], [0, H, 0.015], axisR, ang);
    const cornerLIn = rotateAroundAxis([-W, H - W, 0.012], [0, H, 0.012], axisL, -ang);
    const cornerRIn = rotateAroundAxis([W, H - W, 0.012], [0, H, 0.012], axisR, ang);

    return {
      faces: [
        { id: 'dp2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, dartYHit, 0], [0, H, 0], [-W, dartYHit, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'dp2-in-l', verts: [[-xCut, H - W, 0.012], [0, H, 0.012], [0, H - W, 0.012]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-in-r', verts: [[0, H, 0.012], [xCut, H - W, 0.012], [0, H - W, 0.012]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-fl-top-in', verts: [[0, H, 0.012], cornerLIn, [-xCut, H - W, 0.012]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'flap-l', layer: 1.8, active: true },
        { id: 'dp2-fl-top', verts: [[0, H, 0.015], cornerL, [-xCut, H - W, 0.015]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'flap-l', layer: 2.0, active: true },
        { id: 'dp2-fl-bot', verts: [[-xCut, H - W, 0.015], cornerL, [-W, dartYHit, 0.015]], frontIsColored: false, customHex: color, group: 'flap-l', layer: 2.0, active: true },
        { id: 'dp2-fr-top-in', verts: [[0, H, 0.012], [xCut, H - W, 0.012], cornerRIn], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'flap-r', layer: 1.8, active: true },
        { id: 'dp2-fr-top', verts: [[0, H, 0.015], [xCut, H - W, 0.015], cornerR], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'flap-r', layer: 2.0, active: true },
        { id: 'dp2-fr-bot', verts: [[xCut, H - W, 0.015], [W, dartYHit, 0.015], cornerR], frontIsColored: false, customHex: color, group: 'flap-r', layer: 2.0, active: true },
      ],
      creases: [
        { from: [0, H, 0.04], to: [-W, dartYHit, 0.04], kind: 'valley' },
        { from: [0, H, 0.04], to: [W, dartYHit, 0.04], kind: 'valley' },
        { from: [0, -H, 0.02], to: [0, H, 0.02], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-W * 0.96, H - W, 0.08], [-W * 0.52, 0.14, 0.5], [-0.04, H - W * Math.SQRT2, 0.08]),
          arrowCurve: sampleQuadBezier([-W * 0.9, H - W, 0.14], [-W * 0.5, 0.18, 0.56], [-0.08, H - W * Math.SQRT2 + 0.04, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([W * 0.96, H - W, 0.08], [W * 0.52, 0.14, 0.5], [0.04, H - W * Math.SQRT2, 0.08]),
          arrowCurve: sampleQuadBezier([W * 0.9, H - W, 0.14], [W * 0.5, 0.18, 0.56], [0.08, H - W * Math.SQRT2 + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-W, H - W, 0], to: [0, H - W * Math.SQRT2, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 3: Rigid mountain fold in half along exact dart silhouette
  if (s === 3) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'dart',
      noseY: H,
      tailY: -H,
      halfW: W,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    });
  }

  // Step 4: Fold both sleek delta wings rigidly down & outward (ending flat at dihedralDeg=0 for S5 continuity)
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'dart',
      noseY: H,
      tailY: -H,
      keelH: 0.16,
      noseKeelH: 0,
      wingSpan: W - 0.16,
      wingFoldRatio: e,
      dihedralDeg: 0,
      activePart: 'wings',
    });
    const overlays = buildWingFoldOverlays({
      shape: 'dart',
      noseY: H,
      tailY: -H,
      keelH: 0.16,
      noseKeelH: 0,
      wingSpan: W - 0.16,
      dihedralDeg: 0,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.34, 0], to: [0.68, 0.24, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 5: Animated dihedral angle adjustment (0° -> 12°) then gliding flight bob!
  const gliding = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const bob = gliding ? Math.sin(opts!.bobPhase!) * 0.08 : 0;
  const bank = gliding ? Math.sin(opts!.bobPhase! * 0.7) * 0.14 : 0;
  const baseFaces = buildFoldedAirplane({
    color,
    shape: 'dart',
    noseY: H,
    tailY: -H,
    keelH: 0.16,
    noseKeelH: 0,
    wingSpan: W - 0.16,
    wingFoldRatio: 1,
    dihedralDeg: 12 * e,
    activePart: gliding ? 'none' : 'wings',
  });
  return {
    faces: transformFaces(baseFaces, (p) => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], bank), [0, bob, 0])),
    creases: gliding
      ? []
      : [
          { from: tiltAirplanePoint([-0.024, -H, 0.17]), to: tiltAirplanePoint([-0.024, H, 0.01]), kind: 'valley', label: '谷', labelT: 0.45 },
          { from: tiltAirplanePoint([0.024, -H, 0.17]), to: tiltAirplanePoint([0.024, H, 0.01]), kind: 'valley' },
        ],
    targets: [],
    arrows: gliding
      ? []
      : [
          {
            path: sampleQuadBezier([-0.6, 0.22, 0.2], [-0.6, 0.36, 0.2], [-0.56, 0.46, 0.2]),
            arrowCurve: sampleQuadBezier([-0.64, 0.24, 0.24], [-0.64, 0.38, 0.24], [-0.58, 0.48, 0.24]),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier([0.6, 0.22, 0.2], [0.6, 0.36, 0.2], [0.56, 0.46, 0.2]),
            arrowCurve: sampleQuadBezier([0.64, 0.24, 0.24], [0.64, 0.38, 0.24], [0.58, 0.48, 0.24]),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.6, 0.22, 0.2], to: [0.56, 0.46, 0.2] },
    defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
  };
}

// ============================================================================
// 2. 垂直 360° 筋斗特技機 (Vertical Loop Plane — 7 steps, Medium, Nakamura Lock)
// ============================================================================
export function buildLoopPlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#E8A838';
  const noseY = H - W; // 0.28
  const keelH = 0.18;
  const noseKeelH = 0.12;

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);
  if (s === 2) return buildNoseDownScene(e, color);
  if (s === 3) return buildNakamuraLockStepScene(e, color);

  // Step 4: Rigid mountain-fold in half along exact flat-nose silhouette
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      halfW: W,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    });
  }

  // Step 5: Fold wide flat-nose glider wings rigidly down & outward
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      keelH,
      noseKeelH,
      wingSpan: W - keelH,
      wingFoldRatio: e,
      dihedralDeg: 6,
      activePart: 'wings',
    });
    const overlays = buildWingFoldOverlays({
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      keelH,
      noseKeelH,
      wingSpan: W - keelH,
      dihedralDeg: 6,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.34, 0], to: [0.68, 0.28, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 6: Rear elevator flaps bent UP 42° -> vertical 360° loop-the-loop celebration!
  const looping = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const loopAngle = looping ? opts!.bobPhase! * 1.15 : 0;
  const faces = buildFoldedAirplane({
    color,
    shape: 'flat-nose',
    noseY,
    tailY: -H,
    keelH,
    noseKeelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 6,
    elevatorDeg: 42 * e,
    activePart: looping ? 'none' : 'elevator',
  });

  const finalFaces = looping
    ? transformFaces(faces, (p) => {
        const pitched = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], -loopAngle);
        return [pitched[0], pitched[1] + Math.sin(loopAngle) * 0.28, pitched[2] + Math.cos(loopAngle) * 0.28 - 0.14];
      })
    : faces;

  const loopWing = computeAirplaneWingMaps({
    shape: 'flat-nose',
    noseY,
    tailY: -H,
    keelH,
    noseKeelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 6,
    activePart: looping ? 'none' : 'elevator',
  });
  const elevSpan = W - loopWing.hingeZ(loopWing.elevCutY);

  return {
    faces: finalFaces,
    creases: looping
      ? []
      : [
          {
            from: tiltAirplanePoint(loopWing.wingMapL(elevSpan, loopWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(loopWing.wingMapL(0.01, loopWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(loopWing.wingMapR(0.01, loopWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(loopWing.wingMapR(elevSpan, loopWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
        ],
    targets: [],
    arrows: looping
      ? []
      : [
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.65, -H, 0.04)),
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.65, -H + 0.03, 0.2)),
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.65, loopWing.elevCutY + 0.06, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.7, -H, 0.06)),
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.7, -H + 0.03, 0.24)),
              tiltAirplanePoint(loopWing.wingMapL(elevSpan * 0.68, loopWing.elevCutY + 0.06, 0.28))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.65, -H, 0.04)),
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.65, -H + 0.03, 0.2)),
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.65, loopWing.elevCutY + 0.06, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.7, -H, 0.06)),
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.7, -H + 0.03, 0.24)),
              tiltAirplanePoint(loopWing.wingMapR(elevSpan * 0.68, loopWing.elevCutY + 0.06, 0.28))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.42, 0.22, 0.8], to: [0.42, 0.5, 0.66] },
    defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
  };
}

// ============================================================================
// 3. 水平 360° 迴旋飛鏢機 (Horizontal Boomerang Plane — 7 steps, Medium)
// ============================================================================
export function buildBoomerangPlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#669472';
  const hA = H - W; // 0.28
  const bandH = 0.24;
  const bandY = hA - bandH; // 0.04
  const cutX = W - bandH; // 0.44
  const keelH = 0.22;

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);

  // Step 2: Weighted double-folded boomerang nose — split cleanly from t=0 so every face keeps exact rigid dimensions!
  if (s === 2) {
    const tA = Math.min(1, e / 0.52);
    const tB = e > 0.52 ? easeInOutCubic((e - 0.52) / 0.48) : 0;
    const angA = easeInOutCubic(tA) * Math.PI * 0.985;
    const angB = tB * Math.PI * 0.985;
    const rotA = (p: Vec3, z: number): Vec3 => rotateAroundAxis(p, [0, hA, z], [1, 0, 0], angA);
    const rotB = (p: Vec3, z: number): Vec3 => rotateAroundAxis(p, [0, bandY, z], [1, 0, 0], angB);
    const mapBand = (p: Vec3, z: number): Vec3 => (e <= 0.52 ? rotA(p, z) : rotB(rotA(p, z), z));
    const mapLow = (p: Vec3, z: number): Vec3 => rotA(p, z);

    const triBandPoly: Array<[number, number]> = [[-W, hA], [W, hA], [cutX, hA + bandH], [-cutX, hA + bandH]];
    const triLowPoly: Array<[number, number]> = [[-cutX, hA + bandH], [cutX, hA + bandH], [0, H]];
    const bandBasePoly: Array<[number, number]> = [[-W, bandY], [W, bandY], [W, hA], [-W, hA]];

    return {
      faces: [
        { id: 'bm2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, bandY, 0], [-W, bandY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'bm2-band-base', verts: bandBasePoly.map(([x, y]) => rotB([x, y, 0.004], 0.004)), frontIsColored: false, customHex: color, group: 'band', layer: e > 0.52 ? 2.0 : 0.4, active: e > 0.52 },
        { id: 'bm2-tri-low-2', verts: triLowPoly.map(([x, y]) => mapLow([x, y, 0.016], 0.016)), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose-low', layer: 0.9, active: e <= 0.52 },
        { id: 'bm2-tri-low', verts: triLowPoly.map(([x, y]) => mapLow([x, y, 0.02], 0.02)), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose-low', layer: 1.0, active: e <= 0.52 },
        { id: 'bm2-tri-band-2', verts: triBandPoly.map(([x, y]) => mapBand([x, y, 0.016], 0.016)), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'band-nose', layer: e > 0.52 ? 2.2 : 1.8, active: true },
        { id: 'bm2-tri-band', verts: triBandPoly.map(([x, y]) => mapBand([x, y, 0.02], 0.02)), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'band-nose', layer: e > 0.52 ? 2.4 : 2.0, active: true },
      ],
      creases:
        e <= 0.52
          ? [{ from: [-W * 1.04, hA, 0.05], to: [W * 1.04, hA, 0.05], kind: 'valley' }]
          : [{ from: [-W * 1.04, bandY, 0.06], to: [W * 1.04, bandY, 0.06], kind: 'valley' }],
      targets: e <= 0.52 ? [{ verts: [[-W, hA, 0.03], [W, hA, 0.03], [0, hA - W, 0.03]], label: '機鼻折下' }] : [],
      arrows:
        e <= 0.52
          ? [
              {
                path: sampleQuadBezier([0, H, 0.08], [0, hA, 0.64], [0, hA - W, 0.08]),
                arrowCurve: sampleQuadBezier([0.16, H - 0.08, 0.14], [0.22, hA, 0.7], [0.16, hA - W + 0.08, 0.14]),
                kind: 'fold',
              },
            ]
          : [
              {
                path: sampleQuadBezier([0, hA, 0.08], [0, bandY, 0.56], [0, bandY - bandH, 0.08]),
                arrowCurve: sampleQuadBezier([0.16, hA, 0.14], [0.22, bandY, 0.62], [0.16, bandY - bandH + 0.04, 0.14]),
                kind: 'fold',
              },
            ],
      dragGuide: e <= 0.52 ? { from: [0, H, 0], to: [0, hA - W, 0] } : { from: [0, hA, 0], to: [0, bandY - bandH, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 3: Rigid fold in half along center spine preserving flat weighted nose silhouette
  if (s === 3) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat',
      noseY: bandY,
      tailY: -H,
      halfW: W,
      targetCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
    });
  }

  // Step 4: Fold wide flat-nose rectangular wings rigidly down & outward
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'flat',
      noseY: bandY,
      tailY: -H,
      keelH,
      noseKeelH: keelH,
      wingSpan: W - keelH,
      wingFoldRatio: e,
      dihedralDeg: 5,
      activePart: 'wings',
    });
    const overlays = buildWingFoldOverlays({
      shape: 'flat',
      noseY: bandY,
      tailY: -H,
      keelH,
      noseKeelH: keelH,
      wingSpan: W - keelH,
      dihedralDeg: 5,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.3, 0], to: [0.68, 0.22, 0] },
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
    };
  }

  // Step 5: Fold both wingtips straight UP 90° into twin vertical stabilizers (翼端小翼!)
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'flat',
      noseY: bandY,
      tailY: -H,
      keelH,
      noseKeelH: keelH,
      wingSpan: W - keelH,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const bmWing = computeAirplaneWingMaps({
      shape: 'flat',
      noseY: bandY,
      tailY: -H,
      keelH,
      noseKeelH: keelH,
      wingSpan: W - keelH,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const wletDist = bmWing.wingletCutZ - keelH;
    const tipMidY = (-H + bandY) * 0.5;
    return {
      faces,
      creases: [
        {
          from: tiltAirplanePoint(bmWing.wingMapL(wletDist, -H, 0.02)),
          to: tiltAirplanePoint(bmWing.wingMapL(wletDist, bandY, 0.02)),
          kind: 'valley',
          label: '谷',
          labelT: 0.5,
        },
        {
          from: tiltAirplanePoint(bmWing.wingMapR(wletDist, -H, 0.02)),
          to: tiltAirplanePoint(bmWing.wingMapR(wletDist, bandY, 0.02)),
          kind: 'valley',
          label: '谷',
          labelT: 0.5,
        },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapL(W - keelH - 0.02, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapL(W - keelH - 0.02, tipMidY, 0.2)),
            tiltAirplanePoint(bmWing.wingMapL(wletDist, tipMidY, 0.24))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapL(W - keelH, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapL(W - keelH, tipMidY - 0.02, 0.24)),
            tiltAirplanePoint(bmWing.wingMapL(wletDist, tipMidY - 0.02, 0.28))
          ),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(W - keelH - 0.02, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapR(W - keelH - 0.02, tipMidY, 0.2)),
            tiltAirplanePoint(bmWing.wingMapR(wletDist, tipMidY, 0.24))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(W - keelH, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapR(W - keelH, tipMidY - 0.02, 0.24)),
            tiltAirplanePoint(bmWing.wingMapR(wletDist, tipMidY - 0.02, 0.28))
          ),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.56, 0.24, 0.56], to: [0.42, 0.48, 0.56] },
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
    };
  }

  // Step 6: Rear up-elevator + subtle right winglet turn trim -> horizontal 360° circular boomerang orbit!
  const orbiting = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const orbitAng = orbiting ? opts!.bobPhase! * 1.1 : 0;
  const faces = buildFoldedAirplane({
    color,
    shape: 'flat',
    noseY: bandY,
    tailY: -H,
    keelH,
    noseKeelH: keelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 5,
    wingletRatio: 1,
    elevatorDeg: 32 * e,
    rightWingletInDeg: 12 * e,
    activePart: orbiting ? 'none' : 'elevator',
  });

  const finalFaces = orbiting
    ? transformFaces(faces, (p) => {
        const banked = rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], -0.42);
        const spun = rotateAroundAxis(banked, [0, 0, 0], [0, 1, 0], orbitAng);
        return [spun[0] + Math.sin(orbitAng) * 0.26, spun[1], spun[2] + Math.cos(orbitAng) * 0.26 - 0.14];
      })
    : faces;

  const bmElevWing = computeAirplaneWingMaps({
    shape: 'flat',
    noseY: bandY,
    tailY: -H,
    keelH,
    noseKeelH: keelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 5,
    wingletRatio: 1,
    activePart: orbiting ? 'none' : 'elevator',
  });
  const wletDist = bmElevWing.wingletCutZ - keelH;

  return {
    faces: finalFaces,
    creases: orbiting
      ? []
      : [
          {
            from: tiltAirplanePoint(bmElevWing.wingMapL(wletDist, bmElevWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(bmElevWing.wingMapL(0.01, bmElevWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(bmElevWing.wingMapR(0.01, bmElevWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(bmElevWing.wingMapR(wletDist, bmElevWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
        ],
    targets: [],
    arrows: orbiting
      ? []
      : [
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.55, -H, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.55, -H + 0.03, 0.18)),
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.55, bmElevWing.elevCutY + 0.04, 0.22))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.6, -H, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.6, -H + 0.03, 0.22)),
              tiltAirplanePoint(bmElevWing.wingMapL(wletDist * 0.58, bmElevWing.elevCutY + 0.04, 0.26))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.55, -H, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.55, -H + 0.03, 0.18)),
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.55, bmElevWing.elevCutY + 0.04, 0.22))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.6, -H, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.6, -H + 0.03, 0.22)),
              tiltAirplanePoint(bmElevWing.wingMapR(wletDist * 0.58, bmElevWing.elevCutY + 0.04, 0.26))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.3, 0.2, 0.64], to: [0.3, 0.44, 0.54] },
    defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
  };
}

// ============================================================================
// 4. 冠軍超遠滑翔機 (Condor / Nakamura Lock Long-Distance Glider — 8 steps, Hard, D4=A)
// ============================================================================
export function buildDistancePlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(7, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#4F759B';
  const noseY = H - W; // 0.28
  const keelH = 0.16;
  const noseKeelH = 0.12;

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);
  if (s === 2) return buildNoseDownScene(e, color);
  if (s === 3) return buildNakamuraLockStepScene(e, color);

  // Step 4: Rigid mountain-fold cleanly in half with flat nose & Nakamura lock secured
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      halfW: W,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    });
  }

  // Step 5: Fold long sleek flat-nose wings rigidly down along low fuselage keel (ending flat at dihedralDeg=0 for S6)
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      keelH,
      noseKeelH,
      wingSpan: W - keelH,
      wingFoldRatio: e,
      dihedralDeg: 0,
      activePart: 'wings',
    });
    const overlays = buildWingFoldOverlays({
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      keelH,
      noseKeelH,
      wingSpan: W - keelH,
      dihedralDeg: 0,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.28, 0], to: [0.68, 0.22, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 6: Set optimal 12° upward Y-dihedral angle (locked 3/4 view matching S6 & S8)
  if (s === 6) {
    const faces = buildFoldedAirplane({
      color,
      shape: 'flat-nose',
      noseY,
      tailY: -H,
      keelH,
      noseKeelH,
      wingSpan: W - keelH,
      wingFoldRatio: 1,
      dihedralDeg: lerp(0, 12, e),
      activePart: 'wings',
    });
    return {
      faces,
      creases: [
        { from: tiltAirplanePoint([-0.024, -H, keelH + 0.01]), to: tiltAirplanePoint([-0.024, noseY, noseKeelH + 0.01]), kind: 'valley', label: '谷', labelT: 0.45 },
        { from: tiltAirplanePoint([0.024, -H, keelH + 0.01]), to: tiltAirplanePoint([0.024, noseY, noseKeelH + 0.01]), kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.58, 0.18, 0.2], [-0.58, 0.32, 0.2], [-0.54, 0.42, 0.2]),
          arrowCurve: sampleQuadBezier([-0.62, 0.2, 0.24], [-0.62, 0.34, 0.24], [-0.56, 0.44, 0.24]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.58, 0.18, 0.2], [0.58, 0.32, 0.2], [0.54, 0.42, 0.2]),
          arrowCurve: sampleQuadBezier([0.62, 0.2, 0.24], [0.62, 0.34, 0.24], [0.56, 0.44, 0.24]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.58, 0.18, 0.2], to: [0.54, 0.42, 0.2] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 7: Subtle upward trailing-edge trim (~18°) -> smooth long-distance soaring glide!
  const gliding = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const glideBob = gliding ? Math.sin(opts!.bobPhase! * 0.9) * 0.06 : 0;
  const glideRoll = gliding ? Math.sin(opts!.bobPhase! * 0.55) * 0.07 : 0;
  const faces = buildFoldedAirplane({
    color,
    shape: 'flat-nose',
    noseY,
    tailY: -H,
    keelH,
    noseKeelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    elevatorDeg: 18 * e,
    activePart: gliding ? 'none' : 'elevator',
  });

  const distWing = computeAirplaneWingMaps({
    shape: 'flat-nose',
    noseY,
    tailY: -H,
    keelH,
    noseKeelH,
    wingSpan: W - keelH,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    activePart: gliding ? 'none' : 'elevator',
  });
  const elevSpan = W - distWing.hingeZ(distWing.elevCutY);

  return {
    faces: transformFaces(faces, (p) => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], glideRoll), [0, glideBob, 0])),
    creases: gliding
      ? []
      : [
          {
            from: tiltAirplanePoint(distWing.wingMapL(elevSpan, distWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(distWing.wingMapL(0.01, distWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(distWing.wingMapR(0.01, distWing.elevCutY, 0.02)),
            to: tiltAirplanePoint(distWing.wingMapR(elevSpan, distWing.elevCutY, 0.02)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
        ],
    targets: [],
    arrows: gliding
      ? []
      : [
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.65, -H, 0.04)),
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.65, -H + 0.03, 0.16)),
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.65, distWing.elevCutY + 0.05, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.7, -H, 0.06)),
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.7, -H + 0.03, 0.2)),
              tiltAirplanePoint(distWing.wingMapL(elevSpan * 0.68, distWing.elevCutY + 0.05, 0.22))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.65, -H, 0.04)),
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.65, -H + 0.03, 0.16)),
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.65, distWing.elevCutY + 0.05, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.7, -H, 0.06)),
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.7, -H + 0.03, 0.2)),
              tiltAirplanePoint(distWing.wingMapR(elevSpan * 0.68, distWing.elevCutY + 0.05, 0.22))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.42, 0.22, 0.84], to: [0.42, 0.38, 0.72] },
    defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
  };
}
