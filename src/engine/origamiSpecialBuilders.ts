import {
  CameraState,
  Vec3,
  lerp,
  lerp3,
  rotateAroundAxis,
  sampleQuadBezier,
} from './math3d';
import type { PaperFace, SceneDecoration } from './craneGeometry';
import type { CreaseLine2D, PaperFormat } from '../data/origamiCatalog';
import {
  AirplaneWingOpts,
  buildFoldedAirplane,
  tiltAirplanePoint,
} from './airplaneModelsGeometry';
import { pickContrastHex } from './modularModelsGeometry';
import {
  SheetPoly,
  StepOp,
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
}): StepOp {
  const buildAt = (e: number, color: string, bobPhase: number): PaperFace[] => {
    const isWingsPhase = opts.phase === 'wings';
    const wingFoldRatio = isWingsPhase ? lerp(0.08, 1.0, e) : 1.0;
    const wingletRatio = isWingsPhase ? 0 : (opts.wingletRatio ?? 0) * e;
    const elevatorDeg = isWingsPhase ? 0 : (opts.elevatorDeg ?? 0) * e;

    const faces = buildFoldedAirplane({
      ...opts.wing,
      color,
      wingFoldRatio,
      wingletRatio,
      elevatorDeg,
      noseLock: opts.noseLock,
      activePart: isWingsPhase
        ? 'wings'
        : opts.wingletRatio && e < 0.98
        ? 'winglets'
        : 'none',
    });

    const rotYaw = isWingsPhase
      ? lerp(-0.55, -0.35, e)
      : opts.flightMode === 'swoop'
      ? Math.sin(e * Math.PI * 2 + bobPhase) * 0.22 - 0.35
      : opts.flightMode === 'stealth'
      ? Math.sin(bobPhase * 0.9) * 0.18 - 0.3
      : Math.sin(bobPhase * 0.8) * 0.14 - 0.38;
    const rotPitch = isWingsPhase
      ? 0
      : opts.flightMode === 'swoop'
      ? Math.sin(e * Math.PI * 2 + bobPhase) * 0.16
      : 0.08 * Math.sin(bobPhase * 1.1);
    const liftY = isWingsPhase ? 0 : Math.sin(bobPhase * 1.2) * 0.05;

    return faces.map((f) => ({
      ...f,
      verts: f.verts.map((v) => {
        let p = tiltAirplanePoint(v);
        p = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], rotYaw);
        if (Math.abs(rotPitch) > 1e-4) {
          p = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], rotPitch);
        }
        return [p[0], p[1] + liftY, p[2]] as Vec3;
      }),
    }));
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const faces = buildAt(e, primaryHex, rawT >= 0.99 ? bobPhase : 0);
      return {
        faces,
        creases:
          opts.phase === 'wings'
            ? [
                {
                  from: [0, -0.25, 0.22],
                  to: [0, 0.35, -0.22],
                  kind: 'valley',
                  label: '谷',
                },
              ]
            : [],
        targets: [],
        arrows:
          opts.phase === 'wings'
            ? [
                {
                  path: sampleQuadBezier([-0.2, -0.15, 0.28], [-0.55, 0.12, 0.42], [-0.82, -0.05, 0.1]),
                  arrowCurve: sampleQuadBezier([-0.22, -0.12, 0.3], [-0.55, 0.18, 0.46], [-0.8, 0.0, 0.12]),
                  kind: 'fold',
                },
                {
                  path: sampleQuadBezier([0.2, -0.15, 0.28], [0.55, 0.12, 0.42], [0.82, -0.05, 0.1]),
                  arrowCurve: sampleQuadBezier([0.22, -0.12, 0.3], [0.55, 0.18, 0.46], [0.8, 0.0, 0.12]),
                  kind: 'fold',
                },
              ]
            : [],
        dragGuide: { from: [-0.25, 0, 0.2], to: [-0.85, 0, 0.1] },
        sortByLayer: false,
        defaultCamera: opts.camera ?? { yaw: -0.22, pitch: 0.28, zoom: 0.94 },
      };
    },
  };
}

/**
 * 2. Ring Glider 3D Hoop Builder (紙筒火箭滑翔器)
 * Curves the weighted folded A4 strip smoothly into a watertight 12-segment flying cylinder hoop.
 */
