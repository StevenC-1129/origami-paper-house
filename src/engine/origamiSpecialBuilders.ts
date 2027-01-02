import {
  CameraState,
  Vec3,
  cross,
  dot,
  faceNormal,
  lerp,
  lerp3,
  norm,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperFace, SceneDecoration } from './craneGeometry';
import type { CreaseLine2D, PaperFormat } from '../data/origamiCatalog';
import type { AirplaneWingOpts } from './airplaneModelsGeometry';
import { pickContrastHex } from './modularModelsGeometry';
import {
  SheetPoly,
  StepOp,
  splitPolyByLine,
  toPaperFaces,
} from './origamiFoldEngine';

/**
 * 1. Continuous 3D Airplane Opening Op
 * Transitions smoothly from the flat folded fuselage (`prevPolys`) to the G3-verified
 * symmetric colored-wing / white-keel 3D airplane (`buildFoldedAirplane`).
 */
export function makeAirplaneOpenOp(opts: {
  wing: Omit<AirplaneWingOpts, 'wingFoldRatio' | 'activePart'>;
  wingletRatio?: number;
  elevatorDeg?: number;
  noseLock?: boolean;
  camera?: CameraState;
  flightMode?: 'glide' | 'swoop' | 'stealth';
  phase?: 'wings' | 'flight';
  settled?: boolean;
}): StepOp {
  const keelX = Math.min(0.18, Math.max(0.14, opts.wing.keelH * 0.72));
  const wingletX = 0.6;
  const dihed = ((opts.wing.dihedralDeg ?? 6) * Math.PI) / 180;
  const isWingsPhase = opts.phase === 'wings' && !opts.settled;

  const buildWingsPolys = (prevPolys: SheetPoly[], e: number): SheetPoly[] => {
    const rightHalf: SheetPoly[] = [];
    const leftHalf: SheetPoly[] = [];
    for (const poly of prevPolys) {
      const avgU = poly.verts.reduce((s, v) => s + v.uv[0], 0) / poly.verts.length;
      if (avgU >= 50) rightHalf.push(poly);
      else leftHalf.push(poly);
    }
    rightHalf.sort((a, b) => a.layer - b.layer);
    leftHalf.sort((a, b) => b.layer - a.layer);

    const out: SheetPoly[] = [];
    const processHalf = (halfPolys: SheetPoly[], isRightHalf: boolean) => {
      const sideTag = isRightHalf ? 'l' : 'r';
      const wingAng = (Math.PI * 0.5 - dihed) * e * (isRightHalf ? -1 : 1);
      const maxRank = Math.max(0, halfPolys.length - 1);
      halfPolys.forEach((poly, rank) => {
        const z0 = isRightHalf ? rank * 0.0004 : -0.002 - rank * 0.0004;
        const rRoot = splitPolyByLine(poly, [keelX, -2], [keelX, 2]);
        const pieces: Array<{ p: SheetPoly; part: 'keel' | 'wing' | 'winglet' }> = [];
        if (rRoot.left) pieces.push({ p: rRoot.left, part: 'keel' });
        if (rRoot.right) {
          const rTip = splitPolyByLine(rRoot.right, [wingletX, -2], [wingletX, 2]);
          if (rTip.left) pieces.push({ p: rTip.left, part: 'wing' });
          if (rTip.right) pieces.push({ p: rTip.right, part: 'winglet' });
          if (!rTip.left && !rTip.right) pieces.push({ p: rRoot.right, part: 'wing' });
        }
        if (!rRoot.left && !rRoot.right) {
          const cx = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
          if (cx <= keelX) pieces.push({ p: poly, part: 'keel' });
          else if (cx <= wingletX) pieces.push({ p: poly, part: 'wing' });
          else pieces.push({ p: poly, part: 'winglet' });
        }

        for (const { p, part } of pieces) {
          const verts = p.verts.map((v) => {
            let pt: Vec3 = [v.p[0], v.p[1], z0];
            if (part !== 'keel') {
              pt = rotateAroundAxis(pt, [keelX, 0, z0], [0, 1, 0], wingAng);
            }
            // Move wing-root spine to x=0 and rotate body flat for +Z colored tops
            pt = [pt[0] - keelX * e, pt[1], pt[2]];
            pt = rotateAroundAxis(pt, [0, 0, 0], [0, 1, 0], -Math.PI * 0.5 * e);
            return { p: pt, uv: [v.uv[0], v.uv[1]] as [number, number] };
          });
          const tag = `air-${part}-${sideTag}`;
          out.push({
            id: `pl-${part}-${sideTag}-${p.id}-${rank}`,
            verts,
            frontIsColored: p.frontIsColored,
            layer: (part === 'keel' ? 0 : 10) + (maxRank - rank) * 0.1,
            sheetIndex: p.sheetIndex,
            group: `${part}-${sideTag}`,
            tags: [...p.tags.filter((t) => !t.startsWith('air-')), tag],
            customHex: p.customHex,
          });
        }
      });
    };

    processHalf(rightHalf, true);
    processHalf(leftHalf, false);
    return out;
  };

  const buildFlightPolys = (
    prevPolys: SheetPoly[],
    e: number,
    bobPhase: number,
    rawT: number
  ): SheetPoly[] => {
    const hingeSpan = wingletX - keelX;
    const hingeX = hingeSpan * Math.cos(dihed);
    const hingeZ = hingeSpan * Math.sin(dihed);
    const foldWinglets = Boolean(opts.wingletRatio && !opts.settled);
    const wingletAng = foldWinglets ? Math.PI * 0.5 * (opts.wingletRatio ?? 0) * e : 0;

    const useIdle = rawT >= 0.99 && Math.abs(bobPhase) > 1e-6;
    const midRoll = !foldWinglets && !opts.settled ? Math.sin(e * Math.PI) * 0.06 : 0;
    const rotYaw = useIdle
      ? opts.flightMode === 'swoop'
        ? Math.sin(bobPhase) * 0.12
        : opts.flightMode === 'stealth'
        ? Math.sin(bobPhase * 0.9) * 0.1
        : Math.sin(bobPhase * 0.8) * 0.08
      : midRoll;
    const rotPitch = useIdle
      ? opts.flightMode === 'swoop'
        ? Math.sin(bobPhase * 1.1) * 0.08
        : 0.05 * Math.sin(bobPhase * 1.1)
      : midRoll * 0.5;
    const liftY = useIdle ? Math.sin(bobPhase * 1.2) * 0.03 : 0;

    return prevPolys.map((poly) => {
      const isLeftWinglet = poly.tags.includes('air-winglet-l');
      const isRightWinglet = poly.tags.includes('air-winglet-r');
      return {
        ...poly,
        verts: poly.verts.map((v) => {
          let p: Vec3 = [v.p[0], v.p[1], v.p[2]];
          if (foldWinglets && isLeftWinglet) {
            p = rotateAroundAxis(p, [-hingeX, 0, hingeZ], [0, 1, 0], wingletAng);
          } else if (foldWinglets && isRightWinglet) {
            p = rotateAroundAxis(p, [hingeX, 0, hingeZ], [0, 1, 0], -wingletAng);
          }
          if (Math.abs(rotYaw) > 1e-4) {
            p = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rotYaw);
          }
          if (Math.abs(rotPitch) > 1e-4) {
            p = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], rotPitch);
          }
          return { p: [p[0], p[1] + liftY, p[2]] as Vec3, uv: [v.uv[0], v.uv[1]] as [number, number] };
        }),
      };
    });
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) =>
      isWingsPhase ? buildWingsPolys(prevPolys, 1) : buildFlightPolys(prevPolys, 1, 0, 1),
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const polys = isWingsPhase
        ? buildWingsPolys(prevPolys, e)
        : buildFlightPolys(prevPolys, e, bobPhase, rawT);
      const yTail = opts.wing.tailY;
      const yNose = opts.wing.noseY;
      const foldWinglets = !isWingsPhase && Boolean(opts.wingletRatio && !opts.settled);

      const faces: PaperFace[] = polys.map((poly) => ({
        id: poly.id,
        verts: poly.verts.map((v) => v.p),
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: poly.sheetIndex,
        frontIsColored: poly.frontIsColored,
        customHex: poly.customHex ?? primaryHex,
        group: poly.group,
        layer: poly.layer,
        active: isWingsPhase
          ? (poly.tags.some((t) => t.startsWith('air-wing') || t.startsWith('air-winglet')) && rawT < 0.99)
          : foldWinglets && poly.tags.some((t) => t.startsWith('air-winglet')) && rawT < 0.99,
      }));

      const spineEnd = (y: number): Vec3 =>
        rotateAroundAxis([keelX - keelX * e, y, 0.008], [0, 0, 0], [0, 1, 0], -Math.PI * 0.5 * e);
      const spineFrom = spineEnd(yTail);
      const spineTo = spineEnd(yNose);
      const yMid = lerp(yTail, yNose, 0.38);

      return {
        faces,
        creases:
          isWingsPhase && rawT < 0.95
            ? [
                {
                  from: spineFrom,
                  to: spineTo,
                  kind: 'valley',
                  label: '谷',
                  labelT: 0.45,
                },
              ]
            : [],
        targets: [],
        arrows:
          isWingsPhase && rawT < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.08, yMid * 0.25, 0.36], [-0.46, yMid * 0.2, 0.44], [-0.78, yMid * 0.15, 0.08]),
                  arrowCurve: sampleQuadBezier([-0.1, yMid * 0.28, 0.38], [-0.46, yMid * 0.24, 0.48], [-0.76, yMid * 0.18, 0.1]),
                  kind: 'fold',
                },
                {
                  path: sampleQuadBezier([0.08, yMid * 0.25, 0.36], [0.46, yMid * 0.2, 0.44], [0.78, yMid * 0.15, 0.08]),
                  arrowCurve: sampleQuadBezier([0.1, yMid * 0.28, 0.38], [0.46, yMid * 0.24, 0.48], [0.76, yMid * 0.18, 0.1]),
                  kind: 'fold',
                },
              ]
            : [],
        dragGuide: { from: [-0.25, 0, 0.2], to: [-0.85, 0, 0.1] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: -0.44, pitch: 0.36, zoom: 0.98 },
      };
    },
  };
}

/**
 * 2. Ring Glider 3D Hoop Builder (紙筒火箭滑翔器)
 * Splits prevPolys into N=12 vertical strips and rigidly bends them into a 12-sided hoop.
 */
export function makeRingGliderHoopOp(opts?: { lockPhase?: boolean; camera?: CameraState }): StepOp {
  const N = 12;
  const W = 0.696;
  const segW = (2 * W) / N;

  const splitIntoStrips = (polys: SheetPoly[]): Array<{ poly: SheetPoly; k: number }> => {
    let cur = polys;
    for (let k = 1; k < N; k++) {
      const xk = -W + k * segW;
      const next: SheetPoly[] = [];
      for (const p of cur) {
        const res = splitPolyByLine(p, [xk, -2], [xk, 2]);
        if (res.left) next.push(res.left);
        if (res.right) next.push(res.right);
        if (!res.left && !res.right) next.push(p);
      }
      cur = next;
    }
    return cur.map((poly) => {
      const cx = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
      const k = Math.max(0, Math.min(N - 1, Math.floor((cx + W) / segW)));
      return { poly, k };
    });
  };

  const bendStrips = (
    prevPolys: SheetPoly[],
    bendFrac: number,
    tiltFrac: number,
    spin: number,
    primaryHex: string,
    isLock: boolean,
    rawT: number
  ): PaperFace[] => {
    const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
    const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

    const m = Math.floor(N / 2);
    const dTheta = ((2 * Math.PI) / N) * bendFrac;
    const hinges: Array<[number, number]> = new Array(N + 1);
    const us: Array<[number, number]> = new Array(N);
    const ns: Array<[number, number]> = new Array(N);
    hinges[m] = [0, 0];
    for (let k = 0; k < N; k++) {
      const tk = (k - m + 0.5) * dTheta;
      us[k] = [Math.cos(tk), -Math.sin(tk)];
      ns[k] = [Math.sin(tk), Math.cos(tk)];
    }
    for (let k = m; k < N; k++) {
      hinges[k + 1] = [hinges[k][0] + segW * us[k][0], hinges[k][1] + segW * us[k][1]];
    }
    for (let k = m - 1; k >= 0; k--) {
      hinges[k] = [hinges[k + 1][0] - segW * us[k][0], hinges[k + 1][1] - segW * us[k][1]];
    }

    const strips = splitIntoStrips(prevPolys);
    const tx = 0;
    const ty = 0.65 * tiltFrac;
    const tz = 0.22 * tiltFrac;
    const rotZ = 0.42 * tiltFrac;
    const rotY = 0.45 * tiltFrac + spin * 0.25;
    const rotX = 0.38 * tiltFrac;

    const xform = (pt: Vec3): Vec3 => {
      let q: Vec3 = [pt[0] + tx, pt[1] + ty, pt[2] + tz];
      if (Math.abs(rotZ) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [0, 0, 1], rotZ);
      if (Math.abs(rotY) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], rotY);
      if (Math.abs(rotX) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], rotX);
      return q;
    };

    return strips.map(({ poly, k }, idx) => {
      const rank = layerRank.get(poly.layer) ?? 0;
      const z0 = rank * 0.0018;
      const xStart = -W + k * segW;
      const h = hinges[k];
      const u = us[k];
      const n = ns[k];
      const verts: Vec3[] = poly.verts.map((v) => {
        const s = v.p[0] - xStart;
        return xform([h[0] + s * u[0] + z0 * n[0], v.p[1], h[1] + s * u[1] + z0 * n[1]]);
      });
      return {
        id: `rg-${k}-${poly.id}-${idx}`,
        verts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: poly.sheetIndex,
        frontIsColored: poly.frontIsColored,
        customHex: poly.customHex ?? primaryHex,
        group: `strip-${k}`,
        layer: rank * 0.1,
        active: !isLock && rawT < 0.99,
      };
    });
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const isLock = Boolean(opts?.lockPhase);
      const bendFrac = isLock ? 1 : e;
      const tiltFrac = isLock ? 1 : e;
      const spin = isLock
        ? lerp(0, 0.55, e) + (rawT >= 0.99 ? Math.sin(bobPhase * 0.9) * 0.35 : 0)
        : 0;
      const faces = bendStrips(prevPolys, bendFrac, tiltFrac, spin, primaryHex, isLock, rawT);
      return {
        faces,
        creases: [],
        targets: [],
        arrows: isLock
          ? []
          : [
              {
                path: sampleQuadBezier([-0.72, -0.5, 0.1], [0, -0.22, 0.65], [0.72, -0.5, 0.1]),
                arrowCurve: sampleQuadBezier([-0.68, -0.44, 0.16], [0, -0.16, 0.72], [0.68, -0.44, 0.16]),
                kind: 'pull',
              },
            ],
        dragGuide: { from: [-0.7, -0.5, 0], to: [0.7, -0.5, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.25, pitch: 0.24, zoom: 0.98 },
      };
    },
  };
}

