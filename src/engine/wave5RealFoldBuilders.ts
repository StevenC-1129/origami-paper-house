import {
  CameraState,
  Vec3,
  cross,
  dot,
  norm,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type {
  MotionArrow,
  PaperFace,
  PaperScene,
} from './craneGeometry';
import {
  SheetPoly,
  StepOp,
  splitPolyByLine,
} from './origamiFoldEngine';

type CreaseLine3D = PaperScene['creases'][number];

// ============================================================================
// Wave 5A Verified Full-UV Folding Builders (Route A — 2 Strong-Approve models):
//   1. sonobe_star — True 3D Stellated Octahedron (12 exact rigid full-UV units, dihedral 38.942°!)
//   2. star_box    — True open C4 4-pointed star dish (4 sharp radiating tips + recessed square dish!)
//
// Deferred to Wave 5B (7 models):
//   waterbomb, balloon_rabbit, pajarita, flapping_bird, lily, dragon, trex
// ============================================================================

function guideArrow(
  p0: Vec3,
  p1: Vec3,
  lift = 0.22,
  kind: MotionArrow['kind'] = 'fold'
): MotionArrow {
  const mid: Vec3 = [
    (p0[0] + p1[0]) * 0.5,
    (p0[1] + p1[1]) * 0.5,
    Math.max(p0[2], p1[2]) + lift,
  ];
  const path = sampleQuadBezier(p0, mid, p1);
  return { path, arrowCurve: path, kind };
}

function splitAllByLines(
  polys: SheetPoly[],
  lines: Array<[[number, number], [number, number]]>
): SheetPoly[] {
  let cur = polys;
  for (const [a, b] of lines) {
    const next: SheetPoly[] = [];
    for (const p of cur) {
      const res = splitPolyByLine(p, a, b);
      if (res.left) next.push(res.left);
      if (res.right) next.push(res.right);
      if (!res.left && !res.right) next.push(p);
    }
    cur = next;
  }
  return cur;
}

function polyCentroid2D(p: SheetPoly): [number, number] {
  let sx = 0;
  let sy = 0;
  for (const v of p.verts) {
    sx += v.p[0];
    sy += v.p[1];
  }
  const n = Math.max(1, p.verts.length);
  return [sx / n, sy / n];
}

function layerRankMap(polys: SheetPoly[]): Map<number, number> {
  const uniq = [...new Set(polys.map((p) => p.layer))].sort((a, b) => a - b);
  return new Map(uniq.map((l, i) => [l, i]));
}

function rotZ(p: Vec3, ang: number): Vec3 {
  return rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], ang);
}

function rotX(p: Vec3, ang: number): Vec3 {
  return rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], ang);
}

function rotY(p: Vec3, ang: number): Vec3 {
  return rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], ang);
}

// ----------------------------------------------------------------------------
// A. TRUE 3D STELLATED OCTAHEDRON SONOBE STAR (12 exact rigid full-UV units!)
// Exact dihedral angle = acos(7/9) = 38.94244°!
// Octahedron vertices: (±1, 0, 0), (0, ±1, 0), (0, 0, ±1)  (edge len = √2 = D!)
// 8 pyramid tips:      (±2/3, ±2/3, ±2/3)                (distance to vertex = 1.0000!)
// Every tip touches EXACTLY 1 X-Y (#4F759B), 1 Y-Z (#E06D43), 1 Z-X (#E8A838) unit -> 3 colors/tip!
// ----------------------------------------------------------------------------
const SONOBE_DIHEDRAL_RAD = Math.acos(7 / 9); // 38.94244° exact!
const SONOBE_HALF_DIHEDRAL = SONOBE_DIHEDRAL_RAD * 0.5; // 19.47122° exact!

/**
 * Real Stage 1 S8 hinge fold on the flat full-UV Sonobe unit:
 * Folds the center square (diagonal (-0.5,-0.5)->(0.5,0.5)) by exact 38.942° dihedral!
 */