export function makeRingGliderHoopOp(opts?: { lockPhase?: boolean; camera?: CameraState }): StepOp {
  const N = 12;
  const W = 0.696;
  const stripH = 0.42;

  const buildHoop = (curveFrac: number, color: string, spin: number, isLock: boolean): PaperFace[] => {
    const faces: PaperFace[] = [];
    const totalLen = W * 2.0;
    const radius = totalLen / (2 * Math.PI);
    const maxAngle = lerp(0.18, Math.PI * 2, curveFrac);
    const rimH = 0.14;

    const ringPt = (u: number, y: number, rOffset = 0): Vec3 => {
      // u in [-0.5, 0.5]
      if (curveFrac < 0.02) {
        return [u * totalLen, y, rOffset];
      }
      const theta = u * maxAngle;
      const rEff = totalLen / maxAngle + rOffset;
      const sag = rEff * (1 - Math.cos(maxAngle * 0.5));
      const x = Math.sin(theta) * rEff;
      const z = Math.cos(theta) * rEff - rEff + Math.min(radius, sag * 0.5);
      const p: Vec3 = [x, y, z];
      // Orient hoop into dynamic 3/4 aerodynamic glide pose
      let q = rotateAroundAxis(p, [0, 0, 0], [0, 1, 0], isLock ? 0.55 + spin * 0.25 : lerp(0, 0.45, curveFrac));
      q = rotateAroundAxis(q, [0, 0, 0], [1, 0, 0], isLock ? 0.35 : lerp(0, 0.28, curveFrac));
      if (isLock) {
        q = rotateAroundAxis(q, [0, 0, 0], [0, 0, 1], spin * 0.35);
      }
      return q;
    };

    for (let i = 0; i < N; i++) {
      const u0 = -0.5 + i / N;
      const u1 = -0.5 + (i + 1) / N;
      // Outer white sleeve band (rear wing cylinder)
      faces.push({
        id: `rg-body-${i}`,
        verts: [
          ringPt(u0, -stripH * 0.5, 0),
          ringPt(u1, -stripH * 0.5, 0),
          ringPt(u1, stripH * 0.5 - rimH, 0),
          ringPt(u0, stripH * 0.5 - rimH, 0),
        ],
        frontIsColored: false,
        customHex: color,
        group: 'body',
        layer: 0,
        active: !isLock && curveFrac < 0.99,
      });
      // Front weighted colored cuff rim (rolled 3 times for aerodynamic center of mass!)
      faces.push({
        id: `rg-rim-${i}`,
        verts: [
          ringPt(u0, stripH * 0.5 - rimH, 0.014),
          ringPt(u1, stripH * 0.5 - rimH, 0.014),
          ringPt(u1, stripH * 0.5, 0.014),
          ringPt(u0, stripH * 0.5, 0.014),
        ],
        frontIsColored: true,
        customHex: color,
        group: 'rim',
        layer: 1,
        active: isLock && curveFrac < 0.99,
      });
    }
    return faces;
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const curveFrac = opts?.lockPhase ? 1 : lerp(0.05, 0.95, e);
      const spin = opts?.lockPhase
        ? lerp(-0.35, 0.35, e) + (rawT >= 0.99 ? Math.sin(bobPhase * 0.9) * 0.4 : 0)
        : 0;
      const faces = buildHoop(curveFrac, primaryHex, spin, Boolean(opts?.lockPhase));
      return {
        faces,
        creases: [],
        targets: [],
        arrows: opts?.lockPhase
          ? []
          : [
              {
                path: sampleQuadBezier([-0.72, 0, 0.1], [0, 0.28, 0.72], [0.72, 0, 0.1]),
                arrowCurve: sampleQuadBezier([-0.68, 0.08, 0.16], [0, 0.34, 0.78], [0.68, 0.08, 0.16]),
                kind: 'pull',
              },
            ],
        dragGuide: { from: [-0.7, 0, 0], to: [0.7, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.25, pitch: 0.24, zoom: 0.98 },
      };
    },
  };
}

/**
 * 3. Watertight 3D Masu Box Op (日式和紙收納盒)
 * Assembles the 4 Blintz-grid walls 90° upward into a crisp open-top square box.
 */
export function makeMasuBoxAssembleOp(opts?: {
  phase: 'walls' | 'front' | 'back';
  camera?: CameraState;
}): StepOp {
  const s = 0.52; // inner half-width of square base
  const h = 0.44; // wall height

  const buildBox = (
    wallFrac: number,
    frontFrac: number,
    backFrac: number,
    color: string,
    bob: number
  ): PaperFace[] => {
    const wAng = wallFrac * (Math.PI * 0.5);
    const fAng = frontFrac * Math.PI * 0.985;
    const bAng = backFrac * Math.PI * 0.985;
    const faces: PaperFace[] = [];

    const tilt = (p: Vec3): Vec3 => {
      let q = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], 0.52);
      q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], -0.45 + bob * 0.08);
      return [q[0], q[1] - 0.12 + bob * 0.025, q[2]];
    };

    // Base square (colored bottom exterior, white inner floor when looking inside)
    faces.push({
      id: 'mb-base',
      verts: ([[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]] as Vec3[]).map(tilt),
      frontIsColored: false,
      customHex: color,
      group: 'base',
      layer: 0,
    });
    // Left wall (rotates around x=-s up toward +Z)
    const lwRot = (p: Vec3) => rotateAroundAxis(p, [-s, 0, 0], [0, -1, 0], wAng);
    faces.push({
      id: 'mb-wl',
      verts: ([[-s, -s, 0], [-s, s, 0], lwRot([-s - h, s, 0]), lwRot([-s - h, -s, 0])] as Vec3[]).map(tilt),
      frontIsColored: true,
      customHex: color,
      group: 'wall-l',
      layer: 1,
      active: opts?.phase === 'walls' && wallFrac < 0.99,
    });
    // Right wall (rotates around x=+s up toward +Z)
    const rwRot = (p: Vec3) => rotateAroundAxis(p, [s, 0, 0], [0, 1, 0], wAng);
    faces.push({
      id: 'mb-wr',
      verts: ([[s, s, 0], [s, -s, 0], rwRot([s + h, -s, 0]), rwRot([s + h, s, 0])] as Vec3[]).map(tilt),
      frontIsColored: true,
      customHex: color,
      group: 'wall-r',
      layer: 1,
      active: opts?.phase === 'walls' && wallFrac < 0.99,
    });
    // Front wall (y = -s) with flap wrapping up and inward
    const fwRot = (p: Vec3) => rotateAroundAxis(p, [0, -s, 0], [1, 0, 0], wAng);
    faces.push({
      id: 'mb-wf',
      verts: ([[s, -s, 0], [-s, -s, 0], fwRot([-s, -s - h, 0]), fwRot([s, -s - h, 0])] as Vec3[]).map(tilt),
      frontIsColored: true,
      customHex: color,
      group: 'wall-f',
      layer: 1,
      active: opts?.phase === 'front' && frontFrac < 0.99,
    });
    // Front wrapping rim flap (triangle folded down inside box)
    const fLipBaseL = fwRot([-s, -s - h, 0]);
    const fLipBaseR = fwRot([s, -s - h, 0]);
    const fTipRaw = fwRot([0, -s - h - s, 0]);
    const fTip = rotateAroundAxis(fTipRaw, fLipBaseL, [1, 0, 0], fAng);
    faces.push({
      id: 'mb-flap-f',
      verts: [fLipBaseR, fLipBaseL, fTip].map(tilt),
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'flap-f',
      layer: 2,
      active: opts?.phase === 'front' && frontFrac < 0.99,
    });

    // Back wall (y = +s) with flap wrapping up and inward
    const bwRot = (p: Vec3) => rotateAroundAxis(p, [0, s, 0], [-1, 0, 0], wAng);
    faces.push({
      id: 'mb-wb',
      verts: ([[-s, s, 0], [s, s, 0], bwRot([s, s + h, 0]), bwRot([-s, s + h, 0])] as Vec3[]).map(tilt),
      frontIsColored: true,
      customHex: color,
      group: 'wall-b',
      layer: 1,
      active: opts?.phase === 'back' && backFrac < 0.99,
    });
    const bLipBaseL = bwRot([-s, s + h, 0]);
    const bLipBaseR = bwRot([s, s + h, 0]);
    const bTipRaw = bwRot([0, s + h + s, 0]);
    const bTip = rotateAroundAxis(bTipRaw, bLipBaseL, [-1, 0, 0], bAng);
    faces.push({
      id: 'mb-flap-b',
      verts: [bLipBaseL, bLipBaseR, bTip].map(tilt),
      frontIsColored: true,
      doubleSidedColor: 'colored',
      customHex: color,
      group: 'flap-b',
      layer: 2,
      active: opts?.phase === 'back' && backFrac < 0.99,
    });

    return faces;
  };

  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const phase = opts?.phase ?? 'back';
      const wallFrac = phase === 'walls' ? lerp(0.1, 1, e) : 1;
      const frontFrac = phase === 'walls' ? 0 : phase === 'front' ? e : 1;
      const backFrac = phase === 'back' ? e : 0;
      const bob = phase === 'back' && rawT >= 0.99 ? Math.sin(bobPhase) : 0;
      const faces = buildBox(wallFrac, frontFrac, backFrac, primaryHex, bob);
      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          phase === 'walls'
            ? [
                {
                  path: sampleQuadBezier([-0.82, 0, 0.1], [-0.72, 0.35, 0.45], [-0.45, 0.32, 0.4]),
                  arrowCurve: sampleQuadBezier([-0.8, 0.05, 0.14], [-0.7, 0.4, 0.5], [-0.46, 0.35, 0.44]),
                  kind: 'fold',
                },
                {
                  path: sampleQuadBezier([0.82, 0, 0.1], [0.72, 0.35, 0.45], [0.45, 0.32, 0.4]),
                  arrowCurve: sampleQuadBezier([0.8, 0.05, 0.14], [0.7, 0.4, 0.5], [0.46, 0.35, 0.44]),
                  kind: 'fold',
                },
              ]
            : [],
        dragGuide: { from: [-0.8, 0, 0], to: [-0.45, 0.35, 0.4] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.25, pitch: 0.25, zoom: 1.0 },
      };
    },
  };
}

