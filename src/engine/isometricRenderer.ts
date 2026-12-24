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
  hitTestSceneEntities,
  isoToScreen,
  PORTAL_TILE,
  screenToIso,
  type IsoFloatingText,
  type IsoRipple,
  type RenderSceneParams,
  type SageActor,
  type SceneEntityHit,
  type TravelerActor,
} from './isoMath';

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
    const n = (Math.random() - 0.5) * 32;
    const base = 128 + n;
    d[i] = base;
    d[i + 1] = base - 3;
    d[i + 2] = base - 9;
    d[i + 3] = 26;
  }
  octx.putImageData(img, 0, 0);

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
  groundBase: string;
  groundPatch: string;
  terraceBase: string;
  pathStone: string;
  pathStoneAlt: string;
  wallLeft: string;
  wallRight: string;
  cliffLight: string;
  cliffDark: string;
  cloudTint: string;
  paperOverlayAlpha: number;
}

const PALETTES: Record<WeatherMode, PaletteSpec> = {
  // 晓雾 · 清晨烟雾青绿 (Cool pearlescent mist, heavy drifting fog veils)
  mist: {
    skyTop: '#d4deda',
    skyMid: '#b5c6c0',
    skyBot: '#6f8784',
    orbCore: 'rgba(244, 248, 244, 0.68)',
    orbHalo: 'rgba(218, 234, 228, 0.42)',
    farMountain: 'rgba(116, 142, 140, 0.48)',
    midMountain: 'rgba(66, 98, 98, 0.6)',
    nearMountain: 'rgba(38, 62, 64, 0.72)',
    mistColor: 'rgba(238, 244, 240, 0.56)',
    groundBase: '#536c5e',
    groundPatch: 'rgba(98, 126, 106, 0.32)',
    terraceBase: '#5e7667',
    pathStone: '#aca89a',
    pathStoneAlt: '#9e9a8d',
    wallLeft: '#ccd0c6',
    wallRight: '#e3e4dc',
    cliffLight: '#4e5d5a',
    cliffDark: '#263334',
    cloudTint: 'rgba(232, 240, 236, 0.58)',
    paperOverlayAlpha: 0.4,
  },
  // 晴岚 · 暖阳金碧丹青 (Warm sunlit amber silk, zero heavy fog, crisp sun shafts)
  clear: {
    skyTop: '#f3e1b4',
    skyMid: '#e2c484',
    skyBot: '#9ca886',
    orbCore: 'rgba(255, 242, 196, 0.94)',
    orbHalo: 'rgba(238, 200, 118, 0.52)',
    farMountain: 'rgba(104, 134, 114, 0.52)',
    midMountain: 'rgba(58, 96, 80, 0.66)',
    nearMountain: 'rgba(34, 62, 50, 0.74)',
    mistColor: 'rgba(252, 238, 204, 0.16)',
    groundBase: '#637e54',
    groundPatch: 'rgba(122, 148, 92, 0.36)',
    terraceBase: '#728d62',
    pathStone: '#c6b89a',
    pathStoneAlt: '#b8aa8c',
    wallLeft: '#dfd2b8',
    wallRight: '#f4ebd6',
    cliffLight: '#5a5a4a',
    cliffDark: '#2c3028',
    cloudTint: 'rgba(246, 234, 206, 0.38)',
    paperOverlayAlpha: 0.34,
  },
  // 暮雨 · 水墨烟雨江南
  rain: {
    skyTop: '#23313b',
    skyMid: '#1a2730',
    skyBot: '#101a21',
    orbCore: 'rgba(166, 196, 202, 0.24)',
    orbHalo: 'rgba(98, 140, 148, 0.12)',
    farMountain: 'rgba(38, 56, 64, 0.66)',
    midMountain: 'rgba(24, 38, 46, 0.78)',
    nearMountain: 'rgba(16, 26, 32, 0.88)',
    mistColor: 'rgba(142, 172, 180, 0.2)',
    groundBase: '#273936',
    groundPatch: 'rgba(52, 76, 72, 0.36)',
    terraceBase: '#2f4441',
    pathStone: '#495458',
    pathStoneAlt: '#3f4a4e',
    wallLeft: '#7a807e',
    wallRight: '#949894',
    cliffLight: '#2c383a',
    cliffDark: '#121a1e',
    cloudTint: 'rgba(84, 108, 118, 0.32)',
    paperOverlayAlpha: 0.24,
  },
  // 雪夜 · 寒江雪月
  snow: {
    skyTop: '#162130',
    skyMid: '#1d2b3c',
    skyBot: '#0e1520',
    orbCore: 'rgba(246, 242, 232, 0.88)',
    orbHalo: 'rgba(176, 198, 224, 0.3)',
    farMountain: 'rgba(52, 68, 86, 0.62)',
    midMountain: 'rgba(32, 46, 62, 0.78)',
    nearMountain: 'rgba(18, 28, 40, 0.9)',
    mistColor: 'rgba(218, 228, 238, 0.18)',
    groundBase: '#5d6e7e',
    groundPatch: 'rgba(210, 222, 234, 0.26)',
    terraceBase: '#6d7f90',
    pathStone: '#8c97a2',
    pathStoneAlt: '#7e8994',
    wallLeft: '#9aa2ab',
    wallRight: '#b8bec6',
    cliffLight: '#4e5b68',
    cliffDark: '#1b242f',
    cloudTint: 'rgba(184, 200, 218, 0.28)',
    paperOverlayAlpha: 0.22,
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

  const ox = w * 0.78 + px * 0.08;
  const oy = h * 0.2 + py * 0.06;
  const halo = ctx.createRadialGradient(ox, oy, 10, ox, oy, Math.min(w, h) * 0.36);
  halo.addColorStop(0, pal.orbHalo);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  if (weather !== 'rain') {
    ctx.beginPath();
    ctx.arc(ox, oy, weather === 'mist' ? 26 : 31, 0, Math.PI * 2);
    ctx.fillStyle = pal.orbCore;
    ctx.fill();
  }

  // Far sweeping mineral-green peaks
  const ox0 = px * 0.18;
  const oy0 = py * 0.14;
  ctx.beginPath();
  ctx.moveTo(-60, h);
  for (let x = -60; x <= w + 80; x += 26) {
    const mx = x - ox0;
    const ridge =
      h * 0.44 +
      oy0 -
      Math.pow(Math.abs(Math.sin(mx * 0.0028 + 0.4)), 0.78) * 96 -
      Math.cos(mx * 0.0055 + 1.2) * 32;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w + 80, h);
  ctx.closePath();
  ctx.fillStyle = pal.farMountain;
  ctx.fill();

  // Soaring distant tiny ink cranes
  ctx.save();
  ctx.strokeStyle = weather === 'mist' || weather === 'clear' ? 'rgba(32, 38, 36, 0.5)' : 'rgba(220, 224, 220, 0.45)';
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

  // Sunbeams on clear day (dramatic contrast vs misty 晓雾)
  if (weather === 'clear') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.18 + i * 0.22) + Math.sin(time * 0.2 + i) * 14 + ox0;
      const beam = ctx.createLinearGradient(bx + 150, 0, bx - 110, h);
      beam.addColorStop(0, 'rgba(255, 240, 186, 0.22)');
      beam.addColorStop(0.65, 'rgba(255, 232, 168, 0.08)');
      beam.addColorStop(1, 'rgba(255, 240, 186, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx + 100, 0);
      ctx.lineTo(bx + 225, 0);
      ctx.lineTo(bx - 20, h);
      ctx.lineTo(bx - 140, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Valley mist band (prominent in 晓雾, very light in 晴岚)
  if (weather !== 'clear') {
    const valleyMist = ctx.createLinearGradient(0, h * 0.3, 0, h * 0.64);
    valleyMist.addColorStop(0, 'rgba(255,255,255,0)');
    valleyMist.addColorStop(0.5, pal.mistColor);
    valleyMist.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = valleyMist;
    ctx.fillRect(0, h * 0.28, w, h * 0.38);
  }
}

function drawLayer1MidMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  weather: WeatherMode,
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

  // Distant cliffside pagoda
  const pagX = w * 0.14 + ox1 * 0.8;
  const pagY = h * 0.47 + oy1 * 0.9;
  ctx.save();
  ctx.fillStyle = pal.nearMountain;
  ctx.globalAlpha = weather === 'mist' ? 0.48 : 0.72;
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

  // Rolling mist sea
  const drift = Math.sin(time * 0.28) * 34;
  const seaGrad = ctx.createLinearGradient(0, h * 0.64, 0, h);
  seaGrad.addColorStop(0, 'rgba(255,255,255,0)');
  seaGrad.addColorStop(0.45, pal.mistColor);
  seaGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(drift - 60, h * 0.62, w + 120, h * 0.38);
}

function drawFloatingMountainAndWaterfall(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  weather: WeatherMode,
  pal: PaletteSpec,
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

  const slabDepth = 18 * zoom;
  const cliffDepth = 148 * zoom;

  // Sculpted organic layered rock cliff (softened silhouette instead of harsh flat wedge)
  const lGrad = ctx.createLinearGradient(0, leftCorner.sy, 0, bottomCorner.sy + cliffDepth);
  lGrad.addColorStop(0, pal.cliffLight);
  lGrad.addColorStop(0.52, pal.cliffDark);
  lGrad.addColorStop(1, 'rgba(18, 24, 24, 0)');
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.quadraticCurveTo(bottomCorner.sx - 24 * zoom, bottomCorner.sy + cliffDepth * 0.88, bottomCorner.sx - 108 * zoom, bottomCorner.sy + cliffDepth * 0.72);
  ctx.quadraticCurveTo(leftCorner.sx + 210 * zoom, leftCorner.sy + cliffDepth * 0.96, leftCorner.sx + 130 * zoom, leftCorner.sy + cliffDepth * 0.64);
  ctx.quadraticCurveTo(leftCorner.sx + 48 * zoom, leftCorner.sy + cliffDepth * 0.45, leftCorner.sx + 6 * zoom, leftCorner.sy + slabDepth + 28 * zoom);
  ctx.closePath();
  ctx.fillStyle = lGrad;
  ctx.fill();

  const rGrad = ctx.createLinearGradient(0, rightCorner.sy, 0, bottomCorner.sy + cliffDepth);
  rGrad.addColorStop(0, pal.cliffDark);
  rGrad.addColorStop(0.6, 'rgba(18, 25, 28, 0.72)');
  rGrad.addColorStop(1, 'rgba(12, 18, 20, 0)');
  ctx.beginPath();
  ctx.moveTo(rightCorner.sx, rightCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.quadraticCurveTo(bottomCorner.sx + 24 * zoom, bottomCorner.sy + cliffDepth * 0.92, bottomCorner.sx + 124 * zoom, bottomCorner.sy + cliffDepth * 0.76);
  ctx.quadraticCurveTo(rightCorner.sx - 140 * zoom, rightCorner.sy + cliffDepth * 0.84, rightCorner.sx - 68 * zoom, rightCorner.sy + cliffDepth * 0.56);
  ctx.quadraticCurveTo(rightCorner.sx - 24 * zoom, rightCorner.sy + slabDepth + 42 * zoom, rightCorner.sx - 6 * zoom, rightCorner.sy + slabDepth + 22 * zoom);
  ctx.closePath();
  ctx.fillStyle = rGrad;
  ctx.fill();

  // Warm rock strata facet highlights (青绿石青皴面)
  ctx.save();
  ctx.fillStyle = weather === 'mist' || weather === 'clear' ? 'rgba(148, 158, 140, 0.16)' : 'rgba(140, 160, 178, 0.12)';
  for (let i = 0; i < 4; i++) {
    const t = 0.18 + i * 0.19;
    const rx = leftCorner.sx + (bottomCorner.sx - leftCorner.sx) * t;
    const ry = leftCorner.sy + (bottomCorner.sy - leftCorner.sy) * t + slabDepth;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 28 * zoom, ry + 14 * zoom);
    ctx.lineTo(rx + 10 * zoom, ry + (48 + (i % 2) * 18) * zoom);
    ctx.lineTo(rx - 14 * zoom, ry + 26 * zoom);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Curved multi-ribbon mountain cascade waterfall (墨白飞瀑)
  const wfT = 0.31;
  const wfX = bottomCorner.sx + (rightCorner.sx - bottomCorner.sx) * wfT;
  const wfY = bottomCorner.sy + (rightCorner.sy - bottomCorner.sy) * wfT + slabDepth - 5 * zoom;
  const wfW = 36 * zoom;
  const wfH = 122 * zoom;

  // Stone spillway lip
  ctx.fillStyle = '#4e5450';
  ctx.beginPath();
  ctx.ellipse(wfX, wfY + 1 * zoom, wfW * 0.62, 7 * zoom, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const wfGrad = ctx.createLinearGradient(wfX, wfY, wfX, wfY + wfH);
  wfGrad.addColorStop(0, 'rgba(224, 244, 242, 0.88)');
  wfGrad.addColorStop(0.45, 'rgba(176, 218, 220, 0.62)');
  wfGrad.addColorStop(1, 'rgba(228, 240, 238, 0)');
  ctx.fillStyle = wfGrad;
  ctx.beginPath();
  ctx.moveTo(wfX - wfW * 0.44, wfY + 2 * zoom);
  ctx.quadraticCurveTo(wfX - wfW * 0.6, wfY + wfH * 0.5, wfX - wfW * 0.72, wfY + wfH);
  ctx.lineTo(wfX + wfW * 0.78, wfY + wfH);
  ctx.quadraticCurveTo(wfX + wfW * 0.62, wfY + wfH * 0.5, wfX + wfW * 0.44, wfY - 9 * zoom);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(248, 252, 250, 0.78)';
  ctx.lineWidth = 1.6 * zoom;
  for (let i = 0; i < 6; i++) {
    const sx = wfX - wfW * 0.34 + i * (wfW * 0.14);
    const offset = (time * (62 + i * 11) + i * 25) % (wfH * 0.82);
    ctx.beginPath();
    ctx.moveTo(sx, wfY + offset - 4 * zoom);
    ctx.quadraticCurveTo(sx - 2 * zoom, wfY + offset + 10 * zoom, sx - 1 * zoom, wfY + offset + 22 * zoom);
    ctx.stroke();
  }
  ctx.restore();

  // Billowing ink-wash cloud banks wrapping bottom of floating mountain (云海托岛)
  const cloudDrift = Math.sin(time * 0.35) * 14 * zoom;
  const puffs = [
    { x: leftCorner.sx + 80 * zoom + cloudDrift * 0.5, y: leftCorner.sy + 68 * zoom, rx: 118 * zoom, ry: 28 * zoom },
    { x: leftCorner.sx + 210 * zoom - cloudDrift * 0.4, y: bottomCorner.sy + 48 * zoom, rx: 146 * zoom, ry: 34 * zoom },
    { x: bottomCorner.sx - 10 * zoom + cloudDrift * 0.3, y: bottomCorner.sy + 78 * zoom, rx: 175 * zoom, ry: 38 * zoom },
    { x: wfX, y: wfY + wfH * 0.78, rx: 88 * zoom, ry: 26 * zoom },
    { x: rightCorner.sx - 110 * zoom - cloudDrift * 0.5, y: rightCorner.sy + 72 * zoom, rx: 132 * zoom, ry: 30 * zoom },
  ];
  for (const pf of puffs) {
    const cg = ctx.createRadialGradient(pf.x, pf.y, 4 * zoom, pf.x, pf.y, pf.rx);
    cg.addColorStop(0, pal.cloudTint);
    cg.addColorStop(1, 'rgba(240, 240, 236, 0)');
    ctx.save();
    ctx.translate(pf.x, pf.y);
    ctx.scale(1, pf.ry / pf.rx);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, pf.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Carved stone retaining edge slab (left)
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.closePath();
  ctx.fillStyle = weather === 'snow' ? '#707b87' : '#585c55';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.22)';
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
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.16)';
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

  // Unified lower garden ground slab (NO boardgame gridlines in roam mode!)
  const lTop = isoToScreen(-0.5, 1.5, originX, originY, zoom, 0);
  const lRight = isoToScreen(COURTYARD_GRID_COLS - 0.5, 1.5, originX, originY, zoom, 0);
  const lBot = isoToScreen(COURTYARD_GRID_COLS - 0.5, COURTYARD_GRID_ROWS - 0.5, originX, originY, zoom, 0);
  const lLeft = isoToScreen(-0.5, COURTYARD_GRID_ROWS - 0.5, originX, originY, zoom, 0);

  ctx.beginPath();
  ctx.moveTo(lTop.sx, lTop.sy);
  ctx.lineTo(lRight.sx, lRight.sy);
  ctx.lineTo(lBot.sx, lBot.sy);
  ctx.lineTo(lLeft.sx, lLeft.sy);
  ctx.closePath();
  ctx.fillStyle = pal.groundBase;
  ctx.fill();

  // Organic mossy ink-wash ground patches so courtyard reads like painted earth
  for (let i = 0; i < 12; i++) {
    const gx = 0.8 + ((i * 2.7) % 8.4);
    const gy = 2.4 + ((i * 1.9) % 4.8);
    const mp = isoToScreen(gx, gy, originX, originY, zoom, 0);
    ctx.fillStyle = pal.groundPatch;
    ctx.beginPath();
    ctx.ellipse(mp.sx, mp.sy, (44 + (i % 3) * 18) * zoom, (20 + (i % 2) * 8) * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagstone walkways + optional subtle build-mode grid
  for (let y = 2; y < COURTYARD_GRID_ROWS; y++) {
    for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
      const { sx, sy } = isoToScreen(x, y, originX, originY, zoom, 0);
      const isPath = pathTiles.has(`${x},${y}`);

      if (isPath) {
        // Organic rounded stone slab path (not stark sharp checkerboard)
        drawDiamond(ctx, sx, sy, tw * 0.9, th * 0.88);
        ctx.fillStyle = (x + y) % 2 === 0 ? pal.pathStone : pal.pathStoneAlt;
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 38, 32, 0.16)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Inner paving stone hairline
        drawDiamond(ctx, sx, sy, tw * 0.56, th * 0.56);
        ctx.strokeStyle = 'rgba(248, 240, 222, 0.18)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else if (buildMode) {
        drawDiamond(ctx, sx, sy, tw - 1, th - 0.8);
        ctx.strokeStyle = 'rgba(218, 186, 118, 0.28)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      if (hoveredTile && hoveredTile.x === x && hoveredTile.y === y) {
        drawDiamond(ctx, sx, sy, tw - 2, th - 2);
        ctx.fillStyle = buildMode ? 'rgba(218, 182, 108, 0.28)' : 'rgba(248, 238, 212, 0.14)';
        ctx.fill();
        ctx.strokeStyle = buildMode ? '#f0d088' : 'rgba(235, 206, 136, 0.65)';
        ctx.lineWidth = 1.6;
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
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Unified elevated upper terrace surface
  const uTop = isoToScreen(-0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
  const uRight = isoToScreen(COURTYARD_GRID_COLS - 0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
  ctx.beginPath();
  ctx.moveTo(uTop.sx, uTop.sy);
  ctx.lineTo(uRight.sx, uRight.sy);
  ctx.lineTo(wallRight.sx, wallRight.sy);
  ctx.lineTo(wallLeft.sx, wallLeft.sy);
  ctx.closePath();
  ctx.fillStyle = pal.terraceBase;
  ctx.fill();

  for (let y = 0; y <= 1; y++) {
    for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
      const { sx, sy } = isoToScreen(x, y, originX, originY, zoom, UPPER_TERRACE_ELEV);
      const isPath = pathTiles.has(`${x},${y}`);
      if (isPath) {
        drawDiamond(ctx, sx, sy, tw * 0.9, th * 0.88);
        ctx.fillStyle = (x + y) % 2 === 0 ? pal.pathStone : pal.pathStoneAlt;
        ctx.fill();
      } else if (buildMode) {
        drawDiamond(ctx, sx, sy, tw - 1, th - 0.8);
        ctx.strokeStyle = 'rgba(218, 186, 118, 0.32)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      if (hoveredTile && hoveredTile.x === x && hoveredTile.y === y) {
        drawDiamond(ctx, sx, sy, tw - 2, th - 2);
        ctx.fillStyle = buildMode ? 'rgba(218, 182, 108, 0.28)' : 'rgba(248, 238, 212, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#f0d088';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  // Low carved stone balustrade along upper terrace edge (open at stairs x = 4..5)
  ctx.save();
  for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
    if (x === 4 || x === 5) continue;
    const bp0 = isoToScreen(x - 0.45, 1.48, originX, originY, zoom, UPPER_TERRACE_ELEV);
    const bp1 = isoToScreen(x + 0.45, 1.48, originX, originY, zoom, UPPER_TERRACE_ELEV);
    ctx.strokeStyle = '#c8c0b0';
    ctx.lineWidth = 2.6 * zoom;
    ctx.beginPath();
    ctx.moveTo(bp0.sx, bp0.sy - 6 * zoom);
    ctx.lineTo(bp1.sx, bp1.sy - 6 * zoom);
    ctx.stroke();
    // Stone post
    ctx.fillStyle = '#d4cdc0';
    ctx.fillRect(bp0.sx - 2 * zoom, bp0.sy - 9 * zoom, 4 * zoom, 9 * zoom);
  }
  ctx.restore();

  // Carved stone steps descending at x = 4 & x = 5
  for (let s = 0; s < 4; s++) {
    const t = s / 4;
    const stepElev = UPPER_TERRACE_ELEV * (1 - t);
    for (const sxIdx of [4, 5]) {
      const sp = isoToScreen(sxIdx, 1.55 + t * 0.45, originX, originY, zoom, stepElev);
      drawIsoBox(ctx, sp.sx, sp.sy, TILE_W * 0.92 * zoom, TILE_H * 0.34 * zoom, 5 * zoom, '#cbc2b0', '#8d8576', '#6e685c');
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

  for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
    const p0 = isoToScreen(x - 0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
    const p1 = isoToScreen(x + 0.5, -0.5, originX, originY, zoom, UPPER_TERRACE_ELEV);
    const wallH = x === 0 || x === 4 || x === 9 ? baseWallH + 16 * zoom : baseWallH;

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - wallH);
    ctx.lineTo(p0.sx, p0.sy - wallH);
    ctx.closePath();
    ctx.fillStyle = pal.wallRight;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 38, 30, 0.2)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - 7 * zoom);
    ctx.lineTo(p0.sx, p0.sy - 7 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#5c5e5a';
    ctx.fill();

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
    ctx.strokeStyle = 'rgba(42, 36, 28, 0.22)';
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

  ctx.save();
  ctx.translate(-12 + fx * 0.4, h + 12 + fy * 0.25);
  ctx.fillStyle = weather === 'mist' || weather === 'clear' ? 'rgba(22, 34, 30, 0.52)' : 'rgba(10, 15, 20, 0.65)';
  ctx.beginPath();
  ctx.ellipse(24 + sway * 0.4, -36, 76, 22, -0.35, 0, Math.PI * 2);
  ctx.ellipse(68 + sway * 0.6, -12, 58, 18, -0.15, 0, Math.PI * 2);
  ctx.ellipse(-6 + sway * 0.2, -76, 48, 16, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(w + 14 + fx * 0.35, h + 10 + fy * 0.25);
  ctx.fillStyle = weather === 'mist' || weather === 'clear' ? 'rgba(24, 38, 34, 0.38)' : 'rgba(10, 15, 20, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-30 - sway * 0.5, -24, 66, 18, 0.28, 0, Math.PI * 2);
  ctx.ellipse(-6 - sway * 0.3, -64, 42, 14, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(176, 212, 220, 0.36)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 82; i++) {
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
    // Unmistakable layered drifting mist veils sweeping across courtyard corners & valleys
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const mx = ((time * (16 + i * 4) + i * 310) % (w + 560)) - 280;
      const my = h * (0.26 + i * 0.14);
      const mist = ctx.createRadialGradient(mx, my, 18, mx, my, 270);
      mist.addColorStop(0, 'rgba(242, 246, 242, 0.28)');
      mist.addColorStop(0.55, 'rgba(232, 240, 236, 0.12)');
      mist.addColorStop(1, 'rgba(242, 246, 242, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(mx - 270, my - 104, 540, 208);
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

  drawLayer0SkyAndFarPeaks(ctx, width, height, time, weather, pal, px, py);
  drawLayer1MidMountains(ctx, width, height, time, weather, pal, px, py);
  drawFloatingMountainAndWaterfall(ctx, originX, originY, zoom, weather, pal, time);
  drawGroundAndTerrace(ctx, originX, originY, zoom, pal, pathTiles, hoveredTile, buildMode);
  drawBackWallsAndPortal(ctx, originX, originY, zoom, time, pal, hoveredPortal);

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

  const pondSet = new Set(
    items.filter((i) => i.elementId === 'lotus-pond').map((i) => `${i.x},${i.y}`)
  );

  type DrawEntry = { depth: number; draw: () => void };
  const queue: DrawEntry[] = [];

  for (const item of items) {
    const pos = isoToScreen(item.x, item.y, originX, originY, zoom);
    queue.push({
      depth: item.x + item.y - (item.elementId === 'lotus-pond' ? 0.35 : 0),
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

  drawLayer3ForegroundBoughsAndWeather(ctx, width, height, weather, time, px, py);

  const pattern = getPaperPattern(ctx);
  if (pattern) {
    ctx.save();
    ctx.globalAlpha = pal.paperOverlayAlpha;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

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
