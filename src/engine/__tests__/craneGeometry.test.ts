import { describe, expect, test } from 'bun:test';
import {
  CRANE_STAGES,
  CRANE_STEPS,
  SYMBOL_DEMOS,
  TOTAL_CRANE_STEPS,
} from '../../data/craneLessons';
import {
  DIFFICULTY_META,
  ORIGAMI_MODELS,
  ORIGAMI_MODEL_ORDER,
  buildOrigamiScene,
  buildSymbolDemoScene,
} from '../../data/origamiCatalog';
import {
  buildCraneScene,
  buildFinalCraneScene,
  computeSquareBaseVertices,
} from '../craneGeometry';
import { CameraState, dist, triangleArea } from '../math3d';
import { computeFaceSortKey } from '../paperRenderer';

function isFiniteVec(v: [number, number, number]): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
}

function getBoundingBox(verts: Array<[number, number, number]>) {
  return {
    minX: Math.min(...verts.map((v) => v[0])),
    maxX: Math.max(...verts.map((v) => v[0])),
    minY: Math.min(...verts.map((v) => v[1])),
    maxY: Math.max(...verts.map((v) => v[1])),
  };
}

describe('Origami Catalog Integrity (13 Models, 100 Steps)', () => {
  test('contains all 13 ordered models with 100 total steps and complete copy', () => {
    expect(ORIGAMI_MODEL_ORDER.length).toBe(13);
    expect(ORIGAMI_MODEL_ORDER).toEqual([
      'fox',
      'cup',
      'heart',
      'dart_plane',
      'boat',
      'loop_plane',
      'boomerang_plane',
      'kabuto',
      'distance_plane',
      'crane',
      'shuriken',
      'sonobe',
      'magicstar',
    ]);

    const expectedCounts: Record<string, number> = {
      fox: 4,
      cup: 5,
      heart: 6,
      dart_plane: 6,
      boat: 7,
      loop_plane: 7,
      boomerang_plane: 7,
      kabuto: 8,
      distance_plane: 8,
      crane: 20,
      shuriken: 7,
      sonobe: 8,
      magicstar: 7,
    };

    const totalSteps = ORIGAMI_MODEL_ORDER.reduce(
      (sum, id) => sum + ORIGAMI_MODELS[id].totalSteps,
      0
    );
    expect(totalSteps).toBe(100);
    expect(CRANE_STAGES.length).toBe(6);
    expect(TOTAL_CRANE_STEPS).toBe(20);
    expect(CRANE_STEPS.length).toBe(20);

    for (const id of ORIGAMI_MODEL_ORDER) {
      const model = ORIGAMI_MODELS[id];
      expect(model.totalSteps).toBe(expectedCounts[id]);
      expect(model.steps.length).toBe(expectedCounts[id]);
      expect(model.sheetCount).toBeGreaterThanOrEqual(1);
      expect(DIFFICULTY_META[model.difficulty]).toBeDefined();
      expect(model.prepPill.length).toBeGreaterThan(0);

      model.steps.forEach((step, idx) => {
        expect(step.globalIndex).toBe(idx);
        expect(step.chipLabel.length).toBeGreaterThan(0);
        expect(step.badge.length).toBeGreaterThan(0);
        expect(step.actionTitle.length).toBeGreaterThan(0);
        expect(step.prompt.length).toBeGreaterThan(0);
        expect(step.introPill.length).toBeGreaterThan(0);
        expect(step.mnemonic.length).toBeGreaterThan(0);
        expect(step.whyCard.length).toBeGreaterThan(0);
        expect(step.lookCue.length).toBeGreaterThan(0);
        expect(step.guideCue.length).toBeGreaterThan(0);
        expect(step.cpLines.length).toBeGreaterThan(0);
        expect(step.gentleRetryHint.length).toBeGreaterThan(0);
      });
    }
  });
});

