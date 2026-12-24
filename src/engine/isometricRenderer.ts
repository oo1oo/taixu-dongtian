import { COURTYARD_GRID_COLS, COURTYARD_GRID_ROWS } from '../data/courtyardCatalog';
import { SCHOOL_META } from '../data/sages';
import type { PlacedItem, Sage, WeatherMode } from '../types/world';

export const TILE_W = 88;
export const TILE_H = 44;

export const PORTAL_TILE = { x: 0, y: 3 };

export interface IsoRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface IsoFloatingText {
  x: number;
  y: number;
  text: string;
  age: number;
  maxAge: number;
  color: string;
}

export interface SageActor {
  sage: Sage;
  x: number;
  y: number;
}

export interface TravelerActor {
  x: number;
  y: number;
  facingLeft: boolean;
  moving: boolean;
}

export interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  originX: number;
  originY: number;
  zoom: number;
  time: number;
  weather: WeatherMode;
  items: PlacedItem[];
  sages: SageActor[];
  showSages: boolean;
  traveler: TravelerActor;
  hoveredTile: { x: number; y: number } | null;
  hoveredPortal: boolean;
  hoveredSageId: string | null;
  buildMode: boolean;
  selectedTool: string;
  ripples: IsoRipple[];
  floatingTexts: IsoFloatingText[];
  pathTiles: Set<string>;
}

export function isoToScreen(
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number
): { sx: number; sy: number } {
  const hw = (TILE_W * 0.5) * zoom;
  const hh = (TILE_H * 0.5) * zoom;
  return {
    sx: originX + (gx - gy) * hw,
    sy: originY + (gx + gy) * hh,
  };
}

export function screenToIso(
  sx: number,
  sy: number,
  originX: number,
  originY: number,
  zoom: number
): { gx: number; gy: number } {
  const hw = (TILE_W * 0.5) * zoom;
  const hh = (TILE_H * 0.5) * zoom;
  const dx = sx - originX;
  const dy = sy - originY;
  const gx = (dx / hw + dy / hh) * 0.5;
  const gy = (dy / hh - dx / hw) * 0.5;
  return { gx, gy };
}

export function getDefaultOrigin(width: number, height: number, zoom: number, panX = 0, panY = 0) {
  const gridSpanH = (COURTYARD_GRID_COLS + COURTYARD_GRID_ROWS) * (TILE_H * 0.5) * zoom;
  const gridOffsetCenterX = (COURTYARD_GRID_ROWS - COURTYARD_GRID_COLS) * (TILE_W * 0.25) * zoom;
  return {
    originX: width * 0.5 + gridOffsetCenterX + panX,
    originY: height * 0.5 - gridSpanH * 0.5 + 16 * zoom + panY,
  };
}

export function buildScenicPathTiles(): Set<string> {
  const s = new Set<string>();
  // From Moon-Gate (0,3) sweeping across center and down toward front courtyard
  const coords = [
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
    [4, 2], [4, 4], [4, 5], [4, 6], [4, 7],
    [3, 4], [3, 5], [3, 6],
    [6, 4], [7, 4],
  ];
  for (const [x, y] of coords) {
    s.add(`${x},${y}`);
  }
  return s;
}

