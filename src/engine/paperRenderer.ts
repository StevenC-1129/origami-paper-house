import {
  Vec3,
  CameraState,
  rotateCamera,
  projectPoint,
  faceNormal,
  dot,
  norm,
} from './math3d';
import type { PaperScene, PaperFace, CreaseOverlay } from './craneGeometry';

export type PaperViewMode = 'guide' | 'full' | 'target';

export interface RenderOptions {
  paperHex: string;
  camera: CameraState;
  size: number;
  viewMode: PaperViewMode;
  showShadow?: boolean;
  hideGuides?: boolean;
}

export function getVisibleGuideCount(
  scene: PaperScene,
  viewMode: PaperViewMode = 'guide',
  hideGuides = false
): number {
  if (viewMode === 'target' || hideGuides) return 0;
  const overlayAlpha = scene.arrowOpacity ?? 1;
  if (overlayAlpha <= 0.02) return 0;
  const activeCreases = scene.creases.filter(
    (c) => c.kind === 'valley' || c.kind === 'mountain'
  ).length;
  const extra =
    viewMode === 'guide' ? scene.arrows.length + scene.targets.length : 0;
  return activeCreases + extra;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeColor(rgb: [number, number, number], factor: number, mixWashi = 0): string {
  // Desaturate non-active panels toward warm cream-taupe paper tone (NOT cold grey!)
  const gr = 224;
  const gg = 212;
  const gb = 194;
  const r = Math.round(Math.max(0, Math.min(255, rgb[0] * factor * (1 - mixWashi) + gr * mixWashi)));
  const g = Math.round(Math.max(0, Math.min(255, rgb[1] * factor * (1 - mixWashi) + gg * mixWashi)));
  const b = Math.round(Math.max(0, Math.min(255, rgb[2] * factor * (1 - mixWashi) + gb * mixWashi)));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCurvedArrow(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  color: string,
  width: number,
  bothEnds = false
): void {
  if (pts.length < 3) return;
  const drawHead = (tip: { x: number; y: number }, prev: { x: number; y: number }) => {
    const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const headLen = 10;
    const headW = 5.6;
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(headLen * 0.48, 0);
    ctx.lineTo(-headLen * 0.68, -headW);
    ctx.lineTo(-headLen * 0.42, 0);
    ctx.lineTo(-headLen * 0.68, headW);
    ctx.closePath();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#3B281E';
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  // Warm white halo
  tracePath();
  ctx.strokeStyle = '#FFFDF7';
  ctx.lineWidth = width + 3.0;
  ctx.stroke();

  // Crisp walnut rim (non-occluding slim vector style)
  tracePath();
  ctx.strokeStyle = '#3B281E';
  ctx.lineWidth = width + 1.3;
  ctx.stroke();

  // Warm honey-gold core
  tracePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();

  drawHead(pts[pts.length - 1], pts[pts.length - 2]);
  if (bothEnds) {
    drawHead(pts[0], pts[1]);
  }
}

function drawCrease(
  ctx: CanvasRenderingContext2D,
  c: CreaseOverlay,
  cam: CameraState,
  size: number
): void {
  const p1 = projectPoint(c.from, cam, size);
  const p2 = projectPoint(c.to, cam, size);
  ctx.save();
  ctx.lineCap = 'round';
  if (c.kind === 'valley') {
    // 谷折（向內折）：霧藍 #4F759B 虛線 (6 5)
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#4F759B';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else if (c.kind === 'mountain') {
    // 山折（向外折）：點劃線 (8 4 2 4) 深陶紅 #C4532E
    ctx.setLineDash([8, 4, 2, 4]);
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#C4532E';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else {
    // 既有折痕：淡暖褐 #B9A692 細實線
    ctx.strokeStyle = 'rgba(185, 166, 146, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFoldBadge(
  ctx: CanvasRenderingContext2D,
  pt: { x: number; y: number },
  kind: 'valley' | 'mountain',
  label: string
): void {
  const fill = kind === 'valley' ? '#4F759B' : '#C4532E';
  const bw = 20;
  const bh = 18;
  const r = 6;
  const x = pt.x - bw / 2;
  const y = pt.y - bh / 2;

  ctx.save();
  drawRoundedRect(ctx, x, y, bw, bh, r);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFFDF9';
  ctx.stroke();

  drawRoundedRect(ctx, x, y, bw, bh, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#FFFDF9';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 12px system-ui, -apple-system, "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pt.x, pt.y + 0.5);
  ctx.restore();
}

export function computeFaceSortKey(
  face: PaperFace,
  camera: CameraState,
  sortByLayer = false
): number {
  const camVerts: Vec3[] = face.verts.map((v) => rotateCamera(v, camera.yaw, camera.pitch));
  const avgZ = camVerts.reduce((acc, v) => acc + v[2], 0) / camVerts.length;
  const worldZInCam = rotateCamera([0, 0, 1], camera.yaw, camera.pitch)[2];
  if (sortByLayer) {
    const layerSign = worldZInCam >= 0 ? 1 : -1;
    return face.layer * layerSign * 100 + avgZ;
  }
  return avgZ + face.layer * 0.038 * worldZInCam;
}

type Pt2 = { x: number; y: number };

export interface SortedFaceItem {
  face: PaperFace;
  camVerts: Vec3[];
  screenVerts: Pt2[];
  nCam: Vec3;
  sortKey: number;
}

function polySignedArea2D(poly: Pt2[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    area += p.x * q.y - q.x * p.y;
  }
  return area * 0.5;
}

function clipConvex2D(subject: Pt2[], clip: Pt2[]): Pt2[] {
  const clipPoly = polySignedArea2D(clip) < 0 ? [...clip].reverse() : clip;
  let output = subject;
  for (let i = 0; i < clipPoly.length; i++) {
    const A = clipPoly[i];
    const B = clipPoly[(i + 1) % clipPoly.length];
    const dx1 = B.x - A.x;
    const dy1 = B.y - A.y;
    const input = output;
    output = [];
    if (input.length === 0) break;
    const crossAB = (P: Pt2) => dx1 * (P.y - A.y) - dy1 * (P.x - A.x);
    const intersect = (S: Pt2, E: Pt2): Pt2 => {
      const cS = crossAB(S);
      const cE = crossAB(E);
      const denom = cS - cE;
      if (Math.abs(denom) < 1e-9) return S;
      const t = cS / denom;
      return { x: S.x + t * (E.x - S.x), y: S.y + t * (E.y - S.y) };
    };
    let S = input[input.length - 1];
    let inS = crossAB(S) >= -1e-6;
    for (const E of input) {
      const inE = crossAB(E) >= -1e-6;
      if (inE) {
        if (!inS) output.push(intersect(S, E));
        output.push(E);
      } else if (inS) {
        output.push(intersect(S, E));
      }
      S = E;
      inS = inE;
    }
  }
  return output;
}

function planeCamZAtPoint(
  camVerts: Vec3[],
  nCam: Vec3,
  px: number,
  py: number,
  size: number,
  camera: CameraState,
  projection: 'perspective' | 'ortho',
  orthoParams?: { cx0: number; cy0: number; scale: number; half: number }
): number | null {
  const v0 = camVerts[0];
  if (projection === 'ortho' && orthoParams) {
    if (Math.abs(nCam[2]) < 1e-5) return null;
    const rx = (px - orthoParams.half) / orthoParams.scale + orthoParams.cx0;
    const ry = -(py - orthoParams.half) / orthoParams.scale - orthoParams.cy0;
    return v0[2] - (nCam[0] * (rx - v0[0]) + nCam[1] * (ry - v0[1])) / nCam[2];
  }
  const focal = 6.2;
  const unit = size * 0.285 * camera.zoom;
  const dir: Vec3 = [(px - size * 0.5) / unit, (size * 0.5 - py) / unit, -focal];
  const denom = dot(nCam, dir);
  if (Math.abs(denom) < 1e-5) return null;
  const t = dot(nCam, [v0[0], v0[1], v0[2] - focal]) / denom;
  if (t <= 0) return null;
  return focal - t * focal;
}

export function sortFacesForCamera(
  faces: PaperFace[],
  camera: CameraState,
  size: number,
  sortByLayer = false,
  projection: 'perspective' | 'ortho' = 'perspective',
  orthoParams?: { cx0: number; cy0: number; scale: number; half: number }
): SortedFaceItem[] {
  const worldZInCam = rotateCamera([0, 0, 1], camera.yaw, camera.pitch)[2];
  const layerSign = worldZInCam >= 0 ? 1 : -1;

  const items = faces.map((face) => {
    const camVerts: Vec3[] = face.verts.map((v) => rotateCamera(v, camera.yaw, camera.pitch));
    const screenVerts: Pt2[] =
      projection === 'ortho' && orthoParams
        ? camVerts.map((r) => ({
            x: orthoParams.half + (r[0] - orthoParams.cx0) * orthoParams.scale,
            y: orthoParams.half + (-r[1] - orthoParams.cy0) * orthoParams.scale,
          }))
        : face.verts.map((v) => {
            const p = projectPoint(v, camera, size);
            return { x: p.x, y: p.y };
          });
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of screenVerts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const nCam = faceNormal(camVerts);
    const sortKey = computeFaceSortKey(face, camera, sortByLayer);
    return {
      face,
      camVerts,
      screenVerts,
      nCam,
      sortKey,
      bbox: [minX, maxX, minY, maxY] as const,
      areaAbs: Math.abs(polySignedArea2D(screenVerts)),
    };
  });

  const n = items.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Int32Array(n);
  const coplanarTol = 0.008;

  for (let i = 0; i < n; i++) {
    const A = items[i];
    if (A.areaAbs < 0.5 || A.screenVerts.length < 3) continue;
    for (let j = i + 1; j < n; j++) {
      const B = items[j];
      if (B.areaAbs < 0.5 || B.screenVerts.length < 3) continue;
      if (
        A.bbox[1] <= B.bbox[0] + 0.5 ||
        B.bbox[1] <= A.bbox[0] + 0.5 ||
        A.bbox[3] <= B.bbox[2] + 0.5 ||
        B.bbox[3] <= A.bbox[2] + 0.5
      ) {
        continue;
      }
      const inter = clipConvex2D(A.screenVerts, B.screenVerts);
      if (inter.length < 3 || Math.abs(polySignedArea2D(inter)) < 1.0) continue;
      let cx = 0;
      let cy = 0;
      for (const p of inter) {
        cx += p.x;
        cy += p.y;
      }
      cx /= inter.length;
      cy /= inter.length;

      const zA = planeCamZAtPoint(A.camVerts, A.nCam, cx, cy, size, camera, projection, orthoParams);
      const zB = planeCamZAtPoint(B.camVerts, B.nCam, cx, cy, size, camera, projection, orthoParams);
      if (zA === null || zB === null) continue;

      const dz = zA - zB;
      let aAfterB: boolean;
      if (Math.abs(dz) > coplanarTol) {
        aAfterB = dz > 0;
      } else if (A.face.layer !== B.face.layer) {
        aAfterB = (A.face.layer - B.face.layer) * layerSign > 0;
      } else if (Math.abs(dz) > 1e-5) {
        aAfterB = dz > 0;
      } else {
        aAfterB = A.sortKey > B.sortKey;
      }

      if (aAfterB) {
        adj[j].push(i);
        indeg[i]++;
      } else {
        adj[i].push(j);
        indeg[j]++;
      }
    }
  }

  const done = new Uint8Array(n);
  const out: SortedFaceItem[] = [];
  for (let step = 0; step < n; step++) {
    let pick = -1;
    let bestKey = Infinity;
    for (let i = 0; i < n; i++) {
      if (!done[i] && indeg[i] === 0 && items[i].sortKey < bestKey) {
        bestKey = items[i].sortKey;
        pick = i;
      }
    }
    if (pick === -1) {
      for (let i = 0; i < n; i++) {
        if (!done[i] && items[i].sortKey < bestKey) {
          bestKey = items[i].sortKey;
          pick = i;
        }
      }
    }
    done[pick] = 1;
    const chosen = items[pick];
    out.push({
      face: chosen.face,
      camVerts: chosen.camVerts,
      screenVerts: chosen.screenVerts,
      nCam: chosen.nCam,
      sortKey: chosen.sortKey,
    });
    for (const nxt of adj[pick]) {
      indeg[nxt]--;
    }
  }

  return out;
}

export function renderPaperScene(
  ctx: CanvasRenderingContext2D,
  scene: PaperScene,
  opts: RenderOptions
): void {
  const { paperHex, camera, size, viewMode, showShadow = true } = opts;
  ctx.clearRect(0, 0, size, size);

  // Soft warm-brown paper shadow grounded beneath the floating origami
  if (showShadow) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.84,
      size * 0.02,
      size * 0.5,
      size * 0.84,
      size * 0.28
    );
    grad.addColorStop(0, 'rgba(120, 82, 48, 0.16)');
    grad.addColorStop(1, 'rgba(120, 82, 48, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.84, size * 0.27, size * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const coloredRgb = hexToRgb(paperHex);
  // Warm washi cream white underside (#FFF8EC)
  const whiteRgb: [number, number, number] = [255, 248, 236];
  const lightDir = norm([-0.36, 0.58, 0.74]);

  const worldZInCam = rotateCamera([0, 0, 1], camera.yaw, camera.pitch)[2];
  const sortByLayer = Boolean(scene.sortByLayer);

  const projectedFaces = sortFacesForCamera(
    scene.faces,
    camera,
    size,
    sortByLayer,
    'perspective'
  );

  const hasActive = viewMode === 'guide' && scene.faces.some((f) => f.active);

  for (const item of projectedFaces) {
    const { face, screenVerts, nCam } = item;
    if (screenVerts.length < 3) continue;

    const frontFacing = nCam[2] >= 0;
    const frontIsColored = face.frontIsColored !== false;
    let isColored = frontFacing ? frontIsColored : !frontIsColored;
    if (face.doubleSidedColor === 'colored') isColored = true;
    if (face.doubleSidedColor === 'white') isColored = false;

    const faceColorRgb = face.customHex ? hexToRgb(face.customHex) : coloredRgb;
    const absN: Vec3 = [nCam[0], nCam[1], Math.abs(nCam[2])];
    const lambert = Math.max(0, dot(absN, lightDir));
    const shade =
      isColored
        ? 0.88 + lambert * 0.16
        : 0.94 + lambert * 0.08;
    const activeLift = hasActive && face.active ? 1.07 : 1;
    // Step stationary faces gently back into warm washi tone so moving flaps stand out unmistakably
    const mixWashi = hasActive && !face.active ? 0.14 : 0;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(screenVerts[0].x, screenVerts[0].y);
    for (let i = 1; i < screenVerts.length; i++) {
      ctx.lineTo(screenVerts[i].x, screenVerts[i].y);
    }
    ctx.closePath();

    ctx.fillStyle = shadeColor(
      isColored ? faceColorRgb : whiteRgb,
      shade * activeLift,
      mixWashi
    );
    ctx.fill();

    // Soft walnut-brown edge strokes (#3B281E, never pure black)
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (viewMode === 'guide' && face.active) {
      ctx.strokeStyle = '#3B281E';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.8)';
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Optional 3D facial decorations (e.g., Little Fox eyes & nose in #3B281E)
  if (scene.decorations && scene.decorations.length > 0 && worldZInCam > 0.05) {
    for (const dec of scene.decorations) {
      if (dec.kind === 'dot') {
        const c = projectPoint(dec.center, camera, size);
        const rPx = Math.max(2, dec.radius * size * 0.285 * camera.zoom * c.scale);
        ctx.save();
        ctx.fillStyle = dec.fill;
        ctx.beginPath();
        ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (dec.kind === 'poly') {
        const pts = dec.verts.map((v) => projectPoint(v, camera, size));
        if (pts.length >= 3) {
          ctx.save();
          ctx.fillStyle = dec.fill;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  // Overlays for Guide & Full views (hidden in Target preview or ?hideGuides=1)
  if (viewMode !== 'target' && !opts.hideGuides) {
    const overlayAlpha = scene.arrowOpacity ?? 1;

    // Subtle fold-history reference lines stay visible (except in Full view)
    if (viewMode !== 'full') {
      for (const c of scene.creases) {
        if (c.kind === 'reference') {
          drawCrease(ctx, c, camera, size);
        }
      }
    }

    // Active construction creases (valley/mountain) fade cleanly to 0 over t ∈ [0.85, 1.0]
    if (overlayAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = overlayAlpha;
      for (const c of scene.creases) {
        if (c.kind === 'valley' || c.kind === 'mountain') {
          drawCrease(ctx, c, camera, size);
        }
      }
      ctx.restore();
    }

    if (viewMode === 'guide' && overlayAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = overlayAlpha;

      // Soft Yoshizawa-Randlett valley-blue dashed target landing outline
      for (const tg of scene.targets) {
        const pts = tg.verts.map((v) => projectPoint(v, camera, size));
        if (pts.length < 3) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(79, 117, 155, 0.14)';
        ctx.fill();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = '#4F759B';
        ctx.lineWidth = 2.3;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Slim non-occluding vector trajectory arc + honey-gold curved arrow (#F2B84B)
      for (const ar of scene.arrows) {
        const pathPts = ar.path.map((v) => projectPoint(v, camera, size));
        if (pathPts.length >= 2) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(180, 92, 48, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pathPts[0].x, pathPts[0].y);
          for (let i = 1; i < pathPts.length; i++) ctx.lineTo(pathPts[i].x, pathPts[i].y);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = '#3B281E';
          ctx.strokeStyle = '#FFFDF7';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(pathPts[0].x, pathPts[0].y, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (ar.kind === 'fold') {
            const endPt = pathPts[pathPts.length - 1];
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 4.4, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFDF7';
            ctx.lineWidth = 3.2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 4.4, 0, Math.PI * 2);
            ctx.strokeStyle = '#4F759B';
            ctx.lineWidth = 1.8;
            ctx.stroke();
          }
          ctx.restore();
        }

        const curvePts = ar.arrowCurve.map((v) => projectPoint(v, camera, size));
        drawCurvedArrow(
          ctx,
          curvePts,
          '#F2B84B',
          2.6,
          ar.kind === 'flip'
        );
      }

      // Inline 山 / 谷 capsule badges drawn after creases & arrows so labels stay crisp
      const hasExplicitLabels = scene.creases.some(
        (c) => (c.kind === 'valley' || c.kind === 'mountain') && Boolean(c.label)
      );
      if (hasExplicitLabels) {
        for (const c of scene.creases) {
          if ((c.kind !== 'valley' && c.kind !== 'mountain') || !c.label) continue;
          const p1 = projectPoint(c.from, camera, size);
          const p2 = projectPoint(c.to, camera, size);
          if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 8) continue;
          const tPos = c.labelT ?? 0.5;
          drawFoldBadge(
            ctx,
            { x: p1.x + (p2.x - p1.x) * tPos, y: p1.y + (p2.y - p1.y) * tPos },
            c.kind,
            c.label
          );
        }
      } else {
        const candidates = scene.creases
          .filter((c): c is CreaseOverlay & { kind: 'valley' | 'mountain' } =>
            c.kind === 'valley' || c.kind === 'mountain'
          )
          .map((c) => {
            const p1 = projectPoint(c.from, camera, size);
            const p2 = projectPoint(c.to, camera, size);
            const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            const tPos = c.labelT ?? 0.5;
            return {
              kind: c.kind,
              label: c.kind === 'valley' ? '谷' : '山',
              len,
              pt: { x: p1.x + (p2.x - p1.x) * tPos, y: p1.y + (p2.y - p1.y) * tPos },
            };
          })
          .filter((item) => item.len >= 26)
          .sort((a, b) => b.len - a.len);

        const picked: typeof candidates = [];
        for (const item of candidates) {
          if (picked.length === 0) {
            picked.push(item);
            break;
          }
        }
        if (picked.length === 1) {
          const secondDiff = candidates.find(
            (item) =>
              item.kind !== picked[0].kind &&
              Math.hypot(item.pt.x - picked[0].pt.x, item.pt.y - picked[0].pt.y) >= 26
          );
          const secondAny = candidates.find(
            (item) =>
              item !== picked[0] &&
              Math.hypot(item.pt.x - picked[0].pt.x, item.pt.y - picked[0].pt.y) >= 26
          );
          const second = secondDiff || secondAny;
          if (second) picked.push(second);
        }
        for (const item of picked) {
          drawFoldBadge(ctx, item.pt, item.kind, item.label);
        }
      }

      ctx.restore();
    }
  }
}

export function renderStepDiagram2D(
  ctx: CanvasRenderingContext2D,
  scene: PaperScene,
  opts: { paperHex: string; size: number }
): void {
  const { paperHex, size } = opts;
  ctx.clearRect(0, 0, size, size);

  const cam: CameraState =
    Math.abs(scene.defaultCamera.yaw) > 0.48
      ? { yaw: scene.defaultCamera.yaw, pitch: scene.defaultCamera.pitch, zoom: 1 }
      : { yaw: 0, pitch: 0, zoom: 1 };

  const orthoRot = (v: Vec3): { x: number; y: number; z: number } => {
    const r = rotateCamera(v, cam.yaw, cam.pitch);
    return { x: r[0], y: -r[1], z: r[2] };
  };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const expand = (v: Vec3) => {
    const p = orthoRot(v);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  };

  for (const f of scene.faces) {
    for (const v of f.verts) expand(v);
  }
  for (const c of scene.creases) {
    expand(c.from);
    expand(c.to);
  }
  for (const ar of scene.arrows) {
    for (const v of ar.arrowCurve) expand(v);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const targetSpan = size * 0.72;
  const scale = targetSpan / Math.max(spanX, spanY);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const half = size * 0.5;

  const toPx = (v: Vec3): { x: number; y: number } => {
    const p = orthoRot(v);
    return {
      x: half + (p.x - cx) * scale,
      y: half + (p.y - cy) * scale,
    };
  };

  const sortByLayer = Boolean(scene.sortByLayer);
  const sortedFaces = sortFacesForCamera(
    scene.faces,
    cam,
    size,
    sortByLayer,
    'ortho',
    { cx0: cx, cy0: cy, scale, half }
  );

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const { face, nCam } of sortedFaces) {
    if (face.verts.length < 3) continue;
    const frontFacing = nCam[2] >= 0;
    const frontIsColored = face.frontIsColored !== false;
    let isColored = frontFacing ? frontIsColored : !frontIsColored;
    if (face.doubleSidedColor === 'colored') isColored = true;
    if (face.doubleSidedColor === 'white') isColored = false;

    const pts = face.verts.map(toPx);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();

    ctx.fillStyle = isColored ? face.customHex || paperHex : '#FFF8EC';
    ctx.fill();
    ctx.strokeStyle = '#3B281E';
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }

  for (const c of scene.creases) {
    const p1 = toPx(c.from);
    const p2 = toPx(c.to);
    ctx.save();
    ctx.lineCap = 'round';
    if (c.kind === 'valley') {
      ctx.setLineDash([4.2, 3.5]);
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = '#4F759B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    } else if (c.kind === 'mountain') {
      ctx.setLineDash([5.6, 2.8, 1.4, 2.8]);
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = '#C4532E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(185, 166, 146, 0.78)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const ar of scene.arrows) {
    const pts = ar.arrowCurve.map(toPx);
    if (pts.length < 2) continue;

    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    trace();
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    trace();
    ctx.strokeStyle = '#3B281E';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    trace();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const drawMiniHead = (tip: { x: number; y: number }, prev: { x: number; y: number }) => {
      const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      const headLen = 5.5;
      const headW = 3.2;
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(headLen * 0.45, 0);
      ctx.lineTo(-headLen * 0.65, -headW);
      ctx.lineTo(-headLen * 0.4, 0);
      ctx.lineTo(-headLen * 0.65, headW);
      ctx.closePath();
      ctx.strokeStyle = '#3B281E';
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.fillStyle = '#F2B84B';
      ctx.fill();
      ctx.restore();
    };

    drawMiniHead(pts[pts.length - 1], pts[pts.length - 2]);
    if (ar.kind === 'flip') {
      drawMiniHead(pts[0], pts[1]);
    }
    ctx.restore();
  }

  ctx.restore();
}