/**
 * 3. Watertight 3D Masu Box Op (日式和紙收納盒)
 * Exact 1-DOF rigid assembly directly from S5 unfolded diamond-blintz prevPolys.
 */
export function makeMasuBoxAssembleOp(opts?: {
  phase: 'walls' | 'front' | 'back';
  camera?: CameraState;
  settled?: boolean;
}): StepOp {
  const s = 0.26;
  const splitByLines = (polys: SheetPoly[]): SheetPoly[] => {
    const lines: Array<[[number, number], [number, number]]> = [
      [[-s, -2], [-s, 2]],
      [[s, -2], [s, 2]],
      [[-2, -s], [2, -s]],
      [[-2, s], [2, s]],
      [[-2, -2 * s], [2, -2 * s]],
      [[-2, 2 * s], [2, 2 * s]],
      [[-2, -3 * s], [2, -3 * s]],
      [[-2, 3 * s], [2, 3 * s]],
    ];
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
    // Split 4 corner squares along their corner diagonals
    const out: SheetPoly[] = [];
    for (const p of cur) {
      const cx = p.verts.reduce((sum, v) => sum + v.p[0], 0) / p.verts.length;
      const cy = p.verts.reduce((sum, v) => sum + v.p[1], 0) / p.verts.length;
      if (Math.abs(cx) > s + 1e-4 && Math.abs(cy) > s + 1e-4 && Math.abs(cy) < 2 * s - 1e-4) {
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

  const buildBox = (
    prevPolys: SheetPoly[],
    wallFrac: number,
    frontWallFrac: number,
    frontFlapFrac: number,
    backWallFrac: number,
    backFlapFrac: number,
    tiltAng: number,
    color: string,
    bob: number,
    phase: 'walls' | 'front' | 'back',
    rawT: number
  ): PaperFace[] => {
    const pieces = splitByLines(prevPolys);
    const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
    const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

    const alpha = wallFrac * (Math.PI * 0.5);
    const betaF = frontWallFrac * (Math.PI * 0.5);
    const betaB = backWallFrac * (Math.PI * 0.5);
    const flapAngF = frontFlapFrac * (Math.PI * 0.985);
    const flapAngB = backFlapFrac * (Math.PI * 0.985);
    const floorAngF = frontFlapFrac * (Math.PI * 0.5);
    const floorAngB = backFlapFrac * (Math.PI * 0.5);

    const rimF = rotateAroundAxis([0, -2 * s, 0], [0, -s, 0], [-1, 0, 0], betaF);
    const hingeF = rotateAroundAxis(
      rotateAroundAxis([0, -3 * s, 0], [0, -s, 0], [-1, 0, 0], betaF),
      rimF,
      [-1, 0, 0],
      flapAngF
    );
    const rimB = rotateAroundAxis([0, 2 * s, 0], [0, s, 0], [1, 0, 0], betaB);
    const hingeB = rotateAroundAxis(
      rotateAroundAxis([0, 3 * s, 0], [0, s, 0], [1, 0, 0], betaB),
      rimB,
      [1, 0, 0],
      flapAngB
    );

    const tiltFrac = tiltAng / 0.58;
    const tilt = (p: Vec3): Vec3 => {
      let q = p;
      const zRot = -0.38 * tiltFrac + bob * 0.06;
      if (Math.abs(zRot) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [0, 0, 1], zRot);
      if (Math.abs(tiltAng) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], -tiltAng);
      return [q[0], q[1] - 0.02 * tiltFrac + bob * 0.015, q[2]];
    };

    let assignedBase = false;
    let assignedWallB = false;

    return pieces.map((poly, idx) => {
      const cx = poly.verts.reduce((sum, v) => sum + v.p[0], 0) / poly.verts.length;
      const cy = poly.verts.reduce((sum, v) => sum + v.p[1], 0) / poly.verts.length;
      const rank = layerRank.get(poly.layer) ?? 0;
      const z0 = rank * 0.0008;

      let group = 'base';
      let id = `mb-${poly.id}-${idx}`;
      let active = false;
      let verts: Vec3[];

      if (Math.abs(cx) <= s && Math.abs(cy) <= s) {
        group = 'base';
        if (!assignedBase && poly.layer === 0) {
          id = 'mb-base';
          assignedBase = true;
        }
        verts = poly.verts.map((v) => tilt([v.p[0], v.p[1], z0]));
      } else if (cx < -s && Math.abs(cy) <= s) {
        group = 'wall-l';
        active = phase === 'walls' && rawT < 0.99;
        verts = poly.verts.map((v) => tilt(rotateAroundAxis([v.p[0], v.p[1], z0], [-s, 0, 0], [0, 1, 0], alpha)));
      } else if (cx > s && Math.abs(cy) <= s) {
        group = 'wall-r';
        active = phase === 'walls' && rawT < 0.99;
        verts = poly.verts.map((v) => tilt(rotateAroundAxis([v.p[0], v.p[1], z0], [s, 0, 0], [0, -1, 0], alpha)));
      } else if (Math.abs(cx) <= s && cy < -s && cy >= -2 * s) {
        group = 'wall-f';
        active = phase === 'front' && rawT < 0.99;
        verts = poly.verts.map((v) => tilt(rotateAroundAxis([v.p[0], v.p[1], z0], [0, -s, 0], [-1, 0, 0], betaF)));
      } else if (cy < -2 * s && cy >= -3 * s) {
        const isFlapSide = Math.abs(cx) > s;
        group = isFlapSide ? 'flap-f-side' : 'flap-f-wall';
        active = phase === 'front' && rawT < 0.99;
        if (isFlapSide) {
          const sx = cx < 0 ? -1 : 1;
          const Ox = sx * s;
          const Oy = -s;
          const vVec: Vec3 = [0, -Math.cos(betaF), Math.sin(betaF)];
          const d: Vec3 =
            betaF <= 1e-6
              ? [sx * Math.cos(alpha) * Math.SQRT1_2, -Math.SQRT1_2, Math.sin(alpha) * Math.SQRT1_2]
              : [
                  -sx * Math.sqrt(Math.max(0, Math.sin(betaF) / (1 + Math.sin(betaF)))),
                  -Math.cos(betaF) / (Math.SQRT2 * (1 + Math.sin(betaF))),
                  Math.SQRT1_2,
                ];
          const wB: Vec3 = [Math.SQRT2 * d[0] - vVec[0], Math.SQRT2 * d[1] - vVec[1], Math.SQRT2 * d[2] - vVec[2]];
          const nRaw = cross(wB, vVec);
          const nB = norm([nRaw[0] * -sx, nRaw[1] * -sx, nRaw[2] * -sx]);
          verts = poly.verts.map((vv) => {
            const pp = sx * vv.p[0] - s;
            const qq = -vv.p[1] - s;
            let pt: Vec3 = [
              Ox + qq * vVec[0] + pp * wB[0] + z0 * nB[0],
              Oy + qq * vVec[1] + pp * wB[1] + z0 * nB[1],
              qq * vVec[2] + pp * wB[2] + z0 * nB[2],
            ];
            if (flapAngF > 1e-6) pt = rotateAroundAxis(pt, rimF, [-1, 0, 0], flapAngF);
            return tilt(pt);
          });
        } else {
          verts = poly.verts.map((v) => {
            let pt = rotateAroundAxis([v.p[0], v.p[1], z0], [0, -s, 0], [-1, 0, 0], betaF);
            pt = rotateAroundAxis(pt, rimF, [-1, 0, 0], flapAngF);
            return tilt(pt);
          });
        }
      } else if (cy < -3 * s) {
        group = 'flap-f-floor';
        active = phase === 'front' && rawT < 0.99;
        verts = poly.verts.map((v) => {
          let pt = rotateAroundAxis([v.p[0], v.p[1], z0], [0, -s, 0], [-1, 0, 0], betaF);
          pt = rotateAroundAxis(pt, rimF, [-1, 0, 0], flapAngF);
          pt = rotateAroundAxis(pt, hingeF, [1, 0, 0], floorAngF);
          return tilt(pt);
        });
      } else if (Math.abs(cx) <= s && cy > s && cy <= 2 * s) {
        group = 'wall-b';
        if (!assignedWallB && poly.layer === 0) {
          id = 'mb-wb';
          assignedWallB = true;
        }
        active = phase === 'back' && rawT < 0.99;
        verts = poly.verts.map((v) => tilt(rotateAroundAxis([v.p[0], v.p[1], z0], [0, s, 0], [1, 0, 0], betaB)));
      } else if (cy > 2 * s && cy <= 3 * s) {
        const isFlapSide = Math.abs(cx) > s;
        group = isFlapSide ? 'flap-b-side' : 'flap-b-wall';
        active = phase === 'back' && rawT < 0.99;
        if (isFlapSide) {
          const sx = cx < 0 ? -1 : 1;
          const Ox = sx * s;
          const Oy = s;
          const vVec: Vec3 = [0, Math.cos(betaB), Math.sin(betaB)];
          const d: Vec3 =
            betaB <= 1e-6
              ? [sx * Math.cos(alpha) * Math.SQRT1_2, Math.SQRT1_2, Math.sin(alpha) * Math.SQRT1_2]
              : [
                  -sx * Math.sqrt(Math.max(0, Math.sin(betaB) / (1 + Math.sin(betaB)))),
                  Math.cos(betaB) / (Math.SQRT2 * (1 + Math.sin(betaB))),
                  Math.SQRT1_2,
                ];
          const wB: Vec3 = [Math.SQRT2 * d[0] - vVec[0], Math.SQRT2 * d[1] - vVec[1], Math.SQRT2 * d[2] - vVec[2]];
          const nRaw = cross(wB, vVec);
          const nB = norm([nRaw[0] * sx, nRaw[1] * sx, nRaw[2] * sx]);
          verts = poly.verts.map((vv) => {
            const pp = sx * vv.p[0] - s;
            const qq = vv.p[1] - s;
            let pt: Vec3 = [
              Ox + qq * vVec[0] + pp * wB[0] + z0 * nB[0],
              Oy + qq * vVec[1] + pp * wB[1] + z0 * nB[1],
              qq * vVec[2] + pp * wB[2] + z0 * nB[2],
            ];
            if (flapAngB > 1e-6) pt = rotateAroundAxis(pt, rimB, [1, 0, 0], flapAngB);
            return tilt(pt);
          });
        } else {
          verts = poly.verts.map((v) => {
            let pt = rotateAroundAxis([v.p[0], v.p[1], z0], [0, s, 0], [1, 0, 0], betaB);
            pt = rotateAroundAxis(pt, rimB, [1, 0, 0], flapAngB);
            return tilt(pt);
          });
        }
      } else if (cy > 3 * s) {
        group = 'flap-b-floor';
        active = phase === 'back' && rawT < 0.99;
        verts = poly.verts.map((v) => {
          let pt = rotateAroundAxis([v.p[0], v.p[1], z0], [0, s, 0], [1, 0, 0], betaB);
          pt = rotateAroundAxis(pt, rimB, [1, 0, 0], flapAngB);
          pt = rotateAroundAxis(pt, hingeB, [-1, 0, 0], floorAngB);
          return tilt(pt);
        });
      } else {
        // 4 corner gussets (exact 1-DOF closed form, zero stretch & zero tear)
        const sx = cx < 0 ? -1 : 1;
        const sy = cy < 0 ? -1 : 1;
        const beta = sy < 0 ? betaF : betaB;
        const Ox = sx * s;
        const Oy = sy * s;
        const pC = sx * cx - s;
        const qC = sy * cy - s;
        const u: Vec3 = [sx * Math.cos(alpha), 0, Math.sin(alpha)];
        const vVec: Vec3 = [0, sy * Math.cos(beta), Math.sin(beta)];
        let d: Vec3;
        if (beta <= 1e-6) {
          d = [sx * Math.cos(alpha) * Math.SQRT1_2, sy * Math.SQRT1_2, Math.sin(alpha) * Math.SQRT1_2];
        } else {
          const sb = Math.sin(beta);
          const cb = Math.cos(beta);
          d = [
            -sx * Math.sqrt(Math.max(0, sb / (1 + sb))),
            (sy * cb) / (Math.SQRT2 * (1 + sb)),
            Math.SQRT1_2,
          ];
        }
        const isA = pC >= qC;
        group = isA ? `gusset-a-${sx}${sy}` : `gusset-b-${sx}${sy}`;
        active = (phase === 'walls' || (sy < 0 ? phase === 'front' : phase === 'back')) && rawT < 0.99;
        if (isA) {
          const wA: Vec3 = [Math.SQRT2 * d[0] - u[0], Math.SQRT2 * d[1] - u[1], Math.SQRT2 * d[2] - u[2]];
          const nRaw = cross(u, wA);
          const sgn = sx * sy;
          const nA = norm([nRaw[0] * sgn, nRaw[1] * sgn, nRaw[2] * sgn]);
          verts = poly.verts.map((vv) => {
            const pp = sx * vv.p[0] - s;
            const qq = sy * vv.p[1] - s;
            return tilt([
              Ox + pp * u[0] + qq * wA[0] + z0 * nA[0],
              Oy + pp * u[1] + qq * wA[1] + z0 * nA[1],
              pp * u[2] + qq * wA[2] + z0 * nA[2],
            ]);
          });
        } else {
          const wB: Vec3 = [Math.SQRT2 * d[0] - vVec[0], Math.SQRT2 * d[1] - vVec[1], Math.SQRT2 * d[2] - vVec[2]];
          const nRaw = cross(wB, vVec);
          const sgn = sx * sy;
          const nB = norm([nRaw[0] * sgn, nRaw[1] * sgn, nRaw[2] * sgn]);
          verts = poly.verts.map((vv) => {
            const pp = sx * vv.p[0] - s;
            const qq = sy * vv.p[1] - s;
            return tilt([
              Ox + qq * vVec[0] + pp * wB[0] + z0 * nB[0],
              Oy + qq * vVec[1] + pp * wB[1] + z0 * nB[1],
              qq * vVec[2] + pp * wB[2] + z0 * nB[2],
            ]);
          });
        }
      }

      return {
        id,
        verts,
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: poly.sheetIndex,
        frontIsColored: poly.frontIsColored,
        customHex: poly.customHex ?? color,
        group,
        layer: rank * 0.1,
        active,
      };
    });
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const phase = opts?.phase ?? 'back';
      const effE = opts?.settled ? 1 : e;
      const wallFrac = phase === 'walls' ? effE : 1;
      const frontWallFrac = phase === 'walls' ? 0 : phase === 'front' ? Math.min(1, effE * 2) : 1;
      const frontFlapFrac = phase === 'walls' ? 0 : phase === 'front' ? Math.max(0, (effE - 0.5) * 2) : 1;
      const backWallFrac = phase === 'back' ? Math.min(1, effE * 2) : 0;
      const backFlapFrac = phase === 'back' ? Math.max(0, (effE - 0.5) * 2) : 0;
      const tiltAng = phase === 'walls' ? 0.58 * effE : 0.58;
      const bob = phase === 'back' && rawT >= 0.99 ? Math.sin(bobPhase) : 0;
      const faces = buildBox(
        prevPolys,
        wallFrac,
        frontWallFrac,
        frontFlapFrac,
        backWallFrac,
        backFlapFrac,
        tiltAng,
        primaryHex,
        bob,
        phase,
        rawT
      );
      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          phase === 'walls' && rawT < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.55, 0, 0.1], [-0.45, 0.25, 0.42], [-0.26, 0.2, 0.36]),
                  arrowCurve: sampleQuadBezier([-0.52, 0.04, 0.14], [-0.42, 0.28, 0.45], [-0.26, 0.24, 0.39]),
                  kind: 'fold',
                },
                {
                  path: sampleQuadBezier([0.55, 0, 0.1], [0.45, 0.25, 0.42], [0.26, 0.2, 0.36]),
                  arrowCurve: sampleQuadBezier([0.52, 0.04, 0.14], [0.42, 0.28, 0.45], [0.26, 0.24, 0.39]),
                  kind: 'fold',
                },
              ]
            : [],
        dragGuide: { from: [-0.52, 0, 0], to: [-0.26, 0.24, 0.36] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.22, pitch: 0.22, zoom: 1.0 },
      };
    },
  };
}

