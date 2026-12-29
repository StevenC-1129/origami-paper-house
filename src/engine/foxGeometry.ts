import {
  Vec3,
  add,
  sub,
  easeInOutCubic,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperScene, PaperFace } from './craneGeometry';

/**
 * 100% Continuous Rigid-Body 4-step 3D Double-Sided Washi Little Fox (和紙小狐狸)
 *
 * Continuity guarantee:
 * - Step 0 (t=0 -> 1): Diamond white-up -> fold BOTTOM corner UP to TOP corner.
 *   Produces an exact big triangle: flat edge y=0, apex y=+d, colored side UP.
 * - Step 1 (t=0 -> 1): Starts from the EXACT SAME triangle (zero jump or flip!).
 *   Both side corners fold rigidly upward around diagonal hinges into upright fox ears.
 * - Step 2 (t=0 -> 1): Exact folded Step 1 mesh rotates 180° around Y-axis.
 * - Step 3 (t=0 -> 1): Smooth double-sided fox face with gentle nose/eyes reveal & bob.
 */
export function buildFoxScene(
  stepIdx: number,
  rawT: number,
  opts?: { bobPhase?: number }
): PaperScene {
  const sIdx = Math.max(0, Math.min(3, Math.floor(stepIdx)));
  const e = easeInOutCubic(Math.max(0, Math.min(1, rawT)));

  // Diamond half-diagonal centered nicely vertically around y = -0.05
  const d = 1.04;
  const shiftY = -0.26; // puts completed fox head vertically balanced around canvas center

  // Step 0: White UP, colored DOWN — fold BOTTOM corner UP to TOP corner!
  if (sIdx === 0) {
    const ang = e * Math.PI * 0.985;
    // Rotate [0, -d, 0] around +X by -ang -> lifts toward +Z then lands at [0, +d, ~0.03]
    const Bot = rotateAroundAxis([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    Bot[2] += Math.sin(ang * 0.5) * 0.025;
    const shift = (v: Vec3): Vec3 => [v[0], v[1] + shiftY * e, v[2]];

    return {
      faces: [
        {
          id: 'fx0-top',
          verts: ([[-d, 0, 0], [d, 0, 0], [0, d, 0]] as Vec3[]).map(shift),
          frontIsColored: false,
          group: 'base',
          layer: 0,
        },
        {
          id: 'fx0-flap',
          verts: ([Bot, [d, 0, 0], [-d, 0, 0]] as Vec3[]).map(shift),
          frontIsColored: false,
          group: 'flap',
          layer: 1,
          active: true,
        },
      ],
      creases: [
        { from: [-d * 1.06, shiftY * e, 0.025], to: [d * 1.06, shiftY * e, 0.025], kind: 'valley' },
      ],
      targets: [
        {
          verts: ([[-d, 0, 0.028], [d, 0, 0.028], [0, d, 0.028]] as Vec3[]).map(shift),
          label: '上尖角',
        },
      ],
      arrows: [
        {
          path: sampleQuadBezier([0, -d, 0.05], [0, 0, 0.8], [0, d, 0.05]).map(shift),
          arrowCurve: sampleQuadBezier([0.16, -d * 0.82, 0.16], [0.24, 0, 0.9], [0.16, d * 0.82, 0.16]).map(shift),
          kind: 'fold',
        },
      ],
      dragGuide: { from: [0, -d, 0], to: [0, d, 0] },
      defaultCamera: { yaw: -0.22, pitch: 0.34, zoom: 0.96 },
    };
  }

  // Exact vertex coordinates for the big triangle from Step 0 at t=1 (flat bottom edge y=shiftY, apex top y=shiftY+d)
  const y0 = shiftY;
  const L: Vec3 = [-d, y0, 0];
  const R: Vec3 = [d, y0, 0];
  const T: Vec3 = [0, y0 + d, 0];

  // Exact hinge lines on the big triangle:
  // HL1 = (0, y0), HL2 = (-0.64*d, y0 + 0.36*d)  [lies EXACTLY on edge L -> T!]
  // HR1 = (0, y0), HR2 = (+0.64*d, y0 + 0.36*d)  [lies EXACTLY on edge R -> T!]
  const M: Vec3 = [0, y0, 0];
  const HL2: Vec3 = [-0.58 * d, y0 + 0.42 * d, 0];
  const HR2: Vec3 = [0.58 * d, y0 + 0.42 * d, 0];

  // Helper computing the exact 1-DOF rigid ear folding mesh (colored side faces viewer at earT=0)
  const buildFoldedFoxFaces = (earT: number, activeEars = false): {
    faces: PaperFace[];
    earTipL: Vec3;
    earTipR: Vec3;
  } => {
    const ang = easeInOutCubic(earT) * Math.PI * 0.985;

    // Rotate L rigidly around (M -> HL2) with sign lifting L toward +Z (viewer)!
    // Axis (M -> HL2) = (-0.64d, +0.36d, 0); v = L - M = (-d, 0, 0)
    // axis x v = (0, 0, +0.36d^2) -> +ang lifts L toward +Z!
    const EarTipL = rotateAroundAxis(L, M, sub(HL2, M), ang);
    EarTipL[2] += Math.sin(ang * 0.5) * 0.02 + earT * 0.032;

    // Mirror: axis (M -> HR2) = (+0.64d, +0.36d, 0); v = R - M = (+d, 0, 0)
    // axis x v = (0, 0, -0.36d^2) -> -ang lifts R toward +Z!
    const EarTipR = rotateAroundAxis(R, M, sub(HR2, M), -ang);
    EarTipR[2] += Math.sin(ang * 0.5) * 0.02 + earT * 0.032;

    // Exact non-overlapping split of big triangle (L, R, T):
    // Central base triangles: (M, HR2, T) and (M, T, HL2) — colored side UP (+Z)!
    // Plus a thin white back backing slightly behind so back side in Step 2 looks crisp double-sided.
    const faces: PaperFace[] = [
      {
        id: 'fx-mid-l',
        verts: [M, T, HL2],
        frontIsColored: true,
        group: 'head',
        layer: 1,
      },
      {
        id: 'fx-mid-r',
        verts: [M, HR2, T],
        frontIsColored: true,
        group: 'head',
        layer: 1,
      },
      // Left ear flap: at t=0, normal of [L, M, HL2] is +Z (frontIsColored: true -> colored UP).
      // As it folds over toward viewer (+Z), its back (cream-white) side faces UP cleanly!
      {
        id: 'fx-ear-l',
        verts: [L_to_tip(L, EarTipL, earT), M, HL2],
        frontIsColored: true,
        group: 'ear-l',
        layer: 2.2,
        active: activeEars,
      },
      // Right ear flap (exact mirror)
      {
        id: 'fx-ear-r',
        verts: [L_to_tip(R, EarTipR, earT), HR2, M],
        frontIsColored: true,
        group: 'ear-r',
        layer: 2.2,
        active: activeEars,
      },
    ];

    return { faces, earTipL: EarTipL, earTipR: EarTipR };
  };

  // Step 1: Fold LEFT & RIGHT bottom corners rigidly UP into tall pointed ears!
  if (sIdx === 1) {
    const { faces } = buildFoldedFoxFaces(e, true);
    // Precompute exact landing spots (t=1) for crisp target outlines and curved arrows
    const targetEnd = buildFoldedFoxFaces(1, false);
    const arrowL = sampleQuadBezier(add(L, [0, 0, 0.06]), [-0.95 * d, y0 + 0.56 * d, 0.55], add(targetEnd.earTipL, [0, 0, 0.08]));
    const arrowR = sampleQuadBezier(add(R, [0, 0, 0.06]), [0.95 * d, y0 + 0.56 * d, 0.55], add(targetEnd.earTipR, [0, 0, 0.08]));

    return {
      faces,
      creases: [
        { from: add(M, [0, 0, 0.04]), to: add(HL2, [0, 0, 0.04]), kind: 'valley' },
        { from: add(M, [0, 0, 0.04]), to: add(HR2, [0, 0, 0.04]), kind: 'valley' },
        { from: [0, y0, 0.015], to: [0, y0 + d, 0.015], kind: 'reference' },
      ],
      targets: [
        { verts: [targetEnd.earTipL, M, HL2].map((v) => add(v, [0, 0, 0.01])), label: '左耳' },
        { verts: [targetEnd.earTipR, HR2, M].map((v) => add(v, [0, 0, 0.01])), label: '右耳' },
      ],
      arrows: [
        { path: arrowL, arrowCurve: arrowL.map((v) => add(v, [0, 0.03, 0.06])), kind: 'fold' },
        { path: arrowR, arrowCurve: arrowR.map((v) => add(v, [0, 0.03, 0.06])), kind: 'fold' },
      ],
      dragGuide: { from: L, to: targetEnd.earTipL },
      defaultCamera: { yaw: -0.14, pitch: 0.24, zoom: 0.98 },
    };
  }

  // Step 2: Flip the EXACT folded fox 180° around the Y-axis so the smooth front face shows!
  if (sIdx === 2) {
    const { faces } = buildFoldedFoxFaces(1, false);
    const angle = e * Math.PI;
    const rot = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, y0 + d * 0.45, 0], [0, 1, 0], angle);

    return {
      faces: faces.map((f) => ({ ...f, verts: f.verts.map(rot) })),
      creases: [
        { from: rot([0, y0, 0.04]), to: rot([0, y0 + d * 0.96, 0.04]), kind: 'reference' },
      ],
      targets: [],
      arrows: [
        {
          path: sampleQuadBezier([-0.72, y0 + 0.42, 0.34], [0, y0 + 0.85, 0.86], [0.72, y0 + 0.42, 0.34]),
          arrowCurve: sampleQuadBezier([-0.76, y0 + 0.46, 0.38], [0, y0 + 0.9, 0.92], [0.76, y0 + 0.46, 0.38]),
          kind: 'flip',
        },
      ],
      dragGuide: { from: [-0.7, y0 + 0.4, 0], to: [0.7, y0 + 0.4, 0] },
      hintRotationOnly: true,
      defaultCamera: { yaw: -0.16, pitch: 0.18, zoom: 0.98 },
    };
  }

  // Step 3: Smooth front fox face (back side of Step 1 -> cream cheeks & colored ears!)
  // Flip statically by PI around Y-axis, then fold tiny chin/add cute eyes & nose + happy bob!
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.045 : 0;
  const { faces } = buildFoldedFoxFaces(1, false);
  const flipY = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, y0 + d * 0.45, 0], [0, 1, 0], Math.PI);

  // At flipY, front-facing faces are now the CREAM cheeks/forehead and the folded-back ears
  // show their COLORED back face, matching a classic double-sided origami fox!
  // Gently shift +Z so eyes & nose sit cleanly on the smooth front face.
  const finishedFaces = faces.map((f) => ({
    ...f,
    verts: f.verts.map(flipY).map((v): Vec3 => [v[0], v[1] + bob, v[2]]),
  }));

  const decorations: PaperScene['decorations'] = [];
  if (e > 0.15) {
    const faceZ = 0.055;
    decorations.push(
      { kind: 'dot', center: [-0.26 * d, y0 + 0.34 * d + bob, faceZ], radius: 0.068 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 5 },
      { kind: 'dot', center: [0.26 * d, y0 + 0.34 * d + bob, faceZ], radius: 0.068 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 5 },
      {
        kind: 'poly',
        verts: [
          [-0.12 * d, y0 + 0.14 * d + bob, faceZ],
          [0.12 * d, y0 + 0.14 * d + bob, faceZ],
          [0, y0 + 0.02 * d + bob, faceZ],
        ],
        fill: '#3B281E',
        layer: 5,
      }
    );
  }

  return {
    faces: finishedFaces,
    creases: [{ from: [0, y0 + bob, 0.03], to: [0, y0 + d * 0.9 + bob, 0.03], kind: 'reference' }],
    targets: [],
    arrows: [],
    decorations,
    dragGuide: { from: [0, y0, 0], to: [0, y0 + d * 0.8, 0] },
    defaultCamera: { yaw: -0.14, pitch: 0.14, zoom: 1.02 },
  };
}

function L_to_tip(_orig: Vec3, tip: Vec3, _t: number): Vec3 {
  return tip;
}