/**
 * 4. 3D Fortune Teller / Chatterbox Pop-Open Op (東西南北占卜盒)
 */
export function makeFortuneTellerOpenOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const openAmp = rawT >= 0.99 ? 0.5 + 0.35 * Math.sin(bobPhase * 1.4) : e * 0.72;
      const spreadX = lerp(0.18, 0.46, openAmp);
      const spreadY = lerp(0.18, 0.32, openAmp);
      const depth = lerp(0.08, 0.58, openAmp);
      const tipR = 0.76;
      const accent = pickContrastHex(primaryHex, 1);

      const tilt = (p: Vec3): Vec3 => {
        let q = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], 0.42);
        q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], -0.28 + (rawT >= 0.99 ? Math.sin(bobPhase * 0.7) * 0.12 : 0));
        return q;
      };

      // 4 crisp 3D beak/pocket cones meeting at center [0,0,depth]
      const corners: Array<[number, number, string]> = [
        [-1, 1, primaryHex],
        [1, 1, accent],
        [1, -1, primaryHex],
        [-1, -1, accent],
      ];
      const faces: PaperFace[] = [];
      const center: Vec3 = [0, 0, depth * 0.22];

      corners.forEach(([sx, sy, col], i) => {
        const apex: Vec3 = [sx * tipR * 0.88, sy * tipR * 0.88, -depth * 0.15];
        const midA: Vec3 = [sx * spreadX, sy * 0.04, depth * 0.55];
        const midB: Vec3 = [sx * 0.04, sy * spreadY, depth * 0.55];
        faces.push({
          id: `ft-${i}-a`,
          verts: [center, midA, apex].map(tilt),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: col,
          group: `pocket-${i}`,
          layer: i * 0.01,
          active: rawT < 0.99,
        });
        faces.push({
          id: `ft-${i}-b`,
          verts: [center, apex, midB].map(tilt),
          frontIsColored: false,
          customHex: col,
          group: `pocket-${i}`,
          layer: i * 0.01,
          active: rawT < 0.99,
        });
      });

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.75
            ? [
                {
                  path: sampleQuadBezier([-0.25, 0.25, 0.1], [-0.55, 0.55, 0.45], [-0.7, 0.7, 0.2]),
                  arrowCurve: sampleQuadBezier([-0.28, 0.28, 0.12], [-0.55, 0.55, 0.5], [-0.68, 0.68, 0.24]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.25, -0.25, 0.1], [0.55, -0.55, 0.45], [0.7, -0.7, 0.2]),
                  arrowCurve: sampleQuadBezier([0.28, -0.28, 0.12], [0.55, -0.55, 0.5], [0.68, -0.68, 0.24]),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.2, 0.2, 0], to: [-0.7, 0.7, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.15, pitch: 0.25, zoom: 1.0 },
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
    // Left front flap (facing +Z with colored side because winding is CW -> nZ < 0)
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
      group: 'wb-front',
      tags: ['wb-front'],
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
    // Right front flap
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
      group: 'wb-front',
      tags: ['wb-front'],
    },
    // Top front cap (CW winding -> nZ < 0 -> shows colored face toward +Z)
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
      // Exact 1-DOF tuck of side midpoints ML/MR toward center C while top edge drops down to base
      const sideX = lerp(W, 0.02, e);
      const topZ = Math.sin(e * Math.PI * 0.5) * 0.02;
      const midInZ = -Math.sin(e * Math.PI) * 0.42;
      const topHingeY = lerp(yTop, ySqBot, e);
      const C: Vec3 = [0, yMid, topZ];
      const TL: Vec3 = [-W, topHingeY, 0.01];
      const TR: Vec3 = [W, topHingeY, 0.01];
      const BL: Vec3 = [-W, ySqBot, 0];
      const BR: Vec3 = [W, ySqBot, 0];
      const ML: Vec3 = [-sideX, yMid, midInZ];
      const MR: Vec3 = [sideX, yMid, midInZ];

      const faces: PaperFace[] = [
        {
          id: 'frg-body',
          verts: [[-W, yBot, 0], [W, yBot, 0], BR, BL],
          frontIsColored: false,
          customHex: primaryHex,
          group: 'body',
          layer: 0,
        },
        {
          id: 'frg-wb-top',
          verts: [C, TR, TL],
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb',
          layer: 2,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-bot',
          verts: [BL, BR, C],
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wb',
          layer: 0.5,
        },
        {
          id: 'frg-wb-l1',
          verts: [BL, C, ML],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'wb-l',
          layer: 1.5,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-l2',
          verts: [TL, ML, C],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'wb-l',
          layer: 1.8,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-r1',
          verts: [BR, MR, C],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'wb-r',
          layer: 1.5,
          active: e < 0.99,
        },
        {
          id: 'frg-wb-r2',
          verts: [TR, C, MR],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'wb-r',
          layer: 1.8,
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
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const n = opts.shownCount;
      const total = opts.unitCount;
      const colors = [0, 1, 2, 3].map((s) => (s === 0 ? primaryHex : pickContrastHex(primaryHex, s - 1)));
      const spin =
        opts.idleSpin && rawT >= 0.99
          ? bobPhase * (opts.style === 'pinwheel' ? 0.65 : opts.style === 'clover' ? 0.22 : 0.25)
          : 0;
      const faces: PaperFace[] = [];

      if (opts.style === 'wreath') {
        const innerR = 0.42;
        const midR = 0.72;
        const outerR = 1.02;
        const stepAng = (Math.PI * 2) / total;
        for (let i = 0; i < n; i++) {
          const slide = n === 2 && i === 1 ? lerp(0.55, 0, e) : 0;
          const a = i * stepAng + spin;
          const col = colors[i % colors.length];
          const z = i * 0.008;
          const p = (r: number, da: number, dz = 0): Vec3 => [
            Math.cos(a + da) * r + slide,
            Math.sin(a + da) * r,
            z + dz,
          ];
          // Overlapping kite-leaf petal unit (wide angular overlap guarantees zero ring gaps!)
          faces.push({
            id: `wr-${i}-a`,
            verts: [p(innerR, -0.05), p(midR, -0.52, 0.02), p(outerR, 0.14, 0.01)],
            frontIsColored: true,
            doubleSidedColor: 'colored',
            customHex: col,
            group: `u${i}`,
            layer: i * 0.02,
            active: i === n - 1 && rawT < 0.99,
          });
          faces.push({
            id: `wr-${i}-b`,
            verts: [p(innerR, -0.05), p(outerR, 0.14, 0.01), p(midR, 0.54, -0.01)],
            frontIsColored: true,
            doubleSidedColor: 'colored',
            customHex: col,
            group: `u${i}`,
            layer: i * 0.02 + 0.005,
            active: i === n - 1 && rawT < 0.99,
          });
        }
      } else if (opts.style === 'clover') {
        // 4-leaf rounded lucky clover ring: wide overlapping shoulders interlock adjacent petals around a central hole
        const stepAng = (Math.PI * 2) / total;
        const innerR = 0.24;
        const sideR = 0.66;
        const lobeR = 0.92;
        const notchR = 0.72;
        for (let i = 0; i < n; i++) {
          const slide = n === 2 && i === 1 ? lerp(0.5, 0, e) : 0;
          const a = i * stepAng + Math.PI * 0.25 + spin;
          const col = colors[i % colors.length];
          const z = i * 0.008;
          const p = (r: number, da: number, dz = 0): Vec3 => [
            Math.cos(a + da) * r + slide,
            Math.sin(a + da) * r,
            z + dz,
          ];
          const act = i === n - 1 && rawT < 0.99;
          const base = p(innerR, 0);
          const sL = p(sideR, -0.94, 0.014);
          const lL = p(lobeR, -0.44, 0.024);
          const notch = p(notchR, 0, 0.006);
          const lR = p(lobeR, 0.44, 0.02);
          const sR = p(sideR, 0.94, -0.008);
          // 4-triangle fan forms a plump rounded heart/clover petal overlapping adjacent units
          faces.push(
            {
              id: `cl-${i}-0`,
              verts: [base, sL, lL],
              frontIsColored: true,
              doubleSidedColor: 'colored',
              customHex: col,
              group: `u${i}`,
              layer: i * 0.02,
              active: act,
            },
            {
              id: `cl-${i}-1`,
              verts: [base, lL, notch],
              frontIsColored: true,
              doubleSidedColor: 'colored',
              customHex: col,
              group: `u${i}`,
              layer: i * 0.02 + 0.004,
              active: act,
            },
            {
              id: `cl-${i}-2`,
              verts: [base, notch, lR],
              frontIsColored: true,
              doubleSidedColor: 'colored',
              customHex: col,
              group: `u${i}`,
              layer: i * 0.02 + 0.008,
              active: act,
            },
            {
              id: `cl-${i}-3`,
              verts: [base, lR, sR],
              frontIsColored: true,
              doubleSidedColor: 'colored',
              customHex: col,
              group: `u${i}`,
              layer: i * 0.02 + 0.012,
              active: act,
            }
          );
        }
      } else {
        // 4-blade classic spinning pinwheel
        for (let i = 0; i < n; i++) {
          const slide = n === 2 && i === 1 ? lerp(0.45, 0, e) : 0;
          const a = i * (Math.PI * 0.5) + spin;
          const col = colors[i % colors.length];
          const pt = (x: number, y: number, z: number): Vec3 => {
            const rp = rotateAroundAxis([x, y, z], [0, 0, 0], [0, 0, 1], a);
            return [rp[0] + slide, rp[1], rp[2]];
          };
          faces.push({
            id: `pw-${i}-f`,
            verts: [pt(0, 0, 0.06), pt(0.56, 0.08, 0.02), pt(0.92, 0.58, -0.04)],
            frontIsColored: true,
            customHex: col,
            group: `u${i}`,
            layer: i * 0.02,
            active: i === n - 1 && rawT < 0.99,
          });
          faces.push({
            id: `pw-${i}-b`,
            verts: [pt(0, 0, 0.06), pt(0.92, 0.58, -0.04), pt(0.18, 0.62, 0.03)],
            frontIsColored: false,
            customHex: col,
            group: `u${i}`,
            layer: i * 0.02 + 0.01,
            active: i === n - 1 && rawT < 0.99,
          });
        }
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.8 && n === 2
            ? [
                {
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
 */
export function makeSpinningTopAssemblyOp(opts: {
  stage: 'core' | 'handle' | 'spin';
  camera?: CameraState;
}): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const c1 = primaryHex;
      const c2 = pickContrastHex(c1, 0);
      const c3 = pickContrastHex(c1, 1);
      const spin = opts.stage === 'spin' && rawT >= 0.99 ? bobPhase * 1.15 : 0;
      const tiltAngle = 0.56;
      const dropCore = opts.stage === 'core' ? lerp(0.55, 0, e) : 0;
      const dropHandle = opts.stage === 'handle' ? lerp(0.65, 0, e) : 0;

      const xform = (p: Vec3, extraY = 0): Vec3 => {
        let q = rotateAroundAxis(p, [0, 0, 0], [0, 0, 1], spin);
        q = rotateAroundAxis([q[0], q[1], q[2] + extraY], [0, 0, 0], [1, 0, 0], -tiltAngle);
        return q;
      };

      const faces: PaperFace[] = [];
      // Outer octagonal/square dish (Piece 1)
      const rOut = 0.88;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI * 0.5);
        const a1 = a0 + Math.PI * 0.5;
        faces.push({
          id: `top-out-${i}`,
          verts: [
            xform([0, 0, -0.22]),
            xform([Math.cos(a0) * rOut, Math.sin(a0) * rOut, 0]),
            xform([Math.cos(a1) * rOut, Math.sin(a1) * rOut, 0]),
          ],
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: c1,
          group: 'outer',
          layer: 0,
        });
      }
      // Middle contrasting star core (Piece 2)
      const rCore = 0.62;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI * 0.5) + Math.PI * 0.25;
        const a1 = a0 + Math.PI * 0.5;
        faces.push({
          id: `top-core-${i}`,
          verts: [
            xform([0, 0, 0.08], dropCore),
            xform([Math.cos(a0) * rCore, Math.sin(a0) * rCore, 0.05], dropCore),
            xform([Math.cos(a1) * rCore, Math.sin(a1) * rCore, 0.05], dropCore),
          ],
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: c2,
          group: 'core',
          layer: 1,
          active: opts.stage === 'core' && rawT < 0.99,
        });
      }
      // Center spinning handle pyramid (Piece 3)
      if (opts.stage !== 'core') {
        const rH = 0.24;
        for (let i = 0; i < 4; i++) {
          const a0 = i * (Math.PI * 0.5);
          const a1 = a0 + Math.PI * 0.5;
          faces.push({
            id: `top-hdl-${i}`,
            verts: [
              xform([0, 0, 0.62], dropHandle),
              xform([Math.cos(a0) * rH, Math.sin(a0) * rH, 0.08], dropHandle),
              xform([Math.cos(a1) * rH, Math.sin(a1) * rH, 0.08], dropHandle),
            ],
            frontIsColored: true,
            doubleSidedColor: 'colored',
            customHex: c3,
            group: 'handle',
            layer: 2,
            active: opts.stage === 'handle' && rawT < 0.99,
          });
        }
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
 * Exact continuous squash-open of top cupboard pocket flaps into 45° pitched roofs.
 */
export function makeHouseRoofSquashOp(opts?: {
  withDoors?: boolean;
  camera?: CameraState;
}): StepOp {
  const endPolys: SheetPoly[] = [
    // Lower white/colored house walls
    {
      id: 'hs-wall',
      verts: [
        { p: [-0.88, -0.82, 0], uv: [10, 90] },
        { p: [0.88, -0.82, 0], uv: [90, 90] },
        { p: [0.88, 0.08, 0], uv: [90, 50] },
        { p: [-0.88, 0.08, 0], uv: [10, 50] },
      ],
      frontIsColored: false,
      layer: 0,
      sheetIndex: 0,
      group: 'wall',
      tags: ['wall'],
    },
    // Pitched colored roof spanning [-1.02..1.02]
    {
      id: 'hs-roof-l',
      verts: [
        { p: [-1.04, 0.08, 0], uv: [10, 50] },
        { p: [0, 0.08, 0], uv: [50, 50] },
        { p: [-0.46, 0.78, 0], uv: [30, 10] },
      ],
      frontIsColored: true,
      layer: 1,
      sheetIndex: 0,
      group: 'roof',
      tags: ['roof'],
    },
    {
      id: 'hs-roof-m',
      verts: [
        { p: [-0.46, 0.78, 0], uv: [30, 10] },
        { p: [0, 0.08, 0], uv: [50, 50] },
        { p: [0.46, 0.78, 0], uv: [70, 10] },
      ],
      frontIsColored: true,
      layer: 1,
      sheetIndex: 0,
      group: 'roof',
      tags: ['roof'],
    },
    {
      id: 'hs-roof-r',
      verts: [
        { p: [0, 0.08, 0], uv: [50, 50] },
        { p: [1.04, 0.08, 0], uv: [90, 50] },
        { p: [0.46, 0.78, 0], uv: [70, 10] },
      ],
      frontIsColored: true,
      layer: 1,
      sheetIndex: 0,
      group: 'roof',
      tags: ['roof'],
    },
  ];

  // Exact 45° cupboard-pocket squash CP at (30,50) and (70,50): zero new interior vertices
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
    computeEnd: () => endPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const tipLX = lerp(-0.5, -1.04, e);
      const tipRX = lerp(0.5, 1.04, e);
      const liftZ = Math.sin(e * Math.PI) * 0.14;
      const bob = rawT >= 0.99 && opts?.withDoors ? Math.sin(bobPhase) * 0.025 : 0;

      const faces: PaperFace[] = [
        {
          id: 'hs-wall',
          verts: [
            [-0.88, -0.82 + bob, 0],
            [0.88, -0.82 + bob, 0],
            [0.88, 0.08 + bob, 0],
            [-0.88, 0.08 + bob, 0],
          ],
          frontIsColored: false,
          customHex: primaryHex,
          group: 'wall',
          layer: 0,
        },
        {
          id: 'hs-roof-l',
          verts: [[tipLX, 0.08 + bob, liftZ], [0, 0.08 + bob, 0.02], [-0.46, 0.78 + bob, 0.02]],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'roof',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'hs-roof-m',
          verts: [[-0.46, 0.78 + bob, 0.02], [0, 0.08 + bob, 0.02], [0.46, 0.78 + bob, 0.02]],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'roof',
          layer: 1,
        },
        {
          id: 'hs-roof-r',
          verts: [[0, 0.08 + bob, 0.02], [tipRX, 0.08 + bob, liftZ], [0.46, 0.78 + bob, 0.02]],
          frontIsColored: true,
          customHex: primaryHex,
          group: 'roof',
          layer: 1,
          active: e < 0.99,
        },
      ];

      const decorations: SceneDecoration[] =
        opts?.withDoors && e > 0.35
          ? [
              // Cozy wooden door
              {
                kind: 'poly',
                verts: [
                  [-0.2, -0.82 + bob, 0.04],
                  [0.2, -0.82 + bob, 0.04],
                  [0.2, -0.28 + bob, 0.04],
                  [-0.2, -0.28 + bob, 0.04],
                ],
                fill: '#7C4E1B',
                layer: 4,
              },
              // Warm left & right windows
              {
                kind: 'poly',
                verts: [
                  [-0.64, -0.42 + bob, 0.04],
                  [-0.38, -0.42 + bob, 0.04],
                  [-0.38, -0.16 + bob, 0.04],
                  [-0.64, -0.16 + bob, 0.04],
                ],
                fill: '#4F759B',
                layer: 4,
              },
              {
                kind: 'poly',
                verts: [
                  [0.38, -0.42 + bob, 0.04],
                  [0.64, -0.42 + bob, 0.04],
                  [0.64, -0.16 + bob, 0.04],
                  [0.38, -0.16 + bob, 0.04],
                ],
                fill: '#4F759B',
                layer: 4,
              },
            ]
          : [];

      return {
        faces,
        creases:
          e < 0.95
            ? [
                { from: [-0.46, 0.78, 0.05], to: [tipLX, 0.08, 0.05], kind: 'valley', label: '谷' },
                { from: [0.46, 0.78, 0.05], to: [tipRX, 0.08, 0.05], kind: 'valley', label: '谷' },
              ]
            : [],
        targets: [],
        arrows:
          e < 0.85
            ? [
                {
                  path: sampleQuadBezier([-0.46, 0.44, 0.14], [-0.74, 0.34, 0.36], [-0.98, 0.12, 0.14]),
                  arrowCurve: sampleQuadBezier([-0.48, 0.46, 0.16], [-0.76, 0.38, 0.4], [-0.96, 0.16, 0.16]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.46, 0.44, 0.14], [0.74, 0.34, 0.36], [0.98, 0.12, 0.14]),
                  arrowCurve: sampleQuadBezier([0.48, 0.46, 0.16], [0.76, 0.38, 0.4], [0.96, 0.16, 0.16]),
                  kind: 'pull',
                },
              ]
            : [],
        decorations,
        dragGuide: { from: [-0.46, 0.44, 0], to: [-1.0, 0.1, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.14, pitch: 0.22, zoom: 0.96 },
      };
    },
  };
}

