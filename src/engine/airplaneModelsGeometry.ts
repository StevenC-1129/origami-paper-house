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
}

export function tiltAirplanePoint(p: Vec3): Vec3 {
  // Tilt slightly forward toward viewer so wing normals stay solidly positive-Z on both left & right wings
  return rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], -Math.PI * 0.5 + 0.14);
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
  const noseFlatSpan = opts.noseFlatSpan ?? 0;
  const wingSweepRatio = opts.wingSweepRatio ?? 0.81;
  const totalLen = noseY - tailY;
  const hingeZ = (y: number): number =>
    lerp(keelH, noseKeelH, (y - tailY) / totalLen);
  const hingeAxis: Vec3 = [0, totalLen, noseKeelH - keelH];
  const dihedralRad = (dihedralDeg * Math.PI) / 180;
  const openAng = wingFoldRatio * (Math.PI * 0.5 + dihedralRad);
  const elevCutY = tailY + totalLen * 0.17;
  const hasWinglets = wingletRatio > 0 || activePart === 'winglets';
  const wingletCutX = wingSpan * (hasWinglets ? 0.78 : 1.0);
  // Start vertical-UP (+Z) at wingFoldRatio=0 and fold outward/downward to horizontal + dihedralRad at wingFoldRatio=1
  const foldAngleFromFlat = lerp(Math.PI * 0.5, dihedralRad, wingFoldRatio);

  const wingMapL = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis(
      [-0.015 - xDist, y, hingeZ(y) + extraZ],
      [-0.015, tailY, keelH],
      hingeAxis,
      foldAngleFromFlat
    );
  const wingMapR = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis(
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
    hingeZ,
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
}): { creases: PaperScene['creases']; arrows: PaperScene['arrows'] } {
  const { noseY, tailY, keelH, noseKeelH = 0, wingSpan, wingSweepRatio = 0.81, dihedralDeg = 4 } = opts;
  const w0 = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 0, dihedralDeg });
  const wMid = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 0.45, dihedralDeg });
  const w1 = computeAirplaneWingMaps({ noseY, tailY, keelH, noseKeelH, wingSpan, wingSweepRatio, wingFoldRatio: 1, dihedralDeg });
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
  } = opts;
  const noseKeelH = opts.noseKeelH ?? 0;

  const { openAng, elevCutY, wingletCutX, hingeZ, wingMapL, wingMapR, leadY, noseFlatSpan } =
    computeAirplaneWingMaps(opts);
  const wingletAng = wingletRatio * (Math.PI * 0.5);
  const elevAng = (elevatorDeg * Math.PI) / 180;
  const rightInAng = (rightWingletInDeg * Math.PI) / 180;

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
 * Fold entire pointed top triangle straight DOWN to weight the nose (tip lands at y = hingeY - W).
 */
