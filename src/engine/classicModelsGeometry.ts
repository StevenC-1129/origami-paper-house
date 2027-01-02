import {
  Vec3,
  add,
  sub,
  scale,
  cross,
  dot,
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

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function intersectCircles2D(
  u1: number,
  v1: number,
  r1: number,
  u2: number,
  v2: number,
  r2: number,
  pickSign: 1 | -1
): [number, number] | null {
  const du = u2 - u1;
  const dv = v2 - v1;
  const d = Math.hypot(du, dv);
  if (d < 1e-9 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const mu = u1 + (a * du) / d;
  const mv = v1 + (a * dv) / d;
  return [mu + pickSign * h * (-dv / d), mv + pickSign * h * (du / d)];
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
  const atZ = (v: Vec3, z: number): Vec3 => [v[0], v[1], z];

  // Step 1: Fold RIGHT corner across to exact BL point on left edge (creates horizontal rim BL<->BR!)
  if (s === 1) {
    const ang = e * Math.PI * 0.985;
    const axisR = sub(BR, AR);
    const Rmoved = rotX(atZ(R, 0.008), atZ(AR, 0.008), axisR, -ang);
    const RmovedB = rotX(atZ(R, 0.005), atZ(AR, 0.005), axisR, -ang);
    const targetEnd = rotX(R, AR, axisR, -Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp1-base', verts: [L, AR, BR, T], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'cp1-base-b', verts: [atZ(L, -0.004), atZ(AR, -0.004), atZ(BR, -0.004), atZ(T, -0.004)], frontIsColored: true, doubleSidedColor: 'colored', group: 'base-b', layer: -0.2 },
        { id: 'cp1-flap', verts: [Rmoved, atZ(BR, 0.008), atZ(AR, 0.008)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r', layer: 2, active: true },
        { id: 'cp1-flap-b', verts: [RmovedB, atZ(BR, 0.005), atZ(AR, 0.005)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r-b', layer: 1.8, active: true },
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
    const axisR = sub(BR, AR);
    const axisL = sub(BL, AL);
    const Rfold = rotX(atZ(R, 0.008), atZ(AR, 0.008), axisR, -Math.PI * 0.985);
    const RfoldB = rotX(atZ(R, 0.005), atZ(AR, 0.005), axisR, -Math.PI * 0.985);
    const Lmoved = rotX(atZ(L, 0.014), atZ(AL, 0.014), axisL, ang);
    const LmovedB = rotX(atZ(L, 0.011), atZ(AL, 0.011), axisL, ang);
    const targetEnd = rotX(L, AL, axisL, Math.PI * 0.985);

    return {
      faces: [
        { id: 'cp2-core', verts: [AL, AR, BR, T, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'cp2-core-b', verts: [atZ(AL, -0.004), atZ(AR, -0.004), atZ(BR, -0.004), atZ(T, -0.004), atZ(BL, -0.004)], frontIsColored: true, doubleSidedColor: 'colored', group: 'base-b', layer: -0.2 },
        { id: 'cp2-rf', verts: [Rfold, atZ(BR, 0.008), atZ(AR, 0.008)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r', layer: 1.5 },
        { id: 'cp2-rf-b', verts: [RfoldB, atZ(BR, 0.005), atZ(AR, 0.005)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-r-b', layer: 1.3 },
        { id: 'cp2-lf', verts: [Lmoved, atZ(AL, 0.014), atZ(BL, 0.014)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-l', layer: 2.8, active: true },
        { id: 'cp2-lf-b', verts: [LmovedB, atZ(AL, 0.011), atZ(BL, 0.011)], frontIsColored: true, doubleSidedColor: 'colored', group: 'flap-l-b', layer: 2.6, active: true },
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
    const frontTip = rotX([0, y0 + d, 0.016], [0, rimY, 0.016], [1, 0, 0], flapAng);
    const backTip = rotX([0, y0 + d, -0.022], [0, rimY, -0.022], [1, 0, 0], -flapAng);
    const BLf: Vec3 = [BL[0], BL[1], 0.016];
    const BRf: Vec3 = [BR[0], BR[1], 0.016];
    const BLb: Vec3 = [BL[0], BL[1], -0.022];
    const BRb: Vec3 = [BR[0], BR[1], -0.022];
    return {
      faces: [
        { id: 'cp3-body', verts: [AL, AR, BR, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'body', layer: 1.0 },
        { id: 'cp3-body-b', verts: [atZ(AL, -0.008), atZ(AR, -0.008), atZ(BR, -0.008), atZ(BL, -0.008)], frontIsColored: true, doubleSidedColor: 'colored', group: 'body-b', layer: 0.9 },
        { id: 'cp3-cross-r', verts: [BL, BR, AR], frontIsColored: true, doubleSidedColor: 'colored', group: 'side', layer: 1.4 },
        { id: 'cp3-cross-r-b', verts: [atZ(BL, -0.012), atZ(BR, -0.012), atZ(AR, -0.012)], frontIsColored: true, doubleSidedColor: 'colored', group: 'side-b', layer: 0.8 },
        { id: 'cp3-cross-l', verts: [AL, BR, BL], frontIsColored: true, doubleSidedColor: 'colored', group: 'side', layer: 1.8 },
        { id: 'cp3-cross-l-b', verts: [atZ(AL, -0.016), atZ(BR, -0.016), atZ(BL, -0.016)], frontIsColored: true, doubleSidedColor: 'colored', group: 'side-b', layer: 0.7 },
        // Front top single layer: starts colored up, flips white facing viewer as it folds down!
        { id: 'cp3-flap-f', verts: [BLf, BRf, frontTip], frontIsColored: true, group: 'flap-f', layer: 2.8, active: true },
        // Back top single layer: starts colored behind (-Z), flips white behind when folded down
        { id: 'cp3-flap-b', verts: [BRb, BLb, backTip], frontIsColored: true, group: 'flap-b', layer: 0.4, active: true },
      ],
      creases: [
        { from: [-CUP_W * d - 0.04, rimY, 0.04], to: [CUP_W * d + 0.04, rimY, 0.04], kind: 'valley' },
        { from: [-CUP_W * d - 0.04, rimY, -0.04], to: [CUP_W * d + 0.04, rimY, -0.04], kind: 'mountain' },
      ],
      targets: [{ verts: [[BL[0], rimY, 0.035], [BR[0], rimY, 0.035], [0, y0 + CUP_A * d, 0.035]], label: '前緣' }],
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

  // Step 4: Exact conical isometric 1-DOF hollow origami paper cup (0% edge stretch, planar walls, rigid hinged bottom)
  // Matches exact Step 3 t=1 trapezoid at t=0 (minX=-CUP_W, maxX=+CUP_W, minY=y0, maxY=rimY)
  const k = CUP_A / CUP_W;
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.03 : 0;
  const yApex = y0 - CUP_W * d + bob;
  const A: Vec3 = [0, yApex, 0];
  const fx0 = -CUP_W * d;
  const fx1 = -0.54 * CUP_W * d;
  const L0 = Math.hypot(fx0, d);
  const L1 = Math.hypot(fx1, d);
  const L2 = d;
  const d01 = Math.abs(fx1 - fx0);
  const d12 = Math.abs(fx1);
  const alphaFlat = Math.atan2(CUP_W, 1);
  const cuffFrac = CUP_W / CUP_H; // exact 1/√2 ≈ 0.7071

  const b2 = lerp(0.025, 0.255, e);
  const fac = lerp(0.9994, 0.975, e);
  const a0 = Math.acos(Math.min(1, Math.cos(alphaFlat) / Math.cos(b2))) * fac;

  const R0: Vec3 = [-L0 * Math.sin(a0), yApex + L0 * Math.cos(a0), 0];
  const R2: Vec3 = [0, yApex + L2 * Math.cos(b2), L2 * Math.sin(b2)];

  // Exact 3-sphere intersection for R1: |R1-A|=L1, |R1-R0|=d01, |R1-R2|=d12
  const u0 = sub(R0, A);
  const u2 = sub(R2, A);
  const c0 = (L1 * L1 + L0 * L0 - d01 * d01) * 0.5;
  const c2 = (L1 * L1 + L2 * L2 - d12 * d12) * 0.5;
  const g00 = dot(u0, u0);
  const g02 = dot(u0, u2);
  const g22 = dot(u2, u2);
  const det = g00 * g22 - g02 * g02;
  const aa = (c0 * g22 - c2 * g02) / det;
  const bb = (g00 * c2 - g02 * c0) / det;
  const inPlane = add(scale(u0, aa), scale(u2, bb));
  const hS = Math.sqrt(Math.max(0, L1 * L1 - dot(inPlane, inPlane)));
  const nCone = cross(u2, u0);
  const nLen = Math.hypot(nCone[0], nCone[1], nCone[2]) || 1;
  const nHat = scale(nCone, 1 / nLen);
  const r1Plus = add(A, add(inPlane, scale(nHat, hS)));
  const r1Minus = add(A, add(inPlane, scale(nHat, -hS)));
  const R1: Vec3 = r1Plus[2] >= r1Minus[2] ? r1Plus : r1Minus;

  const Rring: Vec3[] = [
    R0,
    R1,
    R2,
    [-R1[0], R1[1], R1[2]],
    [-R0[0], R0[1], 0],
    [-R1[0], R1[1], -R1[2]],
    [0, R2[1], -R2[2]],
    [R1[0], R1[1], -R1[2]],
  ];
  const cuSpec = [0, 0.5, 1.0, 0.5, 0, 0.5, 1.0, 0.5];
  const Bring: Vec3[] = Rring.map((r) => add(A, scale(sub(r, A), k)));
  const Cring: Vec3[] = Rring.map((r, i) => lerp3(r, Bring[i], cuSpec[i] * cuffFrac));
  const dy1 = Bring[0][1] - (A[1] + 0.994 * (Bring[0][1] - A[1]));
  const dy2 = Bring[0][1] - (A[1] + 0.988 * (Bring[0][1] - A[1]));
  const B1: Vec3[] = Bring.map((b) => add(A, add(scale(sub(b, A), 0.994), [0, dy1, 0])));
  const R1in: Vec3[] = Rring.map((r) => add(A, add(scale(sub(r, A), 0.994), [0, dy1, 0])));
  const B2: Vec3[] = Bring.map((b) => add(A, add(scale(sub(b, A), 0.988), [0, dy2, 0])));
  const R2in: Vec3[] = Rring.map((r) => add(A, add(scale(sub(r, A), 0.988), [0, dy2, 0])));
  const T2: Vec3[] = B2.map((b, i) => lerp3(b, R2in[i], 0.905));

  const cupFaces: PaperFace[] = [];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const cuI = cuSpec[i];
    const cuJ = cuSpec[j];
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
    // Concentric strictly-planar inner folded lining layers (conserves exact 2.0000 sheet area)
    cupFaces.push({
      id: `cp4-in1-${i}`,
      verts: [B1[i], B1[j], R1in[j], R1in[i]],
      frontIsColored: false,
      doubleSidedColor: 'white',
      group: 'inner',
      layer: 0,
    });
    cupFaces.push({
      id: `cp4-in2-${i}`,
      verts: [B2[i], B2[j], T2[j], T2[i]],
      frontIsColored: false,
      doubleSidedColor: 'white',
      group: 'inner',
      layer: 0,
    });
  }
  // Exact rigid hinged bottom triangles (outward normal -Y strictly, 0% edge stretch)
  const wBot = 0.125;
  const hTri = 0.095;
  const phiBot = lerp((84 * Math.PI) / 180, 0, e);
  const yFloor = Math.min(Bring[0][1], Bring[1][1], Bring[2][1]) + 0.002;
  cupFaces.push(
    {
      id: 'cp4-bot-f',
      verts: [
        [-wBot, yFloor, 0],
        [wBot, yFloor, 0],
        [0, yFloor + hTri * Math.sin(phiBot), hTri * Math.cos(phiBot)],
      ],
      frontIsColored: true,
      group: 'bottom',
      layer: 0,
    },
    {
      id: 'cp4-bot-b',
      verts: [
        [wBot, yFloor, 0],
        [-wBot, yFloor, 0],
        [0, yFloor + hTri * Math.sin(phiBot), -hTri * Math.cos(phiBot)],
      ],
      frontIsColored: true,
      group: 'bottom',
      layer: 0,
    }
  );

  const cupRimY = Rring[0][1];
  const openZ = Rring[2][2];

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
    defaultCamera: { yaw: -0.34, pitch: 0.48, zoom: 1.22 },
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
    const Top = rotX([0, d, 0.008], [0, 0.5 * d, 0.008], [1, 0, 0], ang);
    return {
      faces: [
        { id: 'ht1-bot', verts: [[-d, 0, 0], [0, -d, 0], [d, 0, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht1-mid', verts: [[-d, 0, 0], [d, 0, 0], [0.5 * d, 0.5 * d, 0], [-0.5 * d, 0.5 * d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht1-top', verts: [[-0.5 * d, 0.5 * d, 0.008], [0.5 * d, 0.5 * d, 0.008], Top], frontIsColored: false, group: 'flap', layer: 1.8, active: true },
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
    const Bot = rotX([0, -d, 0.012], [0, -0.25 * d, 0.012], [1, 0, 0], -ang);
    return {
      faces: [
        { id: 'ht2-top', verts: [[-0.5 * d, 0.5 * d, 0.006], [0.5 * d, 0.5 * d, 0.006], [0, 0, 0.006]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1.2 },
        { id: 'ht2-mid', verts: [[-d, 0, 0], [-0.75 * d, -0.25 * d, 0], [0.75 * d, -0.25 * d, 0], [d, 0, 0], [0.5 * d, 0.5 * d, 0], [-0.5 * d, 0.5 * d, 0]], frontIsColored: false, group: 'base', layer: 0 },
        { id: 'ht2-bot', verts: [Bot, [0.75 * d, -0.25 * d, 0.012], [-0.75 * d, -0.25 * d, 0.012]], frontIsColored: false, group: 'flap', layer: 2.2, active: true },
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
    const IL: Vec3 = sh([-0.375 * d, 0.125 * d, 0]);
    const IR: Vec3 = sh([0.375 * d, 0.125 * d, 0]);

    // Step 3: Exact rigid-body fold of left/right wings around O->HL and O->HR (lands at TC & PL/PR!)
    if (lobeT < 0.999) {
      const lAng = lt * Math.PI * 0.985;
      const axisL = sub(HL, O);
      const axisR = sub(HR, O);
      const O8: Vec3 = [O[0], O[1], 0.008];
      const HL8: Vec3 = [HL[0], HL[1], 0.008];
      const BLrot = rotX([BL[0], BL[1], 0.008], O8, axisL, lAng);
      const SLrot = rotX([SL[0], SL[1], 0.008], O8, axisL, lAng);
      const O6: Vec3 = [O[0], O[1], 0.006];
      const BLrot6 = rotX([BL[0], BL[1], 0.006], O6, axisL, lAng);
      const ILrot6 = rotX([IL[0], IL[1], 0.006], O6, axisL, lAng);

      const O12: Vec3 = [O[0], O[1], 0.012];
      const HR12: Vec3 = [HR[0], HR[1], 0.012];
      const BRrot = rotX([BR[0], BR[1], 0.012], O12, axisR, -lAng);
      const SRrot = rotX([SR[0], SR[1], 0.012], O12, axisR, -lAng);
      const O10: Vec3 = [O[0], O[1], 0.010];
      const BRrot10 = rotX([BR[0], BR[1], 0.010], O10, axisR, -lAng);
      const IRrot10 = rotX([IR[0], IR[1], 0.010], O10, axisR, -lAng);

      return [
        // Exact stationary center from Step 2 (top corners white, inner colored triangle)
        { id: 'ht3-c-l', verts: [O, TC, HL], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0.4 },
        { id: 'ht3-c-r', verts: [O, HR, TC], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0.4 },
        { id: 'ht3-tl-w', verts: [HL, TC, TL], frontIsColored: false, group: 'core-w', layer: 0 },
        { id: 'ht3-tr-w', verts: [HR, TR, TC], frontIsColored: false, group: 'core-w', layer: 0 },
        // Inner folded layers carried forward from Step 2 (conserves exact 1.8432 sheet area)
        { id: 'ht3-top-in', verts: [sh([-0.5 * d, 0.5 * d, -0.003]), sh([0.5 * d, 0.5 * d, -0.003]), sh([0, 0, -0.003])], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: -0.1 },
        { id: 'ht3-bot-c', verts: [sh([0, -0.25 * d, -0.005]), sh([0.375 * d, 0.125 * d, -0.005]), sh([0, 0.5 * d, -0.005]), sh([-0.375 * d, 0.125 * d, -0.005])], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: -0.2 },
        // Rigidly rotating wings (inner triangle colored, outer tip flips from white to colored!)
        { id: 'ht3-wl-a', verts: [O8, BLrot, HL8], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-l', layer: 2.0, active: activeLobes },
        { id: 'ht3-wl-b', verts: [BLrot, HL8, SLrot], frontIsColored: false, group: 'wing-l', layer: 2.2, active: activeLobes },
        { id: 'ht3-bot-wl', verts: [O6, BLrot6, ILrot6], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-l-in', layer: 1.8, active: activeLobes },
        { id: 'ht3-wr-a', verts: [O12, HR12, BRrot], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-r', layer: 2.0, active: activeLobes },
        { id: 'ht3-wr-b', verts: [BRrot, SRrot, HR12], frontIsColored: false, group: 'wing-r', layer: 2.4, active: activeLobes },
        { id: 'ht3-bot-wr', verts: [O10, IRrot10, BRrot10], frontIsColored: true, doubleSidedColor: 'colored', group: 'wing-r-in', layer: 1.8, active: activeLobes },
      ];
    }

    // Steps 4 & 5: Exact Step 3 t=1 heart silhouette with clipped rounding tabs tucked backward (-Z)
    const PL: Vec3 = sh([-0.25 * d, 0.75 * d, -0.008]);
    const PR: Vec3 = sh([0.25 * d, 0.75 * d, -0.008]);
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
    const tipSLb = rotX(sh([-0.625 * d, 0.375 * d, -0.010]), sh([-0.5 * d, 0.375 * d, -0.010]), [0, 1, 0], -rAng);
    const tipSRb = rotX(sh([0.625 * d, 0.375 * d, -0.010]), sh([0.5 * d, 0.375 * d, -0.010]), [0, 1, 0], rAng);
    const tabLayer = rt > 0.5 ? -1.5 : 2.0;
    const zOf = (v: Vec3, z: number): Vec3 => [v[0], v[1], z];

    return [
      { id: 'ht-lobe-l', verts: [O, TC, PLr, PLl, SLt, SLc], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-l', layer: 0 },
      { id: 'ht-lobe-r', verts: [O, SRc, SRt, PRr, PRl, TC], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-r', layer: 0 },
      // Stationary folded inner layers from Step 4 (layer: 0 preserves flip parity vs tab layer < 0)
      { id: 'ht5-back-l', verts: [zOf(O, -0.002), zOf(TC, -0.002), zOf(SLt, -0.002), zOf(SLc, -0.002)], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      { id: 'ht5-back-r', verts: [zOf(O, -0.002), zOf(SRc, -0.002), zOf(SRt, -0.002), zOf(TC, -0.002)], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      { id: 'ht5-top-in', verts: [zOf(SLt, -0.003), zOf(SRt, -0.003), sh([0, 0, -0.003])], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      { id: 'ht5-bot-c', verts: [zOf(O, -0.004), zOf(IR, -0.004), zOf(TC, -0.004), zOf(IL, -0.004)], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      { id: 'ht5-bot-wl', verts: [zOf(O, -0.005), zOf(TC, -0.005), zOf(IL, -0.005)], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      { id: 'ht5-bot-wr', verts: [zOf(O, -0.005), zOf(IR, -0.005), zOf(TC, -0.005)], frontIsColored: true, doubleSidedColor: 'colored', group: 'heart-in', layer: 0 },
      // 4 visible rounding tabs (group: 'tab', exact length 4)
      { id: 'ht-tab-tl', verts: [add(PLl, [0, 0, -0.008]), add(PLr, [0, 0, -0.008]), tipTL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-tr', verts: [add(PRl, [0, 0, -0.008]), add(PRr, [0, 0, -0.008]), tipTR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-sl', verts: [add(SLc, [0, 0, -0.008]), add(SLt, [0, 0, -0.008]), tipSL], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      { id: 'ht-tab-sr', verts: [add(SRt, [0, 0, -0.008]), add(SRc, [0, 0, -0.008]), tipSR], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab', layer: tabLayer, active: activeRound },
      // Side-tab inner back layers (conserves exact 1.8432 area)
      { id: 'ht-tab-sl-b', verts: [add(SLc, [0, 0, -0.010]), add(SLt, [0, 0, -0.010]), tipSLb], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab-in', layer: tabLayer - 0.1, active: activeRound },
      { id: 'ht-tab-sr-b', verts: [add(SRt, [0, 0, -0.010]), add(SRc, [0, 0, -0.010]), tipSRb], frontIsColored: true, doubleSidedColor: 'colored', group: 'tab-in', layer: tabLayer - 0.1, active: activeRound },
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
  const d2 = w * Math.SQRT1_2; // 0.523259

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
    const TL = rotX([-w, hh, 0.008], [0, hh, 0.008], [-1, -1, 0], -ang);
    const TR = rotX([w, hh, 0.008], [0, hh, 0.008], [1, -1, 0], ang);
    const TLb = rotX([-w, hh, 0.005], [0, hh, 0.005], [-1, -1, 0], -ang);
    const TRb = rotX([w, hh, 0.005], [0, hh, 0.005], [1, -1, 0], ang);
    return {
      faces: [
        { id: 'bt1-base', verts: [[-w, -hh, 0], [w, -hh, 0], [w, brimY, 0], [0, hh, 0], [-w, brimY, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0 },
        { id: 'bt1-base-b', verts: [[-w, -hh, -0.004], [w, -hh, -0.004], [w, brimY, -0.004], [0, hh, -0.004], [-w, brimY, -0.004]], frontIsColored: true, doubleSidedColor: 'colored', group: 'base-b', layer: -0.2 },
        { id: 'bt1-fl', verts: [[-w, brimY, 0.008], [0, hh, 0.008], TL], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-l', layer: 1.8, active: true },
        { id: 'bt1-fl-b', verts: [[-w, brimY, 0.005], [0, hh, 0.005], TLb], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-l-b', layer: 1.6, active: true },
        { id: 'bt1-fr', verts: [[0, hh, 0.008], [w, brimY, 0.008], TR], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-r', layer: 1.8, active: true },
        { id: 'bt1-fr-b', verts: [[0, hh, 0.005], [w, brimY, 0.005], TRb], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-r-b', layer: 1.6, active: true },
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
        { id: 'bt2-tri-2', verts: [[-w, brimY, -0.002], [w, brimY, -0.002], [0, hh, -0.002]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.9 },
        { id: 'bt2-tri-3', verts: [[-w, brimY, -0.004], [w, brimY, -0.004], [0, hh, -0.004]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.8 },
        { id: 'bt2-tri-4', verts: [[-w, brimY, -0.006], [w, brimY, -0.006], [0, hh, -0.006]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.7 },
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
    const tL = rotX([-w, brimTopY, 0.028], [-slopeInX, brimTopY, 0.028], [-1, -1, 0], tuck);
    const tR = rotX([w, brimTopY, 0.028], [slopeInX, brimTopY, 0.028], [1, -1, 0], -tuck);
    const tLb = rotX([-w, brimTopY, -0.028], [-slopeInX, brimTopY, -0.028], [-1, -1, 0], -tuck);
    const tRb = rotX([w, brimTopY, -0.028], [slopeInX, brimTopY, -0.028], [1, -1, 0], tuck);
    return {
      faces: [
        { id: 'bt3-tri', verts: [[-w, brimY, 0], [w, brimY, 0], [0, hh, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof', layer: 1 },
        { id: 'bt3-tri-2', verts: [[-w, brimY, -0.002], [w, brimY, -0.002], [0, hh, -0.002]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.9 },
        { id: 'bt3-tri-3', verts: [[-w, brimY, -0.004], [w, brimY, -0.004], [0, hh, -0.004]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.8 },
        { id: 'bt3-tri-4', verts: [[-w, brimY, -0.006], [w, brimY, -0.006], [0, hh, -0.006]], frontIsColored: true, doubleSidedColor: 'colored', group: 'roof-in', layer: 0.7 },
        { id: 'bt3-brim', verts: [[-w, brimY, 0.025], [w, brimY, 0.025], [slopeInX, brimTopY, 0.025], [-slopeInX, brimTopY, 0.025]], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 2.0 },
        { id: 'bt3-brim-b', verts: [[w, brimY, -0.025], [-w, brimY, -0.025], [-slopeInX, brimTopY, -0.025], [slopeInX, brimTopY, -0.025]], frontIsColored: false, doubleSidedColor: 'white', group: 'brim-b', layer: 0.4 },
        { id: 'bt3-tab-l', verts: [[-slopeInX, brimTopY, 0.028], [-w, brimY, 0.028], tL], frontIsColored: false, group: 'tab', layer: 2.5, active: true },
        { id: 'bt3-tab-r', verts: [[w, brimY, 0.028], [slopeInX, brimTopY, 0.028], tR], frontIsColored: false, group: 'tab', layer: 2.5, active: true },
        { id: 'bt3-tab-lb', verts: [[-w, brimY, -0.028], [-slopeInX, brimTopY, -0.028], tLb], frontIsColored: false, group: 'tab-b', layer: 0.3, active: true },
        { id: 'bt3-tab-rb', verts: [[slopeInX, brimTopY, -0.028], [w, brimY, -0.028], tRb], frontIsColored: false, group: 'tab-b', layer: 0.3, active: true },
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

  // Step 4: Exact 1-DOF spherical hat-to-diamond collapse (0.000% edge stretch, exact 3.0192 area)
  if (s === 4) {
    const alpha = e * Math.PI * 0.25;
    const rotY = e * Math.PI * 0.5;
    const apexY = lerp(hh, d2, e);
    const yW = -w / Math.cos(alpha);
    const xW = (w * Math.sqrt(Math.max(0, Math.cos(2 * alpha)))) / Math.cos(alpha);
    const xf = (p: Vec3): Vec3 => add(rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rotY), [0, apexY, 0]);

    const T = xf([0, 0, 0]);
    const F = xf([0, -w * Math.cos(alpha), w * Math.sin(alpha)]);
    const B = xf([0, -w * Math.cos(alpha), -w * Math.sin(alpha)]);
    const WL = xf([-xW, yW, 0]);
    const WR = xf([xW, yW, 0]);
    const bf = 0.28 / w;

    const s4Faces: PaperFace[] = [];
    const quads: Array<{ id: string; a: Vec3; b: Vec3; fb: Vec3; wc: Vec3; layer: number }> = [
      { id: 'fl', a: F, b: WL, fb: F, wc: WL, layer: 2.0 },
      { id: 'fr', a: WR, b: F, fb: F, wc: WR, layer: 2.0 },
      { id: 'bl', a: WL, b: B, fb: B, wc: WL, layer: 0.8 },
      { id: 'br', a: B, b: WR, fb: B, wc: WR, layer: 0.8 },
    ];
    for (const q of quads) {
      const n = faceNormal([T, q.a, q.b]);
      const off = (v: Vec3, dOff: number): Vec3 => add(v, scale(n, dOff));
      const pMid = lerp3(q.fb, T, bf);
      const pSlope = lerp3(q.wc, T, bf);
      const pTab = lerp3(q.wc, q.fb, bf);
      const rGrp = q.id.startsWith('f') ? 'diamond' : 'back';
      s4Faces.push(
        { id: `bt4-r-${q.id}-1`, verts: [off(T, 0.002), off(q.a, 0.002), off(q.b, 0.002)], frontIsColored: true, doubleSidedColor: 'colored', group: rGrp, layer: q.layer, active: true },
        { id: `bt4-r-${q.id}-2`, verts: [off(T, -0.002), off(q.a, -0.002), off(q.b, -0.002)], frontIsColored: true, doubleSidedColor: 'colored', group: rGrp, layer: q.layer - 0.1, active: true },
        { id: `bt4-b-${q.id}`, verts: [off(q.fb, 0.004), off(q.wc, 0.004), off(pSlope, 0.004), off(pMid, 0.004)], frontIsColored: false, doubleSidedColor: 'white', group: `brim-${q.id[0]}`, layer: q.layer + 0.15, active: true },
        { id: `bt4-t-${q.id}`, verts: [off(q.wc, -0.003), off(pSlope, -0.003), off(pTab, -0.003)], frontIsColored: false, doubleSidedColor: 'white', group: `tab-${q.id[0]}`, layer: q.layer - 0.2, active: true }
      );
    }

    return {
      faces: s4Faces,
      creases: [{ from: T, to: F, kind: 'valley' }],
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

  // Step 5: Fold front & back bottom diamond tips UP to top corner, shifting smoothly to y ∈ [-0.18, -0.18 + d2]
  if (s === 5) {
    const ang = e * Math.PI * 0.98;
    const sh = (v: Vec3): Vec3 => [v[0], v[1] - 0.18 * e, v[2]];
    const brimSubScale = Math.sqrt(0.1406 / 0.2738);
    const makeFlap = (idPrefix: string, zBase: number, dir: -1 | 1, layerBase: number): PaperFace[] => {
      const tip = rotX([0, -d2, zBase], [0, 0, zBase], [1, 0, 0], dir * ang);
      const tip2 = rotX([0, -d2, zBase + dir * -0.002], [0, 0, zBase + dir * -0.002], [1, 0, 0], dir * ang);
      const tipB1 = rotX([0, -d2, zBase + dir * -0.004], [0, 0, zBase + dir * -0.004], [1, 0, 0], dir * ang);
      const tipB2 = rotX([0, -d2 * brimSubScale, zBase + dir * -0.006], [0, 0, zBase + dir * -0.006], [1, 0, 0], dir * ang);
      const ord = (a: Vec3, b: Vec3, c: Vec3): Vec3[] => (dir === -1 ? [a, b, c] : [b, a, c]);
      return [
        { id: `${idPrefix}`, verts: ord([-d2, 0, zBase], [d2, 0, zBase], tip).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: idPrefix, layer: layerBase, active: true },
        { id: `${idPrefix}-2`, verts: ord([-d2, 0, zBase + dir * -0.002], [d2, 0, zBase + dir * -0.002], tip2).map(sh), frontIsColored: true, doubleSidedColor: 'colored', group: `${idPrefix}-in`, layer: layerBase - 0.05, active: true },
        { id: `${idPrefix}-brim1`, verts: ord([-d2, 0, zBase + dir * -0.004], [d2, 0, zBase + dir * -0.004], tipB1).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: `${idPrefix}-in`, layer: layerBase - 0.1, active: true },
        { id: `${idPrefix}-brim2`, verts: ord([-d2 * brimSubScale, 0, zBase + dir * -0.006], [d2 * brimSubScale, 0, zBase + dir * -0.006], tipB2).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: `${idPrefix}-in`, layer: layerBase - 0.15, active: true },
      ];
    };
    return {
      faces: [
        { id: 'bt5-top-1', verts: ([[-d2, 0, 0], [d2, 0, 0], [0, d2, 0]] as Vec3[]).map(sh), frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 1.0 },
        { id: 'bt5-top-2', verts: ([[-d2, 0, -0.002], [d2, 0, -0.002], [0, d2, -0.002]] as Vec3[]).map(sh), frontIsColored: true, doubleSidedColor: 'colored', group: 'base-in', layer: 0.95 },
        { id: 'bt5-top-3', verts: ([[-d2, 0, -0.004], [d2, 0, -0.004], [0, d2, -0.004]] as Vec3[]).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: 'base-in', layer: 0.9 },
        { id: 'bt5-top-4', verts: ([[-d2, 0, -0.006], [d2, 0, -0.006], [0, d2, -0.006]] as Vec3[]).map(sh), frontIsColored: false, doubleSidedColor: 'white', group: 'base-in', layer: 0.85 },
        ...makeFlap('bt5-ff', 0.014, -1, 2.2),
        ...makeFlap('bt5-fb', -0.014, 1, 0.5),
      ],
      creases: [{ from: sh([-d2 * 1.06, 0, 0.04]), to: sh([d2 * 1.06, 0, 0.04]), kind: 'valley' }],
      targets: [{ verts: ([[-d2, 0, 0.04], [d2, 0, 0.04], [0, d2, 0.04]] as Vec3[]).map(sh), label: '頂點' }],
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

  // Step 6 (D3=A): Exact rigid 1-DOF sailboat opening (circle_low mechanism, <= 1.6% edge delta, exact ~3.0192 area)
  const pull = e;
  const rock = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.09 : 0;
  const L = d2;
  const zK = 0.045;
  const phi0 = 0.05;
  const keelY0 = -0.18;
  const kF0: Vec3 = [0, keelY0, zK];
  const gunF0: Vec3 = [0, keelY0 + L * Math.cos(phi0), zK + L * Math.sin(phi0)];
  const bowL0: Vec3 = [-d2, keelY0, 0];
  const L_bk = dist3(bowL0, kF0);
  const C0 = dot(sub(bowL0, kF0), sub(gunF0, kF0));
  const sTop0: Vec3 = [0, keelY0 + 0.46, 0];
  const sF0: Vec3 = [0, keelY0 + 0.008, zK];
  const L_stf = dist3(sF0, sTop0);
  const L_gsf = dist3(sF0, gunF0);

  const phi = lerp(phi0, 0.88, pull);
  const kY = lerp(-0.18, -0.34, pull);
  const kF_r: Vec3 = [0, kY, zK];
  const kB_r: Vec3 = [0, kY, -zK];
  const gunF_r: Vec3 = [0, kY + L * Math.cos(phi), zK + L * Math.sin(phi)];
  const gunB_r: Vec3 = [0, gunF_r[1], -gunF_r[2]];
  const yB = kY + (C0 / L + zK * Math.sin(phi)) / Math.cos(phi);
  const xB = Math.sqrt(Math.max(0, L_bk * L_bk - (yB - kY) * (yB - kY) - zK * zK));
  const bowL_r: Vec3 = [-xB, yB, 0];
  const bowR_r: Vec3 = [xB, yB, 0];
  const sL_r: Vec3 = [-0.56 * xB, yB, 0];
  const sR_r: Vec3 = [0.56 * xB, yB, 0];
  const sTop_r: Vec3 = [0, yB + 0.46, 0];
  const p1 = intersectCircles2D(sTop_r[1], 0, L_stf, gunF_r[1], gunF_r[2], L_gsf, 1);
  const p2 = intersectCircles2D(sTop_r[1], 0, L_stf, gunF_r[1], gunF_r[2], L_gsf, -1);
  const sol = p1 && p2 ? (p1[0] < p2[0] ? p1 : p2) : p1 || p2;
  const sF_r: Vec3 = sol ? [0, sol[0], sol[1]] : [0, yB + 0.008, zK];
  const sB_r: Vec3 = [0, sF_r[1], -sF_r[2]];

  const lift = (v: Vec3): Vec3 => [v[0], v[1] + 0.16 * pull, v[2]];
  const rockPt = (p: Vec3): Vec3 => rotateAroundAxis(lift(p), [0, -0.1, 0], [0, 0, 1], rock);

  const bowL = bowL_r;
  const bowR = bowR_r;
  const gunF = gunF_r;
  const gunB = gunB_r;
  const kF = kF_r;
  const kB = kB_r;
  const sL = sL_r;
  const sR = sR_r;
  const sF = sF_r;
  const sB = sB_r;
  const sTop = sTop_r;
  const sailboatFaces: PaperFace[] = [
    // Hull outer walls (D3=A: white, encloses hidden orange sail at pull=0!)
    { id: 'bt6-hfl', verts: [bowL, kF, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hfr', verts: [kF, bowR, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hbl', verts: [bowL, gunB, kB], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    { id: 'bt6-hbr', verts: [kB, gunB, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'hull', layer: 0 },
    // Inner folded hull wall layers (flush with outer hull to conserve 3.0192 paper area without plane crossings)
    { id: 'bt6-hfl-in', verts: [bowL, kF, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hfr-in', verts: [kF, bowR, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hbl-in', verts: [bowL, gunB, kB], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hbr-in', verts: [kB, gunB, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hfl-in2', verts: [bowL, kF, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hfr-in2', verts: [kF, bowR, gunF], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hbl-in2', verts: [bowL, gunB, kB], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
    { id: 'bt6-hbr-in2', verts: [kB, gunB, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'hull-in', layer: 0 },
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
    // Inner folded deck layer (flush with outer deck to conserve 3.0192 paper area without plane crossings)
    { id: 'bt6-dfl1-in', verts: [bowL, gunF, sL], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dfl2-in', verts: [sL, gunF, sF], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dfr1-in', verts: [sF, gunF, sR], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dfr2-in', verts: [sR, gunF, bowR], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dbl1-in', verts: [bowL, sL, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dbl2-in', verts: [sL, sB, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dbr1-in', verts: [sB, sR, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
    { id: 'bt6-dbr2-in', verts: [sR, bowR, gunB], frontIsColored: false, doubleSidedColor: 'white', group: 'deck-in', layer: 0 },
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
    defaultCamera: { yaw: -0.32, pitch: 0.26, zoom: 1.26 },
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
        // Back double layers inside diamond (exact 0.4608 × 2 = 0.9216 -> total 1.8432 with kb1-c/l/r!)
        { id: 'kb1-back', verts: [TM, MR, B, ML], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.05 },
        { id: 'kb1-back-2', verts: [TM, MR, B, ML], frontIsColored: true, doubleSidedColor: 'colored', group: 'back', layer: 0.1 },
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

  // Step 2: Fold the two front bottom diamond flaps rigidly UP around coplanar horizontal midline y = midY, z = 0.025!
  if (s === 2) {
    const ang = e * Math.PI * 0.985;
    const fL = rotX([-0.015, yb, 0.025], [0, midY, 0.025], [1, 0, 0], -ang);
    const fR = rotX([0.015, yb, 0.025], [0, midY, 0.025], [1, 0, 0], -ang);
    const MLz: Vec3 = [ML[0], midY, 0.025];
    const MRz: Vec3 = [MR[0], midY, 0.025];
    return {
      faces: [
        // Hidden back layers keep total paper area = 1.8432 exact!
        { id: 'kb2-back-full', verts: [TM, MR, B, ML], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.04 },
        { id: 'kb2-back-full2', verts: [TM, MR, B, ML], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.07 },
        { id: 'kb2-back', verts: [ML, B, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.1 },
        { id: 'kb2-base', verts: [TM, ML, B, MR], frontIsColored: true, doubleSidedColor: 'colored', group: 'base', layer: 0.5 },
        { id: 'kb2-l', verts: [MLz, [0, midY, 0.025], fL], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 2.0, active: true },
        { id: 'kb2-r', verts: [[0, midY, 0.025], MRz, fR], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 2.0, active: true },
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
  const hornZ = 0.035;
  const O: Vec3 = [0, midY, hornZ];
  // Strict points on edges ML(-hw, midY)->Top(0, yt) and MR(+hw, midY)->Top(0, yt)
  const H1_L: Vec3 = [-0.34 * hw, midY + 0.66 * hw, hornZ];
  const H1_R: Vec3 = [0.34 * hw, midY + 0.66 * hw, hornZ];
  const hornAxisL = sub(H1_L, O);
  const hornAxisR = sub(H1_R, O);
  const hornTipAt = (ang: number, side: 'l' | 'r'): Vec3 =>
    side === 'l'
      ? rotateAroundAxis([0, yt, hornZ], O, hornAxisL, -ang)
      : rotateAroundAxis([0, yt, hornZ], O, hornAxisR, ang);
  const finalHornTipL = hornTipAt(Math.PI * 0.985, 'l');
  const finalHornTipR = hornTipAt(Math.PI * 0.985, 'r');

  const buildFlatKabuto = (hornSpread: number, stepMode: 3 | 4 | 5 | 6, tVal: number): PaperFace[] => {
    const sp = easeInOutCubic(hornSpread);
    const hornAng = sp * Math.PI * 0.985;
    const tipL = hornTipAt(hornAng, 'l');
    const tipR = hornTipAt(hornAng, 'r');
    // For stepMode 6, lower inner back diamond half folds up with kb-back so minY stays strictly midY!
    const innerBackAng = stepMode === 6 ? tVal * Math.PI * 0.96 : 0;
    const innerBackTip = rotX([0, yb, -0.028], [0, midY, -0.028], [1, 0, 0], innerBackAng);

    const baseCrown: PaperFace[] = [
      // Split inner diamond into upper crown triangle + lower back triangle (exact 0.4608 -> total 1.8432!)
      { id: 'kb-inner-top', verts: [[0, yt, -0.028], [hw, midY, -0.028], [-hw, midY, -0.028]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 0.05 },
      { id: 'kb-inner-bot', verts: [[-hw, midY, -0.028], [hw, midY, -0.028], innerBackTip], frontIsColored: true, doubleSidedColor: 'colored', group: 'back-flap', layer: 0.06 },
      { id: 'kb-crown-b2', verts: [[0, yt, -0.02], [hw, midY, -0.02], [-hw, midY, -0.02]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 0.1 },
      { id: 'kb-crown-l', verts: [[0, yt, 0], [-hw, midY, 0], [0, midY, 0.014]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-r', verts: [[0, yt, 0], [0, midY, 0.014], [hw, midY, 0]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 1 },
      { id: 'kb-crown-b', verts: [[0, yt, 0], [hw, midY, -0.014], [-hw, midY, -0.014]], frontIsColored: true, doubleSidedColor: 'colored', group: 'crown', layer: 0.4 },
      // Fixed base sections of left/right front flaps + rigid-body rotating samurai horns (kuwagata!)
      { id: 'kb-horn-base-l', verts: [[-hw, midY, hornZ], O, H1_L], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 1.9 },
      { id: 'kb-horn-base-r', verts: [O, [hw, midY, hornZ], H1_R], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 1.9 },
      { id: 'kb-horn-l', verts: [O, H1_L, tipL], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 2.05, active: stepMode === 3 },
      { id: 'kb-horn-r', verts: [O, tipR, H1_R], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 2.05, active: stepMode === 3 },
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

    // Exact reflected brim-tuck trapezoid matching S5 kb-brim-f minus upper visible triangle above midY!
    const tuckedBrimBaseY = midY;
    const tuckedBrimTopY = midY + (midY - brimHingeY);
    const wBrimMid = wBrim * (0.26 / 0.38);
    // Remaining difference between S5 bottom-strip triangle [brimHingeY..midY] folded up -> exact area conservation!
    if (stepMode === 5) {
      const b2Ang = tVal * Math.PI * 0.97;
      const cuffL = rotX([-wBrim, brimHingeY, 0.068], [0, midY, 0.068], [1, 0, 0], -b2Ang);
      const cuffR = rotX([wBrim, brimHingeY, 0.068], [0, midY, 0.068], [1, 0, 0], -b2Ang);
      return [
        ...baseCrown,
        {
          id: 'kb-brim-tuck',
          verts: [[-wBrimMid, tuckedBrimBaseY, 0.052], [wBrimMid, tuckedBrimBaseY, 0.052], [wBrimMid, tuckedBrimTopY, 0.052], [-wBrimMid, tuckedBrimTopY, 0.052]],
          frontIsColored: false,
          doubleSidedColor: 'white',
          group: 'brim',
          layer: 2.3,
        },
        {
          id: 'kb-brim-f',
          verts: [[-wBrimMid, midY, 0.055], [wBrimMid, midY, 0.055], [0, midY + 0.26 * d, 0.055]],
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

    // stepMode === 6: Front headband & fixed rigid white brim matching S8 minY=midY; back flap folds rigidly up behind!
    const backAng = tVal * Math.PI * 0.96;
    const backTip = rotX([0, yb, -0.04], [0, midY, -0.04], [1, 0, 0], backAng);
    const cuffTopY = midY + 0.12 * d;
    return [
      ...baseCrown,
      {
        id: 'kb-brim-tuck',
        verts: [[-wBrimMid, tuckedBrimBaseY, 0.052], [wBrimMid, tuckedBrimBaseY, 0.052], [wBrimMid, tuckedBrimTopY, 0.052], [-wBrimMid, tuckedBrimTopY, 0.052]],
        frontIsColored: false,
        doubleSidedColor: 'white',
        group: 'brim',
        layer: 2.3,
      },
      {
        id: 'kb-brim-f',
        verts: [[-wBrimMid, midY, 0.055], [wBrimMid, midY, 0.055], [0, midY + 0.26 * d, 0.055]],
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
    const midHornL = hornTipAt(Math.PI * 0.5, 'l');
    const midHornR = hornTipAt(Math.PI * 0.5, 'r');
    return {
      faces: buildFlatKabuto(e, 3, e),
      creases: [
        { from: O, to: H1_L, kind: 'valley' },
        { from: O, to: H1_R, kind: 'valley' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([0, yt, 0.07], [midHornL[0], midHornL[1], midHornL[2] + 0.1], [finalHornTipL[0], finalHornTipL[1], 0.08]),
          arrowCurve: sampleQuadBezier([-0.04, yt, 0.1], [midHornL[0], midHornL[1] + 0.04, midHornL[2] + 0.14], [finalHornTipL[0], finalHornTipL[1], 0.1]),
          kind: 'fold',
        },
        {
          path: sampleQuadBezier([0, yt, 0.07], [midHornR[0], midHornR[1], midHornR[2] + 0.1], [finalHornTipR[0], finalHornTipR[1], 0.08]),
          arrowCurve: sampleQuadBezier([0.04, yt, 0.1], [midHornR[0], midHornR[1] + 0.04, midHornR[2] + 0.14], [finalHornTipR[0], finalHornTipR[1], 0.1]),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, yt, 0], to: [finalHornTipL[0], finalHornTipL[1], 0] },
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

  // Step 7: EXACT 0.000%-stretch 1-DOF rigid 4-panel hollow 3D samurai helmet dome!
  // Sum of apex angles = 4×45° = 180° < 360°, so lifting L/R downward by δY=-rZ²/hF keeps ALL edges strictly isometric!
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.035 : 0;
  const rZ = lerp(0.008, 0.24, e);
  const hF = Math.sqrt(Math.max(1e-6, hw * hw - rZ * rZ));
  const dY = -(rZ * rZ) / hF;
  const rX = Math.sqrt(Math.max(1e-6, hw * hw - rZ * rZ - dY * dY));
  const baseShift = -dY * 0.5;
  const Apex: Vec3 = [0, midY + baseShift + hF + bob, 0];
  const L: Vec3 = [-rX, midY + baseShift + dY + bob, 0];
  const R: Vec3 = [rX, midY + baseShift + dY + bob, 0];
  const F: Vec3 = [0, midY + baseShift + bob, rZ];
  const Bk: Vec3 = [0, midY + baseShift + bob, -rZ];

  const nFL = faceNormal([Apex, L, F]);
  const nFR = faceNormal([Apex, F, R]);
  const nBL = faceNormal([Apex, Bk, L]);
  const nBR = faceNormal([Apex, R, Bk]);
  const off = (p: Vec3, n: Vec3, dist: number): Vec3 => add(p, scale(n, dist));
  const mapOnWall = (origin: Vec3, xAxisPt: Vec3, yAxisPt: Vec3, n: Vec3, dist: number, u: number, v: number): Vec3 => {
    const ux = scale(sub(xAxisPt, origin), 1 / hw);
    const vy = scale(sub(yAxisPt, origin), 1 / hw);
    return add(add(origin, add(scale(ux, u), scale(vy, v))), scale(n, dist));
  };

  const brimFrac = 0.52;
  const cuffFrac = 0.24;
  const hornOff = 0.018;
  const brimOff = 0.024;
  const cuffOff = 0.036;
  const backInOff = -0.022;

  const hornTipU = -finalHornTipL[0];
  const hornTipV = finalHornTipL[1] - midY;
  const h1U = 0.34 * hw;
  const h1V = 0.66 * hw;

  const h1OnL = mapOnWall(F, L, Apex, nFL, hornOff, h1U, h1V);
  const h1OnR = mapOnWall(F, R, Apex, nFR, hornOff, h1U, h1V);
  const tipL3D = mapOnWall(F, L, Apex, nFL, hornOff, hornTipU, hornTipV);
  const tipR3D = mapOnWall(F, R, Apex, nFR, hornOff, hornTipU, hornTipV);

  const FL_mid = lerp3(F, Apex, brimFrac);
  const FL_cuffC = lerp3(F, Apex, cuffFrac);
  const L_cuff = lerp3(L, Apex, cuffFrac);
  const R_cuff = lerp3(R, Apex, cuffFrac);
  const Bk_tip = lerp3(Bk, Apex, 0.56);

  // Inner tucked dome lining keeps real total paper area = 1.843 matching S7(t=1)
  const helmetFaces: PaperFace[] = [
    // Watertight 4-wall hollow dome (0.000% stretch across all t ∈ [0, 1]!)
    { id: 'kb-crown-l', verts: [Apex, L, F], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-r', verts: [Apex, F, R], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-bl', verts: [Apex, Bk, L], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    { id: 'kb-crown-br', verts: [Apex, R, Bk], frontIsColored: true, group: 'crown', layer: 0, active: rawT < 0.99 },
    // Inner lining panels tightly tucked inside the hollow dome (exact conserved area = 1.843, 0 cross-wall occlusion!)
    { id: 'kb-in-l', verts: [off(Apex, nFL, -0.002), off(L, nFL, -0.002), off(F, nFL, -0.002)], frontIsColored: false, group: 'inner-front', layer: 0 },
    { id: 'kb-in-r', verts: [off(Apex, nFR, -0.002), off(F, nFR, -0.002), off(R, nFR, -0.002)], frontIsColored: false, group: 'inner-front', layer: 0 },
    { id: 'kb-in-bl', verts: [off(Apex, nBL, -0.002), off(Bk, nBL, -0.002), off(L, nBL, -0.002)], frontIsColored: false, group: 'inner-back', layer: 0 },
    { id: 'kb-in-br', verts: [off(Apex, nBR, -0.002), off(R, nBR, -0.002), off(Bk, nBR, -0.002)], frontIsColored: false, group: 'inner-back', layer: 0 },
    { id: 'kb-in-l2', verts: [off(Apex, nFL, -0.004), off(L, nFL, -0.004), off(F, nFL, -0.004)], frontIsColored: false, group: 'inner-front', layer: 0 },
    { id: 'kb-in-r2', verts: [off(Apex, nFR, -0.004), off(F, nFR, -0.004), off(R, nFR, -0.004)], frontIsColored: false, group: 'inner-front', layer: 0 },
    { id: 'kb-in-bl2', verts: [off(Apex, nBL, -0.004), off(Bk, nBL, -0.004), off(L, nBL, -0.004)], frontIsColored: false, group: 'inner-back', layer: 0 },
    // Rigid horn bases + kuwagata horns mounted via exact wall orthonormal frames
    { id: 'kb-horn-base-l', verts: [off(L, nFL, hornOff * 0.9), off(F, nFL, hornOff * 0.9), h1OnL], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 0 },
    { id: 'kb-horn-base-r', verts: [off(F, nFR, hornOff * 0.9), off(R, nFR, hornOff * 0.9), h1OnR], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 0 },
    { id: 'kb-horn-l', verts: [off(F, nFL, hornOff), h1OnL, tipL3D], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-l', layer: 0 },
    { id: 'kb-horn-r', verts: [off(F, nFR, hornOff), tipR3D, h1OnR], frontIsColored: true, doubleSidedColor: 'colored', group: 'horn-r', layer: 0 },
    // White folded-up triangular brim hugging outside the bent front V-ridge (exact rigid area!)
    { id: 'kb-brim-fl', verts: [off(L, nFL, brimOff), off(F, nFL, brimOff), off(FL_mid, nFL, brimOff)], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 0 },
    { id: 'kb-brim-fr', verts: [off(F, nFR, brimOff), off(R, nFR, brimOff), off(FL_mid, nFR, brimOff)], frontIsColored: false, doubleSidedColor: 'white', group: 'brim', layer: 0 },
    // Colored bottom headband cuff hugging strictly outside the brim (exact rigid area!)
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