/**
 * 4. 3D Fortune Teller / Chatterbox Pop-Open Op (東西南北占卜盒)
 * Exact 1-DOF rigid 8-sector vertex kinematics around (0,0) directly from S6 prevPolys.
 */
export function makeFortuneTellerOpenOp(opts?: { camera?: CameraState }): StepOp {
  const splitSectors = (polys: SheetPoly[]): SheetPoly[] => {
    const lines: Array<[[number, number], [number, number]]> = [
      [[0, -2], [0, 2]],
      [[-2, 0], [2, 0]],
      [[-2, -2], [2, 2]],
      [[-2, 2], [2, -2]],
    ];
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
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const sectors = splitSectors(prevPolys);
      const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
      const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

      const alpha = rawT >= 0.99 ? 0.48 + 0.09 * Math.sin(bobPhase * 1.4) : 0.52 * e;
      const sa = Math.sin(alpha);
      const ca = Math.cos(alpha);
      const b = (sa * (Math.SQRT2 + ca)) / (1 + sa * sa);
      const a = (Math.SQRT1_2 - b * sa) / Math.max(1e-6, ca);

      const tiltX = -0.42 * e;
      const tiltY = -0.22 * e + (rawT >= 0.99 ? Math.sin(bobPhase * 0.7) * 0.1 : 0);
      const tilt = (pt: Vec3): Vec3 => {
        let q = pt;
        if (Math.abs(tiltX) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], tiltX);
        if (Math.abs(tiltY) > 1e-6) q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], tiltY);
        return q;
      };

      const faces: PaperFace[] = sectors.map((poly, idx) => {
        const cx = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
        const cy = poly.verts.reduce((s, v) => s + v.p[1], 0) / poly.verts.length;
        const sx = cx < 0 ? -1 : 1;
        const sy = cy < 0 ? -1 : 1;
        const pC = Math.abs(cx);
        const qC = Math.abs(cy);
        const ex: Vec3 = [sx * ca, 0, sa];
        const ey: Vec3 = [0, sy * ca, sa];
        const d: Vec3 = [sx * a, sy * a, b];
        const rank = layerRank.get(poly.layer) ?? 0;
        const z0 = rank * 0.0007;
        const sgn = sx * sy;

        let u: Vec3;
        let vVec: Vec3;
        let nRaw: Vec3;
        if (pC >= qC) {
          u = ex;
          vVec = [Math.SQRT2 * d[0] - ex[0], Math.SQRT2 * d[1] - ex[1], Math.SQRT2 * d[2] - ex[2]];
          nRaw = cross(u, vVec);
        } else {
          u = [Math.SQRT2 * d[0] - ey[0], Math.SQRT2 * d[1] - ey[1], Math.SQRT2 * d[2] - ey[2]];
          vVec = ey;
          nRaw = cross(u, vVec);
        }
        const n = norm([nRaw[0] * sgn, nRaw[1] * sgn, nRaw[2] * sgn]);

        const verts: Vec3[] = poly.verts.map((vv) => {
          const ap = Math.abs(vv.p[0]);
          const aq = Math.abs(vv.p[1]);
          return tilt([
            ap * u[0] + aq * vVec[0] + z0 * n[0],
            ap * u[1] + aq * vVec[1] + z0 * n[1],
            ap * u[2] + aq * vVec[2] + z0 * n[2],
          ]);
        });

        return {
          id: `ft-${poly.id}-${idx}`,
          verts,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
          frontIsColored: poly.frontIsColored,
          customHex: poly.customHex ?? primaryHex,
          group: `pocket-${sx < 0 ? 'l' : 'r'}${sy < 0 ? 'b' : 't'}`,
          layer: rank * 0.1,
          active: rawT < 0.99,
        };
      });

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.75
            ? [
                {
                  path: sampleQuadBezier([-0.24, 0.24, 0.12], [-0.42, 0.42, 0.36], [-0.34, 0.34, 0.34]),
                  arrowCurve: sampleQuadBezier([-0.26, 0.26, 0.14], [-0.44, 0.44, 0.4], [-0.36, 0.36, 0.36]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.24, -0.24, 0.12], [0.42, -0.42, 0.36], [0.34, -0.34, 0.34]),
                  arrowCurve: sampleQuadBezier([0.26, -0.26, 0.14], [0.44, -0.44, 0.4], [0.36, -0.36, 0.36]),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.2, 0.2, 0], to: [-0.5, 0.5, 0.3] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.16, pitch: 0.28, zoom: 1.0 },
      };
    },
  };
}

/**
 * 5. Exact 2-Step Waterbomb Base Collapse Op (for 彈跳小青蛙 top square [y=-0.40..0.96])
 * Preserves rigid edge lengths across theta ∈ [0..π].
 */
