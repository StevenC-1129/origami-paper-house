import { describe, expect, test } from 'bun:test';
import {
  CreaseLine2D,
  ORIGAMI_MODELS,
  ORIGAMI_MODEL_ORDER,
} from '../../data/origamiCatalog';

const EPS = 0.25;
const ANGLE_TOL_DEG = 1.5;

interface Pt {
  x: number;
  y: number;
}

interface SegMeta {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lastMV: 'valley' | 'mountain' | null;
  is3DFold: boolean;
  isPrecreasedRef: boolean;
}

function paperBounds(format: 'square' | 'a4-or-square' | 'rect-a4') {
  if (format === 'a4-or-square' || format === 'rect-a4') {
    return { x1: 21, y1: 10, x2: 79, y2: 90 };
  }
  return { x1: 10, y1: 10, x2: 90, y2: 90 };
}

function segLen(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function ptDistToSeg(p: Pt, s: { x1: number; y1: number; x2: number; y2: number }): number {
  const vx = s.x2 - s.x1;
  const vy = s.y2 - s.y1;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-10) return Math.hypot(p.x - s.x1, p.y - s.y1);
  const t = Math.max(0, Math.min(1, ((p.x - s.x1) * vx + (p.y - s.y1) * vy) / len2));
  return Math.hypot(p.x - (s.x1 + t * vx), p.y - (s.y1 + t * vy));
}

function segOverlapInterval(
  target: { x1: number; y1: number; x2: number; y2: number },
  cand: { x1: number; y1: number; x2: number; y2: number }
): [number, number] | null {
  const vx = target.x2 - target.x1;
  const vy = target.y2 - target.y1;
  const len = Math.hypot(vx, vy);
  if (len < 1e-6) return null;
  const ux = vx / len;
  const uy = vy / len;

  const d1 = Math.abs((cand.x1 - target.x1) * -uy + (cand.y1 - target.y1) * ux);
  const d2 = Math.abs((cand.x2 - target.x1) * -uy + (cand.y2 - target.y1) * ux);
  if (d1 > EPS || d2 > EPS) return null;

  const p1 = (cand.x1 - target.x1) * ux + (cand.y1 - target.y1) * uy;
  const p2 = (cand.x2 - target.x1) * ux + (cand.y2 - target.y1) * uy;
  const lo = Math.max(0, Math.min(p1, p2));
  const hi = Math.min(len, Math.max(p1, p2));
  if (hi - lo <= 1e-4) return null;
  return [lo / len, hi / len];
}

function isCoveredByUnion(
  target: { x1: number; y1: number; x2: number; y2: number },
  pool: Array<{ x1: number; y1: number; x2: number; y2: number }>
): boolean {
  const intervals: Array<[number, number]> = [];
  for (const cand of pool) {
    const iv = segOverlapInterval(target, cand);
    if (iv) intervals.push(iv);
  }
  if (intervals.length === 0) return false;
  intervals.sort((a, b) => a[0] - b[0]);
  let covered = 0;
  for (const [lo, hi] of intervals) {
    if (lo > covered + 0.02) return false;
    covered = Math.max(covered, hi);
  }
  return covered >= 0.98;
}

function segIntersectionT(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number }
): { ta: number; tb: number; p: Pt } | null {
  const dx1 = a.x2 - a.x1;
  const dy1 = a.y2 - a.y1;
  const dx2 = b.x2 - b.x1;
  const dy2 = b.y2 - b.y1;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-6) return null;
  const qx = b.x1 - a.x1;
  const qy = b.y1 - a.y1;
  const ta = (qx * dy2 - qy * dx2) / denom;
  const tb = (qx * dy1 - qy * dx1) / denom;
  if (ta < -1e-4 || ta > 1 + 1e-4 || tb < -1e-4 || tb > 1 + 1e-4) return null;
  return {
    ta: Math.max(0, Math.min(1, ta)),
    tb: Math.max(0, Math.min(1, tb)),
    p: { x: a.x1 + ta * dx1, y: a.y1 + ta * dy1 },
  };
}

