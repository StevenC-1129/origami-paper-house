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
function buildCenterPreCreaseScene(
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
function buildNoseCornersScene(e: number, colorHex: string): PaperScene {
  const ang = e * Math.PI * 0.985;
  const TL = rotateAroundAxis([-W, H, 0], [0, H, 0], [-0.7071, -0.7071, 0], -ang);
  const TR = rotateAroundAxis([W, H, 0], [0, H, 0], [0.7071, -0.7071, 0], ang);
  TL[2] += 0.02 * e;
  TR[2] += 0.02 * e;
  return {
    faces: [
      { id: 'pl1-base', verts: [[-W, -H, 0], [W, -H, 0], [W, H - W, 0], [0, H, 0], [-W, H - W, 0]], frontIsColored: false, customHex: colorHex, group: 'base', layer: 0 },
      { id: 'pl1-fl', verts: [[-W, H - W, 0], [0, H, 0], TL], frontIsColored: false, customHex: colorHex, group: 'flap-l', layer: 1.8, active: true },
      { id: 'pl1-fr', verts: [[0, H, 0], [W, H - W, 0], TR], frontIsColored: false, customHex: colorHex, group: 'flap-r', layer: 1.8, active: true },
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

interface AirplaneWingOpts {
  noseY: number;
  tailY: number;
  keelH: number;
  noseKeelH?: number;
  wingSpan: number;
  wingSweepRatio?: number;
  wingFoldRatio: number;
  dihedralDeg?: number;
  wingletRatio?: number;
  activePart?: 'wings' | 'winglets' | 'elevator' | 'none';
}

function tiltAirplanePoint(p: Vec3): Vec3 {
  return rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], -Math.PI * 0.5 + 0.08);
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
  } = opts;
  const noseKeelH = opts.noseKeelH ?? 0;
  const wingSweepRatio = opts.wingSweepRatio ?? 0.81;
  const totalLen = noseY - tailY;
  const hingeZ = (y: number): number =>
    lerp(keelH, noseKeelH, (y - tailY) / totalLen);
  const hingeAxis: Vec3 = [0, totalLen, noseKeelH - keelH];
  const openAng = wingFoldRatio * (Math.PI * 0.5 + (dihedralDeg * Math.PI) / 180);
  const elevCutY = tailY + totalLen * 0.17;
  const hasWinglets = wingletRatio > 0 || activePart === 'winglets';
  const wingletCutX = wingSpan * (hasWinglets ? 0.78 : 1.0);
  const foldAngleFromFlat = (Math.PI * 0.5) - openAng; // 0 = flat horizontal, PI/2 = hanging straight down

  const wingMapL = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis(
      [-0.015 - xDist, y, hingeZ(y) + extraZ],
      [-0.015, tailY, keelH],
      hingeAxis,
      -foldAngleFromFlat
    );
  const wingMapR = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis(
      [0.015 + xDist, y, hingeZ(y) + extraZ],
      [0.015, tailY, keelH],
      hingeAxis,
      foldAngleFromFlat
    );
  const leadY = (xDist: number): number =>
    noseY - (xDist / wingSpan) * (totalLen * wingSweepRatio);

  return {
    totalLen,
    openAng,
    elevCutY,
    wingletCutX,
    hingeZ,
    wingMapL,
    wingMapR,
    leadY,
  };
}

// Helper to orient a flat XY folded plane (nose +Y, tail -Y, wings ±X) into a sleek 3D flying attitude
function buildFoldedAirplane(opts: AirplaneWingOpts & {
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
  } = opts;
  const noseKeelH = opts.noseKeelH ?? 0;

  const { openAng, elevCutY, wingletCutX, hingeZ, wingMapL, wingMapR, leadY } =
    computeAirplaneWingMaps(opts);
  const wingletAng = wingletRatio * (Math.PI * 0.5);
  const elevAng = (elevatorDeg * Math.PI) / 180;
  const rightInAng = (rightWingletInDeg * Math.PI) / 180;

  // Inner hinge slopes from tail Z = keelH to nose Z = noseKeelH (0 for razor-sharp dart nose)
  const hingeY_top = noseY;
  const hingeY_bot = tailY;
  const innerTailX = lerp(0.02, wingletCutX, 1);

  const rotateWingL = (p: Vec3): Vec3 => {
    const r = rotateAroundAxis(p, [-0.015, 0, keelH], [0, 1, 0], openAng);
    return r;
  };
  const rotateWingR = (p: Vec3): Vec3 => {
    const r = rotateAroundAxis(p, [0.015, 0, keelH], [0, 1, 0], -openAng);
    return r;
  };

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

  // Unused helper silencing guard
  void rotateWingL;
  void rotateWingR;

  const isRazorNose = noseKeelH < 0.005;
  const lockPeakZ = Math.max(0.025, hingeZ(noseY - 0.4) * 0.85);

  const faces: PaperFace[] = [
    // Left & right fuselage keel walls (triangular for razor-sharp nose, trapezoidal otherwise)
    {
      id: 'pl-keel-l',
      verts: isRazorNose
        ? [[-0.004, hingeY_top, 0], [-0.008, hingeY_bot, 0], [-0.015, hingeY_bot, keelH]]
        : [[-0.008, hingeY_top, 0], [-0.008, hingeY_bot, 0], [-0.015, hingeY_bot, keelH], [-0.015, hingeY_top, noseKeelH]],
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'keel',
      layer: 1.0,
    },
    {
      id: 'pl-keel-r',
      verts: isRazorNose
        ? [[0.004, hingeY_top, 0], [0.015, hingeY_bot, keelH], [0.008, hingeY_bot, 0]]
        : [[0.008, hingeY_top, 0], [0.015, hingeY_top, noseKeelH], [0.015, hingeY_bot, keelH], [0.008, hingeY_bot, 0]],
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'keel',
      layer: 1.0,
    },
    // Optional nose lock triangle accent
    ...(noseLock
      ? [
          {
            id: 'pl-nlock-l',
            verts: [[-0.018, noseY - 0.24, 0.015], [-0.018, noseY - 0.56, 0.015], [-0.022, noseY - 0.4, lockPeakZ]] as Vec3[],
            frontIsColored: false,
            doubleSidedColor: 'white' as const,
            customHex: color,
            group: 'lock',
            layer: 1.4,
          },
          {
            id: 'pl-nlock-r',
            verts: [[0.018, noseY - 0.24, 0.015], [0.022, noseY - 0.4, lockPeakZ], [0.018, noseY - 0.56, 0.015]] as Vec3[],
            frontIsColored: false,
            doubleSidedColor: 'white' as const,
            customHex: color,
            group: 'lock',
            layer: 1.4,
          },
        ]
      : []),
    // Left & right main wings (colored top, crisp cream-white underside!)
    {
      id: 'pl-wing-l',
      verts: [
        wingMapL(0, hingeY_top),
        wingMapL(wingletCutX, leadY(wingletCutX)),
        wingMapL(wingletCutX, elevCutY),
        wingMapL(0, elevCutY),
      ],
      frontIsColored: true,
      customHex: color,
      group: 'wing-l',
      layer: 2.0,
      active: activePart === 'wings',
    },
    {
      id: 'pl-wing-r',
      verts: [
        wingMapR(0, hingeY_top),
        wingMapR(0, elevCutY),
        wingMapR(wingletCutX, elevCutY),
        wingMapR(wingletCutX, leadY(wingletCutX)),
      ],
      frontIsColored: true,
      customHex: color,
      group: 'wing-r',
      layer: 2.0,
      active: activePart === 'wings',
    },
    // Trailing elevator strips (always attached cleanly to wings, bent upward on loop/boomerang/distance planes)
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
        frontIsColored: false,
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
        frontIsColored: false,
        customHex: color,
        group: 'wlet-r',
        layer: 2.5,
        active: activePart === 'winglets',
      }
    );
  }

  // Transform plane so nose points forward-up-right cleanly in 3D space
  return transformFaces(faces, (p) => {
    const tilted = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], -Math.PI * 0.5 + 0.08);
    return tilted;
  });
}