/**
 * 9. Upright 3D Piano Keys & Side Legs Op (迷你立體鋼琴)
 */
export function makePianoStandOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const sideAng = e * (Math.PI * 0.48);
      const keyAng = e * (Math.PI * 0.48);
      const tilt = (p: Vec3): Vec3 => {
        let q = rotateAroundAxis(p, [0, 0, 0], [1, 0, 0], 0.14);
        q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], -0.14 + (rawT >= 0.99 ? Math.sin(bobPhase * 0.8) * 0.08 : 0));
        return q;
      };
      const rotL = (p: Vec3) => rotateAroundAxis(p, [-0.52, 0, 0], [0, 1, 0], sideAng);
      const rotR = (p: Vec3) => rotateAroundAxis(p, [0.52, 0, 0], [0, 1, 0], -sideAng);
      const rotKey = (p: Vec3) => rotateAroundAxis(p, [0, -0.12, 0], [1, 0, 0], -keyAng);

      const faces: PaperFace[] = [
        // Upright cabinet back
        {
          id: 'pn-back',
          verts: ([[-0.52, -0.68, 0], [0.52, -0.68, 0], [0.52, 0.56, 0], [-0.52, 0.56, 0]] as Vec3[]).map(tilt),
          frontIsColored: true,
          customHex: primaryHex,
          group: 'body',
          layer: 0,
        },
        // Left & right folded stand-up legs
        {
          id: 'pn-leg-l',
          verts: ([[-0.52, -0.68, 0], [-0.52, 0.56, 0], rotL([-0.92, 0.56, 0]), rotL([-0.92, -0.68, 0])] as Vec3[]).map(tilt),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'leg-l',
          layer: 1,
          active: e < 0.99,
        },
        {
          id: 'pn-leg-r',
          verts: ([[0.52, 0.56, 0], [0.52, -0.68, 0], rotR([0.92, -0.68, 0]), rotR([0.92, 0.56, 0])] as Vec3[]).map(tilt),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'leg-r',
          layer: 1,
          active: e < 0.99,
        },
        // Fold-out white keyboard ledge
        {
          id: 'pn-keys',
          verts: ([[-0.5, -0.12, 0.02], [0.5, -0.12, 0.02], rotKey([0.5, -0.52, 0.02]), rotKey([-0.5, -0.52, 0.02])] as Vec3[]).map(tilt),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'keys',
          layer: 2,
          active: e < 0.99,
        },
      ];

      // Black piano keys
      const decorations: SceneDecoration[] = [];
      if (e > 0.35) {
        for (const kx of [-0.36, -0.22, -0.02, 0.12, 0.26]) {
          decorations.push({
            kind: 'poly',
            verts: [
              rotKey([kx - 0.04, -0.14, 0.045]),
              rotKey([kx + 0.04, -0.14, 0.045]),
              rotKey([kx + 0.04, -0.34, 0.045]),
              rotKey([kx - 0.04, -0.34, 0.045]),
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
        dragGuide: { from: [-0.88, 0, 0], to: [-0.52, 0, 0.4] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.18, pitch: 0.22, zoom: 0.98 },
      };
    },
  };
}

/**
 * 10. Paper Fan Accordion Pleat -> 3D Semicircular Spread Op (夏日摺疊紙扇)
 */
export function makePaperFanOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const nPleats = 10;
      const spreadDeg = lerp(24, 168, e);
      const wave = rawT >= 0.99 ? Math.sin(bobPhase * 1.4) * 0.14 : 0;
      const rIn = 0.12;
      const rOut = 0.92;
      const faces: PaperFace[] = [];

      for (let i = 0; i < nPleats; i++) {
        const a0 = ((-spreadDeg * 0.5 + (spreadDeg * i) / nPleats) * Math.PI) / 180;
        const a1 = ((-spreadDeg * 0.5 + (spreadDeg * (i + 1)) / nPleats) * Math.PI) / 180;
        const z0 = i % 2 === 0 ? 0.09 : -0.09;
        const z1 = i % 2 === 0 ? -0.09 : 0.09;
        const pt = (r: number, a: number, z: number): Vec3 => {
          const p: Vec3 = [Math.sin(a) * r, -0.45 + Math.cos(a) * r, z];
          return rotateAroundAxis(p, [0, -0.45, 0], [1, 0, 0], wave);
        };
        const p0i = pt(rIn, a0, z0 * 0.3);
        const p0o = pt(rOut, a0, z0);
        const p1o = pt(rOut, a1, z1);
        const p1i = pt(rIn, a1, z1 * 0.3);
        faces.push({
          id: `fan-${i}-a`,
          verts: [p0i, p0o, p1o],
          frontIsColored: i % 2 === 0,
          doubleSidedColor: 'colored',
          customHex: i % 2 === 0 ? primaryHex : pickContrastHex(primaryHex, 2),
          group: 'fan',
          layer: 0,
          active: rawT < 0.99,
        });
        faces.push({
          id: `fan-${i}-b`,
          verts: [p0i, p1o, p1i],
          frontIsColored: i % 2 === 0,
          doubleSidedColor: 'colored',
          customHex: i % 2 === 0 ? primaryHex : pickContrastHex(primaryHex, 2),
          group: 'fan',
          layer: 0,
          active: rawT < 0.99,
        });
      }

      return {
        faces,
        creases: [],
        targets: [],
        arrows:
          rawT < 0.78
            ? [
                {
                  path: sampleQuadBezier([-0.3, 0.25, 0.15], [-0.55, 0.1, 0.32], [-0.78, -0.15, 0.15]),
                  arrowCurve: sampleQuadBezier([-0.32, 0.26, 0.17], [-0.55, 0.12, 0.35], [-0.76, -0.12, 0.17]),
                  kind: 'pull',
                },
                {
                  path: sampleQuadBezier([0.3, 0.25, 0.15], [0.55, 0.1, 0.32], [0.78, -0.15, 0.15]),
                  arrowCurve: sampleQuadBezier([0.32, 0.26, 0.17], [0.55, 0.12, 0.35], [0.76, -0.12, 0.17]),
                  kind: 'pull',
                },
              ]
            : [],
        dragGuide: { from: [-0.25, 0.25, 0], to: [-0.8, -0.1, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.14, pitch: 0.22, zoom: 0.96 },
      };
    },
  };
}

