import { COURTYARD_GRID_COLS, COURTYARD_GRID_ROWS } from '../data/courtyardCatalog';
import {
  drawDiamond,
  drawIsoBox,
  getTileElevation,
  isoToScreen,
  PORTAL_TILE,
  roundRect,
  TILE_H,
  TILE_W,
  UPPER_TERRACE_ELEV,
  type RenderSceneParams,
} from './isoMath';
import { drawIllustratedSage, drawStructure, drawTraveler } from './isoSprites';
import type { WeatherMode } from '../types/world';

export {
  assignSagePositions,
  buildScenicPathTiles,
  getDefaultOrigin,
  isoToScreen,
  PORTAL_TILE,
  screenToIso,
  type IsoFloatingText,
  type IsoRipple,
  type RenderSceneParams,
  type SageActor,
  type TravelerActor,
} from './isoMath';

// Cached procedural Xuan-paper / aged silk grain pattern
let cachedPaperPattern: CanvasPattern | null = null;
function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedPaperPattern) return cachedPaperPattern;
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = 256;
  off.height = 256;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const img = octx.createImageData(256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 28;
    const base = 128 + n;
    d[i] = base;
    d[i + 1] = base - 3;
    d[i + 2] = base - 9;
    d[i + 3] = 22;
  }
  octx.putImageData(img, 0, 0);

  // Subtle horizontal silk weave fibers
  octx.strokeStyle = 'rgba(110, 92, 66, 0.08)';
  octx.lineWidth = 0.6;
  for (let y = 0; y < 256; y += 7) {
    octx.beginPath();
    octx.moveTo(0, y);
    octx.lineTo(256, y);
    octx.stroke();
  }

  cachedPaperPattern = ctx.createPattern(off, 'repeat');
  return cachedPaperPattern;
}

interface PaletteSpec {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  orbCore: string;
  orbHalo: string;
  farMountain: string;
  midMountain: string;
  nearMountain: string;
  mistColor: string;
  groundA: string;
  groundB: string;
  terraceA: string;
  terraceB: string;
  pathA: string;
  pathB: string;
  wallLeft: string;
  wallRight: string;
  paperOverlayAlpha: number;
  inkSealMode: 'dark' | 'light';
}

const PALETTES: Record<WeatherMode, PaletteSpec> = {
  // 晓雾 · 宋画青绿宣纸（默认）
  mist: {
    skyTop: '#dfd3ba',
    skyMid: '#cbc8b9',
    skyBot: '#8b9c97',
    orbCore: 'rgba(248, 232, 198, 0.85)',
    orbHalo: 'rgba(220, 198, 152, 0.34)',
    farMountain: 'rgba(122, 146, 142, 0.56)',
    midMountain: 'rgba(72, 104, 100, 0.66)',
    nearMountain: 'rgba(42, 66, 66, 0.72)',
    mistColor: 'rgba(242, 236, 222, 0.42)',
    groundA: '#5f725f',
    groundB: '#566856',
    terraceA: '#6c7c69',
    terraceB: '#61715f',
    pathA: '#b4aa97',
    pathB: '#a69c89',
    wallLeft: '#d5cbb7',
    wallRight: '#ebe2d0',
    paperOverlayAlpha: 0.42,
    inkSealMode: 'dark',
  },
  // 晴岚 · 明画金碧晴山
  clear: {
    skyTop: '#eadbb8',
    skyMid: '#ddcca2',
    skyBot: '#9ca894',
    orbCore: 'rgba(255, 240, 198, 0.92)',
    orbHalo: 'rgba(232, 198, 122, 0.42)',
    farMountain: 'rgba(104, 134, 118, 0.5)',
    midMountain: 'rgba(62, 98, 86, 0.65)',
    nearMountain: 'rgba(38, 66, 56, 0.72)',
    mistColor: 'rgba(248, 238, 212, 0.28)',
    groundA: '#687e5d',
    groundB: '#5e7454',
    terraceA: '#788b68',
    terraceB: '#6c7f5d',
    pathA: '#c2b69e',
    pathB: '#b4a890',
    wallLeft: '#dfd4be',
    wallRight: '#f2ead8',
    paperOverlayAlpha: 0.35,
    inkSealMode: 'dark',
  },
  // 暮雨 · 水墨烟雨江南
  rain: {
    skyTop: '#26343e',
    skyMid: '#1f2d36',
    skyBot: '#131d24',
    orbCore: 'rgba(170, 198, 204, 0.28)',
    orbHalo: 'rgba(106, 148, 156, 0.14)',
    farMountain: 'rgba(42, 60, 68, 0.62)',
    midMountain: 'rgba(28, 42, 50, 0.74)',
    nearMountain: 'rgba(18, 29, 36, 0.85)',
    mistColor: 'rgba(150, 178, 184, 0.18)',
    groundA: '#2a3c3a',
    groundB: '#253533',
    terraceA: '#324644',
    terraceB: '#2c3e3c',
    pathA: '#4a5559',
    pathB: '#414c50',
    wallLeft: '#7e8382',
    wallRight: '#969a96',
    paperOverlayAlpha: 0.25,
    inkSealMode: 'light',
  },
  // 雪夜 · 寒江雪月
  snow: {
    skyTop: '#182332',
    skyMid: '#1e2c3d',
    skyBot: '#0f1622',
    orbCore: 'rgba(244, 240, 228, 0.86)',
    orbHalo: 'rgba(176, 196, 222, 0.28)',
    farMountain: 'rgba(54, 70, 88, 0.6)',
    midMountain: 'rgba(34, 48, 64, 0.76)',
    nearMountain: 'rgba(20, 30, 42, 0.88)',
    mistColor: 'rgba(218, 226, 236, 0.16)',
    groundA: '#5f6f7f',
    groundB: '#556474',
    terraceA: '#708090',
    terraceB: '#647484',
    pathA: '#8b95a0',
    pathB: '#7f8994',
    wallLeft: '#9ba2ab',
    wallRight: '#b8bec6',
    paperOverlayAlpha: 0.22,
    inkSealMode: 'light',
  },
};

