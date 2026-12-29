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
    const headLen = width * 3.1;
    const headW = width * 1.9;
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(headLen * 0.45, 0);
    ctx.lineTo(-headLen * 0.72, -headW);
    ctx.lineTo(-headLen * 0.48, 0);
    ctx.lineTo(-headLen * 0.72, headW);
    ctx.closePath();
    ctx.lineWidth = 4.6;
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#B54A24';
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
  ctx.lineWidth = width + 5.2;
  ctx.stroke();

  // Warm terracotta-brown ink border
  tracePath();
  ctx.strokeStyle = '#B54A24';
  ctx.lineWidth = width + 2.2;
  ctx.stroke();

  // Honey-yellow core (#F2B84B per Plan A Light origamiSemantics)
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
    // 谷折（向自己對折）：霧藍 #4F759B 虛線 (6 5)
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#4F759B';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else if (c.kind === 'mountain') {
    // 山折（向外翻折）：深陶紅 #C4532E 點劃線 (8 4 2 4)
    ctx.setLineDash([8, 4, 2, 4]);
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#C4532E';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else {
    // 既有折痕：淡暖褐 #B9A692 細實線
    ctx.strokeStyle = 'rgba(185, 166, 146, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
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
  const layerSign = worldZInCam >= 0 ? 1 : -1;

  const projectedFaces = scene.faces.map((face: PaperFace) => {
    const camVerts: Vec3[] = face.verts.map((v) => rotateCamera(v, camera.yaw, camera.pitch));
    const screenVerts = face.verts.map((v) => projectPoint(v, camera, size));
    const avgZ = camVerts.reduce((acc, v) => acc + v[2], 0) / camVerts.length;
    const nCam = faceNormal(camVerts);
    return {
      face,
      screenVerts,
      avgZ,
      sortKey: sortByLayer
        ? face.layer * layerSign * 100 + avgZ
        : avgZ + face.layer * 0.038 * worldZInCam,
      nCam,
    };
  });

  projectedFaces.sort((a, b) => a.sortKey - b.sortKey);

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

  // Overlays for Guide & Full views (hidden in Target preview so learner sees clean finished piece)
  if (viewMode !== 'target') {
    for (const c of scene.creases) {
      if (viewMode === 'full' && c.kind === 'reference') continue;
      drawCrease(ctx, c, camera, size);
    }

    const overlayAlpha = scene.arrowOpacity ?? 1;
    if (viewMode === 'guide' && overlayAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = overlayAlpha;

      // Soft slate-blue dashed target landing outline matching Plan A valley semantics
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

      // Warm terracotta dashed trajectory arc + honey-yellow (#F2B84B) 3D curved fold arrow
      for (const ar of scene.arrows) {
        const pathPts = ar.path.map((v) => projectPoint(v, camera, size));
        if (pathPts.length >= 2) {
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = '#E06D43';
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pathPts[0].x, pathPts[0].y);
          for (let i = 1; i < pathPts.length; i++) ctx.lineTo(pathPts[i].x, pathPts[i].y);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = '#E06D43';
          ctx.strokeStyle = '#FFFDF7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pathPts[0].x, pathPts[0].y, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (ar.kind === 'fold') {
            const endPt = pathPts[pathPts.length - 1];
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 5.2, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFDF7';
            ctx.lineWidth = 4.0;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 5.2, 0, Math.PI * 2);
            ctx.strokeStyle = '#4F759B';
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
          ctx.restore();
        }

        const curvePts = ar.arrowCurve.map((v) => projectPoint(v, camera, size));
        drawCurvedArrow(
          ctx,
          curvePts,
          '#F2B84B',
          4.5,
          ar.kind === 'flip'
        );
      }

      ctx.restore();
    }
  }
}