/**
 * 11. Sculptural 3D Origami Swan Finish Op (優雅白天鵝)
 */
export function makeSwanSculptOp(opts?: { camera?: CameraState }): StepOp {
  return {
    type: 'custom',
    cpDelta: [],
    computeEnd: (prevPolys) => prevPolys,
    buildScene: ({ e, primaryHex, bobPhase, rawT }) => {
      const lift = lerp(0.15, 1.0, e);
      const wingSpread = lerp(0.08, 0.36, e);
      const sway = rawT >= 0.99 ? Math.sin(bobPhase * 0.9) * 0.05 : 0;
      const swayPts = (pts: Vec3[]): Vec3[] =>
        pts.map((p) => {
          let q = rotateAroundAxis(p, [0, -0.2, 0], [0, 0, 1], sway * 0.45);
          q = rotateAroundAxis(q, [0, 0, 0], [0, 1, 0], sway * 0.6);
          return q;
        });

      const neckTopY = lerp(0.22, 0.56, e);
      const neckMidY = lerp(0.08, 0.28, e);
      const headTipY = lerp(0.16, 0.44, e);
      const beakTip: Vec3 = [0.64, headTipY - 0.03, 0];
      const tailTip: Vec3 = [-0.74, lerp(0.04, 0.19, e), 0];

      const faces: PaperFace[] = [
        // Left side body (white boat hull, Z >= 0)
        {
          id: 'sw-body-lf',
          verts: swayPts([[0.32, -0.02, 0.02], [0.22, -0.34, 0.07], [-0.02, -0.34, 0.16]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-l',
          layer: 1,
        },
        {
          id: 'sw-body-lm',
          verts: swayPts([[0.32, -0.02, 0.02], [-0.02, -0.34, 0.16], [-0.30, -0.08, 0.14]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-l',
          layer: 1,
        },
        {
          id: 'sw-body-lt',
          verts: swayPts([[-0.30, -0.08, 0.14], [-0.02, -0.34, 0.16], [-0.42, -0.22, 0.08]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-l',
          layer: 1,
        },
        {
          id: 'sw-tail-l',
          verts: swayPts([[-0.30, -0.08, 0.14], [-0.42, -0.22, 0.08], tailTip]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'tail-l',
          layer: 1,
        },
        // Right side body (Z <= 0)
        {
          id: 'sw-body-rf',
          verts: swayPts([[0.32, -0.02, -0.02], [-0.02, -0.34, -0.16], [0.22, -0.34, -0.07]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-r',
          layer: 1,
        },
        {
          id: 'sw-body-rm',
          verts: swayPts([[0.32, -0.02, -0.02], [-0.30, -0.08, -0.14], [-0.02, -0.34, -0.16]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-r',
          layer: 1,
        },
        {
          id: 'sw-body-rt',
          verts: swayPts([[-0.30, -0.08, -0.14], [-0.42, -0.22, -0.08], [-0.02, -0.34, -0.16]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'body-r',
          layer: 1,
        },
        {
          id: 'sw-tail-r',
          verts: swayPts([[-0.30, -0.08, -0.14], tailTip, [-0.42, -0.22, -0.08]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'tail-r',
          layer: 1,
        },
        // Flared raised side wings (white outside + colored inner feather accent)
        {
          id: 'sw-wing-l',
          verts: swayPts([[0.18, -0.04, 0.14], [-0.34, -0.04, 0.14], [-0.48, 0.24 * lift + 0.08, wingSpread]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'wing-l',
          layer: 2,
          active: e < 0.99,
        },
        {
          id: 'sw-wing-in-l',
          verts: swayPts([[0.14, 0.01, 0.13], [-0.26, 0.02, 0.13], [-0.38, 0.20 * lift + 0.06, wingSpread * 0.88]]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'wing-l',
          layer: 2,
        },
        {
          id: 'sw-wing-r',
          verts: swayPts([[0.18, -0.04, -0.14], [-0.48, 0.24 * lift + 0.08, -wingSpread], [-0.34, -0.04, -0.14]]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'wing-r',
          layer: 2,
          active: e < 0.99,
        },
        {
          id: 'sw-wing-in-r',
          verts: swayPts([[0.14, 0.01, -0.13], [-0.38, 0.20 * lift + 0.06, -wingSpread * 0.88], [-0.26, 0.02, -0.13]]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: primaryHex,
          group: 'wing-r',
          layer: 2,
        },
        // Graceful rising 2-sided neck
        {
          id: 'sw-neck-l',
          verts: swayPts([
            [0.20, -0.24, 0.05],
            [0.34, -0.02, 0.04],
            [0.38, neckMidY, 0.035],
            [0.26, neckTopY - 0.04, 0.03],
          ]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'neck',
          layer: 2,
          active: e < 0.99,
        },
        {
          id: 'sw-neck-r',
          verts: swayPts([
            [0.20, -0.24, -0.05],
            [0.26, neckTopY - 0.04, -0.03],
            [0.38, neckMidY, -0.035],
            [0.34, -0.02, -0.04],
          ]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'neck',
          layer: 2,
          active: e < 0.99,
        },
        // Forward-tilted origami head & crisp beak
        {
          id: 'sw-head-l',
          verts: swayPts([
            [0.26, neckTopY - 0.04, 0.03],
            [0.39, neckTopY, 0.02],
            [0.50, headTipY + 0.04, 0.015],
            [0.38, neckTopY - 0.14, 0.025],
          ]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'head',
          layer: 3,
        },
        {
          id: 'sw-head-r',
          verts: swayPts([
            [0.26, neckTopY - 0.04, -0.03],
            [0.38, neckTopY - 0.14, -0.025],
            [0.50, headTipY + 0.04, -0.015],
            [0.39, neckTopY, -0.02],
          ]),
          frontIsColored: false,
          doubleSidedColor: 'white',
          customHex: primaryHex,
          group: 'head',
          layer: 3,
        },
        {
          id: 'sw-beak-l',
          verts: swayPts([[0.50, headTipY + 0.04, 0.015], [0.46, neckTopY - 0.11, 0.015], beakTip]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: '#E06D43',
          group: 'beak',
          layer: 4,
        },
        {
          id: 'sw-beak-r',
          verts: swayPts([[0.50, headTipY + 0.04, -0.015], beakTip, [0.46, neckTopY - 0.11, -0.015]]),
          frontIsColored: true,
          doubleSidedColor: 'colored',
          customHex: '#E06D43',
          group: 'beak',
          layer: 4,
        },
      ];

      const eyePos = swayPts([[0.42, headTipY + 0.03, 0.032]])[0];
      const decorations: SceneDecoration[] = [
        { kind: 'dot', center: eyePos, radius: 0.028, fill: '#3B281E', layer: 5 },
      ];

      return {
        faces,
        creases: [],
        targets: [],
        arrows: [],
        decorations,
        dragGuide: { from: [-0.4, 0, 0], to: [0.4, 0, 0] },
        sortByLayer: false,
        defaultCamera: opts?.camera ?? { yaw: -0.22, pitch: 0.22, zoom: 0.96 },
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

// Re-export helpers for convenience in model authoring
export { toPaperFaces, lerp3 };
export type { PaperFormat };