// Helper for mountain half-fold along center vertical spine (closing sheet in half):
// Phase A (0 -> 0.72): fold exact prior-step silhouette rigidly backward along Y spine in clear 3/4 view.
// Phase B (0.72 -> 1.0): smoothly pitch-tilt into exact flying attitude matching next step's fuselage!
function buildHalfFoldSpineScene(opts: {
  e: number;
  colorHex: string;
  shape: 'dart' | 'pentagon' | 'flat';
  noseY: number;
  tailY: number;
  halfW: number;
  shoulderY?: number;
  bandH?: number;
  keelH?: number;
}): PaperScene {
  const { e, colorHex, shape, noseY, tailY, halfW, keelH = 0.22 } = opts;
  const shoulderY = opts.shoulderY ?? noseY;
  const bandH = opts.bandH ?? 0.24;

  const p1 = Math.min(1, e / 0.72);
  const p2 = e > 0.72 ? easeInOutCubic((e - 0.72) / 0.28) : 0;
  const ang = easeInOutCubic(p1) * Math.PI * 0.49;
  const tiltAng = p2 * (-Math.PI * 0.5 + 0.08);

  const rotL = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], -ang);
  const rotR = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang);
  const xformL = (p: Vec3): Vec3 =>
    rotateAroundAxis(rotL(p), [0, 0, 0], [1, 0, 0], tiltAng);
  const xformR = (p: Vec3): Vec3 =>
    rotateAroundAxis(rotR(p), [0, 0, 0], [1, 0, 0], tiltAng);
  const xformSpine = (p: Vec3): Vec3 =>
    rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], tiltAng);

  let leftPoly: Vec3[];
  let rightPoly: Vec3[];
  if (shape === 'dart') {
    leftPoly = [[0, noseY, 0], [-halfW, shoulderY, 0], [-halfW, tailY, 0], [0, tailY, 0]];
    rightPoly = [[0, noseY, 0], [0, tailY, 0], [halfW, tailY, 0], [halfW, shoulderY, 0]];
  } else if (shape === 'pentagon') {
    leftPoly = [[0, noseY, 0], [-halfW, noseY - halfW, 0], [-halfW, tailY, 0], [0, tailY, 0]];
    rightPoly = [[0, noseY, 0], [0, tailY, 0], [halfW, tailY, 0], [halfW, noseY - halfW, 0]];
  } else {
    leftPoly = [[0, noseY, 0], [-halfW, noseY, 0], [-halfW, tailY, 0], [0, tailY, 0]];
    rightPoly = [[0, noseY, 0], [0, tailY, 0], [halfW, tailY, 0], [halfW, noseY, 0]];
  }

  const faces: PaperFace[] = [
    {
      id: 'hf-l',
      verts: leftPoly.map(xformL),
      frontIsColored: shape === 'dart' ? true : false,
      doubleSidedColor: shape === 'dart' ? 'colored' : undefined,
      customHex: colorHex,
      group: 'half-l',
      layer: 1.5,
      active: e <= 0.72,
    },
    {
      id: 'hf-r',
      verts: rightPoly.map(xformR),
      frontIsColored: shape === 'dart' ? true : false,
      doubleSidedColor: shape === 'dart' ? 'colored' : undefined,
      customHex: colorHex,
      group: 'half-r',
      layer: 1.5,
      active: e <= 0.72,
    },
  ];

  // Show exact colored folded nose layers cleanly matching the prior step!
  if (shape === 'flat') {
    const bandBot = noseY - bandH;
    faces.push(
      {
        id: 'hf-band-l',
        verts: ([[0, noseY, 0.015], [-halfW, noseY, 0.015], [-halfW, bandBot, 0.015], [0, bandBot, 0.015]] as Vec3[]).map(xformL),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-l',
        layer: 2.0,
        active: e <= 0.72,
      },
      {
        id: 'hf-band-r',
        verts: ([[0, noseY, 0.015], [0, bandBot, 0.015], [halfW, bandBot, 0.015], [halfW, noseY, 0.015]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.72,
      }
    );
  } else if (shape === 'pentagon') {
    faces.push(
      {
        id: 'hf-nose-l',
        verts: ([[0, noseY, 0.015], [-halfW, noseY - halfW, 0.015], [0, noseY - halfW, 0.015]] as Vec3[]).map(xformL),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-l',
        layer: 2.0,
        active: e <= 0.72,
      },
      {
        id: 'hf-nose-r',
        verts: ([[0, noseY, 0.015], [0, noseY - halfW, 0.015], [halfW, noseY - halfW, 0.015]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.72,
      }
    );
  } else {
    faces.push({
      id: 'hf-in-keel',
      verts: ([[0, noseY, 0.008], [-keelH * Math.cos(ang), tailY + 0.14, -keelH * Math.sin(ang) * 0.18], [0, tailY, 0.008]] as Vec3[]).map(xformL),
      frontIsColored: false,
      customHex: colorHex,
      group: 'inner',
      layer: 1.0,
    });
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
      e > 0.72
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
    defaultCamera: { yaw: lerp(-0.22, -0.84, p1) + p2 * 0.32, pitch: lerp(0.32, 0.26, p1) + p2 * 0.06, zoom: 1.0 },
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

  // Step 2: Exact rigid 22.5° dart nose fold (clipped inside hinges, no protruding side horns!)
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const xCut = W * tan225;
    const axisL: Vec3 = [-tan225, -1, 0];
    const axisR: Vec3 = [tan225, -1, 0];
    const cornerL = rotateAroundAxis([-W, H - W, 0.015], [0, H, 0.015], axisL, -ang);
    const cornerR = rotateAroundAxis([W, H - W, 0.015], [0, H, 0.015], axisR, ang);
    cornerL[2] += Math.sin(ang * 0.5) * 0.02 + 0.025 * e;
    cornerR[2] += Math.sin(ang * 0.5) * 0.02 + 0.025 * e;

    return {
      faces: [
        { id: 'dp2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, dartYHit, 0], [0, H, 0], [-W, dartYHit, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'dp2-in-l', verts: [[-xCut, H - W, 0.012], [0, H, 0.012], [0, H - W, 0.012]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-in-r', verts: [[0, H, 0.012], [xCut, H - W, 0.012], [0, H - W, 0.012]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-fl-top', verts: [[0, H, 0.015], cornerL, [-xCut, H - W, 0.015]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'flap-l', layer: 2.0, active: true },
        { id: 'dp2-fl-bot', verts: [[-xCut, H - W, 0.015], cornerL, [-W, dartYHit, 0.015]], frontIsColored: false, customHex: color, group: 'flap-l', layer: 2.0, active: true },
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

  // Step 3: Mountain fold in half along exact dart silhouette
  if (s === 3) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'dart',
      noseY: H,
      tailY: -H,
      halfW: W,
      shoulderY: dartYHit,
      keelH: 0.22,
    });
  }

  // Step 4: Fold both sleek delta wings down & outward
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 1.0,
      tailY: -0.82,
      keelH: 0.22,
      noseKeelH: 0,
      wingSpan: 0.72,
      wingSweepRatio: 0.81,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
    });
    return {
      faces,
      creases: [{ from: tiltAirplanePoint([0, -0.82, 0.22]), to: tiltAirplanePoint([0, 1.0, 0]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, -0.34, 0], [-0.52, 0.26, 0.12], [-0.72, 0.24, -0.18]),
          arrowCurve: sampleQuadBezier([-0.18, -0.26, 0.06], [-0.5, 0.34, 0.14], [-0.68, 0.28, -0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, -0.34, 0], [0.52, 0.26, 0.12], [0.72, 0.24, -0.18]),
          arrowCurve: sampleQuadBezier([0.18, -0.26, 0.06], [0.5, 0.34, 0.14], [0.68, 0.28, -0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.14, -0.34, 0], to: [0.72, 0.24, 0] },
      defaultCamera: { yaw: -0.52, pitch: 0.32, zoom: 1.05 },
    };
  }

  // Step 5: Animated dihedral angle adjustment (0° -> 12°) then gliding flight bob!
  const gliding = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const bob = gliding ? Math.sin(opts!.bobPhase!) * 0.08 : 0;
  const bank = gliding ? Math.sin(opts!.bobPhase! * 0.7) * 0.14 : 0;
  const baseFaces = buildFoldedAirplane({
    color,
    noseY: 1.0,
    tailY: -0.82,
    keelH: 0.22,
    noseKeelH: 0,
    wingSpan: 0.72,
    wingSweepRatio: 0.81,
    wingFoldRatio: 1,
    dihedralDeg: 12 * e,
    activePart: gliding ? 'none' : 'wings',
  });
  return {
    faces: transformFaces(baseFaces, (p) => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], bank), [0, bob, 0])),
    creases: gliding ? [] : [{ from: tiltAirplanePoint([0, -0.82, 0.22]), to: tiltAirplanePoint([0, 1.0, 0]), kind: 'valley', label: '谷', labelT: 0.45 }],
    targets: [],
    arrows: gliding
      ? []
      : [
          {
            path: sampleQuadBezier([-0.68, 0.22, 0.2], [-0.68, 0.36, 0.2], [-0.64, 0.46, 0.2]),
            arrowCurve: sampleQuadBezier([-0.72, 0.24, 0.24], [-0.72, 0.38, 0.24], [-0.66, 0.48, 0.24]),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier([0.68, 0.22, 0.2], [0.68, 0.36, 0.2], [0.64, 0.46, 0.2]),
            arrowCurve: sampleQuadBezier([0.72, 0.24, 0.24], [0.72, 0.38, 0.24], [0.66, 0.48, 0.24]),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.68, 0.22, 0.2], to: [0.64, 0.46, 0.2] },
    defaultCamera: { yaw: -0.44, pitch: 0.28, zoom: 1.06 },
  };
}