export function makeSonobeDihedralCreaseOp(opts?: { camera?: CameraState }): StepOp {
  const p1: [number, number] = [-0.5, -0.5];
  const p2: [number, number] = [0.5, 0.5];
  const ax = norm([1, 1, 0]);
  const origin: Vec3 = [0, 0, 0];

  const evalHinge = (prevPolys: SheetPoly[], frac: number, rawT: number) => {
    const pieces = splitAllByLines(prevPolys, [[p1, p2]]);
    const ranks = layerRankMap(prevPolys);
    const maxRank = Math.max(1, ranks.size - 1);
    const halfAng = frac * SONOBE_HALF_DIHEDRAL;

    const faces: PaperFace[] = [];
    const endPolys: SheetPoly[] = [];

    pieces.forEach((poly, idx) => {
      const [cx, cy] = polyCentroid2D(poly);
      const isLeft = cy >= cx;
      const rank = ranks.get(poly.layer) ?? 0;
      const zBias = (rank - maxRank * 0.5) * 0.0008;
      const rot = isLeft ? halfAng : -halfAng;

      const verts = poly.verts.map((v): Vec3 => {
        const p: Vec3 = [v.p[0], v.p[1], v.p[2] + zBias];
        return Math.abs(rot) > 1e-6 ? rotateAroundAxis(p, origin, ax, rot) : p;
      });
      faces.push({
        id: `sn8-${poly.id}-${idx}`,
        verts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: 0,
        frontIsColored: poly.frontIsColored,
        group: isLeft ? 'sn-l' : 'sn-r',
        layer: rank,
        active: rawT < 0.99,
      });
      endPolys.push({
        ...poly,
        id: `sn8-${poly.id}-${idx}`,
        verts: poly.verts.map((v, vi) => ({ p: verts[vi], uv: [v.uv[0], v.uv[1]] as [number, number] })),
        layer: poly.layer,
        group: isLeft ? 'sn-l' : 'sn-r',
      });
    });

    return {
      faces,
      endPolys,
      creases:
        rawT >= 0.99
          ? []
          : [{ from: [p1[0], p1[1], 0.02] as Vec3, to: [p2[0], p2[1], 0.02] as Vec3, kind: 'mountain' as const }],
    };
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => evalHinge(prevPolys, 1, 1).endPolys,
    buildScene: ({ prevPolys, e, rawT }) => {
      const res = evalHinge(prevPolys, e, rawT);
      return {
        faces: res.faces,
        creases: res.creases,
        targets: [],
        arrows: rawT < 0.85 ? [guideArrow([-0.35, 0.35, 0.05], [0, 0, 0.25], 0.14)] : [],
        dragGuide: { from: [-0.35, 0.35, 0], to: [0.35, -0.35, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: 0.34, pitch: 0.28, zoom: 1.02 },
      };
    },
  };
}

/**
 * True 3D Stellated Octahedron placement using exact rigid copies of the 2 half-unit triangles
 * of each Sonobe unit (edge length = 1.0, diagonal = √2, zero scaling, 3 colors per pyramid tip).
 */
export function makeStellatedOctahedronAssemblyOp(opts: {
  shownCount: 3 | 12;
  idleSpin?: boolean;
  camera?: CameraState;
}): StepOp {
  const edges: Array<{ va: Vec3; vb: Vec3; a1: Vec3; a2: Vec3; hex: string }> = [
    // X-Y plane edges (4) -> Slate Blue #4F759B
    { va: [1, 0, 0], vb: [0, 1, 0], a1: [2 / 3, 2 / 3, 2 / 3], a2: [2 / 3, 2 / 3, -2 / 3], hex: '#4F759B' },
    { va: [-1, 0, 0], vb: [0, 1, 0], a1: [-2 / 3, 2 / 3, -2 / 3], a2: [-2 / 3, 2 / 3, 2 / 3], hex: '#4F759B' },
    { va: [-1, 0, 0], vb: [0, -1, 0], a1: [-2 / 3, -2 / 3, 2 / 3], a2: [-2 / 3, -2 / 3, -2 / 3], hex: '#4F759B' },
    { va: [1, 0, 0], vb: [0, -1, 0], a1: [2 / 3, -2 / 3, -2 / 3], a2: [2 / 3, -2 / 3, 2 / 3], hex: '#4F759B' },
    // Y-Z plane edges (4) -> Terracotta #E06D43
    { va: [0, 1, 0], vb: [0, 0, 1], a1: [2 / 3, 2 / 3, 2 / 3], a2: [-2 / 3, 2 / 3, 2 / 3], hex: '#E06D43' },
    { va: [0, -1, 0], vb: [0, 0, 1], a1: [-2 / 3, -2 / 3, 2 / 3], a2: [2 / 3, -2 / 3, 2 / 3], hex: '#E06D43' },
    { va: [0, -1, 0], vb: [0, 0, -1], a1: [2 / 3, -2 / 3, -2 / 3], a2: [-2 / 3, -2 / 3, -2 / 3], hex: '#E06D43' },
    { va: [0, 1, 0], vb: [0, 0, -1], a1: [-2 / 3, 2 / 3, -2 / 3], a2: [2 / 3, 2 / 3, -2 / 3], hex: '#E06D43' },
    // Z-X plane edges (4) -> Honey Gold #E8A838
    { va: [0, 0, 1], vb: [1, 0, 0], a1: [2 / 3, 2 / 3, 2 / 3], a2: [2 / 3, -2 / 3, 2 / 3], hex: '#E8A838' },
    { va: [0, 0, 1], vb: [-1, 0, 0], a1: [-2 / 3, -2 / 3, 2 / 3], a2: [-2 / 3, 2 / 3, 2 / 3], hex: '#E8A838' },
    { va: [0, 0, -1], vb: [-1, 0, 0], a1: [-2 / 3, 2 / 3, -2 / 3], a2: [-2 / 3, -2 / 3, -2 / 3], hex: '#E8A838' },
    { va: [0, 0, -1], vb: [1, 0, 0], a1: [2 / 3, -2 / 3, -2 / 3], a2: [2 / 3, 2 / 3, -2 / 3], hex: '#E8A838' },
  ];

  const picked = opts.shownCount === 3 ? [edges[0], edges[4], edges[8]] : edges;

  const makeOutwardTriWithUv = (
    a: Vec3,
    b: Vec3,
    c: Vec3,
    uvs: [[number, number], [number, number], [number, number]]
  ): { pts: [Vec3, Vec3, Vec3]; uvs: [[number, number], [number, number], [number, number]] } => {
    const mid: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    return dot(n, mid) >= 0
      ? { pts: [a, b, c], uvs }
      : { pts: [a, c, b], uvs: [uvs[0], uvs[2], uvs[1]] };
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, bobPhase, rawT }) => {
      const spin = opts.idleSpin && rawT >= 0.99 ? bobPhase * 0.28 : 0;
      const faces: PaperFace[] = [];

      // Both triangles list (va, vb) as indices (0, 1) so the shared diagonal seam has 0.0000 tear.
      const uvT1: [[number, number], [number, number], [number, number]] = [[30, 70], [70, 30], [30, 30]];
      const uvT2: [[number, number], [number, number], [number, number]] = [[30, 70], [70, 30], [70, 70]];

      const xform = (p: Vec3, slideVec?: Vec3): Vec3 => {
        let q: Vec3 = slideVec ? [p[0] + slideVec[0], p[1] + slideVec[1], p[2] + slideVec[2]] : p;
        q = rotY(q, 0.42 + spin);
        q = rotX(q, -0.32);
        return q;
      };

      picked.forEach((ed, ui) => {
        const slide = opts.shownCount === 3 && ui === 2 ? (1 - e) * 0.48 : 0;
        const slideDir = norm([ed.va[0] + ed.vb[0], ed.va[1] + ed.vb[1], ed.va[2] + ed.vb[2]]);
        const sv: Vec3 = [slideDir[0] * slide, slideDir[1] * slide, slideDir[2] * slide];
        const act = rawT < 0.99 && ui === picked.length - 1;

        const m1 = makeOutwardTriWithUv(ed.va, ed.vb, ed.a1, uvT1);
        const m2 = makeOutwardTriWithUv(ed.va, ed.vb, ed.a2, uvT2);
        const t1 = m1.pts;
        const t2 = m2.pts;
        const n1 = norm(cross([t1[1][0] - t1[0][0], t1[1][1] - t1[0][1], t1[1][2] - t1[0][2]], [t1[2][0] - t1[0][0], t1[2][1] - t1[0][1], t1[2][2] - t1[0][2]]));
        const n2 = norm(cross([t2[1][0] - t2[0][0], t2[1][1] - t2[0][1], t2[1][2] - t2[0][2]], [t2[2][0] - t2[0][0], t2[2][1] - t2[0][1], t2[2][2] - t2[0][2]]));

        const pushTri = (id: string, pts: [Vec3, Vec3, Vec3], uvs: [[number, number], [number, number], [number, number]], layer: number, frontCol: boolean) => {
          faces.push({
            id,
            verts: pts.map((p) => xform(p, sv)),
            uv: uvs,
            sheetIndex: ui,
            frontIsColored: frontCol,
            customHex: ed.hex,
            group: `u${ui}`,
            layer: ui * 0.01 + layer,
            active: act,
          });
        };

        pushTri(`sn-${ui}-o1`, t1, m1.uvs, 2.0, true);
        pushTri(`sn-${ui}-o2`, t2, m2.uvs, 2.0, true);
        for (let k = 1; k <= 3; k++) {
          const d = -k * 0.012;
          const b1: [Vec3, Vec3, Vec3] = t1.map((p) => [p[0] + n1[0] * d, p[1] + n1[1] * d, p[2] + n1[2] * d]) as [Vec3, Vec3, Vec3];
          const b2: [Vec3, Vec3, Vec3] = t2.map((p) => [p[0] + n2[0] * d, p[1] + n2[1] * d, p[2] + n2[2] * d]) as [Vec3, Vec3, Vec3];
          pushTri(`sn-${ui}-b${k}1`, b1, m1.uvs, 1.0 - k * 0.1, false);
          pushTri(`sn-${ui}-b${k}2`, b2, m2.uvs, 1.0 - k * 0.1, false);
        }
      });

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.8 && opts.shownCount === 3
            ? [guideArrow([0.75, 0.75, 0.6], [0.45, 0.45, 0.45], 0.18, 'pull')]
            : [],
        dragGuide: { from: [0.7, 0.7, 0], to: [0.3, 0.3, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: 0.42, pitch: 0.32, zoom: 0.88 },
      };
    },
  };
}

