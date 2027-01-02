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

  // Step 0 (D1=B): 2-phase animation —
  // Phase A (0 -> 0.45): Pre-crease vertical diagonal (10,10)-(90,90) and unfold to mark face centerline.
  // Phase B (0.45 -> 1.0): Fold bottom corner UP to top corner along horizontal diagonal (10,90)-(90,10).
  if (sIdx === 0) {
    if (e <= 0.45) {
      const pA = Math.sin((e / 0.45) * Math.PI);
      const angA = pA * Math.PI * 0.9;
      const Right = rotateAroundAxis([d, 0, 0], [0, 0, 0], [0, 1, 0], -angA);
      return {
        faces: [
          {
            id: 'fx0-left',
            verts: [[-d, 0, 0], [0, -d, 0], [0, d, 0]],
            frontIsColored: false,
            group: 'base',
            layer: 0,
          },
          {
            id: 'fx0-pre-flap',
            verts: [[0, -d, 0], Right, [0, d, 0]],
            frontIsColored: false,
            group: 'flap',
            layer: 1.5,
            active: true,
          },
        ],
        creases: [
          { from: [0, -d * 1.04, 0.028], to: [0, d * 1.04, 0.028], kind: 'valley', label: '谷', labelT: 0.5 },
        ],
        targets: [
          {
            verts: [[-d, 0, 0.026], [0, -d, 0.026], [0, d, 0.026]],
            label: '對齊左角',
          },
        ],
        arrows: [
          {
            path: sampleQuadBezier([d, 0, 0.05], [0, 0, 0.72], [-d, 0, 0.05]),
            arrowCurve: sampleQuadBezier([d * 0.82, 0.16, 0.16], [0, 0.24, 0.8], [-d * 0.82, 0.16, 0.16]),
            kind: 'fold',
          },
        ],
        dragGuide: { from: [d, 0, 0], to: [-d, 0, 0] },
        defaultCamera: { yaw: -0.2, pitch: 0.32, zoom: 0.96 },
      };
    }

    const pB = easeInOutCubic((e - 0.45) / 0.55);
    const ang = pB * Math.PI * 0.985;
    // Rotate [0, -d, 0] around +X by -ang -> lifts toward +Z then lands at [0, +d, ~0.03]
    const Bot = rotateAroundAxis([0, -d, 0], [0, 0, 0], [1, 0, 0], -ang);
    const shift = (v: Vec3): Vec3 => [v[0], v[1] + shiftY * pB, v[2]];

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
        { from: [-d * 1.06, shiftY * pB, 0.025], to: [d * 1.06, shiftY * pB, 0.025], kind: 'valley' },
        { from: [0, shiftY * pB, 0.015], to: [0, d + shiftY * pB, 0.015], kind: 'reference' },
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
      defaultCamera: { yaw: -0.2, pitch: 0.32, zoom: 0.96 },
    };
  }

  // Exact vertex coordinates for the big triangle from Step 0 at t=1 (flat bottom edge y=shiftY, apex top y=shiftY+d)
  const y0 = shiftY;
  const L: Vec3 = [-d, y0, 0];
  const R: Vec3 = [d, y0, 0];
  const T: Vec3 = [0, y0 + d, 0];

  // Exact 37.5° ear hinge lines matching CP (10,55.3)-(50,50) & (50,50)-(90,44.7):
  // tan(37.5°) = 0.767327 -> x = d / (1 + tan(37.5°)) = 0.5658 * d, y = y0 + 0.4342 * d
  // Resulting upright ears tilt cleanly outward by ~15° and never cross!
  const M: Vec3 = [0, y0, 0];
  const HL2: Vec3 = [-0.5658 * d, y0 + 0.4342 * d, 0];
  const HR2: Vec3 = [0.5658 * d, y0 + 0.4342 * d, 0];

  // Helper computing the exact 1-DOF rigid ear folding mesh (colored side faces viewer at earT=0)
  const buildFoldedFoxFaces = (earT: number, activeEars = false): {
    faces: PaperFace[];
    earTipL: Vec3;
    earTipR: Vec3;
  } => {
    const ang = easeInOutCubic(earT) * Math.PI * 0.985;
    const earBaseZ = 0.006;
    const earBackZ = 0.004;

    // Rotate L/R rigidly in constant planes z = earBaseZ and z = earBackZ (0% edge stretch!)
    const EarTipL = rotateAroundAxis([L[0], L[1], earBaseZ], [M[0], M[1], earBaseZ], sub(HL2, M), ang);
    const EarTipR = rotateAroundAxis([R[0], R[1], earBaseZ], [M[0], M[1], earBaseZ], sub(HR2, M), -ang);
    const EarTipLB = rotateAroundAxis([L[0], L[1], earBackZ], [M[0], M[1], earBackZ], sub(HL2, M), ang);
    const EarTipRB = rotateAroundAxis([R[0], R[1], earBackZ], [M[0], M[1], earBackZ], sub(HR2, M), -ang);

    // Real 2-layer folded-triangle physics: after Step 0 folds White-UP/Colored-DOWN in half,
    // both outer surfaces are colored (white stays tucked inside).
    const faces: PaperFace[] = [
      {
        id: 'fx-mid-l',
        verts: [M, T, HL2],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'head',
        layer: 0,
      },
      {
        id: 'fx-mid-r',
        verts: [M, HR2, T],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'head',
        layer: 0,
      },
      {
        id: 'fx-mid-l-b',
        verts: [
          [M[0], M[1], 0.002],
          [T[0], T[1], 0.002],
          [HL2[0], HL2[1], 0.002],
        ],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'head-back',
        layer: 0,
      },
      {
        id: 'fx-mid-r-b',
        verts: [
          [M[0], M[1], 0.002],
          [HR2[0], HR2[1], 0.002],
          [T[0], T[1], 0.002],
        ],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'head-back',
        layer: 0,
      },
      {
        id: 'fx-ear-l',
        verts: [EarTipL, [M[0], M[1], earBaseZ], [HL2[0], HL2[1], earBaseZ]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'ear-l',
        layer: 3.2,
        active: activeEars,
      },
      {
        id: 'fx-ear-r',
        verts: [EarTipR, [HR2[0], HR2[1], earBaseZ], [M[0], M[1], earBaseZ]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'ear-r',
        layer: 3.2,
        active: activeEars,
      },
      {
        id: 'fx-ear-l-b',
        verts: [EarTipLB, [M[0], M[1], earBackZ], [HL2[0], HL2[1], earBackZ]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'ear-l-back',
        layer: 3.1,
        active: activeEars,
      },
      {
        id: 'fx-ear-r-b',
        verts: [EarTipRB, [HR2[0], HR2[1], earBackZ], [M[0], M[1], earBackZ]],
        frontIsColored: true,
        doubleSidedColor: 'colored',
        group: 'ear-r-back',
        layer: 3.1,
        active: activeEars,
      },
    ];

    return { faces, earTipL: EarTipL, earTipR: EarTipR };
  };

  // Step 1: Fold LEFT & RIGHT bottom corners rigidly UP into tall pointed ears!
  if (sIdx === 1) {
    const { faces } = buildFoldedFoxFaces(e, true);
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
      sortByLayer: true,
      defaultCamera: { yaw: -0.14, pitch: 0.24, zoom: 0.98 },
    };
  }

  // Step 2: Flip the EXACT folded fox 180° around the Y-axis so the smooth front face shows!
  // Camera matches Step 1 identically so sIdx=1 t=1 -> sIdx=2 t=0 has zero visual jump.
  if (sIdx === 2) {
    const { faces } = buildFoldedFoxFaces(1, false);
    const angle = e * Math.PI;
    const layerScale = Math.cos(angle);
    const rot = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, y0 + d * 0.45, 0], [0, 1, 0], angle);

    return {
      faces: faces.map((f) => ({
        ...f,
        verts: f.verts.map(rot),
        layer: f.layer * layerScale,
      })),
      creases: [
        { from: rot([0, y0, 0]), to: rot([0, y0 + d * 0.96, 0]), kind: 'reference' },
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
      sortByLayer: true,
      defaultCamera: { yaw: -0.14, pitch: 0.24, zoom: 0.98 },
    };
  }

  // Step 3: Smooth front fox face (ears sit cleanly behind head triangle!)
  const introNod = Math.sin(e * Math.PI) * 0.045;
  const bob = rawT >= 0.99 && opts?.bobPhase ? Math.sin(opts.bobPhase) * 0.045 : introNod;
  const nodTilt = rawT < 0.99 ? Math.sin(e * Math.PI) * 0.08 : 0;
  const { faces } = buildFoldedFoxFaces(1, false);
  const flipY = (v: Vec3): Vec3 => rotateAroundAxis(v, [0, y0 + d * 0.45, 0], [0, 1, 0], Math.PI);

  const finishedFaces = faces.map((f) => ({
    ...f,
    verts: f.verts
      .map(flipY)
      .map((v): Vec3 => rotateAroundAxis(v, [0, y0 + d * 0.35, 0], [0, 0, 1], nodTilt))
      .map((v): Vec3 => [v[0], v[1] + bob, v[2]]),
    layer: -f.layer,
  }));

  const decorations: PaperScene['decorations'] = [];
  if (e > 0.15) {
    const faceZ = 0.055;
    decorations.push(
      { kind: 'dot', center: [-0.24 * d, y0 + 0.44 * d + bob, faceZ], radius: 0.068 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 5 },
      { kind: 'dot', center: [0.24 * d, y0 + 0.44 * d + bob, faceZ], radius: 0.068 * Math.min(1, e * 1.4), fill: '#3B281E', layer: 5 },
      {
        kind: 'poly',
        verts: [
          [-0.1 * d, y0 + 0.14 * d + bob, faceZ],
          [0.1 * d, y0 + 0.14 * d + bob, faceZ],
          [0, y0 + 0.01 * d + bob, faceZ],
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
    sortByLayer: true,
    defaultCamera: { yaw: -0.14, pitch: 0.14, zoom: 1.02 },
  };
}