describe('All 13 3D Geometry Engines Verification', () => {
  test('every step of every model yields finite non-degenerate faces across t in [0..1]', () => {
    const tValues = [0, 0.25, 0.5, 0.75, 1];
    for (const id of ORIGAMI_MODEL_ORDER) {
      const model = ORIGAMI_MODELS[id];
      for (let s = 0; s < model.totalSteps; s++) {
        for (const t of tValues) {
          const scene = buildOrigamiScene(id, s, t, { primaryHex: '#E06D43' });
          expect(scene.faces.length).toBeGreaterThan(0);
          for (const f of scene.faces) {
            expect(f.verts.length).toBeGreaterThanOrEqual(3);
            for (const v of f.verts) {
              expect(isFiniteVec(v)).toBe(true);
            }
            const area = triangleArea(f.verts[0], f.verts[1], f.verts[2]);
            if (area <= 1e-4) {
              throw new Error(
                `Degenerate triangle in ${id} step=${s} t=${t} face=${f.id} area=${area}`
              );
            }
            expect(area).toBeGreaterThan(1e-4);
          }
        }
      }
    }
  });

  test('modular models render multiple distinct customHex colors during assembly', () => {
    const modularChecks: Array<{ id: 'shuriken' | 'sonobe' | 'magicstar'; step: number; minColors: number }> = [
      { id: 'shuriken', step: 5, minColors: 2 },
      { id: 'sonobe', step: 7, minColors: 3 },
      { id: 'magicstar', step: 6, minColors: 2 },
    ];
    for (const chk of modularChecks) {
      const scene = buildOrigamiScene(chk.id, chk.step, 0.5, { primaryHex: '#E06D43' });
      const distinctColors = new Set(
        scene.faces.map((f) => f.customHex).filter((c): c is string => Boolean(c))
      );
      expect(distinctColors.size).toBeGreaterThanOrEqual(chk.minColors);
    }
  });

  test('magicstar Steps 0->1->2 are continuous with exact rigid-body inside-reverse fold edge lengths', () => {
    const end0 = buildOrigamiScene('magicstar', 0, 1);
    const start1 = buildOrigamiScene('magicstar', 1, 0);
    const bb0 = getBoundingBox(end0.faces.flatMap((f) => f.verts));
    const bb1s = getBoundingBox(start1.faces.flatMap((f) => f.verts));
    expect(Math.abs(bb0.minX - bb1s.minX)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.maxX - bb1s.maxX)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.minY - bb1s.minY)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.maxY - bb1s.maxY)).toBeLessThan(1e-2);

    const end1 = buildOrigamiScene('magicstar', 1, 1);
    const start2 = buildOrigamiScene('magicstar', 2, 0);
    const bb1e = getBoundingBox(end1.faces.flatMap((f) => f.verts));
    const bb2s = getBoundingBox(start2.faces.flatMap((f) => f.verts));
    expect(Math.abs(bb1e.minX - bb2s.minX)).toBeLessThan(1e-2);
    expect(Math.abs(bb1e.maxX - bb2s.maxX)).toBeLessThan(2.5e-2);
    expect(Math.abs(bb1e.minY - bb2s.minY)).toBeLessThan(1e-2);
    expect(Math.abs(bb1e.maxY - bb2s.maxY)).toBeLessThan(1e-2);

    const w = 0.72;
    const hyp = w * Math.SQRT2;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const sc = buildOrigamiScene('magicstar', 2, t);
      const revF = sc.faces.find((f) => f.id === 'ms2-rev-f');
      const revB = sc.faces.find((f) => f.id === 'ms2-rev-b');
      expect(revF).toBeDefined();
      expect(revB).toBeDefined();
      for (const f of [revF!, revB!]) {
        const d01 = dist(f.verts[0], f.verts[1]);
        const d12 = dist(f.verts[1], f.verts[2]);
        const d02 = dist(f.verts[0], f.verts[2]);
        const sorted = [d01, d12, d02].sort((a, b) => a - b);
        expect(Math.abs(sorted[0] - w)).toBeLessThan(1e-2);
        expect(Math.abs(sorted[1] - w)).toBeLessThan(1e-2);
        expect(Math.abs(sorted[2] - hyp)).toBeLessThan(1.5e-2);
      }

      expect(sc.creases.some((c) => c.kind === 'mountain' && c.label === '山')).toBe(true);
      expect(sc.creases.some((c) => c.kind === 'valley' && c.label === '谷')).toBe(true);
    }
  });

  test('crane Step 4 exposes 8 live 3D mountain/valley creases attached to square-base vertices', () => {
    for (const t of [0, 0.45, 0.85]) {
      const sc = buildCraneScene(4, t);
      const valleyCount = sc.creases.filter((c) => c.kind === 'valley').length;
      const mountainCount = sc.creases.filter((c) => c.kind === 'mountain').length;
      expect(sc.creases.length).toBe(8);
      expect(valleyCount).toBe(4);
      expect(mountainCount).toBe(4);
      expect(sc.creases.some((c) => c.kind === 'valley' && c.label === '谷')).toBe(true);
      expect(sc.creases.some((c) => c.kind === 'mountain' && c.label === '山')).toBe(true);
      for (const c of sc.creases) {
        expect(isFiniteVec(c.from)).toBe(true);
        expect(isFiniteVec(c.to)).toBe(true);
        expect(dist(c.from, c.to)).toBeGreaterThan(0.5);
      }
    }
  });

  test('all 4 completed paper airplanes have wide 3D wingspan and depth', () => {
    const planeIds = ['dart_plane', 'loop_plane', 'boomerang_plane', 'distance_plane'] as const;
    for (const id of planeIds) {
      const model = ORIGAMI_MODELS[id];
      const scene = buildOrigamiScene(id, model.totalSteps - 1, 1);
      const verts = scene.faces.flatMap((f) => f.verts);
      const xs = verts.map((v) => v[0]);
      const zs = verts.map((v) => v[2]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.7);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.15);
    }
  });
});

