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

  // Step 0: Fold 2 contrasting sheets into slim strips side-by-side (exact match to Step 1)
  const makeStrip = (cx: number, color: string, foldRatio: number, idPrefix: string): PaperFace[] => {
    const hw = 0.18;
    const hh = 0.78;
    const ang = foldRatio * Math.PI * 0.96;
    const flapEdge = rotateAroundAxis([cx + hw * 3.0, 0, 0], [cx + hw, 0, 0], [0, 1, 0], -ang);
    const rightX = flapEdge[0];
    const zLift = flapEdge[2];
    return [
      { id: `${idPrefix}-b`, verts: [[cx - hw, -hh, 0], [cx + hw, -hh, 0], [cx + hw, hh, 0], [cx - hw, hh, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: idPrefix, layer: 1 },
      { id: `${idPrefix}-f`, verts: [[cx + hw, -hh, 0.015], [rightX, -hh, zLift + 0.02], [rightX, hh, zLift + 0.02], [cx + hw, hh, 0.015]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: idPrefix, layer: 1.8, active: s === 0 },
    ];
  };

  if (s === 0) {
    return {
      faces: [...makeStrip(-0.56, c1, e, 'sh0-a'), ...makeStrip(0.56, c2, e, 'sh0-b')],
      creases: [
        { from: [-0.38, -0.8, 0.04], to: [-0.38, 0.8, 0.04], kind: 'valley' },
        { from: [0.74, -0.8, 0.04], to: [0.74, 0.8, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.02, 0, 0.08], [-0.38, 0, 0.48], [-0.74, 0, 0.08]),
          arrowCurve: sampleQuadBezier([-0.06, 0.1, 0.12], [-0.38, 0.12, 0.54], [-0.7, 0.1, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([1.1, 0, 0.08], [0.74, 0, 0.48], [0.38, 0, 0.08]),
          arrowCurve: sampleQuadBezier([1.06, 0.1, 0.12], [0.74, 0.12, 0.54], [0.42, 0.1, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [1.06, 0, 0], to: [0.38, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.94 },
    };
  }

  // Step 1: Horizontal center midpoint pre-crease on both strips
  if (s === 1) {
    const hw = 0.18;
    const hh = 0.78;
    const bend = Math.sin(e * Math.PI) * 0.72 * Math.PI;
    const topL = rotateAroundAxis([-0.56, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    const topR = rotateAroundAxis([0.56, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    return {
      faces: [
        { id: 'sh1-ab', verts: [[-0.56 - hw, -hh, 0], [-0.56 + hw, -hh, 0], [-0.56 + hw, 0, 0], [-0.56 - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1 },
        { id: 'sh1-at', verts: [[-0.56 - hw, 0, 0], [-0.56 + hw, 0, 0], [topL[0] + hw, topL[1], topL[2]], [topL[0] - hw, topL[1], topL[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1.8, active: true },
        { id: 'sh1-bb', verts: [[0.56 - hw, -hh, 0], [0.56 + hw, -hh, 0], [0.56 + hw, 0, 0], [0.56 - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1 },
        { id: 'sh1-bt', verts: [[0.56 - hw, 0, 0], [0.56 + hw, 0, 0], [topR[0] + hw, topR[1], topR[2]], [topR[0] - hw, topR[1], topR[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1.8, active: true },
      ],
      creases: [
        { from: [-0.78, 0, 0.04], to: [-0.34, 0, 0.04], kind: 'valley' },
        { from: [0.34, 0, 0.04], to: [0.78, 0, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.56, hh, 0.08], [-0.56, 0, 0.54], [-0.56, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([-0.48, hh * 0.85, 0.14], [-0.44, 0, 0.6], [-0.48, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.56, hh, 0.08], [0.56, 0, 0.54], [0.56, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([0.64, hh * 0.85, 0.14], [0.68, 0, 0.6], [0.64, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.56, hh, 0], to: [-0.56, -hh, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.3, zoom: 1.0 },
    };
  }

  // Exact rigid 3D mirror Z-unit generator for Steps 2, 3, and 4
  const makeRigidZUnit = (
    cx: number,
    color: string,
    mirror: 1 | -1,
    armRatio: number,
    bladeRatio: number,
    tuckRatio: number,
    prefix: string
  ): PaperFace[] => {
    const hw = 0.18;
    const armLen = 0.58;
    const angArm = armRatio * Math.PI * 0.985;
    const angBlade = bladeRatio * Math.PI * 0.985;
    const angTuck = tuckRatio * Math.PI * 0.78;

    // Stationary central band including the two 45° elbow gussets
    const cL = cx - hw;
    const cR = cx + hw;

    // Top elbow diagonal crease: for mirror=+1, from [cx-hw, hw] -> [cx+hw, 3*hw]
    const topA: Vec3 = [cx - mirror * hw, hw, 0];
    const topB: Vec3 = [cx + mirror * hw, hw * 3, 0];
    const topAxis: Vec3 = [mirror, 1, 0];
    const topRot = (p: Vec3): Vec3 => rotateAroundAxis(p, topA, topAxis, mirror * angArm);

    // Bottom elbow diagonal crease: mirror=+1 goes LEFT from [cx+hw, -hw] -> [cx-hw, -3*hw]
    const botA: Vec3 = [cx + mirror * hw, -hw, 0];
    const botB: Vec3 = [cx - mirror * hw, -hw * 3, 0];
    const botAxis: Vec3 = [-mirror, -1, 0];
    const botRot = (p: Vec3): Vec3 => rotateAroundAxis(p, botA, botAxis, mirror * angArm);

    const faces: PaperFace[] = [
      // Central body (always flat at z=0)
      {
        id: `${prefix}-c`,
        verts: [[cL, -hw, 0], [cR, -hw, 0], [cR, hw, 0], [cL, hw, 0]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: prefix,
        layer: 1.0,
      },
      // Top elbow stationary triangle
      {
        id: `${prefix}-te`,
        verts:
          mirror === 1
            ? [topA, [cR, hw, 0], topB]
            : [topA, topB, [cL, hw, 0]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: prefix,
        layer: 1.0,
      },
      // Bottom elbow stationary triangle
      {
        id: `${prefix}-be`,
        verts:
          mirror === 1
            ? [botA, [cL, -hw, 0], botB]
            : [botA, botB, [cR, -hw, 0]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: prefix,
        layer: 1.0,
      },
    ];

    if (s === 2) {
      // Rigid 45° elbow fold from vertical strip to Z-shape
      const topStrip = [
        topA,
        topB,
        topRot([cx + mirror * hw, hw + armLen, 0.015]),
        topRot([cx - mirror * hw, hw + armLen, 0.015]),
      ];
      const botStrip = [
        botA,
        botB,
        botRot([cx - mirror * hw, -hw - armLen, 0.015]),
        botRot([cx + mirror * hw, -hw - armLen, 0.015]),
      ];
      faces.push(
        { id: `${prefix}-ta`, verts: topStrip, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 2.0, active: true },
        { id: `${prefix}-ba`, verts: botStrip, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 2.0, active: true }
      );
      return faces;
    }

    // Steps 3 & 4: Arms are folded sideways into horizontal Z-arms; now fold tips into sharp blades, then tuck inward!
    const sharpArmLen = hw * 4;
    const topEndX = cx - mirror * hw + mirror * sharpArmLen;
    const topMidX = topEndX - mirror * (hw * 2); // === cx + mirror * hw
    const botEndX = cx + mirror * hw - mirror * sharpArmLen;
    const botMidX = botEndX + mirror * (hw * 2); // === cx - mirror * hw

    // Top blade corner folds diagonally down-inward to form sharp tip at [topEndX, hw]
    const topHinge1: Vec3 = [topMidX, hw * 3, 0.018];
    const topHinge2: Vec3 = [topEndX, hw, 0.018];
    const topCorner = rotateAroundAxis(
      [topEndX, hw * 3, 0.018],
      topHinge1,
      [mirror, -1, 0],
      mirror * angBlade
    );

    // Bottom blade corner folds diagonally up-inward to form sharp tip at [botEndX, -hw]
    const botHinge1: Vec3 = [botMidX, -hw * 3, 0.018];
    const botHinge2: Vec3 = [botEndX, -hw, 0.018];
    const botCorner = rotateAroundAxis(
      [botEndX, -hw * 3, 0.018],
      botHinge1,
      [-mirror, 1, 0],
      mirror * angBlade
    );

    // Tuck pivot along outer vertical edge of central square (x = cx + mirror * hw)
    const tuckTop = (p: Vec3): Vec3 =>
      angTuck > 0.001
        ? rotateAroundAxis(p, [cx + mirror * hw, hw, 0.02], [0, 1, 0], -mirror * angTuck)
        : p;
    const tuckBot = (p: Vec3): Vec3 =>
      angTuck > 0.001
        ? rotateAroundAxis(p, [cx - mirror * hw, -hw, 0.02], [0, 1, 0], -mirror * angTuck)
        : p;

    const topArmBase: Vec3[] = [
      [cx + mirror * hw, hw, 0.015],
      tuckTop(topHinge1),
      tuckTop(topHinge2),
    ];
    const botArmBase: Vec3[] = [
      [cx - mirror * hw, -hw, 0.015],
      tuckBot(botHinge1),
      tuckBot(botHinge2),
    ];

    faces.push(
      {
        id: `${prefix}-tbase`,
        verts: topArmBase,
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: `${prefix}-t`,
        layer: 1.7 + tuckRatio * 0.6,
        active: s === 4,
      },
      {
        id: `${prefix}-tblade`,
        verts: [tuckTop(topHinge1), tuckTop(topHinge2), tuckTop(topCorner)],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: `${prefix}-t`,
        layer: 2.3,
        active: s === 3 || s === 4,
      },
      {
        id: `${prefix}-bbase`,
        verts: botArmBase,
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: `${prefix}-b`,
        layer: 1.7 + tuckRatio * 0.6,
        active: s === 4,
      },
      {
        id: `${prefix}-bblade`,
        verts: [tuckBot(botHinge1), tuckBot(botHinge2), tuckBot(botCorner)],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: `${prefix}-b`,
        layer: 2.3,
        active: s === 3 || s === 4,
      }
    );
    return faces;
  };

  if (s === 2 || s === 3 || s === 4) {
    const arm = s === 2 ? e : 1;
    const blade = s === 2 ? 0 : s === 3 ? e : 1;
    const tuck = s === 4 ? Math.sin(e * Math.PI) * 0.92 : 0;
    const sep = 0.56;
    const hw = 0.18;
    return {
      faces: [
        ...makeRigidZUnit(-sep, c1, 1, arm, blade, tuck, 'sh-a'),
        ...makeRigidZUnit(sep, c2, -1, arm, blade, tuck, 'sh-b'),
      ],
      creases:
        s === 2
          ? [
              { from: [-sep - hw, hw, 0.04], to: [-sep + hw, hw * 3, 0.04], kind: 'valley' },
              { from: [-sep + hw, -hw, 0.04], to: [-sep - hw, -hw * 3, 0.04], kind: 'valley' },
              { from: [sep + hw, hw, 0.04], to: [sep - hw, hw * 3, 0.04], kind: 'valley' },
              { from: [sep - hw, -hw, 0.04], to: [sep + hw, -hw * 3, 0.04], kind: 'valley' },
            ]
          : s === 3
          ? [
              { from: [-sep + hw, hw * 3, 0.05], to: [-sep + hw * 3, hw, 0.05], kind: 'valley' },
              { from: [-sep - hw, -hw * 3, 0.05], to: [-sep - hw * 3, -hw, 0.05], kind: 'valley' },
              { from: [sep - hw, hw * 3, 0.05], to: [sep - hw * 3, hw, 0.05], kind: 'valley' },
              { from: [sep + hw, -hw * 3, 0.05], to: [sep + hw * 3, -hw, 0.05], kind: 'valley' },
            ]
          : [
              { from: [-sep + hw, hw, 0.05], to: [-sep + hw, hw * 3, 0.05], kind: 'valley' },
              { from: [-sep - hw, -hw, 0.05], to: [-sep - hw, -hw * 3, 0.05], kind: 'valley' },
              { from: [sep - hw, hw, 0.05], to: [sep - hw, hw * 3, 0.05], kind: 'valley' },
              { from: [sep + hw, -hw, 0.05], to: [sep + hw, -hw * 3, 0.05], kind: 'valley' },
            ],
      targets: [],
      arrows:
        s === 2
          ? [
              {
                path: sampleQuadBezier([-sep, 0.72, 0.08], [-sep + 0.2, 0.54, 0.44], [-sep + 0.38, 0.24, 0.08]),
                arrowCurve: sampleQuadBezier([-sep + 0.02, 0.74, 0.12], [-sep + 0.22, 0.56, 0.48], [-sep + 0.38, 0.28, 0.12]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep, 0.72, 0.08], [sep - 0.2, 0.54, 0.44], [sep - 0.38, 0.24, 0.08]),
                arrowCurve: sampleQuadBezier([sep - 0.02, 0.74, 0.12], [sep - 0.22, 0.56, 0.48], [sep - 0.38, 0.28, 0.12]),
                kind: 'fold',
              },
            ]
          : s === 3
          ? [
              {
                path: sampleQuadBezier([-sep + hw * 3, hw * 3, 0.08], [-sep + hw * 2.1, hw * 2.1, 0.36], [-sep + hw, hw, 0.08]),
                arrowCurve: sampleQuadBezier([-sep + hw * 2.9, hw * 3 + 0.04, 0.12], [-sep + hw * 2.0, hw * 2.1, 0.42], [-sep + hw + 0.04, hw + 0.04, 0.12]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep - hw * 3, hw * 3, 0.08], [sep - hw * 2.1, hw * 2.1, 0.36], [sep - hw, hw, 0.08]),
                arrowCurve: sampleQuadBezier([sep - hw * 2.9, hw * 3 + 0.04, 0.12], [sep - hw * 2.0, hw * 2.1, 0.42], [sep - hw - 0.04, hw + 0.04, 0.12]),
                kind: 'fold',
              },
            ]
          : [
              {
                path: sampleQuadBezier([-sep + hw * 2.4, hw * 1.4, 0.08], [-sep + 0.1, hw * 1.4, 0.44], [-sep - 0.18, hw * 1.4, 0.12]),
                arrowCurve: sampleQuadBezier([-sep + hw * 2.2, hw * 1.8, 0.12], [-sep + 0.1, hw * 1.8, 0.48], [-sep - 0.16, hw * 1.8, 0.16]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep - hw * 2.4, hw * 1.4, 0.08], [sep - 0.1, hw * 1.4, 0.44], [sep + 0.18, hw * 1.4, 0.12]),
                arrowCurve: sampleQuadBezier([sep - hw * 2.2, hw * 1.8, 0.12], [sep - 0.1, hw * 1.8, 0.48], [sep + 0.16, hw * 1.8, 0.16]),
                kind: 'fold',
              },
            ],
      dragGuide:
        s === 2
          ? { from: [-sep, 0.72, 0], to: [-sep + 0.38, 0.24, 0] }
          : s === 3
          ? { from: [-sep + hw * 3, hw * 3, 0], to: [-sep + hw, hw, 0] }
          : { from: [-sep + hw * 2.4, hw * 1.4, 0], to: [-sep - 0.18, hw * 1.4, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.3, zoom: 1.0 },
    };
  }

  // Helper: Assembled 4-blade two-color ninja shuriken (matches makeRigidZUnit tuck=1 scaled by 0.26/0.18)!
  const buildAssembledShuriken = (mergeT: number, spinRad: number): PaperFace[] => {
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    const offset = (1 - mergeT) * 0.52;
    const hw = 0.26;
    const bl = 0.78;

    return [
      { id: 'shk-c1', verts: [[-hw, -hw, 0.018], [hw, -hw, 0.018], [hw, hw, 0.018], [-hw, hw, 0.018]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.0 },
      { id: 'shk-n', verts: [[-hw, hw, 0.025], [hw, hw, 0.025], [hw, bl, 0.03]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.2 },
      { id: 'shk-s', verts: [[hw, -hw, 0.025], [-hw, -hw, 0.025], [-hw, -bl, 0.03]].map((v) => add(v as Vec3, [-offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'sheet1', layer: 2.2 },
      { id: 'shk-c2', verts: [[-hw, -hw, -0.022], [hw, -hw, -0.022], [hw, hw, -0.022], [-hw, hw, -0.022]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 1.0 },
      { id: 'shk-w', verts: [[-hw, hw, 0.03], [-bl, -hw, 0.035], [-hw, -hw, 0.03]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 2.5 },
      { id: 'shk-e', verts: [[hw, -hw, 0.03], [bl, hw, 0.035], [hw, hw, 0.03]].map((v) => add(v as Vec3, [offset, 0, 0])).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'sheet2', layer: 2.5 },
      { id: 'shk-seam-1', verts: ([[-hw, 0, 0.04], [0, hw, 0.04], [0, 0, 0.045]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'seam', layer: 2.7 },
      { id: 'shk-seam-2', verts: ([[hw, 0, 0.04], [0, -hw, 0.04], [0, 0, 0.045]] as Vec3[]).map(rotZ), frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'seam', layer: 2.7 },
    ];
  };

  if (s === 5) {
    // S6: Phase A tuck both Z-units & rotate Unit B +90° while separated; Phase B scale & slide into exact '+' cross!
    const pA = easeInOutCubic(Math.min(1, e / 0.48));
    const pB = e > 0.48 ? easeInOutCubic((e - 0.48) / 0.52) : 0;
    const sep = e <= 0.48 ? lerp(0.56, 0.42, pA) : lerp(0.42, 0, pB);
    const sc = lerp(1.0, 0.26 / 0.18, pB);
    const rotB = pA * Math.PI * 0.5;
    const xformA = (v: Vec3): Vec3 => [v[0] * sc - sep, v[1] * sc, v[2]];
    const xformB = (v: Vec3): Vec3 => {
      const r = rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], rotB);
      return [r[0] * sc + sep, r[1] * sc, r[2]];
    };
    const isFlap = (id: string) =>
      id.endsWith('-tbase') || id.endsWith('-tblade') || id.endsWith('-bbase') || id.endsWith('-bblade');
    const isElbow = (id: string) => id.endsWith('-te') || id.endsWith('-be');

    const unitA = makeRigidZUnit(0, c1, 1, 1, 1, pA, 'sh-a').map((f) => {
      const zOff = isFlap(f.id) ? 0.008 : isElbow(f.id) ? 0.024 : 0.018;
      const layer = isFlap(f.id) ? (pA > 0.5 ? 2.2 : 2.3) : isElbow(f.id) ? 2.2 : 2.0;
      return {
        ...f,
        verts: f.verts.map(xformA).map((v): Vec3 => [v[0], v[1], v[2] + zOff]),
        layer,
        active: true,
      };
    });
    const unitB = makeRigidZUnit(0, c2, -1, 1, 1, pA, 'sh-b').map((f) => {
      const flapBehind = isFlap(f.id) && pA > 0.5;
      const zOff = flapBehind ? -0.008 : isElbow(f.id) ? 0.030 : -0.022;
      const layer = flapBehind ? 1.3 : isElbow(f.id) ? 2.5 : 1.0;
      return {
        ...f,
        verts: f.verts.map(xformB).map((v): Vec3 => [v[0], v[1], v[2] + zOff]),
        layer,
        active: true,
      };
    });
    return {
      faces: [...unitB, ...unitA],
      creases: [],
      targets: [],
      arrows:
        e <= 0.48
          ? [
              {
                path: sampleQuadBezier([0.42, 0.36, 0.14], [0.18, 0.56, 0.36], [-0.02, 0.36, 0.14]),
                arrowCurve: sampleQuadBezier([0.46, 0.32, 0.16], [0.22, 0.52, 0.38], [0.02, 0.32, 0.16]),
                kind: 'fold',
              },
            ]
          : [
              {
                path: sampleQuadBezier([-0.56, 0, 0.14], [-0.28, 0, 0.32], [-0.06, 0, 0.14]),
                arrowCurve: sampleQuadBezier([-0.58, 0.1, 0.16], [-0.3, 0.1, 0.36], [-0.08, 0.1, 0.16]),
                kind: 'pull',
              },
              {
                path: sampleQuadBezier([0.56, 0, 0.14], [0.28, 0, 0.32], [0.06, 0, 0.14]),
                arrowCurve: sampleQuadBezier([0.58, -0.1, 0.16], [0.3, -0.1, 0.36], [0.08, -0.1, 0.16]),
                kind: 'pull',
              },
            ],
      dragGuide: { from: [0.56, 0, 0], to: [0, 0, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.05 },
    };
  }

  // Step 6: Phase A (0..0.48) flip 180° around Y, Phase B (0.48..1.0) tuck final 2 pocket tips, then spin!
  const spinning = rawT >= 0.99 && Boolean(opts?.bobPhase);
  if (spinning) {
    return {
      faces: buildAssembledShuriken(1, opts!.bobPhase! * 0.9),
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.5, 0, 0], to: [0.5, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.05 },
    };
  }
  const flipT = Math.min(1, e / 0.48);
  const tuckT = e > 0.48 ? easeInOutCubic((e - 0.48) / 0.52) : 0;
  const flipAng = easeInOutCubic(flipT) * Math.PI;
  const layerScale = Math.cos(flipAng);
  const rotY = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 1, 0], flipAng);
  const assembled = buildAssembledShuriken(1, 0).map((f) => ({
    ...f,
    verts: f.verts.map(rotY),
    layer: f.layer * layerScale,
  }));
  if (e > 0.48) {
    const tuckAng = tuckT * Math.PI * 0.92;
    const tipN = rotateAroundAxis([0.26, 0.72, 0.04], [0, 0.26, 0.04], [1, 0, 0], tuckAng);
    const tipS = rotateAroundAxis([-0.26, -0.72, 0.04], [0, -0.26, 0.04], [1, 0, 0], -tuckAng);
    assembled.push(
      { id: 'shk-tuck-n', verts: [[-0.22, 0.26, 0.05], [0.22, 0.26, 0.05], tipN], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'tuck-n', layer: 3.2, active: true },
      { id: 'shk-tuck-s', verts: [[0.22, -0.26, 0.05], [-0.22, -0.26, 0.05], tipS], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'tuck-s', layer: 3.2, active: true }
    );
  }
  return {
    faces: assembled,
    creases:
      e <= 0.48
        ? []
        : [
            { from: [-0.24, 0.26, 0.07], to: [0.24, 0.26, 0.07], kind: 'valley' },
            { from: [-0.24, -0.26, 0.07], to: [0.24, -0.26, 0.07], kind: 'valley' },
          ],
    targets: [],
    arrows:
      e <= 0.48
        ? [
            {
              path: sampleQuadBezier([-0.7, 0, 0.28], [0, 0.42, 0.78], [0.7, 0, 0.28]),
              arrowCurve: sampleQuadBezier([-0.72, 0.04, 0.32], [0, 0.46, 0.84], [0.72, 0.04, 0.32]),
              kind: 'flip',
            },
          ]
        : [
            {
              path: sampleQuadBezier([0, 0.68, 0.1], [0, 0.36, 0.42], [0, 0.06, 0.12]),
              arrowCurve: sampleQuadBezier([0.1, 0.64, 0.14], [0.14, 0.36, 0.46], [0.08, 0.08, 0.16]),
              kind: 'fold',
            },
            {
              path: sampleQuadBezier([0, -0.68, 0.1], [0, -0.36, 0.42], [0, -0.06, 0.12]),
              arrowCurve: sampleQuadBezier([-0.1, -0.64, 0.14], [-0.14, -0.36, 0.46], [-0.08, -0.08, 0.16]),
              kind: 'fold',
            },
          ],
    dragGuide: { from: [-0.5, 0, 0], to: [0.5, 0, 0] },
    sortByLayer: true,
    defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.05 },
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

  // Step 1: Fold opposite top-left & bottom-right 45° corners (base clipped to 6-vert hexagon, orange->white flip!)
  if (s === 1) {
    const ang = e * Math.PI * 0.97;
    const cTL = rotateAroundAxis([-0.36, 0.72, 0.03], [-0.36, 0.36, 0.03], [1, 1, 0], ang);
    const cBR = rotateAroundAxis([0.36, -0.72, 0.03], [0.36, -0.36, 0.03], [1, 1, 0], -ang);
    return {
      faces: [
        {
          id: 'sn1-base',
          verts: [[-0.36, -0.72, 0], [0, -0.72, 0], [0.36, -0.36, 0], [0.36, 0.72, 0], [0, 0.72, 0], [-0.36, 0.36, 0]],
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: c1,
          group: 'base',
          layer: 1,
        },
        { id: 'sn1-tl', verts: [[-0.36, 0.36, 0.03], [0, 0.72, 0.03], cTL], frontIsColored: true, customHex: c1, group: 'flap', layer: 2.2, active: true },
        { id: 'sn1-br', verts: [[0.36, -0.36, 0.03], [0, -0.72, 0.03], cBR], frontIsColored: true, customHex: c1, group: 'flap', layer: 2.2, active: true },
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

  // Step 2: Rigid 3D diagonal flaps folding from tall strip into the classic clean white Sonobe parallelogram!
  if (s === 2) {
    const u = 0.36;
    const ang = e * Math.PI * 0.985;
    // Bottom-left flap rotates around [-u, 0] -> [u, -2u] (axis [1, -1, 0]) up through +Z to [u, 0]
    const blTip = rotateAroundAxis([-u, -2 * u, 0.02], [-u, 0, 0.02], [1, -1, 0], -ang);
    // Top-right flap rotates around [u, 0] -> [-u, 2u] (axis [-1, 1, 0]) up through +Z to [-u, 0]
    const trTip = rotateAroundAxis([u, 2 * u, 0.02], [u, 0, 0.02], [-1, 1, 0], -ang);
    return {
      faces: [
        // Central parallelogram body (clean, zero protruding orange corner horns)
        { id: 'sn2-body', verts: [[-u, 0, 0], [u, -2 * u, 0], [u, 0, 0], [-u, 2 * u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'base', layer: 1.0 },
        // Rigid bottom-left folding flap (colored -> flips white!)
        { id: 'sn2-fl', verts: [[-u, 0, 0.02], [u, -2 * u, 0.02], blTip], frontIsColored: false, customHex: c1, group: 'flap-bl', layer: 2.2, active: true },
        // Rigid top-right folding flap (colored -> flips white!)
        { id: 'sn2-fr', verts: [[u, 0, 0.02], [-u, 2 * u, 0.02], trTip], frontIsColored: false, customHex: c1, group: 'flap-tr', layer: 2.2, active: true },
      ],
      creases: [
        { from: [-u, 0, 0.05], to: [u, -2 * u, 0.05], kind: 'valley' },
        { from: [u, 0, 0.05], to: [-u, 2 * u, 0.05], kind: 'valley' },
        { from: [-u, 0, 0.035], to: [u, 0, 0.035], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-u, -2 * u, 0.08], [0, -u, 0.56], [u, 0, 0.08]),
          arrowCurve: sampleQuadBezier([-u + 0.04, -2 * u + 0.06, 0.14], [0, -u + 0.04, 0.62], [u - 0.04, -0.04, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([u, 2 * u, 0.08], [0, u, 0.56], [-u, 0, 0.08]),
          arrowCurve: sampleQuadBezier([u - 0.04, 2 * u - 0.06, 0.14], [0, u - 0.04, 0.62], [-u + 0.04, 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-u, -2 * u, 0], to: [u, 0, 0] },
      defaultCamera: { yaw: -0.32, pitch: 0.3, zoom: 1.02 },
    };
  }

  // Step 3: Phase A (0..0.32) 180° Y-flip from white pocket side to smooth colored side;
  //         Phase B (0.32..1.0) mountain-fold both sharp tabs BACKWARD (-Z) 90°!
  if (s === 3) {
    const u = 0.36;
    const isPhaseA = e <= 0.32;
    const flipT = isPhaseA ? easeInOutCubic(e / 0.32) : 1;
    const foldT = isPhaseA ? 0 : easeInOutCubic((e - 0.32) / 0.68);
    const flipAng = flipT * Math.PI;
    const foldAng = foldT * Math.PI * 0.5;
    const rotFlip = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], flipAng);

    // Before flip (flipAng=0): front face is WHITE (frontIsColored:false, +Z CCW), back face is COLORED!
    // After 180° Y-flip (flipAng=PI): smooth COLORED side faces +Z viewer, so +Z local -> -Z world (backward mountain fold)!
    const topTipLocal = rotateAroundAxis([-u, 2 * u, 0.015], [-u, 0, 0.015], [1, 1, 0], foldAng);
    const botTipLocal = rotateAroundAxis([u, -2 * u, 0.015], [u, 0, 0.015], [-1, -1, 0], foldAng);
    const sqVerts: Vec3[] = [[-u, 0, 0], [0, -u, 0], [u, 0, 0], [0, u, 0]].map((v) => rotFlip(v as Vec3));
    const wlVerts: Vec3[] = [[-u, 0, 0.015], [0, u, 0.015], topTipLocal].map((v) => rotFlip(v as Vec3));
    const wrVerts: Vec3[] = [[u, 0, 0.015], [0, -u, 0.015], botTipLocal].map((v) => rotFlip(v as Vec3));

    const layerSign = Math.cos(flipAng);
    return {
      faces: [
        { id: 'sn3-sq', verts: sqVerts, frontIsColored: false, customHex: c1, group: 'center', layer: 1.0 * layerSign },
        { id: 'sn3-wl', verts: wlVerts, frontIsColored: false, customHex: c1, group: 'wing-l', layer: 1.6 * layerSign, active: !isPhaseA },
        { id: 'sn3-wr', verts: wrVerts, frontIsColored: false, customHex: c1, group: 'wing-r', layer: 1.6 * layerSign, active: !isPhaseA },
      ],
      creases: isPhaseA
        ? []
        : [
            { from: [-u, 0, 0.04], to: [0, u, 0.04], kind: 'mountain', label: '山', labelT: 0.5 },
            { from: [u, 0, 0.04], to: [0, -u, 0.04], kind: 'mountain' },
            { from: [-u, 0, 0.025], to: [u, 0, 0.025], kind: 'reference' },
          ],
      targets: [],
      arrows: isPhaseA
        ? [
            {
              path: sampleQuadBezier([-u * 1.15, 0, 0.24], [0, u * 0.85, 0.72], [u * 1.15, 0, 0.24]),
              arrowCurve: sampleQuadBezier([-u * 1.18, 0.04, 0.28], [0, u * 0.9, 0.78], [u * 1.18, 0.04, 0.28]),
              kind: 'flip',
            },
          ]
        : [
            {
              path: sampleQuadBezier([u, 2 * u, 0.04], [u * 0.55, u * 1.65, -u * 0.7], [0, u, -u * 1.25]),
              arrowCurve: sampleQuadBezier([u - 0.04, 2 * u - 0.04, 0.08], [u * 0.48, u * 1.7, -u * 0.6], [-0.02, u + 0.02, -u * 1.1]),
              kind: 'fold',
            },
            {
              path: sampleQuadBezier([-u, -2 * u, 0.04], [-u * 0.55, -u * 1.65, -u * 0.7], [0, -u, -u * 1.25]),
              arrowCurve: sampleQuadBezier([-u + 0.04, -2 * u + 0.04, 0.08], [-u * 0.48, -u * 1.7, -u * 0.6], [0.02, -u - 0.02, -u * 1.1]),
              kind: 'fold',
            },
          ],
      dragGuide: isPhaseA ? { from: [-u, 0, 0], to: [u, 0, 0] } : { from: [u, 2 * u, 0], to: [0, u, -u * 1.2] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.38, pitch: 0.3, zoom: 1.04 },
    };
  }

  // Step 4: Showcase all 6 completed classic Sonobe units (square center with 45° diagonal pocket seam + 90° backward tabs)
  if (s === 4) {
    const colors = [c1, c1, c2, c2, c3, c3];
    const faces: PaperFace[] = [];
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = (col - 1) * 0.84;
      const tabT = easeInOutCubic(Math.max(0, Math.min(1, e * 6 - i)));
      const cy = (0.5 - row) * 0.8 + Math.sin(tabT * Math.PI) * 0.05;
      const u = 0.2;
      const tabAng = lerp(Math.PI * 0.42, Math.PI * 0.5, tabT);
      // Rotate unit tabs rigidly back along the left & right vertical hinges of the square center
      const lTip = rotateAroundAxis([cx - u * 2, cy - u, 0.015], [cx - u, cy - u, 0.015], [0, 1, 0], tabAng);
      const rTip = rotateAroundAxis([cx + u * 2, cy + u, 0.015], [cx + u, cy + u, 0.015], [0, 1, 0], -tabAng);
      // Classic 45° diagonal pocket seam splits the center square from (cx-u, cy-u) to (cx+u, cy+u)
      faces.push(
        { id: `sn4-u${i}-ca`, verts: [[cx - u, cy - u, 0], [cx + u, cy - u, 0], [cx + u, cy + u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 1.5, active: tabT > 0.02 && tabT < 0.98 },
        { id: `sn4-u${i}-cb`, verts: [[cx - u, cy - u, 0], [cx + u, cy + u, 0], [cx - u, cy + u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 1.6, active: tabT > 0.02 && tabT < 0.98 },
        { id: `sn4-u${i}-l`, verts: [[cx - u, cy - u, 0.015], [cx - u, cy + u, 0.015], lTip], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2.0, active: tabT > 0.02 && tabT < 0.98 },
        { id: `sn4-u${i}-r`, verts: [[cx + u, cy + u, 0.015], [cx + u, cy - u, 0.015], rTip], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2.0, active: tabT > 0.02 && tabT < 0.98 }
      );
    }
    return {
      faces,
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.32, pitch: 0.34, zoom: 1.02 },
    };
  }

  // Helper: 3D multi-color Sonobe cube with exact inscribed-tetrahedron diagonal topology
  // so every one of the 8 cube vertices has diagonal degree 3 (4 vertices incl. (+h,+h,+h)) or 0 (4 vertices)!
  const buildCubeFaces = (faceMasks: boolean[], explodeByFace: number[], rotY: number, rotXAng: number): PaperFace[] => {
    const h = 0.54;
    const cubeDefs: Array<{ id: string; color: string; center: Vec3; n: Vec3; u: Vec3; v: Vec3; split: 'p02' | 'p13' }> = [
      { id: 'front', color: c1, center: [0, 0, h], n: [0, 0, 1], u: [h, 0, 0], v: [0, h, 0], split: 'p02' },
      { id: 'back', color: c1, center: [0, 0, -h], n: [0, 0, -1], u: [-h, 0, 0], v: [0, h, 0], split: 'p02' },
      { id: 'left', color: c2, center: [-h, 0, 0], n: [-1, 0, 0], u: [0, 0, h], v: [0, h, 0], split: 'p13' },
      { id: 'right', color: c2, center: [h, 0, 0], n: [1, 0, 0], u: [0, 0, -h], v: [0, h, 0], split: 'p13' },
      { id: 'top', color: c3, center: [0, h, 0], n: [0, 1, 0], u: [h, 0, 0], v: [0, 0, -h], split: 'p13' },
      { id: 'bot', color: c3, center: [0, -h, 0], n: [0, -1, 0], u: [h, 0, 0], v: [0, 0, h], split: 'p13' },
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
      if (d.split === 'p02') {
        faces.push(
          { id: `cb-${d.id}-1`, verts: [p0, p1, p2].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 },
          { id: `cb-${d.id}-2`, verts: [p0, p2, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 }
        );
      } else {
        faces.push(
          { id: `cb-${d.id}-1`, verts: [p0, p1, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 },
          { id: `cb-${d.id}-2`, verts: [p1, p2, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active: ex > 0.02 }
        );
      }
    });
    return faces;
  };

  if (s === 5) {
    return {
      faces: buildCubeFaces([true, false, false, true, true, false], [0, 0, 0, 0.35 * (1 - e), 0.35 * (1 - e), 0], -0.64, 0.44),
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
    return {
      faces: buildCubeFaces([true, true, true, true, false, true], [0, 0, 0.34 * (1 - e), 0, 0, 0.34 * (1 - e)], -0.64, 0.44),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.92, 0.08, 0.24], [-0.68, 0.04, 0.14], [-0.42, 0.0, 0.06]),
          arrowCurve: sampleQuadBezier([-0.9, 0.14, 0.28], [-0.66, 0.1, 0.18], [-0.44, 0.04, 0.08]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([0.08, -0.94, 0.12], [0.06, -0.72, 0.06], [0.02, -0.48, 0.0]),
          arrowCurve: sampleQuadBezier([0.14, -0.9, 0.16], [0.12, -0.68, 0.1], [0.06, -0.48, 0.04]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-0.8, 0, 0], to: [-0.35, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.08 },
    };
  }

  const spinY = -0.64 + (rawT >= 0.99 && opts?.bobPhase ? opts.bobPhase * 0.45 : e * 0.28);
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
    defaultCamera: { yaw: -0.18, pitch: 0.24, zoom: 1.08 },
  };
}

// ============================================================================
// 3. 八片變形飛鏢環 (8-Sheet Transforming Ninja Star — 7 steps, 2 stages)
// ============================================================================
export function buildMagicStarScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number; primaryHex?: string }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const c1 = opts?.primaryHex || '#E06D43';
  const c2 = pickContrastHex(c1, 0);
  const hw = 0.72;

  // Step 0: Diagonal crease + fold top two corners into house shape
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const TL = rotateAroundAxis([-hw, hw, 0], [0, hw, 0], [-0.7071, -0.7071, 0], -ang);
    const TR = rotateAroundAxis([hw, hw, 0], [0, hw, 0], [0.7071, -0.7071, 0], ang);
    TL[2] += 0.018 * e;
    TR[2] += 0.018 * e;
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

  // Step 1: Fold house shape rigidly in half vertically (left half onto right half -> right trapezoid!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const shiftX = -hw * 0.5 * e;
    const rotLeft = (p: Vec3): Vec3 => {
      const r = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang);
      return [r[0] + shiftX, r[1], r[2]];
    };
    const sh = (p: Vec3): Vec3 => [p[0] + shiftX, p[1], p[2]];

    return {
      faces: [
        // Stationary right half (white lower trapezoid + colored roof flap from Step 0)
        {
          id: 'ms1-rb',
          verts: ([[0, -hw, 0], [hw, -hw, 0], [hw, 0, 0], [0, hw, 0]] as Vec3[]).map(sh),
          frontIsColored: false,
          customHex: c1,
          group: 'right-base',
          layer: 0.2,
        },
        {
          id: 'ms1-rt',
          verts: ([[0, hw, 0.018], [hw, 0, 0.018], [0, 0, 0.018]] as Vec3[]).map(sh),
          frontIsColored: true,
          customHex: c1,
          group: 'right-roof',
          layer: 1.0,
        },
        // Active left half folding rigidly over Y-axis onto right half (white outside flips to colored exterior!)
        {
          id: 'ms1-lb',
          verts: ([[0, -hw, 0.008], [0, hw, 0.008], [-hw, 0, 0.008], [-hw, -hw, 0.008]] as Vec3[]).map(rotLeft),
          frontIsColored: false,
          customHex: c1,
          group: 'left-half',
          layer: 2.2,
          active: true,
        },
        {
          id: 'ms1-lt',
          verts: ([[0, hw, 0.022], [-hw, 0, 0.022], [0, 0, 0.022]] as Vec3[]).map(rotLeft),
          frontIsColored: true,
          customHex: c1,
          group: 'left-roof',
          layer: e < 0.5 ? 2.5 : 0.6,
          active: true,
        },
      ],
      creases: [{ from: [shiftX, -hw * 1.04, 0.04], to: [shiftX, hw * 1.04, 0.04], kind: 'valley' }],
      targets: [
        {
          verts: [[shiftX, -hw, 0.03], [hw + shiftX, -hw, 0.03], [hw + shiftX, 0, 0.03], [shiftX, hw, 0.03]],
          label: '右半邊',
        },
      ],
      arrows: [
        {
          path: sampleQuadBezier([-hw + shiftX, -0.18, 0.08], [shiftX, -0.18, 0.72], [hw + shiftX, -0.18, 0.08]),
          arrowCurve: sampleQuadBezier([-hw * 0.92 + shiftX, -0.04, 0.14], [shiftX, 0.02, 0.8], [hw * 0.92 + shiftX, -0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-hw, 0, 0], to: [hw, 0, 0] },
      defaultCamera: { yaw: -0.28, pitch: 0.3, zoom: 1.04 },
    };
  }

  // Step 2: True 2-phase exact spherical-kinematics 3D Inside-Reverse Fold!
  // Phase A (0 -> 0.28): Open the front & back walls around the left spine to expose the white interior pocket.
  // Phase B (0.28 -> 1.0): Push the bottom-left corner strictly rigidly inside along the 90° arc into the pocket!
  if (s === 2) {
    const w = hw; // 0.72
    const xL = -w * 0.5; // -0.36
    const yT = w; // +0.72
    const yB = -w; // -0.72

    let phi = 0;
    let alpha = 0;
    if (e <= 0.28) {
      alpha = easeInOutCubic(e / 0.28) * (Math.PI * 0.5);
    } else {
      phi = easeInOutCubic((e - 0.28) / 0.72) * (Math.PI * 0.5);
      alpha = Math.acos(Math.min(1, Math.tan(phi * 0.5)));
    }

    const eps = alpha < 0.08 ? 0.014 * (1 - alpha / 0.08) : 0;
    const T: Vec3 = [xL, yT, 0];
    const ML: Vec3 = [xL, 0, 0];
    const BL_pos: Vec3 = [xL + w * Math.sin(phi), -w * Math.cos(phi), 0];
    const MR_f: Vec3 = [xL + w * Math.cos(alpha), 0, w * Math.sin(alpha) + eps];
    const MR_b: Vec3 = [xL + w * Math.cos(alpha), 0, -w * Math.sin(alpha) - eps];
    const BR_f: Vec3 = [xL + w * Math.cos(alpha), yB, w * Math.sin(alpha) + eps];
    const BR_b: Vec3 = [xL + w * Math.cos(alpha), yB, -w * Math.sin(alpha) - eps];

    const zRev = 0.003;
    const ML_revF: Vec3 = [xL, 0, zRev];
    const BL_f: Vec3 = [BL_pos[0], BL_pos[1], zRev];
    const BR_f_rev: Vec3 = [xL + w * Math.cos(alpha), yB, w * Math.sin(alpha) + zRev];
    const ML_revB: Vec3 = [xL, 0, -zRev];
    const BL_b: Vec3 = [BL_pos[0], BL_pos[1], -zRev];
    const BR_b_rev: Vec3 = [xL + w * Math.cos(alpha), yB, -w * Math.sin(alpha) - zRev];

    return {
      faces: [
        // Front wall split into 2 strictly planar triangles (colored outside, cream-white pocket interior!)
        { id: 'ms2-wall-f-top', verts: [T, ML, MR_f], frontIsColored: true, customHex: c1, group: 'wall-f', layer: 2.4 },
        { id: 'ms2-wall-f-bot', verts: [ML, BR_f, MR_f], frontIsColored: true, customHex: c1, group: 'wall-f', layer: 2.4 },
        // Back wall split into 2 strictly planar triangles (colored outside -Z, cream-white pocket interior +Z!)
        { id: 'ms2-wall-b-top', verts: [T, MR_b, ML], frontIsColored: true, customHex: c1, group: 'wall-b', layer: 0.4 },
        { id: 'ms2-wall-b-bot', verts: [ML, MR_b, BR_b], frontIsColored: true, customHex: c1, group: 'wall-b', layer: 0.4 },
        // Active inner-reverse triangle strictly inside the pocket behind wall-f-bot (exact rigid edge lengths w, w, w√2)
        { id: 'ms2-rev-f', verts: [ML_revF, BL_f, BR_f_rev], frontIsColored: true, customHex: c1, group: 'rev-f', layer: 1.4, active: true },
        { id: 'ms2-rev-b', verts: [ML_revB, BR_b_rev, BL_b], frontIsColored: true, customHex: c1, group: 'rev-b', layer: 1.1, active: true },
      ],
      creases: [
        { from: [T[0], T[1], T[2] + 0.02], to: [ML[0], ML[1], ML[2] + 0.02], kind: 'reference' },
        { from: [ML[0], ML[1], ML[2] + 0.02], to: [BR_f[0], BR_f[1], BR_f[2] + 0.02], kind: 'valley', label: '谷', labelT: 0.56 },
        { from: [ML[0], ML[1], ML[2] - 0.02], to: [BR_b[0], BR_b[1], BR_b[2] - 0.02], kind: 'valley' },
        { from: [ML[0], ML[1], ML[2] + 0.025], to: [BL_pos[0], BL_pos[1], BL_pos[2] + 0.025], kind: 'mountain', label: '山', labelT: 0.52 },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([xL, yB, 0.08], [xL + 0.44, -0.5, 0.3], [xL + w, 0, 0.08]),
          arrowCurve: sampleQuadBezier([xL + 0.06, yB + 0.04, 0.14], [xL + 0.48, -0.46, 0.32], [xL + w - 0.02, -0.02, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [xL, yB, 0], to: [xL + w, 0, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.44, pitch: 0.28, zoom: 1.15 },
    };
  }

  // Helper: Build 8 continuously interlocking parallelogram track units (zero inter-unit gaps!)
  // Smoothly slides from closed octagonal ring (morphT=0) to 8-point ninja star (morphT=1).
  const buildRing = (morphT: number, count: number, spread: number, spinRad: number): PaperFace[] => {
    const faces: PaperFace[] = [];
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    const angStep = Math.PI / 4; // 45° per unit
    const rIn = lerp(0.56, 0.24, morphT);
    const rMid = lerp(0.76, 0.56, morphT);
    const rOut = lerp(0.84, 1.04, morphT);
    const tipOffset = lerp(angStep * 0.5, angStep * 0.16, morphT);
    const shoulderOffset = lerp(angStep * 1.08, angStep * 1.05, morphT);

    for (let i = 0; i < count; i++) {
      const a0 = i * angStep;
      const a1 = a0 + shoulderOffset; // overlaps cleanly into next unit's track seam (zero gap!)
      const aTip = a0 + tipOffset;
      const aMid = a0 + lerp(angStep * 0.05, -angStep * 0.12, morphT);
      const aPocket = a0 + angStep * 0.55;
      const color = i % 2 === 0 ? c1 : c2;
      const z = (i % 2 === 0 ? 0.016 : -0.016) + i * 0.0012;

      const pIn0: Vec3 = [Math.cos(a0) * (rIn + spread), Math.sin(a0) * (rIn + spread), z];
      const pIn1: Vec3 = [Math.cos(a1) * (rIn + spread), Math.sin(a1) * (rIn + spread), z];
      const pMid0: Vec3 = [Math.cos(aMid) * (rMid + spread), Math.sin(aMid) * (rMid + spread), z + 0.004];
      const pOut: Vec3 = [Math.cos(aTip) * (rOut + spread), Math.sin(aTip) * (rOut + spread), z];
      const pMid1: Vec3 = [Math.cos(aPocket) * (rMid + spread), Math.sin(aPocket) * (rMid + spread), z + 0.008];

      // Interlocking parallelogram main body + overlapping diagonal pocket lip
      faces.push(
        {
          id: `ms-u${i}-a`,
          verts: [pIn0, pMid0, pOut, pIn1].map(rotZ),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: color,
          group: `u${i}`,
          layer: i % 2 === 0 ? 2 : 1,
        },
        {
          id: `ms-u${i}-b`,
          verts: [pOut, pMid1, pIn1].map(rotZ),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: color,
          group: `u${i}`,
          layer: i % 2 === 0 ? 2.2 : 1.2,
        }
      );
    }
    return faces;
  };

  // Step 3: Showcase 8 alternating parallelogram units gliding into an octagonal ring!
  if (s === 3) {
    const faces: PaperFace[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const localT = easeInOutCubic(Math.max(0, Math.min(1, (e * 1.35 - i * 0.05) / 0.85)));
      const r = lerp(0.98, 0.72, localT);
      const cx = Math.cos(a) * r;
      const cy = Math.sin(a) * r;
      const color = i % 2 === 0 ? c1 : c2;
      const rot = (p: Vec3): Vec3 => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], a - Math.PI * 0.5), [cx, cy, i * 0.002]);
      const pPts: Vec3[] = [[-0.12, -0.22, 0], [0.12, -0.02, 0], [0.12, 0.22, 0], [-0.12, 0.02, 0]];
      faces.push({
        id: `ms3-p${i}`,
        verts: pPts.map(rot),
        frontIsColored: true,
        doubleSidedColor: 'colored',
        customHex: color,
        group: `unit-${i}`,
        layer: i % 2 === 0 ? 2 : 1,
        active: localT > 0.04 && localT < 0.96,
      });
    }
    return {
      faces,
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-1.02, 0, 0.1], [-0.88, 0, 0.24], [-0.74, 0, 0.1]),
          arrowCurve: sampleQuadBezier([-1.0, 0.08, 0.12], [-0.86, 0.08, 0.28], [-0.74, 0.08, 0.12]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([1.02, 0, 0.1], [0.88, 0, 0.24], [0.74, 0, 0.1]),
          arrowCurve: sampleQuadBezier([1.0, -0.08, 0.12], [0.86, -0.08, 0.28], [0.74, -0.08, 0.12]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-0.96, 0, 0], to: [-0.7, 0, 0] },
      defaultCamera: { yaw: -0.14, pitch: 0.2, zoom: 0.96 },
    };
  }

  // Step 4: Close-up track insertion + locking corner tips fold!
  // Phase A (0 -> 0.55): Unit 2 (c2) glides straight into Unit 1's open double-track slot (z=±0.055)
  // Phase B (0.55 -> 1.0): Unit 1's two protruding corner tips rigidly fold 180° inward to lock Unit 2!
  if (s === 4) {
    const slideT = Math.min(1, e / 0.55);
    const lockT = e > 0.55 ? easeInOutCubic((e - 0.55) / 0.45) : 0;
    const dx2 = lerp(0.92, 0.34, slideT);
    const lockAng = lockT * Math.PI * 0.94;

    // Unit 1 (left, double-walled pocket opening to the right)
    const u1Front: Vec3[] = [[-0.78, -0.34, 0.055], [-0.02, -0.34, 0.055], [0.22, 0.34, 0.055], [-0.54, 0.34, 0.055]];
    const u1Back: Vec3[] = [[-0.78, -0.34, -0.055], [-0.54, 0.34, -0.055], [0.22, 0.34, -0.055], [-0.02, -0.34, -0.055]];

    // Unit 1 locking corner tips on the right edge (folding around Unit 2's diagonal spine!)
    const tipTop = rotateAroundAxis([0.44, 0.34, 0.06], [0.22, 0.34, 0.06], [0, 1, 0], -lockAng);
    const tipBot = rotateAroundAxis([0.2, -0.34, 0.06], [-0.02, -0.34, 0.06], [0, 1, 0], -lockAng);

    // Unit 2 (right, high-contrast color sliding at z = 0 right between Unit 1's walls)
    const u2Body: Vec3[] = [
      [-0.26 + dx2, -0.32, 0],
      [0.44 + dx2, -0.32, 0],
      [0.68 + dx2, 0.32, 0],
      [-0.02 + dx2, 0.32, 0],
    ];

    return {
      faces: [
        { id: 'ms4-u1-back', verts: u1Back, frontIsColored: true, customHex: c1, group: 'u1', layer: 0.6 },
        { id: 'ms4-u2', verts: u2Body, frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'u2', layer: 1.5, active: e <= 0.55 },
        { id: 'ms4-u1-front', verts: u1Front, frontIsColored: true, customHex: c1, group: 'u1', layer: 2.2 },
        // Twin protruding locking tips fold inward over Unit 2 during Phase B
        { id: 'ms4-tip-t', verts: [[0.22, 0.34, 0.06], [0.14, 0.12, 0.06], tipTop], frontIsColored: true, customHex: c1, group: 'tip-t', layer: 2.7, active: e > 0.55 },
        { id: 'ms4-tip-b', verts: [[-0.02, -0.34, 0.06], [0.06, -0.12, 0.06], tipBot], frontIsColored: true, customHex: c1, group: 'tip-b', layer: 2.7, active: e > 0.55 },
      ],
      creases: [
        { from: [0.22, 0.34, 0.08], to: [0.14, 0.12, 0.08], kind: 'valley' },
        { from: [-0.02, -0.34, 0.08], to: [0.06, -0.12, 0.08], kind: 'valley' },
      ],
      targets: [],
      arrows:
        e <= 0.55
          ? [
              {
                path: sampleQuadBezier([0.78, 0, 0.12], [0.46, 0.04, 0.32], [0.12, 0, 0.12]),
                arrowCurve: sampleQuadBezier([0.76, 0.1, 0.16], [0.44, 0.14, 0.36], [0.14, 0.1, 0.16]),
                kind: 'pull',
              },
            ]
          : [
              {
                path: sampleQuadBezier([0.44, 0.34, 0.1], [0.26, 0.34, 0.36], [0.02, 0.24, 0.12]),
                arrowCurve: sampleQuadBezier([0.42, 0.36, 0.14], [0.24, 0.36, 0.4], [0.04, 0.26, 0.16]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([0.2, -0.34, 0.1], [0.02, -0.34, 0.36], [-0.2, -0.24, 0.12]),
                arrowCurve: sampleQuadBezier([0.18, -0.36, 0.14], [0.0, -0.36, 0.4], [-0.18, -0.26, 0.16]),
                kind: 'fold',
              },
            ],
      dragGuide: { from: [0.78, 0, 0], to: [0.12, 0, 0] },
      defaultCamera: { yaw: -0.36, pitch: 0.26, zoom: 1.02 },
    };
  }

  // Step 5: Connect all 8 into closed octagonal ring!
  if (s === 5) {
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

  // Step 6: Live morphing between octagonal ring & 8-point ninja star!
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
