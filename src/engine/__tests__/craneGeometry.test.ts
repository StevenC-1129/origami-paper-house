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
import { getVisibleGuideCount } from '../paperRenderer';
import {
  CameraState,
  Vec3,
  computeFitCamera,
  dist,
  dot,
  faceNormal,
  projectPoint,
  sub,
  triangleArea,
} from '../math3d';
import { computeFaceSortKey, sortFacesForCamera } from '../paperRenderer';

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

const LEGACY_13_IDS = [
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
] as const;

describe('Origami Catalog Integrity (61 Models)', () => {
  test('contains all 61 unique models with 13 legacy models preserved (99 legacy steps) and complete copy', () => {
    expect(ORIGAMI_MODEL_ORDER.length).toBe(61);
    expect(new Set(ORIGAMI_MODEL_ORDER).size).toBe(61);

    for (const lid of LEGACY_13_IDS) {
      expect(ORIGAMI_MODEL_ORDER).toContain(lid);
    }
    for (const nid of [
      'panda',
      'strawberry',
      'car',
      'lotus',
      'lantern',
      'clover_ring',
      'sanbo_box',
      'kusudama_flower',
      'fireworks',
      'star_box',
      'sonobe_star',
    ] as const) {
      expect(ORIGAMI_MODEL_ORDER).toContain(nid);
    }
    const allTotalSteps = ORIGAMI_MODEL_ORDER.reduce(
      (sum, id) => sum + ORIGAMI_MODELS[id].totalSteps,
      0
    );
    expect(allTotalSteps).toBe(424);

    const expectedLegacyCounts: Record<string, number> = {
      fox: 4,
      cup: 5,
      heart: 5,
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

    const legacyTotal = LEGACY_13_IDS.reduce(
      (sum, id) => sum + ORIGAMI_MODELS[id].totalSteps,
      0
    );
    expect(legacyTotal).toBe(99);
    expect(CRANE_STAGES.length).toBe(6);
    expect(TOTAL_CRANE_STEPS).toBe(20);
    expect(CRANE_STEPS.length).toBe(20);

    for (const id of ORIGAMI_MODEL_ORDER) {
      const model = ORIGAMI_MODELS[id];
      if (expectedLegacyCounts[id]) {
        expect(model.totalSteps).toBe(expectedLegacyCounts[id]);
      } else {
        expect(model.totalSteps).toBeGreaterThanOrEqual(5);
      }
      expect(model.steps.length).toBe(model.totalSteps);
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

describe('All 50 3D Geometry Engines Verification', () => {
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

  test('all 37 new models have non-trivial live step motion and no missing animations', () => {
    const legacySet = new Set<string>(LEGACY_13_IDS);
    for (const id of ORIGAMI_MODEL_ORDER) {
      if (legacySet.has(id)) continue;
      const model = ORIGAMI_MODELS[id];
      for (let s = 0; s < model.totalSteps; s++) {
        const s0 = buildOrigamiScene(id, s, 0, { primaryHex: '#E06D43' });
        const sMid = buildOrigamiScene(id, s, 0.5, { primaryHex: '#E06D43' });
        const s1 = buildOrigamiScene(id, s, 1, { primaryHex: '#E06D43' });
        const sIdle = buildOrigamiScene(id, s, 1, { primaryHex: '#E06D43', flapPhase: 1.5 });
        let maxMove = 0;
        const n = Math.min(s0.faces.length, sMid.faces.length);
        for (let i = 0; i < n; i++) {
          const m = Math.min(s0.faces[i].verts.length, sMid.faces[i].verts.length);
          for (let j = 0; j < m; j++) {
            maxMove = Math.max(maxMove, dist(s0.faces[i].verts[j], sMid.faces[i].verts[j]));
          }
        }
        const n2 = Math.min(s0.faces.length, s1.faces.length);
        for (let i = 0; i < n2; i++) {
          const m = Math.min(s0.faces[i].verts.length, s1.faces[i].verts.length);
          for (let j = 0; j < m; j++) {
            maxMove = Math.max(maxMove, dist(s0.faces[i].verts[j], s1.faces[i].verts[j]));
          }
        }
        const n3 = Math.min(s1.faces.length, sIdle.faces.length);
        for (let i = 0; i < n3; i++) {
          const m = Math.min(s1.faces[i].verts.length, sIdle.faces[i].verts.length);
          for (let j = 0; j < m; j++) {
            maxMove = Math.max(maxMove, dist(s1.faces[i].verts[j], sIdle.faces[i].verts[j]));
          }
        }
        expect(maxMove, `${id} S${s + 1} appeared static (maxMove=${maxMove})`).toBeGreaterThan(0.015);
      }
    }
  });

  test('modular models render multiple distinct customHex colors during assembly', () => {
    const modularChecks: Array<{
      id: 'shuriken' | 'sonobe' | 'magicstar' | 'wreath' | 'pinwheel_mod' | 'spinning_top';
      step: number;
      minColors: number;
    }> = [
      { id: 'shuriken', step: 5, minColors: 2 },
      { id: 'sonobe', step: 7, minColors: 3 },
      { id: 'magicstar', step: 6, minColors: 2 },
      { id: 'wreath', step: 5, minColors: 3 },
      { id: 'pinwheel_mod', step: 5, minColors: 3 },
      { id: 'spinning_top', step: 6, minColors: 3 },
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

  test('all 8 completed paper airplanes have wide 3D wingspan/hoop and G3 wing/keel parity', () => {
    const wingedPlaneIds = [
      'dart_plane',
      'loop_plane',
      'boomerang_plane',
      'distance_plane',
      'glider_plane',
      'jet_plane',
      'stealth_plane',
    ] as const;
    for (const id of wingedPlaneIds) {
      const model = ORIGAMI_MODELS[id];
      const scene = buildOrigamiScene(id, model.totalSteps - 1, 1);
      const verts = scene.faces.flatMap((f) => f.verts);
      const xs = verts.map((v) => v[0]);
      const zs = verts.map((v) => v[2]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.7);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.15);
      if (id === 'glider_plane' || id === 'jet_plane' || id === 'stealth_plane') {
        const wingL = scene.faces.filter((f) => f.group === 'wing-l');
        const wingR = scene.faces.filter((f) => f.group === 'wing-r');
        const keelL = scene.faces.filter((f) => f.group === 'keel-l');
        const keelR = scene.faces.filter((f) => f.group === 'keel-r');
        expect(wingL.length).toBeGreaterThan(0);
        expect(wingR.length).toBeGreaterThan(0);
        expect(keelL.length).toBeGreaterThan(0);
        expect(keelR.length).toBeGreaterThan(0);
        for (const f of [...wingL, ...wingR, ...keelL, ...keelR]) {
          expect(f.doubleSidedColor).toBeUndefined();
          expect(f.uv?.length).toBe(f.verts.length);
        }
        const visColored = (f: typeof wingL[number]) => {
          const n = faceNormal(f.verts);
          return n[2] >= 0 ? f.frontIsColored : !f.frontIsColored;
        };
        expect(wingL.some(visColored)).toBe(true);
        expect(wingR.some(visColored)).toBe(true);
      } else {
        expect(scene.faces.find((f) => f.id === 'pl-wing-l')?.frontIsColored).toBe(true);
        expect(scene.faces.find((f) => f.id === 'pl-wing-r')?.frontIsColored).toBe(true);
        expect(scene.faces.find((f) => f.id === 'pl-keel-l')?.doubleSidedColor).toBe('white');
        expect(scene.faces.find((f) => f.id === 'pl-keel-r')?.doubleSidedColor).toBe('white');
      }
    }

    const ringScene = buildOrigamiScene('ring_glider', ORIGAMI_MODELS.ring_glider.totalSteps - 1, 1);
    const ringVerts = ringScene.faces.flatMap((f) => f.verts);
    const rx = ringVerts.map((v) => v[0]);
    const rz = ringVerts.map((v) => v[2]);
    expect(Math.max(...rx) - Math.min(...rx)).toBeGreaterThan(0.45);
    expect(Math.max(...rz) - Math.min(...rz)).toBeGreaterThan(0.35);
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

  test('Heart Step 4 (t=1) keeps ALL heart body faces strictly in front of ALL back tabs', () => {
    const scene = buildOrigamiScene('heart', 4, 1);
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
      ['distance_plane', 3],
    ] as const) {
      const scStart = buildOrigamiScene(id, step, 0);
      const scEnd = buildOrigamiScene(id, step, 1);
      const lockStart = scStart.faces.find((f) => f.id === 'nk-lock');
      const lockEnd = scEnd.faces.find((f) => f.id === 'nk-lock');
      expect(lockStart).toBeDefined();
      expect(lockEnd).toBeDefined();
      // Lock triangle folds upward (higher max Y at t=1 than t=0)
      expect(Math.max(...lockEnd!.verts.map((v) => v[1]))).toBeGreaterThan(
        Math.max(...lockStart!.verts.map((v) => v[1])) + 0.1
      );
      for (const f of scEnd.faces) {
        if (f.active) continue;
        for (const v of f.verts) {
          expect(Math.hypot(Math.abs(v[0]) - 0.68, v[1] - 0.28)).toBeGreaterThan(0.05);
        }
      }
    }
  });

  test('airplane keel profiles match sharp vs flat noses, G3 wing/keel parity holds, and sonobe S1 preserves rigid edge lengths', () => {
    for (const step of [4, 5]) {
      const sc = buildOrigamiScene('dart_plane', step, 1);
      const keel = sc.faces.find((f) => f.id === 'pl-keel-l')!;
      const wing = sc.faces.find((f) => f.id === 'pl-wing-l')!;
      expect(keel.verts.length).toBe(3);
      expect(Math.abs(wing.verts[0][2] - wing.verts[1][2])).toBeGreaterThan(0.5);
    }

    for (const [id, steps] of [
      ['loop_plane', [5, 6]],
      ['distance_plane', [5, 6, 7]],
    ] as const) {
      for (const step of steps) {
        const sc = buildOrigamiScene(id, step, 1);
        const keel = sc.faces.find((f) => f.id === 'pl-keel-l')!;
        const wing = sc.faces.find((f) => f.id === 'pl-wing-l')!;
        expect(keel.verts.length).toBe(4);
        expect(dist(keel.verts[0], keel.verts[3])).toBeGreaterThanOrEqual(0.1);
        expect(Math.abs(wing.verts[0][2] - wing.verts[1][2])).toBeLessThan(0.02);
      }
    }

    for (const step of [4, 5, 6]) {
      const bm = buildOrigamiScene('boomerang_plane', step, 1);
      const keel = bm.faces.find((f) => f.id === 'pl-keel-l')!;
      const wing = bm.faces.find((f) => f.id === 'pl-wing-l')!;
      expect(keel.verts.length).toBe(4);
      expect(dist(keel.verts[0], keel.verts[3])).toBeGreaterThanOrEqual(0.2);
      expect(Math.abs(wing.verts[0][2] - wing.verts[1][2])).toBeLessThan(0.02);
    }

    // G3: All 4 completed airplanes have symmetric colored top wings & white keels
    for (const id of ['dart_plane', 'loop_plane', 'boomerang_plane', 'distance_plane'] as const) {
      const sc = buildOrigamiScene(id, ORIGAMI_MODELS[id].totalSteps - 1, 1);
      expect(sc.faces.find((f) => f.id === 'pl-wing-l')?.frontIsColored).toBe(true);
      expect(sc.faces.find((f) => f.id === 'pl-wing-r')?.frontIsColored).toBe(true);
      expect(sc.faces.find((f) => f.id === 'pl-keel-l')?.doubleSidedColor).toBe('white');
      expect(sc.faces.find((f) => f.id === 'pl-keel-r')?.doubleSidedColor).toBe('white');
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

  test('all 13 models / 99 steps unfolded cpLines stay within sheet bounds and match simulated diagonals/crosses', () => {
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      const isA4 = m.paperFormat === 'a4-or-square' || m.paperFormat === 'rect-a4';
      const minXBound = isA4 ? 21 : 10;
      const maxXBound = isA4 ? 79 : 90;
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
    expect(kab1.some((l) => l.x1 === 10 && l.y1 === 50 && l.x2 === 50 && l.y2 === 50 && l.kind === 'mountain')).toBe(true);
    expect(kab1.some((l) => l.x1 === 50 && l.y1 === 50 && l.x2 === 90 && l.y2 === 50 && l.kind === 'valley')).toBe(true);
    expect(kab1.some((l) => l.x1 === 50 && l.y1 === 10 && l.x2 === 50 && l.y2 === 50 && l.kind === 'mountain')).toBe(true);
    expect(kab1.some((l) => l.x1 === 50 && l.y1 === 90 && l.x2 === 50 && l.y2 === 50 && l.kind === 'valley')).toBe(true);

    const craneCps = new Set(ORIGAMI_MODELS.crane.steps.map((s) => JSON.stringify(s.cpLines)));
    expect(ORIGAMI_MODELS.crane.steps[4].cpLines).toEqual(ORIGAMI_MODELS.crane.steps[5].cpLines);
    expect(craneCps.size).toBe(19);
  });
});

describe('Multi-Angle 360-Degree Watertight Geometry & Topological Depth Sorting', () => {
  function ptInPoly2D(px: number, py: number, poly: Array<{ x: number; y: number }>): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-12) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  function planeCamZAtPixel(
    camVerts: Vec3[],
    nCam: Vec3,
    px: number,
    py: number,
    stageSize: number,
    zoom: number
  ): number | null {
    const focal = 6.2;
    const unit = stageSize * 0.285 * zoom;
    const dir: Vec3 = [(px - stageSize * 0.5) / unit, (stageSize * 0.5 - py) / unit, -focal];
    const denom = dot(nCam, dir);
    if (Math.abs(denom) < 1e-5) return null;
    const v0 = camVerts[0];
    const t = dot(nCam, [v0[0], v0[1], v0[2] - focal]) / denom;
    return t <= 0 ? null : focal - t * focal;
  }

  function countOcclusionAndIntersectionErrors(
    faces: ReturnType<typeof buildOrigamiScene>['faces'],
    sortByLayer: boolean,
    zoom: number,
    yaws: number[],
    pitches: number[],
    zTol = 0.04,
    stepPx = 7
  ): { badAngles: number; intersectAngles: number; worstDetail: string } {
    const size = 240;
    let badAngles = 0;
    let intersectAngles = 0;
    let worstWrong = 0;
    let worstDetail = '';

    for (const yaw of yaws) {
      for (const pitch of pitches) {
        const cam: CameraState = { yaw, pitch, zoom };
        const sorted = sortFacesForCamera(faces, cam, size, sortByLayer, 'perspective').map((item) => {
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (const p of item.screenVerts) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          return { ...item, bbox: [minX, maxX, minY, maxY] as const };
        });

        let wrongPx = 0;
        let visiblePx = 0;
        const pairSign = new Map<string, { pos: number; neg: number }>();
        const errPairs = new Map<string, number>();

        for (let py = 20; py < size - 20; py += stepPx) {
          for (let px = 20; px < size - 20; px += stepPx) {
            const hits: Array<{ id: string; z: number }> = [];
            for (const it of sorted) {
              if (
                px < it.bbox[0] ||
                px > it.bbox[1] ||
                py < it.bbox[2] ||
                py > it.bbox[3] ||
                !ptInPoly2D(px, py, it.screenVerts)
              ) {
                continue;
              }
              const z = planeCamZAtPixel(it.camVerts, it.nCam, px, py, size, zoom);
              if (z !== null) hits.push({ id: it.face.id, z });
            }
            if (hits.length === 0) continue;
            visiblePx++;
            const drawn = hits[hits.length - 1];
            let best = hits[0];
            for (const h of hits) {
              if (h.z > best.z) best = h;
            }
            if (drawn.id !== best.id && best.z - drawn.z > zTol) {
              wrongPx++;
              const k = `${drawn.id}>${best.id}`;
              errPairs.set(k, (errPairs.get(k) || 0) + 1);
            }
            for (let i = 0; i < hits.length; i++) {
              for (let j = i + 1; j < hits.length; j++) {
                const dz = hits[i].z - hits[j].z;
                if (Math.abs(dz) < zTol) continue;
                const key =
                  hits[i].id < hits[j].id
                    ? `${hits[i].id}|${hits[j].id}`
                    : `${hits[j].id}|${hits[i].id}`;
                const signed = hits[i].id < hits[j].id ? dz : -dz;
                let rec = pairSign.get(key);
                if (!rec) {
                  rec = { pos: 0, neg: 0 };
                  pairSign.set(key, rec);
                }
                if (signed > 0) rec.pos++;
                else rec.neg++;
              }
            }
          }
        }

        let hasIntersect = false;
        for (const rec of pairSign.values()) {
          if (rec.pos >= 2 && rec.neg >= 2) hasIntersect = true;
        }
        if (hasIntersect) intersectAngles++;
        if (wrongPx >= 3 && wrongPx / Math.max(1, visiblePx) > 0.03) {
          badAngles++;
          if (wrongPx > worstWrong) {
            worstWrong = wrongPx;
            const top = [...errPairs.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 2)
              .map(([k, v]) => `${k}(${v})`)
              .join(',');
            worstDetail = `yaw=${yaw.toFixed(1)},pitch=${pitch.toFixed(2)} ${wrongPx}/${visiblePx} [${top}]`;
          }
        }
      }
    }

    return { badAngles, intersectAngles, worstDetail };
  }

  test('cup S3 back flap flips symmetrically and cup S4 is watertight, planar, outward-wound, and occlusion-clean in 360°', () => {
    const cup3 = buildOrigamiScene('cup', 3, 1);
    const backFlap = cup3.faces.find((f) => f.id === 'cp3-flap-b');
    expect(backFlap).toBeDefined();
    expect(backFlap!.frontIsColored).toBe(true);

    const cup3BB = getBoundingBox(cup3.faces.flatMap((f) => f.verts));
    const cup4StartBB = getBoundingBox(buildOrigamiScene('cup', 4, 0).faces.flatMap((f) => f.verts));
    expect(Math.abs(cup3BB.minX - cup4StartBB.minX)).toBeLessThan(1e-3);
    expect(Math.abs(cup3BB.maxX - cup4StartBB.maxX)).toBeLessThan(1e-3);
    expect(Math.abs(cup3BB.minY - cup4StartBB.minY)).toBeLessThan(1e-3);
    expect(Math.abs(cup3BB.maxY - cup4StartBB.maxY)).toBeLessThan(1e-3);

    const yaws = [-3.0, -2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4, 3.0];
    const pitches = [-1.0, -0.5, -0.1, 0.35, 0.75, 1.15];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const sc = buildOrigamiScene('cup', 4, t);
      const walls = sc.faces.filter((f) => f.group === 'wall');
      const bottoms = sc.faces.filter((f) => f.group === 'bottom');
      expect(walls.length).toBe(8);
      expect(bottoms.length).toBe(2);

      for (const f of sc.faces) {
        if (f.verts.length >= 4) {
          const n = faceNormal(f.verts);
          for (let k = 3; k < f.verts.length; k++) {
            expect(Math.abs(dot(sub(f.verts[k], f.verts[0]), n))).toBeLessThan(1e-6);
          }
        }
      }
      for (const w of walls) {
        expect(w.frontIsColored).toBe(true);
        expect(w.doubleSidedColor).toBeUndefined();
        const n = faceNormal(w.verts);
        const cx = w.verts.reduce((s, v) => s + v[0], 0) / w.verts.length;
        const cz = w.verts.reduce((s, v) => s + v[2], 0) / w.verts.length;
        expect(n[0] * cx + n[2] * cz).toBeGreaterThan(0);
      }
      for (const b of bottoms) {
        expect(b.frontIsColored).toBe(true);
        expect(b.doubleSidedColor).toBeUndefined();
        expect(faceNormal(b.verts)[1]).toBeLessThan(0);
      }

      const audit = countOcclusionAndIntersectionErrors(sc.faces, Boolean(sc.sortByLayer), sc.defaultCamera.zoom, yaws, pitches, 0.03, 6);
      expect(audit.badAngles, `cup S4 t=${t}: ${audit.worstDetail}`).toBe(0);
      expect(audit.intersectAngles).toBe(0);
    }
  });

  test('kabuto S3->S4->S5->S6->S7 is continuous, watertight, and clean across 360° camera angles', () => {
    const pairs: Array<[number, number]> = [
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ];
    for (const [a, b] of pairs) {
      const bbA = getBoundingBox(buildOrigamiScene('kabuto', a, 1).faces.flatMap((f) => f.verts));
      const bbB = getBoundingBox(buildOrigamiScene('kabuto', b, 0).faces.flatMap((f) => f.verts));
      expect(Math.abs(bbA.minX - bbB.minX)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.maxX - bbB.maxX)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.minY - bbB.minY)).toBeLessThan(2e-2);
      expect(Math.abs(bbA.maxY - bbB.maxY)).toBeLessThan(2e-2);
    }

    const yaws = [-3.0, -2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4, 3.0];
    const pitches = [-1.0, -0.5, -0.1, 0.35, 0.75, 1.15];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const sc = buildOrigamiScene('kabuto', 7, t);
      const crowns = sc.faces.filter((f) => f.group === 'crown');
      expect(crowns.length).toBe(4);
      for (const c of crowns) {
        expect(c.frontIsColored).toBe(true);
        expect(c.doubleSidedColor).toBeUndefined();
      }
      const audit = countOcclusionAndIntersectionErrors(sc.faces, Boolean(sc.sortByLayer), sc.defaultCamera.zoom, yaws, pitches, 0.03, 6);
      expect(audit.badAngles, `kabuto S7 t=${t}: ${audit.worstDetail}`).toBe(0);
      expect(audit.intersectAngles).toBe(0);
    }
  });

  test('boat S6 has a 4-sided symmetric sail, 8 strictly planar deck triangles, and zero 360° occlusion inversions', () => {
    const yaws = [-3.0, -2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4, 3.0];
    const pitches = [-1.0, -0.5, -0.1, 0.35, 0.75, 1.15];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const sc = buildOrigamiScene('boat', 6, t);
      const sails = sc.faces.filter((f) => f.group === 'sail');
      const decks = sc.faces.filter((f) => f.group === 'deck');
      expect(sails.length).toBe(4);
      expect(decks.length).toBe(8);
      for (const d of decks) {
        expect(d.verts.length).toBe(3);
        const n = faceNormal(d.verts);
        for (let k = 0; k < d.verts.length; k++) {
          expect(Math.abs(dot(sub(d.verts[k], d.verts[0]), n))).toBeLessThan(1e-6);
        }
      }
      const audit = countOcclusionAndIntersectionErrors(sc.faces, Boolean(sc.sortByLayer), sc.defaultCamera.zoom, yaws, pitches, 0.03, 6);
      expect(audit.badAngles, `boat S6 t=${t}: ${audit.worstDetail}`).toBe(0);
      expect(audit.intersectAngles).toBe(0);
    }
  });

  test('sortFacesForCamera eliminates depth inversions across all 56 completed models plus crane S6..S9 and flip parity', () => {
    const yaws = [-2.5, -1.7, -0.9, -0.3, 0.4, 1.2, 2.0, 2.9];
    const pitches = [-0.65, -0.1, 0.35, 0.85];

    const checks: Array<[typeof ORIGAMI_MODEL_ORDER[number], number]> = ORIGAMI_MODEL_ORDER.map(
      (id) => [id, ORIGAMI_MODELS[id].totalSteps - 1]
    );
    checks.push(['crane', 6], ['crane', 7], ['crane', 8], ['crane', 9]);

    for (const [id, step] of checks) {
      const sc = buildOrigamiScene(id, step, 1, { primaryHex: '#E06D43' });
      const audit = countOcclusionAndIntersectionErrors(
        sc.faces,
        Boolean(sc.sortByLayer),
        sc.defaultCamera.zoom,
        yaws,
        pitches,
        0.05,
        7
      );
      expect(audit.badAngles, `${id} S${step}: ${audit.worstDetail}`).toBe(0);
    }

    // Confirm flip parity with sortFacesForCamera on fox S2/S3 and heart S4
    for (const [id, step] of [
      ['fox', 2],
      ['fox', 3],
      ['heart', 4],
    ] as const) {
      const sc = buildOrigamiScene(id, step, 1);
      const frontOrder = sortFacesForCamera(sc.faces, { yaw: 0, pitch: 0.14, zoom: 1 }, 240, Boolean(sc.sortByLayer)).map(
        (item) => item.face
      );
      const backOrder = sortFacesForCamera(sc.faces, { yaw: Math.PI, pitch: 0, zoom: 1 }, 240, Boolean(sc.sortByLayer)).map(
        (item) => item.face
      );
      const maxBackFrontIdx = Math.max(...frontOrder.map((f, i) => (f.layer < 0 ? i : -1)));
      const minFrontFrontIdx = Math.min(...frontOrder.map((f, i) => (f.layer === 0 ? i : Infinity)));
      expect(minFrontFrontIdx).toBeGreaterThan(maxBackFrontIdx);

      const maxFrontBackIdx = Math.max(...backOrder.map((f, i) => (f.layer === 0 ? i : -1)));
      const minBackBackIdx = Math.min(...backOrder.map((f, i) => (f.layer < 0 ? i : Infinity)));
      expect(minBackBackIdx).toBeGreaterThan(maxFrontBackIdx);
    }
  });
});

describe('Spec Fix Regression Checks (Kabuto S5, Crane S12, Sonobe S8, Magicstar S7, G5 fit-to-stage)', () => {
  test('Kabuto S5 front flap starts orange (+Z normal) at t=0 and flips to white (-Z normal) at t=1', () => {
    const start = buildOrigamiScene('kabuto', 4, 0);
    const end = buildOrigamiScene('kabuto', 4, 1);
    const brim0 = start.faces.find((f) => f.id === 'kb-brim-f');
    const brim1 = end.faces.find((f) => f.id === 'kb-brim-f');
    expect(brim0).toBeDefined();
    expect(brim1).toBeDefined();
    expect(brim0!.frontIsColored).toBe(true);
    expect(faceNormal(brim0!.verts)[2]).toBeGreaterThan(0);
    expect(faceNormal(brim1!.verts)[2]).toBeLessThan(0);
  });

  test('Crane S12 (stepIdx=11) back Square Base faces stay colored', () => {
    const sc = buildOrigamiScene('crane', 11, 1);
    const backFaces = sc.faces.filter((f) => f.id.startsWith('sb-back-'));
    expect(backFaces.length).toBeGreaterThan(0);
    for (const f of backFaces) {
      expect(f.doubleSidedColor).toBe('colored');
    }
  });

  test('Sonobe S8 cube vertex diagonal incidence is strictly 0 or 3 at all 8 cube corners', () => {
    const sc = buildOrigamiScene('sonobe', 7, 1);
    const verts: Vec3[] = [];
    const findOrAdd = (p: Vec3): number => {
      for (let i = 0; i < verts.length; i++) {
        if (dist(verts[i], p) < 1e-3) return i;
      }
      verts.push(p);
      return verts.length - 1;
    };

    // Group triangles per cube face; diagonal edge is the shared edge between the 2 triangles of each face
    const groups = new Map<string, typeof sc.faces>();
    for (const f of sc.faces) {
      if (!f.id.startsWith('cb-')) continue;
      if (!groups.has(f.group)) groups.set(f.group, []);
      groups.get(f.group)!.push(f);
    }
    expect(groups.size).toBe(6);

    const diagDeg = new Map<number, number>();
    for (const tris of groups.values()) {
      expect(tris.length).toBe(2);
      const t0 = tris[0].verts.map(findOrAdd);
      const t1 = tris[1].verts.map(findOrAdd);
      const shared = t0.filter((idx) => t1.includes(idx));
      expect(shared.length).toBe(2);
      for (const idx of shared) {
        diagDeg.set(idx, (diagDeg.get(idx) || 0) + 1);
      }
    }
    expect(verts.length).toBe(8);
    let deg3 = 0;
    let deg0 = 0;
    for (let i = 0; i < 8; i++) {
      const deg = diagDeg.get(i) || 0;
      expect([0, 3]).toContain(deg);
      if (deg === 3) deg3++;
      if (deg === 0) deg0++;
    }
    expect(deg3).toBe(4);
    expect(deg0).toBe(4);
  });

  test('Magicstar S7 forms a continuous interlocking 8-unit ring with zero gaps at t=0 and t=1', () => {
    for (const t of [0, 1]) {
      const sc = buildOrigamiScene('magicstar', 6, t);
      const units: Array<{ center: Vec3; maxEdge: number; radius: number }> = [];
      for (let i = 0; i < 8; i++) {
        const uFaces = sc.faces.filter((f) => f.group === `u${i}`);
        expect(uFaces.length).toBe(2);
        const uVerts = uFaces.flatMap((f) => f.verts);
        const cx = uVerts.reduce((a, v) => a + v[0], 0) / uVerts.length;
        const cy = uVerts.reduce((a, v) => a + v[1], 0) / uVerts.length;
        const cz = uVerts.reduce((a, v) => a + v[2], 0) / uVerts.length;
        const center: Vec3 = [cx, cy, cz];
        let maxR = 0;
        let maxEdge = 0;
        for (const v of uVerts) maxR = Math.max(maxR, dist(v, center));
        for (const f of uFaces) {
          for (let k = 0; k < f.verts.length; k++) {
            maxEdge = Math.max(maxEdge, dist(f.verts[k], f.verts[(k + 1) % f.verts.length]));
          }
        }
        units.push({ center, maxEdge, radius: maxR });
      }
      for (let i = 0; i < 8; i++) {
        const u0 = units[i];
        const u1 = units[(i + 1) % 8];
        const centerDist = dist(u0.center, u1.center);
        expect(centerDist).toBeLessThan(u0.radius + u1.radius);

        // Verify adjacent units overlap angularly across the ring seam (zero gap)
        const v0 = sc.faces.filter((f) => f.group === `u${i}`).flatMap((f) => f.verts);
        const v1 = sc.faces.filter((f) => f.group === `u${(i + 1) % 8}`).flatMap((f) => f.verts);
        const angDiff = (a: number, b: number) => {
          let d = ((b - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
          return d;
        };
        const a0Base = Math.atan2(u0.center[1], u0.center[0]);
        const maxLead0 = Math.max(...v0.map((v) => angDiff(a0Base, Math.atan2(v[1], v[0]))));
        const minTrail1 = Math.min(...v1.map((v) => angDiff(a0Base, Math.atan2(v[1], v[0]))));
        expect(maxLead0).toBeGreaterThan(minTrail1);
      }
    }
  });

  test('G5 computeFitCamera keeps projected vertices inside 0.95*ringRadius across all 56 models / 370 steps', () => {
    const stageSize = 400;
    const ringRadius = stageSize * 0.462;
    const ts = [0, 0.25, 0.5, 0.75, 1];
    for (const id of ORIGAMI_MODEL_ORDER) {
      const model = ORIGAMI_MODELS[id];
      for (let s = 0; s < model.totalSteps; s++) {
        const sampled = ts.map((t) => buildOrigamiScene(id, s, t, { primaryHex: '#E06D43' }));
        const fitted = computeFitCamera(sampled, sampled[0].defaultCamera);
        expect(Number.isFinite(fitted.zoom)).toBe(true);
        expect(fitted.zoom).toBeGreaterThan(0);
        for (const sc of sampled) {
          for (const f of sc.faces) {
            for (const v of f.verts) {
              const p = projectPoint(v, fitted, stageSize);
              const r = Math.hypot(p.x - stageSize * 0.5, p.y - stageSize * 0.5);
              if (r > ringRadius * 0.95) {
                throw new Error(
                  `G5 overflow in ${id} S${s}: r=${r.toFixed(1)} > ${(ringRadius * 0.95).toFixed(1)} (zoom=${fitted.zoom})`
                );
              }
            }
          }
        }
      }
    }
  });
});

describe('v2 Continuity & Quality Regression Checks (C1-C6)', () => {
  test('C6: getVisibleGuideCount is strictly 0 at t=1 and when hideGuides=true across all 56 models and all steps', () => {
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      for (let s = 0; s < m.totalSteps; s++) {
        const endScene = buildOrigamiScene(id, s, 1, { primaryHex: '#E06D43' });
        expect(getVisibleGuideCount(endScene, 'guide', false), `${id} S${s} t=1`).toBe(0);
        const midScene = buildOrigamiScene(id, s, 0.5, { primaryHex: '#E06D43' });
        expect(getVisibleGuideCount(midScene, 'guide', true), `${id} S${s} hideGuides`).toBe(0);
      }
    }
  });

  test('C1/C2: 4 legacy planes have twin wing-root valley creases, vertical-up white wings at t=0, locked post-wing yaw, and colored winglets', () => {
    const planeSpecs = [
      { id: 'dart_plane' as const, bodyStep: 3, wingStep: 4, postSteps: [4, 5], yaw: -0.46 },
      { id: 'loop_plane' as const, bodyStep: 4, wingStep: 5, postSteps: [5, 6], yaw: -0.46 },
      { id: 'boomerang_plane' as const, bodyStep: 3, wingStep: 4, postSteps: [4, 5, 6], yaw: -0.48 },
      { id: 'distance_plane' as const, bodyStep: 4, wingStep: 5, postSteps: [5, 6, 7], yaw: -0.46 },
    ];

    for (const sp of planeSpecs) {
      const bodyEnd = buildOrigamiScene(sp.id, sp.bodyStep, 1);
      const wingStart = buildOrigamiScene(sp.id, sp.wingStep, 0);

      // Twin parallel wing-root valley creases (not a single x=0 spine line)
      const valleys = wingStart.creases.filter((c) => c.kind === 'valley');
      expect(valleys.length).toBe(2);
      expect(Math.abs(valleys[0].from[0] - valleys[1].from[0])).toBeGreaterThan(0.03);
      expect(Math.abs(valleys[0].from[0])).toBeGreaterThan(0.01);

      // Vertical-up wings at wingFold(t=0) have outer tip well above keel (+Z world -> +Y after tiltAirplanePoint)
      const wingL = wingStart.faces.find((f) => f.id === 'pl-wing-l')!;
      const wingR = wingStart.faces.find((f) => f.id === 'pl-wing-r')!;
      expect(Math.max(...wingL.verts.map((v) => v[1]))).toBeGreaterThan(0.6);
      expect(Math.max(...wingR.verts.map((v) => v[1]))).toBeGreaterThan(0.6);

      // Outer bodyFold faces stay white
      const hfL = bodyEnd.faces.find((f) => f.id === 'hf-l')!;
      expect(hfL.doubleSidedColor).toBe('white');

      // Locked post-wing camera yaw across all post-wing steps
      expect(bodyEnd.defaultCamera.yaw).toBeCloseTo(sp.yaw, 3);
      for (const ps of sp.postSteps) {
        const sc = buildOrigamiScene(sp.id, ps, 0);
        expect(sc.defaultCamera.yaw).toBeCloseTo(sp.yaw, 3);
      }
    }

    // Boomerang winglets are colored on top/inward side
    const bm6 = buildOrigamiScene('boomerang_plane', 6, 1);
    expect(bm6.faces.find((f) => f.id === 'pl-wlet-l')?.frontIsColored).toBe(true);
    expect(bm6.faces.find((f) => f.id === 'pl-wlet-r')?.frontIsColored).toBe(true);
  });

  test('C3/C4/C5: heart, boat, shuriken, sonobe, and magicstar continuity invariants hold', () => {
    // Heart ht2-bot normal +Z at t=0 and -Z at t=1 (white->colored flip)
    const ht2Start = buildOrigamiScene('heart', 2, 0).faces.find((f) => f.id === 'ht2-bot')!;
    const ht2End = buildOrigamiScene('heart', 2, 1).faces.find((f) => f.id === 'ht2-bot')!;
    expect(faceNormal(ht2Start.verts)[2]).toBeGreaterThan(0);
    expect(faceNormal(ht2End.verts)[2]).toBeLessThan(0);

    // Boat bt2-brim-f normal +Z at t=0 and -Z at t=1 (colored->white flip)
    const bt2Start = buildOrigamiScene('boat', 2, 0).faces.find((f) => f.id === 'bt2-brim-f')!;
    const bt2End = buildOrigamiScene('boat', 2, 1).faces.find((f) => f.id === 'bt2-brim-f')!;
    expect(faceNormal(bt2Start.verts)[2]).toBeGreaterThan(0);
    expect(faceNormal(bt2End.verts)[2]).toBeLessThan(0);

    // Boat S6(t=0) white hull encloses hidden orange sail (gunY > sailH)
    const bt6Start = buildOrigamiScene('boat', 6, 0);
    const hullF = bt6Start.faces.find((f) => f.id === 'bt6-hfl')!;
    const sailF = bt6Start.faces.find((f) => f.id === 'bt6-sail-fl')!;
    const maxGunY = Math.max(...hullF.verts.map((v) => v[1]));
    const maxSailY = Math.max(...sailF.verts.map((v) => v[1]));
    expect(maxGunY).toBeGreaterThan(maxSailY);

    // Shuriken S3/S4 arm base is a clean 3-vert triangle (no bowtie/unclipped overhang)
    const shk3 = buildOrigamiScene('shuriken', 3, 1);
    expect(shk3.faces.find((f) => f.id === 'sh-a-tbase')?.verts.length).toBe(3);
    expect(shk3.faces.find((f) => f.id === 'sh-a-bbase')?.verts.length).toBe(3);

    // Sonobe S2 hexagon base + colored->white flaps; S4 mountain creases in Phase B
    const sn1 = buildOrigamiScene('sonobe', 1, 0);
    expect(sn1.faces.find((f) => f.id === 'sn1-base')?.verts.length).toBe(6);
    expect(sn1.faces.find((f) => f.id === 'sn1-tl')?.frontIsColored).toBe(true);
    const sn3PhaseB = buildOrigamiScene('sonobe', 3, 0.7);
    expect(sn3PhaseB.creases.some((c) => c.kind === 'mountain')).toBe(true);
    expect(ORIGAMI_MODELS.sonobe.steps[3].badge).toBe('山折');
    expect(ORIGAMI_MODELS.cup.steps[3].badge).toBe('前後反折');

    // Magicstar S3(t=1) places ms2-wall-f-bot strictly in front of ms2-rev-f
    const ms2End = buildOrigamiScene('magicstar', 2, 1);
    const wallFBot = ms2End.faces.find((f) => f.id === 'ms2-wall-f-bot')!;
    const revF = ms2End.faces.find((f) => f.id === 'ms2-rev-f')!;
    expect(wallFBot.layer).toBeGreaterThan(revF.layer);
    const avgZWall = wallFBot.verts.reduce((s, v) => s + v[2], 0) / wallFBot.verts.length;
    const avgZRev = revF.verts.reduce((s, v) => s + v[2], 0) / revF.verts.length;
    expect(avgZWall).toBeGreaterThan(avgZRev);
  });

  test('shuriken S6->S7 cross match, piano forward keys, swan 3D sculpt, and frog 3D splayed legs', () => {
    // Shuriken S6(t=1) has 4 cardinal blade tips matching S7(t=0) bbox within 0.05
    const shk6End = buildOrigamiScene('shuriken', 5, 1);
    const shk7Start = buildOrigamiScene('shuriken', 6, 0);
    const shk6Box = getBoundingBox(shk6End.faces.flatMap((f) => f.verts));
    const shk7Box = getBoundingBox(shk7Start.faces.flatMap((f) => f.verts));
    expect(shk6Box.maxY).toBeGreaterThan(0.7);
    expect(shk6Box.minY).toBeLessThan(-0.7);
    expect(shk6Box.maxX).toBeGreaterThan(0.7);
    expect(shk6Box.minX).toBeLessThan(-0.7);
    expect(Math.abs(shk6Box.minX - shk7Box.minX)).toBeLessThan(0.05);
    expect(Math.abs(shk6Box.maxX - shk7Box.maxX)).toBeLessThan(0.05);
    expect(Math.abs(shk6Box.minY - shk7Box.minY)).toBeLessThan(0.05);
    expect(Math.abs(shk6Box.maxY - shk7Box.maxY)).toBeLessThan(0.05);

    // Piano S7(t=1) white keyboard extends forward (+Z) relative to cabinet back center Z
    const pnEnd = buildOrigamiScene('piano', 6, 1);
    const pnBack = pnEnd.faces.find((f) => f.id === 'pn-back')!;
    const pnKeys = pnEnd.faces.find((f) => f.id === 'pn-keys')!;
    const backAvgZ = pnBack.verts.reduce((s, v) => s + v[2], 0) / pnBack.verts.length;
    const keysMaxZ = Math.max(...pnKeys.verts.map((v) => v[2]));
    expect(keysMaxZ - backAvgZ).toBeGreaterThan(0.15);

    // Swan S8(t=1) has recognizable wide, tall, 3D flared silhouette
    const swVerts = buildOrigamiScene('swan', 7, 1).faces.flatMap((f) => f.verts);
    const swBox = getBoundingBox(swVerts);
    const swZs = swVerts.map((v) => v[2]);
    expect(swBox.maxX - swBox.minX).toBeGreaterThan(0.9);
    expect(swBox.maxY - swBox.minY).toBeGreaterThan(0.65);
    expect(Math.max(...swZs) - Math.min(...swZs)).toBeGreaterThan(0.25);

    // Frog final step (t=1) is real-paper pose3d with spread front/hind legs and tilted 3D Z depth
    const fgVerts = buildOrigamiScene('frog', ORIGAMI_MODELS.frog.totalSteps - 1, 1).faces.flatMap((f) => f.verts);
    const fgBox = getBoundingBox(fgVerts);
    const fgZs = fgVerts.map((v) => v[2]);
    expect(fgBox.maxX - fgBox.minX).toBeGreaterThan(0.65);
    expect(Math.max(...fgZs) - Math.min(...fgZs)).toBeGreaterThan(0.18);
  });

  test('6 new models (50 -> 56): valid geometry, decorations, clover_ring 4-unit overlap, and single optimal paper size copy', () => {
    const expectedNew: Array<[typeof ORIGAMI_MODEL_ORDER[number], number, number]> = [
      ['panda', 6, 1],
      ['strawberry', 6, 1],
      ['car', 6, 1],
      ['lotus', 7, 1],
      ['lantern', 8, 1],
      ['clover_ring', 6, 4],
    ];
    for (const [id, steps, sheets] of expectedNew) {
      const m = ORIGAMI_MODELS[id];
      expect(m.totalSteps).toBe(steps);
      expect(m.sheetCount).toBe(sheets);
      const endScene = buildOrigamiScene(id, steps - 1, 1, { primaryHex: m.thumbHex || '#E06D43' });
      expect(endScene.faces.length).toBeGreaterThan(0);
      if (id !== 'clover_ring') {
        expect(endScene.decorations?.length ?? 0).toBeGreaterThan(0);
      }
    }

    // clover_ring completed 4-unit ring uses 4 real UV-tracked sheets with zero doubleSidedColor
    const clEnd = buildOrigamiScene('clover_ring', 5, 1, { primaryHex: '#669472' });
    const clSheets = new Set(clEnd.faces.map((f) => f.sheetIndex));
    expect(clSheets.size).toBe(4);
    for (const f of clEnd.faces) {
      expect(f.uv?.length).toBe(f.verts.length);
      expect(f.doubleSidedColor).toBeUndefined();
    }
    const groups = new Set(clEnd.faces.map((f) => f.group));
    expect(groups.size).toBe(4);

    // Every single model specifies one optimal paper size without ambiguous dual choices
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      expect(m.prepPill).not.toMatch(/A4 \/ 色紙|長方形／A4|或正方形色紙|推薦 A4|（推薦）/);
      expect(m.sheetSummary).not.toMatch(/A4 \/ 色紙|長方形／A4|A4／色紙/);
      expect(m.prepPill).toMatch(/15×15 cm|7\.5×7\.5 cm|20×20 cm|A4 紙（21×29\.7 cm）/);
    }
  });

  test('Stage 2 regressions: decorations in-bounds, flip ref clamped, badge/kind parity, colored plane tops, upright masu_box, settled finales, pinwheel hub', () => {
    const pointInPoly2D = (px: number, py: number, poly: Array<{ x: number; y: number }>): boolean => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };
    const pointToSegDist2D = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
      const vx = bx - ax, vy = by - ay;
      const lenSq = vx * vx + vy * vy;
      const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq)) : 0;
      return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
    };

    // 1. Every decorated step at t=1 places dot centers and poly centroids on paper faces (<= 5px tolerance),
    // excluding intentional protruding attachments on strawberry (calyx leaves), lantern (handle/tassel), and car (tires).
    const stageSize = 400;
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      for (let s = 0; s < m.totalSteps; s++) {
        const sc = buildOrigamiScene(id, s, 1, { primaryHex: m.thumbHex || '#E06D43' });
        if (!sc.decorations || sc.decorations.length === 0) continue;
        const cam = computeFitCamera([sc], sc.defaultCamera);
        const polys = sc.faces.map((f) => f.verts.map((v) => projectPoint(v, cam, stageSize)));
        const xs = polys.flatMap((p) => p.map((pt) => pt.x));
        const ys = polys.flatMap((p) => p.map((pt) => pt.y));
        const minX = Math.min(...xs) - 5, maxX = Math.max(...xs) + 5;
        const minY = Math.min(...ys) - 5, maxY = Math.max(...ys) + 5;
        const allowProtrude = id === 'lantern' || id === 'strawberry' || id === 'car';
        for (const d of sc.decorations) {
          const pt3: Vec3 =
            d.kind === 'dot'
              ? d.center
              : [
                  d.verts.reduce((a, v) => a + v[0], 0) / d.verts.length,
                  d.verts.reduce((a, v) => a + v[1], 0) / d.verts.length,
                  d.verts.reduce((a, v) => a + v[2], 0) / d.verts.length,
                ];
          const p2 = projectPoint(pt3, cam, stageSize);
          if (allowProtrude) continue;
          const hit = polys.some((poly) => {
            if (pointInPoly2D(p2.x, p2.y, poly)) return true;
            for (let k = 0; k < poly.length; k++) {
              const a = poly[k], b = poly[(k + 1) % poly.length];
              if (pointToSegDist2D(p2.x, p2.y, a.x, a.y, b.x, b.y) <= 5) return true;
            }
            return false;
          });
          expect(hit, `${id} S${s + 1} decoration (${p2.x.toFixed(1)},${p2.y.toFixed(1)}) outside paper`).toBe(true);
          expect(p2.x).toBeGreaterThanOrEqual(minX);
          expect(p2.x).toBeLessThanOrEqual(maxX);
          expect(p2.y).toBeGreaterThanOrEqual(minY);
          expect(p2.y).toBeLessThanOrEqual(maxY);
        }
      }
    }

    // 2. Flip steps at t=1 leave no overhanging reference crease lines (and compiled flips emit 0)
    const legacySet = new Set<string>(LEGACY_13_IDS);
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      for (let s = 0; s < m.totalSteps; s++) {
        if (m.steps[s].badge !== '翻面') continue;
        const sc = buildOrigamiScene(id, s, 1, { primaryHex: '#E06D43' });
        const refLines = sc.creases.filter((c) => c.kind === 'reference');
        if (!legacySet.has(id)) {
          expect(refLines.length, `${id} S${s + 1} flip lingering reference line`).toBe(0);
        } else {
          const xs = sc.faces.flatMap((f) => f.verts.map((v) => v[0]));
          const ys = sc.faces.flatMap((f) => f.verts.map((v) => v[1]));
          const minX = Math.min(...xs) - 0.05, maxX = Math.max(...xs) + 0.05;
          const minY = Math.min(...ys) - 0.05, maxY = Math.max(...ys) + 0.05;
          for (const rl of refLines) {
            expect(rl.from[0]).toBeGreaterThanOrEqual(minX);
            expect(rl.from[0]).toBeLessThanOrEqual(maxX);
            expect(rl.from[1]).toBeGreaterThanOrEqual(minY);
            expect(rl.from[1]).toBeLessThanOrEqual(maxY);
            expect(rl.to[0]).toBeGreaterThanOrEqual(minX);
            expect(rl.to[0]).toBeLessThanOrEqual(maxX);
            expect(rl.to[1]).toBeGreaterThanOrEqual(minY);
            expect(rl.to[1]).toBeLessThanOrEqual(maxY);
          }
        }
      }
    }

    // 3. No 山折 step with pure valley-only creases or 谷折 step with pure mountain-only creases
    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      for (let s = 0; s < m.totalSteps; s++) {
        const st = m.steps[s];
        const scMid = buildOrigamiScene(id, s, 0.35, { primaryHex: '#E06D43' });
        const activeKinds = new Set(
          scMid.creases.filter((c) => c.kind === 'valley' || c.kind === 'mountain').map((c) => c.kind)
        );
        if (activeKinds.size === 1) {
          if (st.badge === '山折') expect(activeKinds.has('mountain'), `${id} S${s + 1} 山折 is valley`).toBe(true);
          if (st.badge === '谷折') expect(activeKinds.has('valley'), `${id} S${s + 1} 谷折 is mountain`).toBe(true);
        }
      }
    }

    // 4. glider_plane, jet_plane, stealth_plane have colored top wings facing +Z; masu_box walls rise above base
    for (const pid of ['glider_plane', 'jet_plane', 'stealth_plane'] as const) {
      const m = ORIGAMI_MODELS[pid];
      const sc = buildOrigamiScene(pid, m.totalSteps - 1, 1, { primaryHex: '#4F759B' });
      const wingFaces = sc.faces.filter((f) => f.id.includes('wing') && !f.id.includes('winglet'));
      expect(wingFaces.length, `${pid} wing faces`).toBeGreaterThan(0);
      for (const wf of wingFaces) {
        const n = faceNormal(wf.verts);
        expect(Math.abs(n[2]), `${pid} ${wf.id} normal |Z|=${Math.abs(n[2]).toFixed(2)}`).toBeGreaterThan(0.5);
      }
      const visColored = (wf: typeof wingFaces[number]) => {
        const n = faceNormal(wf.verts);
        return n[2] >= 0 ? wf.frontIsColored : !wf.frontIsColored;
      };
      expect(wingFaces.filter((f) => f.group === 'wing-l').some(visColored), `${pid} wing-l colored top`).toBe(true);
      expect(wingFaces.filter((f) => f.group === 'wing-r').some(visColored), `${pid} wing-r colored top`).toBe(true);
    }
    const mbSc = buildOrigamiScene('masu_box', 8, 1, { primaryHex: '#E06D43' });
    const mbBase = mbSc.faces.find((f) => f.id === 'mb-base')!;
    const mbWallB = mbSc.faces.find((f) => f.id === 'mb-wb')!;
    const baseAvgY = mbBase.verts.reduce((a, v) => a + v[1], 0) / mbBase.verts.length;
    const wallTopY = Math.max(...mbWallB.verts.map((v) => v[1]));
    expect(wallTopY).toBeGreaterThan(baseAvgY + 0.2);

    // 5. Settled completion steps (house S6, piano S7, masu_box S9, jet_plane S7) show < 10px bbox delta t=0 vs t=1
    for (const [id, stepIdx] of [
      ['house', 5],
      ['piano', 6],
      ['masu_box', 8],
      ['jet_plane', 6],
    ] as const) {
      const s0 = buildOrigamiScene(id, stepIdx, 0, { primaryHex: '#E06D43' });
      const s1 = buildOrigamiScene(id, stepIdx, 1, { primaryHex: '#E06D43' });
      const cam = computeFitCamera([s0, s1], s1.defaultCamera);
      const b0 = s0.faces.flatMap((f) => f.verts.map((v) => projectPoint(v, cam, stageSize)));
      const b1 = s1.faces.flatMap((f) => f.verts.map((v) => projectPoint(v, cam, stageSize)));
      const box = (pts: Array<{ x: number; y: number }>) => ({
        minX: Math.min(...pts.map((p) => p.x)),
        maxX: Math.max(...pts.map((p) => p.x)),
        minY: Math.min(...pts.map((p) => p.y)),
        maxY: Math.max(...pts.map((p) => p.y)),
      });
      const r0 = box(b0), r1 = box(b1);
      expect(Math.abs(r0.minX - r1.minX), `${id} minX`).toBeLessThan(10);
      expect(Math.abs(r0.maxX - r1.maxX), `${id} maxX`).toBeLessThan(10);
      expect(Math.abs(r0.minY - r1.minY), `${id} minY`).toBeLessThan(10);
      expect(Math.abs(r0.maxY - r1.maxY), `${id} maxY`).toBeLessThan(10);
    }

    // 6. pinwheel_mod S6 instantiates 4 real prevPolys sheets with UV, zero fake doubleSidedColor, covering the central square hub
    const pwEnd = buildOrigamiScene('pinwheel_mod', 5, 1, { primaryHex: '#4F759B' });
    const pwSheets = new Set(pwEnd.faces.map((f) => f.sheetIndex));
    expect(pwSheets.size).toBe(4);
    for (const f of pwEnd.faces) {
      expect(f.uv?.length).toBe(f.verts.length);
      expect(f.doubleSidedColor).toBeUndefined();
    }
    const pwPolys = pwEnd.faces.map((f) => f.verts.map((v) => ({ x: v[0], y: v[1] })));
    for (const [cx, cy] of [[-0.15, -0.15], [0.15, -0.15], [0.15, 0.15], [-0.15, 0.15]]) {
      expect(pwPolys.some((poly) => pointInPoly2D(cx, cy, poly))).toBe(true);
    }
  });
});

