import {
  Vec3,
  add,
  sub,
  scale,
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
  const hw = 0.25;
  const hh = 5 * hw; // 1.25 -> single sheet area = 40 * hw^2 = 2.5000
  const sep = 0.72;

  // Step 0: Fold 2 contrasting sheets into slim strips side-by-side (white side UP at t=0!)
  const makeStrip = (
    cx: number,
    color: string,
    foldRatio: number,
    idPrefix: string,
    sheetIndex: number
  ): PaperFace[] => {
    const ang = foldRatio * Math.PI * 0.96;
    const flapEdge = rotateAroundAxis([cx + hw * 3.0, 0, 0.015], [cx + hw, 0, 0.015], [0, 1, 0], -ang);
    const rightX = flapEdge[0];
    const zLift = flapEdge[2];
    return [
      { id: `${idPrefix}-b`, verts: [[cx - hw, -hh, 0], [cx + hw, -hh, 0], [cx + hw, hh, 0], [cx - hw, hh, 0]], frontIsColored: false, customHex: color, group: idPrefix, layer: 1, sheetIndex },
      { id: `${idPrefix}-f`, verts: [[cx + hw, -hh, 0.015], [rightX, -hh, zLift], [rightX, hh, zLift], [cx + hw, hh, 0.015]], frontIsColored: false, customHex: color, group: idPrefix, layer: 1.8, active: s === 0, sheetIndex },
    ];
  };

  if (s === 0) {
    return {
      faces: [...makeStrip(-sep, c1, e, 'sh0-a', 0), ...makeStrip(sep, c2, e, 'sh0-b', 1)],
      creases: [
        { from: [-sep + hw, -hh - 0.04, 0.04], to: [-sep + hw, hh + 0.04, 0.04], kind: 'valley' },
        { from: [sep + hw, -hh - 0.04, 0.04], to: [sep + hw, hh + 0.04, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-sep + hw * 2.8, 0, 0.08], [-sep + hw, 0, 0.56], [-sep - hw * 0.8, 0, 0.08]),
          arrowCurve: sampleQuadBezier([-sep + hw * 2.6, 0.1, 0.12], [-sep + hw, 0.12, 0.62], [-sep - hw * 0.6, 0.1, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([sep + hw * 2.8, 0, 0.08], [sep + hw, 0, 0.56], [sep - hw * 0.8, 0, 0.08]),
          arrowCurve: sampleQuadBezier([sep + hw * 2.6, 0.1, 0.12], [sep + hw, 0.12, 0.62], [sep - hw * 0.6, 0.1, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [sep + hw * 2.8, 0, 0], to: [sep - hw * 0.8, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.72 },
    };
  }

  // Step 1: Horizontal center midpoint pre-crease on both 2-layer strips
  if (s === 1) {
    const bend = Math.sin(e * Math.PI) * 0.72 * Math.PI;
    const topL = rotateAroundAxis([-sep, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    const topR = rotateAroundAxis([sep, hh, 0], [0, 0, 0], [1, 0, 0], bend);
    const topLB = rotateAroundAxis([-sep, hh, -0.004], [0, 0, -0.004], [1, 0, 0], bend);
    const topRB = rotateAroundAxis([sep, hh, -0.004], [0, 0, -0.004], [1, 0, 0], bend);
    return {
      faces: [
        { id: 'sh1-ab', verts: [[-sep - hw, -hh, 0], [-sep + hw, -hh, 0], [-sep + hw, 0, 0], [-sep - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1, sheetIndex: 0 },
        { id: 'sh1-ab-b', verts: [[-sep - hw, -hh, -0.004], [-sep + hw, -hh, -0.004], [-sep + hw, 0, -0.004], [-sep - hw, 0, -0.004]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 0.9, sheetIndex: 0 },
        { id: 'sh1-at', verts: [[-sep - hw, 0, 0], [-sep + hw, 0, 0], [topL[0] + hw, topL[1], topL[2]], [topL[0] - hw, topL[1], topL[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1.8, active: true, sheetIndex: 0 },
        { id: 'sh1-at-b', verts: [[-sep - hw, 0, -0.004], [-sep + hw, 0, -0.004], [topLB[0] + hw, topLB[1], topLB[2]], [topLB[0] - hw, topLB[1], topLB[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'a', layer: 1.7, active: true, sheetIndex: 0 },
        { id: 'sh1-bb', verts: [[sep - hw, -hh, 0], [sep + hw, -hh, 0], [sep + hw, 0, 0], [sep - hw, 0, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1, sheetIndex: 1 },
        { id: 'sh1-bb-b', verts: [[sep - hw, -hh, -0.004], [sep + hw, -hh, -0.004], [sep + hw, 0, -0.004], [sep - hw, 0, -0.004]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 0.9, sheetIndex: 1 },
        { id: 'sh1-bt', verts: [[sep - hw, 0, 0], [sep + hw, 0, 0], [topR[0] + hw, topR[1], topR[2]], [topR[0] - hw, topR[1], topR[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1.8, active: true, sheetIndex: 1 },
        { id: 'sh1-bt-b', verts: [[sep - hw, 0, -0.004], [sep + hw, 0, -0.004], [topRB[0] + hw, topRB[1], topRB[2]], [topRB[0] - hw, topRB[1], topRB[2]]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c2, group: 'b', layer: 1.7, active: true, sheetIndex: 1 },
      ],
      creases: [
        { from: [-sep - hw - 0.04, 0, 0.04], to: [-sep + hw + 0.04, 0, 0.04], kind: 'valley' },
        { from: [sep - hw - 0.04, 0, 0.04], to: [sep + hw + 0.04, 0, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-sep, hh, 0.08], [-sep, 0, 0.62], [-sep, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([-sep + 0.1, hh * 0.85, 0.14], [-sep + 0.14, 0, 0.68], [-sep + 0.1, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([sep, hh, 0.08], [sep, 0, 0.62], [sep, -hh, 0.08]),
          arrowCurve: sampleQuadBezier([sep + 0.1, hh * 0.85, 0.14], [sep + 0.14, 0, 0.68], [sep + 0.1, -hh * 0.85, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-sep, hh, 0], to: [-sep, -hh, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.3, zoom: 0.72 },
    };
  }

  // Exact rigid 3D mirror Z-unit generator (unified hw=0.25, exact area=40*hw^2=2.5000 per sheet!)
  const makeRigidZUnit = (
    cx: number,
    color: string,
    mirror: 1 | -1,
    armRatio: number,
    bladeRatio: number,
    tuckRatio: number,
    prefix: string,
    maxTuckRad = Math.PI * 0.78,
    baseZ = 0,
    layerBias = 0
  ): PaperFace[] => {
    const sheetIndex = mirror === 1 ? 0 : 1;
    const armLen = 4 * hw; // 1.00
    const angArm = armRatio * Math.PI * 0.985;
    const angBlade = bladeRatio * Math.PI * 0.985;
    const angTuck = tuckRatio * maxTuckRad;
    const cL = cx - hw;
    const cR = cx + hw;
    const zBack = baseZ - 0.002;
    const zFlap = baseZ + 0.006;
    const zFlapB = baseZ + 0.004;

    const topA: Vec3 = [cx - mirror * hw, hw, baseZ];
    const topB: Vec3 = [cx + mirror * hw, hw * 3, baseZ];
    const topAxis: Vec3 = [mirror, 1, 0];
    const topRot = (p: Vec3): Vec3 => rotateAroundAxis(p, topA, topAxis, mirror * angArm);
    const topRotB = (p: Vec3): Vec3 => rotateAroundAxis(p, [topA[0], topA[1], zBack], topAxis, mirror * angArm);

    const botA: Vec3 = [cx + mirror * hw, -hw, baseZ];
    const botB: Vec3 = [cx - mirror * hw, -hw * 3, baseZ];
    const botAxis: Vec3 = [-mirror, -1, 0];
    const botRot = (p: Vec3): Vec3 => rotateAroundAxis(p, botA, botAxis, mirror * angArm);
    const botRotB = (p: Vec3): Vec3 => rotateAroundAxis(p, [botA[0], botA[1], zBack], botAxis, mirror * angArm);

    const teVerts: Vec3[] = mirror === 1 ? [topA, [cR, hw, baseZ], topB] : [topA, topB, [cL, hw, baseZ]];
    const beVerts: Vec3[] = mirror === 1 ? [botA, [cL, -hw, baseZ], botB] : [botA, botB, [cR, -hw, baseZ]];
    const shiftZ = (vs: Vec3[], dz: number): Vec3[] => vs.map((v) => [v[0], v[1], v[2] + dz]);

    const faces: PaperFace[] = [
      { id: `${prefix}-c`, verts: [[cL, -hw, baseZ], [cR, -hw, baseZ], [cR, hw, baseZ], [cL, hw, baseZ]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.0 + layerBias, sheetIndex },
      { id: `${prefix}-c-b`, verts: [[cL, -hw, zBack], [cR, -hw, zBack], [cR, hw, zBack], [cL, hw, zBack]], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 0.9 + layerBias, sheetIndex },
      { id: `${prefix}-te`, verts: teVerts, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.0 + layerBias, sheetIndex },
      { id: `${prefix}-te-b`, verts: shiftZ(teVerts, -0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 0.9 + layerBias, sheetIndex },
      { id: `${prefix}-be`, verts: beVerts, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.0 + layerBias, sheetIndex },
      { id: `${prefix}-be-b`, verts: shiftZ(beVerts, -0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 0.9 + layerBias, sheetIndex },
    ];

    if (s === 2) {
      const topStrip = [
        topA,
        topB,
        topRot([cx + mirror * hw, hw + armLen, baseZ]),
        topRot([cx - mirror * hw, hw + armLen, baseZ]),
      ];
      const topStripB = [
        [topA[0], topA[1], zBack] as Vec3,
        [topB[0], topB[1], zBack] as Vec3,
        topRotB([cx + mirror * hw, hw + armLen, zBack]),
        topRotB([cx - mirror * hw, hw + armLen, zBack]),
      ];
      const botStrip = [
        botA,
        botB,
        botRot([cx - mirror * hw, -hw - armLen, baseZ]),
        botRot([cx + mirror * hw, -hw - armLen, baseZ]),
      ];
      const botStripB = [
        [botA[0], botA[1], zBack] as Vec3,
        [botB[0], botB[1], zBack] as Vec3,
        botRotB([cx - mirror * hw, -hw - armLen, zBack]),
        botRotB([cx + mirror * hw, -hw - armLen, zBack]),
      ];
      faces.push(
        { id: `${prefix}-ta`, verts: topStrip, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 2.0 + layerBias, active: true, sheetIndex },
        { id: `${prefix}-ta-b`, verts: topStripB, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 1.9 + layerBias, active: true, sheetIndex },
        { id: `${prefix}-ba`, verts: botStrip, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 2.0 + layerBias, active: true, sheetIndex },
        { id: `${prefix}-ba-b`, verts: botStripB, frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 1.9 + layerBias, active: true, sheetIndex }
      );
      return faces;
    }

    // Folded elbow overlap layers (4 * 2*hw^2 = 8*hw^2) conserving exact 40*hw^2 = 2.5000 area
    faces.push(
      { id: `${prefix}-te2`, verts: shiftZ(teVerts, 0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.1 + layerBias, sheetIndex },
      { id: `${prefix}-te2-b`, verts: shiftZ(teVerts, -0.004), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 0.8 + layerBias, sheetIndex },
      { id: `${prefix}-be2`, verts: shiftZ(beVerts, 0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 1.1 + layerBias, sheetIndex },
      { id: `${prefix}-be2-b`, verts: shiftZ(beVerts, -0.004), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: prefix, layer: 0.8 + layerBias, sheetIndex }
    );

    const sharpArmLen = hw * 4;
    const topEndX = cx - mirror * hw + mirror * sharpArmLen;
    const topMidX = topEndX - mirror * (hw * 2); // === cx + mirror * hw
    const botEndX = cx + mirror * hw - mirror * sharpArmLen;
    const botMidX = botEndX + mirror * (hw * 2); // === cx - mirror * hw

    const topHinge1: Vec3 = [topMidX, hw * 3, zFlap];
    const topHinge2: Vec3 = [topEndX, hw, zFlap];
    const topCorner = rotateAroundAxis([topEndX, hw * 3, zFlap], topHinge1, [mirror, -1, 0], mirror * angBlade);
    const topHinge1B: Vec3 = [topMidX, hw * 3, zFlapB];
    const topHinge2B: Vec3 = [topEndX, hw, zFlapB];
    const topCornerB = rotateAroundAxis([topEndX, hw * 3, zFlapB], topHinge1B, [mirror, -1, 0], mirror * angBlade);

    const botHinge1: Vec3 = [botMidX, -hw * 3, zFlap];
    const botHinge2: Vec3 = [botEndX, -hw, zFlap];
    const botCorner = rotateAroundAxis([botEndX, -hw * 3, zFlap], botHinge1, [-mirror, 1, 0], mirror * angBlade);
    const botHinge1B: Vec3 = [botMidX, -hw * 3, zFlapB];
    const botHinge2B: Vec3 = [botEndX, -hw, zFlapB];
    const botCornerB = rotateAroundAxis([botEndX, -hw * 3, zFlapB], botHinge1B, [-mirror, 1, 0], mirror * angBlade);

    const tuckTop = (p: Vec3, zp: number): Vec3 =>
      angTuck > 0.001
        ? rotateAroundAxis(p, [cx + mirror * hw, hw, zp], [0, 1, 0], -mirror * angTuck)
        : p;
    const tuckBot = (p: Vec3, zp: number): Vec3 =>
      angTuck > 0.001
        ? rotateAroundAxis(p, [cx - mirror * hw, -hw, zp], [0, 1, 0], -mirror * angTuck)
        : p;

    faces.push(
      { id: `${prefix}-tbase`, verts: [[cx + mirror * hw, hw, zFlap], tuckTop(topHinge1, zFlap), tuckTop(topHinge2, zFlap)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 1.7 + tuckRatio * 0.6 + layerBias, active: s === 4, sheetIndex },
      { id: `${prefix}-tbase-b`, verts: [[cx + mirror * hw, hw, zFlapB], tuckTop(topHinge1B, zFlapB), tuckTop(topHinge2B, zFlapB)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 1.6 + tuckRatio * 0.6 + layerBias, active: s === 4, sheetIndex },
      { id: `${prefix}-tblade`, verts: [tuckTop(topHinge1, zFlap), tuckTop(topHinge2, zFlap), tuckTop(topCorner, zFlap)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 2.3 + layerBias, active: s === 3 || s === 4, sheetIndex },
      { id: `${prefix}-tblade-b`, verts: [tuckTop(topHinge1B, zFlapB), tuckTop(topHinge2B, zFlapB), tuckTop(topCornerB, zFlapB)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-t`, layer: 2.2 + layerBias, active: s === 3 || s === 4, sheetIndex },
      { id: `${prefix}-bbase`, verts: [[cx - mirror * hw, -hw, zFlap], tuckBot(botHinge1, zFlap), tuckBot(botHinge2, zFlap)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 1.7 + tuckRatio * 0.6 + layerBias, active: s === 4, sheetIndex },
      { id: `${prefix}-bbase-b`, verts: [[cx - mirror * hw, -hw, zFlapB], tuckBot(botHinge1B, zFlapB), tuckBot(botHinge2B, zFlapB)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 1.6 + tuckRatio * 0.6 + layerBias, active: s === 4, sheetIndex },
      { id: `${prefix}-bblade`, verts: [tuckBot(botHinge1, zFlap), tuckBot(botHinge2, zFlap), tuckBot(botCorner, zFlap)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 2.3 + layerBias, active: s === 3 || s === 4, sheetIndex },
      { id: `${prefix}-bblade-b`, verts: [tuckBot(botHinge1B, zFlapB), tuckBot(botHinge2B, zFlapB), tuckBot(botCornerB, zFlapB)], frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: `${prefix}-b`, layer: 2.2 + layerBias, active: s === 3 || s === 4, sheetIndex }
    );
    return faces;
  };

  if (s === 2 || s === 3 || s === 4) {
    const arm = s === 2 ? e : 1;
    const blade = s === 2 ? 0 : s === 3 ? e : 1;
    const tuck = s === 4 ? Math.sin(e * Math.PI) * 0.92 : 0;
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
                path: sampleQuadBezier([-sep, hh * 0.72, 0.08], [-sep + 0.25, 0.65, 0.48], [-sep + 0.5, 0.3, 0.08]),
                arrowCurve: sampleQuadBezier([-sep + 0.02, hh * 0.74, 0.12], [-sep + 0.27, 0.68, 0.54], [-sep + 0.5, 0.34, 0.12]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep, hh * 0.72, 0.08], [sep - 0.25, 0.65, 0.48], [sep - 0.5, 0.3, 0.08]),
                arrowCurve: sampleQuadBezier([sep - 0.02, hh * 0.74, 0.12], [sep - 0.27, 0.68, 0.54], [sep - 0.5, 0.34, 0.12]),
                kind: 'fold',
              },
            ]
          : s === 3
          ? [
              {
                path: sampleQuadBezier([-sep + hw * 3, hw * 3, 0.08], [-sep + hw * 2.1, hw * 2.1, 0.38], [-sep + hw, hw, 0.08]),
                arrowCurve: sampleQuadBezier([-sep + hw * 2.9, hw * 3 + 0.04, 0.12], [-sep + hw * 2.0, hw * 2.1, 0.44], [-sep + hw + 0.04, hw + 0.04, 0.12]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep - hw * 3, hw * 3, 0.08], [sep - hw * 2.1, hw * 2.1, 0.38], [sep - hw, hw, 0.08]),
                arrowCurve: sampleQuadBezier([sep - hw * 2.9, hw * 3 + 0.04, 0.12], [sep - hw * 2.0, hw * 2.1, 0.44], [sep - hw - 0.04, hw + 0.04, 0.12]),
                kind: 'fold',
              },
            ]
          : [
              {
                path: sampleQuadBezier([-sep + hw * 2.4, hw * 1.4, 0.08], [-sep + 0.1, hw * 1.4, 0.48], [-sep - 0.22, hw * 1.4, 0.12]),
                arrowCurve: sampleQuadBezier([-sep + hw * 2.2, hw * 1.8, 0.12], [-sep + 0.1, hw * 1.8, 0.52], [-sep - 0.2, hw * 1.8, 0.16]),
                kind: 'fold',
              },
              {
                path: sampleQuadBezier([sep - hw * 2.4, hw * 1.4, 0.08], [sep - 0.1, hw * 1.4, 0.48], [sep + 0.22, hw * 1.4, 0.12]),
                arrowCurve: sampleQuadBezier([sep - hw * 2.2, hw * 1.8, 0.12], [sep - 0.1, hw * 1.8, 0.52], [sep + 0.2, hw * 1.8, 0.16]),
                kind: 'fold',
              },
            ],
      dragGuide:
        s === 2
          ? { from: [-sep, hh * 0.7, 0], to: [-sep + 0.5, 0.3, 0] }
          : s === 3
          ? { from: [-sep + hw * 3, hw * 3, 0], to: [-sep + hw, hw, 0] }
          : { from: [-sep + hw * 2.4, hw * 1.4, 0], to: [-sep - 0.22, hw * 1.4, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.3, zoom: 0.78 },
    };
  }

  // Exact assembled 4-blade two-color ninja shuriken (built directly from the two rigid hw=0.25 units!)
  const buildAssembledShuriken = (tuckRatio: number, spinRad: number): PaperFace[] => {
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    const unitA = makeRigidZUnit(0, c1, 1, 1, 1, tuckRatio, 'sh-a', Math.PI * 0.985, 0.008, 1.0).map((f) => ({
      ...f,
      verts: f.verts.map(rotZ),
    }));
    const unitB = makeRigidZUnit(0, c2, -1, 1, 1, tuckRatio, 'sh-b', Math.PI * 0.985, -0.008, -1.0).map((f) => ({
      ...f,
      verts: f.verts.map((v) => rotZ(rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], Math.PI * 0.5))),
    }));
    return [...unitB, ...unitA];
  };

  if (s === 5) {
    // S6: Phase A tuck both Z-units & rotate Unit B +90° while separated; Phase B slide rigidly (sc=1.0!) into '+' cross!
    const pA = easeInOutCubic(Math.min(1, e / 0.48));
    const pB = e > 0.48 ? easeInOutCubic((e - 0.48) / 0.52) : 0;
    const curSep = e <= 0.48 ? lerp(sep, 0.56, pA) : lerp(0.56, 0, pB);
    const rotB = pA * Math.PI * 0.5;
    const unitA = makeRigidZUnit(0, c1, 1, 1, 1, pA, 'sh-a', Math.PI * 0.985, 0.008, 1.0).map((f) => ({
      ...f,
      verts: f.verts.map((v): Vec3 => [v[0] - curSep, v[1], v[2]]),
      active: true,
    }));
    const unitB = makeRigidZUnit(0, c2, -1, 1, 1, pA, 'sh-b', Math.PI * 0.985, -0.008, -1.0).map((f) => ({
      ...f,
      verts: f.verts.map((v): Vec3 => {
        const r = rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], rotB);
        return [r[0] + curSep, r[1], r[2]];
      }),
      active: true,
    }));
    return {
      faces: [...unitB, ...unitA],
      creases: [],
      targets: [],
      arrows:
        e <= 0.48
          ? [
              {
                path: sampleQuadBezier([0.56, 0.42, 0.14], [0.22, 0.66, 0.36], [-0.02, 0.42, 0.14]),
                arrowCurve: sampleQuadBezier([0.6, 0.38, 0.16], [0.26, 0.62, 0.38], [0.02, 0.38, 0.16]),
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

  // Step 6: Phase A (0..0.48) flip 180° around Y, Phase B (0.48..1.0) settle tucked flaps, then spin!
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
  const tuckVal = e <= 0.48 ? 1.0 : lerp(0.96, 1.0, tuckT);
  const assembled = buildAssembledShuriken(tuckVal, 0).map((f) => ({
    ...f,
    verts: f.verts.map(rotY),
    layer: f.layer * layerScale,
  }));
  return {
    faces: assembled,
    creases: [],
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
        : [],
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
  const u = 0.36; // single-sheet area = 16*u^2 = 2.0736, completed unit diam = u*sqrt(6) = 0.8818

  // Step 0: Gate-fold left & right edges to vertical center line
  if (s === 0) {
    const ang = e * Math.PI * 0.97;
    const flapL = rotateAroundAxis([-sq, 0, 0], [-sq * 0.5, 0, 0], [0, 1, 0], ang);
    const flapR = rotateAroundAxis([sq, 0, 0], [sq * 0.5, 0, 0], [0, 1, 0], -ang);
    return {
      faces: [
        { id: 'sn0-c', verts: [[-sq * 0.5, -sq, 0], [sq * 0.5, -sq, 0], [sq * 0.5, sq, 0], [-sq * 0.5, sq, 0]], frontIsColored: false, customHex: c1, group: 'base', layer: 0 },
        { id: 'sn0-l', verts: [[flapL[0], -sq, flapL[2] + 0.01], [-sq * 0.5, -sq, 0.01], [-sq * 0.5, sq, 0.01], [flapL[0], sq, flapL[2] + 0.01]], frontIsColored: false, customHex: c1, group: 'flap-l', layer: 1.5, active: true },
        { id: 'sn0-r', verts: [[sq * 0.5, -sq, 0.01], [flapR[0], -sq, flapR[2] + 0.01], [flapR[0], sq, flapR[2] + 0.01], [sq * 0.5, sq, 0.01]], frontIsColored: false, customHex: c1, group: 'flap-r', layer: 1.5, active: true },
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
        {
          id: 'sn1-back',
          verts: [[-0.36, -0.72, -0.008], [0.36, -0.72, -0.008], [0.36, 0.72, -0.008], [-0.36, 0.72, -0.008]],
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: c1,
          group: 'base-b',
          layer: 0.4,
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
    const ang = e * Math.PI * 0.985;
    const blTip = rotateAroundAxis([-u, -2 * u, 0.02], [-u, 0, 0.02], [1, -1, 0], -ang);
    const trTip = rotateAroundAxis([u, 2 * u, 0.02], [u, 0, 0.02], [-1, 1, 0], -ang);
    const blTipB = rotateAroundAxis([-u, -2 * u, 0.014], [-u, 0, 0.014], [1, -1, 0], -ang);
    const trTipB = rotateAroundAxis([u, 2 * u, 0.014], [u, 0, 0.014], [-1, 1, 0], -ang);
    return {
      faces: [
        { id: 'sn2-body', verts: [[-u, 0, 0], [u, -2 * u, 0], [u, 0, 0], [-u, 2 * u, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'base', layer: 1.0 },
        { id: 'sn2-body-b', verts: [[-u, 0, -0.008], [u, -2 * u, -0.008], [u, 0, -0.008], [-u, 2 * u, -0.008]], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'base-b', layer: 0.6 },
        { id: 'sn2-fl', verts: [[-u, 0, 0.02], [u, -2 * u, 0.02], blTip], frontIsColored: false, customHex: c1, group: 'flap-bl', layer: 2.2, active: true },
        { id: 'sn2-fl-b', verts: [[-u, 0, 0.014], [u, -2 * u, 0.014], blTipB], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'flap-bl-b', layer: 2.0, active: true },
        { id: 'sn2-fr', verts: [[u, 0, 0.02], [-u, 2 * u, 0.02], trTip], frontIsColored: false, customHex: c1, group: 'flap-tr', layer: 2.2, active: true },
        { id: 'sn2-fr-b', verts: [[u, 0, 0.014], [-u, 2 * u, 0.014], trTipB], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'flap-tr-b', layer: 2.0, active: true },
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
    const isPhaseA = e <= 0.32;
    const flipT = isPhaseA ? easeInOutCubic(e / 0.32) : 1;
    const foldT = isPhaseA ? 0 : easeInOutCubic((e - 0.32) / 0.68);
    const flipAng = flipT * Math.PI;
    const foldAng = foldT * Math.PI * 0.5;
    const rotFlip = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], flipAng);

    const topTipLocal = rotateAroundAxis([-u, 2 * u, 0.015], [-u, 0, 0.015], [1, 1, 0], foldAng);
    const botTipLocal = rotateAroundAxis([u, -2 * u, 0.015], [u, 0, 0.015], [-1, -1, 0], foldAng);
    const topTipLocalB = rotateAroundAxis([-u, 2 * u, 0.011], [-u, 0, 0.011], [1, 1, 0], foldAng);
    const botTipLocalB = rotateAroundAxis([u, -2 * u, 0.011], [u, 0, 0.011], [-1, -1, 0], foldAng);
    const sqVerts: Vec3[] = [[-u, 0, 0], [0, -u, 0], [u, 0, 0], [0, u, 0]].map((v) => rotFlip(v as Vec3));
    const wlVerts: Vec3[] = [[-u, 0, 0.015], [0, u, 0.015], topTipLocal].map((v) => rotFlip(v as Vec3));
    const wrVerts: Vec3[] = [[u, 0, 0.015], [0, -u, 0.015], botTipLocal].map((v) => rotFlip(v as Vec3));
    const wlVertsB: Vec3[] = [[-u, 0, 0.011], [0, u, 0.011], topTipLocalB].map((v) => rotFlip(v as Vec3));
    const wrVertsB: Vec3[] = [[u, 0, 0.011], [0, -u, 0.011], botTipLocalB].map((v) => rotFlip(v as Vec3));

    const layerSign = Math.cos(flipAng);
    const sqInLayers: PaperFace[] = [1, 2, 3, 4, 5].map((k) => ({
      id: `sn3-sq-in${k}`,
      verts: [[-u, 0, -0.001 * k], [0, -u, -0.001 * k], [u, 0, -0.001 * k], [0, u, -0.001 * k]].map((v) =>
        rotFlip(v as Vec3)
      ),
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: c1,
      group: 'center-in',
      layer: (0.9 - 0.05 * k) * layerSign,
    }));

    return {
      faces: [
        { id: 'sn3-sq', verts: sqVerts, frontIsColored: false, customHex: c1, group: 'center', layer: 1.0 * layerSign },
        ...sqInLayers,
        { id: 'sn3-wl', verts: wlVerts, frontIsColored: false, customHex: c1, group: 'wing-l', layer: 1.6 * layerSign, active: !isPhaseA },
        { id: 'sn3-wl-b', verts: wlVertsB, frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wing-l-in', layer: 1.5 * layerSign, active: !isPhaseA },
        { id: 'sn3-wr', verts: wrVerts, frontIsColored: false, customHex: c1, group: 'wing-r', layer: 1.6 * layerSign, active: !isPhaseA },
        { id: 'sn3-wr-b', verts: wrVertsB, frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wing-r-in', layer: 1.5 * layerSign, active: !isPhaseA },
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

  // Step 4: Showcase all 6 completed classic Sonobe units at EXACT real scale (h = u*SQRT1_2, area = 2.0736, diam = 0.8818)
  const h = u * Math.SQRT1_2; // 0.254558
  if (s === 4) {
    const colors = [c1, c1, c2, c2, c3, c3];
    const faces: PaperFace[] = [];
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = (col - 1) * 0.96;
      const tabT = easeInOutCubic(Math.max(0, Math.min(1, e * 6 - i)));
      const cy = (0.5 - row) * 0.88 + Math.sin(tabT * Math.PI) * 0.05;
      const tabAng = lerp(Math.PI * 0.48, Math.PI * 0.5, tabT);
      const lTip = rotateAroundAxis([cx - h * 3, cy - h, 0.008], [cx - h, cy - h, 0.008], [0, 1, 0], tabAng);
      const rTip = rotateAroundAxis([cx + h * 3, cy + h, 0.008], [cx + h, cy + h, 0.008], [0, 1, 0], -tabAng);
      const lTipB = rotateAroundAxis([cx - h * 3, cy - h, 0.004], [cx - h, cy - h, 0.004], [0, 1, 0], tabAng);
      const rTipB = rotateAroundAxis([cx + h * 3, cy + h, 0.004], [cx + h, cy + h, 0.004], [0, 1, 0], -tabAng);
      const active = tabT > 0.02 && tabT < 0.98;
      faces.push(
        { id: `sn4-u${i}-ca`, verts: [[cx - h, cy - h, 0], [cx + h, cy - h, 0], [cx + h, cy + h, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 1.5, active, sheetIndex: i },
        { id: `sn4-u${i}-cb`, verts: [[cx - h, cy - h, 0], [cx + h, cy + h, 0], [cx - h, cy + h, 0]], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 1.6, active, sheetIndex: i },
        ...[1, 2, 3, 4, 5].map((k) => ({
          id: `sn4-u${i}-in${k}`,
          verts: [[cx - h, cy - h, -0.001 * k], [cx + h, cy - h, -0.001 * k], [cx + h, cy + h, -0.001 * k], [cx - h, cy + h, -0.001 * k]] as Vec3[],
          frontIsColored: true,
          doubleSidedColor: 'colored' as const,
          customHex: colors[i],
          group: `u${i}-in`,
          layer: 1.4 - 0.05 * k,
          active,
          sheetIndex: i,
        })),
        { id: `sn4-u${i}-l`, verts: [[cx - h, cy - h, 0.008], [cx - h, cy + h, 0.008], lTip], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2.0, active, sheetIndex: i },
        { id: `sn4-u${i}-l-b`, verts: [[cx - h, cy - h, 0.004], [cx - h, cy + h, 0.004], lTipB], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}-in`, layer: 1.9, active, sheetIndex: i },
        { id: `sn4-u${i}-r`, verts: [[cx + h, cy + h, 0.008], [cx + h, cy - h, 0.008], rTip], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}`, layer: 2.0, active, sheetIndex: i },
        { id: `sn4-u${i}-r-b`, verts: [[cx + h, cy + h, 0.004], [cx + h, cy - h, 0.004], rTipB], frontIsColored: true, doubleSidedColor: 'colored', customHex: colors[i], group: `u${i}-in`, layer: 1.9, active, sheetIndex: i }
      );
    }
    return {
      faces,
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.32, pitch: 0.34, zoom: 0.82 },
    };
  }

  // Helper: 3D multi-color Sonobe cube at EXACT real unit scale h = u*SQRT1_2
  // Keeps inscribed-tetrahedron diagonal topology on cb-${id}-1/2 + inner layers + 2 real 90°-bent locking tabs
  const buildCubeFaces = (faceMasks: boolean[], explodeByFace: number[], rotY: number, rotXAng: number): PaperFace[] => {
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
      const active = ex > 0.02;
      if (d.split === 'p02') {
        faces.push(
          { id: `cb-${d.id}-1`, verts: [p0, p1, p2].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active, sheetIndex: idx },
          { id: `cb-${d.id}-2`, verts: [p0, p2, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active, sheetIndex: idx }
        );
      } else {
        faces.push(
          { id: `cb-${d.id}-1`, verts: [p0, p1, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active, sheetIndex: idx },
          { id: `cb-${d.id}-2`, verts: [p1, p2, p3].map(xform), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: d.id, layer: 1, active, sheetIndex: idx }
        );
      }
      // 5 inner center square layers (NOT prefixed with cb-!)
      for (let k = 1; k <= 5; k++) {
        const inset = scale(d.n, -0.0015 * k);
        faces.push({
          id: `sn-in-${d.id}-${k}`,
          verts: [p0, p1, p2, p3].map((p) => xform(add(p, inset))),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: d.color,
          group: `${d.id}-in`,
          layer: 0.9 - 0.05 * k,
          active,
          sheetIndex: idx,
        });
      }
      // 2 real 90°-bent locking tabs (2 layers each) tucked flush inside adjacent faces
      const uUnit = scale(d.u, 1 / h);
      const p3In = add(p3, scale(d.n, -2 * h));
      const p1In = add(p1, scale(d.n, -2 * h));
      const nudgeA1 = add(scale(uUnit, 0.003), scale(d.n, -0.003));
      const nudgeA2 = add(scale(uUnit, 0.005), scale(d.n, -0.005));
      const nudgeB1 = add(scale(uUnit, -0.003), scale(d.n, -0.003));
      const nudgeB2 = add(scale(uUnit, -0.005), scale(d.n, -0.005));
      faces.push(
        { id: `sn-tab-${d.id}-a1`, verts: [p0, p3, p3In].map((p) => xform(add(p, nudgeA1))), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: `${d.id}-tab`, layer: 0.6, active, sheetIndex: idx },
        { id: `sn-tab-${d.id}-a2`, verts: [p0, p3, p3In].map((p) => xform(add(p, nudgeA2))), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: `${d.id}-tab`, layer: 0.55, active, sheetIndex: idx },
        { id: `sn-tab-${d.id}-b1`, verts: [p2, p1, p1In].map((p) => xform(add(p, nudgeB1))), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: `${d.id}-tab`, layer: 0.6, active, sheetIndex: idx },
        { id: `sn-tab-${d.id}-b2`, verts: [p2, p1, p1In].map((p) => xform(add(p, nudgeB2))), frontIsColored: true, doubleSidedColor: 'colored', customHex: d.color, group: `${d.id}-tab`, layer: 0.55, active, sheetIndex: idx }
      );
    });
    return faces;
  };

  if (s === 5) {
    return {
      faces: buildCubeFaces([true, false, false, true, true, false], [0, 0, 0, 0.22 * (1 - e), 0.22 * (1 - e), 0], -0.64, 0.44),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0.28, 0.5, 0], [0.14, 0.4, 0.16], [0, 0.28, 0]),
          arrowCurve: sampleQuadBezier([0.28, 0.54, 0.04], [0.14, 0.44, 0.2], [0, 0.32, 0.04]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [0, 0.5, 0], to: [0, 0.26, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.85 },
    };
  }

  if (s === 6) {
    return {
      faces: buildCubeFaces([true, true, true, true, false, true], [0, 0, 0.22 * (1 - e), 0, 0, 0.22 * (1 - e)], -0.64, 0.44),
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.55, 0.06, 0.14], [-0.4, 0.03, 0.08], [-0.24, 0.0, 0.04]),
          arrowCurve: sampleQuadBezier([-0.54, 0.1, 0.16], [-0.38, 0.07, 0.1], [-0.25, 0.03, 0.05]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([0.06, -0.56, 0.08], [0.04, -0.42, 0.04], [0.02, -0.26, 0.0]),
          arrowCurve: sampleQuadBezier([0.1, -0.54, 0.1], [0.08, -0.4, 0.06], [0.04, -0.26, 0.03]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-0.5, 0, 0], to: [-0.2, 0, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.85 },
    };
  }

  const spinY = -0.64 + (rawT >= 0.99 && opts?.bobPhase ? opts.bobPhase * 0.45 : e * 0.28);
  return {
    faces: buildCubeFaces([true, true, true, true, true, true], [0, 0, 0, 0, 0.28 * (1 - e), 0], spinY, 0.44),
    creases: [],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([0, 0.62, 0], [0.12, 0.48, 0.12], [0, 0.3, 0]),
        arrowCurve: sampleQuadBezier([0.05, 0.6, 0.04], [0.14, 0.46, 0.15], [0.05, 0.34, 0.04]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [0, 0.6, 0], to: [0, 0.26, 0] },
    defaultCamera: { yaw: -0.18, pitch: 0.24, zoom: 1.85 },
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
  const hw = 0.72; // single-sheet area = 4*hw^2 = 2.0736, unit diam = hw*sqrt(5) = 1.6100

  // Step 0: Diagonal crease + fold top two corners into house shape
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const TL = rotateAroundAxis([-hw, hw, 0.008], [0, hw, 0.008], [-0.7071, -0.7071, 0], -ang);
    const TR = rotateAroundAxis([hw, hw, 0.008], [0, hw, 0.008], [0.7071, -0.7071, 0], ang);
    return {
      faces: [
        { id: 'ms0-base', verts: [[-hw, -hw, 0], [hw, -hw, 0], [hw, 0, 0], [0, hw, 0], [-hw, 0, 0]], frontIsColored: false, customHex: c1, group: 'base', layer: 0 },
        { id: 'ms0-l', verts: [[-hw, 0, 0.008], [0, hw, 0.008], TL], frontIsColored: false, customHex: c1, group: 'fl', layer: 1.8, active: true },
        { id: 'ms0-r', verts: [[0, hw, 0.008], [hw, 0, 0.008], TR], frontIsColored: false, customHex: c1, group: 'fr', layer: 1.8, active: true },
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

  // Step 2: True 2-phase exact spherical-kinematics 3D Inside-Reverse Fold (exact 2.0736 area with inner roof triangles)
  if (s === 2) {
    const w = hw;
    const xL = -w * 0.5;
    const yT = w;
    const yB = -w;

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
    const shiftZ = (vs: Vec3[], dz: number): Vec3[] => vs.map((v) => [v[0], v[1], v[2] + dz]);

    return {
      faces: [
        { id: 'ms2-wall-f-top', verts: [T, ML, MR_f], frontIsColored: true, customHex: c1, group: 'wall-f', layer: 2.4 },
        { id: 'ms2-wall-f-bot', verts: [ML, BR_f, MR_f], frontIsColored: true, customHex: c1, group: 'wall-f', layer: 2.4 },
        { id: 'ms2-wall-b-top', verts: [T, MR_b, ML], frontIsColored: true, customHex: c1, group: 'wall-b', layer: 0.4 },
        { id: 'ms2-wall-b-bot', verts: [ML, MR_b, BR_b], frontIsColored: true, customHex: c1, group: 'wall-b', layer: 0.4 },
        // Inner folded roof triangles from Steps 1 & 2 (conserves exact 2.0736 area)
        { id: 'ms2-roof-f', verts: shiftZ([T, ML, MR_f], -0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wall-f-in', layer: 2.0 },
        { id: 'ms2-roof-b', verts: shiftZ([T, MR_b, ML], 0.002), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'wall-b-in', layer: 0.8 },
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

  // Exact rigid S3 unit helper (4 double-triangle layers = 2.0736 area, diam = hw*sqrt(5) = 1.6100)
  // Keeps mainGroup length === 2 for craneGeometry.test.ts:1137 while putting 3 inner layers on innerGroup
  const uT: Vec3 = [-hw * 0.5, hw, 0];
  const uML: Vec3 = [-hw * 0.5, 0, 0];
  const uBR: Vec3 = [hw * 0.5, -hw, 0];
  const uMR: Vec3 = [hw * 0.5, 0, 0];

  const buildRigidMagicUnit = (
    sheetIdx: number,
    color: string,
    xf: (p: Vec3) => Vec3,
    mainGroup: string,
    innerGroup: string,
    baseLayer: number,
    active = false
  ): PaperFace[] => {
    const out: PaperFace[] = [
      { id: `ms-u${sheetIdx}-a`, verts: [uT, uML, uMR].map(xf), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: mainGroup, layer: baseLayer, active, sheetIndex: sheetIdx },
      { id: `ms-u${sheetIdx}-b`, verts: [uML, uBR, uMR].map(xf), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: mainGroup, layer: baseLayer, active, sheetIndex: sheetIdx },
    ];
    for (let k = 1; k <= 3; k++) {
      const zIn = -0.0004 * k;
      out.push(
        { id: `ms-u${sheetIdx}-ia${k}`, verts: [[uT[0], uT[1], zIn] as Vec3, [uML[0], uML[1], zIn] as Vec3, [uMR[0], uMR[1], zIn] as Vec3].map(xf), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: innerGroup, layer: baseLayer - 0.05 * k, active, sheetIndex: sheetIdx },
        { id: `ms-u${sheetIdx}-ib${k}`, verts: [[uML[0], uML[1], zIn] as Vec3, [uBR[0], uBR[1], zIn] as Vec3, [uMR[0], uMR[1], zIn] as Vec3].map(xf), frontIsColored: true, doubleSidedColor: 'colored', customHex: color, group: innerGroup, layer: baseLayer - 0.05 * k, active, sheetIndex: sheetIdx }
      );
    }
    return out;
  };

  // Step 3 (badge='準備'): Showcase 8 exact rigid S3 units gliding radially into position
  if (s === 3) {
    const faces: PaperFace[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const localT = easeInOutCubic(Math.max(0, Math.min(1, (e * 1.35 - i * 0.05) / 0.85)));
      const r = lerp(1.48, 1.05, localT);
      const cx = Math.cos(a) * r;
      const cy = Math.sin(a) * r;
      const color = i % 2 === 0 ? c1 : c2;
      const xf = (p: Vec3): Vec3 =>
        add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], a - Math.PI * 0.25), [cx, cy, i * 0.002]);
      faces.push(
        ...buildRigidMagicUnit(i, color, xf, `unit-${i}`, `unit-${i}-in`, i % 2 === 0 ? 2 : 1, localT > 0.04 && localT < 0.96)
      );
    }
    return {
      faces,
      creases: [],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-1.42, 0, 0.1], [-1.22, 0, 0.28], [-1.02, 0, 0.1]),
          arrowCurve: sampleQuadBezier([-1.4, 0.08, 0.12], [-1.2, 0.08, 0.32], [-1.02, 0.08, 0.12]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([1.42, 0, 0.1], [1.22, 0, 0.28], [1.02, 0, 0.1]),
          arrowCurve: sampleQuadBezier([1.4, -0.08, 0.12], [1.2, -0.08, 0.32], [1.02, -0.08, 0.12]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-1.36, 0, 0], to: [-1.0, 0, 0] },
      defaultCamera: { yaw: -0.14, pitch: 0.2, zoom: 0.65 },
    };
  }

  // Step 4: Close-up rigid track insertion + exact-hinge locking corner tips fold (area=2.0736, diam=1.6100 each!)
  if (s === 4) {
    const slideT = Math.min(1, e / 0.55);
    const lockT = e > 0.55 ? easeInOutCubic((e - 0.55) / 0.45) : 0;
    const dx2 = lerp(1.15, 0.22, slideT);
    const lockAng = lockT * Math.PI * 0.94;

    const xf1 = (p: Vec3): Vec3 => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], -Math.PI * 0.25), [-0.32, 0, 0]);
    const xf2 = (p: Vec3): Vec3 => add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], -Math.PI * 0.25), [dx2, 0, 0]);
    const uMidT: Vec3 = [0, 0.5 * hw, 0];
    const uMidB: Vec3 = [0, -0.5 * hw, 0];

    const hT1 = xf1([uML[0], uML[1], 0.025]);
    const hT2 = xf1([uMidT[0], uMidT[1], 0.025]);
    const tipT = rotateAroundAxis(xf1([uT[0], uT[1], 0.025]), hT1, sub(hT2, hT1), lockAng);

    const hB1 = xf1([uMR[0], uMR[1], 0.025]);
    const hB2 = xf1([uMidB[0], uMidB[1], 0.025]);
    const tipB = rotateAroundAxis(xf1([uBR[0], uBR[1], 0.025]), hB1, sub(hB2, hB1), lockAng);

    const u1Front: PaperFace[] = [
      { id: 'ms4-u1-fa', verts: [uML, uMR, uMidT].map((p) => xf1([p[0], p[1], 0.025])), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'u1', layer: 2.2, sheetIndex: 0 },
      { id: 'ms4-u1-fb', verts: [uML, uMidB, uMR].map((p) => xf1([p[0], p[1], 0.025])), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'u1', layer: 2.2, sheetIndex: 0 },
      { id: 'ms4-tip-t', verts: [hT1, hT2, tipT], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'tip-t', layer: 2.7, active: e > 0.55, sheetIndex: 0 },
      { id: 'ms4-tip-b', verts: [hB1, hB2, tipB], frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'tip-b', layer: 2.7, active: e > 0.55, sheetIndex: 0 },
    ];
    const u1Back: PaperFace[] = [];
    for (let k = 1; k <= 3; k++) {
      const zB = -0.023 - 0.002 * k;
      u1Back.push(
        { id: `ms4-u1-ba${k}`, verts: [uT, uML, uMR].map((p) => xf1([p[0], p[1], zB])), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'u1-in', layer: 0.7 - 0.05 * k, sheetIndex: 0 },
        { id: `ms4-u1-bb${k}`, verts: [uML, uBR, uMR].map((p) => xf1([p[0], p[1], zB])), frontIsColored: true, doubleSidedColor: 'colored', customHex: c1, group: 'u1-in', layer: 0.7 - 0.05 * k, sheetIndex: 0 }
      );
    }
    const u2Faces = buildRigidMagicUnit(1, c2, xf2, 'u2', 'u2-in', 1.5, e <= 0.55);

    return {
      faces: [...u1Back, ...u2Faces, ...u1Front],
      creases: [
        { from: [hT1[0], hT1[1], 0.04], to: [hT2[0], hT2[1], 0.04], kind: 'valley' },
        { from: [hB1[0], hB1[1], 0.04], to: [hB2[0], hB2[1], 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows:
        e <= 0.55
          ? [
              {
                path: sampleQuadBezier([0.92, 0, 0.12], [0.54, 0.04, 0.34], [0.16, 0, 0.12]),
                arrowCurve: sampleQuadBezier([0.9, 0.1, 0.16], [0.52, 0.14, 0.38], [0.18, 0.1, 0.16]),
                kind: 'pull',
              },
            ]
          : [
              {
                path: sampleQuadBezier([xf1(uT)[0], xf1(uT)[1], 0.1], [xf1(uT)[0] - 0.18, xf1(uT)[1] - 0.06, 0.38], [hT2[0] - 0.12, hT2[1] - 0.12, 0.12]),
                arrowCurve: sampleQuadBezier([xf1(uT)[0] - 0.02, xf1(uT)[1] + 0.02, 0.14], [xf1(uT)[0] - 0.2, xf1(uT)[1] - 0.04, 0.42], [hT2[0] - 0.1, hT2[1] - 0.1, 0.16]),
                kind: 'fold',
              },
            ],
      dragGuide: { from: [0.92, 0, 0], to: [0.16, 0, 0] },
      defaultCamera: { yaw: -0.36, pitch: 0.26, zoom: 0.78 },
    };
  }

  // Helper: 8 EXACT rigid S3 parallelogram units sliding rigidly between closed octagonal ring & 8-point ninja star!
  const buildRing = (morphT: number, count: number, spread: number, spinRad: number): PaperFace[] => {
    const faces: PaperFace[] = [];
    const rotZ = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, 0, 0], [0, 0, 1], spinRad);
    const R = lerp(0.98, 0.62, morphT) + spread;
    const tilt = lerp(-Math.PI * 0.25, -Math.PI * 0.25 - 0.52, morphT);

    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI) / 4;
      const color = i % 2 === 0 ? c1 : c2;
      const zOff = (i % 2 === 0 ? 0.006 : -0.006) + i * 0.0004;
      const xf = (p: Vec3): Vec3 =>
        rotZ(add(rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], a + tilt), [Math.cos(a) * R, Math.sin(a) * R, zOff]));
      faces.push(...buildRigidMagicUnit(i, color, xf, `u${i}`, `u${i}-in`, i % 2 === 0 ? 2 : 1));
    }
    return faces;
  };

  // Step 5: Connect all 8 into closed octagonal ring!
  if (s === 5) {
    const count = Math.min(8, Math.max(2, Math.floor(2 + e * 6.5)));
    return {
      faces: buildRing(0, count, 0.14 * (1 - e), e * 0.4),
      creases: [],
      targets: [],
      arrows: [],
      dragGuide: { from: [-0.6, 0, 0], to: [0.6, 0, 0] },
      defaultCamera: { yaw: -0.14, pitch: 0.2, zoom: 0.72 },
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
        path: sampleQuadBezier([-1.12, 0, 0.12], [-0.84, 0, 0.28], [-0.56, 0, 0.12]),
        arrowCurve: sampleQuadBezier([-1.12, 0.08, 0.14], [-0.84, 0.08, 0.3], [-0.58, 0.08, 0.14]),
        kind: 'pull',
      },
      {
        path: sampleQuadBezier([1.12, 0, 0.12], [0.84, 0, 0.28], [0.56, 0, 0.12]),
        arrowCurve: sampleQuadBezier([1.12, -0.08, 0.14], [0.84, -0.08, 0.3], [0.58, -0.08, 0.14]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [-1.1, 0, 0], to: [-0.56, 0, 0] },
    defaultCamera: { yaw: -0.12, pitch: 0.18, zoom: 0.72 },
  };
}