// ----------------------------------------------------------------------------
// B. TRUE OPEN C4 STAR BOX (四角星形盤 — 4 sharp radiating tips + recessed square dish!)
// ----------------------------------------------------------------------------
export function createWave5StarBoxSeq() {
  let flatSq: SheetPoly[] | null = null;
  const s = 0.28;
  const rRim = 0.50;
  const gridLines: Array<[[number, number], [number, number]]> = [
    [[-s, -2], [-s, 2]],
    [[s, -2], [s, 2]],
    [[-2, -s], [2, -s]],
    [[-2, s], [2, s]],
    [[-rRim, -2], [-rRim, 2]],
    [[rRim, -2], [rRim, 2]],
    [[-2, -rRim], [2, -rRim]],
    [[-2, rRim], [2, rRim]],
  ];

  const splitStar = (polys: SheetPoly[]): SheetPoly[] => {
    const cur = splitAllByLines(polys, gridLines);
    const out: SheetPoly[] = [];
    for (const p of cur) {
      const [cx, cy] = polyCentroid2D(p);
      if (Math.abs(cx) > s + 1e-4 && Math.abs(cy) > s + 1e-4) {
        const sx = cx < 0 ? -1 : 1;
        const sy = cy < 0 ? -1 : 1;
        const res = splitPolyByLine(p, [sx * s, sy * s], [2 * sx * s, 2 * sy * s]);
        if (res.left) out.push(res.left);
        if (res.right) out.push(res.right);
        if (!res.left && !res.right) out.push(p);
      } else {
        out.push(p);
      }
    }
    return out;
  };

  const evalState = (
    basePolys: SheetPoly[],
    wallFrac: number,
    flareFrac: number,
    tiltAng: number,
    yawAng: number,
    bob: number,
    rawT: number,
    phase: 'walls' | 'flare' | 'finish'
  ) => {
    const pieces = splitStar(basePolys);
    const ranks = layerRankMap(basePolys);
    const maxRank = Math.max(1, ranks.size - 1);
    const wallAng = wallFrac * 0.55 + flareFrac * 0.50; // S8 lifts 0->0.55 rad (~32°), S9 lifts 0.55->1.05 rad (~60°)!

    const tiltPt = (p: Vec3): Vec3 => {
      let q = p;
      q = rotZ(q, yawAng + bob * 0.05);
      q = rotX(q, -tiltAng);
      return q;
    };

    const faces: PaperFace[] = [];
    const endPolys: SheetPoly[] = [];

    pieces.forEach((poly, idx) => {
      const [cx, cy] = polyCentroid2D(poly);
      const rank = ranks.get(poly.layer) ?? 0;
      const zBias = (rank - maxRank * 0.5) * 0.0012;
      const inX = Math.abs(cx) > s + 1e-4;
      const inY = Math.abs(cy) > s + 1e-4;
      const isOuter = Math.abs(cx) > rRim + 1e-4 || Math.abs(cy) > rRim + 1e-4;

      const mapCorner = (p: Vec3, sx: number, sy: number, alpha: number): Vec3 => {
        const u = sx * p[0] - s;
        const v = sy * p[1] - s;
        const cosA = Math.cos(alpha);
        const sinA = Math.sin(alpha);
        const denom = 2 * sinA * sinA + cosA * cosA;
        const disc = Math.max(0, denom - 1);
        const t = denom > 1e-8 ? (cosA * Math.SQRT1_2 + sinA * Math.sqrt(disc)) / denom : 0.5;
        const w = sinA > 1e-6 ? (Math.SQRT1_2 - t * cosA) / sinA : 0;
        const d: Vec3 = [sx * t, sy * t, w];
        if (v >= u) {
          const e1: Vec3 = [0, sy * cosA, sinA];
          const e2: Vec3 = [Math.SQRT2 * d[0] - e1[0], Math.SQRT2 * d[1] - e1[1], Math.SQRT2 * d[2] - e1[2]];
          return [sx * s + v * e1[0] + u * e2[0], sy * s + v * e1[1] + u * e2[1], v * e1[2] + u * e2[2] + p[2] * cosA];
        } else {
          const e1: Vec3 = [sx * cosA, 0, sinA];
          const e2: Vec3 = [Math.SQRT2 * d[0] - e1[0], Math.SQRT2 * d[1] - e1[1], Math.SQRT2 * d[2] - e1[2]];
          return [sx * s + u * e1[0] + v * e2[0], sy * s + u * e1[1] + v * e2[1], u * e1[2] + v * e2[2] + p[2] * cosA];
        }
      };

      const mapVert = (v: Vec3): Vec3 => {
        const p: Vec3 = [v[0], v[1], v[2] + zBias];
        if (!inX && !inY) return p;
        if (inX && inY) return mapCorner(p, cx < 0 ? -1 : 1, cy < 0 ? -1 : 1, wallAng);
        if (inY) {
          const sg = cy > 0 ? 1 : -1;
          return rotateAroundAxis(p, [0, sg * s, 0], [sg, 0, 0], wallAng);
        }
        const sg = cx > 0 ? 1 : -1;
        return rotateAroundAxis(p, [sg * s, 0, 0], [0, -sg, 0], wallAng);
      };

      const grp = !inX && !inY ? 'sb-floor' : isOuter ? 'sb-tip' : 'sb-wall';
      const active = phase !== 'finish' && rawT < 0.99 && (phase === 'walls' ? inX || inY : isOuter);
      const worldVerts = poly.verts.map((v) => tiltPt(mapVert(v.p)));

      faces.push({
        id: `sb5-${poly.id}-${idx}`,
        verts: worldVerts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: 0,
        frontIsColored: poly.frontIsColored,
        group: grp,
        layer: rank + (!inX && !inY ? 0 : isOuter ? 10 : 5),
        active,
      });
      endPolys.push({
        ...poly,
        id: `sb5-${poly.id}-${idx}`,
        verts: poly.verts.map((v, vi) => ({ p: worldVerts[vi], uv: [v.uv[0], v.uv[1]] as [number, number] })),
        layer: poly.layer,
        group: grp,
      });
    });

    const creases: CreaseLine3D[] =
      rawT >= 0.99 || phase === 'finish'
        ? []
        : phase === 'walls'
        ? [
            { from: tiltPt([-s, s, 0.02]), to: tiltPt([s, s, 0.02]), kind: 'valley' },
            { from: tiltPt([-s, -s, 0.02]), to: tiltPt([s, -s, 0.02]), kind: 'valley' },
            { from: tiltPt([-s, -s, 0.02]), to: tiltPt([-s, s, 0.02]), kind: 'valley' },
            { from: tiltPt([s, -s, 0.02]), to: tiltPt([s, s, 0.02]), kind: 'valley' },
          ]
        : [
            { from: tiltPt([-rRim, rRim, 0.16]), to: tiltPt([rRim, rRim, 0.16]), kind: 'mountain' },
            { from: tiltPt([-rRim, -rRim, 0.16]), to: tiltPt([rRim, -rRim, 0.16]), kind: 'mountain' },
          ];

    return { faces, endPolys, creases };
  };

  return {
    step(opts: {
      phase: 'walls' | 'flare' | 'finish';
      fromTilt: number;
      toTilt: number;
      fromYaw: number;
      toYaw: number;
      idle?: boolean;
      camera?: CameraState;
    }): StepOp {
      return {
        type: 'custom',
        cpDelta: [],
        computeEnd: (prevPolys) => {
          if (!flatSq) flatSq = prevPolys;
          const wf = 1;
          const ff = opts.phase === 'walls' ? 0 : 1;
          return evalState(flatSq, wf, ff, opts.toTilt, opts.toYaw, 0, 1, opts.phase).endPolys;
        },
        buildScene: ({ prevPolys, e, bobPhase, rawT }) => {
          if (!flatSq) flatSq = prevPolys;
          const wf = opts.phase === 'walls' ? e : 1;
          const ff = opts.phase === 'flare' ? e : opts.phase === 'finish' ? 1 : 0;
          const tilt = opts.fromTilt + (opts.toTilt - opts.fromTilt) * e;
          const yaw = opts.fromYaw + (opts.toYaw - opts.fromYaw) * e;
          const bob = opts.idle && rawT >= 0.99 ? Math.sin(bobPhase * 1.3) : 0;
          const res = evalState(flatSq, wf, ff, tilt, yaw, bob, rawT, opts.phase);
          return {
            faces: res.faces,
            creases: res.creases,
            targets: [],
            arrows: [],
            dragGuide: { from: [0, -0.5, 0], to: [0, 0.5, 0] },
            sortByLayer: false,
            defaultCamera: opts.camera ?? { yaw: 0.34, pitch: 0.54, zoom: 1.02 },
          };
        },
      };
    },
  };
}
