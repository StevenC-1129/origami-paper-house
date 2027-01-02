import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ORIGAMI_MODELS,
  ORIGAMI_MODEL_ORDER,
  buildOrigamiScene,
} from '../../data/origamiCatalog';
import { Vec3, dot, rotateCamera } from '../math3d';
import { sortFacesForCamera } from '../paperRenderer';

function planeCamZ(
  camVerts: Vec3[],
  nCam: Vec3,
  px: number,
  py: number,
  size: number,
  zoom: number
): number | null {
  const v0 = camVerts[0];
  const focal = 6.2;
  const unit = size * 0.285 * zoom;
  const dir: Vec3 = [(px - size * 0.5) / unit, (size * 0.5 - py) / unit, -focal];
  const denom = dot(nCam, dir);
  if (Math.abs(denom) < 1e-5) return null;
  const t = dot(nCam, [v0[0], v0[1], v0[2] - focal]) / denom;
  if (t <= 0) return null;
  return focal - t * focal;
}

function isFaceColored(
  face: { frontIsColored?: boolean; doubleSidedColor?: 'colored' | 'white' },
  nCam: Vec3
): boolean {
  const frontFacing = nCam[2] >= 0;
  const frontIsColored = face.frontIsColored !== false;
  let isCol = frontFacing ? frontIsColored : !frontIsColored;
  if (face.doubleSidedColor === 'colored') isCol = true;
  if (face.doubleSidedColor === 'white') isCol = false;
  return isCol;
}

