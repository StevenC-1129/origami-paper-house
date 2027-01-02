import { buildOrigamiScene, ORIGAMI_MODEL_ORDER, ORIGAMI_MODELS } from '../data/origamiCatalog';
import type { OrigamiModelId } from '../data/origamiCatalog';
import {
  CameraState,
  Vec3,
  cross,
  dot,
  faceNormal,
  projectPoint,
  sub,
} from './math3d';
import type { PaperFace, PaperScene } from './craneGeometry';
import { sortFacesForCamera } from './paperRenderer';

export interface GateCheckResult {
  passed: boolean;
  failures: string[];
  warnings?: string[];
}

export interface PhysicalAuditResult {
  modelId: OrigamiModelId;
  name: string;
  sheetCount: number;
  totalSteps: number;
  hasFullUv: boolean;
  uvCoverageMode: 'full' | 'partial' | 'none';
  doubleSidedFaceCount: number;
  overallPassed: boolean;
  gates: {
    gate1Isometry: GateCheckResult;
    gate2NoTearing: GateCheckResult;
    gate3Continuity: GateCheckResult;
    gate4HingeAndInterlock: GateCheckResult;
    gate5TwoSidedParity: GateCheckResult;
    gate6CopyAndCp: GateCheckResult;
    gate7SemanticShape: GateCheckResult;
    gate8AntiCheat: GateCheckResult;
  };
}

export interface PhysicalAuditSummary56 {
  totalModels: number;
  passedAll6: number;
  perGatePass: Record<keyof PhysicalAuditResult['gates'], number>;
  results: PhysicalAuditResult[];
}

function edgeLen3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function edgeLen2D(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function polyArea2D(uv: Array<[number, number]>): number {
  if (uv.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < uv.length; i++) {
    const j = (i + 1) % uv.length;
    s += uv[i][0] * uv[j][1] - uv[j][0] * uv[i][1];
  }
  return 0.5 * Math.abs(s);
}

function bbox3D(faces: PaperFace[]) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const f of faces) {
    for (const v of f.verts) {
      if (v[0] < minX) minX = v[0];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[2] > maxZ) maxZ = v[2];
    }
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

function maxPairwiseDist3D(verts: Vec3[]): number {
  let maxD = 0;
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const d = edgeLen3D(verts[i], verts[j]);
      if (d > maxD) maxD = d;
    }
  }
  return maxD;
}

function polyArea3D(verts: Vec3[]): number {
  if (verts.length < 3) return 0;
  let area = 0;
  for (let i = 1; i < verts.length - 1; i++) {
    const ab = sub(verts[i], verts[0]);
    const ac = sub(verts[i + 1], verts[0]);
    const c = cross(ab, ac);
    area += 0.5 * Math.hypot(c[0], c[1], c[2]);
  }
  return area;
}

function uvKey(u: [number, number]): string {
  return `${u[0].toFixed(2)},${u[1].toFixed(2)}`;
}

function uvEdgeKey(a: [number, number], b: [number, number]): string {
  const ka = uvKey(a);
  const kb = uvKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

function bbox2D(pts: Array<{ x: number; y: number }>) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    w: Math.max(0, maxX - minX),
    h: Math.max(0, maxY - minY),
  };
}

function bboxIoU(
  a: ReturnType<typeof bbox2D>,
  b: ReturnType<typeof bbox2D>
): number {
  const ix0 = Math.max(a.minX, b.minX);
  const iy0 = Math.max(a.minY, b.minY);
  const ix1 = Math.min(a.maxX, b.maxX);
  const iy1 = Math.min(a.maxY, b.maxY);
  const inter = Math.max(0, ix1 - ix0) * Math.max(0, iy1 - iy0);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 1e-6 ? inter / union : 1;
}

function pointToLineDist3D(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const len = Math.hypot(ab[0], ab[1], ab[2]);
  if (len < 1e-9) return edgeLen3D(p, a);
  const c = cross(sub(p, a), ab);
  return Math.hypot(c[0], c[1], c[2]) / len;
}

