import {
  Vec3,
  add,
  sub,
  lerp,
  lerp3,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperScene, PaperFace } from './craneGeometry';

function rotX(p: Vec3, o: Vec3, axis: Vec3, ang: number): Vec3 {
  return rotateAroundAxis(p, o, axis, ang);
}

// ============================================================================
// 1. 小紙杯 (Paper Cup — 5 steps, Easy)
// ============================================================================
export function buildCupScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(4, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const d = 1.0;

  // Step 0: Diagonal valley fold (bottom corner UP to top corner)
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const Bot = rotX([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.024;
    return {
      faces: [
        { id: 'cp0-top', verts: [[-d, 0, 0], [d, 0, 0], [0, d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'cp0-bot', verts: [Bot, [d, 0, 0], [-d, 0, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [{ from: [-d * 1.04, 0, 0.025], to: [d * 1.04, 0, 0.025], kind: 'valley' }],
      targets: [{ verts: [[-d, 0, 0.03], [d, 0, 0.03], [0, d, 0.03]], label: '頂點' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.05], [0, 0, 0.78], [0, d, 0.05]),
          arrowCurve: sampleQuadBezier([0.16, -d * 0.8, 0.16], [0.22, 0, 0.86], [0.16, d * 0.8, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, d, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.32, zoom: 0.98 },
    };
  }

  // Triangle vertices (flat edge at y = -0.34, apex at y = +0.66)
  const y0 = -0.38;
  const L: Vec3 = [-d, y0, 0];
  const R: Vec3 = [d, y0, 0];
  const T: Vec3 = [0, y0 + d, 0];
  // Key landmarks for classic cup:
  // Right flap hinges from (-0.5*d, y0+0.5*d) down to (0.14*d, y0) — wait classic cup folds R across to left edge mid-height!
  // For exact rigid fold: hinge from (0, y0) to (0.48*d, y0+0.52*d) OR hinge from (-0.42*d, y0) to (0.38*d, y0+0.62*d).
  // Exact classic cup creases:
  //   Right corner R=(+d, y0) folds to mid-left edge ML=(-0.58*d, y0+0.42*d) -> perpendicular bisector runs through (0.21*d, y0+0.21*d)
  //   Clean geometric approximation keeping strict symmetry:
  const BR_H: Vec3 = [0.46 * d, y0, 0];
  const BL_H: Vec3 = [-0.46 * d, y0, 0];
  const H_MID_R: Vec3 = [0.46 * d, y0 + 0.54 * d, 0];
  const H_MID_L: Vec3 = [-0.46 * d, y0 + 0.54 * d, 0];

  // Step 1: Fold RIGHT corner across to LEFT edge
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    // Hinge from [0.22*d, y0] to [-0.55*d, y0+0.45*d]? Better: right corner moves to EL=(-0.46*d, y0+0.54*d)
    // Perpendicular bisector of R=(1,0) and EL=(-0.46, 0.54) has mid=(0.27, 0.27), dir=(0.54, 1.46)
    const A: Vec3 = [0.17 * d, y0, 0];
    const B: Vec3 = [0.37 * d, y0 + 0.63 * d, 0];
    const Rmoved = rotX(R, A, sub(B, A), -ang);
    Rmoved[2] += Math.sin(ang * 0.5) * 0.02 + 0.022 * e;
    const targetEnd = rotX(R, A, sub(B, A), -Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp1-base', verts: [L, A, T], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'cp1-mid', verts: [A, B, T], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'cp1-flap', verts: [Rmoved, B, A], frontIsColored: true, group: 'flap-r', layer: 2, active: true },
      ],
      creases: [{ from: add(A, [0, 0, 0.035]), to: add(B, [0, 0, 0.035]), kind: 'valley' }],
      targets: [{ verts: [targetEnd, B, A].map((v) => add(v, [0, 0, 0.02])), label: '左邊緣' }],
      arrows: [
        {
          path: sampleQuadBezier(add(R, [0, 0, 0.06]), [0.25 * d, y0 + 0.22 * d, 0.72], add(targetEnd, [0, 0, 0.08])),
          arrowCurve: sampleQuadBezier([0.92 * d, y0 + 0.06 * d, 0.14], [0.25 * d, y0 + 0.28 * d, 0.8], [-0.42 * d, y0 + 0.52 * d, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: R, to: targetEnd },
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.0 },
    };
  }

  // Step 2: Fold LEFT corner across to RIGHT edge
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const AR: Vec3 = [0.17 * d, y0, 0];
    const BR: Vec3 = [0.37 * d, y0 + 0.63 * d, 0];
    const AL: Vec3 = [-0.17 * d, y0, 0];
    const BL: Vec3 = [-0.37 * d, y0 + 0.63 * d, 0];
    const Rfold = add(rotX(R, AR, sub(BR, AR), -Math.PI * 0.985), [0, 0, 0.02]);
    const Lmoved = rotX(L, AL, sub(BL, AL), ang);
    Lmoved[2] += Math.sin(ang * 0.5) * 0.025 + 0.044 * e;
    const targetEnd = rotX(L, AL, sub(BL, AL), Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp2-core', verts: [AL, AR, BR], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'cp2-core2', verts: [AL, BR, T], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'cp2-core3', verts: [AL, T, BL], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'cp2-rf', verts: [Rfold, BR, AR], frontIsColored: true, group: 'flap-r', layer: 1.5 },
        { id: 'cp2-lf', verts: [Lmoved, AL, BL], frontIsColored: true, group: 'flap-l', layer: 2.8, active: true },
      ],
      creases: [{ from: add(AL, [0, 0, 0.06]), to: add(BL, [0, 0, 0.06]), kind: 'valley' }],
      targets: [{ verts: [targetEnd, AL, BL].map((v) => add(v, [0, 0, 0.05])), label: '右邊緣' }],
      arrows: [
        {
          path: sampleQuadBezier(add(L, [0, 0, 0.08]), [-0.25 * d, y0 + 0.22 * d, 0.78], add(targetEnd, [0, 0, 0.1])),
          arrowCurve: sampleQuadBezier([-0.92 * d, y0 + 0.08 * d, 0.18], [-0.2 * d, y0 + 0.3 * d, 0.86], [0.4 * d, y0 + 0.52 * d, 0.18]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: L, to: targetEnd },
      defaultCamera: { yaw: 0.18, pitch: 0.26, zoom: 1.0 },
    };
  }

  // Step 3: Fold top front & back rim flaps down!
  if (s === 3) {
    const rimY = y0 + 0.56 * d;
    const flapAng = e * Math.PI * 0.96;
    const frontTip = rotX([0, y0 + d, 0.05], [0, rimY, 0.05], [1, 0, 0], flapAng);
    const backTip = rotX([0, y0 + d, -0.05], [0, rimY, -0.05], [1, 0, 0], -flapAng);
    return {
      faces: [
        { id: 'cp3-body-l', verts: [BL_H, [0, y0, 0.01], [0, rimY, 0.01], [-0.46 * d, rimY, 0.01]], frontIsColored: true, group: 'body', layer: 1 },
        { id: 'cp3-body-r', verts: [[0, y0, 0.01], BR_H, [0.46 * d, rimY, 0.01], [0, rimY, 0.01]], frontIsColored: true, group: 'body', layer: 1 },
        // Pocket cross layers
        { id: 'cp3-cross-l', verts: [BL_H, BR_H, H_MID_L], frontIsColored: true, group: 'side', layer: 1.4 },
        { id: 'cp3-cross-r', verts: [BL_H, H_MID_R, BR_H], frontIsColored: true, group: 'side', layer: 1.4 },
        // Front top triangle folding down
        { id: 'cp3-flap-f', verts: [H_MID_L.map((v, i) => (i === 2 ? 0.05 : v)) as Vec3, H_MID_R.map((v, i) => (i === 2 ? 0.05 : v)) as Vec3, frontTip], frontIsColored: true, group: 'flap-f', layer: 2.8, active: true },
        // Back top triangle folding backward
        { id: 'cp3-flap-b', verts: [H_MID_R.map((v, i) => (i === 2 ? -0.05 : v)) as Vec3, H_MID_L.map((v, i) => (i === 2 ? -0.05 : v)) as Vec3, backTip], frontIsColored: false, group: 'flap-b', layer: 0.4, active: true },
      ],
      creases: [{ from: [-0.5 * d, rimY, 0.075], to: [0.5 * d, rimY, 0.075], kind: 'valley' }],
      targets: [{ verts: [[-0.46 * d, rimY, 0.07], [0.46 * d, rimY, 0.07], [0, y0 + 0.12 * d, 0.07]], label: '前緣' }],
      arrows: [
        {
          path: sampleQuadBezier([0, y0 + d, 0.1], [0, rimY + 0.08, 0.62], [0, y0 + 0.14, 0.1]),
          arrowCurve: sampleQuadBezier([0.12, y0 + d * 0.94, 0.16], [0.16, rimY + 0.12, 0.7], [0.12, y0 + 0.18, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, y0 + d, 0], to: [0, y0 + 0.14, 0] },
      defaultCamera: { yaw: -0.24, pitch: 0.28, zoom: 1.04 },
    };
  }

  // Step 4: Open 3D standing paper cup!
  const open = 0.08 + e * 0.28;
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.03 : 0;
  const rimY = y0 + 0.66 * d + bob;
  const botY = y0 - 0.12 * d + bob;
  const topW = 0.56 * d;
  const botW = 0.34 * d;
  const shiftZ = (p: Vec3): Vec3 => p;

  const tF: Vec3 = [0, rimY, open];
  const tB: Vec3 = [0, rimY, -open];
  const tL: Vec3 = [-topW, rimY, 0];
  const tR: Vec3 = [topW, rimY, 0];
  const bF: Vec3 = [0, botY, open * 0.65];
  const bB: Vec3 = [0, botY, -open * 0.65];
  const bL: Vec3 = [-botW, botY, 0];
  const bR: Vec3 = [botW, botY, 0];

  const cuffY = rimY - 0.36 * d;
  return {
    faces: [
      // Outer cup walls (colored)
      { id: 'cp4-fl', verts: [bL, bF, tF, tL].map(shiftZ), frontIsColored: true, group: 'wall', layer: 2 },
      { id: 'cp4-fr', verts: [bF, bR, tR, tF].map(shiftZ), frontIsColored: true, group: 'wall', layer: 2 },
      { id: 'cp4-bl', verts: [bB, bL, tL, tB].map(shiftZ), frontIsColored: true, group: 'wall', layer: 0.8 },
      { id: 'cp4-br', verts: [bR, bB, tB, tR].map(shiftZ), frontIsColored: true, group: 'wall', layer: 0.8 },
      // Inner white rim lining (visible from above!)
      { id: 'cp4-in-l', verts: [tL, tF, [0, botY + 0.08, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'inner', layer: 1.2 },
      { id: 'cp4-in-r', verts: [tF, tR, [0, botY + 0.08, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'inner', layer: 1.2 },
      { id: 'cp4-in-bl', verts: [tB, tL, [0, botY + 0.08, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'inner', layer: 1.1 },
      { id: 'cp4-in-br', verts: [tR, tB, [0, botY + 0.08, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'inner', layer: 1.1 },
      // Folded-down front/back decorative triangular cuff flaps
      { id: 'cp4-cuff-f', verts: [tL, tR, [0, cuffY, open + 0.06]], frontIsColored: true, doubleSidedColor: 'colored', group: 'cuff', layer: 2.6 },
      { id: 'cp4-cuff-b', verts: [tR, tL, [0, cuffY, -open - 0.06]], frontIsColored: true, doubleSidedColor: 'colored', group: 'cuff', layer: 0.3 },
    ],
    creases: [],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([0, rimY, 0.1], [0, rimY + 0.16, open * 1.4], [0, rimY, open + 0.14]),
        arrowCurve: sampleQuadBezier([-0.14, rimY + 0.04, 0.06], [0, rimY + 0.22, open * 1.1], [0.14, rimY + 0.04, open + 0.14]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [0, rimY, 0], to: [0, rimY, 0.45] },
    defaultCamera: { yaw: -0.34, pitch: 0.48, zoom: 1.08 },
  };
}

// ============================================================================
// 2. 立體愛心 (Origami Heart — 6 steps, Easy)
// ============================================================================
export function buildHeartScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(5, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const d = 0.96;

  // Step 0: Diagonal cross pre-crease (white up)
  if (s === 0) {
    const fold = Math.sin(e * Math.PI) * 0.85 * Math.PI;
    const flap = rotX([0, -d, 0], [0, 0, 0], [1, 0, 0], -fold);
    return {
      faces: [
        { id: 'ht0-t', verts: [[-d, 0, 0], [d, 0, 0], [0, d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht0-b', verts: [flap, [d, 0, 0], [-d, 0, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [
        { from: [-d * 1.02, 0, 0.025], to: [d * 1.02, 0, 0.025], kind: 'valley' },
        { from: [0, -d * 1.02, 0.025], to: [0, d * 1.02, 0.025], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.06], [0, 0, 0.72], [0, d, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -0.75 * d, 0.14], [0.22, 0, 0.78], [0.16, 0.75 * d, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, d, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.96 },
    };
  }

  // Step 1: Fold TOP corner down to center (0, 0)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const Top = rotX([0, d, 0], [0, 0.5 * d, 0], [1, 0, 0], ang);
    Top[2] += Math.sin(ang * 0.5) * 0.02 + 0.02 * e;
    return {
      faces: [
        { id: 'ht1-bot', verts: [[-d, 0, 0], [0, -d, 0], [d, 0, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht1-mid', verts: [[-d, 0, 0], [d, 0, 0], [0.5 * d, 0.5 * d, 0], [-0.5 * d, 0.5 * d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht1-top', verts: [[-0.5 * d, 0.5 * d, 0], [0.5 * d, 0.5 * d, 0], Top], frontIsColored: false, group: 'flap', layer: 1.8, active: true },
      ],
      creases: [
        { from: [-0.58 * d, 0.5 * d, 0.03], to: [0.58 * d, 0.5 * d, 0.03], kind: 'valley' },
        { from: [0, -d, 0.015], to: [0, 0.5 * d, 0.015], kind: 'reference' },
      ],
      targets: [{ verts: [[-0.5 * d, 0.5 * d, 0.025], [0.5 * d, 0.5 * d, 0.025], [0, 0, 0.025]], label: '中心點' }],
      arrows: [
        {
          path: sampleQuadBezier([0, d, 0.06], [0, 0.5 * d, 0.56], [0, 0, 0.06]),
          arrowCurve: sampleQuadBezier([0.14, 0.92 * d, 0.12], [0.18, 0.5 * d, 0.62], [0.14, 0.08 * d, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, d, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.3, zoom: 0.98 },
    };
  }

  // Step 2: Fold BOTTOM corner UP to top flat edge (y = 0.5*d)
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const Bot = rotX([0, -d, 0], [0, -0.25 * d, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.025 + 0.03 * e;
    return {
      faces: [
        { id: 'ht2-top', verts: [[-0.5 * d, 0.5 * d, 0], [0.5 * d, 0.5 * d, 0], [0, 0, 0.02]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1.2 },
        { id: 'ht2-mid', verts: [[-d, 0, 0], [-0.75 * d, -0.25 * d, 0], [0.75 * d, -0.25 * d, 0], [d, 0, 0], [0.5 * d, 0.5 * d, 0], [-0.5 * d, 0.5 * d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht2-bot', verts: [[-0.75 * d, -0.25 * d, 0], [0.75 * d, -0.25 * d, 0], Bot], frontIsColored: false, group: 'flap', layer: 2.2, active: true },
      ],
      creases: [{ from: [-0.82 * d, -0.25 * d, 0.04], to: [0.82 * d, -0.25 * d, 0.04], kind: 'valley' }],
      targets: [{ verts: [[-0.75 * d, -0.25 * d, 0.035], [0.75 * d, -0.25 * d, 0.035], [0, 0.5 * d, 0.035]], label: '上邊' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.06], [0, -0.2 * d, 0.72], [0, 0.5 * d, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -0.86 * d, 0.14], [0.22, -0.15 * d, 0.8], [0.16, 0.42 * d, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, 0.5 * d, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 0.98 },
    };
  }

  // Helper building the classic folded origami heart lobes (colored back facing viewer at flip=0)
  const buildHeartBody = (lobeT: number, roundT: number, activeLobes = false, activeRound = false): PaperFace[] => {
    const lAng = easeInOutCubic(lobeT) * Math.PI * 0.98;
    const rCorner = easeInOutCubic(roundT) * Math.PI * 0.96;

    const O: Vec3 = [0, -0.62 * d, 0];
    const ML: Vec3 = [-0.66 * d, 0.04 * d, 0];
    const MR: Vec3 = [0.66 * d, 0.04 * d, 0];
    const TL: Vec3 = [-0.46 * d, 0.58 * d, 0];
    const TR: Vec3 = [0.46 * d, 0.58 * d, 0];

    // Left/right wing flaps lifting from flat bottom to upright heart lobes
    const wingL = rotX([-0.92 * d, -0.1 * d, 0], O, sub([-0.42 * d, -0.2 * d, 0], O), lAng * 0.98);
    const wingR = rotX([0.92 * d, -0.1 * d, 0], O, sub([0.42 * d, -0.2 * d, 0], O), -lAng * 0.98);

    // Upper rounding tabs mountain-folded behind
    const tipTL = rotX([-0.34 * d, 0.72 * d, 0.02], [-0.34 * d, 0.56 * d, 0.02], [1, 0, 0], -rCorner);
    const tipTR = rotX([0.34 * d, 0.72 * d, 0.02], [0.34 * d, 0.56 * d, 0.02], [1, 0, 0], -rCorner);
    const tipSL = rotX([-0.78 * d, 0.24 * d, 0.02], [-0.64 * d, 0.24 * d, 0.02], [0, 1, 0], -rCorner);
    const tipSR = rotX([0.78 * d, 0.24 * d, 0.02], [0.64 * d, 0.24 * d, 0.02], [0, 1, 0], rCorner);

    return [
      { id: 'ht-l-low', verts: [O, [0, 0.34 * d, 0], ML], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0, active: activeLobes },
      { id: 'ht-r-low', verts: [O, MR, [0, 0.34 * d, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0, active: activeLobes },
      { id: 'ht-l-lobe', verts: [ML, [0, 0.34 * d, 0], [-0.18 * d, 0.58 * d, 0], TL, [-0.66 * d, 0.36 * d, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0, active: activeLobes },
      { id: 'ht-r-lobe', verts: [MR, [0.66 * d, 0.36 * d, 0], TR, [0.18 * d, 0.58 * d, 0], [0, 0.34 * d, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0, active: activeLobes },
      // Wing flaps seen folding up during Step 3
      ...(lobeT < 0.99
        ? [
            { id: 'ht-wing-l', verts: [O, ML, wingL], frontIsColored: false, group: 'flap', layer: 2.0, active: activeLobes } as PaperFace,
            { id: 'ht-wing-r', verts: [O, wingR, MR], frontIsColored: false, group: 'flap', layer: 2.0, active: activeLobes } as PaperFace,
          ]
        : []),
      // Tiny rounding tabs tucked back during Step 4
      { id: 'ht-tab-tl', verts: [[-0.5 * d, 0.56 * d, 0.02], [-0.18 * d, 0.56 * d, 0.02], tipTL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: 2.8, active: activeRound },
      { id: 'ht-tab-tr', verts: [[0.18 * d, 0.56 * d, 0.02], [0.5 * d, 0.56 * d, 0.02], tipTR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: 2.8, active: activeRound },
      { id: 'ht-tab-sl', verts: [[-0.64 * d, 0.06 * d, 0.02], [-0.64 * d, 0.38 * d, 0.02], tipSL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: 2.8, active: activeRound },
      { id: 'ht-tab-sr', verts: [[0.64 * d, 0.38 * d, 0.02], [0.64 * d, 0.06 * d, 0.02], tipSR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: 2.8, active: activeRound },
    ];
  };

  if (s === 3) {
    return {
      faces: buildHeartBody(e, 0, true, false),
      creases: [
        { from: [0, -0.64 * d, 0.04], to: [-0.54 * d, 0.02 * d, 0.04], kind: 'valley' },
        { from: [0, -0.64 * d, 0.04], to: [0.54 * d, 0.02 * d, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.85 * d, -0.1 * d, 0.08], [-0.62 * d, 0.32 * d, 0.52], [-0.36 * d, 0.52 * d, 0.08]),
          arrowCurve: sampleQuadBezier([-0.9 * d, -0.06 * d, 0.12], [-0.65 * d, 0.36 * d, 0.58], [-0.38 * d, 0.54 * d, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.85 * d, -0.1 * d, 0.08], [0.62 * d, 0.32 * d, 0.52], [0.36 * d, 0.52 * d, 0.08]),
          arrowCurve: sampleQuadBezier([0.9 * d, -0.06 * d, 0.12], [0.65 * d, 0.36 * d, 0.58], [0.38 * d, 0.54 * d, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.85 * d, -0.1 * d, 0], to: [-0.36 * d, 0.52 * d, 0] },
      defaultCamera: { yaw: -0.16, pitch: 0.24, zoom: 1.02 },
    };
  }

  if (s === 4) {
    return {
      faces: buildHeartBody(1, e, false, true),
      creases: [
        { from: [-0.54 * d, 0.56 * d, 0.04], to: [-0.16 * d, 0.56 * d, 0.04], kind: 'mountain' },
        { from: [0.16 * d, 0.56 * d, 0.04], to: [0.54 * d, 0.56 * d, 0.04], kind: 'mountain' },
        { from: [-0.64 * d, 0.04 * d, 0.04], to: [-0.64 * d, 0.42 * d, 0.04], kind: 'mountain' },
        { from: [0.64 * d, 0.04 * d, 0.04], to: [0.64 * d, 0.42 * d, 0.04], kind: 'mountain' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.34 * d, 0.72 * d, 0.08], [-0.34 * d, 0.65 * d, -0.3], [-0.34 * d, 0.42 * d, -0.08]),
          arrowCurve: sampleQuadBezier([-0.34 * d, 0.76 * d, 0.1], [-0.34 * d, 0.64 * d, 0.34], [-0.34 * d, 0.46 * d, 0.06]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.34 * d, 0.72 * d, 0.08], [0.34 * d, 0.65 * d, -0.3], [0.34 * d, 0.42 * d, -0.08]),
          arrowCurve: sampleQuadBezier([0.34 * d, 0.76 * d, 0.1], [0.34 * d, 0.64 * d, 0.34], [0.34 * d, 0.46 * d, 0.06]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, 0.72 * d, 0], to: [0, 0.4 * d, 0] },
      defaultCamera: { yaw: 0.16, pitch: 0.24, zoom: 1.08 },
    };
  }

  // Step 5: Flip 180° to smooth front heart + gentle bob!
  const ang = e * Math.PI;
  const layerScale = Math.cos(ang);
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.05 : 0;
  const rot = (v: Vec3): Vec3 => add(rotateAroundAxis(v, [0, 0, 0], [0, 1, 0], ang), [0, bob, 0]);
  return {
    faces: buildHeartBody(1, 1).map((f) => ({
      ...f,
      verts: f.verts.map(rot),
      layer: f.layer * layerScale,
    })),
    creases: [{ from: [0, -0.58 * d + bob, 0.03], to: [0, 0.32 * d + bob, 0.03], kind: 'reference' }],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([-0.68, 0.0, 0.24], [0, 0.42, 0.78], [0.68, 0.0, 0.24]),
        arrowCurve: sampleQuadBezier([-0.7, 0.05, 0.28], [0, 0.48, 0.84], [0.7, 0.05, 0.28]),
        kind: 'flip',
      },
    ],
    dragGuide: { from: [-0.68, 0, 0], to: [0.68, 0, 0] },
    hintRotationOnly: true,
    sortByLayer: true,
    defaultCamera: { yaw: -0.14, pitch: 0.14, zoom: 1.12 },
  };
}

// ============================================================================
// 3. 經典小帆船 (Classic Sailboat — 7 steps, Medium)
// ============================================================================
export function buildBoatScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const w = 0.84;
  const h = 1.02;

  // Step 0: Fold rectangle/square in half top -> bottom
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const TL = rotX([-w, h, 0], [0, 0, 0], [1, 0, 0], ang);
    const TR = rotX([w, h, 0], [0, 0, 0], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'bt0-b', verts: [[-w, -h, 0], [w, -h, 0], [w, 0, 0], [-w, 0, 0]], frontIsColored: true, group: 'base', layer: 0 },
        { id: 'bt0-t', verts: [[-w, 0, 0], [w, 0, 0], TR, TL], frontIsColored: true, group: 'flap', layer: 1.5, active: true },
      ],
      creases: [{ from: [-w * 1.05, 0, 0.03], to: [w * 1.05, 0, 0.03], kind: 'valley' }],
      targets: [{ verts: [[-w, 0, 0.03], [w, 0, 0.03], [w, -h, 0.03], [-w, -h, 0.03]], label: '底邊' }],
      arrows: [
        {
          path: sampleQuadBezier([0, h, 0.06], [0, 0, 0.78], [0, -h, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, h * 0.82, 0.14], [0.22, 0, 0.86], [0.16, -h * 0.82, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, h, 0], to: [0, -h, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.34, zoom: 0.98 },
    };
  }

  // Step 1: Fold top-left & top-right corners down to center vertical line (roof triangle)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const TL = rotX([-w, 0.56, 0], [0, 0.56, 0], [-w * 0.9, -0.78, 0], -ang);
    const TR = rotX([w, 0.56, 0], [0, 0.56, 0], [w * 0.9, -0.78, 0], ang);
    TL[2] += 0.025 * e;
    TR[2] += 0.025 * e;
    return {
      faces: [
        { id: 'bt1-base', verts: [[-w, -0.56, 0], [w, -0.56, 0], [w, -0.2, 0], [0, 0.56, 0], [-w, -0.2, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'base', layer: 0 },
        { id: 'bt1-fl', verts: [[-w, -0.2, 0], [0, 0.56, 0], TL], frontIsColored: false, doubleSidedColor: 'white', group: 'roof-l', layer: 1.8, active: true },
        { id: 'bt1-fr', verts: [[0, 0.56, 0], [w, -0.2, 0], TR], frontIsColored: false, doubleSidedColor: 'white', group: 'roof-r', layer: 1.8, active: true },
      ],
      creases: [
        { from: [0, 0.56, 0.04], to: [-w, -0.2, 0.04], kind: 'valley' },
        { from: [0, 0.56, 0.04], to: [w, -0.2, 0.04], kind: 'valley' },
        { from: [0, -0.56, 0.02], to: [0, 0.56, 0.02], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-w, 0.56, 0.08], [-0.52, 0.45, 0.52], [-0.04, -0.18, 0.08]),
          arrowCurve: sampleQuadBezier([-w * 0.94, 0.54, 0.14], [-0.5, 0.48, 0.58], [-0.08, -0.14, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([w, 0.56, 0.08], [0.52, 0.45, 0.52], [0.04, -0.18, 0.08]),
          arrowCurve: sampleQuadBezier([w * 0.94, 0.54, 0.14], [0.5, 0.48, 0.58], [0.08, -0.14, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-w, 0.56, 0], to: [0, -0.18, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 1.02 },
    };
  }

  // Step 2: Fold front & back bottom rectangular brims UP over the triangle!
  if (s === 2) {
    const ang = e * Math.PI * 0.98;
    const fL = rotX([-w, -0.58, 0.02], [0, -0.22, 0.02], [1, 0, 0], -ang);
    const fR = rotX([w, -0.58, 0.02], [0, -0.22, 0.02], [1, 0, 0], -ang);
    const bL = rotX([-w, -0.58, -0.02], [0, -0.22, -0.02], [1, 0, 0], ang);
    const bR = rotX([w, -0.58, -0.02], [0, -0.22, -0.02], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'bt2-tri', verts: [[-w * 0.9, -0.22, 0], [w * 0.9, -0.22, 0], [0, 0.64, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof', layer: 1 },
        { id: 'bt2-brim-f', verts: [[-w, -0.22, 0.02], [w, -0.22, 0.02], fR, fL], frontIsColored: false, group: 'brim-f', layer: 2.2, active: true },
        { id: 'bt2-brim-b', verts: [[w, -0.22, -0.02], [-w, -0.22, -0.02], bL, bR], frontIsColored: false, group: 'brim-b', layer: 0.3, active: true },
      ],
      creases: [{ from: [-w * 1.05, -0.22, 0.04], to: [w * 1.05, -0.22, 0.04], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, -0.58, 0.06], [0, -0.2, 0.56], [0, 0.14, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -0.54, 0.12], [0.22, -0.18, 0.62], [0.16, 0.1, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -0.58, 0], to: [0, 0.14, 0] },
      defaultCamera: { yaw: -0.24, pitch: 0.28, zoom: 1.04 },
    };
  }

  // Step 3: Tuck the 4 tiny corner tabs to form a neat paper hat
  if (s === 3) {
    const tuck = e * Math.PI * 0.92;
    const tL = rotX([-w - 0.16, 0.02, 0.03], [-w, 0.02, 0.03], [0, 1, 0], -tuck);
    const tR = rotX([w + 0.16, 0.02, 0.03], [w, 0.02, 0.03], [0, 1, 0], tuck);
    return {
      faces: [
        { id: 'bt3-tri', verts: [[-0.84, -0.2, 0], [0.84, -0.2, 0], [0, 0.68, 0]], frontIsColored: true, group: 'roof', layer: 1 },
        { id: 'bt3-brim', verts: [[-0.84, -0.2, 0.025], [0.84, -0.2, 0.025], [0.84, 0.12, 0.025], [-0.84, 0.12, 0.025]], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 2 },
        { id: 'bt3-tab-l', verts: [[-0.84, -0.2, 0.03], [-0.84, 0.12, 0.03], tL], frontIsColored: true, group: 'tab', layer: 2.5, active: true },
        { id: 'bt3-tab-r', verts: [[0.84, 0.12, 0.03], [0.84, -0.2, 0.03], tR], frontIsColored: true, group: 'tab', layer: 2.5, active: true },
      ],
      creases: [
        { from: [-0.84, -0.2, 0.05], to: [-0.84, 0.12, 0.05], kind: 'mountain' },
        { from: [0.84, -0.2, 0.05], to: [0.84, 0.12, 0.05], kind: 'mountain' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-w, 0.08, 0.06], [-0.72, 0.06, -0.34], [-0.58, 0.02, -0.06]),
          arrowCurve: sampleQuadBezier([-w * 0.96, 0.08, 0.12], [-0.78, 0.06, 0.34], [-0.62, 0.04, 0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([w, 0.08, 0.06], [0.72, 0.06, -0.34], [0.58, 0.02, -0.06]),
          arrowCurve: sampleQuadBezier([w * 0.96, 0.08, 0.12], [0.78, 0.06, 0.34], [0.62, 0.04, 0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-w, 0.08, 0], to: [-0.6, 0.02, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.24, zoom: 1.06 },
    };
  }

  // Step 4: Open hat bottom and squash flat into a diamond square!
  if (s === 4) {
    const sHat = 1 - e;
    const widthX = lerp(0.84, 0.72, e);
    const frontZ = lerp(0.54, 0.04, e) * Math.sin(e * Math.PI * 0.5 + 0.35);
    const Lpt: Vec3 = [-widthX * sHat, 0, lerp(0, 0, e)];
    const Rpt: Vec3 = [widthX * sHat, 0, 0];
    const Tpt: Vec3 = [0, lerp(0.68, 0.72, e), 0];
    const Bpt: Vec3 = [0, lerp(-0.22, -0.72, e), 0];
    const Fpt: Vec3 = [0, lerp(-0.22, 0, e), lerp(0.08, frontZ * 0.6, Math.sin(e * Math.PI))];
    const BackPt: Vec3 = [0, lerp(-0.22, 0, e), lerp(-0.08, -frontZ * 0.6, Math.sin(e * Math.PI))];
    const WL = lerp3(Lpt, [-0.72, 0, 0], e);
    const WR = lerp3(Rpt, [0.72, 0, 0], e);

    return {
      faces: [
        { id: 'bt4-fl', verts: [WL, Fpt, Tpt], frontIsColored: true, doubleSidedColor: 'colored', group: 'diamond', layer: 2, active: true },
        { id: 'bt4-fr', verts: [Fpt, WR, Tpt], frontIsColored: true, doubleSidedColor: 'colored', group: 'diamond', layer: 2, active: true },
        { id: 'bt4-bl', verts: [WL, Bpt, Fpt], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.8 },
        { id: 'bt4-br', verts: [Fpt, Bpt, WR], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.8 },
        { id: 'bt4-bk1', verts: [WL, Tpt, BackPt], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.6 },
        { id: 'bt4-bk2', verts: [Tpt, WR, BackPt], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.6 },
      ],
      creases: [{ from: [0, -0.68, 0.04], to: [0, 0.68, 0.04], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.22, -0.22, 0.24], [-0.46, -0.05, 0.34], [-0.7, 0, 0.08]),
          arrowCurve: sampleQuadBezier([-0.24, -0.2, 0.28], [-0.48, -0.02, 0.38], [-0.68, 0, 0.1]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([0.22, -0.22, 0.24], [0.46, -0.05, 0.34], [0.7, 0, 0.08]),
          arrowCurve: sampleQuadBezier([0.24, -0.2, 0.28], [0.48, -0.02, 0.38], [0.68, 0, 0.1]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-0.22, -0.22, 0], to: [-0.7, 0, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.32, zoom: 1.05 },
    };
  }

  // Step 5: Fold front & back bottom diamond tips UP to top corner (small triangle!)
  if (s === 5) {
    const d2 = 0.72;
    const ang = e * Math.PI * 0.98;
    const fTip = rotX([0, -d2, 0.03], [0, 0, 0.03], [1, 0, 0], -ang);
    const bTip = rotX([0, -d2, -0.03], [0, 0, -0.03], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'bt5-top', verts: [[-d2, 0, 0], [d2, 0, 0], [0, d2, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1 },
        { id: 'bt5-ff', verts: [[-d2, 0, 0.03], [d2, 0, 0.03], fTip], frontIsColored: false, doubleSidedColor: 'white', group: 'flap-f', layer: 2.2, active: true },
        { id: 'bt5-fb', verts: [[d2, 0, -0.03], [-d2, 0, -0.03], bTip], frontIsColored: false, doubleSidedColor: 'white', group: 'flap-b', layer: 0.5, active: true },
      ],
      creases: [{ from: [-d2 * 1.06, 0, 0.05], to: [d2 * 1.06, 0, 0.05], kind: 'valley' }],
      targets: [{ verts: [[-d2, 0, 0.05], [d2, 0, 0.05], [0, d2, 0.05]], label: '頂點' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d2, 0.08], [0, 0, 0.68], [0, d2, 0.08]),
          arrowCurve: sampleQuadBezier([0.14, -d2 * 0.8, 0.14], [0.2, 0, 0.74], [0.14, d2 * 0.8, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d2, 0], to: [0, d2, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.28, zoom: 1.08 },
    };
  }

  // Step 6: Pull LEFT & RIGHT tips outward to reveal 3D standing sailboat + wave rock!
  const pull = e;
  const rock = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.09 : 0;
  const bowX = lerp(0.56, 1.04, pull);
  const deckY = lerp(0.08, -0.04, pull);
  const keelY = lerp(-0.56, -0.44, pull);
  const hullZ = lerp(0.08, 0.28, pull);
  const sailH = lerp(0.62, 0.76, pull);
  const rockPt = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, -0.2, 0], [0, 0, 1], rock);

  const sailboatFaces: PaperFace[] = [
    // Sailboat hull outer walls (colored)
    { id: 'bt6-hfl', verts: [[-bowX, deckY + 0.12, 0], [0, keelY, hullZ], [0, deckY, hullZ]], frontIsColored: true, doubleSidedColor: 'colored', group: 'hull', layer: 2.2 },
    { id: 'bt6-hfr', verts: [[0, keelY, hullZ], [bowX, deckY + 0.12, 0], [0, deckY, hullZ]], frontIsColored: true, doubleSidedColor: 'colored', group: 'hull', layer: 2.2 },
    { id: 'bt6-hbl', verts: [[-bowX, deckY + 0.12, 0], [0, deckY, -hullZ], [0, keelY, -hullZ]], frontIsColored: true, doubleSidedColor: 'colored', group: 'hull', layer: 0.8 },
    { id: 'bt6-hbr', verts: [[0, keelY, -hullZ], [0, deckY, -hullZ], [bowX, deckY + 0.12, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'hull', layer: 0.8 },
    // Inner hull pocket (cream white!)
    { id: 'bt6-il', verts: [[-bowX * 0.88, deckY + 0.08, 0], [0, deckY - 0.02, hullZ * 0.88], [0, deckY - 0.02, -hullZ * 0.88]], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 1.5 },
    { id: 'bt6-ir', verts: [[bowX * 0.88, deckY + 0.08, 0], [0, deckY - 0.02, -hullZ * 0.88], [0, deckY - 0.02, hullZ * 0.88]], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 1.5 },
    // Central triangular crisp white sail!
    { id: 'bt6-sail-l', verts: [[-0.44, deckY - 0.02, 0], [0, deckY - 0.02, 0.04], [0, sailH, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'sail', layer: 1.8 },
    { id: 'bt6-sail-r', verts: [[0, deckY - 0.02, 0.04], [0.44, deckY - 0.02, 0], [0, sailH, 0]], frontIsColored: false, doubleSidedColor: 'white', group: 'sail', layer: 1.8 },
    // Keel bottom floor
    { id: 'bt6-keel', verts: [[-bowX, deckY + 0.12, 0], [0, keelY, -hullZ], [0, keelY, hullZ]], frontIsColored: true, doubleSidedColor: 'colored', group: 'keel', layer: 1.0 },
    { id: 'bt6-keel2', verts: [[bowX, deckY + 0.12, 0], [0, keelY, hullZ], [0, keelY, -hullZ]], frontIsColored: true, doubleSidedColor: 'colored', group: 'keel', layer: 1.0 },
  ];

  return {
    faces: sailboatFaces.map((f) => ({ ...f, verts: f.verts.map(rockPt) })),
    creases: [],
    targets: [],
    arrows: [
      {
        path: sampleQuadBezier([-0.5, 0.1, 0.14], [-0.82, 0.24, 0.28], [-1.06, 0.1, 0.1]),
        arrowCurve: sampleQuadBezier([-0.52, 0.14, 0.18], [-0.84, 0.28, 0.34], [-1.04, 0.14, 0.12]),
        kind: 'pull',
      },
      {
        path: sampleQuadBezier([0.5, 0.1, 0.14], [0.82, 0.24, 0.28], [1.06, 0.1, 0.1]),
        arrowCurve: sampleQuadBezier([0.52, 0.14, 0.18], [0.84, 0.28, 0.34], [1.04, 0.14, 0.12]),
        kind: 'pull',
      },
    ],
    dragGuide: { from: [-0.4, 0.1, 0], to: [-1.02, 0.1, 0] },
    defaultCamera: { yaw: -0.32, pitch: 0.26, zoom: 1.04 },
  };
}

// ============================================================================
// 4. 武士頭盔 (Samurai Kabuto — 8 steps, Medium)
// ============================================================================
export function buildKabutoScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(7, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const d = 0.96;

  // Step 0: Diagonal valley fold (top corner down to bottom corner)
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const Top = rotX([0, d, 0], [0, 0, 0], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'kb0-b', verts: [[-d, 0, 0], [0, -d, 0], [d, 0, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'kb0-t', verts: [[-d, 0, 0], [d, 0, 0], Top], frontIsColored: false, group: 'flap', layer: 1.5, active: true },
      ],
      creases: [{ from: [-d * 1.04, 0, 0.03], to: [d * 1.04, 0, 0.03], kind: 'valley' }],
      targets: [{ verts: [[-d, 0, 0.03], [0, -d, 0.03], [d, 0, 0.03]], label: '底角' }],
      arrows: [
        {
          path: sampleQuadBezier([0, d, 0.06], [0, 0, 0.72], [0, -d, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, d * 0.8, 0.14], [0.22, 0, 0.8], [0.16, -d * 0.8, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, d, 0], to: [0, -d, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.98 },
    };
  }

  // Shared landmarks for inverted triangle: flat top y=0.38, bottom tip y=0.38-d
  const yt = 0.42;
  const yb = yt - d;
  const TL: Vec3 = [-d, yt, 0];
  const TR: Vec3 = [d, yt, 0];
  const TM: Vec3 = [0, yt, 0];
  const B: Vec3 = [0, yb, 0];
  const ML: Vec3 = [-0.5 * d, yt - 0.5 * d, 0];
  const MR: Vec3 = [0.5 * d, yt - 0.5 * d, 0];

  // Step 1: Fold left & right corners down to bottom tip (diamond!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const Lp = rotX(TL, TM, sub(ML, TM), -ang);
    const Rp = rotX(TR, TM, sub(MR, TM), ang);
    Lp[2] += 0.025 * e;
    Rp[2] += 0.025 * e;
    return {
      faces: [
        { id: 'kb1-c', verts: [TM, ML, B, MR], frontIsColored: true, group: 'base', layer: 0.5 },
        { id: 'kb1-l', verts: [Lp, ML, TM], frontIsColored: true, group: 'flap-l', layer: 2, active: true },
        { id: 'kb1-r', verts: [Rp, TM, MR], frontIsColored: true, group: 'flap-r', layer: 2, active: true },
      ],
      creases: [
        { from: add(TM, [0, 0, 0.035]), to: add(ML, [0, 0, 0.035]), kind: 'valley' },
        { from: add(TM, [0, 0, 0.035]), to: add(MR, [0, 0, 0.035]), kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier(add(TL, [0, 0, 0.06]), [-0.58 * d, yt - 0.42 * d, 0.56], add(B, [-0.04, 0, 0.06])),
          arrowCurve: sampleQuadBezier([-0.92 * d, yt - 0.04, 0.14], [-0.55 * d, yt - 0.38 * d, 0.62], [-0.08, yb + 0.06, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier(add(TR, [0, 0, 0.06]), [0.58 * d, yt - 0.42 * d, 0.56], add(B, [0.04, 0, 0.06])),
          arrowCurve: sampleQuadBezier([0.92 * d, yt - 0.04, 0.14], [0.55 * d, yt - 0.38 * d, 0.62], [0.08, yb + 0.06, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: TL, to: B },
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 1.0 },
    };
  }

  // Step 2: Fold those two bottom diamond flaps BACK UP to top tip!
  if (s === 2) {
    const ang = e * Math.PI * 0.98;
    const fL = rotX([0, yb, 0.025], [-0.25 * d, yt - 0.25 * d, 0.025], [1, 1, 0], ang);
    const fR = rotX([0, yb, 0.025], [0.25 * d, yt - 0.25 * d, 0.025], [-1, 1, 0], ang);
    return {
      faces: [
        { id: 'kb2-base', verts: [TM, ML, B, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0.5 },
        { id: 'kb2-l', verts: [TM, ML, fL], frontIsColored: false, doubleSidedColor: 'white', group: 'horn-l', layer: 2, active: true },
        { id: 'kb2-r', verts: [TM, fR, MR], frontIsColored: false, doubleSidedColor: 'white', group: 'horn-r', layer: 2, active: true },
      ],
      creases: [
        { from: [-0.5 * d, yt - 0.5 * d, 0.04], to: [0, yt, 0.04], kind: 'valley' },
        { from: [0, yt, 0.04], to: [0.5 * d, yt - 0.5 * d, 0.04], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.06, yb, 0.06], [-0.26, yt - 0.15, 0.58], [-0.04, yt + 0.06, 0.06]),
          arrowCurve: sampleQuadBezier([-0.08, yb + 0.08, 0.14], [-0.32, yt - 0.1, 0.62], [-0.06, yt + 0.04, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.06, yb, 0.06], [0.26, yt - 0.15, 0.58], [0.04, yt + 0.06, 0.06]),
          arrowCurve: sampleQuadBezier([0.08, yb + 0.08, 0.14], [0.32, yt - 0.1, 0.62], [0.06, yt + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: B, to: TM },
      defaultCamera: { yaw: -0.16, pitch: 0.26, zoom: 1.02 },
    };
  }

  // Helper building helmet base + splayed samurai horns
  const buildKabutoBody = (hornSpread: number, brimStep: number, backTuck: number, openAmt: number): PaperFace[] => {
    const bob = openAmt >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.035 : 0;
    const sp = easeInOutCubic(hornSpread);
    const tipLx = lerp(-0.08 * d, -0.78 * d, sp);
    const tipRx = lerp(0.08 * d, 0.78 * d, sp);
    const tipY = lerp(yt + 0.04, yt + 0.34 * d, sp) + bob;
    const zBack = lerp(0, -0.26, openAmt);
    const zFront = lerp(0, 0.26, openAmt);

    const brimHingeY = yt - 0.5 * d + bob;
    const brimZ = 0.06 + zFront * 0.55;
    const brimAng = -(brimStep / 2) * Math.PI * 0.92;
    const brimTL = rotX([-0.44 * d, yb + bob, brimZ], [0, brimHingeY, brimZ], [1, 0, 0], brimAng);
    const brimTR = rotX([0.44 * d, yb + bob, brimZ], [0, brimHingeY, brimZ], [1, 0, 0], brimAng);

    const backHingeY = yt - 0.48 * d + bob;
    const backZ = -0.04 + zBack * 0.4;
    const backAng = backTuck * Math.PI * 0.94;
    const backTip = rotX([0, yb + bob, backZ], [0, backHingeY, backZ], [1, 0, 0], backAng);

    return [
      // Helmet crown (colored)
      { id: 'kb-crown-l', verts: [[0, yt + bob, 0], [-0.52 * d, yt - 0.48 * d + bob, zFront * 0.3], [0, yt - 0.48 * d + bob, zFront * 0.9]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-r', verts: [[0, yt + bob, 0], [0, yt - 0.48 * d + bob, zFront * 0.9], [0.52 * d, yt - 0.48 * d + bob, zFront * 0.3]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-b', verts: [[0, yt + bob, 0], [0.52 * d, yt - 0.48 * d + bob, zBack * 0.3], [-0.52 * d, yt - 0.48 * d + bob, zBack * 0.3]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 0.4 },
      // Iconic samurai horns (kuwagata!)
      { id: 'kb-horn-l', verts: [[0, yt - 0.14 * d + bob, 0.04 + zFront * 0.4], [-0.46 * d, yt - 0.4 * d + bob, 0.04 + zFront * 0.35], [tipLx, tipY, 0.06 + zFront * 0.5]], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 2.2, active: s === 3 },
      { id: 'kb-horn-r', verts: [[0, yt - 0.14 * d + bob, 0.04 + zFront * 0.4], [tipRx, tipY, 0.06 + zFront * 0.5], [0.46 * d, yt - 0.4 * d + bob, 0.04 + zFront * 0.35]], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 2.2, active: s === 3 },
      // Lower front headband brim (rigid 3D fold lifting through +Z)
      { id: 'kb-brim-f', verts: [[-0.5 * d, brimHingeY, brimZ], [0.5 * d, brimHingeY, brimZ], brimTR, brimTL], frontIsColored: brimStep > 1 ? true : false, doubleSidedColor: brimStep > 1 ? 'colored' : 'white', group: 'brim', layer: 2.6, active: s === 4 || s === 5 },
      // Back flap tucked inside (rigid 3D fold swinging behind through -Z)
      { id: 'kb-back', verts: [[-0.48 * d, backHingeY, backZ], [0.48 * d, backHingeY, backZ], backTip], frontIsColored: false, doubleSidedColor: 'white', group: 'back-flap', layer: 0.2, active: s === 6 },
    ];
  };

  if (s === 3) {
    return {
      faces: buildKabutoBody(e, 0, 0, 0),
      creases: [
        { from: [-0.36 * d, yt - 0.28 * d, 0.06], to: [-0.08 * d, yt - 0.04 * d, 0.06], kind: 'valley' },
        { from: [0.36 * d, yt - 0.28 * d, 0.06], to: [0.08 * d, yt - 0.04 * d, 0.06], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14 * d, yt + 0.06, 0.08], [-0.48 * d, yt + 0.36, 0.34], [-0.78 * d, yt + 0.32 * d, 0.08]),
          arrowCurve: sampleQuadBezier([-0.16 * d, yt + 0.1, 0.12], [-0.5 * d, yt + 0.4, 0.38], [-0.76 * d, yt + 0.34 * d, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14 * d, yt + 0.06, 0.08], [0.48 * d, yt + 0.36, 0.34], [0.78 * d, yt + 0.32 * d, 0.08]),
          arrowCurve: sampleQuadBezier([0.16 * d, yt + 0.1, 0.12], [0.5 * d, yt + 0.4, 0.38], [0.76 * d, yt + 0.34 * d, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.14 * d, yt + 0.06, 0], to: [-0.78 * d, yt + 0.32 * d, 0] },
      defaultCamera: { yaw: -0.16, pitch: 0.22, zoom: 1.04 },
    };
  }

  if (s === 4) {
    return {
      faces: buildKabutoBody(1, e, 0, 0),
      creases: [{ from: [-0.52 * d, yt - 0.36 * d, 0.08], to: [0.52 * d, yt - 0.36 * d, 0.08], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yb + 0.02, 0.1], [0, yt - 0.42, 0.48], [0, yt - 0.26, 0.1]),
          arrowCurve: sampleQuadBezier([0.14, yb + 0.06, 0.14], [0.18, yt - 0.38, 0.54], [0.14, yt - 0.22, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yb, 0], to: [0, yt - 0.26, 0] },
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.04 },
    };
  }

  if (s === 5) {
    return {
      faces: buildKabutoBody(1, 1 + e, 0, 0),
      creases: [{ from: [-0.52 * d, yt - 0.5 * d, 0.1], to: [0.52 * d, yt - 0.5 * d, 0.1], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yt - 0.58 * d, 0.12], [0, yt - 0.42 * d, 0.42], [0, yt - 0.24 * d, 0.12]),
          arrowCurve: sampleQuadBezier([0.14, yt - 0.54 * d, 0.16], [0.18, yt - 0.38 * d, 0.48], [0.14, yt - 0.26 * d, 0.16]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yt - 0.58 * d, 0], to: [0, yt - 0.24 * d, 0] },
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.06 },
    };
  }

  if (s === 6) {
    return {
      faces: buildKabutoBody(1, 2, e, 0),
      creases: [{ from: [-0.5 * d, yt - 0.48 * d, -0.06], to: [0.5 * d, yt - 0.48 * d, -0.06], kind: 'mountain' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yb, -0.06], [0, yt - 0.42, -0.45], [0, yt - 0.34 * d, -0.04]),
          arrowCurve: sampleQuadBezier([0.14, yb + 0.04, 0.08], [0.18, yt - 0.4, -0.35], [0.14, yt - 0.32 * d, 0.02]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yb, 0], to: [0, yt - 0.3, 0] },
      defaultCamera: { yaw: 0.45, pitch: 0.22, zoom: 1.06 },
    };
  }

  // Step 7: Open 3D samurai helmet!
  return {
    faces: buildKabutoBody(1, 2, 1, e),
    creases: [],
    targets: [],
    arrows: [],
    dragGuide: { from: [0, yt - 0.48 * d, 0], to: [0, yt - 0.48 * d, 0.38] },
    defaultCamera: { yaw: -0.32, pitch: 0.32, zoom: 1.08 },
  };
}