function splitAtIntersections(rawLines: SegMeta[]) {
  const tsList: number[][] = rawLines.map(() => [0, 1]);
  for (let i = 0; i < rawLines.length; i++) {
    for (let j = i + 1; j < rawLines.length; j++) {
      const hit = segIntersectionT(rawLines[i], rawLines[j]);
      if (hit) {
        tsList[i].push(hit.ta);
        tsList[j].push(hit.tb);
      } else {
        // Check T-junctions where an endpoint sits near the other segment
        for (const pt of [
          { x: rawLines[j].x1, y: rawLines[j].y1 },
          { x: rawLines[j].x2, y: rawLines[j].y2 },
        ]) {
          if (ptDistToSeg(pt, rawLines[i]) < EPS) {
            const dx = rawLines[i].x2 - rawLines[i].x1;
            const dy = rawLines[i].y2 - rawLines[i].y1;
            const len2 = dx * dx + dy * dy;
            if (len2 > 1e-6) {
              const t = ((pt.x - rawLines[i].x1) * dx + (pt.y - rawLines[i].y1) * dy) / len2;
              if (t > 0 && t < 1) tsList[i].push(t);
            }
          }
        }
        for (const pt of [
          { x: rawLines[i].x1, y: rawLines[i].y1 },
          { x: rawLines[i].x2, y: rawLines[i].y2 },
        ]) {
          if (ptDistToSeg(pt, rawLines[j]) < EPS) {
            const dx = rawLines[j].x2 - rawLines[j].x1;
            const dy = rawLines[j].y2 - rawLines[j].y1;
            const len2 = dx * dx + dy * dy;
            if (len2 > 1e-6) {
              const t = ((pt.x - rawLines[j].x1) * dx + (pt.y - rawLines[j].y1) * dy) / len2;
              if (t > 0 && t < 1) tsList[j].push(t);
            }
          }
        }
      }
    }
  }

  // Build vertex clusters within 0.45 units
  const verts: Pt[] = [];
  const findVert = (p: Pt): number => {
    for (let i = 0; i < verts.length; i++) {
      if (Math.hypot(verts[i].x - p.x, verts[i].y - p.y) < 0.45) {
        return i;
      }
    }
    verts.push({ x: p.x, y: p.y });
    return verts.length - 1;
  };

  interface Edge {
    u: number;
    v: number;
    lastMV: 'valley' | 'mountain' | null;
    isPrecreasedRef: boolean;
  }
  const edgeMap = new Map<string, Edge>();

  for (let i = 0; i < rawLines.length; i++) {
    const s = rawLines[i];
    const ts = tsList[i].sort((a, b) => a - b);
    const uniq: number[] = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - uniq[uniq.length - 1] > 1e-3) uniq.push(ts[k]);
    }
    for (let k = 0; k < uniq.length - 1; k++) {
      const a = { x: s.x1 + uniq[k] * (s.x2 - s.x1), y: s.y1 + uniq[k] * (s.y2 - s.y1) };
      const b = { x: s.x1 + uniq[k + 1] * (s.x2 - s.x1), y: s.y1 + uniq[k + 1] * (s.y2 - s.y1) };
      if (segLen(a, b) < 0.35) continue;
      const u = findVert(a);
      const v = findVert(b);
      if (u === v) continue;
      const key = u < v ? `${u}-${v}` : `${v}-${u}`;
      const existing = edgeMap.get(key);
      if (!existing) {
        edgeMap.set(key, {
          u: Math.min(u, v),
          v: Math.max(u, v),
          lastMV: s.lastMV,
          isPrecreasedRef: s.isPrecreasedRef,
        });
      } else {
        if (s.lastMV) existing.lastMV = s.lastMV;
        existing.isPrecreasedRef = existing.isPrecreasedRef && s.isPrecreasedRef;
      }
    }
  }

  return { verts, edges: [...edgeMap.values()] };
}

function buildFinalSegMetas(steps: Array<{ cpLines: CreaseLine2D[] }>): SegMeta[] {
  // Track history of each final segment's last explicit M/V across all flat non-ref creases
  const histLines: Array<{ x1: number; y1: number; x2: number; y2: number; kind: 'valley' | 'mountain'; stepIdx: number }> = [];
  steps.forEach((st, idx) => {
    for (const ln of st.cpLines) {
      if ((ln.kind === 'valley' || ln.kind === 'mountain') && !ln.is3DFold && !ln.isPrecreasedRef) {
        histLines.push({ x1: ln.x1, y1: ln.y1, x2: ln.x2, y2: ln.y2, kind: ln.kind, stepIdx: idx });
      }
    }
  });

  // Track which lines were newly introduced as is3DFold (never existed before as flat lines)
  const flatSeenBefore: CreaseLine2D[] = [];
  const pure3DFoldLines: CreaseLine2D[] = [];
  steps.forEach((st) => {
    const newFlats: CreaseLine2D[] = [];
    for (const ln of st.cpLines) {
      if (ln.is3DFold && !isCoveredByUnion(ln, flatSeenBefore)) {
        pure3DFoldLines.push(ln);
      } else if (!ln.is3DFold) {
        newFlats.push(ln);
      }
    }
    flatSeenBefore.push(...newFlats);
  });

  const last = steps[steps.length - 1];
  const metas: SegMeta[] = [];
  for (const ln of last.cpLines) {
    // Exclude unfolded 0° reference creases and newly added pure 3D shaping folds from flat-fold check
    if (ln.isPrecreasedRef) continue;
    if (ln.is3DFold && isCoveredByUnion(ln, pure3DFoldLines)) {
      continue;
    }
    let lastMV: 'valley' | 'mountain' | null = ln.kind === 'existing' ? null : ln.kind;
    let bestStep = lastMV ? steps.length - 1 : -1;
    for (const h of histLines) {
      if (h.stepIdx >= bestStep) {
        const iv = segOverlapInterval(ln, h);
        if (iv && iv[1] - iv[0] > 0.95) {
          lastMV = h.kind;
          bestStep = h.stepIdx;
        }
      }
    }
    metas.push({
      x1: ln.x1,
      y1: ln.y1,
      x2: ln.x2,
      y2: ln.y2,
      lastMV,
      is3DFold: false,
      isPrecreasedRef: false,
    });
  }
  return metas;
}

