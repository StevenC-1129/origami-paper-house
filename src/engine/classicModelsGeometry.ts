import {
  Vec3,
  add,
  sub,
  scale,
  lerp,
  lerp3,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
  faceNormal,
} from './math3d';
import type { PaperScene, PaperFace } from './craneGeometry';

function rotX(p: Vec3, o: Vec3, axis: Vec3, ang: number): Vec3 {
  return rotateAroundAxis(p, o, axis, ang);
}

// ============================================================================
// 1. 小紙杯 (Paper Cup — 5 steps, Easy)
// Exact Euclidean ratios for unit half-diagonal triangle L(-1,0), R(1,0), T(0,1):
//   R folds to BL(-CUP_W, CUP_H) on L->T with horizontal rim BL<->BR!
//   CUP_W = √2 - 1 ≈ 0.4142, CUP_H = 2 - √2 ≈ 0.5858, CUP_A = 3 - 2√2 ≈ 0.1716
// ============================================================================
const CUP_W = Math.SQRT2 - 1;
const CUP_H = 2 - Math.SQRT2;
const CUP_A = 3 - 2 * Math.SQRT2;

export function buildCupScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(4, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const d = 1.0;
  const y0 = -0.38;

  // Step 0: Diagonal valley fold (bottom corner UP to top corner), smoothly centered to match Step 1
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const Bot = rotX([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.024;
    const shift = (v: Vec3): Vec3 => [v[0], v[1] + y0 * e, v[2]];

    return {
      faces: [
        { id: 'cp0-top', verts: ([[-d, 0, 0], [d, 0, 0], [0, d, 0]] as Vec3[]).map(shift), frontIsColored: false, group: 'base', layer: 0 },
        { id: 'cp0-bot', verts: ([Bot, [d, 0, 0], [-d, 0, 0]] as Vec3[]).map(shift), frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [{ from: shift([-d * 1.04, 0, 0.025]), to: shift([d * 1.04, 0, 0.025]), kind: 'valley' }],
      targets: [{ verts: ([[-d, 0, 0.03], [d, 0, 0.03], [0, d, 0.03]] as Vec3[]).map(shift), label: '頂點' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.05], [0, 0, 0.78], [0, d, 0.05]).map(shift),
          arrowCurve: sampleQuadBezier([0.16, -d * 0.8, 0.16], [0.22, 0, 0.86], [0.16, d * 0.8, 0.16]).map(shift),
          kind: 'fold',
        },
      ],
      dragGuide: { from: shift([0, -d, 0]), to: shift([0, d, 0]) },
      defaultCamera: { yaw: -0.22, pitch: 0.32, zoom: 0.98 },
    };
  }

  // Exact shared vertices from Step 0 at t=1 (both outer faces are colored after Step 0 fold!)
  const L: Vec3 = [-d, y0, 0];
  const R: Vec3 = [d, y0, 0];
  const T: Vec3 = [0, y0 + d, 0];
  const rimY = y0 + CUP_H * d;
  const AL: Vec3 = [-CUP_A * d, y0, 0];
  const AR: Vec3 = [CUP_A * d, y0, 0];
  const BL: Vec3 = [-CUP_W * d, rimY, 0];
  const BR: Vec3 = [CUP_W * d, rimY, 0];

  // Step 1: Fold RIGHT corner across to exact BL point on left edge (creates horizontal rim BL<->BR!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const Rmoved = rotX(R, AR, sub(BR, AR), -ang);
    Rmoved[2] += Math.sin(ang * 0.5) * 0.02 + 0.022 * e;
    const targetEnd = rotX(R, AR, sub(BR, AR), -Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp1-base', verts: [L, AR, BR, T], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'cp1-flap', verts: [Rmoved, BR, AR], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r', layer: 2, active: true },
      ],
      creases: [{ from: add(AR, [0, 0, 0.035]), to: add(BR, [0, 0, 0.035]), kind: 'valley' }],
      targets: [{ verts: [targetEnd, BR, AR].map((v) => add(v, [0, 0, 0.02])), label: '左邊緣' }],
      arrows: [
        {
          path: sampleQuadBezier(add(R, [0, 0, 0.06]), [0.22 * d, y0 + 0.25 * d, 0.72], add(BL, [0, 0, 0.08])),
          arrowCurve: sampleQuadBezier([0.9 * d, y0 + 0.06 * d, 0.14], [0.22 * d, y0 + 0.3 * d, 0.8], [-CUP_W * d + 0.04, rimY - 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: R, to: BL },
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.0 },
    };
  }

  // Step 2: Fold LEFT corner across to exact BR point on right edge (exact isosceles trapezoid + top triangle!)
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const Rfold = add(rotX(R, AR, sub(BR, AR), -Math.PI * 0.985), [0, 0, 0.02]);
    const Lmoved = rotX(L, AL, sub(BL, AL), ang);
    Lmoved[2] += Math.sin(ang * 0.5) * 0.025 + 0.044 * e;
    const targetEnd = rotX(L, AL, sub(BL, AL), Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp2-core', verts: [AL, AR, BR, T, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'cp2-rf', verts: [Rfold, BR, AR], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r', layer: 1.5 },
        { id: 'cp2-lf', verts: [Lmoved, AL, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-l', layer: 2.8, active: true },
      ],
      creases: [{ from: add(AL, [0, 0, 0.06]), to: add(BL, [0, 0, 0.06]), kind: 'valley' }],
      targets: [{ verts: [targetEnd, AL, BL].map((v) => add(v, [0, 0, 0.05])), label: '右邊緣' }],
      arrows: [
        {
          path: sampleQuadBezier(add(L, [0, 0, 0.08]), [-0.22 * d, y0 + 0.25 * d, 0.78], add(BR, [0, 0, 0.1])),
          arrowCurve: sampleQuadBezier([-0.9 * d, y0 + 0.08 * d, 0.18], [-0.18 * d, y0 + 0.32 * d, 0.86], [CUP_W * d - 0.04, rimY - 0.04, 0.18]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: L, to: BR },
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.0 },
    };
  }

  // Step 3: Fold top front & back single-layer flaps down (colored -> flips white!)
  if (s === 3) {
    const flapAng = e * Math.PI * 0.96;
    const frontTip = rotX([0, y0 + d, 0.04], [0, rimY, 0.04], [1, 0, 0], flapAng);
    const backTip = rotX([0, y0 + d, -0.04], [0, rimY, -0.04], [1, 0, 0], -flapAng);
    const BLf: Vec3 = [BL[0], BL[1], 0.04];
    const BRf: Vec3 = [BR[0], BR[1], 0.04];
    const BLb: Vec3 = [BL[0], BL[1], -0.04];
    const BRb: Vec3 = [BR[0], BR[1], -0.04];
    return {
      faces: [
        { id: 'cp3-body', verts: [AL, AR, BR, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1.0 },
        { id: 'cp3-cross-r', verts: [BL, BR, AR], frontIsColored: true, doubleSidedColor: 'colored', group: 'side', layer: 1.4 },
        { id: 'cp3-cross-l', verts: [AL, BR, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'side', layer: 1.8 },
        // Front top single layer: starts colored up, flips white facing viewer as it folds down!
        { id: 'cp3-flap-f', verts: [BLf, BRf, frontTip], frontIsColored: true, group: 'flap-f', layer: 2.8, active: true },
        // Back top single layer: starts colored behind (-Z), flips white behind when folded down
        { id: 'cp3-flap-b', verts: [BRb, BLb, backTip], frontIsColored: true, group: 'flap-b', layer: 0.4, active: true },
      ],
      creases: [
        { from: [-CUP_W * d - 0.04, rimY, 0.06], to: [CUP_W * d + 0.04, rimY, 0.06], kind: 'valley' },
        { from: [-CUP_W * d - 0.04, rimY, -0.06], to: [CUP_W * d + 0.04, rimY, -0.06], kind: 'mountain' },
      ],
      targets: [{ verts: [[BL[0], rimY, 0.055], [BR[0], rimY, 0.055], [0, y0 + CUP_A * d, 0.055]], label: '前緣' }],
      arrows: [
        {
          path: sampleQuadBezier([0, y0 + d, 0.08], [0, rimY + 0.08, 0.56], [0, y0 + CUP_A * d, 0.08]),
          arrowCurve: sampleQuadBezier([0.1, y0 + d * 0.94, 0.14], [0.14, rimY + 0.1, 0.62], [0.1, y0 + CUP_A * d + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, y0 + d, 0], to: [0, y0 + CUP_A * d, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.04 },
    };
  }

  // Step 4: Watertight, strictly planar 8-sided almond/lens hollow origami paper cup
  // matching exact Step 3 t=1 trapezoid at t=0 (minX=-CUP_W, maxX=+CUP_W, minY=y0, maxY=rimY)
  const cupScale = lerp(1.0, 1.16, e);
  const rimX = CUP_W * d * cupScale;
  const openZ = lerp(0.016, 0.285, e);
  const k = lerp(CUP_A / CUP_W, 0.56, e);
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.03 : 0;
  const botY = y0 - 0.04 * e + bob;
  const cupRimY = botY + CUP_H * d * cupScale;
  const cuffFrac = CUP_W / CUP_H; // exact 1/√2 ≈ 0.7071

  const ringSpec: Array<[number, number, number]> = [
    [-1.0, 0.0, 0.0], // 0: Left crease
    [-0.54, 0.76, 0.5], // 1: Front-left
    [0.0, 1.0, 1.0], // 2: Front center
    [0.54, 0.76, 0.5], // 3: Front-right
    [1.0, 0.0, 0.0], // 4: Right crease
    [0.54, -0.76, 0.5], // 5: Back-right
    [0.0, -1.0, 1.0], // 6: Back center
    [-0.54, -0.76, 0.5], // 7: Back-left
  ];

  const Rring: Vec3[] = ringSpec.map(([sx, sz]) => [sx * rimX, cupRimY, sz * openZ]);
  const Bring: Vec3[] = ringSpec.map(([sx, sz]) => [sx * rimX * k, botY, sz * openZ * k]);
  const Cring: Vec3[] = ringSpec.map(([, , cu], i) => lerp3(Rring[i], Bring[i], cu * cuffFrac));

  const cupFaces: PaperFace[] = [];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const cuI = ringSpec[i][2];
    const cuJ = ringSpec[j][2];
    // Lower wall: colored exterior, warm white interior when looking down inside cup!
    cupFaces.push({
      id: `cp4-wall-${i}`,
      verts: [Bring[i], Bring[j], Cring[j], Cring[i]],
      frontIsColored: true,
      group: 'wall',
      layer: 0,
    });
    // Upper cuff: white outside (folded-down rim triangle) AND white inside (cup interior)!
    const cuffVerts: Vec3[] =
      cuI === 0
        ? [Rring[i], Cring[j], Rring[j]]
        : cuJ === 0
        ? [Cring[i], Rring[j], Rring[i]]
        : [Cring[i], Cring[j], Rring[j], Rring[i]];
    cupFaces.push({
      id: `cp4-cuff-${i}`,
      verts: cuffVerts,
      frontIsColored: false,
      doubleSidedColor: 'white',
      group: 'cuff',
      layer: 0,
      active: rawT < 0.99 && i < 4,
    });
  }
  // Closed bottom floor (2 convex pentagons, outward normal -Y -> colored underneath, white inside!)
  cupFaces.push(
    { id: 'cp4-bot-f', verts: [Bring[0], Bring[4], Bring[3], Bring[2], Bring[1]], frontIsColored: true, group: 'bottom', layer: 0 },
    { id: 'cp4-bot-b', verts: [Bring[4], Bring[0], Bring[7], Bring[6], Bring[5]], frontIsColored: true, group: 'bottom', layer: 0 }
  );

  return {
    faces: cupFaces,
    creases: [],
    targets: [],
    arrows:
      rawT >= 0.99
        ? []
        : [
            {
              path: sampleQuadBezier([0, cupRimY, 0.06], [0, cupRimY + 0.16, openZ * 1.3], [0, cupRimY, openZ + 0.12]),
              arrowCurve: sampleQuadBezier([-0.14, cupRimY + 0.04, 0.06], [0, cupRimY + 0.2, openZ * 1.1], [0.14, cupRimY + 0.04, openZ + 0.12]),
              kind: 'pull',
            },
          ],
    dragGuide: { from: [0, cupRimY, 0], to: [0, cupRimY, 0.42] },
    defaultCamera: { yaw: -0.34, pitch: 0.48, zoom: 1.08 },
  };
}

// ============================================================================
// 2. 立體愛心 (Origami Heart — 5 steps, Easy, D2=A)
// Exact 100% continuous geometry from diamond cross -> top to center -> bottom
// to top edge -> rigid wing fold lobes -> exact clipped rounding tabs tucked behind!
// ============================================================================
export function buildHeartScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(4, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const d = 0.96;

  // Step 0: 2-phase diagonal cross pre-crease (bottom->top then right->left) & unfold
  if (s === 0) {
    const phaseA = e <= 0.5;
    const fFrac = phaseA ? Math.sin((e / 0.5) * Math.PI) : Math.sin(((e - 0.5) / 0.5) * Math.PI);
    const fold = fFrac * 0.88 * Math.PI;
    if (phaseA) {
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
    const flap = rotX([d, 0, 0], [0, 0, 0], [0, 1, 0], -fold);
    return {
      faces: [
        { id: 'ht0-l', verts: [[-d, 0, 0], [0, -d, 0], [0, d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht0-r', verts: [[0, -d, 0], flap, [0, d, 0]], frontIsColored: false, group: 'flap', layer: 1, active: true },
      ],
      creases: [
        { from: [-d * 1.02, 0, 0.025], to: [d * 1.02, 0, 0.025], kind: 'reference' },
        { from: [0, -d * 1.02, 0.025], to: [0, d * 1.02, 0.025], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([d, 0, 0.06], [0, 0, 0.72], [-d, 0, 0.06]),
          arrowCurve: sampleQuadBezier([0.75 * d, 0.16, 0.14], [0, 0.22, 0.78], [-0.75 * d, 0.16, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [d, 0, 0], to: [-d, 0, 0] },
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

  // Step 2: Fold BOTTOM corner UP to top flat edge (y = 0.5*d) — flips colored!
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const Bot = rotX([0, -d, 0], [0, -0.25 * d, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.025 + 0.03 * e;
    return {
      faces: [
        { id: 'ht2-top', verts: [[-0.5 * d, 0.5 * d, 0], [0.5 * d, 0.5 * d, 0], [0, 0, 0.02]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1.2 },
        { id: 'ht2-mid', verts: [[-d, 0, 0], [-0.75 * d, -0.25 * d, 0], [0.75 * d, -0.25 * d, 0], [d, 0, 0], [0.5 * d, 0.5 * d, 0], [-0.5 * d, 0.5 * d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht2-bot', verts: [Bot, [0.75 * d, -0.25 * d, 0], [-0.75 * d, -0.25 * d, 0]], frontIsColored: false, group: 'flap', layer: 2.2, active: true },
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

  // Exact shared coordinates from Step 2 at t=1 (smoothly shifted by cy = -0.18*d as lobes fold up)
  const buildHeartBody = (
    lobeT: number,
    roundT: number,
    activeLobes = false,
    activeRound = false
  ): PaperFace[] => {
    const lt = easeInOutCubic(lobeT);
    const rt = easeInOutCubic(roundT);
    const cy = -0.18 * d * lt;
    const sh = (p: Vec3): Vec3 => [p[0], p[1] + cy, p[2]];

    const O: Vec3 = sh([0, -0.25 * d, 0]);
    const BL: Vec3 = sh([-0.75 * d, -0.25 * d, 0]);
    const BR: Vec3 = sh([0.75 * d, -0.25 * d, 0]);
    const SL: Vec3 = sh([-d, 0, 0]);
    const SR: Vec3 = sh([d, 0, 0]);
    const HL: Vec3 = sh([-0.625 * d, 0.375 * d, 0]);
    const HR: Vec3 = sh([0.625 * d, 0.375 * d, 0]);
    const TL: Vec3 = sh([-0.5 * d, 0.5 * d, 0]);
    const TR: Vec3 = sh([0.5 * d, 0.5 * d, 0]);
    const TC: Vec3 = sh([0, 0.5 * d, 0]);

    // Step 3: Exact rigid-body fold of left/right wings around O->HL and O->HR (lands at TC & PL/PR!)
    if (lobeT < 0.999) {
      const lAng = lt * Math.PI * 0.985;
      const BLrot = rotX(BL, O, sub(HL, O), lAng);
      const SLrot = rotX(SL, O, sub(HL, O), lAng);
      const BRrot = rotX(BR, O, sub(HR, O), -lAng);
      const SRrot = rotX(SR, O, sub(HR, O), -lAng);
      BLrot[2] += Math.sin(lAng * 0.5) * 0.02 + 0.022 * lt;
      SLrot[2] += Math.sin(lAng * 0.5) * 0.02 + 0.022 * lt;
      BRrot[2] += Math.sin(lAng * 0.5) * 0.02 + 0.026 * lt;
      SRrot[2] += Math.sin(lAng * 0.5) * 0.02 + 0.026 * lt;

      return [
        // Exact stationary center from Step 2 (top corners white, inner colored triangle)
        { id: 'ht3-c-l', verts: [O, TC, HL], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0.4 },
        { id: 'ht3-c-r', verts: [O, HR, TC], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0.4 },
        { id: 'ht3-tl-w', verts: [HL, TC, TL], frontIsColored: false, group: 'core-w', layer: 0 },
        { id: 'ht3-tr-w', verts: [HR, TR, TC], frontIsColored: false, group: 'core-w', layer: 0 },
        // Rigidly rotating wings (inner triangle colored, outer tip flips from white to colored!)
        { id: 'ht3-wl-a', verts: [O, BLrot, HL], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-l', layer: 2.0, active: activeLobes },
        { id: 'ht3-wl-b', verts: [BLrot, HL, SLrot], frontIsColored: false, group: 'wing-l', layer: 2.2, active: activeLobes },
        { id: 'ht3-wr-a', verts: [O, HR, BRrot], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-r', layer: 2.0, active: activeLobes },
        { id: 'ht3-wr-b', verts: [BRrot, SRrot, HR], frontIsColored: false, group: 'wing-r', layer: 2.4, active: activeLobes },
      ];
    }

    // Steps 4 & 5: Exact Step 3 t=1 heart silhouette with clipped rounding tabs tucked backward (-Z)
    const PL: Vec3 = sh([-0.25 * d, 0.75 * d, 0.02]);
    const PR: Vec3 = sh([0.25 * d, 0.75 * d, 0.02]);
    const PLl: Vec3 = sh([-0.39 * d, 0.61 * d, 0]);
    const PLr: Vec3 = sh([-0.11 * d, 0.61 * d, 0]);
    const PRl: Vec3 = sh([0.11 * d, 0.61 * d, 0]);
    const PRr: Vec3 = sh([0.39 * d, 0.61 * d, 0]);
    const SLc: Vec3 = sh([-0.5 * d, 0.25 * d, 0]);
    const SLt: Vec3 = sh([-0.5 * d, 0.5 * d, 0]);
    const SRc: Vec3 = sh([0.5 * d, 0.25 * d, 0]);
    const SRt: Vec3 = sh([0.5 * d, 0.5 * d, 0]);

    const rAng = rt * Math.PI * 0.96;
    const tipTL = rotX(PL, sh([-0.25 * d, 0.61 * d, -0.008]), [1, 0, 0], -rAng);
    const tipTR = rotX(PR, sh([0.25 * d, 0.61 * d, -0.008]), [1, 0, 0], -rAng);
    const tipSL = rotX(sh([-0.625 * d, 0.375 * d, -0.008]), sh([-0.5 * d, 0.375 * d, -0.008]), [0, 1, 0], -rAng);
    const tipSR = rotX(sh([0.625 * d, 0.375 * d, -0.008]), sh([0.5 * d, 0.375 * d, -0.008]), [0, 1, 0], rAng);
    const tabLayer = rt > 0.5 ? -1.5 : 2.0;

    return [
      { id: 'ht-lobe-l', verts: [O, TC, PLr, PLl, SLt, SLc], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0 },
      { id: 'ht-lobe-r', verts: [O, SRc, SRt, PRr, PRl, TC], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0 },
      { id: 'ht-tab-tl', verts: [add(PLl, [0, 0, -0.008]), add(PLr, [0, 0, -0.008]), tipTL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-tr', verts: [add(PRl, [0, 0, -0.008]), add(PRr, [0, 0, -0.008]), tipTR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-sl', verts: [add(SLc, [0, 0, -0.008]), add(SLt, [0, 0, -0.008]), tipSL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-sr', verts: [add(SRt, [0, 0, -0.008]), add(SRc, [0, 0, -0.008]), tipSR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
    ];
  };

  if (s === 3) {
    const cy = -0.18 * d * e;
    const O: Vec3 = [0, -0.25 * d + cy, 0.04];
    const HL: Vec3 = [-0.625 * d, 0.375 * d + cy, 0.04];
    const HR: Vec3 = [0.625 * d, 0.375 * d + cy, 0.04];
    return {
      faces: buildHeartBody(e, 0, true, false),
      creases: [
        { from: O, to: HL, kind: 'valley' },
        { from: O, to: HR, kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.92 * d, -0.02 * d + cy, 0.08], [-0.65 * d, 0.42 * d + cy, 0.56], [-0.28 * d, 0.72 * d + cy, 0.08]),
          arrowCurve: sampleQuadBezier([-0.95 * d, 0.02 * d + cy, 0.12], [-0.68 * d, 0.46 * d + cy, 0.62], [-0.3 * d, 0.74 * d + cy, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.92 * d, -0.02 * d + cy, 0.08], [0.65 * d, 0.42 * d + cy, 0.56], [0.28 * d, 0.72 * d + cy, 0.08]),
          arrowCurve: sampleQuadBezier([0.95 * d, 0.02 * d + cy, 0.12], [0.68 * d, 0.46 * d + cy, 0.62], [0.3 * d, 0.74 * d + cy, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.92 * d, 0, 0], to: [-0.25 * d, 0.57 * d, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.16, pitch: 0.24, zoom: 1.02 },
    };
  }

  // Step 4 (Final Step 5, D2=A): Mountain-fold 4 sharp corners cleanly behind the colored front heart + celebratory bob!
  const cy = -0.18 * d;
  const done = rawT >= 0.99;
  const bob = done && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.045 : 0;
  const heartFaces = buildHeartBody(1, e, false, !done).map((f) => ({
    ...f,
    verts: f.verts.map((v): Vec3 => [v[0], v[1] + bob, v[2]]),
  }));
  return {
    faces: heartFaces,
    creases: done
      ? [{ from: [0, -0.43 * d + bob, 0.02], to: [0, 0.32 * d + bob, 0.02], kind: 'reference' }]
      : [
          { from: [-0.42 * d, 0.61 * d + cy, 0.04], to: [-0.09 * d, 0.61 * d + cy, 0.04], kind: 'mountain' },
          { from: [0.09 * d, 0.61 * d + cy, 0.04], to: [0.42 * d, 0.61 * d + cy, 0.04], kind: 'mountain' },
          { from: [-0.5 * d, 0.22 * d + cy, 0.04], to: [-0.5 * d, 0.52 * d + cy, 0.04], kind: 'mountain' },
          { from: [0.5 * d, 0.22 * d + cy, 0.04], to: [0.5 * d, 0.52 * d + cy, 0.04], kind: 'mountain' },
        ],
    targets: [],
    arrows: done
      ? []
      : [
          {
            path: sampleQuadBezier([-0.25 * d, 0.75 * d + cy, 0.06], [-0.25 * d, 0.68 * d + cy, -0.28], [-0.25 * d, 0.47 * d + cy, -0.06]),
            arrowCurve: sampleQuadBezier([-0.25 * d, 0.78 * d + cy, 0.1], [-0.25 * d, 0.66 * d + cy, 0.34], [-0.25 * d, 0.5 * d + cy, 0.08]),
            kind: 'fold',
          },
          {
            path: sampleQuadBezier([0.25 * d, 0.75 * d + cy, 0.06], [0.25 * d, 0.68 * d + cy, -0.28], [0.25 * d, 0.47 * d + cy, -0.06]),
            arrowCurve: sampleQuadBezier([0.25 * d, 0.78 * d + cy, 0.1], [0.25 * d, 0.66 * d + cy, 0.34], [0.25 * d, 0.5 * d + cy, 0.08]),
            kind: 'fold',
          },
        ],
    dragGuide: { from: [0, 0.75 * d + cy, 0], to: [0, 0.46 * d + cy, 0] },
    sortByLayer: true,
    defaultCamera: { yaw: 0.14, pitch: 0.2, zoom: 1.08 },
  };
}

// ============================================================================
// 3. 經典小帆船 (Classic Sailboat — 7 steps, Medium, D3=A: A4 rectangle, white hull + colored sail)
// Consistent w = 0.74, hh = 0.51, h = 1.02, brimY = hh - w = -0.23, brimTopY = 0.05
// ============================================================================
export function buildBoatScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const s = Math.max(0, Math.min(6, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));
  const w = 0.74;
  const hh = 0.51;
  const h = 1.02;
  const brimY = hh - w; // -0.23
  const brimTopY = 2 * brimY + hh; // +0.05

  // Step 0: Fold rectangle/square in half top -> bottom, centered smoothly to [-hh, hh]
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const TL = rotX([-w, h, 0], [0, 0, 0], [1, 0, 0], ang);
    const TR = rotX([w, h, 0], [0, 0, 0], [1, 0, 0], ang);
    const sh = (v: Vec3): Vec3 => [v[0], v[1] + hh * e, v[2]];
    return {
      faces: [
        { id: 'bt0-b', verts: ([[-w, -h, 0], [w, -h, 0], [w, 0, 0], [-w, 0, 0]] as Vec3[]).map(sh), frontIsColored: false, group: 'base', layer: 0 },
        { id: 'bt0-t', verts: ([[-w, 0, 0], [w, 0, 0], TR, TL] as Vec3[]).map(sh), frontIsColored: false, group: 'flap', layer: 1.5, active: true },
      ],
      creases: [{ from: sh([-w * 1.05, 0, 0.03]), to: sh([w * 1.05, 0, 0.03]), kind: 'valley' }],
      targets: [{ verts: ([[-w, 0, 0.03], [w, 0, 0.03], [w, -h, 0.03], [-w, -h, 0.03]] as Vec3[]).map(sh), label: '底邊' }],
      arrows: [
        {
          path: sampleQuadBezier([0, h, 0.06], [0, 0, 0.78], [0, -h, 0.06]).map(sh),
          arrowCurve: sampleQuadBezier([0.16, h * 0.82, 0.14], [0.22, 0, 0.86], [0.16, -h * 0.82, 0.14]).map(sh),
          kind: 'fold',
        },
      ],
      dragGuide: { from: sh([0, h, 0]), to: sh([0, -h, 0]) },
      defaultCamera: { yaw: -0.22, pitch: 0.34, zoom: 0.98 },
    };
  }

  // Step 1: Fold top-left & top-right corners rigidly 45° down to center vertical line (roof!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const TL = rotX([-w, hh, 0], [0, hh, 0], [-1, -1, 0], -ang);
    const TR = rotX([w, hh, 0], [0, hh, 0], [1, -1, 0], ang);
    TL[2] += 0.025 * e;
    TR[2] += 0.025 * e;
    return {
      faces: [
        { id: 'bt1-base', verts: [[-w, -hh, 0], [w, -hh, 0], [w, brimY, 0], [0, hh, 0], [-w, brimY, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'bt1-fl', verts: [[-w, brimY, 0], [0, hh, 0], TL], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-l', layer: 1.8, active: true },
        { id: 'bt1-fr', verts: [[0, hh, 0], [w, brimY, 0], TR], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-r', layer: 1.8, active: true },
      ],
      creases: [
        { from: [0, hh, 0.04], to: [-w, brimY, 0.04], kind: 'valley' },
        { from: [0, hh, 0.04], to: [w, brimY, 0.04], kind: 'valley' },
        { from: [0, -hh, 0.02], to: [0, hh, 0.02], kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-w, hh, 0.08], [-0.52, 0.42, 0.52], [-0.04, brimY, 0.08]),
          arrowCurve: sampleQuadBezier([-w * 0.94, hh - 0.02, 0.14], [-0.5, 0.46, 0.58], [-0.08, brimY + 0.04, 0.14]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([w, hh, 0.08], [0.52, 0.42, 0.52], [0.04, brimY, 0.08]),
          arrowCurve: sampleQuadBezier([w * 0.94, hh - 0.02, 0.14], [0.5, 0.46, 0.58], [0.08, brimY + 0.04, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-w, hh, 0], to: [0, brimY, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 1.02 },
    };
  }

  // Step 2: Fold front & back bottom rectangular brims UP over the colored roof triangle!
  if (s === 2) {
    const ang = e * Math.PI * 0.98;
    const fL = rotX([-w, -hh, 0.02], [0, brimY, 0.02], [1, 0, 0], -ang);
    const fR = rotX([w, -hh, 0.02], [0, brimY, 0.02], [1, 0, 0], -ang);
    const bL = rotX([-w, -hh, -0.02], [0, brimY, -0.02], [1, 0, 0], ang);
    const bR = rotX([w, -hh, -0.02], [0, brimY, -0.02], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'bt2-tri', verts: [[-w, brimY, 0], [w, brimY, 0], [0, hh, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof', layer: 1 },
        { id: 'bt2-brim-f', verts: [fL, fR, [w, brimY, 0.02], [-w, brimY, 0.02]], frontIsColored: true, group: 'brim-f', layer: 2.2, active: true },
        { id: 'bt2-brim-b', verts: [bR, bL, [-w, brimY, -0.02], [w, brimY, -0.02]], frontIsColored: true, group: 'brim-b', layer: 0.3, active: true },
      ],
      creases: [{ from: [-w * 1.05, brimY, 0.04], to: [w * 1.05, brimY, 0.04], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, -hh, 0.06], [0, brimY, 0.56], [0, brimTopY, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, -hh + 0.02, 0.12], [0.22, brimY + 0.02, 0.62], [0.16, brimTopY - 0.02, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -hh, 0], to: [0, brimTopY, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.24, pitch: 0.28, zoom: 1.04 },
    };
  }

  // Step 3: Tuck the 2 outer protruding brim corners rigidly backward along the roof slopes!
  if (s === 3) {
    const tuck = e * Math.PI * 0.94;
    const slopeInX = hh - brimTopY; // exact 0.46 on A4 roof slope y = ±x + hh intersecting brimTopY = 0.05
    const tL = rotX([-w, brimTopY, 0.03], [-slopeInX, brimTopY, 0.03], [-1, -1, 0], tuck);
    const tR = rotX([w, brimTopY, 0.03], [slopeInX, brimTopY, 0.03], [1, -1, 0], -tuck);
    return {
      faces: [
        { id: 'bt3-tri', verts: [[-w, brimY, 0], [w, brimY, 0], [0, hh, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof', layer: 1 },
        { id: 'bt3-brim', verts: [[-w, brimY, 0.025], [w, brimY, 0.025], [slopeInX, brimTopY, 0.025], [-slopeInX, brimTopY, 0.025]], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 2.0 },
        { id: 'bt3-tab-l', verts: [[-slopeInX, brimTopY, 0.03], [-w, brimY, 0.03], tL], frontIsColored: false, group: 'tab', layer: 2.5, active: true },
        { id: 'bt3-tab-r', verts: [[w, brimY, 0.03], [slopeInX, brimTopY, 0.03], tR], frontIsColored: false, group: 'tab', layer: 2.5, active: true },
      ],
      creases: [
        { from: [-slopeInX, brimTopY, 0.05], to: [-w, brimY, 0.05], kind: 'mountain' },
        { from: [slopeInX, brimTopY, 0.05], to: [w, brimY, 0.05], kind: 'mountain' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-w, brimTopY, 0.06], [-0.62, brimTopY + 0.02, -0.32], [-0.46, brimY + 0.14, -0.06]),
          arrowCurve: sampleQuadBezier([-w * 0.96, brimTopY + 0.02, 0.12], [-0.66, brimTopY + 0.04, 0.34], [-0.5, brimY + 0.14, 0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([w, brimTopY, 0.06], [0.62, brimTopY + 0.02, -0.32], [0.46, brimY + 0.14, -0.06]),
          arrowCurve: sampleQuadBezier([w * 0.96, brimTopY + 0.02, 0.12], [0.66, brimTopY + 0.04, 0.34], [0.5, brimY + 0.14, 0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-w, brimTopY, 0], to: [-0.48, brimY + 0.14, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.24, zoom: 1.06 },
    };
  }

  // Step 4: Open hat bottom smoothly from exact Step 3 orange crown + white brim into diamond [-0.72..0.72, -0.72..0.72]!
  if (s === 4) {
    const slopeInX = hh - brimTopY; // 0.46
    const WL = lerp3([-w, brimY, 0], [-0.72, 0, 0], e);
    const WR = lerp3([w, brimY, 0], [0.72, 0, 0], e);
    const crownTop: Vec3 = [0, lerp(hh, 0.72, e), 0];
    const botTip: Vec3 = [0, lerp(brimY, -0.72, e), 0];
    const frontZ = Math.sin(e * Math.PI) * 0.36 + (1 - e) * 0.025;
    const brimMidL = lerp3([-slopeInX, brimTopY, 0.025], [-0.72, 0, 0], e);
    const brimMidR = lerp3([slopeInX, brimTopY, 0.025], [0.72, 0, 0], e);
    const Fpt: Vec3 = [0, lerp(brimTopY, 0, e), frontZ];
    const BackPt: Vec3 = [0, lerp(brimTopY, 0, e), -frontZ];

    const s4Faces: PaperFace[] = [
      // Upper orange crown
      { id: 'bt4-fl', verts: [brimMidL, Fpt, crownTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'diamond', layer: 2, active: true },
      { id: 'bt4-fr', verts: [Fpt, brimMidR, crownTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'diamond', layer: 2, active: true },
      // Lower white brim / diamond
      { id: 'bt4-bl', verts: [WL, botTip, Fpt], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.8, active: true },
      { id: 'bt4-br', verts: [Fpt, botTip, WR], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.8, active: true },
      // Back walls
      { id: 'bt4-bk1', verts: [WL, crownTop, BackPt], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.6 },
      { id: 'bt4-bk2', verts: [crownTop, WR, BackPt], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.6 },
    ];
    if (e < 0.96) {
      s4Faces.push(
        { id: 'bt4-bl2', verts: [WL, Fpt, brimMidL], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.85, active: true },
        { id: 'bt4-br2', verts: [Fpt, WR, brimMidR], frontIsColored: false, doubleSidedColor: 'white', group: 'diamond', layer: 1.85, active: true }
      );
    }

    return {
      faces: s4Faces,
      creases: [{ from: [0, lerp(brimY, -0.68, e), 0.04], to: [0, lerp(hh, 0.68, e), 0.04], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-w * 0.92, brimY, 0.14], [-0.46, -0.06, 0.34], [-0.14, 0, 0.24]),
          arrowCurve: sampleQuadBezier([-w * 0.9, brimY + 0.04, 0.18], [-0.48, -0.02, 0.38], [-0.16, 0.04, 0.26]),
          kind: 'pull',
        },
        {
          path: sampleQuadBezier([w * 0.92, brimY, 0.14], [0.46, -0.06, 0.34], [0.14, 0, 0.24]),
          arrowCurve: sampleQuadBezier([w * 0.9, brimY + 0.04, 0.18], [0.48, -0.02, 0.38], [0.16, 0.04, 0.26]),
          kind: 'pull',
        },
      ],
      dragGuide: { from: [-w, brimY, 0], to: [0, 0, 0] },
      defaultCamera: { yaw: -0.26, pitch: 0.32, zoom: 1.05 },
    };
  }

  // Step 5: Fold front & back bottom diamond tips UP to top corner, shifting smoothly to y ∈ [-0.22, 0.50]
  if (s === 5) {
    const d2 = 0.72;
    const ang = e * Math.PI * 0.98;
    const fTip = rotX([0, -d2, 0.03], [0, 0, 0.03], [1, 0, 0], -ang);
    const bTip = rotX([0, -d2, -0.03], [0, 0, -0.03], [1, 0, 0], ang);
    const sh = (v: Vec3): Vec3 => [v[0], v[1] - 0.22 * e, v[2]];
    return {
      faces: [
        { id: 'bt5-top', verts: ([[-d2, 0, 0], [d2, 0, 0], [0, d2, 0]] as Vec3[]).map(sh), frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1 },
        { id: 'bt5-ff', verts: ([[-d2, 0, 0.03], [d2, 0, 0.03], fTip] as Vec3[]).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: 'flap-f', layer: 2.2, active: true },
        { id: 'bt5-fb', verts: ([[d2, 0, -0.03], [-d2, 0, -0.03], bTip] as Vec3[]).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: 'flap-b', layer: 0.5, active: true },
      ],
      creases: [{ from: sh([-d2 * 1.06, 0, 0.05]), to: sh([d2 * 1.06, 0, 0.05]), kind: 'valley' }],
      targets: [{ verts: ([[-d2, 0, 0.05], [d2, 0, 0.05], [0, d2, 0.05]] as Vec3[]).map(sh), label: '頂點' }],
      arrows: [
        {
          path: sampleQuadBezier([0, -d2, 0.08], [0, 0, 0.68], [0, d2, 0.08]).map(sh),
          arrowCurve: sampleQuadBezier([0.14, -d2 * 0.8, 0.14], [0.2, 0, 0.74], [0.14, d2 * 0.8, 0.14]).map(sh),
          kind: 'fold',
        },
      ],
      dragGuide: { from: sh([0, -d2, 0]), to: sh([0, d2, 0]) },
      defaultCamera: { yaw: -0.22, pitch: 0.28, zoom: 1.08 },
    };
  }

  // Step 6 (D3=A): Pull LEFT & RIGHT tips outward cleanly -> WHITE boat hull enclosing sail at t=0 -> COLORED center sail!
  const pull = e;
  const rock = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.09 : 0;
  const bowX = lerp(0.72, 1.04, pull);
  const gunY = lerp(0.50, -0.04, pull);
  const deckY = lerp(-0.22, -0.04, pull);
  const bowY = lerp(-0.22, 0.08, pull);
  const keelY = lerp(-0.224, -0.44, pull);
  const hullZ = lerp(0.08, 0.28, pull);
  const sailH = lerp(0.42, 0.76, pull);
  const sailW = lerp(0.54, 0.42, pull);
  const sailZ = lerp(0.015, 0.14, pull);
  const rockPt = (p: Vec3): Vec3 => rotateAroundAxis(p, [0, -0.2, 0], [0, 0, 1], rock);

  const bowL: Vec3 = [-bowX, bowY, 0];
  const bowR: Vec3 = [bowX, bowY, 0];
  const gunF: Vec3 = [0, gunY, hullZ];
  const gunB: Vec3 = [0, gunY, -hullZ];
  const kF: Vec3 = [0, keelY, hullZ * 0.72];
  const kB: Vec3 = [0, keelY, -hullZ * 0.72];
  const sL: Vec3 = [-sailW, deckY, 0];
  const sR: Vec3 = [sailW, deckY, 0];
  const sF: Vec3 = [0, deckY, sailZ];
  const sB: Vec3 = [0, deckY, -sailZ];
  const sTop: Vec3 = [0, sailH, 0];

  const sailboatFaces: PaperFace[] = [
    // Hull outer walls (D3=A: white, encloses hidden orange sail at pull=0!)
    { id: 'bt6-hfl', verts: [bowL, kF, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hfr', verts: [kF, bowR, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hbl', verts: [bowL, gunB, kB], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hbr', verts: [kB, gunB, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    // Hull bottom keel (white)
    { id: 'bt6-keel', verts: [bowL, kB, kF], frontIsColored: false, doubleSidedColor: 'white', group: 'keel', layer: 0 },
    { id: 'bt6-keel2', verts: [bowR, kF, kB], frontIsColored: false, doubleSidedColor: 'white', group: 'keel', layer: 0 },
    // Gapless 8-triangle strictly planar white deck connecting gunwales directly to sail base
    { id: 'bt6-dfl1', verts: [bowL, gunF, sL], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dfl2', verts: [sL, gunF, sF], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dfr1', verts: [sF, gunF, sR], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dfr2', verts: [sR, gunF, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dbl1', verts: [bowL, sL, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dbl2', verts: [sL, sB, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dbr1', verts: [sB, sR, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    { id: 'bt6-dbr2', verts: [sR, bowR, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck', layer: 0 },
    // Symmetric 4-sided 3D COLORED center sail pyramid (D3=A!)
    { id: 'bt6-sail-fl', verts: [sL, sF, sTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'sail', layer: 0 },
    { id: 'bt6-sail-fr', verts: [sF, sR, sTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'sail', layer: 0 },
    { id: 'bt6-sail-bl', verts: [sB, sL, sTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'sail', layer: 0 },
    { id: 'bt6-sail-br', verts: [sR, sB, sTop], frontIsColored: true, doubleSidedColor: 'colored', group: 'sail', layer: 0 },
  ];

  return {
    faces: sailboatFaces.map((f) => ({ ...f, verts: f.verts.map(rockPt) })),
    creases: [],
    targets: [],
    arrows:
      rawT >= 0.99
        ? []
        : [
            {
              path: sampleQuadBezier([-0.5, 0.06, 0.14], [-0.82, 0.2, 0.28], [-1.06, 0.06, 0.1]),
              arrowCurve: sampleQuadBezier([-0.52, 0.1, 0.18], [-0.84, 0.24, 0.34], [-1.04, 0.1, 0.12]),
              kind: 'pull',
            },
            {
              path: sampleQuadBezier([0.5, 0.06, 0.14], [0.82, 0.2, 0.28], [1.06, 0.06, 0.1]),
              arrowCurve: sampleQuadBezier([0.52, 0.1, 0.18], [0.84, 0.24, 0.34], [1.04, 0.1, 0.12]),
              kind: 'pull',
            },
          ],
    dragGuide: { from: [-0.4, 0.06, 0], to: [-1.02, 0.06, 0] },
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
  const yt = 0.42;
  const yb = yt - d; // -0.54
  const midY = yt - 0.5 * d; // -0.06

  // Step 0: Diagonal valley fold (top corner down to bottom corner), smoothly shifted to yt = 0.42
  if (s === 0) {
    const ang = e * Math.PI * 0.985;
    const Top = rotX([0, d, 0], [0, 0, 0], [1, 0, 0], ang);
    const sh = (v: Vec3): Vec3 => [v[0], v[1] + yt * e, v[2]];
    return {
      faces: [
        { id: 'kb0-b', verts: ([[-d, 0, 0], [0, -d, 0], [d, 0, 0]] as Vec3[]).map(sh), frontIsColored: false, group: 'base', layer: 0 },
        { id: 'kb0-t', verts: ([[-d, 0, 0], [d, 0, 0], Top] as Vec3[]).map(sh), frontIsColored: false, group: 'flap', layer: 1.5, active: true },
      ],
      creases: [{ from: sh([-d * 1.04, 0, 0.03]), to: sh([d * 1.04, 0, 0.03]), kind: 'valley' }],
      targets: [{ verts: ([[-d, 0, 0.03], [0, -d, 0.03], [d, 0, 0.03]] as Vec3[]).map(sh), label: '底角' }],
      arrows: [
        {
          path: sampleQuadBezier([0, d, 0.06], [0, 0, 0.72], [0, -d, 0.06]).map(sh),
          arrowCurve: sampleQuadBezier([0.16, d * 0.8, 0.14], [0.22, 0, 0.8], [0.16, -d * 0.8, 0.14]).map(sh),
          kind: 'fold',
        },
      ],
      dragGuide: { from: sh([0, d, 0]), to: sh([0, -d, 0]) },
      defaultCamera: { yaw: -0.2, pitch: 0.34, zoom: 0.98 },
    };
  }

  // Exact shared diamond landmarks after Step 0 (both outer faces are colored!)
  const TL: Vec3 = [-d, yt, 0];
  const TR: Vec3 = [d, yt, 0];
  const TM: Vec3 = [0, yt, 0];
  const B: Vec3 = [0, yb, 0];
  const ML: Vec3 = [-0.5 * d, midY, 0];
  const MR: Vec3 = [0.5 * d, midY, 0];

  // Step 1: Fold left & right corners down to bottom tip — stays COLORED (double-layered folded triangle!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const Lp = rotX(TL, TM, sub(ML, TM), -ang);
    const Rp = rotX(TR, TM, sub(MR, TM), ang);
    Lp[2] += 0.025 * e;
    Rp[2] += 0.025 * e;
    return {
      faces: [
        { id: 'kb1-c', verts: [TM, ML, B, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0.5 },
        { id: 'kb1-l', verts: [Lp, ML, TM], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-l', layer: 2, active: true },
        { id: 'kb1-r', verts: [Rp, TM, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r', layer: 2, active: true },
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
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.28, zoom: 1.0 },
    };
  }

  // Step 2: Fold the two front bottom diamond flaps rigidly UP around horizontal midline y = midY!
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const fL = rotX([-0.015, yb, 0.025], [0, midY, 0.025], [1, 0, 0], -ang);
    const fR = rotX([0.015, yb, 0.025], [0, midY, 0.025], [1, 0, 0], -ang);
    fL[2] += Math.sin(ang * 0.5) * 0.02;
    fR[2] += Math.sin(ang * 0.5) * 0.02;
    return {
      faces: [
        { id: 'kb2-base', verts: [TM, ML, B, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0.5 },
        { id: 'kb2-l', verts: [ML, [0, midY, 0.025], fL], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 2.0, active: true },
        { id: 'kb2-r', verts: [[0, midY, 0.025], MR, fR], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 2.0, active: true },
      ],
      creases: [{ from: add(ML, [-0.04, 0, 0.04]), to: add(MR, [0.04, 0, 0.04]), kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14, yb + 0.08, 0.06], [-0.22, midY, 0.58], [-0.08, yt - 0.04, 0.06]),
          arrowCurve: sampleQuadBezier([-0.16, yb + 0.1, 0.12], [-0.26, midY + 0.02, 0.64], [-0.1, yt - 0.06, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14, yb + 0.08, 0.06], [0.22, midY, 0.58], [0.08, yt - 0.04, 0.06]),
          arrowCurve: sampleQuadBezier([0.16, yb + 0.1, 0.12], [0.26, midY + 0.02, 0.64], [0.1, yt - 0.06, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: B, to: TM },
      sortByLayer: true,
      defaultCamera: { yaw: -0.16, pitch: 0.26, zoom: 1.02 },
    };
  }

  // Exact helmet base matching ML/MR (±0.5*d) and TM/B
  const hw = 0.5 * d;
  const brimHingeY = midY - 0.12 * d;
  const wBrim = brimHingeY - yb; // 0.38 * d (lies strictly on diamond edges ML->B and MR->B)

  const buildFlatKabuto = (hornSpread: number, stepMode: 3 | 4 | 5 | 6, tVal: number): PaperFace[] => {
    const sp = easeInOutCubic(hornSpread);
    const tipLx = lerp(-0.015, -0.78 * d, sp);
    const tipRx = lerp(0.015, 0.78 * d, sp);
    const tipY = lerp(yt, yt + 0.34 * d, sp);

    const baseCrown: PaperFace[] = [
      { id: 'kb-crown-l', verts: [[0, yt, 0], [-hw, midY, 0], [0, midY, 0.014]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-r', verts: [[0, yt, 0], [0, midY, 0.014], [hw, midY, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-b', verts: [[0, yt, 0], [hw, midY, -0.014], [-hw, midY, -0.014]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 0.4 },
      // Iconic samurai horns (kuwagata!)
      { id: 'kb-horn-l', verts: [[0, midY, 0.035], [-hw, midY, 0.035], [tipLx, tipY, 0.045]], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 2.0, active: stepMode === 3 },
      { id: 'kb-horn-r', verts: [[0, midY, 0.035], [tipRx, tipY, 0.045], [hw, midY, 0.035]], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 2.0, active: stepMode === 3 },
    ];

    if (stepMode === 3) {
      return [
        ...baseCrown,
        { id: 'kb-brim-f', verts: [[-hw, midY, 0.055], [0, yb, 0.055], [hw, midY, 0.055]], frontIsColored: true, group: 'brim', layer: 2.5 },
        { id: 'kb-back', verts: [[-hw, midY, -0.04], [hw, midY, -0.04], [0, yb, -0.04]], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.2 },
      ];
    }

    if (stepMode === 4) {
      const b1Ang = tVal * Math.PI * 0.97;
      const brimTip = rotX([0, yb, 0.055], [0, brimHingeY, 0.055], [1, 0, 0], -b1Ang);
      return [
        ...baseCrown,
        {
          id: 'kb-cuff-bg',
          verts: [[-hw, midY, 0.05], [-wBrim, brimHingeY, 0.05], [wBrim, brimHingeY, 0.05], [hw, midY, 0.05]],
          frontIsColored: true,
          doubleSidedColor: 'colored',
          group: 'cuff',
          layer: 2.2,
        },
        {
          id: 'kb-brim-f',
          verts: [[-wBrim, brimHingeY, 0.055], brimTip, [wBrim, brimHingeY, 0.055]],
          frontIsColored: true,
          group: 'brim',
          layer: 2.5,
          active: true,
        },
        { id: 'kb-back', verts: [[-hw, midY, -0.04], [hw, midY, -0.04], [0, yb, -0.04]], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.2 },
      ];
    }

    if (stepMode === 5) {
      const b2Ang = tVal * Math.PI * 0.97;
      const cuffL = rotX([-wBrim, brimHingeY, 0.068], [0, midY, 0.068], [1, 0, 0], -b2Ang);
      const cuffR = rotX([wBrim, brimHingeY, 0.068], [0, midY, 0.068], [1, 0, 0], -b2Ang);
      const trimW = lerp(wBrim, hw, tVal);
      const trimY = lerp(brimHingeY, midY, tVal);
      return [
        ...baseCrown,
        {
          id: 'kb-brim-f',
          verts: [[-trimW, trimY, 0.055], [trimW, trimY, 0.055], [0, midY + 0.26 * d, 0.055]],
          frontIsColored: false,
          doubleSidedColor: 'white',
          group: 'brim',
          layer: 2.4,
        },
        {
          id: 'kb-cuff',
          verts: [[-hw, midY, 0.068], cuffL, cuffR, [hw, midY, 0.068]],
          frontIsColored: false,
          group: 'cuff',
          layer: 2.8,
          active: true,
        },
        { id: 'kb-back', verts: [[-hw, midY, -0.04], [hw, midY, -0.04], [0, yb, -0.04]], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.2 },
      ];
    }

    // stepMode === 6: Front headband & white brim finished; back flap folds rigidly up behind!
    const backAng = tVal * Math.PI * 0.96;
    const backTip = rotX([0, yb, -0.04], [0, midY, -0.04], [1, 0, 0], backAng);
    const cuffTopY = midY + 0.12 * d;
    return [
      ...baseCrown,
      {
        id: 'kb-brim-f',
        verts: [[-hw, midY, 0.055], [hw, midY, 0.055], [0, midY + 0.26 * d, 0.055]],
        frontIsColored: false,
        doubleSidedColor: 'white',
        group: 'brim',
        layer: 2.4,
      },
      {
        id: 'kb-cuff',
        verts: [[-hw, midY, 0.068], [hw, midY, 0.068], [wBrim, cuffTopY, 0.068], [-wBrim, cuffTopY, 0.068]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'cuff',
        layer: 2.8,
      },
      {
        id: 'kb-back',
        verts: [[-hw, midY, -0.04], [hw, midY, -0.04], backTip],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'back-flap',
        layer: 0.2,
        active: true,
      },
    ];
  };

  if (s === 3) {
    return {
      faces: buildFlatKabuto(e, 3, e),
      creases: [
        { from: [-0.36 * d, midY + 0.14 * d, 0.06], to: [-0.04, yt - 0.08, 0.06], kind: 'valley' },
        { from: [0.36 * d, midY + 0.14 * d, 0.06], to: [0.04, yt - 0.08, 0.06], kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.14 * d, yt + 0.04, 0.08], [-0.48 * d, yt + 0.34, 0.32], [-0.78 * d, yt + 0.32 * d, 0.08]),
          arrowCurve: sampleQuadBezier([-0.16 * d, yt + 0.08, 0.12], [-0.5 * d, yt + 0.38, 0.36], [-0.76 * d, yt + 0.34 * d, 0.12]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0.14 * d, yt + 0.04, 0.08], [0.48 * d, yt + 0.34, 0.32], [0.78 * d, yt + 0.32 * d, 0.08]),
          arrowCurve: sampleQuadBezier([0.16 * d, yt + 0.08, 0.12], [0.5 * d, yt + 0.38, 0.36], [0.76 * d, yt + 0.34 * d, 0.12]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [-0.14 * d, yt + 0.04, 0], to: [-0.78 * d, yt + 0.32 * d, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.16, pitch: 0.22, zoom: 1.04 },
    };
  }

  if (s === 4) {
    return {
      faces: buildFlatKabuto(1, 4, e),
      creases: [{ from: [-wBrim - 0.04, brimHingeY, 0.08], to: [wBrim + 0.04, brimHingeY, 0.08], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yb + 0.04, 0.1], [0, brimHingeY, 0.46], [0, midY + 0.24 * d, 0.1]),
          arrowCurve: sampleQuadBezier([0.14, yb + 0.06, 0.14], [0.18, brimHingeY + 0.04, 0.52], [0.14, midY + 0.22 * d, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yb, 0], to: [0, midY + 0.24 * d, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.18, pitch: 0.26, zoom: 1.04 },
    };
  }

  if (s === 5) {
    return {
      faces: buildFlatKabuto(1, 5, e),
      creases: [{ from: [-hw - 0.04, midY, 0.09], to: [hw + 0.04, midY, 0.09], kind: 'valley' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, brimHingeY, 0.1], [0, midY, 0.38], [0, midY + 0.12 * d, 0.1]),
          arrowCurve: sampleQuadBezier([0.14, brimHingeY + 0.02, 0.14], [0.18, midY + 0.02, 0.44], [0.14, midY + 0.12 * d, 0.14]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, brimHingeY, 0], to: [0, midY + 0.12 * d, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.2, pitch: 0.26, zoom: 1.06 },
    };
  }

  if (s === 6) {
    return {
      faces: buildFlatKabuto(1, 6, e),
      creases: [{ from: [-hw, midY, -0.06], to: [hw, midY, -0.06], kind: 'mountain' }],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yb, -0.06], [0, midY, -0.45], [0, midY + 0.22 * d, -0.04]),
          arrowCurve: sampleQuadBezier([0.14, yb + 0.04, 0.08], [0.18, midY, -0.35], [0.14, midY + 0.2 * d, 0.02]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yb, 0], to: [0, midY + 0.2, 0] },
      sortByLayer: true,
      defaultCamera: { yaw: -0.24, pitch: 0.26, zoom: 1.06 },
    };
  }

  // Step 7: Watertight 4-sided hollow 3D samurai helmet dome with normal-offset layers!
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.035 : 0;
  const zFront = lerp(0.008, 0.28, e);
  const zBack = lerp(-0.008, -0.28, e);
  const Apex: Vec3 = [0, yt + bob, 0];
  const L: Vec3 = [-hw, midY + bob, 0];
  const R: Vec3 = [hw, midY + bob, 0];
  const F: Vec3 = [0, midY + bob, zFront];
  const Bk: Vec3 = [0, midY + bob, zBack];

  const nFL = faceNormal([Apex, L, F]);
  const nFR = faceNormal([Apex, F, R]);
  const nBL = faceNormal([Apex, Bk, L]);
  const nBR = faceNormal([Apex, R, Bk]);
  const off = (p: Vec3, n: Vec3, dist: number): Vec3 => add(p, scale(n, dist));

  const brimFrac = 0.52;
  const cuffFrac = 0.24;
  const FL_mid = lerp3(F, Apex, brimFrac);
  const FL_cuffC = lerp3(F, Apex, cuffFrac);
  const L_cuff = lerp3(L, Apex, cuffFrac);
  const R_cuff = lerp3(R, Apex, cuffFrac);
  const Bk_tip = lerp3(Bk, Apex, 0.56);

  const hornOff = 0.018;
  const brimOff = 0.026;
  const cuffOff = 0.042;
  const backInOff = -0.018;
  const tipL: Vec3 = [-0.78 * d, yt + 0.34 * d + bob, zFront * 0.25 + 0.03];
  const tipR: Vec3 = [0.78 * d, yt + 0.34 * d + bob, zFront * 0.25 + 0.03];

  const helmetFaces: PaperFace[] = [
    // Watertight 4-wall hollow dome (colored outside, warm white hollow interior seen from below)
    { id: 'kb-crown-l', verts: [Apex, L, F], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-r', verts: [Apex, F, R], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-bl', verts: [Apex, Bk, L], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-br', verts: [Apex, R, Bk], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    // Horns emerge cleanly from the top edge of the brim (zero intersection with brim or dome)
    { id: 'kb-horn-l', verts: [off(FL_mid, nFL, hornOff), off(L, nFL, hornOff), tipL], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 0 },
    { id: 'kb-horn-r', verts: [off(FL_mid, nFR, hornOff), tipR, off(R, nFR, hornOff)], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 0 },
    // White folded-up triangular brim hugging outside the bent front V-ridge
    { id: 'kb-brim-fl', verts: [off(L, nFL, brimOff), off(F, nFL, brimOff), off(FL_mid, nFL, brimOff)], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 0 },
    { id: 'kb-brim-fr', verts: [off(F, nFR, brimOff), off(R, nFR, brimOff), off(FL_mid, nFR, brimOff)], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 0 },
    // Colored bottom headband cuff hugging strictly outside the brim
    { id: 'kb-cuff-l', verts: [off(L, nFL, cuffOff), off(F, nFL, cuffOff), off(FL_cuffC, nFL, cuffOff), off(L_cuff, nFL, cuffOff)], frontIsColored: true, doubleSidedColor: 'colored', group: 'cuff', layer: 0 },
    { id: 'kb-cuff-r', verts: [off(F, nFR, cuffOff), off(R, nFR, cuffOff), off(R_cuff, nFR, cuffOff), off(FL_cuffC, nFR, cuffOff)], frontIsColored: true, doubleSidedColor: 'colored', group: 'cuff', layer: 0 },
    // Back flap tucked cleanly inside the back dome
    { id: 'kb-back-l', verts: [off(Bk, nBL, backInOff), off(L, nBL, backInOff), off(Bk_tip, nBL, backInOff)], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0 },
    { id: 'kb-back-r', verts: [off(R, nBR, backInOff), off(Bk, nBR, backInOff), off(Bk_tip, nBR, backInOff)], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0 },
  ];

  return {
    faces: helmetFaces,
    creases: [],
    targets: [],
    arrows:
      rawT >= 0.99
        ? []
        : [
            {
              path: sampleQuadBezier([0, midY, 0.1], [0, midY + 0.1, 0.34], [0, midY, 0.42]),
              arrowCurve: sampleQuadBezier([-0.14, midY + 0.02, 0.12], [0, midY + 0.14, 0.36], [0.14, midY + 0.02, 0.42]),
              kind: 'pull',
            },
            {
              path: sampleQuadBezier([0, midY, -0.1], [0, midY + 0.1, -0.34], [0, midY, -0.42]),
              arrowCurve: sampleQuadBezier([0.14, midY + 0.02, -0.12], [0, midY + 0.14, -0.36], [-0.14, midY + 0.02, -0.42]),
              kind: 'pull',
            },
          ],
    dragGuide: { from: [0, midY, 0], to: [0, midY, 0.38] },
    defaultCamera: { yaw: -0.24, pitch: 0.26, zoom: 1.06 },
  };
}