export function makeWaterbombCollapseOp(opts?: {
  camera?: CameraState;
}): StepOp {
  const W = 0.696;
  const H = 0.96;
  const yTop = H;
  const ySqBot = H - 2 * W; // 0.96 - 1.392 = -0.432
  const yMid = (yTop + ySqBot) * 0.5; // 0.264
  const yBot = -H;

  const uvTop = 10;
  const uvSqBot = 10 + (80 * (2 * W)) / (2 * H); // 68 exact
  const uvMid = (uvTop + uvSqBot) * 0.5; // 39 exact

  const cpDelta: CreaseLine2D[] = [
    // Exact 4 half-diagonals (valley) + horizontal midline (mountain)
    { x1: 21, y1: uvTop, x2: 50, y2: uvMid, kind: 'valley' },
    { x1: 50, y1: uvMid, x2: 79, y2: uvSqBot, kind: 'valley' },
    { x1: 79, y1: uvTop, x2: 50, y2: uvMid, kind: 'valley' },
    { x1: 50, y1: uvMid, x2: 21, y2: uvSqBot, kind: 'valley' },
    { x1: 21, y1: uvMid, x2: 50, y2: uvMid, kind: 'mountain' },
    { x1: 50, y1: uvMid, x2: 79, y2: uvMid, kind: 'mountain' },
  ];

  const endPolys: SheetPoly[] = [
    // Continuous back sheet (A4 lower body merged with Waterbomb back triangle — zero seam at ySqBot!)
    {
      id: 'frg-body',
      verts: [
        { p: [-W, yBot, 0], uv: [21, 90] },
        { p: [W, yBot, 0], uv: [79, 90] },
        { p: [W, ySqBot, 0], uv: [79, uvSqBot] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
        { p: [-W, ySqBot, 0], uv: [21, uvSqBot] },
      ],
      frontIsColored: false,
      layer: 0,
      sheetIndex: 0,
      group: 'body',
      tags: ['body', 'wb-back'],
    },
    // Left inner pleat
    {
      id: 'frg-wb-lb',
      verts: [
        { p: [-W, ySqBot, 0], uv: [21, uvSqBot] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
        { p: [0, ySqBot, 0], uv: [21, uvMid] },
      ],
      frontIsColored: false,
      layer: 1,
      sheetIndex: 0,
      group: 'wb-mid',
      tags: ['wb-mid'],
    },
    // Left front inner flap (tagged wb-inner so S4 front-leg fold only moves frg-wb-top)
    {
      id: 'frg-wb-lt',
      verts: [
        { p: [0, ySqBot, 0], uv: [21, uvMid] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
        { p: [-W, ySqBot, 0], uv: [21, uvTop] },
      ],
      frontIsColored: false,
      layer: 2,
      sheetIndex: 0,
      group: 'wb-inner',
      tags: ['wb-inner'],
    },
    // Right inner pleat
    {
      id: 'frg-wb-rb',
      verts: [
        { p: [W, ySqBot, 0], uv: [79, uvSqBot] },
        { p: [0, ySqBot, 0], uv: [79, uvMid] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
      ],
      frontIsColored: false,
      layer: 1,
      sheetIndex: 0,
      group: 'wb-mid',
      tags: ['wb-mid'],
    },
    // Right front inner flap (tagged wb-inner so S4 front-leg fold only moves frg-wb-top)
    {
      id: 'frg-wb-rt',
      verts: [
        { p: [0, ySqBot, 0], uv: [79, uvMid] },
        { p: [W, ySqBot, 0], uv: [79, uvTop] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
      ],
      frontIsColored: false,
      layer: 2,
      sheetIndex: 0,
      group: 'wb-inner',
      tags: ['wb-inner'],
    },
    // Top front cap (ONLY polygon tagged wb-front; CW winding -> nZ < 0 -> shows colored face toward +Z)
    {
      id: 'frg-wb-top',
      verts: [
        { p: [-W, ySqBot, 0], uv: [21, uvTop] },
        { p: [0, yMid, 0], uv: [50, uvMid] },
        { p: [W, ySqBot, 0], uv: [79, uvTop] },
      ],
      frontIsColored: false,
      layer: 3,
      sheetIndex: 0,
      group: 'wb-front',
      tags: ['wb-front'],
    },
  ];

  return {
    type: 'custom',
    cpDelta,
    computeEnd: () => endPolys,
    buildScene: ({ e, primaryHex }) => {
      // Exact analytic 1-DOF rigid-body waterbomb collapse: 0.000% edge stretch across all t in [0..1]
      const theta = e * Math.PI;
      const sh = Math.sin(theta * 0.5);
      const ch = Math.cos(theta * 0.5);
      const denom = sh * sh + 2 * ch * ch;
      const uTop = W * (2 * ch * ch - sh * sh) / denom;
      const zTop = W * (2 * Math.SQRT2 * sh * ch) / denom;

      const C: Vec3 = [0, yMid, 0];
      const BL: Vec3 = [-W, ySqBot, 0];
      const BR: Vec3 = [W, ySqBot, 0];
      const TL: Vec3 = [-W, yMid + uTop, zTop];
      const TR: Vec3 = [W, yMid + uTop, zTop];
      // Exact rigid rotation of ML/MR around diagonal hinges BL->C and BR->C (+Z side keeps tucked flaps in front of body)
      const ML = rotateAroundAxis([-W, yMid, 0], BL, [1, 1, 0], theta);
      const MR = rotateAroundAxis([W, yMid, 0], BR, [-1, 1, 0], -theta);

      const faces: PaperFace[] = [
        {
          id: 'frg-body',
          verts: [[-W, yBot, 0], [W, yBot, 0], BR, BL],
          uv: [[21, 90], [79, 90], [79, uvSqBot], [21, uvSqBot]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'body',
          layer: 0,
        },
        {
          id: 'frg-wb-top',
          verts: [TL, C, TR],
          uv: [[21, uvTop], [50, uvMid], [79, uvTop]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-front',
          layer: 3,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-bot',
          verts: [BL, BR, C],
          uv: [[21, uvSqBot], [79, uvSqBot], [50, uvMid]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-back',
          layer: 0.5,
        },
        {
          id: 'frg-wb-l1',
          verts: [BL, C, ML],
          uv: [[21, uvSqBot], [50, uvMid], [21, uvMid]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-mid',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-l2',
          verts: [ML, C, TL],
          uv: [[21, uvMid], [50, uvMid], [21, uvTop]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-inner',
          layer: 2,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-r1',
          verts: [BR, MR, C],
          uv: [[79, uvSqBot], [79, uvMid], [50, uvMid]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-mid',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-r2',
          verts: [MR, TR, C],
          uv: [[79, uvMid], [79, uvTop], [50, uvMid]],
          sheetIndex: 0,
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb-inner',
          layer: 2,
          active: e < 0.99,
        },
      ];

      return {
        faces,
        creases: [
          { from: [-W, yMid, 0.04], to: [W, yMid, 0.04], kind: 'mountain', label: '山' },
          { from: [BL[0], BL[1], 0.04], to: [TR[0], TR[1], 0.04], kind: 'valley', label: '谷' },
        ],
        targets: [],
        arrows: [
          {
            path: sampleQuadBezier([-W, yMid, 0.08], [-0.4, yMid, 0.36], [-0.08, yMid, 0.08]),
            arrowCurve: sampleQuadBezier([-W * 0.9, yMid, 0.12], [-0.4, yMid, 0.42], [-0.12, yMid, 0.12]),
            kind: 'pull',
          },
          {
            path: sampleQuadBezier([W, yMid, 0.08], [0.4, yMid, 0.36], [0.08, yMid, 0.08]),
            arrowCurve: sampleQuadBezier([W * 0.9, yMid, 0.12], [0.4, yMid, 0.42], [0.12, yMid, 0.12]),
            kind: 'pull',
          },
        ],
        dragGuide: { from: [-W, yMid, 0], to: [0, yMid, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.22, pitch: 0.3, zoom: 0.96 },
      };
    },
  };
}

/**
 * 5a. Rigid Centered Half-Fold Op (white-up [-1,1]x[-1,1] -> centered [-0.5,0.5]x[-1,1] strip)
 * Translates rigidly by dx=-0.5*e while folding along x=0 with 0.000% stretch and exact UV parity.
 */
export function makeCenteredHalfFoldOp(opts?: {
  camera?: CameraState;
}): StepOp {
  const cpDelta: CreaseLine2D[] = [{ x1: 50, y1: 10, x2: 50, y2: 90, kind: 'valley' }];

  const buildAt = (e: number): { faces: PaperFace[]; polys: SheetPoly[]; dx: number } => {
    const dx = -0.5 * e;
    const theta = e * Math.PI;
    const rightVerts: Vec3[] = [
      [dx, -1, 0],
      [1 + dx, -1, 0],
      [1 + dx, 1, 0],
      [dx, 1, 0],
    ];
    const rightUv: [number, number][] = [
      [50, 90],
      [90, 90],
      [90, 10],
      [50, 10],
    ];
    const lx = -Math.cos(theta) + dx;
    const lz = Math.sin(theta);
    const leftVerts: Vec3[] = [
      [lx, -1, lz],
      [dx, -1, 0],
      [dx, 1, 0],
      [lx, 1, lz],
    ];
    const leftUv: [number, number][] = [
      [10, 90],
      [50, 90],
      [50, 10],
      [10, 10],
    ];

    const faces: PaperFace[] = [
      {
        id: 'hf-r',
        verts: rightVerts,
        uv: rightUv,
        sheetIndex: 0,
        frontIsColored: false,
        group: 'half-r',
        layer: 0,
        active: false,
      },
      {
        id: 'hf-l',
        verts: leftVerts,
        uv: leftUv,
        sheetIndex: 0,
        frontIsColored: false,
        group: 'half-l',
        layer: 1,
        active: e < 0.99,
      },
    ];
    const polys: SheetPoly[] = [
      {
        id: 'hf-r',
        verts: rightVerts.map((p, i) => ({ p, uv: rightUv[i] })),
        frontIsColored: false,
        layer: 0,
        sheetIndex: 0,
        group: 'half-r',
        tags: ['half-r'],
      },
      {
        id: 'hf-l',
        verts: leftVerts.map((p, i) => ({ p, uv: leftUv[i] })),
        frontIsColored: false,
        layer: 1,
        sheetIndex: 0,
        group: 'half-l',
        tags: ['half-l'],
      },
    ];
    return { faces, polys, dx };
  };

  return {
    type: 'custom',
    cpDelta,
    computeEnd: () => {
      const { polys } = buildAt(1);
      return polys.map((poly) => ({
        ...poly,
        verts: poly.verts.map((v) => ({
          p: [Math.round(v.p[0] * 1e6) / 1e6, Math.round(v.p[1] * 1e6) / 1e6, 0] as Vec3,
          uv: v.uv,
        })),
      }));
    },
    buildScene: ({ e, primaryHex }) => {
      const { faces, dx } = buildAt(e);
      return {
        faces: faces.map((f) => ({ ...f, customHex: primaryHex })),
        creases:
          e < 0.95
            ? [{ from: [dx, -1, 0.02], to: [dx, 1, 0.02], kind: 'valley', label: '谷' }]
            : [],
        targets: [],
        arrows:
          e < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.85 + dx, 0, 0.06], [dx, 0, 0.45], [0.65 + dx, 0, 0.06]),
                  arrowCurve: sampleQuadBezier(
                    [-0.85 + dx, 0, 0.06],
                    [dx, 0, 0.45],
                    [0.65 + dx, 0, 0.06]
                  ),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.8, 0, 0], to: [0.5, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: 0, pitch: 0.14, zoom: 1.0 },
      };
    },
  };
}

/**
 * 5b. Exact 1-DOF Rigid Double Waterbomb Base Op (for Neil Lin 15x15cm 傳統彈跳小青蛙)
 * Collapses centered upper [-0.5,0.5]x[0,1] and lower [-0.5,0.5]x[-1,0] squares of a folded 1x2 strip
 * into a crisp 1x1 diamond (-0.5,0)-(0,0.5)-(0.5,0)-(0,-0.5) with 0.000% stretch and exact UV parity.
 */
export function makeDoubleWaterbombFrogOp(opts?: {
  camera?: CameraState;
}): StepOp {
  const uv0 = (x: number, y: number): [number, number] => [70 + 40 * x, 50 - 40 * y];
  const uv1 = (x: number, y: number): [number, number] => [30 - 40 * x, 50 - 40 * y];

  const cpDelta: CreaseLine2D[] = [
    // Right half (L0, u in [50, 90]): top & bottom waterbombs (diagonals valley, midlines mountain)
    { x1: 50, y1: 10, x2: 70, y2: 30, kind: 'valley' },
    { x1: 70, y1: 30, x2: 90, y2: 50, kind: 'valley' },
    { x1: 90, y1: 10, x2: 70, y2: 30, kind: 'valley' },
    { x1: 70, y1: 30, x2: 50, y2: 50, kind: 'valley' },
    { x1: 50, y1: 30, x2: 70, y2: 30, kind: 'mountain' },
    { x1: 70, y1: 30, x2: 90, y2: 30, kind: 'mountain' },
    { x1: 50, y1: 50, x2: 70, y2: 70, kind: 'valley' },
    { x1: 70, y1: 70, x2: 90, y2: 90, kind: 'valley' },
    { x1: 90, y1: 50, x2: 70, y2: 70, kind: 'valley' },
    { x1: 70, y1: 70, x2: 50, y2: 90, kind: 'valley' },
    { x1: 50, y1: 70, x2: 70, y2: 70, kind: 'mountain' },
    { x1: 70, y1: 70, x2: 90, y2: 70, kind: 'mountain' },
    // Left half (L1, u in [10, 50], flipped 180 deg): opposite polarity
    { x1: 50, y1: 10, x2: 30, y2: 30, kind: 'mountain' },
    { x1: 30, y1: 30, x2: 10, y2: 50, kind: 'mountain' },
    { x1: 10, y1: 10, x2: 30, y2: 30, kind: 'mountain' },
    { x1: 30, y1: 30, x2: 50, y2: 50, kind: 'mountain' },
    { x1: 50, y1: 30, x2: 30, y2: 30, kind: 'valley' },
    { x1: 30, y1: 30, x2: 10, y2: 30, kind: 'valley' },
    { x1: 50, y1: 50, x2: 30, y2: 70, kind: 'mountain' },
    { x1: 30, y1: 70, x2: 10, y2: 90, kind: 'mountain' },
    { x1: 10, y1: 50, x2: 30, y2: 70, kind: 'mountain' },
    { x1: 30, y1: 70, x2: 50, y2: 90, kind: 'mountain' },
    { x1: 50, y1: 70, x2: 30, y2: 70, kind: 'valley' },
    { x1: 30, y1: 70, x2: 10, y2: 70, kind: 'valley' },
  ];

  const makeFacesAt = (e: number): { faces: PaperFace[]; polys: SheetPoly[] } => {
    const theta = e * Math.PI;
    const w = 0.5;
    const sh = Math.sin(theta * 0.5);
    const ch = Math.cos(theta * 0.5);
    const denom = sh * sh + 2 * ch * ch;
    const u = (w * (2 * ch * ch - sh * sh)) / denom;
    const z = (w * (2 * Math.SQRT2 * sh * ch)) / denom;

    // Centered upper square [-0.5,0.5]x[0,1]
    const CT: Vec3 = [0, 0.5, 0];
    const T_BL: Vec3 = [-0.5, 0, 0];
    const T_BR: Vec3 = [0.5, 0, 0];
    const T_TL: Vec3 = [-0.5, 0.5 + u, z];
    const T_TR: Vec3 = [0.5, 0.5 + u, z];
    const T_ML = rotateAroundAxis([-0.5, 0.5, 0], T_BL, [1, 1, 0], theta);
    const T_MR = rotateAroundAxis([0.5, 0.5, 0], T_BR, [-1, 1, 0], -theta);

    // Centered lower square [-0.5,0.5]x[-1,0]
    const CB: Vec3 = [0, -0.5, 0];
    const B_TL: Vec3 = [-0.5, 0, 0];
    const B_TR: Vec3 = [0.5, 0, 0];
    const B_BL: Vec3 = [-0.5, -0.5 - u, z];
    const B_BR: Vec3 = [0.5, -0.5 - u, z];
    const B_ML = rotateAroundAxis([-0.5, -0.5, 0], B_TL, [1, -1, 0], -theta);
    const B_MR = rotateAroundAxis([0.5, -0.5, 0], B_TR, [-1, -1, 0], theta);

    type PolyDef = {
      id: string;
      p: Vec3[];
      xy: [number, number][];
      layer0: number;
      layer1: number;
      tag: string;
      act: boolean;
    };

    const defs: PolyDef[] = [
      // Unified stationary back diamond (no fake crease at y=0 / v=50)
      {
        id: 'back',
        p: [T_BL, CB, T_BR, CT],
        xy: [[-0.5, 0], [0, -0.5], [0.5, 0], [0, 0.5]],
        layer0: 0,
        layer1: 1,
        tag: 'diamond-back',
        act: false,
      },
      // Top square (t-l2/t-r2 keep +Z CCW orientation so L1 stays above L0: layer0=4, layer1=5)
      { id: 't-l1', p: [T_BL, CT, T_ML], xy: [[-0.5, 0], [0, 0.5], [-0.5, 0.5]], layer0: 3, layer1: 2, tag: 'wb-mid', act: e < 0.99 },
      { id: 't-r1', p: [T_BR, T_MR, CT], xy: [[0.5, 0], [0.5, 0.5], [0, 0.5]], layer0: 3, layer1: 2, tag: 'wb-mid', act: e < 0.99 },
      { id: 't-l2', p: [T_ML, CT, T_TL], xy: [[-0.5, 0.5], [0, 0.5], [-0.5, 1]], layer0: 4, layer1: 5, tag: 'top-front', act: e < 0.99 },
      { id: 't-r2', p: [T_MR, T_TR, CT], xy: [[0.5, 0.5], [0.5, 1], [0, 0.5]], layer0: 4, layer1: 5, tag: 'top-front', act: e < 0.99 },
      { id: 't-top', p: [T_TL, CT, T_TR], xy: [[-0.5, 1], [0, 0.5], [0.5, 1]], layer0: 7, layer1: 6, tag: 'top-front', act: e < 0.99 },
      // Bottom square (b-l2/b-r2 keep +Z CCW orientation so L1 stays above L0: layer0=4, layer1=5)
      { id: 'b-l1', p: [B_TL, B_ML, CB], xy: [[-0.5, 0], [-0.5, -0.5], [0, -0.5]], layer0: 3, layer1: 2, tag: 'wb-mid', act: e < 0.99 },
      { id: 'b-r1', p: [B_TR, CB, B_MR], xy: [[0.5, 0], [0, -0.5], [0.5, -0.5]], layer0: 3, layer1: 2, tag: 'wb-mid', act: e < 0.99 },
      { id: 'b-l2', p: [B_ML, B_BL, CB], xy: [[-0.5, -0.5], [-0.5, -1], [0, -0.5]], layer0: 4, layer1: 5, tag: 'bot-front', act: e < 0.99 },
      { id: 'b-r2', p: [B_MR, CB, B_BR], xy: [[0.5, -0.5], [0, -0.5], [0.5, -1]], layer0: 4, layer1: 5, tag: 'bot-front', act: e < 0.99 },
      { id: 'b-bot', p: [B_BL, B_BR, CB], xy: [[-0.5, -1], [0.5, -1], [0, -0.5]], layer0: 7, layer1: 6, tag: 'bot-front', act: e < 0.99 },
    ];

    const faces: PaperFace[] = [];
    const polys: SheetPoly[] = [];
    for (const d of defs) {
      // L0 (CCW at e=0 -> white up, colored down)
      const uvL0 = d.xy.map(([x, y]) => uv0(x, y));
      faces.push({
        id: `dw0-${d.id}`,
        verts: d.p.map((v) => [v[0], v[1], v[2]] as Vec3),
        uv: uvL0,
        sheetIndex: 0,
        frontIsColored: false,
        group: d.tag,
        layer: d.layer0,
        active: d.act,
      });
      polys.push({
        id: `dw0-${d.id}`,
        verts: d.p.map((v, idx) => ({ p: [v[0], v[1], v[2]] as Vec3, uv: uvL0[idx] })),
        frontIsColored: false,
        layer: d.layer0,
        sheetIndex: 0,
        group: d.tag,
        tags: [d.tag],
      });

      // L1 (reversed winding -> CW at e=0 -> colored up, white down)
      const pRev = [...d.p].reverse();
      const xyRev = [...d.xy].reverse();
      const uvL1 = xyRev.map(([x, y]) => uv1(x, y));
      faces.push({
        id: `dw1-${d.id}`,
        verts: pRev.map((v) => [v[0], v[1], v[2]] as Vec3),
        uv: uvL1,
        sheetIndex: 0,
        frontIsColored: false,
        group: d.tag,
        layer: d.layer1,
        active: d.act,
      });
      polys.push({
        id: `dw1-${d.id}`,
        verts: pRev.map((v, idx) => ({ p: [v[0], v[1], v[2]] as Vec3, uv: uvL1[idx] })),
        frontIsColored: false,
        layer: d.layer1,
        sheetIndex: 0,
        group: d.tag,
        tags: [d.tag],
      });
    }
    return { faces, polys };
  };

  return {
    type: 'custom',
    cpDelta,
    computeEnd: () => {
      const { polys } = makeFacesAt(1);
      // Snap collapsed end vertices to z=0 for exact flat folding chaining
      return polys.map((poly) => ({
        ...poly,
        verts: poly.verts.map((v) => ({
          p: [Math.round(v.p[0] * 1e6) / 1e6, Math.round(v.p[1] * 1e6) / 1e6, 0] as Vec3,
          uv: v.uv,
        })),
      }));
    },
    buildScene: ({ e, primaryHex }) => {
      const { faces } = makeFacesAt(e);
      return {
        faces: faces.map((f) => ({ ...f, customHex: primaryHex })),
        creases:
          e < 0.95
            ? [
                { from: [-0.5, 0.5, 0.04], to: [0.5, 0.5, 0.04], kind: 'mountain', label: '山' },
                { from: [-0.5, -0.5, 0.04], to: [0.5, -0.5, 0.04], kind: 'mountain' },
                { from: [-0.5, 0, 0.04], to: [0.5, 1, 0.04], kind: 'valley', label: '谷' },
                { from: [-0.5, 0, 0.04], to: [0.5, -1, 0.04], kind: 'valley' },
              ]
            : [],
        targets: [],
        arrows:
          e < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.5, 0.5, 0.08], [-0.28, 0.5, 0.34], [-0.04, 0.5, 0.08]),
                  arrowCurve: sampleQuadBezier([-0.46, 0.5, 0.12], [-0.28, 0.5, 0.38], [-0.08, 0.5, 0.12]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.5, 0.5, 0.08], [0.28, 0.5, 0.34], [0.04, 0.5, 0.08]),
                  arrowCurve: sampleQuadBezier([0.46, 0.5, 0.12], [0.28, 0.5, 0.38], [0.08, 0.5, 0.12]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([-0.5, -0.5, 0.08], [-0.28, -0.5, 0.34], [-0.04, -0.5, 0.08]),
                  arrowCurve: sampleQuadBezier([-0.46, -0.5, 0.12], [-0.28, -0.5, 0.38], [-0.08, -0.5, 0.12]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.5, -0.5, 0.08], [0.28, -0.5, 0.34], [0.04, -0.5, 0.08]),
                  arrowCurve: sampleQuadBezier([0.46, -0.5, 0.12], [0.28, -0.5, 0.38], [0.08, -0.5, 0.12]),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.5, 0.5, 0], to: [0, 0.5, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.18, pitch: 0.28, zoom: 1.0 },
      };
    },
  };
}

/**
 * 6. Modular Ring & Pinwheel Assembly Op (for 彩虹和紙花圈 8-unit, 四色旋轉大風車 4-unit & 四葉幸運花環 4-unit)
 * Builds contrasting Warm Washi multi-sheet assemblies with zero gaps and clean 360° depth.
 */
export function makeModularRingAssemblyOp(opts: {
  unitCount: 4 | 8;
  shownCount: number;
  style: 'wreath' | 'pinwheel' | 'clover';
  camera?: CameraState;
  idleSpin?: boolean;
}): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const n = opts.shownCount;
      const total = opts.unitCount;
      const colors = [0, 1, 2, 3].map((s) => (s === 0 ? primaryHex : pickContrastHex(primaryHex, s - 1)));
      const spin =
        opts.idleSpin && rawT >= 0.99
          ? bobPhase * (opts.style === 'pinwheel' ? 0.65 : opts.style === 'clover' ? 0.22 : 0.25)
          : 0;
      const faces: PaperFace[] = [];

      if (opts.style === 'wreath' || opts.style === 'clover') {
        const unitPolys = prevPolys;
        const xs = unitPolys.flatMap((p) => p.verts.map((v) => v.p[0]));
        const ys = unitPolys.flatMap((p) => p.verts.map((v) => v.p[1]));
        const cx = (Math.min(...xs) + Math.max(...xs)) * 0.5;
        const cy = (Math.min(...ys) + Math.max(...ys)) * 0.5;

        const splitPolys: SheetPoly[] = [];
        for (const poly of unitPolys) {
          const res = splitPolyByLine(poly, [-2, cy], [2, cy]);
          if (res.left) splitPolys.push(res.left);
          if (res.right) splitPolys.push(res.right);
          if (!res.left && !res.right) splitPolys.push(poly);
        }
        splitPolys.sort((a, b) => a.layer - b.layer);

        const pocketAll: SheetPoly[] = [];
        const tonguePolys: SheetPoly[] = [];
        for (const poly of splitPolys) {
          const avgY = poly.verts.reduce((s, v) => s + v.p[1], 0) / poly.verts.length;
          if (avgY >= cy) pocketAll.push(poly);
          else tonguePolys.push(poly);
        }
        const halfPocket = Math.ceil(pocketAll.length / 2);
        const pocketBackPolys = pocketAll.slice(0, halfPocket);
        const pocketFrontPolys = pocketAll.slice(halfPocket);

        const banded: Array<{ poly: SheetPoly; zVal: number; layerVal: number; key: string }> = [];
        pocketBackPolys.forEach((poly, r) =>
          banded.push({ poly, zVal: -0.015 + r * 0.0008, layerVal: 0 + r * 0.1, key: `pb${r}` })
        );
        tonguePolys.forEach((poly, r) =>
          banded.push({ poly, zVal: -0.002 + r * 0.0008, layerVal: 10 + r * 0.1, key: `tg${r}` })
        );
        pocketFrontPolys.forEach((poly, r) =>
          banded.push({ poly, zVal: 0.012 + r * 0.0008, layerVal: 20 + r * 0.1, key: `pf${r}` })
        );

        const ringR = opts.style === 'wreath' ? 0.92 : 0.52;
        const stepAng = (Math.PI * 2) / total;
        const prefix = opts.style === 'wreath' ? 'wr' : 'cl';
        for (let i = 0; i < n; i++) {
          const ang = i * stepAng + (opts.style === 'clover' ? Math.PI * 0.25 : 0) + spin;
          const slideY = n === 2 && i === 1 ? lerp(0.55, 0, e) : 0;
          const col = colors[i % colors.length];
          const act = i === n - 1 && rawT < 0.99;

          for (const { poly, zVal, layerVal, key } of banded) {
            const verts = poly.verts.map((v): Vec3 => {
              const local: Vec3 = [ringR + (v.p[0] - cx), v.p[1] - cy + slideY, zVal];
              return rotateAroundAxis(local, [0, 0, 0], [0, 0, 1], ang);
            });
            faces.push({
              id: `${prefix}-${i}-${poly.id}-${key}`,
              verts,
              uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
              sheetIndex: i,
              frontIsColored: poly.frontIsColored,
              customHex: col,
              group: `u${i}`,
              layer: layerVal,
              active: act,
            });
          }
        }
      } else {
        const unitPolys = prevPolys;
        const splitPolys: SheetPoly[] = [];
        for (const poly of unitPolys) {
          const res = splitPolyByLine(poly, [0, -0.5], [0, 1.0]);
          if (res.left) splitPolys.push(res.left);
          if (res.right) splitPolys.push(res.right);
          if (!res.left && !res.right) splitPolys.push(poly);
        }
        splitPolys.sort((a, b) => a.layer - b.layer);

        const pocketBackPolys: SheetPoly[] = [];
        const tongueBladePolys: SheetPoly[] = [];
        const pocketFrontPolys: SheetPoly[] = [];
        for (const poly of splitPolys) {
          const cxLocal = poly.verts.reduce((a, v) => a + v.p[0], 0) / poly.verts.length;
          if (poly.tags.includes('pocket-flap')) {
            pocketFrontPolys.push(poly);
          } else if (cxLocal > 0) {
            pocketBackPolys.push(poly);
          } else {
            tongueBladePolys.push(poly);
          }
        }

        const banded: Array<{ poly: SheetPoly; zVal: number; layerVal: number; key: string }> = [];
        pocketBackPolys.forEach((poly, r) =>
          banded.push({ poly, zVal: -0.015 + r * 0.001, layerVal: 0 + r * 0.2, key: `pb${r}` })
        );
        tongueBladePolys.forEach((poly, r) =>
          banded.push({ poly, zVal: -0.002 + r * 0.001, layerVal: 10 + r * 0.2, key: `tb${r}` })
        );
        pocketFrontPolys.forEach((poly, r) =>
          banded.push({ poly, zVal: 0.012 + r * 0.001, layerVal: 20 + r * 0.2, key: `pf${r}` })
        );

        for (let i = 0; i < n; i++) {
          const rotAng = -i * (Math.PI * 0.5) + spin;
          const col = colors[i % colors.length];
          const slideLocalX =
            n === 2 && i === 1 ? lerp(0.6, 0, e) : n === 4 && i >= 2 ? lerp(0.5, 0, e) : 0;
          const act = i === n - 1 && rawT < 0.99;

          for (const { poly, zVal, layerVal, key } of banded) {
            const verts = poly.verts.map((v): Vec3 => {
              const lx = v.p[0] + slideLocalX;
              const ly = v.p[1];
              return rotateAroundAxis([lx, ly, zVal], [0, 0, 0], [0, 0, 1], rotAng);
            });

            faces.push({
              id: `pw-${i}-${poly.id}-${key}`,
              verts,
              uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
              sheetIndex: i,
              frontIsColored: poly.frontIsColored,
              customHex: col,
              group: `u${i}`,
              layer: layerVal,
              active: act,
            });
          }
        }
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.8 && n === 2
            ? [
                opts.style === 'pinwheel'
                  ? {
                      path: sampleQuadBezier([0.25, -0.55, 0.14], [0.25, -0.15, 0.22], [0.25, 0.25, 0.14]),
                      arrowCurve: sampleQuadBezier([0.27, -0.52, 0.16], [0.27, -0.12, 0.26], [0.27, 0.22, 0.16]),
                      kind: 'pull',
                    }
                  : {
                      path: sampleQuadBezier([0.65, 0, 0.14], [0.3, 0.2, 0.28], [0.05, 0, 0.14]),
                      arrowCurve: sampleQuadBezier([0.6, 0.06, 0.16], [0.3, 0.24, 0.3], [0.08, 0.06, 0.16]),
                      kind: 'pull',
                    },
              ]
            : [],
        dragGuide: { from: [0.6, 0, 0], to: [0, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: -0.16, pitch: 0.18, zoom: 0.98 },
      };
    },
  };
}

/**
 * 7. 3-Piece Spinning Top Assembly Op (三色和紙小陀螺)
 * Uses 3 rigid UV-tracked clones of Stage 1 prevPolys (exact area 4.0, zero scaling, zero doubleSidedColor).
 */
export function makeSpinningTopAssemblyOp(opts: {
  stage: 'core' | 'handle' | 'spin';
  camera?: CameraState;
}): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const c1 = primaryHex;
      const c2 = pickContrastHex(c1, 0);
      const c3 = pickContrastHex(c1, 1);
      const spin = opts.stage === 'spin' && rawT >= 0.99 ? bobPhase * 1.15 : 0;
      const tiltAngle = 0.56;
      const dropCore = opts.stage === 'core' ? lerp(0.55, 0, e) : 0;
      const dropHandle = opts.stage === 'handle' ? lerp(0.65, 0, e) : 0;

      const sorted = [...prevPolys].sort((a, b) => a.layer - b.layer);
      const zOff = (idx: number) => (idx - (sorted.length - 1) * 0.5) * 0.0002;

      const xform = (p: Vec3, extraZ = 0): Vec3 => {
        let q = rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], spin);
        q = [q[0], q[1], q[2] + extraZ];
        return rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], -tiltAngle);
      };

      const faces: PaperFace[] = [];
      // Piece 0: Outer dish (sheetIndex 0)
      sorted.forEach((poly, idx) => {
        const z = -0.018 + zOff(idx);
        faces.push({
          id: `top-out-${poly.id}-${idx}`,
          verts: poly.verts.map((v) => xform([v.p[0], v.p[1], z], 0)),
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: 0,
          frontIsColored: poly.frontIsColored,
          customHex: c1,
          group: 'outer',
          layer: 0,
        });
      });

      // Piece 1: Contrasting star core rotated rigidly 45 deg (sheetIndex 1)
      sorted.forEach((poly, idx) => {
        const z = 0.018 + zOff(idx);
        faces.push({
          id: `top-core-${poly.id}-${idx}`,
          verts: poly.verts.map((v) => {
            const rot = rotateAroundAxis([v.p[0], v.p[1], z], [0, 0, 0], [0, 0, 1], Math.PI * 0.25);
            return xform(rot, dropCore);
          }),
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: 1,
          frontIsColored: poly.frontIsColored,
          customHex: c2,
          group: 'core',
          layer: 0,
          active: opts.stage === 'core' && rawT < 0.99,
        });
      });

      // Piece 2: Rigid diagonal pinched spinning handle (sheetIndex 2)
      if (opts.stage !== 'core') {
        const diagAxis: Vec3 = [Math.SQRT1_2, Math.SQRT1_2, 0];
        const pinchRad = (74 * Math.PI) / 180;
        sorted.forEach((poly, idx) => {
          const z = zOff(idx);
          const res = splitPolyByLine(poly, [-0.5, -0.5], [0.5, 0.5]);
          const parts: Array<{ part: SheetPoly; ang: number; side: string }> = [];
          if (res.left) parts.push({ part: res.left, ang: pinchRad, side: 'l' });
          if (res.right) parts.push({ part: res.right, ang: -pinchRad, side: 'r' });
          if (!res.left && !res.right) {
            const avgX = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
            const avgY = poly.verts.reduce((s, v) => s + v.p[1], 0) / poly.verts.length;
            parts.push({
              part: poly,
              ang: avgY >= avgX ? pinchRad : -pinchRad,
              side: avgY >= avgX ? 'l' : 'r',
            });
          }
          for (const { part, ang, side } of parts) {
            faces.push({
              id: `top-hdl-${part.id}-${side}-${idx}`,
              verts: part.verts.map((v) => {
                const folded = rotateAroundAxis([v.p[0], v.p[1], z], [0, 0, 0], diagAxis, ang);
                return xform([folded[0], folded[1], folded[2] + 0.052], dropHandle);
              }),
              uv: part.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
              sheetIndex: 2,
              frontIsColored: part.frontIsColored,
              customHex: c3,
              group: 'handle',
              layer: 0,
              active: opts.stage === 'handle' && rawT < 0.99,
            });
          }
        });
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        dragGuide: { from: [0, 0.4, 0], to: [0, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: -0.25, pitch: 0.24, zoom: 0.96 },
      };
    },
  };
}