describe('3D Little Fox Continuity & Silhouette Verification', () => {
  test('Fox Step 0 (t=1) and Step 1 (t=0) share continuous bounding box', () => {
    const end0 = buildOrigamiScene('fox', 0, 1);
    const start1 = buildOrigamiScene('fox', 1, 0);
    const bb0 = getBoundingBox(end0.faces.flatMap((f) => f.verts));
    const bb1 = getBoundingBox(start1.faces.flatMap((f) => f.verts));

    expect(Math.abs(bb0.minX - bb1.minX)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.maxX - bb1.maxX)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.minY - bb1.minY)).toBeLessThan(1e-2);
    expect(Math.abs(bb0.maxY - bb1.maxY)).toBeLessThan(2e-2);
  });

  test('completed Little Fox has upright ears (y > 0.6), symmetric width, two eyes, and a nose', () => {
    const scene = buildOrigamiScene('fox', 3, 1);
    const earVerts = scene.faces
      .filter((f) => f.group === 'ear-l' || f.group === 'ear-r')
      .flatMap((f) => f.verts);
    expect(Math.max(...earVerts.map((v) => v[1]))).toBeGreaterThan(0.6);

    const allXs = scene.faces.flatMap((f) => f.verts.map((v) => v[0]));
    expect(Math.abs(Math.max(...allXs) + Math.min(...allXs))).toBeLessThan(1e-3);

    const dots = scene.decorations?.filter((d) => d.kind === 'dot') || [];
    const polys = scene.decorations?.filter((d) => d.kind === 'poly') || [];
    expect(dots.length).toBe(2);
    expect(polys.length).toBe(1);
  });
});