// ============================================================================
// 2. 垂直 360° 筋斗特技機 (Vertical Loop Plane — 7 steps, Medium)
// ============================================================================
export function buildLoopPlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#E8A838';

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);

  // Step 2: Fold entire pointed top triangle straight DOWN to weight the nose
  if (s === 2) {
    const hingeY = H - W; // 0.28
    const ang = e * Math.PI * 0.985;
    const tip = rotateAroundAxis([0, H, 0.02], [0, hingeY, 0.02], [1, 0, 0], ang);
    tip[2] += Math.sin(ang * 0.5) * 0.03;
    return {
      faces: [
        { id: 'lp2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hingeY, 0], [-W, hingeY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'lp2-tri', verts: [[-W, hingeY, 0.02], [W, hingeY, 0.02], tip], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose', layer: 2.0, active: true },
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

  // Step 3: Fold upper corners in to center (0..0.68), then lock center tab UP (0.68..1.0)!
  if (s === 3) {
    const hingeY = H - W;
    const lockY = hingeY - W + 0.24;
    const halfW = W * 0.5;
    const flapT = Math.min(1, e / 0.68);
    const lockT = e > 0.68 ? easeInOutCubic((e - 0.68) / 0.32) : 0;
    const fAng = flapT * Math.PI * 0.98;
    const lAng = lockT * Math.PI * 0.96;
    const TL = rotateAroundAxis([-W, hingeY, 0.02], [0, hingeY, 0.02], [-0.7071, -0.7071, 0], -fAng);
    const TR = rotateAroundAxis([W, hingeY, 0.02], [0, hingeY, 0.02], [0.7071, -0.7071, 0], fAng);
    const tabTip = rotateAroundAxis([0, hingeY - W, 0.04], [0, lockY, 0.04], [1, 0, 0], -lAng);
    return {
      faces: [
        { id: 'lp3-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hingeY - W, 0], [0, hingeY, 0], [-W, hingeY - W, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'lp3-nose-bg', verts: [[0, hingeY, 0.01], [-halfW, hingeY - halfW, 0.01], [-0.24, lockY, 0.01], [0.24, lockY, 0.01], [halfW, hingeY - halfW, 0.01]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose-bg', layer: 0.8 },
        { id: 'lp3-fl-top', verts: [[0, hingeY, 0.02], TL, [-halfW, hingeY - halfW, 0.02]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fl', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-fl-bot', verts: [[-halfW, hingeY - halfW, 0.02], TL, [-W, hingeY - W, 0.02]], frontIsColored: false, customHex: color, group: 'fl', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-fr-top', verts: [[0, hingeY, 0.02], [halfW, hingeY - halfW, 0.02], TR], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fr', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-fr-bot', verts: [[halfW, hingeY - halfW, 0.02], [W, hingeY - W, 0.02], TR], frontIsColored: false, customHex: color, group: 'fr', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-lock', verts: [[-0.24, lockY, 0.04], [0.24, lockY, 0.04], tabTip], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'lock', layer: e > 0.68 ? 2.5 : 0.9, active: e > 0.68 },
      ],
      creases:
        e <= 0.68
          ? [
              { from: [-W, hingeY - W, 0.05], to: [0, hingeY, 0.05], kind: 'valley' },
              { from: [0, hingeY, 0.05], to: [W, hingeY - W, 0.05], kind: 'valley' },
            ]
          : [{ from: [-0.26, lockY, 0.06], to: [0.26, lockY, 0.06], kind: 'valley' }],
      targets: [],
      arrows:
        e <= 0.68
          ? [
              {
                path: sampleQuadBezier([-W, hingeY, 0.08], [-W * 0.5, 0, 0.48], [-0.04, hingeY - W * 0.6, 0.08]),
                arrowCurve: sampleQuadBezier([-W * 0.9, hingeY - 0.04, 0.14], [-W * 0.48, 0.04, 0.54], [-0.08, hingeY - W * 0.56, 0.14]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([W, hingeY, 0.08], [W * 0.5, 0, 0.48], [0.04, hingeY - W * 0.6, 0.08]),
                arrowCurve: sampleQuadBezier([W * 0.9, hingeY - 0.04, 0.14], [W * 0.48, 0.04, 0.54], [0.08, hingeY - W * 0.56, 0.14]),
                kind: 'fold',
              },
            ]
          : [
              {
                path: sampleQuadBezier([0, hingeY - W, 0.1], [0, lockY, 0.42], [0, lockY + 0.2, 0.1]),
                arrowCurve: sampleQuadBezier([0.1, hingeY - W + 0.04, 0.14], [0.14, lockY + 0.02, 0.46], [0.1, lockY + 0.18, 0.14]),
                kind: 'fold',
              },
            ],
      dragGuide: { from: [-W, hingeY, 0], to: [0, hingeY - W * 0.6, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.98 },
    };
  }

  // Step 4: Mountain-fold in half along exact pentagon nose silhouette
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'pentagon',
      noseY: H - W,
      tailY: -H,
      halfW: W,
      keelH: 0.26,
    });
  }

  // Step 5: Fold wide glider wings down & outward
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.76,
      tailY: -0.84,
      keelH: 0.24,
      noseKeelH: 0,
      wingSpan: 0.84,
      wingSweepRatio: 0.55,
      wingFoldRatio: e,
      dihedralDeg: 5,
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: tiltAirplanePoint([0, -0.84, 0.24]), to: tiltAirplanePoint([0, 0.76, 0]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, -0.34, 0], [-0.58, 0.28, 0.12], [-0.84, 0.28, -0.14]),
          arrowCurve: sampleQuadBezier([-0.18, -0.26, 0.06], [-0.56, 0.36, 0.16], [-0.8, 0.32, -0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, -0.34, 0], [0.58, 0.28, 0.12], [0.84, 0.28, -0.14]),
          arrowCurve: sampleQuadBezier([0.18, -0.26, 0.06], [0.56, 0.36, 0.16], [0.8, 0.32, -0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.14, -0.34, 0], to: [0.82, 0.28, 0] },
      defaultCamera: { yaw: -0.52, pitch: 0.32, zoom: 1.04 },
    };
  }

  // Step 6: Rear elevator flaps bent UP 42° -> vertical 360° loop-the-loop celebration!
  const looping = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const loopAngle = looping ? (opts!.bobPhase! * 1.15) : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.76,
    tailY: -0.84,
    keelH: 0.24,
    noseKeelH: 0,
    wingSpan: 0.84,
    wingSweepRatio: 0.55,
    wingFoldRatio: 1,
    dihedralDeg: 6,
    elevatorDeg: 42 * e,
    activePart: looping ? 'none' : 'elevator',
    noseLock: true,
  });

  const finalFaces = looping
    ? transformFaces(faces, (p) => {
        const sP: Vec3 = [p[0] * 0.78, p[1] * 0.78, p[2] * 0.78];
        const pitched = rotateAroundAxis(sP, [0, 0, 0], [1, 0, 0], -loopAngle);
        return [pitched[0], pitched[1] + Math.sin(loopAngle) * 0.34, pitched[2] + Math.cos(loopAngle) * 0.34 - 0.18];
      })
    : faces;

  const loopWing = computeAirplaneWingMaps({
    noseY: 0.76,
    tailY: -0.84,
    keelH: 0.24,
    noseKeelH: 0,
    wingSpan: 0.84,
    wingSweepRatio: 0.55,
    wingFoldRatio: 1,
    dihedralDeg: 6,
    activePart: looping ? 'none' : 'elevator',
  });

  return {
    faces: finalFaces,
    creases: looping
      ? []
      : [
          {
            from: tiltAirplanePoint(loopWing.wingMapL(loopWing.wingletCutX, loopWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(loopWing.wingMapL(0.02, loopWing.elevCutY, 0.025)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(loopWing.wingMapR(0.02, loopWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(loopWing.wingMapR(loopWing.wingletCutX, loopWing.elevCutY, 0.025)),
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
              tiltAirplanePoint(loopWing.wingMapL(0.5, -0.84, 0.04)),
              tiltAirplanePoint(loopWing.wingMapL(0.5, -0.82, 0.22)),
              tiltAirplanePoint(loopWing.wingMapL(0.5, -0.7, 0.26))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapL(0.54, -0.84, 0.06)),
              tiltAirplanePoint(loopWing.wingMapL(0.54, -0.82, 0.26)),
              tiltAirplanePoint(loopWing.wingMapL(0.52, -0.7, 0.3))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapR(0.5, -0.84, 0.04)),
              tiltAirplanePoint(loopWing.wingMapR(0.5, -0.82, 0.22)),
              tiltAirplanePoint(loopWing.wingMapR(0.5, -0.7, 0.26))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(loopWing.wingMapR(0.54, -0.84, 0.06)),
              tiltAirplanePoint(loopWing.wingMapR(0.54, -0.82, 0.26)),
              tiltAirplanePoint(loopWing.wingMapR(0.52, -0.7, 0.3))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.5, 0.22, 0.74], to: [0.5, 0.52, 0.62] },
    defaultCamera: { yaw: -2.45, pitch: 0.32, zoom: 1.02 },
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

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);

  // Step 2: Weighted double-folded boomerang nose (Phase A: fold point down, Phase B: split cleanly along bandY and fold narrow front band down again)
  if (s === 2) {
    const hA = H - W; // 0.28
    const bandH = 0.24;
    const bandY = hA - bandH; // 0.04
    const cutX = W - bandH; // 0.48

    if (e <= 0.52) {
      const tA = easeInOutCubic(Math.min(1, e / 0.52));
      const angA = tA * Math.PI * 0.985;
      const tipA = rotateAroundAxis([0, H, 0.02], [0, hA, 0.02], [1, 0, 0], angA);
      tipA[2] += Math.sin(angA * 0.5) * 0.02;
      return {
        faces: [
          { id: 'bm2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hA, 0], [-W, hA, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
          { id: 'bm2-tri', verts: [[-W, hA, 0.02], [W, hA, 0.02], tipA], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose', layer: 2.0, active: true },
        ],
        creases: [{ from: [-W * 1.04, hA, 0.05], to: [W * 1.04, hA, 0.05], kind: 'valley' }],
        targets: [{ verts: [[-W, hA, 0.03], [W, hA, 0.03], [0, hA - W, 0.03]], label: '機鼻折下' }],
        arrows: [
          {
            path: sampleQuadBezier([0, H, 0.08], [0, hA, 0.64], [0, hA - W, 0.08]),
            arrowCurve: sampleQuadBezier([0.16, H - 0.08, 0.14], [0.22, hA, 0.7], [0.16, hA - W + 0.08, 0.14]),
            kind: 'fold',
          },
        ],
        dragGuide: { from: [0, H, 0], to: [0, hA - W, 0] },
        sortByLayer: true,
        defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
      };
    }

    const tB = easeInOutCubic((e - 0.52) / 0.48);
    const angB = tB * Math.PI * 0.985;
    const rotB = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, bandY, 0.03], [1, 0, 0], angB);
    const bRL = rotB([-W, hA, 0.02]);
    const bRR = rotB([W, hA, 0.02]);
    const tRL = rotB([-W, hA, 0.03]);
    const tRR = rotB([W, hA, 0.03]);

    return {
      faces: [
        { id: 'bm2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, bandY, 0], [-W, bandY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'bm2-tri-low', verts: [[-cutX, bandY, 0.015], [cutX, bandY, 0.015], [0, hA - W, 0.015]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'nose-low', layer: 1.0 },
        { id: 'bm2-band-base', verts: [[-W, bandY, 0.02], [W, bandY, 0.02], bRR, bRL], frontIsColored: false, customHex: color, group: 'band', layer: 2.0, active: true },
        { id: 'bm2-tri-band', verts: [[-cutX, bandY, 0.03], [cutX, bandY, 0.03], tRR, tRL], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'band-nose', layer: 2.4, active: true },
      ],
      creases: [{ from: [-W * 1.04, bandY, 0.06], to: [W * 1.04, bandY, 0.06], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, hA, 0.08], [0, bandY, 0.56], [0, bandY - bandH, 0.08]),
          arrowCurve: sampleQuadBezier([0.16, hA, 0.14], [0.22, bandY, 0.62], [0.16, bandY - bandH + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, hA, 0], to: [0, bandY - bandH, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 3: Fold in half along center spine preserving flat weighted nose silhouette
  if (s === 3) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat',
      noseY: H - W - 0.24,
      tailY: -H,
      halfW: W,
      bandH: 0.24,
      keelH: 0.2,
    });
  }

  // Step 4: Fold wide flat-nose rectangular wings down & outward
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.62,
      tailY: -0.63,
      keelH: 0.22,
      noseKeelH: 0.22,
      wingSpan: 0.74,
      wingSweepRatio: 0,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
    });
    return {
      faces,
      creases: [{ from: tiltAirplanePoint([0, -0.63, 0.22]), to: tiltAirplanePoint([0, 0.62, 0.22]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, -0.3, 0], [-0.56, 0.24, 0.1], [-0.74, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([-0.18, -0.22, 0.06], [-0.54, 0.32, 0.14], [-0.7, 0.26, -0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, -0.3, 0], [0.56, 0.24, 0.1], [0.74, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([0.18, -0.22, 0.06], [0.54, 0.32, 0.14], [0.7, 0.26, -0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.14, -0.3, 0], to: [0.74, 0.22, 0] },
      defaultCamera: { yaw: -0.52, pitch: 0.32, zoom: 1.04 },
    };
  }

  // Step 5: Fold both wingtips straight UP 90° into twin vertical stabilizers (翼端小翼!)
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.62,
      tailY: -0.63,
      keelH: 0.22,
      noseKeelH: 0.22,
      wingSpan: 0.74,
      wingSweepRatio: 0,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const bmWing = computeAirplaneWingMaps({
      noseY: 0.62,
      tailY: -0.63,
      keelH: 0.22,
      noseKeelH: 0.22,
      wingSpan: 0.74,
      wingSweepRatio: 0,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const tipMidY = (-0.63 + bmWing.leadY(0.74)) * 0.5;
    return {
      faces,
      creases: [
        {
          from: tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, -0.63, 0.025)),
          to: tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, bmWing.leadY(bmWing.wingletCutX), 0.025)),
          kind: 'valley',
          label: '谷',
          labelT: 0.5,
        },
        {
          from: tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, -0.63, 0.025)),
          to: tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, bmWing.leadY(bmWing.wingletCutX), 0.025)),
          kind: 'valley',
          label: '谷',
          labelT: 0.5,
        },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapL(0.72, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapL(0.72, tipMidY, 0.22)),
            tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, tipMidY, 0.26))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapL(0.74, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapL(0.74, tipMidY - 0.02, 0.26)),
            tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, tipMidY - 0.02, 0.3))
          ),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(0.72, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapR(0.72, tipMidY, 0.22)),
            tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, tipMidY, 0.26))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(0.74, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapR(0.74, tipMidY - 0.02, 0.26)),
            tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, tipMidY - 0.02, 0.3))
          ),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.74, 0.24, 0.56], to: [0.58, 0.48, 0.56] },
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.05 },
    };
  }

  // Step 6: Rear up-elevator + subtle right winglet turn trim -> horizontal 360° circular boomerang orbit!
  const orbiting = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const orbitAng = orbiting ? opts!.bobPhase! * 1.1 : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.62,
    tailY: -0.63,
    keelH: 0.22,
    noseKeelH: 0.22,
    wingSpan: 0.74,
    wingSweepRatio: 0,
    wingFoldRatio: 1,
    dihedralDeg: 5,
    wingletRatio: 1,
    elevatorDeg: 32 * e,
    rightWingletInDeg: 12 * e,
    activePart: orbiting ? 'none' : 'elevator',
  });

  const finalFaces = orbiting
    ? transformFaces(faces, (p) => {
        const sP: Vec3 = [p[0] * 0.76, p[1] * 0.76, p[2] * 0.76];
        const banked = rotateAroundAxis(sP, [0, 0, 0], [0, 0, 1], -0.42);
        const spun = rotateAroundAxis(banked, [0, 0, 0], [0, 1, 0], orbitAng);
        return [spun[0] + Math.sin(orbitAng) * 0.3, spun[1], spun[2] + Math.cos(orbitAng) * 0.3 - 0.14];
      })
    : faces;

  const bmElevWing = computeAirplaneWingMaps({
    noseY: 0.62,
    tailY: -0.63,
    keelH: 0.22,
    noseKeelH: 0.22,
    wingSpan: 0.74,
    wingSweepRatio: 0,
    wingFoldRatio: 1,
    dihedralDeg: 5,
    wingletRatio: 1,
    activePart: orbiting ? 'none' : 'elevator',
  });

  return {
    faces: finalFaces,
    creases: orbiting
      ? []
      : [
          {
            from: tiltAirplanePoint(bmElevWing.wingMapL(bmElevWing.wingletCutX, bmElevWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(bmElevWing.wingMapL(0.02, bmElevWing.elevCutY, 0.025)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(bmElevWing.wingMapR(0.02, bmElevWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(bmElevWing.wingMapR(bmElevWing.wingletCutX, bmElevWing.elevCutY, 0.025)),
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
              tiltAirplanePoint(bmElevWing.wingMapL(0.36, -0.63, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.36, -0.61, 0.2)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.36, -0.5, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapL(0.38, -0.63, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.38, -0.61, 0.24)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.38, -0.5, 0.28))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(0.36, -0.63, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.36, -0.61, 0.2)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.36, -0.5, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(0.38, -0.63, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.38, -0.61, 0.24)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.38, -0.5, 0.28))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.36, 0.2, 0.58], to: [0.36, 0.44, 0.48] },
    defaultCamera: { yaw: -2.4, pitch: 0.34, zoom: 1.02 },
  };
}

// ============================================================================
// 4. 冠軍超遠滑翔機 (Suzanne Long-Distance Glider — 8 steps, Hard)
// ============================================================================
export function buildDistancePlaneScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(7, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const color = opts?.primaryHex || '#4F759B';
  const xY = H - W; // 0.28 — horizontal intersection of the two 45° diagonals

  // Step 0: Diagonal X pre-crease at top of sheet (Phase A: TR->left edge, Phase B: TL->right edge)
  if (s === 0) {
    const phaseA = e <= 0.5;
    const pFrac = phaseA ? Math.sin((e / 0.5) * Math.PI) : Math.sin(((e - 0.5) / 0.5) * Math.PI);
    const foldAng = pFrac * Math.PI * 0.88;
    const tipR: Vec3 = phaseA
      ? rotateAroundAxis([W, H, 0.02], [-W, H, 0.02], [0.7071, -0.7071, 0], foldAng)
      : [W, H, 0.01];
    const tipL: Vec3 = !phaseA
      ? rotateAroundAxis([-W, H, 0.02], [W, H, 0.02], [-0.7071, -0.7071, 0], -foldAng)
      : [-W, H, 0.01];

    return {
      faces: [
        { id: 'ds0-base', verts: [[-W, -H, 0], [W, -H, 0], [W, H - W * 2, 0], [-W, H - W * 2, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds0-top', verts: phaseA ? [[-W, H - W * 2, 0], [W, H - W * 2, 0], [-W, H, 0]] : [[-W, H - W * 2, 0], [W, H - W * 2, 0], [W, H, 0]], frontIsColored: false, customHex: color, group: 'top', layer: 0.4 },
        { id: 'ds0-flap', verts: phaseA ? [[-W, H, 0.02], [W, H - W * 2, 0.02], tipR] : [[W, H, 0.02], [-W, H - W * 2, 0.02], tipL], frontIsColored: false, customHex: color, group: 'flap', layer: 2.0, active: true },
      ],
      creases: [
        { from: [-W, H, 0.04], to: [W, H - W * 2, 0.04], kind: 'valley' },
        { from: [W, H, 0.04], to: [-W, H - W * 2, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: phaseA
            ? sampleQuadBezier([W, H, 0.08], [0, xY + 0.14, 0.6], [-W, H - W * 2, 0.08])
            : sampleQuadBezier([-W, H, 0.08], [0, xY + 0.14, 0.6], [W, H - W * 2, 0.08]),
          arrowCurve: phaseA
            ? sampleQuadBezier([W * 0.9, H - 0.06, 0.14], [0, xY + 0.2, 0.66], [-W * 0.9, H - W * 2 + 0.06, 0.14])
            : sampleQuadBezier([-W * 0.9, H - 0.06, 0.14], [0, xY + 0.2, 0.66], [W * 0.9, H - W * 2 + 0.06, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [W, H, 0], to: [-W, H - W * 2, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.96 },
    };
  }

  // Step 1: Fold top band straight DOWN along horizontal line through X intersection (y = xY)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const tl = rotateAroundAxis([-W, H, 0.02], [0, xY, 0.02], [1, 0, 0], ang);
    const tr = rotateAroundAxis([W, H, 0.02], [0, xY, 0.02], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'ds1-base', verts: [[-W, -H, 0], [W, -H, 0], [W, xY, 0], [-W, xY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds1-top', verts: [[-W, xY, 0.02], [W, xY, 0.02], tr, tl], frontIsColored: false, customHex: color, group: 'top-flap', layer: 2.0, active: true },
      ],
      creases: [
        { from: [-W * 1.04, xY, 0.05], to: [W * 1.04, xY, 0.05], kind: 'valley' },
        { from: [-W, xY, 0.02], to: [W, xY, 0.02], kind: 'reference' },
      ],
      targets: [{ verts: [[-W, xY, 0.03], [W, xY, 0.03], [W, xY - W, 0.03], [-W, xY - W, 0.03]], label: '交叉線對折' }],
      arrows: [
        {
          path: sampleQuadBezier([0, H, 0.08], [0, xY, 0.68], [0, xY - W, 0.08]),
          arrowCurve: sampleQuadBezier([0.16, H - 0.06, 0.14], [0.22, xY, 0.74], [0.16, xY - W + 0.06, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, H, 0], to: [0, xY - W, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 2: Fold upper-left & upper-right corners along 45° creases to center line (double weighted nose)
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const TL = rotateAroundAxis([-W, xY, 0.02], [0, xY, 0.02], [-0.7071, -0.7071, 0], -ang);
    const TR = rotateAroundAxis([W, xY, 0.02], [0, xY, 0.02], [0.7071, -0.7071, 0], ang);
    TL[2] += 0.022 * e;
    TR[2] += 0.022 * e;
    return {
      faces: [
        { id: 'ds2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, xY - W, 0], [0, xY, 0], [-W, xY - W, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds2-band-bg', verts: [[-W, xY - W, 0.008], [W, xY - W, 0.008], [0, xY, 0.008]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'band-bg', layer: 0.7 },
        { id: 'ds2-fl', verts: [[-W, xY - W, 0.02], [0, xY, 0.02], TL], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fl', layer: 2.0, active: true },
        { id: 'ds2-fr', verts: [[0, xY, 0.02], [W, xY - W, 0.02], TR], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fr', layer: 2.0, active: true },
      ],
      creases: [
        { from: [-W, xY - W, 0.05], to: [0, xY, 0.05], kind: 'valley' },
        { from: [0, xY, 0.05], to: [W, xY - W, 0.05], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-W, xY, 0.08], [-W * 0.54, xY - W * 0.38, 0.5], [-0.04, xY - W, 0.08]),
          arrowCurve: sampleQuadBezier([-W * 0.9, xY - 0.04, 0.14], [-W * 0.52, xY - W * 0.34, 0.56], [-0.08, xY - W + 0.04, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([W, xY, 0.08], [W * 0.54, xY - W * 0.38, 0.5], [0.04, xY - W, 0.08]),
          arrowCurve: sampleQuadBezier([W * 0.9, xY - 0.04, 0.14], [W * 0.52, xY - W * 0.34, 0.56], [0.08, xY - W + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-W, xY, 0], to: [0, xY - W, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.98 },
    };
  }

  // Step 3: Fold small center locking triangle UPWARD 180° (Suzanne/Nakamura lock!)
  if (s === 3) {
    const lockH = xY - W + 0.24;
    const ang = e * Math.PI * 0.98;
    const tip = rotateAroundAxis([0, xY - W, 0.04], [0, lockH, 0.04], [1, 0, 0], -ang);
    return {
      faces: [
        { id: 'ds3-base', verts: [[-W, -H, 0], [W, -H, 0], [W, xY - W, 0], [0, xY, 0], [-W, xY - W, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds3-band-bg', verts: [[-W, xY - W, 0.008], [W, xY - W, 0.008], [0, xY, 0.008]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'band-bg', layer: 0.7 },
        { id: 'ds3-fl', verts: [[-W, xY - W, 0.02], [0, xY, 0.02], [0, xY - W, 0.02]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fl', layer: 1.4 },
        { id: 'ds3-fr', verts: [[0, xY, 0.02], [W, xY - W, 0.02], [0, xY - W, 0.02]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'fr', layer: 1.4 },
        { id: 'ds3-lock', verts: [[-0.26, lockH, 0.04], [0.26, lockH, 0.04], tip], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: 'lock', layer: 2.5, active: true },
      ],
      creases: [{ from: [-0.3, lockH, 0.06], to: [0.3, lockH, 0.06], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, xY - W, 0.1], [0, lockH, 0.44], [0, lockH + 0.24, 0.1]),
          arrowCurve: sampleQuadBezier([0.12, xY - W + 0.04, 0.14], [0.16, lockH + 0.02, 0.48], [0.12, lockH + 0.22, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, xY - W, 0], to: [0, lockH + 0.24, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 1.02 },
    };
  }

  // Step 4: Mountain-fold cleanly in half with nose lock secured
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'pentagon',
      noseY: xY,
      tailY: -H,
      halfW: W,
      keelH: 0.18,
    });
  }

  // Step 5: Fold long sleek wings down along a low fuselage keel
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.9,
      tailY: -0.84,
      keelH: 0.18,
      noseKeelH: 0,
      wingSpan: 0.9,
      wingSweepRatio: 0.55,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: tiltAirplanePoint([0, -0.84, 0.18]), to: tiltAirplanePoint([0, 0.9, 0]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, -0.28, 0], [-0.6, 0.24, 0.1], [-0.88, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([-0.18, -0.2, 0.06], [-0.58, 0.32, 0.14], [-0.84, 0.26, -0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, -0.28, 0], [0.6, 0.24, 0.1], [0.88, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([0.18, -0.2, 0.06], [0.58, 0.32, 0.14], [0.84, 0.26, -0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.14, -0.28, 0], to: [0.88, 0.22, 0] },
      defaultCamera: { yaw: -0.52, pitch: 0.32, zoom: 1.04 },
    };
  }

  // Step 6: Set optimal 12° upward Y-dihedral angle (front-3/4 view)
  if (s === 6) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.9,
      tailY: -0.84,
      keelH: 0.18,
      noseKeelH: 0,
      wingSpan: 0.9,
      wingSweepRatio: 0.55,
      wingFoldRatio: 1,
      dihedralDeg: lerp(0, 12, e),
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: tiltAirplanePoint([0, -0.84, 0.18]), to: tiltAirplanePoint([0, 0.9, 0]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.82, 0.18, 0.2], [-0.82, 0.32, 0.2], [-0.78, 0.42, 0.2]),
          arrowCurve: sampleQuadBezier([-0.86, 0.2, 0.24], [-0.86, 0.34, 0.24], [-0.8, 0.44, 0.24]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.82, 0.18, 0.2], [0.82, 0.32, 0.2], [0.78, 0.42, 0.2]),
          arrowCurve: sampleQuadBezier([0.86, 0.2, 0.24], [0.86, 0.34, 0.24], [0.8, 0.44, 0.24]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.82, 0.18, 0.2], to: [0.78, 0.42, 0.2] },
      defaultCamera: { yaw: -0.14, pitch: 0.12, zoom: 1.06 },
    };
  }

  // Step 7: Subtle upward trailing-edge trim (~15°) -> smooth long-distance soaring glide!
  const gliding = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const glideBob = gliding ? Math.sin(opts!.bobPhase! * 0.9) * 0.06 : 0;
  const glideRoll = gliding ? Math.sin(opts!.bobPhase! * 0.55) * 0.07 : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.9,
    tailY: -0.84,
    keelH: 0.18,
    noseKeelH: 0,
    wingSpan: 0.9,
    wingSweepRatio: 0.55,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    elevatorDeg: 24 * e,
    activePart: gliding ? 'none' : 'elevator',
    noseLock: true,
  });

  const distWing = computeAirplaneWingMaps({
    noseY: 0.9,
    tailY: -0.84,
    keelH: 0.18,
    noseKeelH: 0,
    wingSpan: 0.9,
    wingSweepRatio: 0.55,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    activePart: gliding ? 'none' : 'elevator',
  });

  return {
    faces: transformFaces(faces, (p) => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], glideRoll), [0, glideBob, 0])),
    creases: gliding
      ? []
      : [
          {
            from: tiltAirplanePoint(distWing.wingMapL(distWing.wingletCutX, distWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(distWing.wingMapL(0.02, distWing.elevCutY, 0.025)),
            kind: 'valley',
            label: '谷',
            labelT: 0.45,
          },
          {
            from: tiltAirplanePoint(distWing.wingMapR(0.02, distWing.elevCutY, 0.025)),
            to: tiltAirplanePoint(distWing.wingMapR(distWing.wingletCutX, distWing.elevCutY, 0.025)),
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
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.84, 0.04)),
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.82, 0.16)),
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.7, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapL(0.54, -0.84, 0.06)),
              tiltAirplanePoint(distWing.wingMapL(0.54, -0.82, 0.2)),
              tiltAirplanePoint(distWing.wingMapL(0.52, -0.7, 0.22))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.84, 0.04)),
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.82, 0.16)),
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.7, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(0.54, -0.84, 0.06)),
              tiltAirplanePoint(distWing.wingMapR(0.54, -0.82, 0.2)),
              tiltAirplanePoint(distWing.wingMapR(0.52, -0.7, 0.22))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.5, 0.22, 0.8], to: [0.5, 0.38, 0.7] },
    defaultCamera: { yaw: -2.42, pitch: 0.3, zoom: 1.02 },
  };
}