/**
 * 8. House & Piano Double Roof Squash Op (溫馨小房子 / 迷你立體鋼琴)
 * Exact 1-DOF rigid squash-open of top cupboard pocket flaps directly from prevPolys.
 */
export function makeHouseRoofSquashOp(opts?: {
  withDoors?: boolean;
  camera?: CameraState;
  settled?: boolean;
}): StepOp {
  const buildSquashPolys = (prevPolys: SheetPoly[], e: number, flattenAtEnd: boolean): SheetPoly[] => {
    const theta = e * Math.PI;
    const ch = Math.cos(theta * 0.5);
    const sh = Math.sin(theta * 0.5);
    const den = 1 + ch * ch;
    const wx = (2 * ch * ch) / den;
    const wy = -(sh * sh) / den;
    const wz = Math.sin(theta) / den;
    const out: SheetPoly[] = [];

    const avgUv = (p: SheetPoly): [number, number] => [
      p.verts.reduce((s, v) => s + v.uv[0], 0) / p.verts.length,
      p.verts.reduce((s, v) => s + v.uv[1], 0) / p.verts.length,
    ];

    for (const poly of prevPolys) {
      const [au, av] = avgUv(poly);
      if (au > 30 && au < 70) {
        // Center back (white, layer 0) and center front (colored, layer 1) stay fixed
        const isBack = av > 50;
        const layer = isBack ? 0 : 1;
        const z = flattenAtEnd ? layer * 0.0012 : isBack ? 0 : 0.0015;
        out.push({
          ...poly,
          id: isBack ? 'hs-center-b' : 'hs-center-f',
          verts: poly.verts.map((v) => ({
            p: [v.p[0], v.p[1], z] as Vec3,
            uv: [v.uv[0], v.uv[1]] as [number, number],
          })),
          layer,
        });
        continue;
      }

      const isLeft = au < 30;
      const isOuter = av > 50;
      const sx = isLeft ? -1 : 1;
      const O: Vec3 = [sx * 0.5, 0, 0];
      const diagA: [number, number] = [sx * 0.5, 0];
      const diagB: [number, number] = [0, -0.5];
      const split = splitPolyByLine(poly, diagA, diagB);
      const pieces: SheetPoly[] = [];
      if (split.left) pieces.push(split.left);
      if (split.right) pieces.push(split.right);
      if (pieces.length === 0) pieces.push(poly);

      const w: Vec3 = [isLeft ? wx : -wx, wy, wz];
      const uFixed: Vec3 = [isLeft ? Math.SQRT1_2 : -Math.SQRT1_2, -Math.SQRT1_2, 0];
      const uMov: Vec3 = [
        (isLeft ? 1 : -1) * Math.cos(theta) * Math.SQRT1_2,
        -Math.SQRT1_2,
        Math.sin(theta) * Math.SQRT1_2,
      ];

      for (const piece of pieces) {
        const cx = piece.verts.reduce((s, v) => s + v.p[0], 0) / piece.verts.length;
        const cy = piece.verts.reduce((s, v) => s + v.p[1], 0) / piece.verts.length;
        // Upper triangle satisfies |cx| + |cy| < 0.5 (above the 45° diagonal connecting (sx*0.5,0) to (0,-0.5))
        const isUpper = Math.abs(cx) + Math.abs(cy) < 0.5;
        const sideTag = isLeft ? 'l' : 'r';

        if (!isUpper) {
          const layer = isOuter ? (isLeft ? 3 : 3.1) : (isLeft ? 2 : 2.1);
          const z = flattenAtEnd ? layer * 0.0012 : isOuter ? 0.004 : 0.0025;
          out.push({
            ...piece,
            id: `hs-${isOuter ? 'out' : 'in'}-lo-${sideTag}-${piece.id}`,
            verts: piece.verts.map((v) => {
              let pt: Vec3 = [v.p[0], v.p[1], z];
              if (isOuter) {
                pt = rotateAroundAxis(pt, [sx * 0.5, 0, 0], [0, 1, 0], isLeft ? -theta : theta);
                if (flattenAtEnd) pt = [pt[0], pt[1], z];
              }
              return { p: pt, uv: [v.uv[0], v.uv[1]] as [number, number] };
            }),
            layer,
            group: isOuter ? `side-${sideTag}` : `inner-${sideTag}`,
          });
        } else {
          const uRef = isOuter ? uMov : uFixed;
          const e1 = w;
          const e2: Vec3 = [
            Math.SQRT2 * uRef[0] - w[0],
            Math.SQRT2 * uRef[1] - w[1],
            Math.SQRT2 * uRef[2] - w[2],
          ];
          const nRaw = cross(e1, e2);
          // At theta=0: left e1×e2 = (0,0,-1), right e1×e2 = (0,0,+1)
          const sgn = isLeft ? -1 : 1;
          const nPos = norm([nRaw[0] * sgn, nRaw[1] * sgn, nRaw[2] * sgn]);
          const layer = isOuter ? (isLeft ? 4.1 : 4.3) : (isLeft ? 4.0 : 4.2);
          const zOff = flattenAtEnd ? layer * 0.0012 : isOuter ? 0.0065 : 0.0055;
          out.push({
            ...piece,
            id: `hs-${isOuter ? 'out' : 'in'}-hi-${sideTag}-${piece.id}`,
            verts: piece.verts.map((v) => {
              const lx = isLeft ? v.p[0] + 0.5 : 0.5 - v.p[0];
              const ly = -v.p[1];
              const pt: Vec3 = [
                O[0] + lx * e1[0] + ly * e2[0] + (flattenAtEnd ? 0 : zOff * nPos[0]),
                O[1] + lx * e1[1] + ly * e2[1] + (flattenAtEnd ? 0 : zOff * nPos[1]),
                flattenAtEnd ? zOff : O[2] + lx * e1[2] + ly * e2[2] + zOff * nPos[2],
              ];
              return { p: pt, uv: [v.uv[0], v.uv[1]] as [number, number] };
            }),
            layer,
            group: isOuter ? `roof-${sideTag}` : `roof-in-${sideTag}`,
          });
        }
      }
    }
    return out;
  };

  // Exact 45° cupboard-pocket squash CP at (30,50) and (70,50)
  const cpDelta: CreaseLine2D[] = opts?.withDoors
    ? []
    : [
        { x1: 30, y1: 50, x2: 10, y2: 30, kind: 'valley' },
        { x1: 30, y1: 50, x2: 10, y2: 70, kind: 'mountain' },
        { x1: 70, y1: 50, x2: 90, y2: 30, kind: 'valley' },
        { x1: 70, y1: 50, x2: 90, y2: 70, kind: 'mountain' },
      ];

  return {
    type: 'custom',
    cpDelta,
    computeEnd: (prevPolys) => (opts?.settled ? prevPolys : buildSquashPolys(prevPolys, 1, true)),
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const effE = opts?.settled ? 1 : e;
      const polys = opts?.settled ? prevPolys : buildSquashPolys(prevPolys, effE, false);
      const bob = rawT >= 0.99 && opts?.withDoors ? Math.sin(bobPhase) * 0.025 : 0;

      const faces: PaperFace[] = polys.map((poly) => ({
        id: poly.id,
        verts: poly.verts.map((v) => [v.p[0], v.p[1] + bob, v.p[2]] as Vec3),
        uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
        sheetIndex: poly.sheetIndex,
        frontIsColored: poly.frontIsColored,
        customHex: poly.customHex ?? primaryHex,
        group: poly.group,
        layer: poly.layer,
        active: !opts?.settled && rawT < 0.99 && poly.layer >= 3,
      }));

      const decorations: SceneDecoration[] =
        opts?.withDoors && effE > 0.35
          ? [
              // Cozy wooden door inside the white lower house wall [-1..1]×[-1..-0.5]
              {
                kind: 'poly',
                verts: [
                  [-0.2, -1.0 + bob, 0.025],
                  [0.2, -1.0 + bob, 0.025],
                  [0.2, -0.62 + bob, 0.025],
                  [-0.2, -0.62 + bob, 0.025],
                ],
                fill: '#7C4E1B',
                layer: 6,
              },
              // Warm left & right windows
              {
                kind: 'poly',
                verts: [
                  [-0.74, -0.88 + bob, 0.025],
                  [-0.46, -0.88 + bob, 0.025],
                  [-0.46, -0.62 + bob, 0.025],
                  [-0.74, -0.62 + bob, 0.025],
                ],
                fill: '#4F759B',
                layer: 6,
              },
              {
                kind: 'poly',
                verts: [
                  [0.46, -0.88 + bob, 0.025],
                  [0.74, -0.88 + bob, 0.025],
                  [0.74, -0.62 + bob, 0.025],
                  [0.46, -0.62 + bob, 0.025],
                ],
                fill: '#4F759B',
                layer: 6,
              },
            ]
          : [];

      const tipLX = lerp(-0.5, -1.0, effE);
      const tipRX = lerp(0.5, 1.0, effE);
      return {
        faces,
        creases:
          !opts?.settled && effE < 0.95
            ? [
                { from: [-0.5, 0, 0.02], to: [tipLX, -0.5, 0.02], kind: 'valley', label: '谷' },
                { from: [0.5, 0, 0.02], to: [tipRX, -0.5, 0.02], kind: 'valley', label: '谷' },
              ]
            : [],
        targets: [],
        arrows:
          !opts?.settled && effE < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.3, -0.35, 0.14], [-0.62, -0.38, 0.36], [-0.92, -0.52, 0.12]),
                  arrowCurve: sampleQuadBezier([-0.32, -0.33, 0.16], [-0.64, -0.35, 0.4], [-0.9, -0.49, 0.14]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.3, -0.35, 0.14], [0.62, -0.38, 0.36], [0.92, -0.52, 0.12]),
                  arrowCurve: sampleQuadBezier([0.32, -0.33, 0.16], [0.64, -0.35, 0.4], [0.9, -0.49, 0.14]),
                  kind: 'pull',
                },
              ]
            : [],
        decorations,
        dragGuide: { from: [-0.3, -0.35, 0], to: [-0.95, -0.5, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.14, pitch: 0.22, zoom: 0.96 },
      };
    },
  };
}

