import { COURTYARD_GRID_COLS, COURTYARD_GRID_ROWS } from '../data/courtyardCatalog';
import type { PlacedItem, Sage, WeatherMode } from '../types/world';

export const TILE_W = 96;
export const TILE_H = 48;
export const UPPER_TERRACE_ELEV = 18;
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

export type SceneEntityHit =
  | { kind: 'portal' }
  | { kind: 'sage'; sage: Sage; x: number; y: number }
  | null;

export interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  originX: number;
  originY: number;
  panX: number;
  panY: number;
  parallaxX: number;
  parallaxY: number;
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

/**
 * Returns vertical pixel elevation (in unzoomed space) for a grid coordinate.
 * Northern sanctuary terrace (y <= 1) is raised by UPPER_TERRACE_ELEV.
 * Stone stairs at x in [3.5, 5.5], y in (1.15, 1.75) smoothly descend.
 */
export function getTileElevation(gx: number, gy: number): number {
  if (gy <= 1.15) return UPPER_TERRACE_ELEV;
  if (gy < 1.75 && gx >= 3.45 && gx <= 5.55) {
    const t = (gy - 1.15) / 0.6;
    return UPPER_TERRACE_ELEV * (1 - t);
  }
  return 0;
}

export function isoToScreen(
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  elev?: number
): { sx: number; sy: number } {
  const e = elev !== undefined ? elev : getTileElevation(gx, gy);
  const hw = TILE_W * 0.5 * zoom;
  const hh = TILE_H * 0.5 * zoom;
  return {
    sx: originX + (gx - gy) * hw,
    sy: originY + (gx + gy) * hh - e * zoom,
  };
}

/**
 * Elevation-aware screen-to-grid hit test: checks the raised upper terrace first,
 * then falls back to the lower garden plane.
 */
export function screenToIso(
  sx: number,
  sy: number,
  originX: number,
  originY: number,
  zoom: number
): { gx: number; gy: number } {
  const hw = TILE_W * 0.5 * zoom;
  const hh = TILE_H * 0.5 * zoom;

  const dxU = sx - originX;
  const dyU = sy - originY + UPPER_TERRACE_ELEV * zoom;
  const gxU = (dxU / hw + dyU / hh) * 0.5;
  const gyU = (dyU / hh - dxU / hw) * 0.5;
  if (
    Math.round(gyU) >= 0 &&
    Math.round(gyU) <= 1 &&
    Math.round(gxU) >= 0 &&
    Math.round(gxU) < COURTYARD_GRID_COLS
  ) {
    return { gx: gxU, gy: gyU };
  }

  const dx = sx - originX;
  const dy = sy - originY;
  return {
    gx: (dx / hw + dy / hh) * 0.5,
    gy: (dy / hh - dx / hw) * 0.5,
  };
}

/**
 * Exact screen-space hit-testing for upright entities (sages + nameplates, Moon-Gate portal).
 * Checked front-to-back in depth order so hovering/clicking a figure never hits the ground tile behind it.
 */
export function hitTestSceneEntities(
  sx: number,
  sy: number,
  originX: number,
  originY: number,
  zoom: number,
  sages: SageActor[],
  showSages: boolean,
  buildMode: boolean
): SceneEntityHit {
  if (buildMode) return null;

  // 1. Check sages front-to-back (higher x+y is closer to camera)
  if (showSages) {
    const ordered = [...sages].sort((a, b) => b.x + b.y - (a.x + a.y));
    for (const actor of ordered) {
      const pos = isoToScreen(actor.x, actor.y, originX, originY, zoom);
      const halfW = 28 * zoom;
      const topY = pos.sy - 66 * zoom;
      const botY = pos.sy + 10 * zoom;
      if (sx >= pos.sx - halfW && sx <= pos.sx + halfW && sy >= topY && sy <= botY) {
        return { kind: 'sage', sage: actor.sage, x: actor.x, y: actor.y };
      }
    }
  }

  // 2. Check Moon-Gate Time Portal ellipse + plaque tablet
  const p0 = isoToScreen(-0.5, PORTAL_TILE.y - 0.5, originX, originY, zoom, 0);
  const p1 = isoToScreen(-0.5, PORTAL_TILE.y + 0.5, originX, originY, zoom, 0);
  const mx = (p0.sx + p1.sx) * 0.5;
  const my = (p0.sy + p1.sy) * 0.5 - 27 * zoom;
  if (
    sx >= mx - 46 * zoom &&
    sx <= mx + 46 * zoom &&
    sy >= my - 62 * zoom &&
    sy <= my + 30 * zoom
  ) {
    return { kind: 'portal' };
  }

  return null;
}

export function getDefaultOrigin(
  width: number,
  height: number,
  zoom: number,
  panX = 0,
  panY = 0
): { originX: number; originY: number } {
  const gridSpanH = (COURTYARD_GRID_COLS + COURTYARD_GRID_ROWS) * (TILE_H * 0.5) * zoom;
  const gridOffsetCenterX = (COURTYARD_GRID_ROWS - COURTYARD_GRID_COLS) * (TILE_W * 0.25) * zoom;
  return {
    originX: width * 0.5 + gridOffsetCenterX + panX,
    originY: height * 0.5 - gridSpanH * 0.5 + 18 * zoom + panY,
  };
}

export function buildScenicPathTiles(): Set<string> {
  const s = new Set<string>();
  const coords = [
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
    [4, 1], [5, 1], [4, 2], [5, 2],
    [4, 4], [4, 5], [4, 6], [4, 7],
    [3, 4], [3, 5],
    [6, 4], [7, 4],
  ];
  for (const [x, y] of coords) {
    s.add(`${x},${y}`);
  }
  return s;
}

/**
 * Spreads the 6 sages across distinct scenic zones with generous spacing
 * so their silhouettes and compact nameplates never overlap.
 */
export function assignSagePositions(sages: Sage[], items: PlacedItem[]): SageActor[] {
  const occupied = new Set(items.map((i) => `${i.x},${i.y}`));
  occupied.add(`${PORTAL_TILE.x},${PORTAL_TILE.y}`);
  occupied.add('4,2');
  occupied.add('5,2');
  occupied.add('4,4');

  const preferred: Record<string, { x: number; y: number }> = {
    laozi: { x: 7, y: 2 },        // near 观星道台
    confucius: { x: 3, y: 2 },    // near 书院草堂 / 经史藏阁
    xuanzang: { x: 1, y: 4 },     // near 历代时空门 & 梅树
    wangyangming: { x: 2, y: 6 }, // near 古琴石桌
    huineng: { x: 6, y: 6 },      // near 荷花禅池
    zhuangzi: { x: 8, y: 5 },     // near 竹林 & 碑亭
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
          if (nx < 1 || nx >= COURTYARD_GRID_COLS || ny < 2 || ny >= COURTYARD_GRID_ROWS) continue;
          const k = `${nx},${ny}`;
          if (!occupied.has(k) && !used.has(k)) {
            // Prefer cells not immediately adjacent to another sage
            let tooClose = false;
            for (const uk of used) {
              const [ux, uy] = uk.split(',').map(Number);
              if (Math.abs(ux - nx) + Math.abs(uy - ny) <= 1) {
                tooClose = true;
                break;
              }
            }
            if (!tooClose || r >= 3) return { x: nx, y: ny };
          }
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

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy);
  ctx.lineTo(cx, cy + h * 0.5);
  ctx.lineTo(cx - w * 0.5, cy);
  ctx.closePath();
}

export function drawIsoBox(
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
): void {
  const hw = w * 0.5;
  const hh = h * 0.5;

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

  drawDiamond(ctx, cx, cy, w, h);
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}
