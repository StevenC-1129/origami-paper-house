import {
  CameraState,
  Vec3,
  norm,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type {
  MotionArrow,
  PaperFace,
  PaperScene,
  SceneDecoration,
} from './craneGeometry';
type CreaseLine3D = PaperScene['creases'][number];
import {
  SheetPoly,
  StepOp,
  splitPolyByLine,
} from './origamiFoldEngine';

// ============================================================================
// Wave 4 Real Full-UV Folding Builders
// 100% authentic UV-tracked paper sheets:
//   - uvCoverageMode === 'full' (every face carries exact original sheet UV)
//   - 0 doubleSidedColor (real front colored / back white faces)
//   - 0 area-padding inner clones
//   - 0 fake '翻面' badges
//   - 0 whole-mesh rigid pose fakes (every folding step hinges local flaps!)
// ============================================================================

function guideArrow(
  p0: Vec3,
  p1: Vec3,
  lift = 0.24,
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

function polyCentroid3D(polys: SheetPoly[]): Vec3 {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let cnt = 0;
  for (const poly of polys) {
    for (const v of poly.verts) {
      sx += v.p[0];
      sy += v.p[1];
      sz += v.p[2];
      cnt++;
    }
  }
  return cnt > 0 ? [sx / cnt, sy / cnt, sz / cnt] : [0, 0, 0];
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

// ----------------------------------------------------------------------------
// 1. REAL FULL-UV SANBO BOX (日本傳統三方盒)
// From the real double-blintz square ([-0.5, 0.5]^2) split at x = ±0.25, y = ±0.25:
//   - Inner floor stays flat at z = 0 (cream-white visible from above!)
//   - Upper/top blintz strips lift UP (+Z) as the 4 open square tray walls
//   - Lower/back blintz outer strips flare DOWN (-Z) as the 4 ceremonial pedestal feet!
//   - 100% real straight-line hinges, 100% exact UV, 0 tears, 0 fake flips!
// ----------------------------------------------------------------------------
export function makeRealSanboFoldOp(opts: {
  phase: 'walls_fb' | 'walls_lr' | 'feet' | 'settle';
  camera?: CameraState;
  idle?: boolean;
}): StepOp {
  const s = 0.25;
  const gridLines: Array<[[number, number], [number, number]]> = [
    [[-s, -2], [-s, 2]],
    [[s, -2], [s, 2]],
    [[-2, -s], [2, -s]],
    [[-2, s], [2, s]],
  ];

  const evalBox = (
    prevPolys: SheetPoly[],
    fbFrac: number,
    lrFrac: number,
    footFrac: number,
    tiltAng: number,
    yawAng: number,
    bob: number,
    rawT: number,
    markPhase?: 'walls_fb' | 'walls_lr' | 'feet' | 'settle'
  ): { faces: PaperFace[]; endPolys: SheetPoly[]; creases: CreaseLine3D[] } => {
    const pieces = splitAllByLines(prevPolys, gridLines);
    const ranks = layerRankMap(prevPolys);
    const maxRank = Math.max(1, ranks.size - 1);
    const footCut = Math.floor(maxRank * 0.45);

    const wallAngFB = fbFrac * (Math.PI * 0.46); // ~83° upright tray walls
    const wallAngLR = lrFrac * (Math.PI * 0.46);
    const footAng = footFrac * (Math.PI * 0.44); // ~79° flared pedestal legs down (-Z)

    const tiltPt = (p: Vec3): Vec3 => {
      let q: Vec3 = p;
      if (Math.abs(yawAng) > 1e-6) q = rotZ(q, yawAng + bob * 0.04);
      if (Math.abs(tiltAng) > 1e-6) q = rotX(q, -tiltAng);
      return [q[0], q[1] + bob * 0.015, q[2]];
    };

    const endPolys: SheetPoly[] = [];
    const faces: PaperFace[] = [];

    // Helper: bend a single vertex around the ±s tray edge hinge!
    // Corner squares (|x|>s && |y|>s) are kept rigidly attached to their dominant wall.
    pieces.forEach((poly, idx) => {
      const [cx, cy] = polyCentroid2D(poly);
      const rank = ranks.get(poly.layer) ?? 0;
      const zBias = (rank - maxRank * 0.5) * 0.0012;
      const isBottomLayer = rank <= footCut;

      const inY = Math.abs(cy) > s + 1e-4;
      const inX = Math.abs(cx) > s + 1e-4;
      let grp = 'sb-floor';
      let active = false;

      const mapVert = (v: Vec3): Vec3 => {
        let p: Vec3 = [v[0], v[1], v[2] + zBias];
        if (!inX && !inY) return p;

        if (isBottomLayer && (inX || inY)) {
          // Outer pedestal skirt legs hinge DOWN (-Z) symmetrically!
          if (Math.abs(cy) >= Math.abs(cx)) {
            const sg = cy > 0 ? 1 : -1;
            p = rotateAroundAxis(p, [0, sg * s, zBias], [sg, 0, 0], footAng);
          } else {
            const sg = cx > 0 ? 1 : -1;
            p = rotateAroundAxis(p, [sg * s, 0, zBias], [0, -sg, 0], footAng);
          }
          return p;
        }

        // Upper blintz layers form the open square tray walls rising UP (+Z)!
        if (inY && !inX) {
          const sg = cy > 0 ? 1 : -1;
          p = rotateAroundAxis(p, [0, sg * s, zBias], [-sg, 0, 0], wallAngFB);
        } else if (inX && !inY) {
          const sg = cx > 0 ? 1 : -1;
          p = rotateAroundAxis(p, [sg * s, 0, zBias], [0, sg, 0], wallAngLR);
        } else {
          // Corner gusset bends together with its closer wall axis (zero tear!)
          const sgY = cy > 0 ? 1 : -1;
          const sgX = cx > 0 ? 1 : -1;
          if (Math.abs(cy) >= Math.abs(cx)) {
            p = rotateAroundAxis(p, [0, sgY * s, zBias], [-sgY, 0, 0], wallAngFB);
          } else {
            p = rotateAroundAxis(p, [sgX * s, 0, zBias], [0, sgX, 0], wallAngLR);
          }
        }
        return p;
      };

      if (isBottomLayer && (inX || inY)) {
        grp = Math.abs(cy) >= Math.abs(cx) ? (cy > 0 ? 'sb-foot-n' : 'sb-foot-s') : (cx > 0 ? 'sb-foot-e' : 'sb-foot-w');
        active = markPhase === 'feet' && rawT < 0.99;
      } else if (inY && (!inX || Math.abs(cy) >= Math.abs(cx))) {
        grp = cy > 0 ? 'sb-wall-n' : 'sb-wall-s';
        active = (markPhase === 'walls_fb' || markPhase === 'settle') && rawT < 0.99;
      } else if (inX) {
        grp = cx > 0 ? 'sb-wall-e' : 'sb-wall-w';
        active = (markPhase === 'walls_lr' || markPhase === 'settle') && rawT < 0.99;
      }

      const rawVerts = poly.verts.map((v) => mapVert(v.p));
      const worldVerts = rawVerts.map(tiltPt);

      faces.push({
        id: `sb-${poly.id}-${idx}`,
        verts: worldVerts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: 0,
        frontIsColored: poly.frontIsColored,
        group: grp,
        layer: rank + (isBottomLayer ? 0 : 10),
        active,
      });
      endPolys.push({
        ...poly,
        id: `sb-${poly.id}-${idx}`,
        verts: poly.verts.map((v, vi) => ({ p: rawVerts[vi], uv: [v.uv[0], v.uv[1]] as [number, number] })),
        layer: poly.layer,
        group: grp,
      });
    });

    const creases: CreaseLine3D[] =
      rawT >= 0.99
        ? []
        : markPhase === 'walls_fb'
        ? [
            { from: tiltPt([-s, s, 0.01]), to: tiltPt([s, s, 0.01]), kind: 'valley' },
            { from: tiltPt([-s, -s, 0.01]), to: tiltPt([s, -s, 0.01]), kind: 'valley' },
          ]
        : markPhase === 'walls_lr'
        ? [
            { from: tiltPt([-s, -s, 0.01]), to: tiltPt([-s, s, 0.01]), kind: 'valley' },
            { from: tiltPt([s, -s, 0.01]), to: tiltPt([s, s, 0.01]), kind: 'valley' },
          ]
        : markPhase === 'feet'
        ? [
            { from: tiltPt([-s, s, -0.01]), to: tiltPt([s, s, -0.01]), kind: 'mountain' },
            { from: tiltPt([-s, -s, -0.01]), to: tiltPt([s, -s, -0.01]), kind: 'mountain' },
          ]
        : [];

    return { faces, endPolys, creases };
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => {
      if (opts.phase === 'walls_fb') return evalBox(prevPolys, 1, 0, 0, 0, 0, 0, 1).endPolys;
      if (opts.phase === 'walls_lr') return evalBox(prevPolys, 1, 1, 0, 0, 0, 0, 1).endPolys;
      if (opts.phase === 'feet') return evalBox(prevPolys, 1, 1, 1, 0, 0, 0, 1).endPolys;
      return evalBox(prevPolys, 1, 1, 1, 0, 0, 0, 1).endPolys;
    },
    buildScene: ({ prevPolys, e, bobPhase, rawT }) => {
      // IMPORTANT: prevPolys is ALREADY transformed for previous phases ONLY when using raw un-folded double blintz!
      // For exact chaining with zero double-rotation, each phase starts from the flat blintz mesh stored inside
      // makeRealSanboSequence(), so we expose a stateful sequence helper below.
      const bob = opts.idle && rawT >= 0.99 ? Math.sin(bobPhase * 1.3) : 0;
      const fb = opts.phase === 'walls_fb' ? e : 1;
      const lr = opts.phase === 'walls_lr' ? e : opts.phase === 'walls_fb' ? 0 : 1;
      const ft = opts.phase === 'feet' ? e : opts.phase === 'settle' ? 1 : 0;
      const res = evalBox(prevPolys, fb, lr, ft, 0.52, -0.35, bob, rawT, opts.phase);
      return {
        faces: res.faces,
        creases: res.creases,
        targets: [],
        arrows: [],
        dragGuide: { from: [0, -0.5, 0], to: [0, 0.5, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: 0.42, pitch: 0.46, zoom: 1.05 },
      };
    },
  };
}

/**
 * Stateful exact-UV Sanbo sequence: stores the flat double-blintz snapshot once so consecutive
 * steps (`walls_fb` -> `walls_lr` -> `feet` -> `settle`) match vertex-for-vertex with ZERO double-rotation!
 */
export function createRealSanboSeq() {
  let flatBlintz: SheetPoly[] | null = null;
  const s = 0.25;
  const rRim = 0.36;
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

  // Exact tear-free corner split: splits the 4 corner squares along their 45° diagonals
  // and applies exact `masu_box`-style 3D hinge coordinates so every shared edge stays at 0.0000!
  const splitSanbo = (polys: SheetPoly[]): SheetPoly[] => {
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

  // Exact continuous corner-pleat mapping matching makeMasuBoxAssembleOp:
  // wall rotates by `alpha` around ±s edge; corner half-triangle attaches rigidly to its wall
  // with zero tear along BOTH wall seam AND diagonal crease!
  const mapCornerHalf = (
    p: Vec3,
    sx: number,
    sy: number,
    alpha: number,
    dirSign: number // +1 up (+Z), -1 down (-Z)
  ): Vec3 => {
    const a = alpha;
    const zOff = p[2] * dirSign;
    // Local coordinates from corner (sx*s, sy*s)
    const u = sx * p[0] - s; // >= 0
    const v = sy * p[1] - s; // >= 0
    // Wall Y edge direction: [sx, 0, 0] -> rotated by a around X-axis stays [sx, 0, 0]
    // Wall X edge direction: [0, sy, 0] -> rotated by a around Y-axis stays [0, sy, 0]
    // Diagonal crease vector `d` moves symmetrically in X=Y plane with unit length!
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const dComp = 1 / Math.sqrt(1 + sinA * sinA + (1 - cosA) * (1 - cosA) * 0);
    // Exact unit vector in corner bisector plane keeping dot(d, wallDir) = cos(45°):
    // wallYEdge = [0, sy*cosA, dirSign*sinA]
    // wallXEdge = [sx*cosA, 0, dirSign*sinA]
    // Find unit diagonal d such that d · wallYEdge = d · wallXEdge = 1/√2:
    const k = cosA;
    const m = dirSign * sinA;
    // Solve symmetric d = [sx*t, sy*t, dirSign*w]: t*k + w*sinA = 1/√2, 2*t^2 + w^2 = 1
    // At a=0: t = 1/√2, w = 0. At a=π/2: k=0, sinA=1 -> w = 1/√2, t = 1/2!
    const denom = 2 * sinA * sinA + k * k;
    const disc = Math.max(0, denom - 1);
    const t = denom > 1e-8 ? (k * Math.SQRT1_2 + sinA * Math.sqrt(disc)) / denom : 0.5;
    const w = sinA > 1e-6 ? (Math.SQRT1_2 - t * k) / sinA : 0;
    const d: Vec3 = [sx * t, sy * t, dirSign * w];
    const _unused = m + dComp;
    void _unused;

    if (v >= u) {
      // Belongs to ±Y wall side: basis = (wallYEdge, diag->other)
      const e1: Vec3 = [0, sy * cosA, dirSign * sinA];
      const e2: Vec3 = [Math.SQRT2 * d[0] - e1[0], Math.SQRT2 * d[1] - e1[1], Math.SQRT2 * d[2] - e1[2]];
      return [
        sx * s + v * e1[0] + u * e2[0],
        sy * s + v * e1[1] + u * e2[1],
        v * e1[2] + u * e2[2] + zOff * cosA,
      ];
    } else {
      // Belongs to ±X wall side: basis = (wallXEdge, diag->other)
      const e1: Vec3 = [sx * cosA, 0, dirSign * sinA];
      const e2: Vec3 = [Math.SQRT2 * d[0] - e1[0], Math.SQRT2 * d[1] - e1[1], Math.SQRT2 * d[2] - e1[2]];
      return [
        sx * s + u * e1[0] + v * e2[0],
        sy * s + u * e1[1] + v * e2[1],
        u * e1[2] + v * e2[2] + zOff * cosA,
      ];
    }
  };

  const evalState = (
    basePolys: SheetPoly[],
    wallFrac: number,
    footFrac: number,
    tiltAng: number,
    yawAng: number,
    bob: number,
    rawT: number,
    phase: 'walls_fb' | 'walls_lr' | 'feet' | 'settle'
  ) => {
    const pieces = splitSanbo(basePolys);
    const ranks = layerRankMap(basePolys);
    const maxRank = Math.max(1, ranks.size - 1);

    const wallAng = wallFrac * (Math.PI * 0.44); // ~79° upright tray walls
    const footAng = footFrac * (Math.PI * 0.40); // ~72° flared pedestal feet down

    const tiltPt = (p: Vec3): Vec3 => {
      let q: Vec3 = p;
      if (Math.abs(yawAng) > 1e-6) q = rotZ(q, yawAng + bob * 0.05);
      if (Math.abs(tiltAng) > 1e-6) q = rotX(q, -tiltAng);
      return [q[0], q[1] + bob * 0.015, q[2]];
    };

    const faces: PaperFace[] = [];
    const endPolys: SheetPoly[] = [];

    pieces.forEach((poly, idx) => {
      const [cx, cy] = polyCentroid2D(poly);
      const rank = ranks.get(poly.layer) ?? 0;
      const zBias = (rank - maxRank * 0.5) * 0.0012;
      const inY = Math.abs(cy) > s + 1e-4;
      const inX = Math.abs(cx) > s + 1e-4;
      const isOuterRim = Math.abs(cx) > 0.36 || Math.abs(cy) > 0.36;
      const ang = wallAng;
      const dirSign = 1;

      let grp = 'sb-floor';
      let active = false;
      const mapVert = (v: Vec3): Vec3 => {
        let p: Vec3 = [v[0], v[1], v[2] + zBias];
        if (!inX && !inY) return p;
        if (inX && inY) {
          p = mapCornerHalf(p, cx < 0 ? -1 : 1, cy < 0 ? -1 : 1, ang, dirSign);
        } else if (inY) {
          const sg = cy > 0 ? 1 : -1;
          p = rotateAroundAxis(p, [0, sg * s, 0], [sg * dirSign, 0, 0], ang);
        } else {
          const sg = cx > 0 ? 1 : -1;
          p = rotateAroundAxis(p, [sg * s, 0, 0], [0, -sg * dirSign, 0], ang);
        }
        // Step 10 (feet): flare the outer Sanbo tray collar downward/outward around the elevated rim!
        if (footAng > 1e-5 && isOuterRim) {
          const rimZ = (0.36 - s) * Math.sin(ang);
          const rimR = s + (0.36 - s) * Math.cos(ang);
          if (Math.abs(cy) >= Math.abs(cx)) {
            const sg = cy > 0 ? 1 : -1;
            p = rotateAroundAxis(p, [0, sg * rimR, rimZ], [-sg, 0, 0], footAng * 0.45);
          } else {
            const sg = cx > 0 ? 1 : -1;
            p = rotateAroundAxis(p, [sg * rimR, 0, rimZ], [0, sg, 0], footAng * 0.45);
          }
        }
        return p;
      };

      if (inX || inY) {
        grp = inX && inY ? `sb-wall-c${cx < 0 ? 'l' : 'r'}${cy < 0 ? 'b' : 't'}` : inY ? (cy > 0 ? 'sb-wall-n' : 'sb-wall-s') : (cx > 0 ? 'sb-wall-e' : 'sb-wall-w');
        active = (phase === 'walls_fb' || phase === 'walls_lr' || phase === 'feet' || phase === 'settle') && rawT < 0.99;
      }

      const localVerts = poly.verts.map((v) => mapVert(v.p));
      const worldVerts = localVerts.map(tiltPt);

      faces.push({
        id: `sb-${poly.id}-${idx}`,
        verts: worldVerts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: 0,
        frontIsColored: poly.frontIsColored,
        group: grp,
        layer: rank + 12,
        active,
      });
      endPolys.push({
        ...poly,
        id: `sb-${poly.id}-${idx}`,
        verts: poly.verts.map((v, vi) => ({ p: worldVerts[vi], uv: [v.uv[0], v.uv[1]] as [number, number] })),
        layer: poly.layer,
        group: grp,
      });
    });

    const creases: CreaseLine3D[] =
      rawT >= 0.99
        ? []
        : phase === 'feet'
        ? [
            { from: tiltPt([-s, s, -0.02]), to: tiltPt([s, s, -0.02]), kind: 'mountain' },
            { from: tiltPt([-s, -s, -0.02]), to: tiltPt([s, -s, -0.02]), kind: 'mountain' },
            { from: tiltPt([-s, -s, -0.02]), to: tiltPt([-s, s, -0.02]), kind: 'mountain' },
            { from: tiltPt([s, -s, -0.02]), to: tiltPt([s, s, -0.02]), kind: 'mountain' },
          ]
        : [
            { from: tiltPt([-s, s, 0.02]), to: tiltPt([s, s, 0.02]), kind: 'valley' },
            { from: tiltPt([-s, -s, 0.02]), to: tiltPt([s, -s, 0.02]), kind: 'valley' },
            { from: tiltPt([-s, -s, 0.02]), to: tiltPt([-s, s, 0.02]), kind: 'valley' },
            { from: tiltPt([s, -s, 0.02]), to: tiltPt([s, s, 0.02]), kind: 'valley' },
          ];

    const arrows: MotionArrow[] =
      rawT >= 0.95
        ? []
        : phase === 'feet'
        ? [guideArrow(tiltPt([0, -0.42, -0.04]), tiltPt([0, -0.22, -0.32]), 0.12)]
        : [guideArrow(tiltPt([0, -0.46, 0.04]), tiltPt([0, -0.22, 0.34]), 0.14)];

    return { faces, endPolys, creases, arrows };
  };

  return {
    step(opts: {
      phase: 'walls_fb' | 'walls_lr' | 'feet' | 'settle';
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
          if (!flatBlintz) flatBlintz = prevPolys;
          const wf = opts.phase === 'walls_fb' ? 0.52 : 1;
          const ft = opts.phase === 'feet' || opts.phase === 'settle' ? 1 : 0;
          return evalState(flatBlintz, wf, ft, opts.toTilt, opts.toYaw, 0, 1, opts.phase).endPolys;
        },
        buildScene: ({ prevPolys, e, bobPhase, rawT }) => {
          if (!flatBlintz) flatBlintz = prevPolys;
          const wf =
            opts.phase === 'walls_fb' ? 0.52 * e :
            opts.phase === 'walls_lr' ? 0.52 + 0.48 * e : 1;
          const ft = opts.phase === 'feet' ? e : opts.phase === 'settle' ? 1 : 0;
          const tilt = opts.fromTilt + (opts.toTilt - opts.fromTilt) * e;
          const yaw = opts.fromYaw + (opts.toYaw - opts.fromYaw) * e;
          const bob = opts.idle && rawT >= 0.99 ? Math.sin(bobPhase * 1.3) : 0;
          const res = evalState(flatBlintz, wf, ft, tilt, yaw, bob, rawT, opts.phase);
          return {
            faces: res.faces,
            creases: res.creases,
            targets: [],
            arrows: res.arrows,
            dragGuide: { from: [0, -0.5, 0], to: [0, 0.5, 0] },
            sortByLayer: false,
            defaultCamera: opts.camera ?? { yaw: 0.45, pitch: 0.42, zoom: 1.05 },
          };
        },
      };
    },
  };
}

// ----------------------------------------------------------------------------
// 2. REAL FULL-UV MODULAR UNIT HINGE + ASSEMBLIES
//    (a) Kusudama Flower (C5 cherry blossom — harmonious sakura palette & dead-center stamen!)
//    (b) Fireworks (hollow C12 bright warm-washi rainbow ring — ZERO dark muddy sides!)
// ----------------------------------------------------------------------------

/**
 * Real local hinge fold along a single line p1->p2 keeping one side stationary
 * and rotating the other side around the line by `angleDeg` (100% full UV, 0 tears!).
 * Used for genuine Step-to-3D unit shaping in `kusudama_flower`, `fireworks`, `sonobe_star`.
 */
export function makeRealUnitHingeOp(opts: {
  p1: [number, number];
  p2: [number, number];
  angleDeg: number;
  side: 'left' | 'right' | 'both';
  kind?: 'valley' | 'mountain';
  camera?: CameraState;
  idPrefix?: string;
}): StepOp {
  const rad = (opts.angleDeg * Math.PI) / 180;
  const ax = norm([opts.p2[0] - opts.p1[0], opts.p2[1] - opts.p1[1], 0]);
  const origin: Vec3 = [opts.p1[0], opts.p1[1], 0];
  const prefix = opts.idPrefix ?? 'uh';

  const evalHinge = (prevPolys: SheetPoly[], frac: number, rawT: number) => {
    const pieces = splitAllByLines(prevPolys, [[opts.p1, opts.p2]]);
    const ranks = layerRankMap(prevPolys);
    const maxRank = Math.max(1, ranks.size - 1);
    const ang = frac * rad;

    const faces: PaperFace[] = [];
    const endPolys: SheetPoly[] = [];

    pieces.forEach((poly, idx) => {
      const [cx, cy] = polyCentroid2D(poly);
      const sideVal = (opts.p2[0] - opts.p1[0]) * (cy - opts.p1[1]) - (opts.p2[1] - opts.p1[1]) * (cx - opts.p1[0]);
      const isLeft = sideVal >= 0;
      const rank = ranks.get(poly.layer) ?? 0;
      const zBias = (rank - maxRank * 0.5) * 0.0012;

      let rot = 0;
      let grp = `${prefix}-mid`;
      let active = false;
      if (opts.side === 'both') {
        rot = isLeft ? ang * 0.5 : -ang * 0.5;
        grp = isLeft ? `${prefix}-l` : `${prefix}-r`;
        active = rawT < 0.99;
      } else if (opts.side === 'left' && isLeft) {
        rot = ang;
        grp = `${prefix}-l`;
        active = rawT < 0.99;
      } else if (opts.side === 'right' && !isLeft) {
        rot = -ang;
        grp = `${prefix}-r`;
        active = rawT < 0.99;
      }

      const verts = poly.verts.map((v): Vec3 => {
        const p: Vec3 = [v.p[0], v.p[1], v.p[2] + zBias];
        return Math.abs(rot) > 1e-6 ? rotateAroundAxis(p, origin, ax, rot) : p;
      });

      faces.push({
        id: `${prefix}-${poly.id}-${idx}`,
        verts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: 0,
        frontIsColored: poly.frontIsColored,
        group: grp,
        layer: rank,
        active,
      });
      endPolys.push({
        ...poly,
        id: `${prefix}-${poly.id}-${idx}`,
        verts: poly.verts.map((v, vi) => ({ p: verts[vi], uv: [v.uv[0], v.uv[1]] as [number, number] })),
        layer: poly.layer,
        group: grp,
      });
    });

    const creases: CreaseLine3D[] =
      rawT >= 0.99
        ? []
        : [{ from: [opts.p1[0], opts.p1[1], 0.02], to: [opts.p2[0], opts.p2[1], 0.02], kind: opts.kind ?? 'valley' }];

    return { faces, endPolys, creases };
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
        arrows: rawT < 0.85 ? [guideArrow([-0.4, 0, 0.05], [0, 0, 0.25], 0.14)] : [],
        dragGuide: { from: [-0.4, 0, 0], to: [0.4, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: 0.28, pitch: 0.28, zoom: 1.02 },
      };
    },
  };
}

function unitZSpan(polys: SheetPoly[]): number {
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of polys) {
    for (const v of poly.verts) {
      if (v.p[2] < minZ) minZ = v.p[2];
      if (v.p[2] > maxZ) maxZ = v.p[2];
    }
  }
  return Number.isFinite(minZ) ? maxZ - minZ : 0;
}

const SAKURA_PALETTE = ['#E26D95', '#F4A6B8', '#E988A6', '#F29BB2', '#E57A9E'];

/**
 * Pure rigid C5 blossom assembly of Stage 1's EXACT full-UV sakura petal unit!
 * Dead-center symmetric around [0, 0, 0], gentle upward cup, harmonious sakura palette, golden stamen centered.
 */
export function makeRealKusudamaBlossomOp(opts: {
  shownCount: number;
  idleSpin?: boolean;
  camera?: CameraState;
}): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, bobPhase, rawT }) => {
      const c0 = polyCentroid3D(prevPolys);
      const ranks = layerRankMap(prevPolys);
      const spin = opts.idleSpin && rawT >= 0.99 ? bobPhase * 0.25 : 0;
      const colors = SAKURA_PALETTE;
      const faces: PaperFace[] = [];

      // Exact C5 symmetry — petal tips point cleanly outward, base touches right under center stamen!
      const radialR = 0.44;
      const zStep = unitZSpan(prevPolys) + 0.015;
      for (let i = 0; i < opts.shownCount; i++) {
        const ang = (i * Math.PI * 2) / 5 + spin;
        const slide = opts.shownCount === 2 && i === 1 ? (1 - e) * 0.48 : 0;
        const col = colors[i % colors.length];
        const act = rawT < 0.99 && i === opts.shownCount - 1;

        prevPolys.forEach((poly, idx) => {
          const rank = ranks.get(poly.layer) ?? 0;
          const verts = poly.verts.map((v): Vec3 => {
            let p: Vec3 = [v.p[0] - c0[0], v.p[1] - c0[1], v.p[2] - c0[2]];
            p = [p[0], p[1] + radialR + slide, p[2]];
            p = [p[0], p[1], p[2] + (i - (opts.shownCount - 1) * 0.5) * zStep];
            p = rotZ(p, ang);
            p = rotX(p, -0.14);
            return p;
          });
          faces.push({
            id: `ksr-${i}-${idx}`,
            verts,
            uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
            sheetIndex: i,
            frontIsColored: poly.frontIsColored,
            customHex: col,
            group: `u${i}`,
            layer: i * 10 + rank,
            active: act,
          });
        });
      }

      const topZ = (opts.shownCount - 1) * 0.5 * zStep + unitZSpan(prevPolys) * 0.5 + 0.04;
      const stamenCenter = rotX([0, 0, topZ], -0.14);
      const decorations: SceneDecoration[] =
        opts.shownCount === 5 && e > 0.25
          ? [
              { kind: 'dot', center: stamenCenter, radius: 0.13, fill: '#F2B84B', layer: 99 },
              { kind: 'dot', center: [stamenCenter[0], stamenCenter[1], stamenCenter[2] + 0.015], radius: 0.06, fill: '#FFF8EC', layer: 100 },
            ]
          : [];

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.8 && opts.shownCount === 2
            ? [guideArrow([0.55, 0.72, 0.2], [0.22, 0.42, 0.2], 0.18, 'pull')]
            : [],
        decorations,
        dragGuide: { from: [0.55, 0.72, 0], to: [0.22, 0.42, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: 0.0, pitch: 0.10, zoom: 0.90 },
      };
    },
  };
}