/**
 * 9. Upright 3D Piano Keys & Side Legs Op (迷你立體鋼琴)
 * Rigidly folds side legs & front white keyboard ledge forward 90° from S5 squashed prevPolys.
 */
export function makePianoStandOp(opts?: { camera?: CameraState; settled?: boolean }): StepOp {
  const splitGrid = (polys: SheetPoly[]): SheetPoly[] => {
    const lines: Array<[[number, number], [number, number]]> = [
      [[-0.5, -2], [-0.5, 2]],
      [[0.5, -2], [0.5, 2]],
      [[-2, -0.5], [2, -0.5]],
    ];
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
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const effE = opts?.settled ? 1 : e;
      const pieces = splitGrid(prevPolys);
      const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
      const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

      const sideAng = effE * (Math.PI * 0.48);
      const keyAng = effE * (Math.PI * 0.48);
      const tiltFrac = effE;
      const yawOsc = rawT >= 0.99 ? Math.sin(bobPhase * 0.8) * 0.08 : 0;

      const tilt = (p: Vec3): Vec3 => {
        let q = p;
        if (tiltFrac > 1e-6) q = rotateAroundAxis(q, [0, -0.5, 0], [1, 0, 0], 0.18 * tiltFrac);
        const yRot = -0.18 * tiltFrac + yawOsc;
        if (Math.abs(yRot) > 1e-6) q = rotateAroundAxis(q, [0, -0.5, 0], [0, 1, 0], yRot);
        return q;
      };
      const rotL = (p: Vec3) => rotateAroundAxis(p, [-0.5, 0, 0], [0, 1, 0], sideAng);
      const rotR = (p: Vec3) => rotateAroundAxis(p, [0.5, 0, 0], [0, 1, 0], -sideAng);
      const rotKey = (p: Vec3) => rotateAroundAxis(p, [0, -0.5, 0], [1, 0, 0], -keyAng);

      let assignedBack = false;
      let assignedKeys = false;

      const faces: PaperFace[] = pieces.map((poly, idx) => {
        const cx = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
        const cy = poly.verts.reduce((s, v) => s + v.p[1], 0) / poly.verts.length;
        const avgU = poly.verts.reduce((s, v) => s + v.uv[0], 0) / poly.verts.length;
        const avgV = poly.verts.reduce((s, v) => s + v.uv[1], 0) / poly.verts.length;
        const rank = layerRank.get(poly.layer) ?? 0;
        const z0 = rank * 0.0012;

        let id = `pn-${poly.id}-${idx}`;
        let group = 'body';
        let active = false;
        let verts: Vec3[];

        if (cx < -0.5) {
          group = 'leg-l';
          active = !opts?.settled && rawT < 0.99;
          verts = poly.verts.map((v) => tilt(rotL([v.p[0], v.p[1], z0])));
        } else if (cx > 0.5) {
          group = 'leg-r';
          active = !opts?.settled && rawT < 0.99;
          verts = poly.verts.map((v) => tilt(rotR([v.p[0], v.p[1], z0])));
        } else if (cy < -0.5 && avgV < 50) {
          group = 'keys';
          if (!assignedKeys && avgU < 30) {
            id = 'pn-keys';
            assignedKeys = true;
          }
          active = !opts?.settled && rawT < 0.99;
          verts = poly.verts.map((v) => tilt(rotKey([v.p[0], v.p[1], z0])));
        } else {
          group = 'body';
          if (!assignedBack && avgV > 50 && cy >= -0.5) {
            id = 'pn-back';
            assignedBack = true;
          }
          verts = poly.verts.map((v) => tilt([v.p[0], v.p[1], z0]));
        }

        return {
          id,
          verts,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
          frontIsColored: poly.frontIsColored,
          customHex: poly.customHex ?? primaryHex,
          group,
          layer: rank * 0.1,
          active,
        };
      });

      // Fallback ID assignment if exact branch wasn't hit
      if (!assignedBack && faces.length > 0) faces[0].id = 'pn-back';
      if (!assignedKeys) {
        const kf = faces.find((f) => f.group === 'keys');
        if (kf) kf.id = 'pn-keys';
      }

      // Black piano keys sitting directly on the tilted white keyboard ledge
      const decorations: SceneDecoration[] = [];
      if (effE > 0.35) {
        for (const kx of [-0.36, -0.22, -0.02, 0.12, 0.26]) {
          decorations.push({
            kind: 'poly',
            verts: [
              rotKey([kx - 0.035, -0.56, 0.018]),
              rotKey([kx + 0.035, -0.56, 0.018]),
              rotKey([kx + 0.035, -0.8, 0.018]),
              rotKey([kx - 0.035, -0.8, 0.018]),
            ].map(tilt),
            fill: '#3B281E',
            layer: 5,
          });
        }
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        decorations,
        dragGuide: { from: [-0.88, -0.5, 0], to: [-0.5, -0.5, 0.4] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.18, pitch: 0.22, zoom: 0.98 },
      };
    },
  };
}