function pointInPoly2D(
  px: number,
  py: number,
  pts: Array<{ x: number; y: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

describe('Visual Parity & Escape-Prevention QA Gates (All 56 Models)', () => {
  test('QA Gate A: zero same-layer true-Z vs painter-sort color bleed across all 370 steps & cup S5 colored body >= 25%', () => {
    const bleedViolations: string[] = [];
    const size = 400;
    const grid = 64;
    const scale = grid / size;

    for (const id of ORIGAMI_MODEL_ORDER) {
      const spec = ORIGAMI_MODELS[id];
      for (let s = 0; s < spec.totalSteps; s++) {
        const sc = buildOrigamiScene(id, s, 1, {
          primaryHex: spec.thumbHex || '#E06D43',
        });
        const sorted = sortFacesForCamera(
          sc.faces,
          sc.defaultCamera,
          size,
          Boolean(sc.sortByLayer),
          'perspective'
        );

        let sameLayerWrongColPx = 0;
        let totalPx = 0;
        let cupColoredPx = 0;
        let sample = '';

        for (let y = 0; y < grid; y++) {
          for (let x = 0; x < grid; x++) {
            const px = (x + 0.5) / scale;
            const py = (y + 0.5) / scale;
            let paintedIdx = -1;
            let bestZ = -Infinity;
            let bestIdx = -1;

            for (let idx = 0; idx < sorted.length; idx++) {
              const pts = sorted[idx].screenVerts;
              if (pts.length < 3) continue;
              if (pointInPoly2D(px, py, pts)) {
                paintedIdx = idx;
                const z = planeCamZ(
                  sorted[idx].camVerts,
                  sorted[idx].nCam,
                  px,
                  py,
                  size,
                  sc.defaultCamera.zoom
                );
                if (z !== null && z > bestZ + 1e-4) {
                  bestZ = z;
                  bestIdx = idx;
                }
              }
            }

            if (paintedIdx >= 0 && bestIdx >= 0) {
              totalPx++;
              const painted = sorted[paintedIdx];
              const closest = sorted[bestIdx];
              if (
                id === 'cup' &&
                s === spec.totalSteps - 1 &&
                isFaceColored(painted.face, painted.nCam)
              ) {
                cupColoredPx++;
              }
              if (painted.face.layer === closest.face.layer) {
                const paintedZ = planeCamZ(
                  painted.camVerts,
                  painted.nCam,
                  px,
                  py,
                  size,
                  sc.defaultCamera.zoom
                );
                if (paintedZ !== null && bestZ - paintedZ > 2e-4) {
                  const hexP =
                    painted.face.customHex ||
                    (isFaceColored(painted.face, painted.nCam) ? 'COL' : 'WHT');
                  const hexT =
                    closest.face.customHex ||
                    (isFaceColored(closest.face, closest.nCam) ? 'COL' : 'WHT');
                  if (hexP !== hexT) {
                    sameLayerWrongColPx++;
                    if (!sample) {
                      sample = `${painted.face.id}(${hexP}) over ${closest.face.id}(${hexT}) dz=${(
                        bestZ - paintedZ
                      ).toFixed(4)}`;
                    }
                  }
                }
              }
            }
          }
        }

        if (totalPx > 0 && sameLayerWrongColPx / totalPx > 0.01) {
          bleedViolations.push(
            `${id} S${s + 1}: ${sameLayerWrongColPx}/${totalPx} (${(
              (sameLayerWrongColPx / totalPx) *
              100
            ).toFixed(1)}%) ${sample}`
          );
        }

        if (id === 'cup' && s === spec.totalSteps - 1) {
          const ratio = totalPx > 0 ? cupColoredPx / totalPx : 0;
          expect(
            ratio,
            `cup S5 colored body ratio ${(ratio * 100).toFixed(1)}% < 25%`
          ).toBeGreaterThanOrEqual(0.25);
        }
      }
    }

    expect(bleedViolations).toEqual([]);
  });

  test('QA Gate B: OrigamiThumb enforces 100% 3D SSOT with zero static legacy SVG/img fallbacks', () => {
    const thumbSrc = readFileSync(
      resolve(process.cwd(), 'src/components/OrigamiThumb.tsx'),
      'utf8'
    );
    expect(thumbSrc).not.toContain('LEGACY_THUMB_IDS');
    expect(thumbSrc).not.toContain('hero_fox_step.svg');
    expect(thumbSrc).not.toMatch(/modelId\s*===\s*'/);
    expect(thumbSrc).not.toMatch(/<polygon\s+points="/);

    const homeSrc = readFileSync(
      resolve(process.cwd(), 'src/screens/HomeScreen.tsx'),
      'utf8'
    );
    expect(homeSrc).not.toContain("dailyModel.id === 'fox'");
  });

  test('QA Gate C: all 56 models project recognizable thumbnails with fill ratio >= 15%', () => {
    const failures: string[] = [];
    for (const id of ORIGAMI_MODEL_ORDER) {
      const spec = ORIGAMI_MODELS[id];
      const sc = buildOrigamiScene(id, spec.totalSteps - 1, 1, {
        primaryHex: spec.thumbHex || '#E06D43',
      });
      expect(sc.faces.length).toBeGreaterThan(0);

      const cam = spec.thumbCamera ?? {
        yaw: sc.defaultCamera.yaw,
        pitch: sc.defaultCamera.pitch * 0.65,
        zoom: 1,
      };
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const f of sc.faces) {
        for (const v of f.verts) {
          const r = rotateCamera(v, cam.yaw, cam.pitch);
          if (r[0] < minX) minX = r[0];
          if (r[0] > maxX) maxX = r[0];
          if (-r[1] < minY) minY = -r[1];
          if (-r[1] > maxY) maxY = -r[1];
        }
      }
      const span = Math.max(1e-4, Math.max(maxX - minX, maxY - minY));
      const scale = 58 / span;
      const cx0 = (minX + maxX) * 0.5;
      const cy0 = (minY + maxY) * 0.5;
      const sorted = sortFacesForCamera(
        sc.faces,
        cam,
        80,
        Boolean(sc.sortByLayer),
        'ortho',
        { cx0, cy0, scale, half: 40 }
      );
      expect(sorted.length).toBeGreaterThan(0);

      const filled = new Uint8Array(80 * 80);
      for (const item of sorted) {
        const pts = item.screenVerts;
        if (pts.length < 3) continue;
        const x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.x))));
        const x1 = Math.min(79, Math.ceil(Math.max(...pts.map((p) => p.x))));
        const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.y))));
        const y1 = Math.min(79, Math.ceil(Math.max(...pts.map((p) => p.y))));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            if (pointInPoly2D(x + 0.5, y + 0.5, pts)) {
              filled[y * 80 + x] = 1;
            }
          }
        }
      }
      let fillCount = 0;
      for (let k = 0; k < filled.length; k++) fillCount += filled[k];
      const fillRatio = fillCount / (58 * 58);
      if (fillRatio < 0.15) {
        failures.push(`${id}: fillRatio=${(fillRatio * 100).toFixed(1)}% < 15%`);
      }
    }
    expect(failures).toEqual([]);
  });

  test('QA Gate D: A4 paper models have zero fake colored/white face copy and tshirt uses 15x15cm square paper', () => {
    const forbidden = /有色面|白色面|白面|彩面|有色船|白色船/;
    const issues: string[] = [];

    for (const id of ORIGAMI_MODEL_ORDER) {
      const m = ORIGAMI_MODELS[id];
      const isA4 = m.paperFormat !== 'square' || m.prepPill.includes('A4');
      if (!isA4) continue;

      if (forbidden.test(m.prepPill)) {
        issues.push(`${id} prepPill: ${m.prepPill}`);
      }
      m.steps.forEach((st, idx) => {
        const fields = [
          st.actionTitle,
          st.prompt,
          st.introPill,
          st.mnemonic,
          st.whyCard,
        ];
        for (const text of fields) {
          if (forbidden.test(text)) {
            issues.push(`${id} S${idx + 1}: ${text}`);
          }
        }
      });
    }

    expect(issues).toEqual([]);
    expect(ORIGAMI_MODELS.tshirt.paperFormat).toBe('square');
    expect(ORIGAMI_MODELS.tshirt.prepPill).toContain('15×15 cm 色紙');
  });
});
