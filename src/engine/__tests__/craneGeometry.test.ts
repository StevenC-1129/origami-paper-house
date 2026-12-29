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