/**
 * 10. Paper Fan Accordion Pleat -> 3D Semicircular Spread Op (夏日摺疊紙扇)
 * Exact zero-stretch isometric semicircular fan triangulation directly from S5 prevPolys.
 */
export function makePaperFanOp(opts?: { camera?: CameraState }): StepOp {
  const solveRimOdd = (L: number, w: number, delta: number, midTheta: number): Vec3 => {
    const c = Math.cos(delta);
    const s = Math.sin(delta);
    const Aq = w * w + L * L * c * c;
    const Bq = L * L * L * c;
    const disc = Math.max(0, w * w - L * L * s * s);
    const R = (Bq + L * w * Math.sqrt(disc)) / Aq;
    const Z = w + (R * L * c - L * L) / w;
    return [R * Math.sin(midTheta), R * Math.cos(midTheta), Z];
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const delta = ((15 * Math.PI) / 180) * e;
      const wave = rawT >= 0.99 ? Math.sin(bobPhase * 1.4) * 0.14 : 0;

      const leftStrips = prevPolys
        .filter((p) => p.verts.reduce((s, v) => s + v.uv[0], 0) / p.verts.length < 50)
        .sort(
          (a, b) =>
            a.verts.reduce((s, v) => s + v.uv[1], 0) / a.verts.length -
            b.verts.reduce((s, v) => s + v.uv[1], 0) / b.verts.length
        );
      const rightStrips = prevPolys
        .filter((p) => p.verts.reduce((s, v) => s + v.uv[0], 0) / p.verts.length >= 50)
        .sort(
          (a, b) =>
            a.verts.reduce((s, v) => s + v.uv[1], 0) / a.verts.length -
            b.verts.reduce((s, v) => s + v.uv[1], 0) / b.verts.length
        );

      const L = 0.696;
      const w0 =
        leftStrips.length > 0
          ? Math.max(...leftStrips[0].verts.map((v) => v.p[1])) -
            Math.min(...leftStrips[0].verts.map((v) => v.p[1]))
          : 0.4;
      const wStd =
        leftStrips.length > 1
          ? Math.max(...leftStrips[1].verts.map((v) => v.p[1])) -
            Math.min(...leftStrips[1].verts.map((v) => v.p[1]))
          : 0.38;

      const A: Vec3 = [0, 0, 0];
      const B0: Vec3 = [0, 0, w0];
      const B: Vec3 = [0, 0, wStd];
      const D0 = solveRimOdd(L, w0, delta, 0);

      const rotAng = ((2 * Math.PI) / 3) * (1 - e);
      const offY = lerp(0.56, -0.35, e);
      const offZ = lerp(0, -0.18, e);
      const toWorld = (p: Vec3): Vec3 => {
        let q = Math.abs(rotAng) > 1e-6 ? rotateAroundAxis(p, [0, 0, 0], [-1, 1, 1], rotAng) : p;
        q = [q[0], q[1] + offY, q[2] + offZ];
        if (Math.abs(wave) > 1e-6) {
          q = rotateAroundAxis(q, [0, -0.35, 0], [1, 0, 0], wave);
        }
        return q;
      };

      const faces: PaperFace[] = [];
      const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
      const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

      const emitHalf = (strips: SheetPoly[], side: -1 | 1, tag: 'l' | 'r') => {
        const C1: Vec3 = [L * Math.sin(side * delta), L * Math.cos(side * delta), 0];
        const C2: Vec3 = [L * Math.sin(side * 3 * delta), L * Math.cos(side * 3 * delta), 0];
        const C3: Vec3 = [L * Math.sin(side * 5 * delta), L * Math.cos(side * 5 * delta), 0];
        const D1 = solveRimOdd(L, wStd, delta, side * 2 * delta);
        const D2 = solveRimOdd(L, wStd, delta, side * 4 * delta);

        const Cs = [C1, C1, C2, C2, C3];
        const Ds = [D0, D1, D1, D2, D2];
        const Bs = [B0, B, B, B, B];

        strips.forEach((poly, k) => {
          const rank = layerRank.get(poly.layer) ?? k;
          const xMin = Math.min(...poly.verts.map((v) => v.p[0]));
          const xMax = Math.max(...poly.verts.map((v) => v.p[0]));
          const yMin = Math.min(...poly.verts.map((v) => v.p[1]));
          const yMax = Math.max(...poly.verts.map((v) => v.p[1]));

          // Determine UV at each of the 4 corners: (xMax=handle, yMin=even), (xMax, yMax=odd), (xMin=tip, yMin=even), (xMin, yMax=odd)
          const findUv = (tx: number, ty: number): [number, number] => {
            let best = poly.verts[0];
            let bestD = Infinity;
            for (const v of poly.verts) {
              const d = Math.hypot(v.p[0] - tx, v.p[1] - ty);
              if (d < bestD) {
                bestD = d;
                best = v;
              }
            }
            return [best.uv[0], best.uv[1]];
          };

          const uvA = findUv(xMax, yMin);
          const uvB = findUv(xMax, yMax);
          const uvC = findUv(xMin, yMin);
          const uvD = findUv(xMin, yMax);

          const pA = toWorld(A);
          const pB = toWorld(Bs[Math.min(4, k)]);
          const pC = toWorld(Cs[Math.min(4, k)]);
          const pD = toWorld(Ds[Math.min(4, k)]);

          // Preserve physical normal parity against the original S5 polygon
          const origN = faceNormal(poly.verts.map((v) => v.p));
          const tri1 = [pA, pB, pC];
          const tri2 = [pB, pD, pC];
          const testN =
            e < 0.05
              ? faceNormal(tri1)
              : faceNormal([
                  rotateAroundAxis(A, [0, 0, 0], [-1, 1, 1], (2 * Math.PI) / 3),
                  rotateAroundAxis([0, 0, k === 0 ? w0 : wStd], [0, 0, 0], [-1, 1, 1], (2 * Math.PI) / 3),
                  rotateAroundAxis([0, L, 0], [0, 0, 0], [-1, 1, 1], (2 * Math.PI) / 3),
                ]);
          const flip = dot(testN, origN) < 0;

          faces.push(
            {
              id: `fan-${tag}-${k}-a`,
              verts: flip ? [tri1[0], tri1[2], tri1[1]] : tri1,
              uv: flip ? [uvA, uvC, uvB] : [uvA, uvB, uvC],
              sheetIndex: poly.sheetIndex,
              frontIsColored: poly.frontIsColored,
              customHex: poly.customHex ?? primaryHex,
              group: 'fan',
              layer: rank * 0.1,
              active: rawT < 0.99,
            },
            {
              id: `fan-${tag}-${k}-b`,
              verts: flip ? [tri2[0], tri2[2], tri2[1]] : tri2,
              uv: flip ? [uvB, uvC, uvD] : [uvB, uvD, uvC],
              sheetIndex: poly.sheetIndex,
              frontIsColored: poly.frontIsColored,
              customHex: poly.customHex ?? primaryHex,
              group: 'fan',
              layer: rank * 0.1 + 0.01,
              active: rawT < 0.99,
            }
          );
        });
      };

      emitHalf(leftStrips, -1, 'l');
      emitHalf(rightStrips, 1, 'r');

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.78
            ? [
                {
                  path: sampleQuadBezier([-0.24, 0.45, 0.15], [-0.52, 0.28, 0.3], [-0.72, -0.02, 0.1]),
                  arrowCurve: sampleQuadBezier([-0.26, 0.46, 0.17], [-0.54, 0.3, 0.34], [-0.7, 0.02, 0.12]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.24, 0.45, 0.15], [0.52, 0.28, 0.3], [0.72, -0.02, 0.1]),
                  arrowCurve: sampleQuadBezier([0.26, 0.46, 0.17], [0.54, 0.3, 0.34], [0.7, 0.02, 0.12]),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.25, 0.45, 0], to: [-0.75, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.14, pitch: 0.22, zoom: 0.96 },
      };
    },
  };
}