function pointInPoly2D(px: number, py: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function estimatePairOverlapArea(aFaces: PaperFace[], bFaces: PaperFace[]): number {
  const allPts = [...aFaces, ...bFaces].flatMap((f) => f.verts);
  if (allPts.length === 0) return 0;
  const xs = allPts.map((v) => v[0]);
  const ys = allPts.map((v) => v[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const grid = 22;
  const dx = (maxX - minX) / grid;
  const dy = (maxY - minY) / grid;
  if (dx <= 1e-6 || dy <= 1e-6) return 0;
  const aPolys = aFaces.map((f) => f.verts.map((v) => [v[0], v[1]] as [number, number]));
  const bPolys = bFaces.map((f) => f.verts.map((v) => [v[0], v[1]] as [number, number]));
  let overlapCells = 0;
  for (let ix = 0; ix < grid; ix++) {
    const px = minX + (ix + 0.5) * dx;
    for (let iy = 0; iy < grid; iy++) {
      const py = minY + (iy + 0.5) * dy;
      if (
        aPolys.some((p) => pointInPoly2D(px, py, p)) &&
        bPolys.some((p) => pointInPoly2D(px, py, p))
      ) {
        overlapCells += 1;
      }
    }
  }
  return overlapCells * dx * dy;
}

function hasUvCoverage(sc: PaperScene): boolean {
  return (
    sc.faces.length > 0 &&
    sc.faces.every((f) => Array.isArray(f.uv) && f.uv.length === f.verts.length)
  );
}

function getUvCoverageMode(scenesByStep: PaperScene[][]): 'full' | 'partial' | 'none' {
  let hasAnyUv = false;
  let hasNonUv = false;
  for (const arr of scenesByStep) {
    for (const sc of arr) {
      if (hasUvCoverage(sc)) hasAnyUv = true;
      else hasNonUv = true;
    }
  }
  if (hasAnyUv && !hasNonUv) return 'full';
  if (hasAnyUv && hasNonUv) return 'partial';
  return 'none';
}

/**
 * Pure read-only strict 7-Gate physical foldability audit for a single origami model.
 */
export function auditModelPhysicalFoldability(
  modelId: OrigamiModelId
): PhysicalAuditResult {
  const model = ORIGAMI_MODELS[modelId];
  const color = model.thumbHex || '#E06D43';
  const ts = [0, 0.25, 0.5, 0.75, 1];

  const g1Fails: string[] = [];
  const g2Fails: string[] = [];
  const g3Fails: string[] = [];
  const g4Fails: string[] = [];
  const g5Fails: string[] = [];
  const g5Warns: string[] = [];
  const g6Fails: string[] = [];
  const g6Warns: string[] = [];

  const scenesByStep: PaperScene[][] = [];
  for (let s = 0; s < model.totalSteps; s++) {
    scenesByStep.push(ts.map((t) => buildOrigamiScene(modelId, s, t, { primaryHex: color })));
  }
  const hasFullUv = scenesByStep.every((arr) => arr.every(hasUvCoverage));
  const uvCoverageMode = getUvCoverageMode(scenesByStep);

  let doubleSidedFaceCount = 0;
  for (const arr of scenesByStep) {
    for (const sc of arr) {
      for (const f of sc.faces) {
        if (f.doubleSidedColor !== undefined) doubleSidedFaceCount++;
      }
    }
  }

  // Gate 1: Immutable global baseline from Step 0 t=0 (forbids any scaling across steps)
  const refStep0Scene = scenesByStep[0][0];
  const refAreaBySheet = new Map<number, number>();
  const refLenRatios: number[] = [];
  for (const f of refStep0Scene.faces) {
    const sh = f.sheetIndex ?? 0;
    refAreaBySheet.set(sh, (refAreaBySheet.get(sh) ?? 0) + polyArea3D(f.verts));
    if (Array.isArray(f.uv) && f.uv.length === f.verts.length) {
      for (let i = 0; i < f.verts.length; i++) {
        const j = (i + 1) % f.verts.length;
        const lu = edgeLen2D(f.uv[i], f.uv[j]);
        if (lu >= 0.1) {
          refLenRatios.push(edgeLen3D(f.verts[i], f.verts[j]) / lu);
        }
      }
    }
  }
  refLenRatios.sort((a, b) => a - b);
  const baseLenPerUv =
    refLenRatios.length > 0 ? refLenRatios[Math.floor(refLenRatios.length / 2)] : null;
  const firstSheetKey = refAreaBySheet.keys().next().value ?? 0;
  const baseSheetArea3D = refAreaBySheet.get(firstSheetKey) ?? 4.0;

  for (let s = 0; s < model.totalSteps; s++) {
    const arr = scenesByStep[s];
    if (hasFullUv && baseLenPerUv !== null) {
      for (let ti = 0; ti < ts.length; ti++) {
        const sc = arr[ti];
        const area3DBySheet = new Map<number, number>();
        for (const f of sc.faces) {
          const sh = f.sheetIndex ?? 0;
          const uv = f.uv!;
          area3DBySheet.set(sh, (area3DBySheet.get(sh) ?? 0) + polyArea3D(f.verts));
          for (let i = 0; i < f.verts.length; i++) {
            const j = (i + 1) % f.verts.length;
            const lu = edgeLen2D(uv[i], uv[j]);
            if (lu < 0.1) continue;
            const l3 = edgeLen3D(f.verts[i], f.verts[j]);
            const ratio = l3 / lu;
            if (Math.abs(ratio - baseLenPerUv) / Math.max(baseLenPerUv, 1e-9) > 0.015) {
              g1Fails.push(
                `S${s + 1} t=${ts[ti]} ${f.id} edge ratio=${ratio.toFixed(5)} vs base=${baseLenPerUv.toFixed(5)}`
              );
              break;
            }
          }
        }
        for (const [sh, a3] of area3DBySheet) {
          if (Math.abs(a3 - baseSheetArea3D) / Math.max(baseSheetArea3D, 1e-9) > 0.02) {
            g1Fails.push(
              `S${s + 1} t=${ts[ti]} sheet=${sh} area3D=${a3.toFixed(4)} vs base=${baseSheetArea3D.toFixed(4)}`
            );
          }
        }
      }
    } else {
      // Non-UV strict fallback: per-step edge/area conservation (<= 2.0%) AND total sheet area conservation (<= 2.5%)
      const stepRef = arr[0];
      const baseMap = new Map<string, { edges: number[]; area: number }>();
      for (const f of stepRef.faces) {
        const edges = f.verts.map((v, i) => edgeLen3D(v, f.verts[(i + 1) % f.verts.length]));
        baseMap.set(f.id, { edges, area: polyArea3D(f.verts) });
      }
      for (let ti = 0; ti < ts.length; ti++) {
        const sc = arr[ti];
        const totalArea = sc.faces.reduce((sum, f) => sum + polyArea3D(f.verts), 0);
        const hasExplicitSheets = sc.faces.some((f) => f.sheetIndex !== undefined);
        const isMultiStep =
          model.sheetCount > 1 &&
          (hasExplicitSheets || model.steps[s].stageIndex === 1 || model.steps[s].badge === '準備');
        let expectedSheets = 1;
        if (isMultiStep) {
          const unitAreas = new Map<string, number>();
          for (const f of sc.faces) {
            const gk = f.sheetIndex !== undefined ? `sh${f.sheetIndex}` : f.group;
            unitAreas.set(gk, (unitAreas.get(gk) ?? 0) + polyArea3D(f.verts));
          }
          if (unitAreas.size > 1) {
            expectedSheets = unitAreas.size;
            for (const [gk, gArea] of unitAreas) {
              if (baseSheetArea3D > 1e-6 && Math.abs(gArea - baseSheetArea3D) / baseSheetArea3D > 0.025) {
                g1Fails.push(
                  `S${s + 1} t=${ts[ti]} unit ${gk} area=${gArea.toFixed(4)} vs base=${baseSheetArea3D.toFixed(4)}`
                );
              }
            }
          }
        }
        const expectedTotal = expectedSheets * baseSheetArea3D;
        if (expectedTotal > 1e-6 && Math.abs(totalArea - expectedTotal) / expectedTotal > 0.025) {
          g1Fails.push(
            `S${s + 1} t=${ts[ti]} totalArea=${totalArea.toFixed(4)} vs ${expectedSheets}×base=${expectedTotal.toFixed(4)}`
          );
        }
        if (ti === 0) continue;
        for (const f of sc.faces) {
          const base = baseMap.get(f.id);
          if (!base || base.edges.length !== f.verts.length) continue;
          for (let i = 0; i < f.verts.length; i++) {
            const l = edgeLen3D(f.verts[i], f.verts[(i + 1) % f.verts.length]);
            const l0 = base.edges[i];
            if (l0 > 0.01 && Math.abs(l - l0) / l0 > 0.02) {
              g1Fails.push(
                `S${s + 1} t=${ts[ti]} ${f.id} edge ${i} len=${l.toFixed(4)} vs t0=${l0.toFixed(4)}`
              );
              break;
            }
          }
          const a = polyArea3D(f.verts);
          if (base.area > 0.002 && Math.abs(a - base.area) / base.area > 0.02) {
            g1Fails.push(
              `S${s + 1} t=${ts[ti]} ${f.id} area=${a.toFixed(4)} vs t0=${base.area.toFixed(4)}`
            );
          }
        }
      }
    }
  }

  // Gate 2: Topological connectivity / no tearing (UV strict check + 3D fallback for non-UV)
  for (let s = 0; s < model.totalSteps; s++) {
    const arr = scenesByStep[s];
    if (hasUvCoverage(arr[0]) && hasUvCoverage(arr[2]) && hasUvCoverage(arr[4])) {
      for (const ti of [0, 2, 4]) {
        const sc = arr[ti];
        const edgeMap = new Map<string, Array<{ fid: string; pA: Vec3; pB: Vec3 }>>();
        for (const f of sc.faces) {
          const sh = f.sheetIndex ?? 0;
          const uv = f.uv!;
          for (let i = 0; i < f.verts.length; i++) {
            const j = (i + 1) % f.verts.length;
            if (edgeLen2D(uv[i], uv[j]) < 0.2) continue;
            const ek = `${sh}:${uvEdgeKey(uv[i], uv[j])}`;
            const list = edgeMap.get(ek) ?? [];
            const swap = uvKey(uv[i]) > uvKey(uv[j]);
            list.push({
              fid: f.id,
              pA: swap ? f.verts[j] : f.verts[i],
              pB: swap ? f.verts[i] : f.verts[j],
            });
            edgeMap.set(ek, list);
          }
        }
        for (const [ek, occs] of edgeMap) {
          if (occs.length < 2) continue;
          const ref = occs[0];
          for (let k = 1; k < occs.length; k++) {
            const o = occs[k];
            const dA = edgeLen3D(ref.pA, o.pA);
            const dB = edgeLen3D(ref.pB, o.pB);
            const d = Math.max(dA, dB);
            if (d > 0.045) {
              g2Fails.push(`S${s + 1} t=${ts[ti]} shared UV edge ${ek} tear=${d.toFixed(4)}`);
            }
          }
        }
      }
    } else {
      // Non-UV 3D shared-edge fallback: find coincident edges at t=0 and verify they stay connected at t=0.5, 1.0
      const sc0 = arr[0];
      interface SharedPair {
        idA: string;
        lenA: number;
        va0: number;
        va1: number;
        idB: string;
        lenB: number;
        vb0: number;
        vb1: number;
      }
      const pairs: SharedPair[] = [];
      for (let a = 0; a < sc0.faces.length; a++) {
        const fa = sc0.faces[a];
        for (let b = a + 1; b < sc0.faces.length; b++) {
          const fb = sc0.faces[b];
          if (fa.id === fb.id || fa.group !== fb.group) continue;
          for (let ia = 0; ia < fa.verts.length; ia++) {
            const ia2 = (ia + 1) % fa.verts.length;
            const pA0 = fa.verts[ia];
            const pA1 = fa.verts[ia2];
            if (edgeLen3D(pA0, pA1) <= 0.05) continue;
            for (let ib = 0; ib < fb.verts.length; ib++) {
              const ib2 = (ib + 1) % fb.verts.length;
              const pB0 = fb.verts[ib];
              const pB1 = fb.verts[ib2];
              const sameDir = edgeLen3D(pA0, pB0) < 0.015 && edgeLen3D(pA1, pB1) < 0.015;
              const revDir = edgeLen3D(pA0, pB1) < 0.015 && edgeLen3D(pA1, pB0) < 0.015;
              if (sameDir) {
                pairs.push({
                  idA: fa.id,
                  lenA: fa.verts.length,
                  va0: ia,
                  va1: ia2,
                  idB: fb.id,
                  lenB: fb.verts.length,
                  vb0: ib,
                  vb1: ib2,
                });
              } else if (revDir) {
                pairs.push({
                  idA: fa.id,
                  lenA: fa.verts.length,
                  va0: ia,
                  va1: ia2,
                  idB: fb.id,
                  lenB: fb.verts.length,
                  vb0: ib2,
                  vb1: ib,
                });
              }
            }
          }
        }
      }
      for (const ti of [2, 4]) {
        const sc = arr[ti];
        const fMap = new Map(sc.faces.map((f) => [f.id, f]));
        for (const pr of pairs) {
          const fa = fMap.get(pr.idA);
          const fb = fMap.get(pr.idB);
          if (!fa || !fb || fa.verts.length !== pr.lenA || fb.verts.length !== pr.lenB) continue;
          const d0 = edgeLen3D(fa.verts[pr.va0], fb.verts[pr.vb0]);
          const d1 = edgeLen3D(fa.verts[pr.va1], fb.verts[pr.vb1]);
          const d = Math.max(d0, d1);
          if (d > 0.06) {
            g2Fails.push(
              `S${s + 1} t=${ts[ti]} 3D edge tear=${d.toFixed(4)} (${pr.idA} vs ${pr.idB})`
            );
            break;
          }
        }
      }
    }
  }

  // Gate 3: Step continuity (Zero-Teleport) & modular ABSOLUTE area/diameter parity
  const camZero: CameraState = { yaw: 0, pitch: 0, zoom: 1 };
  const stageSize = 400;
  const isMultiUnitStep = (idx: number) =>
    model.sheetCount > 1 && (model.steps[idx].stageIndex === 1 || model.steps[idx].badge === '準備');
  const firstMultiIdx = model.steps.findIndex((_, idx) => isMultiUnitStep(idx));
  const singleUnitLastIdx = firstMultiIdx - 1;
  for (let s = 0; s < model.totalSteps - 1; s++) {
    const curStep = model.steps[s];
    const nxtStep = model.steps[s + 1];
    const isFlipOrRotate = curStep.badge === '翻面' || nxtStep.badge === '翻面';
    const sEnd = scenesByStep[s][4];
    const sStart = scenesByStep[s + 1][0];

    if (isMultiUnitStep(s + 1)) {
      if (singleUnitLastIdx >= 0) {
        const unitEnd = scenesByStep[singleUnitLastIdx][4];
        const refSheets = new Set(unitEnd.faces.map((f) => f.sheetIndex ?? 0));
        const refFaces =
          refSheets.size > 1
            ? unitEnd.faces.filter((f) => (f.sheetIndex ?? 0) === 0)
            : unitEnd.faces;
        const unitArea = refFaces.reduce((sum, f) => sum + polyArea3D(f.verts), 0);
        const unitDiam = maxPairwiseDist3D(refFaces.flatMap((f) => f.verts));
        const unitHasUv =
          refFaces.length > 0 &&
          refFaces.every((f) => Array.isArray(f.uv) && f.uv.length === f.verts.length);

        const groups = new Map<string, PaperFace[]>();
        for (const f of sStart.faces) {
          const gk = f.sheetIndex !== undefined ? `sh${f.sheetIndex}` : f.group;
          const arr = groups.get(gk) ?? [];
          arr.push(f);
          groups.set(gk, arr);
        }
        if (groups.size < 2) {
          g3Fails.push(`S${s + 1}->S${s + 2} modular assembly missing distinct unit groups`);
        }
        for (const [gk, gFaces] of groups) {
          const gArea = gFaces.reduce((sum, f) => sum + polyArea3D(f.verts), 0);
          const gDiam = maxPairwiseDist3D(gFaces.flatMap((f) => f.verts));
          if (unitArea > 1e-6 && Math.abs(gArea - unitArea) / unitArea > 0.02) {
            g3Fails.push(
              `S${s + 1}->S${s + 2} unit ${gk} abs area=${gArea.toFixed(4)} vs Stage1=${unitArea.toFixed(4)}`
            );
          }
          if (unitDiam > 1e-6 && Math.abs(gDiam - unitDiam) / unitDiam > 0.02) {
            g3Fails.push(
              `S${s + 1}->S${s + 2} unit ${gk} abs diam=${gDiam.toFixed(4)} vs Stage1=${unitDiam.toFixed(4)}`
            );
          }
          if (unitHasUv && !gFaces.every((f) => Array.isArray(f.uv) && f.uv.length === f.verts.length)) {
            g3Fails.push(`S${s + 1}->S${s + 2} unit ${gk} lacks full UV coverage`);
          }
        }
      }
      continue;
    }

    const a1 = sEnd.faces.reduce((sum, f) => sum + polyArea3D(f.verts), 0);
    const a2 = sStart.faces.reduce((sum, f) => sum + polyArea3D(f.verts), 0);
    if (a1 > 1e-4 && Math.abs(a2 - a1) / a1 > 0.02) {
      g3Fails.push(`S${s + 1}->S${s + 2} total area jump ${a1.toFixed(3)} -> ${a2.toFixed(3)}`);
    }
    if (!isFlipOrRotate) {
      const p1 = sEnd.faces.flatMap((f) => f.verts.map((v) => projectPoint(v, camZero, stageSize)));
      const p2 = sStart.faces.flatMap((f) => f.verts.map((v) => projectPoint(v, camZero, stageSize)));
      const iou = bboxIoU(bbox2D(p1), bbox2D(p2));
      if (iou < 0.85) {
        g3Fails.push(`S${s + 1}->S${s + 2} bbox IoU=${iou.toFixed(3)} < 0.85`);
      }
    }
  }

  // Gate 4: Hinge authenticity & modular interlock overlap
  for (let s = 0; s < model.totalSteps; s++) {
    const sc0 = scenesByStep[s][0];
    const scMid = scenesByStep[s][2];
    const mainCreases = sc0.creases.filter((c) => c.kind === 'valley' || c.kind === 'mountain');
    if (mainCreases.length > 0 && scMid.faces.length > 0) {
      const baseMap = new Map(sc0.faces.map((f) => [f.id, f]));
      const movingFaces = scMid.faces.filter((f) => {
        if (!f.active) return false;
        const b = baseMap.get(f.id);
        if (!b || b.verts.length !== f.verts.length) return false;
        return f.verts.some((v, i) => edgeLen3D(v, b.verts[i]) > 0.02);
      });
      if (movingFaces.length > 0) {
        for (const cr of mainCreases) {
          let bestDist = Infinity;
          for (const mf of movingFaces) {
            const b = baseMap.get(mf.id)!;
            for (let i = 0; i < mf.verts.length; i++) {
              const move = edgeLen3D(mf.verts[i], b.verts[i]);
              const dLine = pointToLineDist3D(b.verts[i], cr.from, cr.to);
              if (move < 0.08 && dLine < bestDist) bestDist = dLine;
            }
          }
          if (bestDist === Infinity) {
            for (const mf of movingFaces) {
              const b = baseMap.get(mf.id)!;
              for (const v of b.verts) {
                const dLine = pointToLineDist3D(v, cr.from, cr.to);
                if (dLine < bestDist) bestDist = dLine;
              }
            }
          }
          if (bestDist > 0.14) {
            g4Fails.push(`S${s + 1} crease detached from hinge (minDist=${bestDist.toFixed(3)})`);
          }
        }
      }
    }
  }

  if (model.sheetCount > 1) {
    const finalScene = scenesByStep[model.totalSteps - 1][4];
    const unitGroups = new Map<string, PaperFace[]>();
    for (const f of finalScene.faces) {
      const gk = f.sheetIndex !== undefined ? `sh${f.sheetIndex}` : f.group;
      const arr = unitGroups.get(gk) ?? [];
      arr.push(f);
      unitGroups.set(gk, arr);
    }
    const keys = [...unitGroups.keys()].sort();
    if (keys.length >= 2) {
      let anyOverlap = false;
      for (let i = 0; i < keys.length; i++) {
        const aFaces = unitGroups.get(keys[i])!;
        const bFaces = unitGroups.get(keys[(i + 1) % keys.length])!;
        const ov = estimatePairOverlapArea(aFaces, bFaces);
        if (modelId === 'pinwheel_mod') {
          if (ov <= 0.05) {
            g4Fails.push(
              `pinwheel_mod unit pair ${keys[i]} & ${keys[(i + 1) % keys.length]} overlap=${ov.toFixed(3)} <= 0.05`
            );
          }
        } else if (ov > 0.004) {
          anyOverlap = true;
        }
      }
      if (modelId !== 'pinwheel_mod' && !anyOverlap) {
        g4Fails.push(`final modular assembly shows zero physical overlap between adjacent units`);
      }
    }
  }

  // Gate 5: Paper two-sided color parity (strict prepPill check + zero doubleSidedColor on full-UV)
  const prepPill = model.prepPill || '';
  const expectedColoredInitial = prepPill.includes('有色面朝上');
  const step0Scene = scenesByStep[0][0];
  for (const f of step0Scene.faces) {
    const fn = faceNormal(f.verts);
    if (Math.abs(fn[2]) < 1e-6) continue;
    const visibleColored = f.doubleSidedColor
      ? f.doubleSidedColor === 'colored'
      : fn[2] >= 0
      ? f.frontIsColored
      : !f.frontIsColored;
    if (visibleColored !== expectedColoredInitial) {
      g5Fails.push(
        `S1 t=0 ${f.id} visibleColored=${visibleColored} contradicts prepPill (${expectedColoredInitial})`
      );
      break;
    }
  }

  if (hasFullUv && doubleSidedFaceCount > 0) {
    g5Fails.push(
      `full-UV single-sheet model disallows doubleSidedColor (${doubleSidedFaceCount} occurrences)`
    );
  } else if (doubleSidedFaceCount > 0) {
    g5Warns.push(`${doubleSidedFaceCount} faces use doubleSidedColor`);
  }

  // Gate 6: Badge/kind parity & CP sanity checks
  for (let s = 0; s < model.totalSteps; s++) {
    const st = model.steps[s];
    const scMid = scenesByStep[s][2];
    const kinds = new Set(
      scMid.creases
        .filter((c) => c.kind === 'valley' || c.kind === 'mountain')
        .map((c) => c.kind)
    );
    if (kinds.size === 1) {
      if (st.badge === '山折' && !kinds.has('mountain')) {
        g6Fails.push(`S${s + 1} badge 山折 contradicts crease kind`);
      }
      if (st.badge === '谷折' && !kinds.has('valley')) {
        g6Fails.push(`S${s + 1} badge 谷折 contradicts crease kind`);
      }
    }
    if (
      scMid.faces.some(
        (f) => f.verts.length >= 3 && !Number.isFinite(dot(faceNormal(f.verts), [0, 0, 1]))
      )
    ) {
      g6Fails.push(`S${s + 1} contains non-finite face normal`);
    }
  }

  // Gate 7: Strict semantic shape verification via camera-sorted rasterization
  const g7Fails: string[] = [];
  const g7Warns: string[] = [];
  const lastScene = scenesByStep[model.totalSteps - 1][4];
  if (modelId === 'frog') {
    const allVerts = lastScene.faces.flatMap((f) => f.verts);
    const minX = Math.min(...allVerts.map((v) => v[0]));
    const maxX = Math.max(...allVerts.map((v) => v[0]));
    const cx = (minX + maxX) * 0.5;
    const leftFront = allVerts.filter((v) => v[0] < cx - 0.36 && v[1] > 0.05);
    const rightFront = allVerts.filter((v) => v[0] > cx + 0.36 && v[1] > 0.05);
    const leftHind = allVerts.filter((v) => v[0] < cx - 0.36 && v[1] < -0.02);
    const rightHind = allVerts.filter((v) => v[0] > cx + 0.36 && v[1] < -0.02);

    if (
      leftFront.length === 0 ||
      rightFront.length === 0 ||
      leftHind.length === 0 ||
      rightHind.length === 0
    ) {
      g7Fails.push(
        `frog missing protruding leg tips (LF=${leftFront.length}, RF=${rightFront.length}, LH=${leftHind.length}, RH=${rightHind.length}; threshold |x-${cx.toFixed(2)}|>0.36)`
      );
    } else {
      const minFrontX = Math.min(...leftFront.map((v) => v[0]));
      const maxFrontX = Math.max(...rightFront.map((v) => v[0]));
      const minHindX = Math.min(...leftHind.map((v) => v[0]));
      const maxHindX = Math.max(...rightHind.map((v) => v[0]));
      if (Math.abs((cx - minFrontX) - (maxFrontX - cx)) >= 0.03) {
        g7Fails.push(
          `frog front legs asymmetric: L=${(cx - minFrontX).toFixed(3)} R=${(maxFrontX - cx).toFixed(3)}`
        );
      }
      if (Math.abs((cx - minHindX) - (maxHindX - cx)) >= 0.03) {
        g7Fails.push(
          `frog hind legs asymmetric: L=${(cx - minHindX).toFixed(3)} R=${(maxHindX - cx).toFixed(3)}`
        );
      }
    }

    const eyeDots = (lastScene.decorations ?? []).filter(
      (d) => d.kind === 'dot' && d.center[1] > 0.1
    );
    if (eyeDots.length < 2) {
      g7Fails.push(`frog expected >= 2 head eye dots at y>0.10 (found ${eyeDots.length})`);
    }

    const sortedFrog = sortFacesForCamera(lastScene.faces, camZero, stageSize, false);
    if (sortedFrog.length > 0) {
      const fPts = sortedFrog.flatMap((it) => it.screenVerts);
      const fb = bbox2D(fPts);
      const grid = 60;
      let totalPx = 0;
      let coloredPx = 0;
      for (let ix = 0; ix < grid; ix++) {
        const px = fb.minX + ((ix + 0.5) / grid) * fb.w;
        for (let iy = 0; iy < grid; iy++) {
          const py = fb.minY + ((iy + 0.5) / grid) * fb.h;
          for (let k = sortedFrog.length - 1; k >= 0; k--) {
            const it = sortedFrog[k];
            const poly = it.screenVerts.map((p) => [p.x, p.y] as [number, number]);
            if (pointInPoly2D(px, py, poly)) {
              totalPx++;
              const f = it.face;
              const isColored = f.doubleSidedColor
                ? f.doubleSidedColor === 'colored'
                : it.nCam[2] >= 0
                ? f.frontIsColored
                : !f.frontIsColored;
              if (isColored) coloredPx++;
              break;
            }
          }
        }
      }
      if (totalPx === 0 || coloredPx / totalPx < 0.85) {
        g7Fails.push(
          `frog front colored coverage=${totalPx ? ((coloredPx / totalPx) * 100).toFixed(1) : '0.0'}% < 85%`
        );
      }
    }
  } else if (modelId === 'pinwheel_mod') {
    const sheets = new Set(lastScene.faces.map((f) => f.sheetIndex));
    if (
      sheets.size !== 4 ||
      !sheets.has(0) ||
      !sheets.has(1) ||
      !sheets.has(2) ||
      !sheets.has(3)
    ) {
      g7Fails.push(
        `pinwheel_mod missing 4 distinct sheet indices (found ${[...sheets].join(',')})`
      );
    }
    for (let sh = 0; sh < 4; sh++) {
      const shArea = lastScene.faces
        .filter((f) => f.sheetIndex === sh)
        .reduce((sum, f) => sum + polyArea3D(f.verts), 0);
      if (Math.abs(shArea - 4.0) > 0.05) {
        g7Fails.push(`pinwheel_mod sheet=${sh} area=${shArea.toFixed(4)} expected 4.0 ± 0.05`);
      }
    }

    // Exact C4 90° rotational symmetry IoU across 80x80 grid in [-1.05, 1.05]^2
    const grid = 80;
    const minC = -1.05;
    const span = 2.1;
    const sheetPolys = [0, 1, 2, 3].map((sh) =>
      lastScene.faces
        .filter((f) => f.sheetIndex === sh)
        .map((f) => f.verts.map((v) => [v[0], v[1]] as [number, number]))
    );
    const sheetRotPolys = sheetPolys.map((polys) =>
      polys.map((poly) => poly.map(([x, y]) => [y, -x] as [number, number]))
    );
    for (let k = 0; k < 4; k++) {
      let inter = 0;
      let union = 0;
      const rotK = sheetRotPolys[k];
      const nextK = sheetPolys[(k + 1) % 4];
      for (let ix = 0; ix < grid; ix++) {
        const x = minC + ((ix + 0.5) / grid) * span;
        for (let iy = 0; iy < grid; iy++) {
          const y = minC + ((iy + 0.5) / grid) * span;
          const inA = rotK.some((p) => pointInPoly2D(x, y, p));
          const inB = nextK.some((p) => pointInPoly2D(x, y, p));
          if (inA && inB) inter++;
          if (inA || inB) union++;
        }
      }
      const iou = union > 0 ? inter / union : 0;
      if (iou < 0.96) {
        g7Fails.push(
          `pinwheel_mod C4 rotation IoU(${k}->${(k + 1) % 4})=${iou.toFixed(4)} < 0.96`
        );
      }
    }

    // 4-color equal hub, equal blades, and front colored coverage via sortFacesForCamera
    const sortedPw = sortFacesForCamera(lastScene.faces, camZero, stageSize, false);
    const totalCounts = [0, 0, 0, 0];
    const hubCounts = [0, 0, 0, 0];
    const bladeCounts = [0, 0, 0, 0];
    let visTotal = 0;
    let visColored = 0;
    for (let ix = 0; ix < grid; ix++) {
      const x = minC + ((ix + 0.5) / grid) * span;
      for (let iy = 0; iy < grid; iy++) {
        const y = minC + ((iy + 0.5) / grid) * span;
        for (let k = sortedPw.length - 1; k >= 0; k--) {
          const it = sortedPw[k];
          const poly = it.face.verts.map((v) => [v[0], v[1]] as [number, number]);
          if (pointInPoly2D(x, y, poly)) {
            const sh = it.face.sheetIndex ?? 0;
            if (sh >= 0 && sh < 4) {
              totalCounts[sh]++;
              if (Math.abs(x) <= 0.48 && Math.abs(y) <= 0.48) hubCounts[sh]++;
              if (Math.max(Math.abs(x), Math.abs(y)) > 0.52) bladeCounts[sh]++;
            }
            visTotal++;
            const isColored = it.face.doubleSidedColor
              ? it.face.doubleSidedColor === 'colored'
              : it.nCam[2] >= 0
              ? it.face.frontIsColored
              : !it.face.frontIsColored;
            if (isColored) visColored++;
            break;
          }
        }
      }
    }
    const minTot = Math.min(...totalCounts);
    const maxTot = Math.max(...totalCounts);
    if (minTot <= 0 || maxTot / minTot > 1.08) {
      g7Fails.push(`pinwheel_mod visible color imbalance total=[${totalCounts.join(',')}]`);
    }
    const hubSum = hubCounts.reduce((a, b) => a + b, 0);
    if (hubSum <= 0 || hubCounts.some((c) => c / hubSum < 0.22 || c / hubSum > 0.28)) {
      g7Fails.push(`pinwheel_mod hub not evenly split 22-28%: [${hubCounts.join(',')}]`);
    }
    const bladeSum = bladeCounts.reduce((a, b) => a + b, 0);
    if (bladeSum <= 0 || bladeCounts.some((c) => c / bladeSum < 0.22 || c / bladeSum > 0.28)) {
      g7Fails.push(`pinwheel_mod outer blades not evenly split 22-28%: [${bladeCounts.join(',')}]`);
    }
    if (visTotal === 0 || visColored / visTotal < 0.98) {
      g7Fails.push(
        `pinwheel_mod front colored coverage=${visTotal ? ((visColored / visTotal) * 100).toFixed(1) : '0.0'}% < 98%`
      );
    }
  }

  // Gate 8: Strict Anti-Cheat Verification (a) authentic flips, (b) no rigid-only fake folds,
  // (c) UV area conservation / no partial-UV mixing / no hidden padding clones, (d) no planar-to-3D jumps
  const g8Res = evaluateAntiCheatGate({
    steps: model.steps.map((st) => ({ badge: st.badge, chipLabel: st.chipLabel })),
    scenesByStep,
    uvCoverageMode,
    hasFullUv,
    isMultiUnitStep,
  });
  const g8Fails = g8Res.failures;
  const g8Warns = g8Res.warnings ?? [];

  const gates: PhysicalAuditResult['gates'] = {
    gate1Isometry: { passed: g1Fails.length === 0, failures: g1Fails },
    gate2NoTearing: { passed: g2Fails.length === 0, failures: g2Fails },
    gate3Continuity: { passed: g3Fails.length === 0, failures: g3Fails },
    gate4HingeAndInterlock: { passed: g4Fails.length === 0, failures: g4Fails },
    gate5TwoSidedParity: {
      passed: g5Fails.length === 0,
      failures: g5Fails,
      warnings: g5Warns,
    },
    gate6CopyAndCp: {
      passed: g6Fails.length === 0,
      failures: g6Fails,
      warnings: g6Warns,
    },
    gate7SemanticShape: {
      passed: g7Fails.length === 0,
      failures: g7Fails,
      warnings: g7Warns,
    },
    gate8AntiCheat: {
      passed: g8Fails.length === 0,
      failures: g8Fails,
      warnings: g8Warns,
    },
  };

  const overallPassed = Object.values(gates).every((g) => g.passed);
  return {
    modelId,
    name: model.name,
    sheetCount: model.sheetCount,
    totalSteps: model.totalSteps,
    hasFullUv,
    uvCoverageMode,
    doubleSidedFaceCount,
    overallPassed,
    gates,
  };
}

export function auditAll56ModelsPhysical(): PhysicalAuditSummary56 {
  const results = ORIGAMI_MODEL_ORDER.map((id) => auditModelPhysicalFoldability(id));
  const perGatePass: PhysicalAuditSummary56['perGatePass'] = {
    gate1Isometry: 0,
    gate2NoTearing: 0,
    gate3Continuity: 0,
    gate4HingeAndInterlock: 0,
    gate5TwoSidedParity: 0,
    gate6CopyAndCp: 0,
    gate7SemanticShape: 0,
    gate8AntiCheat: 0,
  };
  let passedAll6 = 0;
  for (const r of results) {
    if (r.overallPassed) passedAll6 += 1;
    for (const k of Object.keys(perGatePass) as Array<keyof typeof perGatePass>) {
      if (r.gates[k].passed) perGatePass[k] += 1;
    }
  }
  return {
    totalModels: results.length,
    passedAll6,
    perGatePass,
    results,
  };
}

export interface AntiCheatStepMeta {
  badge: string;
  chipLabel: string;
}

/**
 * Pure exported evaluator for Gate 8 (anti-cheat checks):
 *  (a) badge === '翻面' must genuinely reverse normals or mirror centroids across an axis
 *  (b) non-flip/rotate/prepare/complete steps must NOT be whole-mesh rigid transforms only
 *  (c) forbids partial UV mixing, synthetic `in-<sheet>-<k>` area padding clones, and UV area drift
 *  (d) forbids inter-step planar-to-3D Z-span jumps (> 0.30) or bbox teleports (> 0.25)
 */
export function evaluateAntiCheatGate(params: {
  steps: AntiCheatStepMeta[];
  scenesByStep: PaperScene[][];
  uvCoverageMode: 'full' | 'partial' | 'none';
  hasFullUv: boolean;
  isMultiUnitStep: (stepIdx: number) => boolean;
}): GateCheckResult {
  const { steps, scenesByStep, uvCoverageMode, hasFullUv, isMultiUnitStep } = params;
  const fails: string[] = [];
  const warns: string[] = [];

  if (uvCoverageMode === 'partial') {
    fails.push('partial UV mixing forbidden (cannot mix UV fold steps with non-UV sculpted meshes)');
  }

  for (let s = 0; s < steps.length; s++) {
    const endSc = scenesByStep[s][scenesByStep[s].length - 1];
    const padFace = endSc.faces.find((f) => /^in-\d+-\d+/.test(f.id));
    if (padFace) {
      fails.push(`S${s + 1} contains synthetic area-padding face ${padFace.id}`);
    }
  }

  const baseUvArea0 =
    scenesByStep.length > 0 && scenesByStep[0].length > 0
      ? scenesByStep[0][0].faces
          .filter((f) => (f.sheetIndex ?? 0) === 0 && Array.isArray(f.uv) && f.uv.length === f.verts.length)
          .reduce((sum, f) => sum + polyArea2D(f.uv!), 0)
      : 0;
  if (hasFullUv && baseUvArea0 > 1e-4) {
    for (let s = 0; s < steps.length; s++) {
      const sc = scenesByStep[s][scenesByStep[s].length - 1];
      const uvBySheet = new Map<number, number>();
      for (const f of sc.faces) {
        const sh = f.sheetIndex ?? 0;
        uvBySheet.set(sh, (uvBySheet.get(sh) ?? 0) + polyArea2D(f.uv!));
      }
      for (const [sh, ua] of uvBySheet) {
        if (Math.abs(ua - baseUvArea0) / baseUvArea0 > 0.025) {
          fails.push(`S${s + 1} sheet=${sh} UV area=${ua.toFixed(2)} vs base=${baseUvArea0.toFixed(2)}`);
        }
      }
    }
  }

  for (let s = 0; s < steps.length; s++) {
    const st = steps[s];
    const s0 = scenesByStep[s][0];
    const s1 = scenesByStep[s][scenesByStep[s].length - 1];
    const m0 = new Map(s0.faces.map((f) => [f.id, f]));
    const m1 = new Map(s1.faces.map((f) => [f.id, f]));
    const common = [...m0.keys()].filter((k) => m1.has(k));

    if (st.badge === '翻面') {
      let flippedCount = 0;
      let mirroredCount = 0;
      let totalCount = 0;
      for (const fid of common) {
        const f0 = m0.get(fid)!;
        const f1 = m1.get(fid)!;
        if (f0.verts.length < 3 || f1.verts.length < 3) continue;
        const n0 = faceNormal(f0.verts);
        const n1 = faceNormal(f1.verts);
        const l0 = Math.hypot(n0[0], n0[1], n0[2]);
        const l1 = Math.hypot(n1[0], n1[1], n1[2]);
        if (l0 < 1e-6 || l1 < 1e-6) continue;
        totalCount++;
        if (dot(n0, n1) / (l0 * l1) < -0.5) flippedCount++;
        const c0x = f0.verts.reduce((acc, v) => acc + v[0], 0) / f0.verts.length;
        const c1x = f1.verts.reduce((acc, v) => acc + v[0], 0) / f1.verts.length;
        const c0y = f0.verts.reduce((acc, v) => acc + v[1], 0) / f0.verts.length;
        const c1y = f1.verts.reduce((acc, v) => acc + v[1], 0) / f1.verts.length;
        if ((Math.abs(c0x) > 0.05 && c0x * c1x < 0) || (Math.abs(c0y) > 0.05 && c0y * c1y < 0)) {
          mirroredCount++;
        }
      }
      if (totalCount === 0 || (flippedCount / totalCount < 0.7 && mirroredCount / totalCount < 0.5)) {
        fails.push(
          `S${s + 1} (${st.chipLabel}) badge='翻面' is not a real flip (flipped=${flippedCount}/${totalCount}, mirrored=${mirroredCount}/${totalCount})`
        );
      }
    }

    if (
      st.badge !== '翻面' &&
      st.badge !== '旋轉' &&
      st.badge !== '準備' &&
      st.badge !== '完成' &&
      !isMultiUnitStep(s)
    ) {
      const pts0: Vec3[] = [];
      const pts1: Vec3[] = [];
      for (const f1 of s1.faces) {
        const f0 = m0.get(f1.id);
        if (!f0 || f0.verts.length !== f1.verts.length) continue;
        for (let i = 0; i < f0.verts.length; i++) {
          pts0.push(f0.verts[i]);
          pts1.push(f1.verts[i]);
        }
      }
      if (pts0.length >= 4) {
        let maxMove = 0;
        let minMove = Infinity;
        for (let i = 0; i < pts0.length; i++) {
          const mv = edgeLen3D(pts0[i], pts1[i]);
          if (mv > maxMove) maxMove = mv;
          if (mv < minMove) minMove = mv;
        }
        if (maxMove > 0.05 && minMove > 0.01) {
          let maxPairDiff = 0;
          const cap = Math.min(pts0.length, 80);
          for (let i = 0; i < cap; i++) {
            for (let j = i + 1; j < cap; j++) {
              const d = Math.abs(edgeLen3D(pts0[i], pts0[j]) - edgeLen3D(pts1[i], pts1[j]));
              if (d > maxPairDiff) maxPairDiff = d;
            }
          }
          if (maxPairDiff < 0.015) {
            fails.push(
              `S${s + 1} [${st.badge}] (${st.chipLabel}) whole-mesh rigid transform only (no local fold, maxPairDiff=${maxPairDiff.toFixed(4)})`
            );
          }
        }
      }
    }

    if (s < steps.length - 1) {
      const nxt = steps[s + 1];
      const isMod = isMultiUnitStep(s + 1);
      if (!isMod) {
        const b1 = bbox3D(scenesByStep[s][scenesByStep[s].length - 1].faces);
        const b2 = bbox3D(scenesByStep[s + 1][0].faces);
        const dz = Math.abs((b2.maxZ - b2.minZ) - (b1.maxZ - b1.minZ));
        const corners1 = [b1.minX, b1.maxX, b1.minY, b1.maxY, b1.minZ, b1.maxZ];
        const corners2 = [b2.minX, b2.maxX, b2.minY, b2.maxY, b2.minZ, b2.maxZ];
        const maxC = Math.max(...corners1.map((c, idx) => Math.abs(c - corners2[idx])));
        if (dz > 0.30) {
          fails.push(`S${s + 1}->S${s + 2} 3D Z-span teleport dz=${dz.toFixed(3)} > 0.30`);
        } else if (st.badge !== '翻面' && nxt.badge !== '翻面' && maxC > 0.25) {
          fails.push(`S${s + 1}->S${s + 2} 3D bbox teleport maxCornerDelta=${maxC.toFixed(3)} > 0.25`);
        }
      }
    }
  }

  return { passed: fails.length === 0, failures: fails, warnings: warns };
}