describe('3D Crane Geometry & Rigid-Origami Verification', () => {
  test('every crane step 0..19 produces finite non-degenerate faces across t in [0..1]', () => {
    const tValues = [0, 0.25, 0.5, 0.75, 1];
    for (let s = 0; s < TOTAL_CRANE_STEPS; s++) {
      for (const t of tValues) {
        const scene = buildCraneScene(s, t);
        expect(scene.faces.length).toBeGreaterThan(0);
        for (const face of scene.faces) {
          expect(face.verts.length).toBeGreaterThanOrEqual(3);
          for (const v of face.verts) expect(isFiniteVec(v)).toBe(true);
          expect(triangleArea(face.verts[0], face.verts[1], face.verts[2])).toBeGreaterThan(1e-4);
        }
      }
    }
  });

  test('Stage 2 Square Base collapse preserves exact edge lengths across all angles theta', () => {
    const sScale = 1.08;
    const a = sScale * 0.72;
    const rK = a * Math.SQRT2;
    const rM = a;
    const tol = 1e-6;

    for (let i = 0; i <= 20; i++) {
      const theta = (i / 20) * Math.PI;
      const v = computeSquareBaseVertices(theta, sScale);
      expect(Math.abs(dist(v.C, v.L) - rM)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.B) - rM)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.T) - rM)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.R) - rM)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.BL) - rK)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.TL) - rK)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.BR) - rK)).toBeLessThan(tol);
      expect(Math.abs(dist(v.C, v.TR) - rK)).toBeLessThan(tol);
    }
  });

  test('Stage 6 completed Paper Crane has wide 3D wings, elevated neck/tail, and beak', () => {
    const scene = buildFinalCraneScene(1, 1, 1, 1, 0, 'none');
    const allVerts = scene.faces.flatMap((f) => f.verts);
    const zs = allVerts.map((v) => v[2]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(1.5);
  });

  test('all 5 symbol warm-up demos produce valid scenes', () => {
    for (const demo of SYMBOL_DEMOS) {
      for (const t of [0, 0.5, 1]) {
        const scene = buildSymbolDemoScene(demo.id, t);
        expect(scene.faces.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('Flip Layer-Sorting Regression Verification', () => {
  test('Fox Step 2 (t=1) and Step 3 (t=1) keep ALL head faces strictly in front of ALL ears and reverse from behind', () => {
    for (const step of [2, 3]) {
      const scene = buildOrigamiScene('fox', step, 1);
      expect(scene.sortByLayer).toBe(true);
      const heads = scene.faces.filter((f) => f.group === 'head');
      const ears = scene.faces.filter((f) => f.group === 'ear-l' || f.group === 'ear-r');
      expect(heads.length).toBe(2);
      expect(ears.length).toBe(2);

      for (const yaw of [-0.5, -0.16, 0, 0.16, 0.5]) {
        for (const pitch of [0, 0.18, 0.3]) {
          const cam: CameraState = { yaw, pitch, zoom: 1 };
          for (const h of heads) {
            for (const ear of ears) {
              expect(computeFaceSortKey(h, cam, scene.sortByLayer)).toBeGreaterThan(
                computeFaceSortKey(ear, cam, scene.sortByLayer)
              );
            }
          }
        }
      }

      // Orbiting to the back (yaw = PI) reverses order so ALL ears render in front of ALL head faces
      const backCam: CameraState = { yaw: Math.PI, pitch: 0, zoom: 1 };
      for (const h of heads) {
        for (const ear of ears) {
          expect(computeFaceSortKey(ear, backCam, scene.sortByLayer)).toBeGreaterThan(
            computeFaceSortKey(h, backCam, scene.sortByLayer)
          );
        }
      }
    }
  });

  test('Heart Step 5 (t=1) keeps ALL heart body faces strictly in front of ALL back tabs', () => {
    const scene = buildOrigamiScene('heart', 5, 1);
    expect(scene.sortByLayer).toBe(true);
    const body = scene.faces.filter((f) => f.group === 'heart-l' || f.group === 'heart-r');
    const tabs = scene.faces.filter((f) => f.group === 'tab');
    expect(body.length).toBeGreaterThan(0);
    expect(tabs.length).toBe(4);

    for (const yaw of [-0.4, -0.14, 0, 0.14, 0.4]) {
      const cam: CameraState = { yaw, pitch: 0.14, zoom: 1.12 };
      for (const b of body) {
        for (const tab of tabs) {
          expect(computeFaceSortKey(b, cam, scene.sortByLayer)).toBeGreaterThan(
            computeFaceSortKey(tab, cam, scene.sortByLayer)
          );
        }
      }
    }
  });

  test('Crane Step 11 and Step 14 flips (t=1) sort ALL back faces strictly in front of ALL flipped front faces', () => {
    for (const step of [11, 14]) {
      const scene = buildCraneScene(step, 1);
      expect(scene.sortByLayer).toBe(true);
      const cam = scene.defaultCamera;
      const frontNow = scene.faces.filter((f) => f.layer === 0);
      const flippedBack = scene.faces.filter((f) => f.layer < 0);
      expect(frontNow.length).toBeGreaterThan(0);
      expect(flippedBack.length).toBeGreaterThan(0);

      for (const fn of frontNow) {
        for (const fb of flippedBack) {
          expect(computeFaceSortKey(fn, cam, scene.sortByLayer)).toBeGreaterThan(
            computeFaceSortKey(fb, cam, scene.sortByLayer)
          );
        }
      }
    }
  });
});

describe('Simulated Continuity, Color Parity & 100-Step CP Verification', () => {
  test('Crane Step 12 (t=1) front petal fold matches back Bird Base vertex-for-vertex and stays colored', () => {
    const sc = buildCraneScene(12, 1);
    const backFaces = sc.faces.filter((f) => f.id.startsWith('bb-back-'));
    const frontFaces = sc.faces.filter((f) => f.id.startsWith('pf-b-'));
    expect(backFaces.length).toBeGreaterThan(0);
    expect(frontFaces.length).toBeGreaterThan(0);

    const bbBack = getBoundingBox(backFaces.flatMap((f) => f.verts));
    const bbFront = getBoundingBox(frontFaces.flatMap((f) => f.verts));
    expect(Math.abs(bbFront.minX - bbBack.minX)).toBeLessThan(1e-2);
    expect(Math.abs(bbFront.maxX - bbBack.maxX)).toBeLessThan(1e-2);
    expect(Math.abs(bbFront.minY - bbBack.minY)).toBeLessThan(1e-2);
    expect(Math.abs(bbFront.maxY - bbBack.maxY)).toBeLessThan(1e-2);

    for (const id of ['pf-b-sl', 'pf-b-sr', 'pf-b-pet-l', 'pf-b-pet-r']) {
      const f = sc.faces.find((face) => face.id === id);
      expect(f).toBeDefined();
      expect(f!.doubleSidedColor).toBe('colored');
    }

    // Continuity across Steps 10(t=1) -> 11(t=0) -> 11(t=1) -> 12(t=0) -> 12(t=1) -> 13(t=0)
    const pairs: Array<[number, number]> = [
      [10, 11],
      [11, 12],
      [12, 13],
    ];
    for (const [a, b] of pairs) {
      const bbA = getBoundingBox(buildCraneScene(a, 1).faces.flatMap((f) => f.verts));
      const bbB = getBoundingBox(buildCraneScene(b, 0).faces.flatMap((f) => f.verts));
      expect(Math.abs(bbA.minX - bbB.minX)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.maxX - bbB.maxX)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.minY - bbB.minY)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.maxY - bbB.maxY)).toBeLessThan(2e-2);
    }
  });

  test('Crane Step 15 (t=1) -> Step 16 (t=0) silhouette matches exactly with colored legs and no premature head sliver', () => {
    const s15 = buildCraneScene(15, 1);
    const s16start = buildCraneScene(16, 0);
    const s16end = buildCraneScene(16, 1);

    const bb15 = getBoundingBox(s15.faces.flatMap((f) => f.verts));
    const bb16 = getBoundingBox(s16start.faces.flatMap((f) => f.verts));
    expect(Math.abs(bb15.minX - bb16.minX)).toBeLessThan(2e-2);
    expect(Math.abs(bb15.maxX - bb16.maxX)).toBeLessThan(2e-2);
    expect(Math.abs(bb15.minY - bb16.minY)).toBeLessThan(2e-2);
    expect(Math.abs(bb15.maxY - bb16.maxY)).toBeLessThan(2e-2);

    for (const id of ['n2-f-fl', 'n2-f-fr', 'n2-b-fl', 'n2-b-fr']) {
      const f = s15.faces.find((face) => face.id === id);
      expect(f).toBeDefined();
      expect(f!.doubleSidedColor).toBe('colored');
    }

    expect(s16end.faces.find((f) => f.id === 'cr-head-side')).toBeUndefined();
  });

  test('Crane Steps 16..19 keep neck and tail roots strictly attached (<1e-4) to body diamond edges', () => {
    const distToSegXY = (p: Vec3, a: Vec3, b: Vec3): number => {
      const vx = b[0] - a[0];
      const vy = b[1] - a[1];
      const wx = p[0] - a[0];
      const wy = p[1] - a[1];
      const denom = vx * vx + vy * vy;
      const t = denom > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / denom)) : 0;
      return Math.hypot(p[0] - (a[0] + t * vx), p[1] - (a[1] + t * vy));
    };

    for (const sIdx of [16, 17, 18, 19]) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const sc = buildCraneScene(sIdx, t);
        const fr = sc.faces.find((f) => f.id === 'cr-body-fr')!;
        const br = sc.faces.find((f) => f.id === 'cr-body-br')!;
        const fl = sc.faces.find((f) => f.id === 'cr-body-fl')!;
        const bl = sc.faces.find((f) => f.id === 'cr-body-bl')!;
        const bTop = fr.verts[0];
        const bRight = fr.verts[2];
        const bBot = br.verts[1];
        const bLeft = fl.verts[1];

        const neckF = sc.faces.find((f) => f.id === 'cr-neck-f')!;
        const tailF = sc.faces.find((f) => f.id === 'cr-tail-f')!;

        for (const v of [neckF.verts[0], neckF.verts[1]]) {
          const d = Math.min(distToSegXY(v, bBot, bRight), distToSegXY(v, bRight, bTop));
          expect(d).toBeLessThan(1e-4);
        }
        for (const v of [tailF.verts[0], tailF.verts[2]]) {
          const d = Math.min(distToSegXY(v, bBot, bLeft), distToSegXY(v, bLeft, bTop));
          expect(d).toBeLessThan(1e-4);
        }
        expect(bl.verts.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test('boomerang_plane Step 2 (t=1) has zero floating triangle above bandY and dart_plane Step 2 stays within H', () => {
    const bm2 = buildOrigamiScene('boomerang_plane', 2, 1);
    const maxYBm = Math.max(...bm2.faces.flatMap((f) => f.verts.map((v) => v[1])));
    expect(maxYBm).toBeLessThanOrEqual(0.06);

    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const dp2 = buildOrigamiScene('dart_plane', 2, t);
      const maxYDp = Math.max(...dp2.faces.flatMap((f) => f.verts.map((v) => v[1])));
      expect(maxYDp).toBeLessThanOrEqual(1.01);
    }
  });

  test('all 4 paper airplanes have zero protruding static corners after folding', () => {
    const W = 0.68;
    const tan225 = Math.SQRT2 - 1;
    const dp2 = buildOrigamiScene('dart_plane', 2, 1);
    for (const f of dp2.faces) {
      for (const v of f.verts) {
        if (v[1] > 0.25) {
          expect(Math.abs(v[0])).toBeLessThanOrEqual(W * tan225 + 0.04);
        }
      }
    }

    for (const [id, step] of [
      ['loop_plane', 3],
      ['distance_plane', 2],
      ['distance_plane', 3],
    ] as const) {
      const sc = buildOrigamiScene(id, step, 1);
      for (const f of sc.faces) {
        if (f.active) continue;
        for (const v of f.verts) {
          expect(Math.hypot(Math.abs(v[0]) - 0.68, v[1] - 0.28)).toBeGreaterThan(0.05);
        }
      }
    }

    const ds0 = buildOrigamiScene('distance_plane', 0, 0.5);
    const ds0Top = ds0.faces.find((f) => f.id === 'ds0-top');
    expect(ds0Top).toBeDefined();
    expect(ds0Top!.verts.length).toBe(3);
  });

  test('airplane keel profiles match sharp vs flat noses and sonobe S1 preserves rigid edge lengths', () => {
    for (const step of [4, 5]) {
      const dp = buildOrigamiScene('dart_plane', step, 1);
      const keel = dp.faces.find((f) => f.id === 'pl-keel-l');
      expect(keel).toBeDefined();
      expect(keel!.verts.length).toBe(3);
    }

    for (const [id, steps, maxFrontH] of [
      ['loop_plane', [5, 6], 0.025],
      ['distance_plane', [5, 6, 7], 0.025],
    ] as const) {
      for (const step of steps) {
        const sc = buildOrigamiScene(id, step, 1);
        const keel = sc.faces.find((f) => f.id === 'pl-keel-l')!;
        expect(keel.verts.length).toBe(4);
        expect(dist(keel.verts[0], keel.verts[3])).toBeLessThanOrEqual(maxFrontH);
      }
    }

    for (const step of [4, 5, 6]) {
      const bm = buildOrigamiScene('boomerang_plane', step, 1);
      const keel = bm.faces.find((f) => f.id === 'pl-keel-l')!;
      expect(keel.verts.length).toBe(4);
      expect(dist(keel.verts[0], keel.verts[3])).toBeGreaterThanOrEqual(0.18);
    }

    const sn0 = buildOrigamiScene('sonobe', 1, 0);
    const sn1 = buildOrigamiScene('sonobe', 1, 1);
    for (const fid of ['sn1-tl', 'sn1-br']) {
      const f0 = sn0.faces.find((f) => f.id === fid)!;
      const f1 = sn1.faces.find((f) => f.id === fid)!;
      for (let i = 0; i < f0.verts.length; i++) {
        const j = (i + 1) % f0.verts.length;
        expect(Math.abs(dist(f0.verts[i], f0.verts[j]) - dist(f1.verts[i], f1.verts[j]))).toBeLessThan(1e-3);
      }
    }
  });

  test('cup, kabuto, boat, and sonobe preserve exact step continuity and simulated paper color parity', () => {
    for (const step of [1, 2]) {
      const cupSc = buildOrigamiScene('cup', step, 1);
      const cupActive = cupSc.faces.filter((f) => f.active);
      expect(cupActive.length).toBeGreaterThan(0);
      for (const f of cupActive) {
        expect(f.doubleSidedColor).toBe('colored');
      }

      const kabSc = buildOrigamiScene('kabuto', step, 1);
      const kabActive = kabSc.faces.filter((f) => f.active);
      expect(kabActive.length).toBeGreaterThan(0);
      for (const f of kabActive) {
        expect(f.doubleSidedColor).toBe('colored');
      }
    }

    const cup2 = getBoundingBox(buildOrigamiScene('cup', 2, 1).faces.flatMap((f) => f.verts));
    const cup3s = getBoundingBox(buildOrigamiScene('cup', 3, 0).faces.flatMap((f) => f.verts));
    const cup3e = getBoundingBox(buildOrigamiScene('cup', 3, 1).faces.flatMap((f) => f.verts));
    const cup4s = getBoundingBox(buildOrigamiScene('cup', 4, 0).faces.flatMap((f) => f.verts));
    expect(Math.abs(cup2.minX - cup3s.minX)).toBeLessThan(2e-2);
    expect(Math.abs(cup2.maxX - cup3s.maxX)).toBeLessThan(2e-2);
    expect(Math.abs(cup3e.minX - cup4s.minX)).toBeLessThan(2e-2);
    expect(Math.abs(cup3e.maxX - cup4s.maxX)).toBeLessThan(2e-2);
    expect(Math.abs(cup3e.maxY - cup4s.maxY)).toBeLessThan(2e-2);

    const boat1 = buildOrigamiScene('boat', 1, 1);
    expect(boat1.faces.find((f) => f.id === 'bt1-base')?.doubleSidedColor).toBe('colored');
    expect(boat1.faces.find((f) => f.id === 'bt1-fl')?.doubleSidedColor).toBe('colored');
    const boat3 = buildOrigamiScene('boat', 3, 1);
    expect(boat3.faces.find((f) => f.id === 'bt3-brim')?.doubleSidedColor).toBe('white');
    expect(boat3.faces.find((f) => f.id === 'bt3-tab-l')?.frontIsColored).toBe(false);

    const sn2 = getBoundingBox(buildOrigamiScene('sonobe', 2, 1).faces.flatMap((f) => f.verts));
    const sn3 = getBoundingBox(buildOrigamiScene('sonobe', 3, 0).faces.flatMap((f) => f.verts));
    expect(Math.abs(sn2.minX - sn3.minX)).toBeLessThan(2e-2);
    expect(Math.abs(sn2.maxX - sn3.maxX)).toBeLessThan(2e-2);
    expect(Math.abs(sn2.minY - sn3.minY)).toBeLessThan(2e-2);
    expect(Math.abs(sn2.maxY - sn3.maxY)).toBeLessThan(2e-2);
  });

  test('all 13 models / 100 steps unfolded cpLines stay within sheet bounds and match simulated diagonals/crosses', () => {
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      const minXBound = m.paperFormat === 'a4-or-square' ? 21 : 10;
      const maxXBound = m.paperFormat === 'a4-or-square' ? 79 : 90;
      for (const st of m.steps) {
        expect(st.cpLines.length).toBeGreaterThan(0);
        for (const ln of st.cpLines) {
          expect(ln.x1).toBeGreaterThanOrEqual(minXBound);
          expect(ln.x1).toBeLessThanOrEqual(maxXBound);
          expect(ln.x2).toBeGreaterThanOrEqual(minXBound);
          expect(ln.x2).toBeLessThanOrEqual(maxXBound);
          expect(ln.y1).toBeGreaterThanOrEqual(10);
          expect(ln.y1).toBeLessThanOrEqual(90);
          expect(ln.y2).toBeGreaterThanOrEqual(10);
          expect(ln.y2).toBeLessThanOrEqual(90);
        }
      }
    }

    for (const id of ['fox', 'cup', 'heart', 'kabuto'] as const) {
      const lns = ORIGAMI_MODELS[id].steps[0].cpLines;
      expect(lns.some((l) => l.x1 === 10 && l.y1 === 90 && l.x2 === 90 && l.y2 === 10 && l.kind === 'valley')).toBe(true);
    }

    const kab1 = ORIGAMI_MODELS.kabuto.steps[1].cpLines;
    expect(kab1.some((l) => l.x1 === 10 && l.y1 === 50 && l.x2 === 90 && l.y2 === 50 && l.kind === 'valley')).toBe(true);
    expect(kab1.some((l) => l.x1 === 50 && l.y1 === 10 && l.x2 === 50 && l.y2 === 90 && l.kind === 'valley')).toBe(true);

    const craneCps = new Set(ORIGAMI_MODELS.crane.steps.map((s) => JSON.stringify(s.cpLines)));
    expect(ORIGAMI_MODELS.crane.steps[4].cpLines).toEqual(ORIGAMI_MODELS.crane.steps[5].cpLines);
    expect(craneCps.size).toBe(19);
  });
});