/**
 * 11. Sculptural 3D Origami Swan Finish Op (優雅白天鵝)
 * Exact 2-phase rigid UV-tracked unfolding directly from S7 prevPolys.
 */
export function makeSwanSculptOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const p1 = Math.min(1, e / 0.4);
      const p2 = Math.max(0, (e - 0.4) / 0.6);
      const sway = rawT >= 0.99 ? Math.sin(bobPhase * 0.9) * 0.05 : 0;

      const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
      const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));
      const maxRank = Math.max(1, uniqueLayers.length);

      const xformPt = (
        pt: Vec3,
        isLeftHalf: boolean,
        isNeck: boolean,
        isBeak: boolean
      ): Vec3 => {
        let q: Vec3 = [pt[0], pt[1], pt[2]];
        // Phase 1: open left & right halves smoothly from flat x=0 fold into 3D body & wings
        const openAng = isLeftHalf ? -Math.PI * 0.5 * p1 : Math.PI * 0.5 * p1;
        if (Math.abs(openAng) > 1e-6) {
          q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], openAng);
        }
        // Phase 2: unfold beak at y=1.02 and swing neck upright around y=0.14
        if (p2 > 1e-6) {
          if (isBeak) {
            q = rotateAroundAxis(q, [0, 1.02, 0], [0, 0, 1], ((92 * Math.PI) / 180) * p2);
          }
          if (isNeck) {
            q = rotateAroundAxis(q, [0, 0.14, 0], [0, 0, 1], ((-100 * Math.PI) / 180) * p2);
          }
        }
        // Global rigid upright swimming pose
        if (e > 1e-6) {
          q = rotateAroundAxis(q, [0, 0, 0], [0, 0, 1], Math.PI * 0.5 * e);
          q = [q[0] + 0.42 * e, q[1] - 0.22 * e, q[2]];
        }
        if (Math.abs(sway) > 1e-6) {
          q = rotateAroundAxis(q, [0, -0.2, 0], [0, 0, 1], sway * 0.35);
          q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], sway * 0.5);
        }
        return q;
      };

      let eyePos: Vec3 | null = null;
      const faces: PaperFace[] = prevPolys.map((poly, idx) => {
        const rank = layerRank.get(poly.layer) ?? 0;
        const z0 = (rank / maxRank) * 0.006;
        const isLeftHalf = poly.tags.includes('left-half');
        const isBeak = poly.tags.includes('beak');
        const isNeck = poly.tags.includes('neck') || isBeak;

        const verts = poly.verts.map((v) =>
          xformPt([v.p[0], v.p[1], z0], isLeftHalf, isNeck, isBeak)
        );
        if (!eyePos && isBeak && isLeftHalf && verts.length >= 3) {
          eyePos = [
            verts.reduce((s, v) => s + v[0], 0) / verts.length,
            verts.reduce((s, v) => s + v[1], 0) / verts.length,
            verts.reduce((s, v) => s + v[2], 0) / verts.length + 0.006,
          ];
        }
        return {
          id: `sw-${poly.id}-${idx}`,
          verts,
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
          frontIsColored: poly.frontIsColored,
          customHex: poly.customHex ?? primaryHex,
          group: isBeak ? 'beak' : isNeck ? 'neck' : isLeftHalf ? 'body-l' : 'body-r',
          layer: rank * 0.1,
          active: rawT < 0.99 && (isNeck || isBeak),
        };
      });

      const decorations: SceneDecoration[] =
        eyePos && e > 0.5
          ? [{ kind: 'dot', center: eyePos, radius: 0.024, fill: '#3B281E', layer: 20 }]
          : [];

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        decorations,
        dragGuide: { from: [-0.4, 0, 0], to: [0.4, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.80, pitch: 0.52, zoom: 1.02 },
      };
    },
  };
}

/**
 * 12. Sculptural 3D Jumping Origami Frog Finish Op (彈跳小青蛙)
 */
export function makeJumpingFrogOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const lift = lerp(0.15, 1.0, e);
      const hopY = rawT >= 0.99 ? Math.abs(Math.sin(bobPhase * 1.4)) * 0.1 : 0;
      const shift = (pts: Vec3[]): Vec3[] => pts.map((p) => [p[0], p[1] + hopY, p[2]]);

      const nose: Vec3 = [0, 0.52, 0.04 * lift];
      const ridge: Vec3 = [0, 0.08, 0.21 * lift];
      const hip: Vec3 = [0, -0.22, 0.14 * lift];
      const flankL: Vec3 = [-0.34, 0.10, 0.02];
      const flankR: Vec3 = [0.34, 0.10, 0.02];
      const springBackZ = -0.10 * lift;

      const faces: PaperFace[] = [
        // Pointed head & arched triangular back (planar triangles)
        {
          id: 'fg-back-lf',
          verts: shift([nose, flankL, ridge]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        {
          id: 'fg-back-rf',
          verts: shift([nose, ridge, flankR]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        {
          id: 'fg-back-lb',
          verts: shift([ridge, flankL, [-0.28, -0.22, 0.05 * lift]]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        {
          id: 'fg-back-lb2',
          verts: shift([ridge, [-0.28, -0.22, 0.05 * lift], hip]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        {
          id: 'fg-back-rb',
          verts: shift([ridge, [0.28, -0.22, 0.05 * lift], flankR]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        {
          id: 'fg-back-rb2',
          verts: shift([ridge, hip, [0.28, -0.22, 0.05 * lift]]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'body',
          layer: 2,
        },
        // 2 clearly protruding forward-splayed front legs
        {
          id: 'fg-fleg-l',
          verts: shift([
            [-0.22, 0.24, 0.03],
            [-0.58, 0.48, -0.06 * lift],
            [-0.64, 0.34, -0.08 * lift],
            [-0.30, 0.09, 0.02],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'fleg-l',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'fg-fleg-r',
          verts: shift([
            [0.22, 0.24, 0.03],
            [0.30, 0.09, 0.02],
            [0.64, 0.34, -0.08 * lift],
            [0.58, 0.48, -0.06 * lift],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'fleg-r',
          layer: 1,
          active: e < 0.99,
        },
        // Visible 3D accordion Z-spring hindquarters
        {
          id: 'fg-spring-top',
          verts: shift([
            [-0.28, -0.22, 0.06 * lift],
            [0.28, -0.22, 0.06 * lift],
            [0.26, -0.08, 0.0],
            [-0.26, -0.08, 0.0],
          ]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'spring',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'fg-spring-mid',
          verts: shift([
            [-0.26, -0.08, -0.02],
            [0.26, -0.08, -0.02],
            [0.30, -0.32, springBackZ],
            [-0.30, -0.32, springBackZ],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'spring',
          layer: 0,
        },
        {
          id: 'fg-spring-bot',
          verts: shift([
            [-0.30, -0.32, springBackZ],
            [0.30, -0.32, springBackZ],
            [0.24, -0.44, -0.06 * lift],
            [-0.24, -0.44, -0.06 * lift],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'spring',
          layer: 0,
        },
        // 2 clearly protruding backward-splayed hind legs
        {
          id: 'fg-hleg-l',
          verts: shift([
            [-0.26, -0.24, 0.04 * lift],
            [-0.66, -0.46, -0.08 * lift],
            [-0.56, -0.60, -0.11 * lift],
            [-0.26, -0.34, springBackZ + 0.01],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'hleg-l',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'fg-hleg-r',
          verts: shift([
            [0.26, -0.24, 0.04 * lift],
            [0.26, -0.34, springBackZ + 0.01],
            [0.56, -0.60, -0.11 * lift],
            [0.66, -0.46, -0.08 * lift],
          ]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'hleg-r',
          layer: 1,
          active: e < 0.99,
        },
      ];

      const decorations: SceneDecoration[] = [
        { kind: 'dot', center: shift([[-0.14, 0.24, 0.16 * lift]])[0], radius: 0.042, fill: '#3B281E', layer: 5 },
        { kind: 'dot', center: shift([[0.14, 0.24, 0.16 * lift]])[0], radius: 0.042, fill: '#3B281E', layer: 5 },
      ];

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        decorations,
        dragGuide: { from: [-0.5, -0.3, 0], to: [0.5, 0.3, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.28, pitch: 0.42, zoom: 0.96 },
      };
    },
  };
}

/**
 * 13. Sculpted 3D Origami Butterfly Op (翩翩立體蝴蝶)
 * Exact rigid UV-tracked wing dihedral & gentle flapping motion directly from S7 prevPolys.
 */
export function makeButterflySculptOp(opts?: { camera?: CameraState }): StepOp {
  const splitWings = (polys: SheetPoly[]): SheetPoly[] => {
    const lines: Array<[[number, number], [number, number]]> = [
      [[-0.06, -2], [-0.06, 2]],
      [[0.06, -2], [0.06, 2]],
    ];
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
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ prevPolys, e, primaryHex, bobPhase, rawT }) => {
      const pieces = splitWings(prevPolys);
      const uniqueLayers = [...new Set(prevPolys.map((p) => p.layer))].sort((a, b) => a - b);
      const layerRank = new Map(uniqueLayers.map((l, idx) => [l, idx]));

      const flapRad =
        rawT >= 0.99 ? 0.42 + Math.sin(bobPhase * 1.8) * 0.22 : 0.42 * e;
      const liftY = rawT >= 0.99 ? Math.sin(bobPhase * 1.8) * 0.035 : 0;
      const tiltX = -0.28 * e;

      const xformWing = (p: Vec3, side: -1 | 0 | 1): Vec3 => {
        let q = p;
        if (side === -1 && Math.abs(flapRad) > 1e-6) {
          q = rotateAroundAxis(q, [-0.06, 0, 0], [0, 1, 0], flapRad);
        } else if (side === 1 && Math.abs(flapRad) > 1e-6) {
          q = rotateAroundAxis(q, [0.06, 0, 0], [0, 1, 0], -flapRad);
        }
        if (Math.abs(tiltX) > 1e-6) {
          q = rotateAroundAxis(q, [0, 0.675, 0], [1, 0, 0], tiltX);
        }
        return [q[0], q[1] + liftY, q[2]];
      };

      const faces: PaperFace[] = pieces.map((poly, idx) => {
        const cx = poly.verts.reduce((s, v) => s + v.p[0], 0) / poly.verts.length;
        const side: -1 | 0 | 1 = cx < -0.06 ? -1 : cx > 0.06 ? 1 : 0;
        const rank = layerRank.get(poly.layer) ?? 0;
        const z0 = rank * 0.0007;

        return {
          id: `bf-${side < 0 ? 'l' : side > 0 ? 'r' : 'c'}-${poly.id}-${idx}`,
          verts: poly.verts.map((v) => xformWing([v.p[0], v.p[1], z0], side)),
          uv: poly.verts.map((v) => [v.uv[0], v.uv[1]] as [number, number]),
          sheetIndex: poly.sheetIndex,
          frontIsColored: poly.frontIsColored,
          customHex: poly.customHex ?? primaryHex,
          group: side < 0 ? 'wing-l' : side > 0 ? 'wing-r' : 'body',
          layer: rank * 0.1,
          active: rawT < 0.99 && side !== 0,
        };
      });

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        dragGuide: { from: [-0.8, 0.675, 0], to: [0.8, 0.675, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.2, pitch: 0.34, zoom: 0.96 },
      };
    },
  };
}

// Re-export helpers for convenience in model authoring
export { toPaperFaces, lerp3 };
export type { PaperFormat };