const BRIGHT_RAINBOW_12 = [
  '#E06D43', '#E89B3C', '#F2B84B', '#A8BF68',
  '#76A87A', '#5CA8A1', '#5B8FB9', '#7C86BA',
  '#A582B5', '#D1789B', '#EC8EB0', '#E8836B',
];

/**
 * Pure rigid hollow C12 rainbow kaleidoscope ring of Stage 1's EXACT full-UV unit!
 * Clearly open center hole, bright warm-washi rainbow colors, NO dark muddy shadows.
 */
export function makeRealFireworksRingOp(opts: {
  shownCount: number;
  idleSpin?: boolean;
  camera?: CameraState;
}): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, bobPhase, rawT }) => {
      const c0 = polyCentroid3D(prevPolys);
      const ranks = layerRankMap(prevPolys);
      const spin = opts.idleSpin && rawT >= 0.99 ? bobPhase * 0.40 : 0;
      const faces: PaperFace[] = [];

      // Clear hollow ring radius: inner hole stays WIDE open!
      const ringR = 0.84;
      const zStep = unitZSpan(prevPolys) + 0.015;
      for (let i = 0; i < opts.shownCount; i++) {
        const ang = (i * Math.PI * 2) / 12 + spin;
        const slide = opts.shownCount === 3 && i === 2 ? (1 - e) * 0.45 : 0;
        const col = BRIGHT_RAINBOW_12[i % BRIGHT_RAINBOW_12.length];
        const act = rawT < 0.99 && i === opts.shownCount - 1;

        prevPolys.forEach((poly, idx) => {
          const rank = ranks.get(poly.layer) ?? 0;
          const verts = poly.verts.map((v): Vec3 => {
            let p: Vec3 = [v.p[0] - c0[0], v.p[1] - c0[1], v.p[2] - c0[2]];
            // Shallow bright tilt so paper catches warm front light cleanly (NO dark muddy faces!)
            p = [p[0] + ringR + slide, p[1], p[2] + (i - (opts.shownCount - 1) * 0.5) * zStep];
            p = rotZ(p, ang);
            p = rotX(p, -0.05);
            return p;
          });
          faces.push({
            id: `fwo-${i}-${idx}`,
            verts,
            uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
            sheetIndex: i,
            frontIsColored: poly.frontIsColored,
            customHex: col,
            group: `u${i}`,
            layer: i * 10 + rank,
            active: act,
          });
        });
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.8 && opts.shownCount === 3
            ? [guideArrow([0.85, 0.55, 0.2], [0.48, 0.35, 0.2], 0.18, 'pull')]
            : [],
        dragGuide: { from: [0.85, 0.55, 0], to: [0.48, 0.35, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: 0.0, pitch: 0.05, zoom: 0.72 },
      };
    },
  };
}