function drawLayer0SkyAndFarPeaks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  weather: WeatherMode,
  pal: PaletteSpec,
  px: number,
  py: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.54, pal.skyMid);
  sky.addColorStop(1, pal.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun / Moon orb with subtle soft brush halo
  const ox = w * 0.78 + px * 0.08;
  const oy = h * 0.2 + py * 0.06;
  const halo = ctx.createRadialGradient(ox, oy, 10, ox, oy, Math.min(w, h) * 0.34);
  halo.addColorStop(0, pal.orbHalo);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  if (weather !== 'rain') {
    ctx.beginPath();
    ctx.arc(ox, oy, 30, 0, Math.PI * 2);
    ctx.fillStyle = pal.orbCore;
    ctx.fill();
  }

  // Far sweeping mineral-green mountains (千里江山图 silhouette)
  const ox0 = px * 0.18;
  const oy0 = py * 0.14;
  ctx.beginPath();
  ctx.moveTo(-60, h);
  for (let x = -60; x <= w + 80; x += 28) {
    const mx = x - ox0;
    const ridge =
      h * 0.44 +
      oy0 -
      Math.pow(Math.abs(Math.sin(mx * 0.0028 + 0.4)), 0.8) * 92 -
      Math.cos(mx * 0.0055 + 1.2) * 30;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w + 80, h);
  ctx.closePath();
  ctx.fillStyle = pal.farMountain;
  ctx.fill();

  // Soaring distant tiny ink cranes (归鹤掠空)
  ctx.save();
  ctx.strokeStyle = weather === 'mist' || weather === 'clear' ? 'rgba(32, 36, 34, 0.52)' : 'rgba(220, 224, 220, 0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const bx = ((time * (14 + i * 2) + i * 26 + w * 0.22) % (w + 120)) - 60;
    const by = h * 0.22 + i * 9 + Math.sin(time * 1.3 + i) * 4 + oy0 * 0.5;
    const flap = Math.sin(time * 5.2 + i * 1.1) * 3.2;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by + flap);
    ctx.quadraticCurveTo(bx - 2, by - 2.5, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 2.5, bx + 6, by + flap);
    ctx.stroke();
  }
  ctx.restore();

  // Sunbeams on clear day
  if (weather === 'clear') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const bx = w * (0.3 + i * 0.22) + Math.sin(time * 0.2 + i) * 14 + ox0;
      const beam = ctx.createLinearGradient(bx + 140, 0, bx - 100, h);
      beam.addColorStop(0, 'rgba(255, 240, 190, 0.16)');
      beam.addColorStop(1, 'rgba(255, 240, 190, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx + 90, 0);
      ctx.lineTo(bx + 210, 0);
      ctx.lineTo(bx - 20, h);
      ctx.lineTo(bx - 130, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Drifting misty valley wash band
  const valleyMist = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.62);
  valleyMist.addColorStop(0, 'rgba(255,255,255,0)');
  valleyMist.addColorStop(0.5, pal.mistColor);
  valleyMist.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = valleyMist;
  ctx.fillRect(0, h * 0.34, w, h * 0.3);
}

