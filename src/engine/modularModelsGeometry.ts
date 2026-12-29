import {
  Vec3,
  add,
  lerp,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperScene, PaperFace } from './craneGeometry';

const WASHI_PALETTE = ['#E06D43', '#4F759B', '#E8A838', '#669472', '#EC7FA9'];

/**
 * Pick harmonious contrasting Warm Washi colors for secondary sheets
 * so multi-sheet modular models clearly distinguish every interlocking unit.
 */
export function pickContrastHex(primaryHex: string, slot: number): string {
  const norm = primaryHex.trim().toLowerCase();
  const candidates = WASHI_PALETTE.filter((c) => c.toLowerCase() !== norm);
  return candidates[slot % candidates.length];
}

// ============================================================================
// 1. 雙色忍者飛鏢 (2-Sheet Modular Shuriken — 7 steps, 2 stages)
// ============================================================================
export function buildShurikenScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const c1 = opts?.primaryHex || '#E06D43';
  const c2 = pickContrastHex(c1, 0);

  // Helper: flat strip centered at x0
  const makeStrip = (cx: number, color: string, foldRatio: number, idPrefix: string): PaperFace[] => {
    const hw = 0.24;
    const hh = 0.86;
    const ang = foldRatio * Math.PI * 0.96;
    const flapEdge = rotateAroundAxis([cx + hw * 2.1, 0, 0], [cx + hw, 0, 0], [0, 1, 0], -ang);
    const rightX = flapEdge[0];
    const zLift = flapEdge[2];
    return [
      { id: `${idPrefix}-b`, verts: [[cx - hw, -hh, 0], [cx + hw, -hh, 0], [cx + hw, hh, 0], [cx - hw, hh, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: idPrefix, layer: 1 },
      { id: `${idPrefix}-f`, verts: [[cx + hw, -hh, 0.015], [rightX, -hh, zLift + 0.02], [rightX, hh, zLift + 0.02], [cx + hw, hh, 0.015]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: idPrefix, layer: 1.8, active: s === 0 },
    ];
  };

  // Step 0: Fold 2 contrasting sheets into slim strips side-by-side
  if (s === 0) {
    return {
      faces: [...makeStrip(-0.56, c1, e, 'sh0-a'), ...makeStrip(0.32, c2, e, 'sh0-b')],
      creases: [
        { from: [-0.32, -0.88, 0.04], to: [-0.32, 0.88, 0.04], kind: 'valley' },
        { from: [0.56, -0.88, 0.04], to: [0.56, 0.88, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.06, 0, 0.08], [-0.32, 0, 0.5], [-0.54, 0, 0.08]),
          arrowCurve: sampleQuadBezier([-0.08, 0.1, 0.12], [-0.32, 0.12, 0.56], [-0.52, 0.1, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.82, 0, 0.08], [0.56, 0, 0.5], [0.34, 0, 0.08]),
          arrowCurve: sampleQuadBezier([0.8, 0.1, 0.12], [0.56, 0.12, 0.56], [0.36, 0.1, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.8, 0, 0], to: [0.34, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.96 },
    };
  }

  // Step 1: Horizontal center midpoint pre-crease on both strips
  if (s === 1) {
    const hw = 0.24;
    const hh = 0.82;
    const bend = Math.sin(e * Math.PI) * 0.72 * Math.PI;
    const topL = rotateAroundAxis([-0.46, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    const topR = rotateAroundAxis([0.46, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    return {
      faces: [
        { id: 'sh1-ab', verts: [[-0.46 - hw, -hh, 0], [-0.46 + hw, -hh, 0], [-0.46 + hw, 0, 0], [-0.46 - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1 },
        { id: 'sh1-at', verts: [[-0.46 - hw, 0, 0], [-0.46 + hw, 0, 0], [topL[0] + hw, topL[1], topL[2]], [topL[0] - hw, topL[1], topL[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1.8, active: true },
        { id: 'sh1-bb', verts: [[0.46 - hw, -hh, 0], [0.46 + hw, -hh, 0], [0.46 + hw, 0, 0], [0.46 - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1 },
        { id: 'sh1-bt', verts: [[0.46 - hw, 0, 0], [0.46 + hw, 0, 0], [topR[0] + hw, topR[1], topR[2]], [topR[0] - hw, topR[1], topR[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1.8, active: true },
      ],
      creases: [
        { from: [-0.74, 0, 0.04], to: [-0.18, 0, 0.04], kind: 'valley' },
        { from: [0.18, 0, 0.04], to: [0.74, 0, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.46, hh, 0.08], [-0.46, 0, 0.56], [-0.46, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([-0.38, hh * 0.85, 0.14], [-0.34, 0, 0.62], [-0.38, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.46, hh, 0.08], [0.46, 0, 0.56], [0.46, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([0.54, hh * 0.85, 0.14], [0.58, 0, 0.62], [0.54, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.46, hh, 0], to: [-0.46, -hh, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.3, zoom: 1.0 },
    };
  }

  // Helper: Mirror Z-unit / Reverse-Z-unit
  const makeZUnit = (cx: number, color: string, mirror: number, armFold: number, tipFold: number, prefix: string): PaperFace[] => {
    const hw = 0.22;
    const armEndY = lerp(0.76, 0.24, armFold);
    const armEndX = cx + mirror * lerp(0, 0.56, armFold);
    const tipZ = tipFold * 0.04;
    const topBladeX = armEndX + mirror * lerp(0.06, -0.16, tipFold);
    const botBladeX = cx - mirror * lerp(0, 0.56, armFold);
    const botTipX = botBladeX - mirror * lerp(0.06, -0.16, tipFold);

    return [
      // Central square body
      { id: `${prefix}-c`, verts: [[cx - hw, -hw, 0], [cx + hw, -hw, 0], [cx + hw, hw, 0], [cx - hw, hw, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1 },
      // Top Z arm + sharp blade point
      { id: `${prefix}-t1`, verts: [[cx - hw, hw, 0.015], [cx + hw, hw, 0.015], [armEndX + mirror * hw, armEndY, 0.03 + tipZ], [topBladeX, armEndY + 0.36, 0.04 + tipZ]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.8, active: s === 2 || s === 3 || s === 4 },
      // Bottom mirror arm + sharp blade point
      { id: `${prefix}-b1`, verts: [[cx + hw, -hw, 0.015], [cx - hw, -hw, 0.015], [botBladeX - mirror * hw, -armEndY, 0.03 + tipZ], [botTipX, -armEndY - 0.36, 0.04 + tipZ]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.8, active: s === 2 || s === 3 || s === 4 },
    ];
  };

  if (s === 2 || s === 3 || s === 4) {
    const arm = s === 2 ? e : 1;
    const tip = s === 2 ? 0 : s === 3 ? e : 1;
    const sep = s === 4 ? lerp(0.56, 0.48, e) : 0.56;
    return {
      faces: [
        ...makeZUnit(-sep, c1, 1, arm, tip, 'sh-a'),
        ...makeZUnit(sep, c2, -1, arm, tip, 'sh-b'),
      ],
      creases:
        s === 2
          ? [
              { from: [-sep - 0.24, 0.22, 0.05], to: [-sep + 0.24, 0.22, 0.05], kind: 'valley' },
              { from: [sep - 0.24, 0.22, 0.05], to: [sep + 0.24, 0.22, 0.05], kind: 'valley' },
            ]
          : s === 3
          ? [
              { from: [-sep - 0.16, 0.46, 0.06], to: [-sep + 0.42, 0.2, 0.06], kind: 'valley' },
              { from: [sep + 0.16, 0.46, 0.06], to: [sep - 0.42, 0.2, 0.06], kind: 'valley' },
            ]
          : [
              { from: [-sep - 0.22, -0.22, 0.06], to: [-sep + 0.22, 0.22, 0.06], kind: 'valley' },
              { from: [sep + 0.22, -0.22, 0.06], to: [sep - 0.22, 0.22, 0.06], kind: 'valley' },
            ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-sep, 0.64, 0.08], [-sep + 0.22, 0.48, 0.48], [-sep + 0.46, 0.26, 0.08]),
          arrowCurve: sampleQuadBezier([-sep + 0.04, 0.66, 0.12], [-sep + 0.26, 0.5, 0.52], [-sep + 0.48, 0.28, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([sep, 0.64, 0.08], [sep - 0.22, 0.48, 0.48], [sep - 0.46, 0.26, 0.08]),
          arrowCurve: sampleQuadBezier([sep - 0.04, 0.66, 0.12], [sep - 0.26, 0.5, 0.52], [sep - 0.48, 0.28, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-sep, 0.64, 0], to: [-sep + 0.46, 0.26, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.0 },
    };
  }

  // Helper: Assembled 4-blade two-color ninja shuriken!
  const buildAssembledShuriken = (mergeT: number, spinRad: number): PaperFace[] => {
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    const offset = (1 - mergeT) * 0.52;
    const hw = 0.26;
    const bl = 0.96;

    // 4 blades: top & bottom from Sheet 1 (c1); left & right from Sheet 2 (c2)
    return [
      // Sheet 1 (center + North & South blades)
      { id: 'shk-c1', verts: [[-hw, -hw, 0.02], [hw, -hw, 0.02], [hw, hw, 0.02], [-hw, hw, 0.02]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.0 },
      { id: 'shk-n', verts: [[-hw, hw, 0.025], [hw, hw, 0.025], [0, bl, 0.03]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.2 },
      { id: 'shk-s', verts: [[hw, -hw, 0.025], [-hw, -hw, 0.025], [0, -bl, 0.03]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.2 },
      // Sheet 2 (center under + West & East blades)
      { id: 'shk-c2', verts: [[-hw, -hw, -0.02], [hw, -hw, -0.02], [hw, hw, -0.02], [-hw, hw, -0.02]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 1.0 },
      { id: 'shk-w', verts: [[-hw, hw, 0.03], [-bl, 0, 0.035], [-hw, -hw, 0.03]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 2.5 },
      { id: 'shk-e', verts: [[hw, -hw, 0.03], [bl, 0, 0.035], [hw, hw, 0.03]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 2.5 },
      // Subtle center woven seam highlight triangles
      { id: 'shk-seam-1', verts: ([[-hw, 0, 0.04], [0, hw, 0.04], [0, 0, 0.045]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'seam', layer: 2.7 },
      { id: 'shk-seam-2', verts: ([[hw, 0, 0.04], [0, -hw, 0.04], [0, 0, 0.045]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'seam', layer: 2.7 },
    ];
  };

  if (s === 5) {
    return {
      faces: buildAssembledShuriken(e, 0),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.68, 0, 0.14], [-0.34, 0, 0.34], [-0.05, 0, 0.14]),
          arrowCurve: sampleQuadBezier([-0.7, 0.1, 0.16], [-0.36, 0.1, 0.38], [-0.08, 0.1, 0.16]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([0.68, 0, 0.14], [0.34, 0, 0.34], [0.05, 0, 0.14]),
          arrowCurve: sampleQuadBezier([0.7, -0.1, 0.16], [0.36, -0.1, 0.38], [0.08, -0.1, 0.16]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0.68, 0, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.28, zoom: 1.05 },
    };
  }

  // Step 6: Flip, tuck final 2 pockets & spin celebration!
  const spin = rawT >= 0.99 && opts?.bobPhase ? opts.bobPhase * 0.9 : e * Math.PI * 0.5;
  return {
    faces: buildAssembledShuriken(1, spin),
    creases: [],
    targets: [],
    arrows: [],
    dragGuide: { from: [-0.5, 0, 0], to: [0.5, 0, 0] },
    defaultCamera: { yaw: -0.2, pitch: 0.24, zoom: 1.06 },
  };
}

// ============================================================================
// 2. 索諾貝六色立體方塊 (6-Sheet Modular Sonobe Cube — 8 steps, 2 stages)
// ============================================================================
export function buildSonobeScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(7, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const c1 = opts?.primaryHex || '#E06D43';
  const c2 = pickContrastHex(c1, 0);
  const c3 = pickContrastHex(c1, 1);

  const sq = 0.72;

  // Step 0: Gate-fold left & right edges to vertical center line
  if (s === 0) {
    const ang = e * Math.PI * 0.97;
    const flapL = rotateAroundAxis([-sq, 0, 0], [-sq * 0.5, 0, 0], [0, 1, 0], ang);
    const flapR = rotateAroundAxis([sq, 0, 0], [sq * 0.5, 0, 0], [0, 1, 0], -ang);
    return {
      faces: [
        { id: 'sn0-c', verts: [[-sq * 0.5, -sq, 0], [sq * 0.5, -sq, 0], [sq * 0.5, sq, 0], [-sq * 0.5, sq, 0]], frontIsColored: false, customHex: c1, group: 'base', layer: 0 },
        { id: 'sn0-l', verts: [[flapL[0], -sq, flapL[2] + 0.02], [-sq * 0.5, -sq, 0.01], [-sq * 0.5, sq, 0.01], [flapL[0], sq, flapL[2] + 0.02]], frontIsColored: false, customHex: c1, group: 'flap-l', layer: 1.5, active: true },
        { id: 'sn0-r', verts: [[sq * 0.5, -sq, 0.01], [flapR[0], -sq, flapR[2] + 0.02], [flapR[0], sq, flapR[2] + 0.02], [sq * 0.5, sq, 0.01]], frontIsColored: false, customHex: c1, group: 'flap-r', layer: 1.5, active: true },
      ],
      creases: [
        { from: [-sq * 0.5, -sq * 1.05, 0.03], to: [-sq * 0.5, sq * 1.05, 0.03], kind: 'valley' },
        { from: [sq * 0.5, -sq * 1.05, 0.03], to: [sq * 0.5, sq * 1.05, 0.03], kind: 'valley' },
        { from: [0, -sq, 0.015], to: [0, sq, 0.015], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-sq, 0, 0.06], [-sq * 0.5, 0, 0.52], [-0.04, 0, 0.06]),
          arrowCurve: sampleQuadBezier([-sq * 0.94, 0.14, 0.12], [-sq * 0.5, 0.16, 0.58], [-0.08, 0.14, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([sq, 0, 0.06], [sq * 0.5, 0, 0.52], [0.04, 0, 0.06]),
          arrowCurve: sampleQuadBezier([sq * 0.94, 0.14, 0.12], [sq * 0.5, 0.16, 0.58], [0.08, 0.14, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-sq, 0, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.34, zoom: 1.04 },
    };
  }

  // Step 1: Fold opposite top-left & bottom-right 45° corners
  if (s === 1) {
    const ang = e * Math.PI * 0.97;
    const cTL = rotateAroundAxis([-0.36, 0.72, 0.03], [0, 0.36, 0.03], [1, 1, 0], ang);
    const cBR = rotateAroundAxis([0.36, -0.72, 0.03], [0, -0.36, 0.03], [1, 1, 0], -ang);
    return {
      faces: [
        { id: 'sn1-base', verts: [[-0.36, -0.72, 0], [0.36, -0.72, 0], [0.36, 0.72, 0], [-0.36, 0.72, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'base', layer: 1 },
        { id: 'sn1-tl', verts: [[-0.36, 0.36, 0.03], [0, 0.72, 0.03], cTL], frontIsColored: false, customHex: c1, group: 'flap', layer: 2.2, active: true },
        { id: 'sn1-br', verts: [[0.36, -0.36, 0.03], [0, -0.72, 0.03], cBR], frontIsColored: false, customHex: c1, group: 'flap', layer: 2.2, active: true },
      ],
      creases: [
        { from: [-0.38, 0.34, 0.05], to: [0.02, 0.74, 0.05], kind: 'valley' },
        { from: [-0.02, -0.74, 0.05], to: [0.38, -0.34, 0.05], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.36, 0.72, 0.08], [-0.22, 0.56, 0.42], [0.0, 0.36, 0.08]),
          arrowCurve: sampleQuadBezier([-0.32, 0.74, 0.12], [-0.18, 0.58, 0.48], [0.02, 0.38, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.36, -0.72, 0.08], [0.22, -0.56, 0.42], [0.0, -0.36, 0.08]),
          arrowCurve: sampleQuadBezier([0.32, -0.74, 0.12], [0.18, -0.58, 0.48], [-0.02, -0.38, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.36, 0.72, 0], to: [0, 0.36, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.28, zoom: 1.06 },
    };
  }

  // Step 2: Fold flaps across into a clean parallelogram!
  // Step 3: Fold outer wing triangles into square center + 2 pockets + 2 tabs!
  if (s === 2 || s === 3) {
    const foldWing = s === 2 ? e : 1;
    const tuck = s === 3 ? e : 0;
    const u = 0.42;
    const wingExt = lerp(u * 2.1, u * 1.9, tuck);
    const wingZ = lerp(0.03, 0.24, tuck);
    return {
      faces: [
        { id: 'sn2-sq', verts: [[-u, -u, 0], [u, -u, 0], [u, u, 0], [-u, u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'center', layer: 1.5 },
        { id: 'sn2-wl', verts: [[-u, -u, 0.01], [-u, u, 0.01], [-wingExt, u * 0.9, wingZ]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wing-l', layer: 2, active: true },
        { id: 'sn2-wr', verts: [[u, u, 0.01], [u, -u, 0.01], [wingExt, -u * 0.9, wingZ]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wing-r', layer: 2, active: true },
        // Pocket crease diagonals visible on center square
        ...(foldWing > 0.2
          ? [
              { id: 'sn2-p1', verts: [[-u, -u, 0.02], [u, -u, 0.02], [u, u, 0.02]] as Vec3[], frontIsColored: true, doubleSidedColor: 'colored' as const, customHex: c1, group: 'pocket', layer: 1.7 },
            ].map((f) => ({ ...f }))
          : []),
      ],
      creases: [
        { from: [-u, -u, 0.04], to: [-u, u, 0.04], kind: 'valley' },
        { from: [u, -u, 0.04], to: [u, u, 0.04], kind: 'valley' },
        { from: [-u, -u, 0.035], to: [u, u, 0.035], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-wingExt, u * 0.85, 0.08], [-u * 1.4, u * 0.5, 0.42], [-u, 0.1, 0.12]),
          arrowCurve: sampleQuadBezier([-wingExt * 0.94, u * 0.82, 0.14], [-u * 1.4, u * 0.55, 0.48], [-u, 0.16, 0.16]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([wingExt, -u * 0.85, 0.08], [u * 1.4, -u * 0.5, 0.42], [u, -0.1, 0.12]),
          arrowCurve: sampleQuadBezier([wingExt * 0.94, -u * 0.82, 0.14], [u * 1.4, -u * 0.55, 0.48], [u, -0.16, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-wingExt, u * 0.8, 0], to: [-u, 0.1, 0] },
      defaultCamera: { yaw: -0.24, pitch: 0.3, zoom: 1.04 },
    };
  }

  // Step 4: Showcase all 6 completed Sonobe units arranged in 3 color pairs!
  if (s === 4) {
    const colors = [c1, c1, c2, c2, c3, c3];
    const faces: PaperFace[] = [];
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = (col - 1) * 0.78;
      const cy = (0.5 - row) * 0.78 + Math.sin(e * Math.PI * 2 + i) * 0.04;
      const u = 0.2;
      faces.push(
        { id: `sn4-u${i}-c`, verts: [[cx - u, cy - u, 0], [cx + u, cy - u, 0], [cx + u, cy + u, 0], [cx - u, cy + u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 1.5 },
        { id: `sn4-u${i}-l`, verts: [[cx - u, cy - u, 0.015], [cx - u, cy + u, 0.015], [cx - u * 1.85, cy + u * 0.8, 0.08]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2 },
        { id: `sn4-u${i}-r`, verts: [[cx + u, cy + u, 0.015], [cx + u, cy - u, 0.015], [cx + u * 1.85, cy - u * 0.8, 0.08]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2 }
      );
    }
    return {
      faces,
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.22, zoom: 1.02 },
    };
  }

  // Helper: 3D multi-color Sonobe cube with per-face explode factor!
  const buildCubeFaces = (faceMasks: boolean[], explodeByFace: number[], rotY: number, rotXAng: number): PaperFace[] => {
    const h = 0.54;
    const cubeDefs: Array<{ id: string; color: string; center: Vec3; n: Vec3; u: Vec3; v: Vec3 }> = [
      { id: 'front', color: c1, center: [0, 0, h], n: [0, 0, 1], u: [h, 0, 0], v: [0, h, 0] },
      { id: 'back', color: c1, center: [0, 0, -h], n: [0, 0, -1], u: [-h, 0, 0], v: [0, h, 0] },
      { id: 'left', color: c2, center: [-h, 0, 0], n: [-1, 0, 0], u: [0, 0, h], v: [0, h, 0] },
      { id: 'right', color: c2, center: [h, 0, 0], n: [1, 0, 0], u: [0, 0, -h], v: [0, h, 0] },
      { id: 'top', color: c3, center: [0, h, 0], n: [0, 1, 0], u: [h, 0, 0], v: [0, 0, -h] },
      { id: 'bot', color: c3, center: [0, -h, 0], n: [0, -1, 0], u: [h, 0, 0], v: [0, 0, h] },
    ];
    const xform = (p: Vec3): Vec3 => {
      const r1 = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rotY);
      return rotateAroundAxis(r1, [0, 0, 0], [1, 0, 0], rotXAng);
    };

    const faces: PaperFace[] = [];
    cubeDefs.forEach((d, idx) => {
      if (!faceMasks[idx]) return;
      const ex = explodeByFace[idx] || 0;
      const sh: Vec3 = [d.n[0] * ex, d.n[1] * ex, d.n[2] * ex];
      const p0 = add(add(add(d.center, sh), [-d.u[0], -d.u[1], -d.u[2]]), [-d.v[0], -d.v[1], -d.v[2]]);
      const p1 = add(add(add(d.center, sh), [d.u[0], d.u[1], d.u[2]]), [-d.v[0], -d.v[1], -d.v[2]]);
      const p2 = add(add(add(d.center, sh), [d.u[0], d.u[1], d.u[2]]), [d.v[0], d.v[1], d.v[2]]);
      const p3 = add(add(add(d.center, sh), [-d.u[0], -d.u[1], -d.u[2]]), [d.v[0], d.v[1], d.v[2]]);
      // Split along signature Sonobe diagonal crease into 2 crisp triangles!
      faces.push(
        { id: `cb-${d.id}-1`, verts: [p0, p1, p2].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 },
        { id: `cb-${d.id}-2`, verts: [p0, p2, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 }
      );
    });
    return faces;
  };

  if (s === 5) {
    // 3-unit corner interlock (front, right, top)
    return {
      faces: buildCubeFaces([true, false, false, true, true, false], [0, 0, 0, 0.35 * (1 - e), 0.35 * (1 - e), 0], -0.62, 0.42),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0.45, 0.85, 0], [0.22, 0.72, 0.25], [0, 0.54, 0]),
          arrowCurve: sampleQuadBezier([0.45, 0.9, 0.06], [0.22, 0.78, 0.3], [0, 0.58, 0.06]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0, 0.9, 0], to: [0, 0.54, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.08 },
    };
  }

  if (s === 6) {
    // 5-unit open box (all except top)
    return {
      faces: buildCubeFaces([true, true, true, true, false, true], [0, 0, 0.32 * (1 - e), 0, 0, 0.32 * (1 - e)], -0.68, 0.48),
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.7, 0, 0], to: [-0.3, 0, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 1.08 },
    };
  }

  // Step 7: Lock 6th top lid unit + celebratory slow rotation!
  const spinY = -0.65 + (rawT >= 0.99 && opts?.bobPhase ? opts.bobPhase * 0.45 : e * 0.3);
  return {
    faces: buildCubeFaces([true, true, true, true, true, true], [0, 0, 0, 0, 0.48 * (1 - e), 0], spinY, 0.44),
    creases: [],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([0, 1.04, 0], [0.18, 0.84, 0.2], [0, 0.58, 0]),
        arrowCurve: sampleQuadBezier([0.08, 1.02, 0.06], [0.22, 0.82, 0.24], [0.08, 0.62, 0.06]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [0, 1.0, 0], to: [0, 0.54, 0] },
    defaultCamera: { yaw: -0.16, pitch: 0.22, zoom: 1.08 },
  };
}

// ============================================================================
// 3. 八片變形飛鏢環 (8-Sheet Transforming Ninja Star — 6 steps, 2 stages)
// ============================================================================
export function buildMagicStarScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(5, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const c1 = opts?.primaryHex || '#E06D43';
  const c2 = pickContrastHex(c1, 0);

  // Step 0: Diagonal crease + fold top two corners into house shape
  if (s === 0) {
    const hw = 0.72;
    const ang = e * Math.PI * 0.96;
    const TL = rotateAroundAxis([-hw, hw, 0], [0, hw, 0], [-0.7, -0.7, 0], -ang);
    const TR = rotateAroundAxis([hw, hw, 0], [0, hw, 0], [0.7, -0.7, 0], ang);
    return {
      faces: [
        { id: 'ms0-base', verts: [[-hw, -hw, 0], [hw, -hw, 0], [hw, 0, 0], [0, hw, 0], [-hw, 0, 0]], frontIsColored: false, customHex: c1, group: 'base', layer: 0 },
        { id: 'ms0-l', verts: [[-hw, 0, 0], [0, hw, 0], TL], frontIsColored: false, customHex: c1, group: 'fl', layer: 1.8, active: true },
        { id: 'ms0-r', verts: [[0, hw, 0], [hw, 0, 0], TR], frontIsColored: false, customHex: c1, group: 'fr', layer: 1.8, active: true },
      ],
      creases: [
        { from: [-hw, 0, 0.04], to: [0, hw, 0.04], kind: 'valley' },
        { from: [0, hw, 0.04], to: [hw, 0, 0.04], kind: 'valley' },
        { from: [0, -hw, 0.02], to: [0, hw, 0.02], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-hw, hw, 0.08], [-0.4, 0.42, 0.5], [-0.04, 0.04, 0.08]),
          arrowCurve: sampleQuadBezier([-hw * 0.9, hw * 0.92, 0.14], [-0.38, 0.46, 0.56], [-0.08, 0.08, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([hw, hw, 0.08], [0.4, 0.42, 0.5], [0.04, 0.04, 0.08]),
          arrowCurve: sampleQuadBezier([hw * 0.9, hw * 0.92, 0.14], [0.38, 0.46, 0.56], [0.08, 0.08, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-hw, hw, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.3, zoom: 1.04 },
    };
  }

  // Step 1: Fold house shape in half & inside-reverse-fold top corner into sliding parallelogram unit
  if (s === 1) {
    const rev = e;
    const tipX = lerp(0.56, 0.18, rev);
    const tipY = lerp(0.68, 0.08, rev);
    return {
      faces: [
        { id: 'ms1-body', verts: [[-0.68, -0.34, 0], [0.24, -0.34, 0], [0.68, 0.34, 0], [-0.24, 0.34, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'unit', layer: 1 },
        { id: 'ms1-rev', verts: [[0.24, -0.34, 0.025], [0.68, 0.34, 0.025], [tipX, tipY, 0.08 + Math.sin(rev * Math.PI) * 0.18]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'rev', layer: 2, active: true },
      ],
      creases: [{ from: [0.24, -0.34, 0.05], to: [0.68, 0.34, 0.05], kind: 'mountain' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0.68, 0.34, 0.08], [0.46, 0.34, 0.44], [0.16, 0.04, 0.08]),
          arrowCurve: sampleQuadBezier([0.66, 0.38, 0.12], [0.44, 0.38, 0.48], [0.18, 0.08, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0.68, 0.34, 0], to: [0.16, 0.04, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.3, zoom: 1.1 },
    };
  }

  // Helper: Build 8 alternating colored transforming star units!
  const buildRing = (morphT: number, count: number, spread: number, spinRad: number): PaperFace[] => {
    const faces: PaperFace[] = [];
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    // morphT = 0 -> wide octagonal ring (open hole); morphT = 1 -> tight 8-point ninja star!
    const innerR = lerp(0.56, 0.24, morphT);
    const outerR = lerp(0.88, 1.04, morphT);
    const width = lerp(0.32, 0.22, morphT);
    const tilt = lerp(0, 0.24, morphT);

    for (let i = 0; i < count; i++) {
      const a = (i / 8) * Math.PI * 2;
      const color = i % 2 === 0 ? c1 : c2;
      const baseX = Math.cos(a) * (innerR + spread);
      const baseY = Math.sin(a) * (innerR + spread);
      const tipX = Math.cos(a + tilt) * (outerR + spread);
      const tipY = Math.sin(a + tilt) * (outerR + spread);
      const side1X = Math.cos(a - width) * (innerR + 0.18 + spread);
      const side1Y = Math.sin(a - width) * (innerR + 0.18 + spread);
      const side2X = Math.cos(a + width) * (innerR + 0.18 + spread);
      const side2Y = Math.sin(a + width) * (innerR + 0.18 + spread);
      const z = (i % 2 === 0 ? 0.025 : -0.025) + (i * 0.002);

      faces.push(
        { id: `ms-u${i}-a`, verts: ([[baseX, baseY, z], [side1X, side1Y, z + 0.015], [tipX, tipY, z]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `u${i}`, layer: i % 2 === 0 ? 2 : 1 },
        { id: `ms-u${i}-b`, verts: ([[baseX, baseY, z], [tipX, tipY, z], [side2X, side2Y, z + 0.015]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `u${i}`, layer: i % 2 === 0 ? 2 : 1 }
      );
    }
    return faces;
  };

  if (s === 2) {
    // Showcase 8 alternating units ready in a ring
    return {
      faces: buildRing(0, 8, 0.24 * (1 - e * 0.2), 0),
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.14, pitch: 0.2, zoom: 0.96 },
    };
  }

  if (s === 3) {
    // Insert unit 2 tail into unit 1 track!
    return {
      faces: buildRing(0, 2, 0.28 * (1 - e), 0.3),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0.75, 0.55, 0.12], [0.5, 0.25, 0.28], [0.22, 0.05, 0.12]),
          arrowCurve: sampleQuadBezier([0.78, 0.58, 0.16], [0.52, 0.28, 0.34], [0.24, 0.08, 0.16]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0.72, 0.52, 0], to: [0.22, 0.05, 0] },
      defaultCamera: { yaw: -0.16, pitch: 0.2, zoom: 1.05 },
    };
  }

  if (s === 4) {
    // Connect all 8 into closed octagonal ring!
    const count = Math.min(8, Math.max(2, Math.floor(2 + e * 6.5)));
    return {
      faces: buildRing(0, count, 0.14 * (1 - e), e * 0.4),
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.14, pitch: 0.2, zoom: 1.0 },
    };
  }

  // Step 5: Live morphing between octagonal ring & 8-point ninja star!
  const morph =
    rawT >= 0.99 && opts?.bobPhase
      ? 0.5 - 0.5 * Math.cos(opts.bobPhase * 1.1)
      : e;
  const spin = rawT >= 0.99 && opts?.bobPhase ? opts.bobPhase * 0.25 : 0;
  return {
    faces: buildRing(morph, 8, 0, spin),
    creases: [],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([-0.92, 0, 0.12], [-0.68, 0, 0.26], [-0.42, 0, 0.12]),
        arrowCurve: sampleQuadBezier([-0.92, 0.08, 0.14], [-0.68, 0.08, 0.28], [-0.44, 0.08, 0.14]),
        kind: 'pull',
      },
      {
        path: sampleQuadBezier([0.92, 0, 0.12], [0.68, 0, 0.26], [0.42, 0, 0.12]),
        arrowCurve: sampleQuadBezier([0.92, -0.08, 0.14], [0.68, -0.08, 0.28], [0.44, -0.08, 0.14]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [-0.9, 0, 0], to: [-0.42, 0, 0] },
    defaultCamera: { yaw: -0.12, pitch: 0.18, zoom: 1.0 },
  };
}