describe('G2 Automated Crease Pattern Verification (All 50 Models)', () => {
  test('all 50 models pass monotonicity, no ghost existing, even degree, Kawasaki, and Maekawa', () => {
    const issues: string[] = [];

    for (const id of ORIGAMI_MODEL_ORDER) {
      const model = ORIGAMI_MODELS[id];
      const b = paperBounds(model.paperFormat);
      let prevLines: CreaseLine2D[] = [];

      // 1. Monotonicity & 2. No ghost existing
      for (let s = 0; s < model.steps.length; s++) {
        const cur = model.steps[s].cpLines;
        for (const prev of prevLines) {
          if (!isCoveredByUnion(prev, cur)) {
            issues.push(
              `${id} S${s + 1}: monotonicity lost prev (${prev.x1},${prev.y1})-(${prev.x2},${prev.y2})`
            );
          }
        }
        for (const ln of cur) {
          if (ln.kind === 'existing' && !ln.isPrecreasedRef && !isCoveredByUnion(ln, prevLines)) {
            issues.push(
              `${id} S${s + 1}: ghost existing (${ln.x1},${ln.y1})-(${ln.x2},${ln.y2})`
            );
          }
        }
        prevLines = cur;
      }

      // 3-5. Final flat CP graph (excluding unfolded 0° refs & pure new 3D-only folds)
      const finalMetas = buildFinalSegMetas(model.steps);
      const histAll: Array<{ x1: number; y1: number; x2: number; y2: number; kind: 'valley' | 'mountain'; stepIdx: number }> = [];
      model.steps.forEach((st, idx) => {
        for (const ln of st.cpLines) {
          if ((ln.kind === 'valley' || ln.kind === 'mountain') && !ln.is3DFold && !ln.isPrecreasedRef) {
            histAll.push({ x1: ln.x1, y1: ln.y1, x2: ln.x2, y2: ln.y2, kind: ln.kind, stepIdx: idx });
          }
        }
      });

      const { verts, edges } = splitAtIntersections(finalMetas);
      // Refresh each split atomic edge's lastMV from exact historical coverage
      for (const e of edges) {
        const seg = { x1: verts[e.u].x, y1: verts[e.u].y, x2: verts[e.v].x, y2: verts[e.v].y };
        let bestIdx = -1;
        let mv: 'valley' | 'mountain' | null = null;
        for (const h of histAll) {
          const iv = segOverlapInterval(seg, h);
          if (iv && iv[1] - iv[0] > 0.85 && h.stepIdx >= bestIdx) {
            bestIdx = h.stepIdx;
            mv = h.kind;
          }
        }
        e.lastMV = mv;
      }

      const adj = new Map<number, typeof edges>();
      for (const e of edges) {
        if (!adj.has(e.u)) adj.set(e.u, []);
        if (!adj.has(e.v)) adj.set(e.v, []);
        adj.get(e.u)!.push(e);
        adj.get(e.v)!.push(e);
      }

      for (const [vi, inc] of adj.entries()) {
        const v = verts[vi];
        const isInterior =
          v.x > b.x1 + 0.8 && v.x < b.x2 - 0.8 && v.y > b.y1 + 0.8 && v.y < b.y2 - 0.8;
        if (!isInterior) continue;

        if (inc.length < 4 || inc.length % 2 !== 0) {
          issues.push(
            `${id}: interior vertex (${v.x.toFixed(1)},${v.y.toFixed(1)}) has invalid degree ${inc.length}`
          );
          continue;
        }

        const angles = inc
          .map((e) => {
            const other = e.u === vi ? verts[e.v] : verts[e.u];
            return (Math.atan2(other.y - v.y, other.x - v.x) * 180) / Math.PI;
          })
          .sort((a, c) => a - c);

        const sectors: number[] = [];
        for (let i = 0; i < angles.length; i++) {
          const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + 360;
          sectors.push(next - angles[i]);
        }
        const oddSum = sectors.filter((_, i) => i % 2 === 0).reduce((acc, s) => acc + s, 0);
        if (Math.abs(oddSum - 180) > ANGLE_TOL_DEG) {
          issues.push(
            `${id}: interior vertex (${v.x.toFixed(1)},${v.y.toFixed(1)}) violates Kawasaki oddSum=${oddSum.toFixed(2)}° sectors=[${sectors.map((s) => s.toFixed(1)).join(',')}]`
          );
        }

        if (inc.every((e) => e.lastMV === 'valley' || e.lastMV === 'mountain')) {
          const nV = inc.filter((e) => e.lastMV === 'valley').length;
          const nM = inc.filter((e) => e.lastMV === 'mountain').length;
          if (Math.abs(nM - nV) !== 2) {
            issues.push(
              `${id}: interior vertex (${v.x.toFixed(1)},${v.y.toFixed(1)}) violates Maekawa ${nV}V/${nM}M`
            );
          }
        } else {
          issues.push(
            `${id}: interior vertex (${v.x.toFixed(1)},${v.y.toFixed(1)}) missing explicit MV on incident edge`
          );
        }
      }
    }

    if (issues.length > 0) {
      throw new Error(`CP verification failed (${issues.length}):\n${issues.join('\n')}`);
    }
    expect(issues).toEqual([]);
  });

  test('specific D1-D4 and #10 crane corner-assignment invariants hold', () => {
    expect(ORIGAMI_MODELS.boat.paperFormat).toBe('rect-a4');
    expect(ORIGAMI_MODELS.heart.totalSteps).toBe(5);
    expect(ORIGAMI_MODELS.fox.steps[0].cpLines.some((l) => l.x1 === 10 && l.y1 === 10 && l.x2 === 90 && l.y2 === 90)).toBe(true);
    expect(ORIGAMI_MODELS.distance_plane.steps[3].cpLines.some((l) => l.x1 === 40 && l.y1 === 20 && l.x2 === 60 && l.y2 === 20 && l.kind === 'mountain')).toBe(true);

    // Crane S14 targets A=(10,10) & C=(90,90) legs (NOT wing corners)
    const cr14 = ORIGAMI_MODELS.crane.steps[13].cpLines;
    expect(cr14.some((l) => l.x1 === 10 && l.y1 === 10 && l.x2 === 36.7 && l.y2 === 50)).toBe(true);
    expect(cr14.some((l) => l.x1 === 90 && l.y1 === 90 && l.x2 === 50 && l.y2 === 63.3)).toBe(true);

    // Crane S20 highlights wing hinges (26.6,50)-(50,73.4) and (50,26.6)-(73.4,50)
    const cr20 = ORIGAMI_MODELS.crane.steps[19].cpLines;
    expect(cr20.some((l) => l.x1 === 50 && l.y1 === 73.4 && l.x2 === 26.6 && l.y2 === 50 && l.kind === 'valley' && l.is3DFold)).toBe(true);
    expect(cr20.some((l) => l.x1 === 50 && l.y1 === 26.6 && l.x2 === 73.4 && l.y2 === 50 && l.kind === 'valley' && l.is3DFold)).toBe(true);

    // Crane S13 has no ghost (27,50)-(50,27), (50,73)-(73,50), (26.6,50)-(50,26.6), or (73.4,50)-(50,73.4) lines
    const cr13 = ORIGAMI_MODELS.crane.steps[12].cpLines;
    expect(cr13.some((l) => l.x1 === 27 && l.y1 === 50 && l.x2 === 50 && l.y2 === 27)).toBe(false);
    expect(cr13.some((l) => l.x1 === 50 && l.y1 === 73 && l.x2 === 73 && l.y2 === 50)).toBe(false);
    expect(cr13.some((l) => (l.x1 === 26.6 && l.y1 === 50 && l.x2 === 50 && l.y2 === 26.6) || (l.x1 === 50 && l.y1 === 26.6 && l.x2 === 26.6 && l.y2 === 50))).toBe(false);
    expect(cr13.some((l) => (l.x1 === 73.4 && l.y1 === 50 && l.x2 === 50 && l.y2 === 73.4) || (l.x1 === 50 && l.y1 === 73.4 && l.x2 === 73.4 && l.y2 === 50))).toBe(false);
  });
});