export function assignSagePositions(sages: Sage[], items: PlacedItem[]): SageActor[] {
  const occupied = new Set(items.map((i) => `${i.x},${i.y}`));
  occupied.add(`${PORTAL_TILE.x},${PORTAL_TILE.y}`);

  const preferred: Record<string, { x: number; y: number }> = {
    laozi: { x: 6, y: 2 },
    zhuangzi: { x: 8, y: 4 },
    huineng: { x: 5, y: 4 },
    xuanzang: { x: 2, y: 3 },
    confucius: { x: 4, y: 2 },
    wangyangming: { x: 3, y: 4 },
  };

  const used = new Set<string>();
  const findNearestFree = (px: number, py: number): { x: number; y: number } => {
    const startKey = `${px},${py}`;
    if (!occupied.has(startKey) && !used.has(startKey)) return { x: px, y: py };

    for (let r = 1; r < 10; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx < 1 || nx >= COURTYARD_GRID_COLS || ny < 1 || ny >= COURTYARD_GRID_ROWS) continue;
          const k = `${nx},${ny}`;
          if (!occupied.has(k) && !used.has(k)) return { x: nx, y: ny };
        }
      }
    }
    return { x: px, y: py };
  };

  return sages.map((sage) => {
    const p = preferred[sage.id] ?? { x: 4, y: 4 };
    const pos = findNearestFree(p.x, p.y);
    used.add(`${pos.x},${pos.y}`);
    return { sage, x: pos.x, y: pos.y };
  });
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy);
  ctx.lineTo(cx, cy + h * 0.5);
  ctx.lineTo(cx - w * 0.5, cy);
  ctx.closePath();
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  extrude: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor?: string
) {
  const hw = w * 0.5;
  const hh = h * 0.5;

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + extrude);
  ctx.lineTo(cx - hw, cy + extrude);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + extrude);
  ctx.lineTo(cx + hw, cy + extrude);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Top face
  drawDiamond(ctx, cx, cy, w, h);
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function drawAtmosphereSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  weather: WeatherMode
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (weather === 'clear') {
    grad.addColorStop(0, '#18242e');
    grad.addColorStop(0.45, '#25343c');
    grad.addColorStop(1, '#11191e');
  } else if (weather === 'rain') {
    grad.addColorStop(0, '#0d141b');
    grad.addColorStop(0.5, '#132028');
    grad.addColorStop(1, '#090f14');
  } else if (weather === 'snow') {
    grad.addColorStop(0, '#171e29');
    grad.addColorStop(0.5, '#242e3b');
    grad.addColorStop(1, '#11161f');
  } else {
    // mist
    grad.addColorStop(0, '#141b23');
    grad.addColorStop(0.5, '#1d2730');
    grad.addColorStop(1, '#0e1319');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Full moon / solar orb halo
  const moonX = w * 0.78;
  const moonY = h * 0.19;
  const haloR = Math.min(w, h) * 0.34;
  const orb = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, haloR);
  if (weather === 'clear') {
    orb.addColorStop(0, 'rgba(246, 224, 168, 0.38)');
    orb.addColorStop(0.25, 'rgba(203, 168, 104, 0.12)');
    orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (weather === 'rain') {
    orb.addColorStop(0, 'rgba(130, 178, 184, 0.16)');
    orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (weather === 'snow') {
    orb.addColorStop(0, 'rgba(235, 232, 222, 0.32)');
    orb.addColorStop(0.3, 'rgba(180, 198, 218, 0.1)');
    orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    orb.addColorStop(0, 'rgba(235, 218, 180, 0.28)');
    orb.addColorStop(0.3, 'rgba(203, 168, 104, 0.08)');
    orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  // Subtle crisp moon disc
  if (weather !== 'rain') {
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fillStyle =
      weather === 'clear'
        ? 'rgba(250, 236, 198, 0.22)'
        : weather === 'snow'
          ? 'rgba(242, 240, 234, 0.24)'
          : 'rgba(240, 226, 195, 0.18)';
    ctx.fill();
  }

  // Far layered ink-wash peaks
  const peaks = [
    { y: h * 0.44, amp: 56, freq: 0.003, phase: 0.6 + time * 0.015, color: 'rgba(24, 34, 42, 0.35)' },
    { y: h * 0.56, amp: 44, freq: 0.0042, phase: 2.1 - time * 0.01, color: 'rgba(17, 25, 32, 0.52)' },
  ];
  for (const p of peaks) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const py = p.y + Math.sin(x * p.freq + p.phase) * p.amp + Math.cos(x * p.freq * 0.47 - p.phase) * p.amp * 0.5;
      ctx.lineTo(x, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = p.color;
    ctx.fill();
  }

  // Clear weather subtle diagonal sunbeams
  if (weather === 'clear') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const bx = w * (0.28 + i * 0.22) + Math.sin(time * 0.2 + i) * 18;
      const beam = ctx.createLinearGradient(bx + 120, 0, bx - 90, h);
      beam.addColorStop(0, 'rgba(235, 210, 148, 0.055)');
      beam.addColorStop(1, 'rgba(235, 210, 148, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx + 90, 0);
      ctx.lineTo(bx + 190, 0);
      ctx.lineTo(bx - 10, h);
      ctx.lineTo(bx - 120, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Faint golden ink-scroll dust / stars
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 197.3) % w);
    const sy = ((i * 89.7) % (h * 0.52));
    const alpha = 0.08 + 0.14 * Math.sin(time * 1.4 + i * 1.7);
    ctx.fillStyle = `rgba(224, 198, 142, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 + (i % 2) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloatingCliff(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  weather: WeatherMode,
  time: number
) {
  const hw = TILE_W * 0.5 * zoom;
  const hh = TILE_H * 0.5 * zoom;

  const leftCorner = isoToScreen(-0.5, COURTYARD_GRID_ROWS - 0.5, originX, originY, zoom);
  const bottomCorner = isoToScreen(
    COURTYARD_GRID_COLS - 0.5,
    COURTYARD_GRID_ROWS - 0.5,
    originX,
    originY,
    zoom
  );
  const rightCorner = isoToScreen(COURTYARD_GRID_COLS - 0.5, -0.5, originX, originY, zoom);

  const slabDepth = 18 * zoom;
  const cliffDepth = 128 * zoom;

  // Soft ink mist shadow under floating mountain
  ctx.save();
  const mistGrad = ctx.createRadialGradient(
    bottomCorner.sx,
    bottomCorner.sy + cliffDepth * 0.65,
    20 * zoom,
    bottomCorner.sx,
    bottomCorner.sy + cliffDepth * 0.65,
    390 * zoom
  );
  mistGrad.addColorStop(0, 'rgba(180, 190, 195, 0.14)');
  mistGrad.addColorStop(0.6, 'rgba(90, 110, 120, 0.06)');
  mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(
    leftCorner.sx - 120 * zoom,
    bottomCorner.sy - 20 * zoom,
    rightCorner.sx - leftCorner.sx + 240 * zoom,
    cliffDepth + 120 * zoom
  );
  ctx.restore();

  // Left cliff crag
  const leftGrad = ctx.createLinearGradient(0, leftCorner.sy, 0, bottomCorner.sy + cliffDepth);
  leftGrad.addColorStop(0, '#272f37');
  leftGrad.addColorStop(0.45, '#191f26');
  leftGrad.addColorStop(1, 'rgba(11, 15, 20, 0)');
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx - 12 * zoom, bottomCorner.sy + cliffDepth);
  ctx.lineTo(bottomCorner.sx - 140 * zoom, bottomCorner.sy + cliffDepth * 0.72);
  ctx.lineTo(leftCorner.sx + 100 * zoom, leftCorner.sy + cliffDepth * 0.85);
  ctx.lineTo(leftCorner.sx + 18 * zoom, leftCorner.sy + slabDepth + 46 * zoom);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right cliff crag
  const rightGrad = ctx.createLinearGradient(0, rightCorner.sy, 0, bottomCorner.sy + cliffDepth);
  rightGrad.addColorStop(0, '#1e252c');
  rightGrad.addColorStop(0.45, '#141920');
  rightGrad.addColorStop(1, 'rgba(10, 13, 18, 0)');
  ctx.beginPath();
  ctx.moveTo(rightCorner.sx, rightCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(bottomCorner.sx - 12 * zoom, bottomCorner.sy + cliffDepth);
  ctx.lineTo(bottomCorner.sx + 120 * zoom, bottomCorner.sy + cliffDepth * 0.78);
  ctx.lineTo(rightCorner.sx - 92 * zoom, rightCorner.sy + cliffDepth * 0.84);
  ctx.lineTo(rightCorner.sx - 18 * zoom, rightCorner.sy + slabDepth + 42 * zoom);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Stone foundation slab edge (left)
  ctx.beginPath();
  ctx.moveTo(leftCorner.sx, leftCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(leftCorner.sx, leftCorner.sy + slabDepth);
  ctx.closePath();
  ctx.fillStyle = '#333b42';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Stone foundation slab edge (right)
  ctx.beginPath();
  ctx.moveTo(rightCorner.sx, rightCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy);
  ctx.lineTo(bottomCorner.sx, bottomCorner.sy + slabDepth);
  ctx.lineTo(rightCorner.sx, rightCorner.sy + slabDepth);
  ctx.closePath();
  ctx.fillStyle = '#252b31';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 168, 104, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle vertical masonry ticks along slab
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  for (let i = 1; i < COURTYARD_GRID_COLS; i++) {
    const t = i / COURTYARD_GRID_COLS;
    const x = leftCorner.sx + (bottomCorner.sx - leftCorner.sx) * t;
    const y = leftCorner.sy + (bottomCorner.sy - leftCorner.sy) * t;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + slabDepth);
    ctx.stroke();
  }
  for (let i = 1; i < COURTYARD_GRID_ROWS; i++) {
    const t = i / COURTYARD_GRID_ROWS;
    const x = rightCorner.sx + (bottomCorner.sx - rightCorner.sx) * t;
    const y = rightCorner.sy + (bottomCorner.sy - rightCorner.sy) * t;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + slabDepth);
    ctx.stroke();
  }

  // Drifting mist ribbons around cliff base
  if (weather === 'mist' || weather === 'snow') {
    const drift = Math.sin(time * 0.32) * 32 * zoom;
    ctx.save();
    ctx.fillStyle = 'rgba(222, 226, 228, 0.06)';
    ctx.beginPath();
    ctx.ellipse(leftCorner.sx + 90 * zoom + drift, leftCorner.sy + 44 * zoom, 150 * zoom, 22 * zoom, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rightCorner.sx - 80 * zoom - drift * 0.8, rightCorner.sy + 52 * zoom, 170 * zoom, 24 * zoom, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  void hw;
  void hh;
}

function drawGroundTiles(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  weather: WeatherMode,
  pathTiles: Set<string>,
  hoveredTile: { x: number; y: number } | null,
  buildMode: boolean
) {
  const tw = TILE_W * zoom;
  const th = TILE_H * zoom;

  for (let y = 0; y < COURTYARD_GRID_ROWS; y++) {
    for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
      const { sx, sy } = isoToScreen(x, y, originX, originY, zoom);
      const isPath = pathTiles.has(`${x},${y}`);
      const checker = (x + y) % 2 === 0;

      let fill: string;
      if (isPath) {
        fill =
          weather === 'snow'
            ? checker
              ? '#5a636d'
              : '#515a64'
            : weather === 'rain'
              ? checker
                ? '#364147'
                : '#2f393f'
              : checker
                ? '#4c524c'
                : '#434943';
      } else {
        if (weather === 'snow') {
          fill = checker ? '#48525c' : '#404952';
        } else if (weather === 'rain') {
          fill = checker ? '#23302f' : '#1e2a29';
        } else if (weather === 'clear') {
          fill = checker ? '#314034' : '#2b392e';
        } else {
          fill = checker ? '#2c3932' : '#26332c';
        }
      }

      drawDiamond(ctx, sx, sy, tw - 0.6, th - 0.4);
      ctx.fillStyle = fill;
      ctx.fill();

      // Subtle tile line
      ctx.strokeStyle = isPath
        ? 'rgba(203, 168, 104, 0.16)'
        : buildMode
          ? 'rgba(203, 168, 104, 0.2)'
          : 'rgba(235, 227, 208, 0.05)';
      ctx.lineWidth = buildMode ? 1 : 0.7;
      ctx.stroke();

      // Inner stepping-stone ornament on path
      if (isPath) {
        drawDiamond(ctx, sx, sy, tw * 0.56, th * 0.56);
        ctx.strokeStyle = 'rgba(235, 227, 208, 0.08)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Hover highlight
      if (hoveredTile && hoveredTile.x === x && hoveredTile.y === y) {
        drawDiamond(ctx, sx, sy, tw - 2, th - 2);
        ctx.fillStyle = buildMode ? 'rgba(203, 168, 104, 0.22)' : 'rgba(235, 227, 208, 0.12)';
        ctx.fill();
        ctx.strokeStyle = buildMode ? 'rgba(235, 206, 136, 0.9)' : 'rgba(203, 168, 104, 0.65)';
        ctx.lineWidth = 1.6;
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
  hoveredPortal: boolean
) {
  const hw = TILE_W * 0.5 * zoom;
  const hh = TILE_H * 0.5 * zoom;
  const wallH = 38 * zoom;

  // Northeast back wall (along y = 0, x = 0..COLS-1)
  for (let x = 0; x < COURTYARD_GRID_COLS; x++) {
    const p0 = isoToScreen(x - 0.5, -0.5, originX, originY, zoom);
    const p1 = isoToScreen(x + 0.5, -0.5, originX, originY, zoom);

    // Wall body (粉墙)
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - wallH);
    ctx.lineTo(p0.sx, p0.sy - wallH);
    ctx.closePath();
    ctx.fillStyle = x % 2 === 0 ? '#d8cfbe' : '#cfc5b3';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 36, 30, 0.24)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Base plinth
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - 6 * zoom);
    ctx.lineTo(p0.sx, p0.sy - 6 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#4f5558';
    ctx.fill();

    // Dark tile coping (黛瓦)
    ctx.beginPath();
    ctx.moveTo(p0.sx - 2 * zoom, p0.sy - wallH + 1 * zoom);
    ctx.lineTo(p1.sx + 2 * zoom, p1.sy - wallH - 1 * zoom);
    ctx.lineTo(p1.sx + 2 * zoom, p1.sy - wallH - 9 * zoom);
    ctx.lineTo(p0.sx - 2 * zoom, p0.sy - wallH - 8 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#262d34';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 168, 104, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Northwest back wall (along x = 0, y = 0..ROWS-1), with Moon-Gate Portal at y = PORTAL_TILE.y
  for (let y = 0; y < COURTYARD_GRID_ROWS; y++) {
    const p0 = isoToScreen(-0.5, y - 0.5, originX, originY, zoom);
    const p1 = isoToScreen(-0.5, y + 0.5, originX, originY, zoom);
    const isPortal = y === PORTAL_TILE.y;

    const currentWallH = isPortal ? wallH + 22 * zoom : wallH;

    // Wall body
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - currentWallH);
    ctx.lineTo(p0.sx, p0.sy - currentWallH);
    ctx.closePath();
    ctx.fillStyle = isPortal ? '#dfd6c4' : y % 2 === 0 ? '#c6bdab' : '#bdb4a1';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 36, 30, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Base plinth
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p1.sx, p1.sy - 6 * zoom);
    ctx.lineTo(p0.sx, p0.sy - 6 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#43494c';
    ctx.fill();

    // Coping roof
    ctx.beginPath();
    ctx.moveTo(p0.sx + 2 * zoom, p0.sy - currentWallH);
    ctx.lineTo(p1.sx - 2 * zoom, p1.sy - currentWallH);
    ctx.lineTo(p1.sx - 2 * zoom, p1.sy - currentWallH - 9 * zoom);
    ctx.lineTo(p0.sx + 2 * zoom, p0.sy - currentWallH - 9 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#20262d';
    ctx.fill();
    ctx.strokeStyle = isPortal ? 'rgba(203, 168, 104, 0.55)' : 'rgba(203, 168, 104, 0.22)';
    ctx.lineWidth = isPortal ? 1.2 : 0.8;
    ctx.stroke();

    if (isPortal) {
      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5 - 24 * zoom;

      // Glowing golden-jade portal nebula inside Moon-Gate
      ctx.save();
      ctx.translate(mx, my);
      ctx.transform(1, -0.5, 0, 1, 0, 0);

      // Outer crimson/gold trim ring
      ctx.beginPath();
      ctx.arc(0, 0, 21 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#101622';
      ctx.fill();
      ctx.strokeStyle = hoveredPortal ? '#f0d394' : '#b93c34';
      ctx.lineWidth = 3 * zoom;
      ctx.stroke();

      // Inner swirling astral gradient
      const portalGrad = ctx.createRadialGradient(0, 0, 2 * zoom, 0, 0, 19 * zoom);
      portalGrad.addColorStop(0, hoveredPortal ? 'rgba(245, 224, 162, 0.92)' : 'rgba(218, 186, 118, 0.72)');
      portalGrad.addColorStop(0.55, hoveredPortal ? 'rgba(95, 164, 160, 0.75)' : 'rgba(68, 128, 132, 0.58)');
      portalGrad.addColorStop(1, 'rgba(12, 18, 28, 0.92)');
      ctx.beginPath();
      ctx.arc(0, 0, 18.5 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = portalGrad;
      ctx.fill();

      // Rotating Taiji/astral arcs
      ctx.rotate(time * 0.85);
      ctx.strokeStyle = 'rgba(248, 232, 190, 0.7)';
      ctx.lineWidth = 1.4 * zoom;
      ctx.beginPath();
      ctx.arc(0, 0, 11 * zoom, 0, Math.PI * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 11 * zoom, Math.PI, Math.PI * 1.8);
      ctx.stroke();
      ctx.restore();

      // Portal plaque label (lacquered antique tablet with double gilt border)
      const labelY = my - 41 * zoom + Math.sin(time * 2.2) * 2 * zoom;
      ctx.save();
      ctx.font = `400 ${Math.round(14 * zoom)}px "STXinwei", "华文新魏", "STLiti", "华文隶书", "Ma Shan Zheng", serif`;
      const text = '历代时空门';
      const tw = ctx.measureText(text).width + 20 * zoom;
      const th = 22 * zoom;
      ctx.fillStyle = hoveredPortal ? 'rgba(154, 42, 34, 0.96)' : 'rgba(22, 18, 14, 0.92)';
      ctx.strokeStyle = hoveredPortal ? '#f6dfb0' : '#cba868';
      ctx.lineWidth = 1.4;
      roundRect(ctx, mx - tw * 0.5, labelY - th * 0.5, tw, th, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 214, 156, 0.34)';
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

  void hw;
  void hh;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawSweptRoof(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  spanW: number,
  spanH: number,
  peakH: number,
  roofColor: string,
  trimColor = '#cba868'
) {
  const hw = spanW * 0.5;
  const hh = spanH * 0.5;

  // Underside shadow
  ctx.beginPath();
  ctx.moveTo(cx - hw, baseY);
  ctx.lineTo(cx, baseY + hh);
  ctx.lineTo(cx + hw, baseY);
  ctx.lineTo(cx, baseY - hh);
  ctx.closePath();
  ctx.fillStyle = '#181c22';
  ctx.fill();

  // Left roof slope with upturned eave curve
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH);
  ctx.quadraticCurveTo(cx - hw * 0.55, baseY - peakH * 0.4, cx - hw - 4, baseY - 2);
  ctx.lineTo(cx, baseY + hh + 3);
  ctx.closePath();
  ctx.fillStyle = roofColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Right roof slope (darker shade)
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH);
  ctx.quadraticCurveTo(cx + hw * 0.55, baseY - peakH * 0.4, cx + hw + 4, baseY - 2);
  ctx.lineTo(cx, baseY + hh + 3);
  ctx.closePath();
  ctx.fillStyle = '#1d242c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Subtle gold ridge highlight & finial
  ctx.beginPath();
  ctx.moveTo(cx - hw - 4, baseY - 2);
  ctx.quadraticCurveTo(cx - hw * 0.45, baseY - peakH * 0.44, cx, baseY - peakH);
  ctx.quadraticCurveTo(cx + hw * 0.45, baseY - peakH * 0.44, cx + hw + 4, baseY - 2);
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, baseY - peakH - 2, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = trimColor;
  ctx.fill();
}

export function drawStructure(
  ctx: CanvasRenderingContext2D,
  elementId: string,
  cx: number,
  cy: number,
  zoom: number,
  time: number,
  weather: WeatherMode,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  // Soft ground contact shadow for raised objects
  if (elementId !== 'lotus-pond') {
    ctx.beginPath();
    ctx.ellipse(2, 4, 28, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();
  }

  switch (elementId) {
    case 'academy-hall': {
      // Stone terrace plinth
      drawIsoBox(ctx, 0, 2, 66, 33, 9, '#9f998c', '#6e6a61', '#54514a', 'rgba(0,0,0,0.22)');
      // Main timber hall body
      drawIsoBox(ctx, 0, -24, 54, 27, 26, '#3b2e26', '#dfd4be', '#c7bba3', 'rgba(40,32,24,0.25)');
      // Glowing warm lattice window + doorway
      ctx.fillStyle = 'rgba(244, 198, 114, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-20, -14);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 3);
      ctx.lineTo(-20, -3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a2d24';
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(18, -14);
      ctx.lineTo(18, -1);
      ctx.lineTo(6, 5);
      ctx.closePath();
      ctx.fill();
      // Vermilion pillars
      ctx.strokeStyle = '#9c3a32';
      ctx.lineWidth = 2.4;
      for (const px of [-25, 0, 25]) {
        ctx.beginPath();
        ctx.moveTo(px, px === 0 ? -11 : -24);
        ctx.lineTo(px, px === 0 ? 15 : 2);
        ctx.stroke();
      }
      // Curved upturned roof
      drawSweptRoof(ctx, 0, -26, 76, 38, 28, weather === 'snow' ? '#aeb8c2' : '#2a343d', '#cba868');
      break;
    }

    case 'scroll-rack': {
      // Two-story library pavilion (经史藏阁)
      drawIsoBox(ctx, 0, 2, 58, 29, 7, '#8d877a', '#615c54', '#4a4740');
      drawIsoBox(ctx, 0, -22, 46, 23, 24, '#3a2b24', '#c96f5b', '#a85342');
      drawSweptRoof(ctx, 0, -22, 66, 32, 16, weather === 'snow' ? '#b8c2cc' : '#252d36', '#cba868');
      drawIsoBox(ctx, 0, -40, 34, 17, 18, '#3a2b24', '#dfd2ba', '#c0b299');
      // Glowing upper window
      ctx.fillStyle = 'rgba(248, 210, 128, 0.9)';
      ctx.fillRect(-10, -40, 8, 9);
      ctx.fillRect(4, -39, 7, 8);
      drawSweptRoof(ctx, 0, -43, 54, 27, 22, weather === 'snow' ? '#c2ccd6' : '#232b34', '#e0b86e');
      break;
    }

    case 'stargaze-platform': {
      // Two-tier carved Bagua stone altar + rotating golden armillary ring
      drawIsoBox(ctx, 0, 2, 62, 31, 9, '#8b8d8a', '#5f6362', '#474c4c', 'rgba(203,168,104,0.22)');
      drawIsoBox(ctx, 0, -7, 44, 22, 8, '#a4a69e', '#707470', '#585c58', 'rgba(203,168,104,0.28)');
      // Glowing etched Bagua disc
      ctx.save();
      ctx.translate(0, -8);
      ctx.scale(1, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224, 190, 118, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Rotating golden celestial sphere halo above altar
      ctx.save();
      ctx.translate(0, -34 + Math.sin(time * 2.1) * 3);
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224, 190, 118, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.rotate(time * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5, 0.3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246, 222, 162, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5, -0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f8e3aa';
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'lotus-pond': {
      // Sunken jade-ink water diamond with coping rim
      drawDiamond(ctx, 0, 0, TILE_W * 0.96, TILE_H * 0.96);
      ctx.fillStyle = '#6c7270';
      ctx.fill();
      drawDiamond(ctx, 0, 1, TILE_W * 0.84, TILE_H * 0.84);
      const waterGrad = ctx.createRadialGradient(-6, -2, 4, 0, 2, 40);
      waterGrad.addColorStop(0, weather === 'snow' ? '#587886' : '#3a7a7c');
      waterGrad.addColorStop(1, weather === 'rain' ? '#162d33' : '#1b474a');
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // Animated ripple rings
      const rPhase = (time * 0.55) % 1;
      ctx.save();
      ctx.scale(1, 0.5);
      ctx.beginPath();
      ctx.arc(-8, 2, 4 + rPhase * 18, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(182, 232, 228, ${(1 - rPhase) * 0.42})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Swimming tiny vermilion koi
      const koiAngle = time * 0.95;
      const kx = Math.cos(koiAngle) * 14;
      const ky = Math.sin(koiAngle) * 6;
      ctx.fillStyle = '#d95a48';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 4.2, 1.8, koiAngle + Math.PI * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Lotus pads & blossoms
      const pads = [
        { x: -12, y: -3, r: 7, bloom: true },
        { x: 11, y: 4, r: 6.5, bloom: false },
        { x: 4, y: -7, r: 5.5, bloom: true },
      ];
      for (const p of pads) {
        ctx.fillStyle = '#4c7c63';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.52, 0, 0.2, Math.PI * 1.9);
        ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.fill();
        if (p.bloom) {
          ctx.fillStyle = '#f2b8bc';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 3, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f8e09e';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 3, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'bamboo-grove': {
      // Swaying emerald-ink bamboo stalks
      const stalks = [
        { x: -14, h: 48, d: 0.4 },
        { x: -6, h: 58, d: 1.2 },
        { x: 2, h: 52, d: 2.1 },
        { x: 10, h: 62, d: 0.9 },
        { x: 16, h: 44, d: 1.8 },
      ];
      for (const s of stalks) {
        const sway = Math.sin(time * 1.5 + s.d) * 3.2;
        ctx.strokeStyle = '#6f9668';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(s.x, 4);
        ctx.quadraticCurveTo(s.x + sway * 0.4, -s.h * 0.5, s.x + sway, -s.h);
        ctx.stroke();

        // Leaf clusters
        ctx.fillStyle = '#7fa676';
        for (let k = 0; k < 3; k++) {
          const ly = -s.h + k * 9 + 4;
          const lx = s.x + sway * (1 - k * 0.18);
          ctx.beginPath();
          ctx.ellipse(lx + (k % 2 === 0 ? 6 : -6), ly, 7.5, 2.5, k % 2 === 0 ? -0.35 : 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'old-pine': {
      // Gnarled calligraphic trunk + layered cloud canopies
      ctx.strokeStyle = '#4a3d33';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-12, -16, 12, -26, -2, -44);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.lineTo(18, -32);
      ctx.moveTo(-4, -32);
      ctx.lineTo(-19, -36);
      ctx.stroke();

      const puffs = [
        { x: -18, y: -38, rx: 16, ry: 8, c: '#3f5f4f' },
        { x: 18, y: -34, rx: 15, ry: 7.5, c: '#3a5748' },
        { x: -2, y: -48, rx: 21, ry: 10, c: '#4d735d' },
        { x: 4, y: -53, rx: 14, ry: 7, c: weather === 'snow' ? '#d4dce2' : '#5e886d' },
      ];
      for (const p of puffs) {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'plum-tree': {
      // Twisted dark plum branch + pink-cinnabar blossoms + drifting petals
      ctx.strokeStyle = '#3b2c2a';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 6);
      ctx.quadraticCurveTo(-10, -14, 6, -32);
      ctx.quadraticCurveTo(14, -42, 22, -44);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.quadraticCurveTo(-14, -36, -20, -40);
      ctx.stroke();

      const blossoms = [
        [-18, -40], [-10, -34], [2, -36], [10, -42], [19, -45], [14, -33], [-4, -44], [6, -28],
      ];
      for (const [bx, by] of blossoms) {
        ctx.fillStyle = '#e08e93';
        ctx.beginPath();
        ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8d7d6';
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gently falling petal
      const fall = (time * 18) % 36;
      ctx.fillStyle = '#f0a6ab';
      ctx.beginPath();
      ctx.ellipse(-6 + Math.sin(time * 2) * 8, -32 + fall, 2.6, 1.3, time, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'stele-pavilion': {
      // 4-pillar square pavilion sheltering a stone stele
      drawIsoBox(ctx, 0, 2, 54, 27, 6, '#90918a', '#64665f', '#4c4e48');
      // Pillars
      ctx.strokeStyle = '#8b3a32';
      ctx.lineWidth = 2.6;
      for (const [px, py] of [[-18, -2], [18, -2], [-9, 8], [9, 8]]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - 26);
        ctx.stroke();
      }
      // Stone stele inside
      drawIsoBox(ctx, 0, -14, 14, 7, 16, '#b7b9b2', '#8e928b', '#6d716b');
      drawSweptRoof(ctx, 0, -25, 62, 31, 25, weather === 'snow' ? '#b8c3ce' : '#263139', '#cba868');
      break;
    }

    case 'alchemy-furnace': {
      // Bronze tripod incense burner with animated rising smoke wisps
      drawIsoBox(ctx, 0, 2, 30, 15, 5, '#7e7d75', '#585852', '#42423d');
      // Tripod legs
      ctx.strokeStyle = '#735333';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-8, -2); ctx.lineTo(-6, -12);
      ctx.moveTo(8, -2); ctx.lineTo(6, -12);
      ctx.moveTo(0, 1); ctx.lineTo(0, -12);
      ctx.stroke();
      // Bronze bowl
      ctx.fillStyle = '#9c7344';
      ctx.beginPath();
      ctx.ellipse(0, -15, 11, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c89b5d';
      ctx.beginPath();
      ctx.ellipse(0, -18, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ember glow
      ctx.fillStyle = 'rgba(244, 132, 68, 0.85)';
      ctx.beginPath();
      ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Rising curling incense smoke wisps
      for (let i = 0; i < 3; i++) {
        const sp = ((time * 0.45 + i * 0.33) % 1);
        const sx = Math.sin(sp * Math.PI * 2.5 + i) * 7 * sp;
        const sy = -22 - sp * 34;
        ctx.fillStyle = `rgba(232, 226, 212, ${(1 - sp) * 0.38})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 + sp * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'palace-lantern': {
      // Warm ground radial glow
      const glowAlpha = weather === 'rain' || weather === 'snow' ? 0.34 : 0.2;
      const glow = ctx.createRadialGradient(0, -4, 4, 0, -4, 48);
      glow.addColorStop(0, `rgba(248, 178, 92, ${glowAlpha})`);
      glow.addColorStop(1, 'rgba(248, 178, 92, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 48, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stand post
      ctx.fillStyle = '#5a564f';
      ctx.fillRect(-3, -24, 6, 26);
      drawIsoBox(ctx, 0, 2, 18, 9, 4, '#7d7a70', '#5a5851', '#44423c');
      // Glowing lantern chamber
      ctx.fillStyle = '#f8c46e';
      ctx.shadowColor = '#f49a42';
      ctx.shadowBlur = 14;
      roundRect(ctx, -6, -36, 12, 13, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Miniature tile cap
      drawSweptRoof(ctx, 0, -36, 24, 12, 9, '#2a2f36', '#cba868');
      break;
    }

    case 'guqin-table': {
      // Stone table + 2 stools + 7-string guqin + faint musical shimmer
      drawIsoBox(ctx, -18, 4, 12, 6, 7, '#a8aaa4', '#7b7e78', '#5c5f5a');
      drawIsoBox(ctx, 18, -2, 12, 6, 7, '#a8aaa4', '#7b7e78', '#5c5f5a');
      drawIsoBox(ctx, 0, -6, 34, 17, 10, '#babcb4', '#868981', '#676a63');
      // Guqin body
      ctx.strokeStyle = '#4e2f20';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.lineTo(10, -4);
      ctx.stroke();
      ctx.strokeStyle = '#e8cf94';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(9, -4);
      ctx.stroke();

      // Subtle music aura shimmer
      const mp = (time * 0.5) % 1;
      ctx.strokeStyle = `rgba(136, 198, 192, ${(1 - mp) * 0.35})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -10 - mp * 12, 8 + mp * 12, 3 + mp * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'crane-spirit': {
      // White red-crowned crane idling gently
      const bob = Math.sin(time * 2.3) * 1.6;
      ctx.strokeStyle = '#2d3136';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3, 2); ctx.lineTo(-3, -10);
      ctx.moveTo(3, 2); ctx.lineTo(2, -9);
      ctx.stroke();
      // White body
      ctx.fillStyle = '#efe9dc';
      ctx.beginPath();
      ctx.ellipse(0, -13 + bob, 9, 5.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Black tail tip
      ctx.fillStyle = '#24292e';
      ctx.beginPath();
      ctx.ellipse(-8, -11 + bob, 3.5, 2.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Slender neck + head
      ctx.strokeStyle = '#efe9dc';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(6, -15 + bob);
      ctx.quadraticCurveTo(10, -24 + bob, 6, -28 + bob);
      ctx.stroke();
      // Red crown
      ctx.fillStyle = '#c4453c';
      ctx.beginPath();
      ctx.arc(6, -29 + bob, 2.1, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.strokeStyle = '#cba868';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(7, -28 + bob);
      ctx.lineTo(13, -26 + bob);
      ctx.stroke();
      break;
    }

    default: {
      drawIsoBox(ctx, 0, 0, 42, 21, 14, '#cba868', '#967844', '#6f5932');
      break;
    }
  }

  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  zoom: number,
  time: number,
  robeColor: string,
  accentColor: string,
  label: string,
  isSage: boolean,
  isHovered: boolean,
  bobAmount = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  // Ground aura ring
  ctx.beginPath();
  ctx.ellipse(0, 2, isHovered ? 21 : 17, isHovered ? 10 : 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = isHovered ? 'rgba(203, 168, 104, 0.28)' : 'rgba(0, 0, 0, 0.34)';
  ctx.fill();
  if (isSage || isHovered) {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = isHovered ? 2 : 1.2;
    ctx.stroke();
  }

  const bob = Math.sin(time * (isSage ? 2.1 : 6.2)) * (isSage ? 1.2 : bobAmount);

  // Robe body
  ctx.fillStyle = robeColor;
  ctx.beginPath();
  ctx.moveTo(-9, 1 + bob * 0.4);
  ctx.quadraticCurveTo(-8, -16 + bob, -4, -22 + bob);
  ctx.lineTo(4, -22 + bob);
  ctx.quadraticCurveTo(8, -16 + bob, 9, 1 + bob * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Collar / sash trim
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-3, -21 + bob);
  ctx.lineTo(2, -11 + bob);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#ead9be';
  ctx.beginPath();
  ctx.arc(0, -27 + bob, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Topknot / hat
  ctx.fillStyle = isSage ? '#2c2723' : '#3a4654';
  ctx.beginPath();
  ctx.arc(0, -32 + bob, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Floating antique scroll-slip nameplate
  const labelY = -48 + bob;
  ctx.font = `400 13px "STKaiti", "华文楷体", "KaiTi", "楷体", "Noto Serif SC", serif`;
  const tw = ctx.measureText(label).width + 18;
  roundRect(ctx, -tw * 0.5, labelY - 9.5, tw, 19, 2);
  ctx.fillStyle = isHovered ? 'rgba(208, 174, 108, 0.96)' : 'rgba(18, 16, 14, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isHovered ? '#faeed0' : accentColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tiny cinnabar seal dot accent on left of sage slip
  if (isSage && !isHovered) {
    ctx.fillStyle = '#b93c34';
    ctx.fillRect(-tw * 0.5 + 3, labelY - 5, 2.2, 10);
  }

  ctx.fillStyle = isHovered ? '#161310' : '#f4ebd8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, isSage && !isHovered ? 1.5 : 0, labelY + 0.6);

  ctx.restore();
}

function drawWeatherParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherMode,
  time: number
) {
  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 208, 214, 0.34)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 73.1 - time * 140) % (w + 160) + (w + 160)) % (w + 160) - 80;
      const ry = ((i * 119.3 + time * 480) % (h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
      ctx.stroke();
    }
    ctx.restore();
  } else if (weather === 'snow') {
    ctx.save();
    for (let i = 0; i < 55; i++) {
      const sx = ((i * 91.7 + Math.sin(time * 0.8 + i) * 28) % w + w) % w;
      const sy = ((i * 67.3 + time * (32 + (i % 4) * 8)) % (h + 20)) - 10;
      const r = 1.6 + (i % 3) * 0.9;
      ctx.fillStyle = 'rgba(242, 238, 228, 0.62)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (weather === 'mist') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const mx = ((time * (14 + i * 3) + i * 340) % (w + 420)) - 210;
      const my = h * (0.28 + i * 0.16);
      const mist = ctx.createRadialGradient(mx, my, 10, mx, my, 210);
      mist.addColorStop(0, 'rgba(220, 226, 224, 0.06)');
      mist.addColorStop(1, 'rgba(220, 226, 224, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(mx - 210, my - 90, 420, 180);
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

  ctx.clearRect(0, 0, width, height);

  // 1. Sky, moon halo, far mountains
  drawAtmosphereSky(ctx, width, height, time, weather);

  // 2. Floating ink mountain cliff base + slab
  drawFloatingCliff(ctx, originX, originY, zoom, weather, time);

  // 3. Isometric ground tiles
  drawGroundTiles(ctx, originX, originY, zoom, weather, pathTiles, hoveredTile, buildMode);

  // 4. Back courtyard walls + Moon-Gate Time Portal
  drawBackWallsAndPortal(ctx, originX, originY, zoom, time, hoveredPortal);

  // 5. Ink ripple rings on ground
  for (const r of ripples) {
    const p = r.age / r.maxAge;
    const pos = isoToScreen(r.x, r.y, originX, originY, zoom);
    ctx.save();
    ctx.translate(pos.sx, pos.sy);
    ctx.scale(1, 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, (12 + p * 44) * zoom, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = 1 - p;
    ctx.lineWidth = 2 * zoom;
    ctx.stroke();
    ctx.restore();
  }

  // 6. Painter's algorithm depth-sorted entities (structures, sages, traveler, ghost preview)
  type DrawEntry = { depth: number; draw: () => void };
  const queue: DrawEntry[] = [];

  for (const item of items) {
    const pos = isoToScreen(item.x, item.y, originX, originY, zoom);
    const depth = item.x + item.y;
    queue.push({
      depth,
      draw: () => drawStructure(ctx, item.elementId, pos.sx, pos.sy, zoom, time, weather, 1),
    });
  }

  if (buildMode && hoveredTile && selectedTool !== 'erase') {
    const occupied = items.some((i) => i.x === hoveredTile.x && i.y === hoveredTile.y);
    if (!occupied) {
      const pos = isoToScreen(hoveredTile.x, hoveredTile.y, originX, originY, zoom);
      queue.push({
        depth: hoveredTile.x + hoveredTile.y + 0.05,
        draw: () =>
          drawStructure(ctx, selectedTool, pos.sx, pos.sy, zoom, time, weather, 0.62),
      });
    }
  }

  if (showSages && !buildMode) {
    for (const actor of sages) {
      const pos = isoToScreen(actor.x, actor.y, originX, originY, zoom);
      const schoolColor = SCHOOL_META[actor.sage.school].color;
      const robeColor =
        actor.sage.school === 'dao'
          ? '#344149'
          : actor.sage.school === 'buddhism'
            ? '#6c5842'
            : '#4a3531';
      queue.push({
        depth: actor.x + actor.y + 0.15,
        draw: () =>
          drawCharacter(
            ctx,
            pos.sx,
            pos.sy,
            zoom,
            time,
            robeColor,
            schoolColor,
            `${actor.sage.name} · ${actor.sage.symbol}`,
            true,
            hoveredSageId === actor.sage.id,
            0
          ),
      });
    }
  }

  // Traveler avatar
  const trPos = isoToScreen(traveler.x, traveler.y, originX, originY, zoom);
  queue.push({
    depth: traveler.x + traveler.y + 0.2,
    draw: () =>
      drawCharacter(
        ctx,
        trPos.sx,
        trPos.sy,
        zoom,
        time,
        '#d9cfbc',
        '#cba868',
        '行者',
        false,
        false,
        traveler.moving ? 2.6 : 0.7
      ),
  });

  queue.sort((a, b) => a.depth - b.depth);
  for (const entry of queue) {
    entry.draw();
  }

  // 7. Weather overlay particles
  drawWeatherParticles(ctx, width, height, weather, time);

  // 8. Floating poetic texts
  for (const ft of floatingTexts) {
    const p = ft.age / ft.maxAge;
    const pos = isoToScreen(ft.x, ft.y, originX, originY, zoom);
    ctx.save();
    ctx.globalAlpha = 1 - p * p;
    ctx.font = `400 ${Math.round(17 * Math.max(0.88, zoom))}px "Ma Shan Zheng", "STXingkai", "华文行楷", "STKaiti", "KaiTi", serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0d1014';
    ctx.fillText(ft.text, pos.sx + 1.2, pos.sy - 58 * zoom - p * 34 * zoom + 1.2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pos.sx, pos.sy - 58 * zoom - p * 34 * zoom);
    ctx.restore();
  }
}