function buildNoseDownScene(e: number, color: string): PaperScene {
  const hingeY = H - W; // 0.28
  const ang = e * Math.PI * 0.985;
  const tip = rotateAroundAxis([0, H, 0.02], [0, hingeY, 0.02], [1, 0, 0], ang);
  tip[2] += Math.sin(ang * 0.5) * 0.03;
  return {
    faces: [
      { id: 'nl2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hingeY, 0], [-W, hingeY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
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
 * Phase B folds that triangle UP 180° around y = lockY to lock both flaps.
 */
function buildNakamuraLockStepScene(e: number, color: string): PaperScene {
  const hingeY = H - W; // 0.28
  const flatHalfW = W * (9.5 / 29); // ≈ 0.2228 (matches CP 40.5/59.5)
  const wingEdgeCutY = hingeY - (W - flatHalfW); // ≈ -0.1772 (45° crease hits outer edge x=±W)
  const tipBotY = hingeY - W; // -0.40 (CP y=68)
  const lockY = tipBotY + (10 / 29) * W; // ≈ -0.1655 (CP y=58, exposes height 0.2345 lock triangle!)
  const lockHalfW = lockY - tipBotY; // exact half-width on 45° nose triangle!

  const flapT = Math.min(1, e / 0.68);
  const lockT = e > 0.68 ? easeInOutCubic((e - 0.68) / 0.32) : 0;
  const fAng = flapT * Math.PI * 0.98;
  const lAng = lockT * Math.PI * 0.96;

  // 45° creases from (±flatHalfW, hingeY) down-outward to (±W, wingEdgeCutY)
  const TL = rotateAroundAxis([-W, hingeY, 0.02], [-flatHalfW, hingeY, 0.02], [-0.7071, -0.7071, 0], -fAng);
  const TR = rotateAroundAxis([W, hingeY, 0.02], [flatHalfW, hingeY, 0.02], [0.7071, -0.7071, 0], fAng);
  const tabTip = rotateAroundAxis([0, tipBotY, 0.04], [0, lockY, 0.04], [1, 0, 0], -lAng);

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
      // Colored nose triangle remaining underneath the folded corners (leaving bottom lock tip exposed!)
      {
        id: 'nk-nose-bg',
        verts: [[-flatHalfW, hingeY, 0.01], [flatHalfW, hingeY, 0.01], [W, wingEdgeCutY, 0.01], [lockHalfW, lockY, 0.01], [-lockHalfW, lockY, 0.01], [-W, wingEdgeCutY, 0.01]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: 'nose-bg',
        layer: 0.7,
      },
      // Left upper corner flap folding rigidly inward (outer white -> inner colored)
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
      // Right upper corner flap folding rigidly inward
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
      // Exposed bottom locking triangle folding UP 180° around y = lockY in Phase B!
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

// Helper for mountain half-fold along center vertical spine (closing sheet in half):
// Phase A (0 -> 0.72): fold exact prior-step silhouette rigidly backward along Y spine in clear 3/4 view.
// Phase B (0.72 -> 1.0): smoothly roll keel-down 180° around Y, scale to wingFold bounds, and tilt into exact flying attitude!
function buildHalfFoldSpineScene(opts: {
  e: number;
  colorHex: string;
  shape: 'dart' | 'pentagon' | 'flat-nose' | 'flat';
  noseY: number;
  tailY: number;
  halfW: number;
  shoulderY?: number;
  bandH?: number;
  keelH?: number;
  targetNoseY?: number;
  targetTailY?: number;
  targetTopZ?: number;
  targetCamera?: { yaw: number; pitch: number; zoom: number };
}): PaperScene {
  const { e, colorHex, shape, noseY, tailY, halfW } = opts;
  const shoulderY = opts.shoulderY ?? noseY;
  const bandH = opts.bandH ?? 0.24;
  const tgtNoseY = opts.targetNoseY ?? noseY;
  const tgtTailY = opts.targetTailY ?? tailY;
  const tgtTopZ = opts.targetTopZ ?? halfW;

  const p1 = Math.min(1, e / 0.62);
  const p2 = e > 0.62 ? easeInOutCubic((e - 0.62) / 0.38) : 0;
  const ang = easeInOutCubic(p1) * Math.PI * 0.49;
  const rollAng = Math.PI * p2;
  const tiltAng = p2 * (-Math.PI * 0.5 + 0.14);

  const scaleAndTilt = (p: Vec3): Vec3 => {
    const rolled = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rollAng);
    const yNorm = (rolled[1] - tailY) / Math.max(1e-4, noseY - tailY);
    const yMapped = lerp(rolled[1], lerp(tgtTailY, tgtNoseY, yNorm), p2);
    const zScale = lerp(1, tgtTopZ / Math.max(0.05, halfW), p2);
    const zMapped = rolled[2] >= 0 ? rolled[2] * zScale : rolled[2];
    return rotateAroundAxis([rolled[0], yMapped, zMapped], [0, 0, 0], [1, 0, 0], tiltAng);
  };

  const rotL = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], -ang);
  const rotR = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang);
  const xformL = (p: Vec3): Vec3 => scaleAndTilt(rotL(p));
  const xformR = (p: Vec3): Vec3 => scaleAndTilt(rotR(p));
  const xformSpine = (p: Vec3): Vec3 => scaleAndTilt(p);

  const flatNoseHalfW = halfW * (9.5 / 29);
  const flatNoseShoulderY = noseY - (halfW - flatNoseHalfW);
  const tipBotY = noseY - halfW;
  const lockY = tipBotY + (10 / 29) * halfW;
  const lockHalfW = lockY - tipBotY;

  let leftPoly: Vec3[];
  let rightPoly: Vec3[];
  if (shape === 'dart') {
    leftPoly = [[0, noseY, 0], [-halfW, shoulderY, 0], [-halfW, tailY, 0], [0, tailY, 0]];
    rightPoly = [[0, noseY, 0], [0, tailY, 0], [halfW, tailY, 0], [halfW, shoulderY, 0]];
  } else if (shape === 'flat-nose') {
    leftPoly = [[0, noseY, 0], [-flatNoseHalfW, noseY, 0], [-halfW, flatNoseShoulderY, 0], [-halfW, tailY, 0], [0, tailY, 0]];
    rightPoly = [[0, noseY, 0], [0, tailY, 0], [halfW, tailY, 0], [halfW, flatNoseShoulderY, 0], [flatNoseHalfW, noseY, 0]];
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
      frontIsColored: false,
      doubleSidedColor: 'white',
      customHex: colorHex,
      group: 'half-l',
      layer: 1.5,
      active: e <= 0.62,
    },
    {
      id: 'hf-r',
      verts: rightPoly.map(xformR),
      frontIsColored: false,
      doubleSidedColor: 'white',
      customHex: colorHex,
      group: 'half-r',
      layer: 1.5,
      active: e <= 0.62,
    },
  ];

  // Show exact colored folded nose layers cleanly matching the prior step!
  if (shape === 'dart') {
    faces.push(
      {
        id: 'hf-dart-l',
        verts: ([[0, noseY, 0.014], [-halfW, shoulderY, 0.014], [0, noseY - halfW * Math.SQRT2, 0.014]] as Vec3[]).map(xformL),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-l',
        layer: 2.0,
        active: e <= 0.62,
      },
      {
        id: 'hf-dart-r',
        verts: ([[0, noseY, 0.014], [0, noseY - halfW * Math.SQRT2, 0.014], [halfW, shoulderY, 0.014]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.62,
      }
    );
  } else if (shape === 'flat-nose') {
    faces.push(
      {
        id: 'hf-nk-l',
        verts: ([[0, noseY, 0.012], [-flatNoseHalfW, noseY, 0.012], [-halfW, flatNoseShoulderY, 0.012], [-lockHalfW, lockY, 0.012], [0, lockY, 0.012]] as Vec3[]).map(xformL),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-l',
        layer: 2.0,
        active: e <= 0.62,
      },
      {
        id: 'hf-nk-r',
        verts: ([[0, noseY, 0.012], [0, lockY, 0.012], [lockHalfW, lockY, 0.012], [halfW, flatNoseShoulderY, 0.012], [flatNoseHalfW, noseY, 0.012]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.62,
      },
      {
        id: 'hf-nlock-l',
        verts: ([[0, lockY, 0.02], [-lockHalfW, lockY, 0.02], [0, lockY + lockHalfW, 0.02]] as Vec3[]).map(xformL),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-l',
        layer: 2.4,
        active: e <= 0.62,
      },
      {
        id: 'hf-nlock-r',
        verts: ([[0, lockY, 0.02], [0, lockY + lockHalfW, 0.02], [lockHalfW, lockY, 0.02]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.4,
        active: e <= 0.62,
      }
    );
  } else if (shape === 'flat') {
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
        active: e <= 0.62,
      },
      {
        id: 'hf-band-r',
        verts: ([[0, noseY, 0.015], [0, bandBot, 0.015], [halfW, bandBot, 0.015], [halfW, noseY, 0.015]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.62,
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
        active: e <= 0.62,
      },
      {
        id: 'hf-nose-r',
        verts: ([[0, noseY, 0.015], [0, noseY - halfW, 0.015], [halfW, noseY - halfW, 0.015]] as Vec3[]).map(xformR),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: colorHex,
        group: 'half-r',
        layer: 2.0,
        active: e <= 0.62,
      }
    );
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
      targetNoseY: 1.0,
      targetTailY: -0.82,
      targetTopZ: 0.94,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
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
    const overlays = buildWingFoldOverlays({
      noseY: 1.0,
      tailY: -0.82,
      keelH: 0.22,
      noseKeelH: 0,
      wingSpan: 0.72,
      wingSweepRatio: 0.81,
      dihedralDeg: 4,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.34, 0], to: [0.72, 0.24, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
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
    creases: gliding
      ? []
      : [
          { from: tiltAirplanePoint([-0.024, -0.82, 0.23]), to: tiltAirplanePoint([-0.024, 1.0, 0.01]), kind: 'valley', label: '谷', labelT: 0.45 },
          { from: tiltAirplanePoint([0.024, -0.82, 0.23]), to: tiltAirplanePoint([0.024, 1.0, 0.01]), kind: 'valley' },
        ],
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

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);
  if (s === 2) return buildNoseDownScene(e, color);
  if (s === 3) return buildNakamuraLockStepScene(e, color);

  // Step 4: Mountain-fold in half along exact flat-nose silhouette matching Step 4!
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat-nose',
      noseY: H - W,
      tailY: -H,
      halfW: W,
      keelH: 0.24,
      targetNoseY: 0.76,
      targetTailY: -0.84,
      targetTopZ: 1.08,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    });
  }

  // Step 5: Fold wide flat-nose glider wings down & outward (noseKeelH=0.14 matches flat nose!)
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.76,
      tailY: -0.84,
      keelH: 0.24,
      noseKeelH: 0.14,
      noseFlatSpan: 0.16,
      wingSpan: 0.84,
      wingSweepRatio: 0.55,
      wingFoldRatio: e,
      dihedralDeg: 5,
      activePart: 'wings',
      noseLock: true,
    });
    const overlays = buildWingFoldOverlays({
      noseY: 0.76,
      tailY: -0.84,
      keelH: 0.24,
      noseKeelH: 0.14,
      wingSpan: 0.84,
      wingSweepRatio: 0.55,
      dihedralDeg: 5,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.34, 0], to: [0.82, 0.28, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 6: Rear elevator flaps bent UP 42° -> vertical 360° loop-the-loop celebration! (Flat nose + symmetric colored wings)
  const looping = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const loopAngle = looping ? opts!.bobPhase! * 1.15 : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.76,
    tailY: -0.84,
    keelH: 0.24,
    noseKeelH: 0.14,
    noseFlatSpan: 0.16,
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
    noseKeelH: 0.14,
    noseFlatSpan: 0.16,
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
      keelH: 0.22,
      targetNoseY: 0.62,
      targetTailY: -0.63,
      targetTopZ: 0.96,
      targetCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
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
    const overlays = buildWingFoldOverlays({
      noseY: 0.62,
      tailY: -0.63,
      keelH: 0.22,
      noseKeelH: 0.22,
      wingSpan: 0.74,
      wingSweepRatio: 0,
      dihedralDeg: 4,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.3, 0], to: [0.74, 0.22, 0] },
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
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
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.04 },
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

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);
  if (s === 2) return buildNoseDownScene(e, color);
  if (s === 3) return buildNakamuraLockStepScene(e, color);

  // Step 4: Mountain-fold cleanly in half with flat nose & Nakamura lock secured
  if (s === 4) {
    return buildHalfFoldSpineScene({
      e,
      colorHex: color,
      shape: 'flat-nose',
      noseY: H - W,
      tailY: -H,
      halfW: W,
      keelH: 0.16,
      targetNoseY: 0.84,
      targetTailY: -0.84,
      targetTopZ: 1.06,
      targetCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    });
  }

  // Step 5: Fold long sleek flat-nose wings down along a low fuselage keel
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.84,
      tailY: -0.84,
      keelH: 0.16,
      noseKeelH: 0.12,
      noseFlatSpan: 0.14,
      wingSpan: 0.9,
      wingSweepRatio: 0.48,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
      noseLock: true,
    });
    const overlays = buildWingFoldOverlays({
      noseY: 0.84,
      tailY: -0.84,
      keelH: 0.16,
      noseKeelH: 0.12,
      wingSpan: 0.9,
      wingSweepRatio: 0.48,
      dihedralDeg: 4,
    });
    return {
      faces,
      creases: overlays.creases,
      targets: [],
      arrows: overlays.arrows,
      dragGuide: { from: [0.14, -0.28, 0], to: [0.88, 0.22, 0] },
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 6: Set optimal 12° upward Y-dihedral angle (locked 3/4 view matching S6 & S8)
  if (s === 6) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.84,
      tailY: -0.84,
      keelH: 0.16,
      noseKeelH: 0.12,
      noseFlatSpan: 0.14,
      wingSpan: 0.9,
      wingSweepRatio: 0.48,
      wingFoldRatio: 1,
      dihedralDeg: lerp(0, 12, e),
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [
        { from: tiltAirplanePoint([-0.024, -0.84, 0.17]), to: tiltAirplanePoint([-0.024, 0.84, 0.13]), kind: 'valley', label: '谷', labelT: 0.45 },
        { from: tiltAirplanePoint([0.024, -0.84, 0.17]), to: tiltAirplanePoint([0.024, 0.84, 0.13]), kind: 'valley' },
      ],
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
      defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
    };
  }

  // Step 7: Subtle upward trailing-edge trim (~15°) -> smooth long-distance soaring glide!
  const gliding = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const glideBob = gliding ? Math.sin(opts!.bobPhase! * 0.9) * 0.06 : 0;
  const glideRoll = gliding ? Math.sin(opts!.bobPhase! * 0.55) * 0.07 : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.84,
    tailY: -0.84,
    keelH: 0.16,
    noseKeelH: 0.12,
    noseFlatSpan: 0.14,
    wingSpan: 0.9,
    wingSweepRatio: 0.48,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    elevatorDeg: 18 * e,
    activePart: gliding ? 'none' : 'elevator',
    noseLock: true,
  });

  const distWing = computeAirplaneWingMaps({
    noseY: 0.84,
    tailY: -0.84,
    keelH: 0.16,
    noseKeelH: 0.12,
    noseFlatSpan: 0.14,
    wingSpan: 0.9,
    wingSweepRatio: 0.48,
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
    defaultCamera: { yaw: -0.46, pitch: 0.38, zoom: 1.04 },
  };
}
