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
  wingSpan: number;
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
  const totalLen = noseY - tailY;
  const openAng = wingFoldRatio * (Math.PI * 0.5 + (dihedralDeg * Math.PI) / 180);
  const elevCutY = tailY + totalLen * 0.17;
  const hasWinglets = wingletRatio > 0 || activePart === 'winglets';
  const wingletCutX = wingSpan * (hasWinglets ? 0.78 : 1.0);
  const foldAngleFromFlat = (Math.PI * 0.5) - openAng; // 0 = flat horizontal, PI/2 = hanging straight down

  const wingMapL = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis([-0.015 - xDist, y, keelH + extraZ], [-0.015, 0, keelH], [0, 1, 0], -foldAngleFromFlat);
  const wingMapR = (xDist: number, y: number, extraZ = 0): Vec3 =>
    rotateAroundAxis([0.015 + xDist, y, keelH + extraZ], [0.015, 0, keelH], [0, 1, 0], foldAngleFromFlat);
  const leadY = (xDist: number): number =>
    noseY - (xDist / wingSpan) * (totalLen * 0.86);

  return {
    totalLen,
    openAng,
    elevCutY,
    wingletCutX,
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

  const { openAng, elevCutY, wingletCutX, wingMapL, wingMapR, leadY } =
    computeAirplaneWingMaps(opts);
  const wingletAng = wingletRatio * (Math.PI * 0.5);
  const elevAng = (elevatorDeg * Math.PI) / 180;
  const rightInAng = (rightWingletInDeg * Math.PI) / 180;

  // Inner hinge sits at Z = keelH (fuselage spine bottom at Z = 0, wings extend at Z = keelH)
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

  const faces: PaperFace[] = [
    // Left & right fuselage keel walls (meeting at spine z = 0)
    {
      id: 'pl-keel-l',
      verts: [[-0.008, hingeY_top, 0], [-0.008, hingeY_bot, 0], [-0.015, hingeY_bot, keelH], [-0.015, hingeY_top, keelH]],
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'keel',
      layer: 1.0,
    },
    {
      id: 'pl-keel-r',
      verts: [[0.008, hingeY_top, 0], [0.015, hingeY_top, keelH], [0.015, hingeY_bot, keelH], [0.008, hingeY_bot, 0]],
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
            verts: [[-0.018, noseY - 0.14, 0.02], [-0.018, noseY - 0.42, 0.02], [-0.022, noseY - 0.28, keelH * 0.92]] as Vec3[],
            frontIsColored: false,
            doubleSidedColor: 'white' as const,
            customHex: color,
            group: 'lock',
            layer: 1.4,
          },
          {
            id: 'pl-nlock-r',
            verts: [[0.018, noseY - 0.14, 0.02], [0.022, noseY - 0.28, keelH * 0.92], [0.018, noseY - 0.42, 0.02]] as Vec3[],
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

// Helper for mountain half-fold along center vertical spine (closing sheet in half)
function buildHalfFoldSpineScene(
  e: number,
  colorHex: string,
  noseY: number,
  tailY: number,
  halfW: number,
  keelH = 0.22
): PaperScene {
  const ang = e * Math.PI * 0.49;
  const rotL = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], -ang);
  const rotR = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang);
  const shoulderY = noseY - (noseY - tailY) * 0.62;
  const tipL: Vec3 = rotL([-halfW, shoulderY, 0]);
  const tipR: Vec3 = rotR([halfW, shoulderY, 0]);
  const tailL: Vec3 = rotL([-halfW * 0.85, tailY, 0]);
  const tailR: Vec3 = rotR([halfW * 0.85, tailY, 0]);

  return {
    faces: [
      { id: 'hf-l', verts: [[0, noseY, 0], tipL, tailL, [0, tailY, 0]], frontIsColored: true, customHex: colorHex, group: 'half-l', layer: 1.5, active: true },
      { id: 'hf-r', verts: [[0, noseY, 0], [0, tailY, 0], tailR, tipR], frontIsColored: true, customHex: colorHex, group: 'half-r', layer: 1.5, active: true },
      { id: 'hf-in-l', verts: [[0, noseY, 0.008], [-keelH * Math.cos(ang), tailY + 0.14, -keelH * Math.sin(ang) * 0.18], [0, tailY, 0.008]], frontIsColored: false, customHex: colorHex, group: 'inner', layer: 1.0 },
    ],
    creases: [
      { from: [0, noseY, 0.015], to: rotL([-halfW * 0.42, tailY, 0.015]), kind: 'reference' },
      { from: [0, noseY, 0.015], to: rotR([halfW * 0.42, tailY, 0.015]), kind: 'reference' },
      { from: [0, tailY - 0.04, 0.03], to: [0, noseY + 0.04, 0.03], kind: 'mountain', label: '山', labelT: 0.5 },
    ],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([-halfW * 0.82, -0.32, 0.06], [-halfW * 0.4, -0.3, -0.45], [-0.08, -0.32, -halfW * 0.6]),
        arrowCurve: sampleQuadBezier([-halfW * 0.78, -0.26, 0.12], [-halfW * 0.35, -0.22, 0.36], [-0.08, -0.26, 0.12]),
        kind: 'fold',
      },
      {
        path: sampleQuadBezier([halfW * 0.82, -0.32, 0.06], [halfW * 0.4, -0.3, -0.45], [0.08, -0.32, -halfW * 0.6]),
        arrowCurve: sampleQuadBezier([halfW * 0.78, -0.26, 0.12], [halfW * 0.35, -0.22, 0.36], [0.08, -0.26, 0.12]),
        kind: 'fold',
      },
    ],
    dragGuide: { from: [-halfW, 0, 0], to: [0, 0, -0.4] },
    defaultCamera: { yaw: lerp(-0.22, -0.78, e), pitch: lerp(0.32, 0.24, e), zoom: 1.0 },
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

  if (s === 0) return buildCenterPreCreaseScene(e, color);
  if (s === 1) return buildNoseCornersScene(e, color);

  // Step 2: Second narrow 22.5° dart nose fold!
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const axisL: Vec3 = [-W, H - W - 0.18, 0];
    const axisR: Vec3 = [W, H - W - 0.18, 0];
    const cornerL = rotateAroundAxis([-W, H - W, 0.015], [0, H, 0.015], axisL, -ang);
    const cornerR = rotateAroundAxis([W, H - W, 0.015], [0, H, 0.015], axisR, ang);
    cornerL[2] += 0.025 * e;
    cornerR[2] += 0.025 * e;

    return {
      faces: [
        { id: 'dp2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, H - W, 0], [0, H, 0], [-W, H - W, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'dp2-in-l', verts: [[-W, H - W, 0.012], [0, H, 0.012], [0, H - W, 0.012]], frontIsColored: true, customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-in-r', verts: [[0, H, 0.012], [W, H - W, 0.012], [0, H - W, 0.012]], frontIsColored: true, customHex: color, group: 'in', layer: 0.9 },
        { id: 'dp2-fl', verts: [[0, H, 0.015], [-W * 0.56, -H, 0.015], cornerL], frontIsColored: true, customHex: color, group: 'flap-l', layer: 2.0, active: true },
        { id: 'dp2-fr', verts: [[0, H, 0.015], cornerR, [W * 0.56, -H, 0.015]], frontIsColored: true, customHex: color, group: 'flap-r', layer: 2.0, active: true },
      ],
      creases: [
        { from: [0, H, 0.04], to: [-W * 0.56, -H, 0.04], kind: 'valley' },
        { from: [0, H, 0.04], to: [W * 0.56, -H, 0.04], kind: 'valley' },
        { from: [0, -H, 0.02], to: [0, H, 0.02], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-W * 0.92, H - W, 0.08], [-W * 0.5, 0.06, 0.5], [-0.04, -0.04, 0.08]),
          arrowCurve: sampleQuadBezier([-W * 0.86, H - W, 0.14], [-W * 0.48, 0.1, 0.56], [-0.08, 0, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([W * 0.92, H - W, 0.08], [W * 0.5, 0.06, 0.5], [0.04, -0.04, 0.08]),
          arrowCurve: sampleQuadBezier([W * 0.86, H - W, 0.14], [W * 0.48, 0.1, 0.56], [0.08, 0, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-W, H - W, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 3: Mountain fold in half along center spine
  if (s === 3) {
    return buildHalfFoldSpineScene(e, color, H, -H, W * 0.88, 0.22);
  }

  // Step 4: Fold both sleek delta wings down & outward
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 1.0,
      tailY: -0.82,
      keelH: 0.22,
      wingSpan: 0.72,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
    });
    return {
      faces,
      creases: [{ from: [0, 0.22, -0.8], to: [0, 0.22, 0.9], kind: 'valley' }],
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

  // Step 5: Completed classic dart gliding flight bob!
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.08 : 0;
  const bank = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase * 0.7) * 0.14 : 0;
  const baseFaces = buildFoldedAirplane({
    color,
    noseY: 1.0,
    tailY: -0.82,
    keelH: 0.22,
    wingSpan: 0.72,
    wingFoldRatio: 1,
    dihedralDeg: 10 * e,
  });
  return {
    faces: transformFaces(baseFaces, (p) => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], bank), [0, bob, 0])),
    creases: [],
    targets: [],
    arrows: [],
    dragGuide: { from: [-0.5, 0, 0], to: [0.5, 0, 0] },
    defaultCamera: { yaw: -0.56, pitch: 0.28, zoom: 1.04 },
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
        { id: 'lp2-tri', verts: [[-W, hingeY, 0.02], [W, hingeY, 0.02], tip], frontIsColored: true, customHex: color, group: 'nose', layer: 2.0, active: true },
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
    const flapT = Math.min(1, e / 0.68);
    const lockT = e > 0.68 ? easeInOutCubic((e - 0.68) / 0.32) : 0;
    const fAng = flapT * Math.PI * 0.98;
    const lAng = lockT * Math.PI * 0.96;
    const TL = rotateAroundAxis([-W, hingeY, 0.02], [0, hingeY, 0.02], [-0.7071, -0.7071, 0], -fAng);
    const TR = rotateAroundAxis([W, hingeY, 0.02], [0, hingeY, 0.02], [0.7071, -0.7071, 0], fAng);
    const tabTip = rotateAroundAxis([0, hingeY - W, 0.04], [0, hingeY - W + 0.24, 0.04], [1, 0, 0], -lAng);
    return {
      faces: [
        { id: 'lp3-base', verts: [[-W, -H, 0], [W, -H, 0], [W, hingeY, 0], [-W, hingeY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'lp3-fl', verts: [[-W, hingeY - W, 0.02], [0, hingeY, 0.02], TL], frontIsColored: false, customHex: color, group: 'fl', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-fr', verts: [[0, hingeY, 0.02], [W, hingeY - W, 0.02], TR], frontIsColored: false, customHex: color, group: 'fr', layer: 1.8, active: e <= 0.68 },
        { id: 'lp3-lock', verts: [[-0.22, hingeY - W + 0.24, 0.04], [0.22, hingeY - W + 0.24, 0.04], tabTip], frontIsColored: true, customHex: color, group: 'lock', layer: 2.5, active: e > 0.68 },
      ],
      creases:
        e <= 0.68
          ? [
              { from: [-W, hingeY - W, 0.05], to: [0, hingeY, 0.05], kind: 'valley' },
              { from: [0, hingeY, 0.05], to: [W, hingeY - W, 0.05], kind: 'valley' },
            ]
          : [{ from: [-0.26, hingeY - W + 0.24, 0.06], to: [0.26, hingeY - W + 0.24, 0.06], kind: 'valley' }],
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
                path: sampleQuadBezier([0, hingeY - W, 0.1], [0, hingeY - W + 0.24, 0.42], [0, hingeY - W + 0.44, 0.1]),
                arrowCurve: sampleQuadBezier([0.1, hingeY - W + 0.04, 0.14], [0.14, hingeY - W + 0.26, 0.46], [0.1, hingeY - W + 0.42, 0.14]),
                kind: 'fold',
              },
            ],
      dragGuide: { from: [-W, hingeY, 0], to: [0, hingeY - W * 0.6, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 0.98 },
    };
  }

  // Step 4: Mountain-fold in half
  if (s === 4) {
    return buildHalfFoldSpineScene(e, color, 0.72, -0.88, W * 0.96, 0.26);
  }

  // Step 5: Fold wide glider wings down & outward
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.76,
      tailY: -0.84,
      keelH: 0.26,
      wingSpan: 0.88,
      wingFoldRatio: e,
      dihedralDeg: 5,
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: [0, 0.26, -0.8], to: [0, 0.26, 0.76], kind: 'valley' }],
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
    keelH: 0.26,
    wingSpan: 0.88,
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
    keelH: 0.26,
    wingSpan: 0.88,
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

  // Step 2: Weighted double-folded boomerang nose (Phase A: fold point down, Phase B: fold narrow front band down again)
  if (s === 2) {
    const tA = Math.min(1, e / 0.55);
    const tB = e > 0.55 ? easeInOutCubic((e - 0.55) / 0.45) : 0;
    const hA = H - W; // 0.28
    const angA = tA * Math.PI * 0.98;
    const tip = rotateAroundAxis([0, H, 0.02], [0, hA, 0.02], [1, 0, 0], angA);
    const angB = tB * Math.PI * 0.98;
    const bandY = hA - 0.2;
    const foldTopL = rotateAroundAxis([-W, hA, 0.04], [0, bandY, 0.04], [1, 0, 0], angB);
    const foldTopR = rotateAroundAxis([W, hA, 0.04], [0, bandY, 0.04], [1, 0, 0], angB);

    return {
      faces: [
        { id: 'bm2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, bandY, 0], [-W, bandY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'bm2-band', verts: [[-W, bandY, 0.04], [W, bandY, 0.04], foldTopR, foldTopL], frontIsColored: true, customHex: color, group: 'band', layer: 2.3, active: e > 0.55 },
        { id: 'bm2-tri', verts: [[-W, hA, 0.02], [W, hA, 0.02], tip], frontIsColored: true, customHex: color, group: 'nose', layer: 1.9, active: e <= 0.55 },
      ],
      creases:
        e <= 0.55
          ? [{ from: [-W * 1.04, hA, 0.05], to: [W * 1.04, hA, 0.05], kind: 'valley' }]
          : [{ from: [-W * 1.04, bandY, 0.06], to: [W * 1.04, bandY, 0.06], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, e <= 0.55 ? H : hA, 0.08], [0, bandY, 0.62], [0, -0.34, 0.08]),
          arrowCurve: sampleQuadBezier([0.16, e <= 0.55 ? H - 0.1 : hA, 0.14], [0.22, bandY, 0.68], [0.16, -0.26, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, H, 0], to: [0, -0.34, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
    };
  }

  // Step 3: Fold in half along center spine
  if (s === 3) {
    return buildHalfFoldSpineScene(e, color, 0.68, -0.84, W * 0.94, 0.2);
  }

  // Step 4: Fold wide wings down & outward
  if (s === 4) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.72,
      tailY: -0.82,
      keelH: 0.2,
      wingSpan: 0.88,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
    });
    return {
      faces,
      creases: [{ from: [0, 0.2, -0.78], to: [0, 0.2, 0.72], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, -0.3, 0], [-0.56, 0.24, 0.1], [-0.82, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([-0.18, -0.22, 0.06], [-0.54, 0.32, 0.14], [-0.78, 0.26, -0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, -0.3, 0], [0.56, 0.24, 0.1], [0.82, 0.22, -0.14]),
          arrowCurve: sampleQuadBezier([0.18, -0.22, 0.06], [0.54, 0.32, 0.14], [0.78, 0.26, -0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.14, -0.3, 0], to: [0.82, 0.22, 0] },
      defaultCamera: { yaw: -0.52, pitch: 0.32, zoom: 1.04 },
    };
  }

  // Step 5: Fold both wingtips straight UP 90° into twin vertical stabilizers (翼端小翼!)
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.72,
      tailY: -0.82,
      keelH: 0.2,
      wingSpan: 0.88,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const bmWing = computeAirplaneWingMaps({
      noseY: 0.72,
      tailY: -0.82,
      keelH: 0.2,
      wingSpan: 0.88,
      wingFoldRatio: 1,
      dihedralDeg: 5,
      wingletRatio: e,
      activePart: 'winglets',
    });
    const tipMidY = (-0.82 + bmWing.leadY(0.88)) * 0.5;
    return {
      faces,
      creases: [
        {
          from: tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, -0.82, 0.025)),
          to: tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, bmWing.leadY(bmWing.wingletCutX), 0.025)),
          kind: 'valley',
          label: '谷',
          labelT: 0.5,
        },
        {
          from: tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, -0.82, 0.025)),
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
            tiltAirplanePoint(bmWing.wingMapL(0.86, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapL(0.86, tipMidY, 0.22)),
            tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, tipMidY, 0.26))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapL(0.88, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapL(0.88, tipMidY - 0.02, 0.26)),
            tiltAirplanePoint(bmWing.wingMapL(bmWing.wingletCutX, tipMidY - 0.02, 0.3))
          ),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(0.86, tipMidY, 0.04)),
            tiltAirplanePoint(bmWing.wingMapR(0.86, tipMidY, 0.22)),
            tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, tipMidY, 0.26))
          ),
          arrowCurve: sampleQuadBezier(
            tiltAirplanePoint(bmWing.wingMapR(0.88, tipMidY - 0.02, 0.06)),
            tiltAirplanePoint(bmWing.wingMapR(0.88, tipMidY - 0.02, 0.26)),
            tiltAirplanePoint(bmWing.wingMapR(bmWing.wingletCutX, tipMidY - 0.02, 0.3))
          ),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.88, 0.24, 0.56], to: [0.72, 0.48, 0.56] },
      defaultCamera: { yaw: -0.48, pitch: 0.34, zoom: 1.05 },
    };
  }

  // Step 6: Rear up-elevator + subtle right winglet turn trim -> horizontal 360° circular boomerang orbit!
  const orbiting = rawT >= 0.99 && Boolean(opts?.bobPhase);
  const orbitAng = orbiting ? opts!.bobPhase! * 1.1 : 0;
  const faces = buildFoldedAirplane({
    color,
    noseY: 0.72,
    tailY: -0.82,
    keelH: 0.2,
    wingSpan: 0.88,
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
    noseY: 0.72,
    tailY: -0.82,
    keelH: 0.2,
    wingSpan: 0.88,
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
              tiltAirplanePoint(bmElevWing.wingMapL(0.42, -0.82, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.42, -0.8, 0.2)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.42, -0.68, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapL(0.45, -0.82, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.45, -0.8, 0.24)),
              tiltAirplanePoint(bmElevWing.wingMapL(0.44, -0.68, 0.28))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(0.42, -0.82, 0.04)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.42, -0.8, 0.2)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.42, -0.68, 0.24))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(bmElevWing.wingMapR(0.45, -0.82, 0.06)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.45, -0.8, 0.24)),
              tiltAirplanePoint(bmElevWing.wingMapR(0.44, -0.68, 0.28))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.42, 0.2, 0.76], to: [0.42, 0.44, 0.64] },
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
        { id: 'ds0-top', verts: [[-W, H - W * 2, 0], [W, H - W * 2, 0], [W, H, 0], [-W, H, 0]], frontIsColored: false, customHex: color, group: 'top', layer: 0.4 },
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
        { id: 'ds2-base', verts: [[-W, -H, 0], [W, -H, 0], [W, xY, 0], [-W, xY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds2-fl', verts: [[-W, xY - W, 0.02], [0, xY, 0.02], TL], frontIsColored: true, customHex: color, group: 'fl', layer: 2.0, active: true },
        { id: 'ds2-fr', verts: [[0, xY, 0.02], [W, xY - W, 0.02], TR], frontIsColored: true, customHex: color, group: 'fr', layer: 2.0, active: true },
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
        { id: 'ds3-base', verts: [[-W, -H, 0], [W, -H, 0], [W, xY, 0], [-W, xY, 0]], frontIsColored: false, customHex: color, group: 'base', layer: 0 },
        { id: 'ds3-fl', verts: [[-W, xY - W, 0.02], [0, xY, 0.02], [0, xY - W, 0.02]], frontIsColored: false, customHex: color, group: 'fl', layer: 1.4 },
        { id: 'ds3-fr', verts: [[0, xY, 0.02], [W, xY - W, 0.02], [0, xY - W, 0.02]], frontIsColored: false, customHex: color, group: 'fr', layer: 1.4 },
        { id: 'ds3-lock', verts: [[-0.26, lockH, 0.04], [0.26, lockH, 0.04], tip], frontIsColored: true, customHex: color, group: 'lock', layer: 2.5, active: true },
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
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 1.02 },
    };
  }

  // Step 4: Mountain-fold cleanly in half with nose lock secured
  if (s === 4) {
    return buildHalfFoldSpineScene(e, color, 0.86, -0.92, W * 0.92, 0.18);
  }

  // Step 5: Fold long sleek wings down along a low fuselage keel
  if (s === 5) {
    const faces = buildFoldedAirplane({
      color,
      noseY: 0.94,
      tailY: -0.9,
      keelH: 0.18,
      wingSpan: 0.94,
      wingFoldRatio: e,
      dihedralDeg: 4,
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: [0, 0.18, -0.84], to: [0, 0.18, 0.92], kind: 'valley' }],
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
      noseY: 0.94,
      tailY: -0.9,
      keelH: 0.18,
      wingSpan: 0.94,
      wingFoldRatio: 1,
      dihedralDeg: lerp(0, 12, e),
      activePart: 'wings',
      noseLock: true,
    });
    return {
      faces,
      creases: [{ from: [0, 0.18, -0.86], to: [0, 0.18, 0.9], kind: 'valley' }],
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
    noseY: 0.94,
    tailY: -0.9,
    keelH: 0.18,
    wingSpan: 0.94,
    wingFoldRatio: 1,
    dihedralDeg: 12,
    elevatorDeg: 15 * e,
    activePart: gliding ? 'none' : 'elevator',
    noseLock: true,
  });

  const distWing = computeAirplaneWingMaps({
    noseY: 0.94,
    tailY: -0.9,
    keelH: 0.18,
    wingSpan: 0.94,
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
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.9, 0.04)),
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.88, 0.16)),
              tiltAirplanePoint(distWing.wingMapL(0.5, -0.78, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapL(0.54, -0.9, 0.06)),
              tiltAirplanePoint(distWing.wingMapL(0.54, -0.88, 0.2)),
              tiltAirplanePoint(distWing.wingMapL(0.52, -0.78, 0.22))
            ),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.9, 0.04)),
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.88, 0.16)),
              tiltAirplanePoint(distWing.wingMapR(0.5, -0.78, 0.18))
            ),
            arrowCurve: sampleQuadBezier(
              tiltAirplanePoint(distWing.wingMapR(0.54, -0.9, 0.06)),
              tiltAirplanePoint(distWing.wingMapR(0.54, -0.88, 0.2)),
              tiltAirplanePoint(distWing.wingMapR(0.52, -0.78, 0.22))
            ),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0.5, 0.22, 0.8], to: [0.5, 0.38, 0.7] },
    defaultCamera: { yaw: -2.42, pitch: 0.3, zoom: 1.02 },
  };
}