function drawLayer1MidMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  pal: PaletteSpec,
  px: number,
  py: number
): void {
  const ox1 = px * 0.42;
  const oy1 = py * 0.32;

  ctx.beginPath();
  ctx.moveTo(-60, h);
  for (let x = -60; x <= w + 80; x += 26) {
    const mx = x - ox1;
    const ridge =
      h * 0.61 +
      oy1 -
      Math.pow(Math.abs(Math.sin(mx * 0.0036 + 1.8)), 0.72) * 86 -
      Math.cos(mx * 0.0074 - 0.7) * 24;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w + 80, h);
  ctx.closePath();
  ctx.fillStyle = pal.midMountain;
  ctx.fill();

  // Tiny distant cliffside pagoda silhouette on the far left peak (远山塔影)
  const pagX = w * 0.14 + ox1 * 0.8;
  const pagY = h * 0.47 + oy1 * 0.9;
  ctx.save();
  ctx.fillStyle = pal.nearMountain;
  ctx.globalAlpha = 0.7;
  for (let t = 0; t < 4; t++) {
    const tw = 16 - t * 2.5;
    const ty = pagY - t * 11;
    ctx.fillRect(pagX - tw * 0.36, ty - 8, tw * 0.72, 8);
    ctx.beginPath();
    ctx.moveTo(pagX - tw * 0.65, ty - 8);
    ctx.lineTo(pagX, ty - 13);
    ctx.lineTo(pagX + tw * 0.65, ty - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(pagX - 0.8, pagY - 56, 1.6, 12);
  ctx.restore();

  // Lower rolling cloud sea ribbon
  const drift = Math.sin(time * 0.28) * 30;
  const seaGrad = ctx.createLinearGradient(0, h * 0.66, 0, h);
  seaGrad.addColorStop(0, 'rgba(255,255,255,0)');
  seaGrad.addColorStop(0.45, pal.mistColor);
  seaGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(drift - 60, h * 0.64, w + 120, h * 0.36);
}

function drawFloatingMountainAndWaterfall(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  weather: WeatherMode,
  time: number
): void {
  const leftCorner = isoToScreen(-0.5, COURTYARD_GRID_ROWS - 0.5, originX, originY, zoom, 0);
  const bottomCorner = isoToScreen(
    COURTYARD_GRID_COLS - 0.5,
    COURTYARD_GRID_ROWS - 0.5,
    originX,
    originY,
    zoom,
    0
  );
  const rightCorner = isoToScreen(COURTYARD_GRID_COLS - 0.5, -0.5, originX, originY, zoom, 0);

  const slabDepth = 20 * zoom;
  const cliffDepth = 152 * zoom;

  // Faceted left ink-rock cliff (皴法山崖)
  const lGrad = ctx.createLinearGradient(0, leftCorner.sy, 0, bottomCorner.sy + cliffDepth);
  lGrad.addColorStop(0, weather === 'snow' ? '#586470' : '#434d4b');
  lGrad.addColorStop(0.48, weather === 'snow' ? '#2c3540' : '#263030');
  lGrad.addColorStop(1, 'rgba(18, 24, 24, 0)');
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx - 18 * zoom, bottomCorner.sy + cliffDepth);
  ctx.lineTo(bottomCorner.sx - 125 * zoom, bottomCorner.sy + cliffDepth * 0.7);
  ctx.lineTo(leftCorner.sx + 160 * zoom, leftCorner.sy + cliffDepth * 0.92);
  ctx.lineTo(leftCorner.sx + 56 * zoom, leftCorner.sy + cliffDepth * 0.58);
  ctx.lineTo(leftCorner.sx + 10 * zoom, leftCorner.sy + slabDepth + 42 * zoom);
  ctx.closePath();
  ctx.fillStyle = lGrad;
  ctx.fill();

  // Faceted right ink-rock cliff
  const rGrad = ctx.createLinearGradient(0, rightCorner.sy, 0, bottomCorner.sy + cliffDepth);
  rGrad.addColorStop(0, weather === 'snow' ? '#434f5c' : '#313a39');
  rGrad.addColorStop(0.5, weather === 'snow' ? '#1e2732' : '#1b2324');
  rGrad.addColorStop(1, 'rgba(12, 18, 20, 0)');
  ctx.beginPath();
  ctx.moveTo(rightCorner.sx, rightCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx - 18 * zoom, bottomCorner.sy + cliffDepth);
  ctx.lineTo(bottomCorner.sx + 128 * zoom, bottomCorner.sy + cliffDepth * 0.8);
  ctx.lineTo(rightCorner.sx - 96 * zoom, rightCorner.sy + cliffDepth * 0.92);
  ctx.lineTo(rightCorner.sx - 18 * zoom, rightCorner.sy + slabDepth + 48 * zoom);
  ctx.closePath();
  ctx.fillStyle = rGrad;
  ctx.fill();

  // Calligraphic axe-cut rock strokes (斧劈皴)
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 20, 20, 0.35)';
  ctx.lineWidth = 1.4 * zoom;
  for (let i = 0; i < 6; i++) {
    const t = 0.14 + i * 0.14;
    const rx = leftCorner.sx + (bottomCorner.sx - leftCorner.sx) * t;
    const ry = leftCorner.sy + (bottomCorner.sy - leftCorner.sy) * t + slabDepth + 8 * zoom;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 14 * zoom, ry + (36 + (i % 3) * 18) * zoom);
    ctx.stroke();
  }
  ctx.restore();

  // Cascading animated Waterfall (墨白飞瀑) pouring off the southeast face
  const wfT = 0.32;
  const wfX = bottomCorner.sx + (rightCorner.sx - bottomCorner.sx) * wfT;
  const wfY = bottomCorner.sy + (rightCorner.sy - bottomCorner.sy) * wfT + slabDepth - 4 * zoom;
  const wfW = 34 * zoom;
  const wfH = 128 * zoom;

  const wfGrad = ctx.createLinearGradient(wfX, wfY, wfX, wfY + wfH);
  wfGrad.addColorStop(0, 'rgba(220, 240, 238, 0.88)');
  wfGrad.addColorStop(0.5, 'rgba(176, 218, 220, 0.68)');
  wfGrad.addColorStop(1, 'rgba(225, 238, 238, 0)');
  ctx.fillStyle = wfGrad;
  ctx.beginPath();
  ctx.moveTo(wfX - wfW * 0.5, wfY);
  ctx.lineTo(wfX + wfW * 0.5, wfY - 12 * zoom);
  ctx.lineTo(wfX + wfW * 0.68, wfY + wfH);
  ctx.lineTo(wfX - wfW * 0.6, wfY + wfH);
  ctx.closePath();
  ctx.fill();

  // Falling white water foam streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 252, 250, 0.78)';
  ctx.lineWidth = 1.6 * zoom;
  for (let i = 0; i < 6; i++) {
    const sx = wfX - wfW * 0.38 + i * (wfW * 0.15);
    const offset = ((time * (64 + i * 11) + i * 27) % (wfH * 0.85));
    ctx.beginPath();
    ctx.moveTo(sx, wfY + offset - 6 * zoom);
    ctx.lineTo(sx, wfY + offset + 18 * zoom);
    ctx.stroke();
  }
  ctx.restore();

  // Swirling mist plume where waterfall disappears into clouds
  const plume = ctx.createRadialGradient(wfX, wfY + wfH * 0.85, 4 * zoom, wfX, wfY + wfH * 0.85, 62 * zoom);
  plume.addColorStop(0, 'rgba(242, 246, 244, 0.42)');
  plume.addColorStop(1, 'rgba(242, 246, 244, 0)');
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.ellipse(wfX, wfY + wfH * 0.85, 62 * zoom, 22 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  // Carved stone retaining edge slab (left)
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.closePath();
  ctx.fillStyle = weather === 'snow' ? '#707b87' : '#585c57';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Carved stone retaining edge slab (right)
  ctx.beginPath();
  ctx.moveTo(rightCorner.sx, rightCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(rightCorner.sx, rightCorner.sy + slabDepth);
  ctx.closePath();
  ctx.fillStyle = weather === 'snow' ? '#5a6570' : '#434743';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGroundAndTerrace(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  pal: PaletteSpec,
  pathTiles: Set<string>,
  hoveredTile: { x: number; y: number } | null,
  buildMode: boolean
): void {
  const tw = TILE_W * zoom;
  const th = TILE_H * zoom;

  // Draw lower tiles first (y >= 2), then upper terrace retaining wall + stairs, then upper terrace (y <= 1)
  for (let y = 0; y < COURTYARD_GRID_ROWS; y++) {
    for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
      if (y < 2) continue;
      const { sx, sy } = isoToScreen(x, y, originX, originY, zoom, 0);
      const isPath = pathTiles.has(`${x},${y}`);
      const checker = (x + y) % 2 === 0;
      const fill = isPath ? (checker ? pal.pathA : pal.pathB) : checker ? pal.groundA : pal.groundB;

      drawDiamond(ctx, sx, sy, tw - 0.5, th - 0.4);
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.strokeStyle = buildMode
        ? 'rgba(203, 168, 104, 0.28)'
        : isPath
          ? 'rgba(60, 52, 42, 0.16)'
          : 'rgba(28, 36, 30, 0.08)';
      ctx.lineWidth = buildMode ? 1 : 0.7;
      ctx.stroke();

      // Organic stepping flagstone detail on paths
      if (isPath) {
        drawDiamond(ctx, sx, sy, tw * 0.62, th * 0.62);
        ctx.strokeStyle = 'rgba(248, 240, 222, 0.18)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      if (hoveredTile && hoveredTile.x === x && hoveredTile.y === y) {
        drawDiamond(ctx, sx, sy, tw - 2, th - 2);
        ctx.fillStyle = buildMode ? 'rgba(218, 182, 108, 0.28)' : 'rgba(248, 238, 212, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#e5be72';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  }

  // Elevated northern sanctuary terrace retaining wall along y = 1.5
  const wallLeft = isoToScreen(-0.5, 1.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
  const wallRight = isoToScreen(COURTYARD_GRID_COLS - 0.5, 1.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
  const drop = UPPER_TERRACE_ELEV * zoom;

  ctx.beginPath();
  ctx.moveTo(wallLeft.sx, wallLeft.sy);
  ctx.lineTo(wallRight.sx, wallRight.sy);
  ctx.lineTo(wallRight.sx, wallRight.sy + drop);
  ctx.lineTo(wallLeft.sx, wallLeft.sy + drop);
  ctx.closePath();
  ctx.fillStyle = '#6c685e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Carved stone steps descending at x = 4 & x = 5
  for (let s = 0; s < 4; s++) {
    const t = s / 4;
    const stepElev = UPPER_TERRACE_ELEV * (1 - t);
    for (const sxIdx of [4, 5]) {
      const sp = isoToScreen(sxIdx, 1.55 + t * 0.45, originX, originY, zoom, stepElev);
      drawIsoBox(ctx, sp.sx, sp.sy, TILE_W * 0.92 * zoom, TILE_H * 0.34 * zoom, 5 * zoom, '#cbc2b0', '#8d8576', '#6e685c');
    }
  }

  // Elevated upper terrace tiles (y = 0..1)
  for (let y = 0; y <= 1; y++) {
    for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
      const { sx, sy } = isoToScreen(x, y, originX, originY, zoom, UPPER_TERRACE_ELEV);
      const isPath = pathTiles.has(`${x},${y}`);
      const checker = (x + y) % 2 === 0;
      const fill = isPath ? (checker ? pal.pathA : pal.pathB) : checker ? pal.terraceA : pal.terraceB;

      drawDiamond(ctx, sx, sy, tw - 0.5, th - 0.4);
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.strokeStyle = buildMode ? 'rgba(203, 168, 104, 0.32)' : 'rgba(248, 240, 222, 0.08)';
      ctx.lineWidth = buildMode ? 1 : 0.7;
      ctx.stroke();

      if (hoveredTile && hoveredTile.x === x && hoveredTile.y === y) {
        drawDiamond(ctx, sx, sy, tw - 2, th - 2);
        ctx.fillStyle = buildMode ? 'rgba(218, 182, 108, 0.28)' : 'rgba(248, 238, 212, 0.2)';
        ctx.fill();
        ctx.strokeStyle = '#e5be72';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  }
}

function drawBackWallsAndPortal(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  time: number,
  pal: PaletteSpec,
  hoveredPortal: boolean
): void {
  const baseWallH = 42 * zoom;

  // Northeast wall (along y = 0, sitting on upper terrace)
  for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
    const p0 = isoToScreen(x - 0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
    const p1 = isoToScreen(x + 0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
    // Huizhou stepped horse-head gable wall (徽派马头墙)
    const wallH = x === 0 || x === 4 || x === 9 ? baseWallH + 16 * zoom : baseWallH;

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - wallH);
    ctx.lineTo(p0.sx, p0.sy - wallH);
    ctx.closePath();
    ctx.fillStyle = pal.wallRight;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 38, 30, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Base granite plinth
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - 7 * zoom);
    ctx.lineTo(p0.sx, p0.sy - 7 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#5c5e5a';
    ctx.fill();

    // Dark tile coping
    ctx.beginPath();
    ctx.moveTo(p0.sx - 2 * zoom, p0.sy - wallH + 1 * zoom);
    ctx.lineTo(p1.sx + 2 * zoom, p1.sy - wallH - 1 * zoom);
    ctx.lineTo(p1.sx + 2 * zoom, p1.sy - wallH - 10 * zoom);
    ctx.lineTo(p0.sx - 2 * zoom, p0.sy - wallH - 9 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#252c33';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 168, 104, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Northwest wall (along x = 0), adapting smoothly to terrace elevation + Moon-Gate Portal at y = 3
  for (let y = 0; y < COURTYARD_GRID_ROWS; y++) {
    const elev0 = y <= 1 ? UPPER_TERRACE_ELEV : 0;
    const p0 = isoToScreen(-0.5, y - 0.5, originX, originY, zoom, elev0);
    const p1 = isoToScreen(-0.5, y + 0.5, originX, originY, zoom, elev0);
    const isPortal = y === PORTAL_TILE.y;
    const wallH = isPortal ? baseWallH + 28 * zoom : baseWallH + (y === 0 ? 14 * zoom : 0);

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - wallH);
    ctx.lineTo(p0.sx, p0.sy - wallH);
    ctx.closePath();
    ctx.fillStyle = isPortal ? '#e8dfcd' : pal.wallLeft;
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 36, 28, 0.24)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - 7 * zoom);
    ctx.lineTo(p0.sx, p0.sy - 7 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#4e524e';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(p0.sx + 2 * zoom, p0.sy - wallH);
    ctx.lineTo(p1.sx - 2 * zoom, p1.sy - wallH);
    ctx.lineTo(p1.sx - 2 * zoom, p1.sy - wallH - 10 * zoom);
    ctx.lineTo(p0.sx + 2 * zoom, p0.sy - wallH - 10 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#1f262d';
    ctx.fill();
    ctx.strokeStyle = isPortal ? '#d4af64' : 'rgba(203, 168, 104, 0.26)';
    ctx.lineWidth = isPortal ? 1.4 : 0.8;
    ctx.stroke();

    if (isPortal) {
      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5 - 27 * zoom;

      ctx.save();
      ctx.translate(mx, my);
      ctx.transform(1, -0.5, 0, 1, 0, 0);

      // Ornate carved stone ring + vermilion inner frame
      ctx.beginPath();
      ctx.arc(0, 0, 24 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#141a24';
      ctx.fill();
      ctx.strokeStyle = hoveredPortal ? '#f6dfb0' : '#a8362e';
      ctx.lineWidth = 3.5 * zoom;
      ctx.stroke();

      const pg = ctx.createRadialGradient(0, 0, 2 * zoom, 0, 0, 22 * zoom);
      pg.addColorStop(0, hoveredPortal ? 'rgba(255, 236, 178, 0.96)' : 'rgba(226, 194, 126, 0.78)');
      pg.addColorStop(0.55, hoveredPortal ? 'rgba(95, 168, 164, 0.82)' : 'rgba(66, 126, 130, 0.65)');
      pg.addColorStop(1, 'rgba(12, 18, 28, 0.94)');
      ctx.beginPath();
      ctx.arc(0, 0, 21 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();

      ctx.rotate(time * 0.85);
      ctx.strokeStyle = 'rgba(252, 236, 192, 0.78)';
      ctx.lineWidth = 1.6 * zoom;
      ctx.beginPath(); ctx.arc(0, 0, 12.5 * zoom, 0, Math.PI * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 12.5 * zoom, Math.PI, Math.PI * 1.8); ctx.stroke();
      ctx.restore();

      // Lacquered double-gilt antique portal plaque
      const labelY = my - 46 * zoom + Math.sin(time * 2.2) * 2 * zoom;
      ctx.save();
      ctx.font = `400 ${Math.round(14.5 * zoom)}px "STXinwei", "华文新魏", "STLiti", "华文隶书", "Ma Shan Zheng", serif`;
      const text = '历代时空门';
      const tw = ctx.measureText(text).width + 22 * zoom;
      const th = 23 * zoom;
      ctx.fillStyle = hoveredPortal ? 'rgba(154, 42, 34, 0.96)' : 'rgba(24, 19, 14, 0.93)';
      ctx.strokeStyle = hoveredPortal ? '#f6dfb0' : '#cba868';
      ctx.lineWidth = 1.4;
      roundRect(ctx, mx - tw * 0.5, labelY - th * 0.5, tw, th, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 216, 158, 0.36)';
      ctx.lineWidth = 0.8;
      roundRect(ctx, mx - tw * 0.5 + 2.5, labelY - th * 0.5 + 2.5, tw - 5, th - 5, 1);
      ctx.stroke();
      ctx.fillStyle = '#f8eed8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, mx, labelY + 0.8);
      ctx.restore();
    }
  }
}

function drawLayer3ForegroundBoughsAndWeather(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherMode,
  time: number,
  px: number,
  py: number
): void {
  const sway = Math.sin(time * 0.9) * 6;
  const fx = px * 1.22;
  const fy = py * 1.18;

  // Lower-left ink pine bough frame (近景松枝压角)
  ctx.save();
  ctx.translate(-12 + fx * 0.4, h + 12 + fy * 0.25);
  ctx.fillStyle = weather === 'mist' || weather === 'clear' ? 'rgba(22, 34, 30, 0.58)' : 'rgba(10, 15, 20, 0.68)';
  ctx.beginPath();
  ctx.ellipse(24 + sway * 0.4, -36, 76, 22, -0.35, 0, Math.PI * 2);
  ctx.ellipse(68 + sway * 0.6, -12, 58, 18, -0.15, 0, Math.PI * 2);
  ctx.ellipse(-6 + sway * 0.2, -76, 48, 16, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lower-right misty bamboo-corner silhouette
  ctx.save();
  ctx.translate(w + 14 + fx * 0.35, h + 10 + fy * 0.25);
  ctx.fillStyle = weather === 'mist' || weather === 'clear' ? 'rgba(24, 38, 34, 0.42)' : 'rgba(10, 15, 20, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-30 - sway * 0.5, -24, 66, 18, 0.28, 0, Math.PI * 2);
  ctx.ellipse(-6 - sway * 0.3, -64, 42, 14, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Weather atmospheric particles
  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(176, 212, 220, 0.36)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 78; i++) {
      const rx = ((i * 68.3 - time * 165) % (w + 180) + (w + 180)) % (w + 180) - 90;
      const ry = ((i * 113.7 + time * 520) % (h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 24);
      ctx.stroke();
    }
    ctx.restore();
  } else if (weather === 'snow') {
    ctx.save();
    for (let i = 0; i < 64; i++) {
      const sx = ((i * 94.7 + Math.sin(time * 0.8 + i) * 32) % w + w) % w;
      const sy = ((i * 69.1 + time * (28 + (i % 4) * 9)) % (h + 24)) - 12;
      const r = 1.4 + (i % 3) * 1.0;
      ctx.fillStyle = 'rgba(246, 244, 238, 0.72)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (weather === 'mist') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const mx = ((time * (12 + i * 3) + i * 360) % (w + 480)) - 240;
      const my = h * (0.28 + i * 0.16);
      const mist = ctx.createRadialGradient(mx, my, 12, mx, my, 240);
      mist.addColorStop(0, 'rgba(246, 240, 224, 0.12)');
      mist.addColorStop(1, 'rgba(246, 240, 224, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(mx - 240, my - 96, 480, 192);
    }
    ctx.restore();
  }
}

export function renderIsometricCourtyard(params: RenderSceneParams): void {
  const {
    ctx,
    width,
    height,
    originX,
    originY,
    panX,
    panY,
    parallaxX,
    parallaxY,
    zoom,
    time,
    weather,
    items,
    sages,
    showSages,
    traveler,
    hoveredTile,
    hoveredPortal,
    hoveredSageId,
    buildMode,
    selectedTool,
    ripples,
    floatingTexts,
    pathTiles,
  } = params;

  const pal = PALETTES[weather];
  const px = panX * 0.18 + parallaxX;
  const py = panY * 0.14 + parallaxY;

  ctx.clearRect(0, 0, width, height);

  // Layer 0: Sky, sun/moon, far mineral-green peaks, soaring cranes
  drawLayer0SkyAndFarPeaks(ctx, width, height, time, weather, pal, px, py);

  // Layer 1: Mid-ground mountain ridges, distant pagoda, cloud sea
  drawLayer1MidMountains(ctx, width, height, time, pal, px, py);

  // Layer 2: Floating carved cliff island & cascading waterfall
  drawFloatingMountainAndWaterfall(ctx, originX, originY, zoom, weather, time);

  // Two-tier courtyard ground + carved stone stairs
  drawGroundAndTerrace(ctx, originX, originY, zoom, pal, pathTiles, hoveredTile, buildMode);

  // Huizhou horse-head gable back walls + Moon-Gate portal
  drawBackWallsAndPortal(ctx, originX, originY, zoom, time, pal, hoveredPortal);

  // Ink ripple rings on ground
  for (const r of ripples) {
    const p = r.age / r.maxAge;
    const pos = isoToScreen(r.x, r.y, originX, originY, zoom);
    ctx.save();
    ctx.translate(pos.sx, pos.sy);
    ctx.scale(1, 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, (12 + p * 48) * zoom, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = 1 - p;
    ctx.lineWidth = 2.2 * zoom;
    ctx.stroke();
    ctx.restore();
  }

  // Build pond adjacency set for seamless multi-tile lotus ponds
  const pondSet = new Set(
    items.filter((i) => i.elementId === 'lotus-pond').map((i) => `${i.x},${i.y}`)
  );

  // Depth-sorted entities (structures, ghost preview, 6 illustrated sages, traveler)
  type DrawEntry = { depth: number; draw: () => void };
  const queue: DrawEntry[] = [];

  for (const item of items) {
    const pos = isoToScreen(item.x, item.y, originX, originY, zoom);
    queue.push({
      depth: item.x + item.y,
      draw: () =>
        drawStructure(
          ctx,
          item.elementId,
          pos.sx,
          pos.sy,
          zoom,
          time,
          weather,
          1,
          pondSet,
          item.x,
          item.y
        ),
    });
  }

  if (buildMode && hoveredTile && selectedTool !== 'erase') {
    const occupied = items.some((i) => i.x === hoveredTile.x && i.y === hoveredTile.y);
    if (!occupied) {
      const pos = isoToScreen(hoveredTile.x, hoveredTile.y, originX, originY, zoom);
      queue.push({
        depth: hoveredTile.x + hoveredTile.y + 0.05,
        draw: () =>
          drawStructure(
            ctx,
            selectedTool,
            pos.sx,
            pos.sy,
            zoom,
            time,
            weather,
            0.66,
            pondSet,
            hoveredTile.x,
            hoveredTile.y
          ),
      });
    }
  }

  if (showSages && !buildMode) {
    for (const actor of sages) {
      const pos = isoToScreen(actor.x, actor.y, originX, originY, zoom);
      queue.push({
        depth: actor.x + actor.y + 0.16,
        draw: () =>
          drawIllustratedSage(
            ctx,
            actor.sage,
            pos.sx,
            pos.sy,
            zoom,
            time,
            hoveredSageId === actor.sage.id
          ),
      });
    }
  }

  const trElev = getTileElevation(traveler.x, traveler.y);
  const trPos = isoToScreen(traveler.x, traveler.y, originX, originY, zoom, trElev);
  queue.push({
    depth: traveler.x + traveler.y + 0.22,
    draw: () => drawTraveler(ctx, trPos.sx, trPos.sy, zoom, time, traveler.moving),
  });

  queue.sort((a, b) => a.depth - b.depth);
  for (const entry of queue) {
    entry.draw();
  }

  // Layer 3: Foreground pine/bamboo framing + weather particles
  drawLayer3ForegroundBoughsAndWeather(ctx, width, height, weather, time, px, py);

  // Subtle Xuan-paper texture overlay across entire painting
  const pattern = getPaperPattern(ctx);
  if (pattern) {
    ctx.save();
    ctx.globalAlpha = pal.paperOverlayAlpha;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Floating calligraphic poetic texts
  for (const ft of floatingTexts) {
    const p = ft.age / ft.maxAge;
    const pos = isoToScreen(ft.x, ft.y, originX, originY, zoom);
    ctx.save();
    ctx.globalAlpha = 1 - p * p;
    ctx.font = `400 ${Math.round(18 * Math.max(0.88, zoom))}px "Ma Shan Zheng", "STXingkai", "华文行楷", "STKaiti", serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e1114';
    ctx.fillText(ft.text, pos.sx + 1.2, pos.sy - 64 * zoom - p * 36 * zoom + 1.2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pos.sx, pos.sy - 64 * zoom - p * 36 * zoom);
    ctx.restore();
  }
}
