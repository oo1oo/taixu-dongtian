import { SCHOOL_META } from '../data/sages';
import type { Sage, WeatherMode } from '../types/world';
import { drawDiamond, drawIsoBox, roundRect, TILE_H, TILE_W } from './isoMath';

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  ox = 5,
  oy = 4,
  opacity = 0.28
): void {
  const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, rx);
  g.addColorStop(0, `rgba(18, 22, 24, ${opacity})`);
  g.addColorStop(0.7, `rgba(18, 22, 24, ${opacity * 0.45})`);
  g.addColorStop(1, 'rgba(18, 22, 24, 0)');
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDetailedRoof(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  spanW: number,
  spanH: number,
  peakH: number,
  style: 'xieshan' | 'pointed',
  weather: WeatherMode,
  trimColor = '#cba868'
): void {
  const hw = spanW * 0.5;
  const hh = spanH * 0.5;
  const isSnow = weather === 'snow';
  const isLightDay = weather === 'mist' || weather === 'clear';

  // Deep eave overhang shadow (檐下阴影)
  ctx.beginPath();
  ctx.moveTo(cx - hw, baseY + 1);
  ctx.lineTo(cx, baseY + hh + 2);
  ctx.lineTo(cx + hw, baseY + 1);
  ctx.lineTo(cx, baseY - hh);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 18, 22, 0.78)';
  ctx.fill();

  const ridgeHalf = style === 'xieshan' ? hw * 0.26 : 0;

  // Left sunlit roof slope
  const leftGrad = ctx.createLinearGradient(cx - hw, baseY, cx, baseY - peakH);
  if (isSnow) {
    leftGrad.addColorStop(0, '#cfd8df');
    leftGrad.addColorStop(0.6, '#b5c2cc');
    leftGrad.addColorStop(1, '#dce4ea');
  } else {
    leftGrad.addColorStop(0, isLightDay ? '#35434d' : '#2a3640');
    leftGrad.addColorStop(0.55, isLightDay ? '#2b3842' : '#212b34');
    leftGrad.addColorStop(1, isLightDay ? '#42525c' : '#31404a');
  }
  ctx.beginPath();
  ctx.moveTo(cx - ridgeHalf, baseY - peakH);
  ctx.quadraticCurveTo(cx - hw * 0.62, baseY - peakH * 0.34, cx - hw - 6, baseY - 3);
  ctx.quadraticCurveTo(cx - hw * 0.45, baseY + hh * 0.62, cx, baseY + hh + 4);
  ctx.lineTo(cx, baseY - peakH + (style === 'xieshan' ? 1 : 0));
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right shaded roof slope
  const rightGrad = ctx.createLinearGradient(cx, baseY - peakH, cx + hw, baseY);
  if (isSnow) {
    rightGrad.addColorStop(0, '#adb9c4');
    rightGrad.addColorStop(1, '#8c9ba8');
  } else {
    rightGrad.addColorStop(0, isLightDay ? '#232e36' : '#1b242c');
    rightGrad.addColorStop(1, isLightDay ? '#171f26' : '#11171d');
  }
  ctx.beginPath();
  ctx.moveTo(cx + ridgeHalf, baseY - peakH);
  ctx.quadraticCurveTo(cx + hw * 0.62, baseY - peakH * 0.34, cx + hw + 6, baseY - 3);
  ctx.quadraticCurveTo(cx + hw * 0.45, baseY + hh * 0.62, cx, baseY + hh + 4);
  ctx.lineTo(cx, baseY - peakH + (style === 'xieshan' ? 1 : 0));
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Individual curved tile ribs (瓦垄)
  ctx.strokeStyle = isSnow ? 'rgba(90, 110, 128, 0.28)' : 'rgba(10, 14, 18, 0.42)';
  ctx.lineWidth = 0.85;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const rxL = cx - ridgeHalf * t;
    const exL = cx - hw * t - 2;
    const eyL = baseY + hh * (1 - t) + 1;
    ctx.beginPath();
    ctx.moveTo(rxL, baseY - peakH);
    ctx.quadraticCurveTo((rxL + exL) * 0.5, baseY - peakH * 0.32 + t * 2, exL, eyL);
    ctx.stroke();

    const rxR = cx + ridgeHalf * t;
    const exR = cx + hw * t + 2;
    const eyR = baseY + hh * (1 - t) + 1;
    ctx.beginPath();
    ctx.moveTo(rxR, baseY - peakH);
    ctx.quadraticCurveTo((rxR + exR) * 0.5, baseY - peakH * 0.32 + t * 2, exR, eyR);
    ctx.stroke();
  }

  // Swept upturned corner eaves (飞檐翘角) & gilt ridge trim
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - hw - 8, baseY - 6);
  ctx.quadraticCurveTo(cx - hw * 0.52, baseY - peakH * 0.38, cx - ridgeHalf, baseY - peakH);
  ctx.lineTo(cx + ridgeHalf, baseY - peakH);
  ctx.quadraticCurveTo(cx + hw * 0.52, baseY - peakH * 0.38, cx + hw + 8, baseY - 6);
  ctx.stroke();

  // Center front hip ridge
  ctx.strokeStyle = isSnow ? 'rgba(220, 232, 240, 0.65)' : 'rgba(203, 168, 104, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - peakH);
  ctx.lineTo(cx, baseY + hh + 4);
  ctx.stroke();

  // Ridge finials (吻兽 / 宝顶)
  ctx.fillStyle = trimColor;
  if (style === 'xieshan') {
    for (const dx of [-ridgeHalf, ridgeHalf]) {
      ctx.beginPath();
      ctx.arc(cx + dx, baseY - peakH - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, baseY - peakH - 2.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Gourd spire finial for pavilions
    ctx.beginPath();
    ctx.moveTo(cx, baseY - peakH - 11);
    ctx.lineTo(cx - 2.8, baseY - peakH - 2);
    ctx.lineTo(cx + 2.8, baseY - peakH - 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, baseY - peakH - 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle snow edge highlight
  if (isSnow) {
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - hw - 6, baseY - 3);
    ctx.quadraticCurveTo(cx - hw * 0.45, baseY + hh * 0.62, cx, baseY + hh + 4);
    ctx.quadraticCurveTo(cx + hw * 0.45, baseY + hh * 0.62, cx + hw + 6, baseY - 3);
    ctx.stroke();
  }
}

function drawLatticeWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skew: number,
  warmIntensity: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + w * skew);
  ctx.lineTo(x + w, y + w * skew + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  const wg = ctx.createLinearGradient(x, y, x + w, y + h);
  wg.addColorStop(0, `rgba(255, 224, 152, ${warmIntensity})`);
  wg.addColorStop(1, `rgba(228, 160, 74, ${warmIntensity * 0.85})`);
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = '#5d2f24';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Mullion grid
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + w * skew * 0.5);
  ctx.lineTo(x + w * 0.5, y + w * skew * 0.5 + h);
  ctx.moveTo(x, y + h * 0.5);
  ctx.lineTo(x + w, y + w * skew + h * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawInkFoliageCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  baseColor: string,
  highlightColor: string,
  shadowColor: string,
  snowCap = false
): void {
  // Base shadow underside
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.ellipse(cx + 1, cy + 3, rx * 0.96, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Multi-layered painterly brush dabs
  const dabs = [
    [-0.45, 0.1, 0.55, 0.65],
    [0.42, 0.08, 0.52, 0.6],
    [-0.1, -0.18, 0.66, 0.72],
    [0.18, -0.25, 0.5, 0.55],
    [-0.28, -0.22, 0.46, 0.52],
  ];
  ctx.fillStyle = baseColor;
  for (const [dx, dy, srX, srY] of dabs) {
    ctx.beginPath();
    ctx.ellipse(cx + rx * dx, cy + ry * dy, rx * srX, ry * srY, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight crown
  ctx.fillStyle = snowCap ? 'rgba(232, 238, 244, 0.88)' : highlightColor;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.12, cy - ry * 0.32, rx * 0.58, ry * 0.48, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.25, cy - ry * 0.2, rx * 0.36, ry * 0.32, 0.14, 0, Math.PI * 2);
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
  alpha = 1,
  pondSet?: Set<string>,
  tileX = 0,
  tileY = 0
): void {
  const isNightLike = weather === 'rain' || weather === 'snow';
  const warmGlow = isNightLike ? 0.96 : 0.78;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  if (elementId !== 'lotus-pond') {
    drawGroundShadow(ctx, 34, 16, 6, 5, weather === 'clear' ? 0.34 : 0.25);
  }

  switch (elementId) {
    case 'academy-hall': {
      // Grand raised stone foundation plinth with front carved steps
      drawIsoBox(ctx, 0, 4, 78, 39, 10, '#aca392', '#7e776a', '#5f5a50', 'rgba(30,26,22,0.22)');
      // Stone steps descending front-left
      drawIsoBox(ctx, -12, 20, 20, 10, 4, '#b8afa0', '#847c6e', '#655f54');

      // White-washed timber hall body (粉墙木构)
      drawIsoBox(ctx, 0, -26, 64, 32, 30, '#3a2c24', '#e8dec9', '#d2c5ae', 'rgba(46,38,28,0.25)');

      // Timber dado base skirting
      ctx.fillStyle = '#5c4b3c';
      ctx.beginPath();
      ctx.moveTo(-32, 0); ctx.lineTo(0, 16); ctx.lineTo(0, 20); ctx.lineTo(-32, 4); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#483a2e';
      ctx.beginPath();
      ctx.moveTo(0, 16); ctx.lineTo(32, 0); ctx.lineTo(32, 4); ctx.lineTo(0, 20); ctx.closePath();
      ctx.fill();

      // Glowing lattice windows & double wooden doorway
      drawLatticeWindow(ctx, -24, -14, 13, 14, 0.5, warmGlow);
      drawLatticeWindow(ctx, 11, -7, 13, 14, -0.5, warmGlow * 0.92);
      // Warm doorway
      ctx.fillStyle = '#4c261e';
      ctx.beginPath();
      ctx.moveTo(-7, -3); ctx.lineTo(5, 3); ctx.lineTo(5, 17); ctx.lineTo(-7, 11); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(248, 202, 114, ${warmGlow * 0.55})`;
      ctx.beginPath();
      ctx.moveTo(-5, -1); ctx.lineTo(3, 3); ctx.lineTo(3, 15); ctx.lineTo(-5, 11); ctx.closePath();
      ctx.fill();

      // Vermilion pillars with carved white stone bases
      ctx.strokeStyle = '#9c362c';
      ctx.lineWidth = 2.8;
      for (const [px, topY, botY] of [[-30, -24, 5], [-10, -14, 15], [10, -14, 15], [30, -24, 5]]) {
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.lineTo(px, botY);
        ctx.stroke();
        ctx.fillStyle = '#b9b2a4';
        ctx.beginPath();
        ctx.ellipse(px, botY + 1, 3.1, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Eave miniature hanging red lantern swaying gently
      const sw = Math.sin(time * 2.1) * 1.4;
      ctx.strokeStyle = '#33241c';
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(-18 + sw, -16); ctx.stroke();
      ctx.fillStyle = '#d44c3c';
      ctx.beginPath(); ctx.ellipse(-18 + sw, -14, 2.8, 3.6, 0, 0, Math.PI * 2); ctx.fill();

      // Ornate curved upturned xieshan roof
      drawDetailedRoof(ctx, 0, -28, 92, 46, 32, 'xieshan', weather, '#d4af64');
      break;
    }

    case 'scroll-rack': {
      // Grand 2-story library pagoda (经史藏阁)
      drawIsoBox(ctx, 0, 4, 70, 35, 9, '#9e9788', '#706a5f', '#545047');
      // Ground floor
      drawIsoBox(ctx, 0, -22, 56, 28, 26, '#382a23', '#be5a4a', '#9c4336', 'rgba(30,20,18,0.24)');
      drawLatticeWindow(ctx, -21, -12, 11, 12, 0.5, warmGlow);
      drawLatticeWindow(ctx, 10, -6, 11, 12, -0.5, warmGlow * 0.9);
      drawDetailedRoof(ctx, 0, -23, 76, 38, 17, 'xieshan', weather, '#cba868');

      // Upper floor balcony balustrade
      drawIsoBox(ctx, 0, -40, 44, 22, 20, '#362720', '#e6d9c1', '#ccc0a8', 'rgba(38,30,22,0.25)');
      ctx.strokeStyle = '#9c362c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-24, -27); ctx.lineTo(0, -15); ctx.lineTo(24, -27);
      ctx.stroke();

      // Glowing upper reading chamber windows
      drawLatticeWindow(ctx, -15, -36, 9, 10, 0.5, warmGlow);
      drawLatticeWindow(ctx, 6, -32, 9, 10, -0.5, warmGlow);

      drawDetailedRoof(ctx, 0, -43, 66, 33, 25, 'xieshan', weather, '#e3be72');
      break;
    }

    case 'stargaze-platform': {
      // Two-tier white-marble octagonal altar + rotating golden armillary sphere
      drawIsoBox(ctx, 0, 5, 72, 36, 10, '#c8c5b8', '#99978c', '#747269', 'rgba(60,56,46,0.24)');
      drawIsoBox(ctx, 0, -6, 52, 26, 9, '#d8d5c8', '#aba89c', '#858278', 'rgba(203,168,104,0.32)');

      // Corner marble balusters
      ctx.fillStyle = '#e5e2d6';
      for (const [bx, by] of [[-25, -6], [25, -6], [0, 7], [0, -19]]) {
        ctx.fillRect(bx - 1.5, by - 7, 3, 7);
        ctx.beginPath(); ctx.arc(bx, by - 8, 2, 0, Math.PI * 2); ctx.fill();
      }

      // Etched gilt Bagua ring inlaid on platform
      ctx.save();
      ctx.translate(0, -6);
      ctx.scale(1, 0.5);
      ctx.strokeStyle = 'rgba(208, 170, 96, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(time * 0.15);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.stroke();
      }
      ctx.restore();

      // Levitating golden armillary sphere (浑天仪)
      const hoverY = -39 + Math.sin(time * 2.0) * 3.5;
      ctx.save();
      ctx.translate(0, hoverY);

      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      halo.addColorStop(0, 'rgba(248, 224, 158, 0.42)');
      halo.addColorStop(1, 'rgba(248, 224, 158, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = '#d9ae5e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();

      ctx.rotate(time * 0.72);
      ctx.strokeStyle = '#f5da94';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 6, 0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 6, -0.85, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff0be';
      ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }

    case 'lotus-pond': {
      const hasN = pondSet?.has(`${tileX},${tileY - 1}`) ?? false;
      const hasS = pondSet?.has(`${tileX},${tileY + 1}`) ?? false;
      const hasW = pondSet?.has(`${tileX - 1},${tileY}`) ?? false;
      const hasE = pondSet?.has(`${tileX + 1},${tileY}`) ?? false;

      // Natural ink-stone outer coping rim
      drawDiamond(ctx, 0, 0, TILE_W * 1.01, TILE_H * 1.01);
      ctx.fillStyle = weather === 'snow' ? '#9aa5ad' : '#676d68';
      ctx.fill();

      // Seamless celadon-jade water surface
      const wScaleX = hasW && hasE ? 1.04 : 0.9;
      const wScaleY = hasN && hasS ? 1.04 : 0.9;
      drawDiamond(ctx, 0, 2, TILE_W * wScaleX, TILE_H * wScaleY);
      const wg = ctx.createRadialGradient(-8, -2, 4, 0, 3, 46);
      if (weather === 'snow') {
        wg.addColorStop(0, '#5a7f8c');
        wg.addColorStop(1, '#264250');
      } else if (weather === 'rain') {
        wg.addColorStop(0, '#3a6f75');
        wg.addColorStop(1, '#17363d');
      } else {
        wg.addColorStop(0, '#5ea19c');
        wg.addColorStop(0.65, '#337476');
        wg.addColorStop(1, '#1f4f54');
      }
      ctx.fillStyle = wg;
      ctx.fill();

      // Animated expanding concentric ripples
      for (let i = 0; i < 2; i++) {
        const rp = (time * 0.45 + i * 0.5) % 1;
        ctx.save();
        ctx.scale(1, 0.5);
        ctx.beginPath();
        ctx.arc(i === 0 ? -9 : 11, i === 0 ? 4 : -4, 3 + rp * 18, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(220, 245, 240, ${(1 - rp) * 0.46})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      // Two undulating vermilion-gold koi fish
      for (let k = 0; k < 2; k++) {
        const ang = time * (k === 0 ? 0.85 : -0.62) + k * 2.2;
        const kx = Math.cos(ang) * (k === 0 ? 15 : 11);
        const ky = Math.sin(ang) * (k === 0 ? 7 : 5) + 2;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(ang + Math.PI * 0.5 * (k === 0 ? 1 : -1));
        ctx.fillStyle = k === 0 ? '#d95442' : '#e69b4a';
        ctx.beginPath(); ctx.ellipse(0, 0, 5.2, 2.0, 0, 0, Math.PI * 2); ctx.fill();
        const wag = Math.sin(time * 9 + k * 3) * 1.8;
        ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.lineTo(-8.5, wag - 1.8); ctx.lineTo(-8.5, wag + 1.8); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Layered lotus leaves & ivory-pink blossoms
      const pads = [
        { x: -15, y: -3, r: 8.5, bloom: true },
        { x: 14, y: 4, r: 7.5, bloom: false },
        { x: 6, y: -9, r: 6.5, bloom: true },
        { x: -5, y: 9, r: 6.0, bloom: false },
      ];
      for (const p of pads) {
        ctx.fillStyle = '#406c55';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 1, p.r, p.r * 0.54, 0, 0.25, Math.PI * 1.85);
        ctx.lineTo(p.x, p.y + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5c8f6e';
        ctx.beginPath();
        ctx.ellipse(p.x - 0.8, p.y, p.r * 0.88, p.r * 0.46, 0, 0.25, Math.PI * 1.85);
        ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.fill();
        if (p.bloom) {
          ctx.fillStyle = '#efc0c3';
          ctx.beginPath(); ctx.ellipse(p.x, p.y - 3, 4.6, 2.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fbe8e6';
          ctx.beginPath(); ctx.arc(p.x, p.y - 4.2, 2.7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#efd27a';
          ctx.beginPath(); ctx.arc(p.x, p.y - 4.2, 1.1, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }

    case 'bamboo-grove': {
      // Mossy rock base
      drawInkFoliageCluster(ctx, 0, 3, 22, 9, '#4c6551', '#658168', '#2d3f32', weather === 'snow');
      const stalks = [
        { x: -18, h: 56, d: 0.2, c: '#486b4a' },
        { x: -11, h: 68, d: 1.0, c: '#5a8256' },
        { x: -3, h: 60, d: 1.9, c: '#3f6043' },
        { x: 4, h: 74, d: 0.7, c: '#658f5f' },
        { x: 12, h: 64, d: 2.3, c: '#4e744e' },
        { x: 19, h: 52, d: 1.5, c: '#5f875a' },
        { x: -6, h: 48, d: 2.8, c: '#709866' },
      ];
      for (const s of stalks) {
        const sway = Math.sin(time * 1.45 + s.d) * 3.8;
        ctx.strokeStyle = s.c;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(s.x, 4);
        ctx.quadraticCurveTo(s.x + sway * 0.45, -s.h * 0.5, s.x + sway, -s.h);
        ctx.stroke();

        // Bamboo culm nodes
        ctx.strokeStyle = 'rgba(220, 232, 200, 0.42)';
        ctx.lineWidth = 1;
        for (let n = 1; n <= 4; n++) {
          const t = n / 5;
          const nx = s.x + sway * t * t;
          const ny = 4 - s.h * t;
          ctx.beginPath(); ctx.moveTo(nx - 2.2, ny); ctx.lineTo(nx + 2.2, ny); ctx.stroke();
        }

        // Calligraphic sharp-tipped bamboo leaf sprays
        ctx.fillStyle = weather === 'snow' ? '#cad6d2' : s.c;
        for (let k = 0; k < 4; k++) {
          const ly = -s.h + k * 10 + 3;
          const lx = s.x + sway * (1 - k * 0.14);
          const dir = (k + Math.round(s.d * 2)) % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(lx + dir * 7.5, ly, 8.8, 2.2, dir * -0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(lx + dir * 5.2, ly + 3.2, 6.2, 1.8, dir * 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'old-pine': {
      // Exposed gnarled roots & calligraphic S-curve trunk
      ctx.strokeStyle = '#3f3126';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 7);
      ctx.quadraticCurveTo(0, 4, 8, 6);
      ctx.moveTo(0, 5);
      ctx.bezierCurveTo(-16, -16, 16, -28, -4, -52);
      ctx.stroke();

      // Trunk bark highlight
      ctx.strokeStyle = '#665242';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.bezierCurveTo(-14, -16, 14, -28, -5, -50);
      ctx.stroke();

      // Sweeping horizontal boughs
      ctx.strokeStyle = '#3c2e24';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(2, -28); ctx.quadraticCurveTo(16, -30, 26, -34);
      ctx.moveTo(-4, -36); ctx.quadraticCurveTo(-18, -38, -28, -40);
      ctx.moveTo(-1, -48); ctx.lineTo(14, -56);
      ctx.stroke();

      // Mineral-green ink cloud pine needle tiers (青绿松针云团)
      const isSnow = weather === 'snow';
      drawInkFoliageCluster(ctx, -26, -42, 18, 9, '#3e6350', '#5b8a6b', '#223a2e', isSnow);
      drawInkFoliageCluster(ctx, 25, -36, 17, 8.5, '#3b5e4c', '#568566', '#1f362a', isSnow);
      drawInkFoliageCluster(ctx, -6, -54, 24, 11, '#467058', '#689c78', '#264234', isSnow);
      drawInkFoliageCluster(ctx, 12, -59, 16, 8.5, '#4d7a60', '#71a681', '#284536', isSnow);
      break;
    }

    case 'plum-tree': {
      // Calligraphic ink crooked trunk
      ctx.strokeStyle = '#2e2220';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 7);
      ctx.quadraticCurveTo(-14, -14, 4, -34);
      ctx.quadraticCurveTo(16, -46, 28, -48);
      ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(1, -28);
      ctx.quadraticCurveTo(-16, -38, -25, -42);
      ctx.moveTo(8, -40);
      ctx.quadraticCurveTo(4, -54, 10, -60);
      ctx.stroke();

      // Cinnabar & blush-pink plum blossom clusters
      const blooms = [
        [-24, -43, 6], [-15, -37, 5.5], [-4, -44, 6.2], [6, -56, 5.8],
        [12, -60, 5.2], [18, -46, 6.4], [27, -48, 5.4], [10, -34, 5],
        [-10, -49, 4.8], [2, -41, 5.6],
      ];
      for (const [bx, by, r] of blooms) {
        ctx.fillStyle = '#c85b62';
        ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#eba4aa';
        ctx.beginPath(); ctx.arc(bx - 1.2, by - 1, r * 0.68, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fce8e6';
        ctx.beginPath(); ctx.arc(bx - 1.8, by - 1.5, r * 0.34, 0, Math.PI * 2); ctx.fill();
      }

      // Gently drifting falling petals
      for (let i = 0; i < 3; i++) {
        const fall = (time * (14 + i * 3) + i * 16) % 44;
        const px = -12 + i * 14 + Math.sin(time * 1.9 + i * 2) * 9;
        const py = -42 + fall;
        ctx.fillStyle = '#f2b0b5';
        ctx.beginPath(); ctx.ellipse(px, py, 2.8, 1.4, time + i, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'stele-pavilion': {
      drawIsoBox(ctx, 0, 4, 62, 31, 8, '#a49f92', '#787368', '#58554c');
      // Four vermilion columns with subtle cross-bracing
      ctx.strokeStyle = '#99342b';
      ctx.lineWidth = 3;
      for (const [px, py] of [[-21, -2], [21, -2], [-10, 10], [10, 10]]) {
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 29); ctx.stroke();
      }
      // Carved stone stele inside with gilt script lines
      drawIsoBox(ctx, 0, -14, 16, 8, 20, '#bcbeb6', '#92968d', '#6e726b');
      ctx.strokeStyle = 'rgba(220, 188, 118, 0.55)';
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-4 + i * 3.5, -10); ctx.lineTo(-4 + i * 3.5, 2); ctx.stroke();
      }
      drawDetailedRoof(ctx, 0, -28, 74, 37, 32, 'pointed', weather, '#d4af64');
      break;
    }

    case 'alchemy-furnace': {
      // Lotus stone base
      drawIsoBox(ctx, 0, 3, 38, 19, 6, '#9c9689', '#706b61', '#535048');
      // Bronze tripod legs
      ctx.strokeStyle = '#6c5132';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-9, -1); ctx.lineTo(-7, -14);
      ctx.moveTo(9, -1); ctx.lineTo(7, -14);
      ctx.moveTo(0, 2); ctx.lineTo(0, -14);
      ctx.stroke();
      // Patina bronze ding body & twin ears
      ctx.fillStyle = '#5a6e60';
      ctx.beginPath(); ctx.ellipse(0, -17, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8b7346';
      ctx.beginPath(); ctx.ellipse(0, -21, 10.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cba868';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-11, -22, 3, Math.PI * 0.5, Math.PI * 1.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, -22, 3, Math.PI * 1.2, Math.PI * 0.5);
      ctx.stroke();
      // Warm amber ember
      ctx.fillStyle = 'rgba(248, 136, 62, 0.92)';
      ctx.beginPath(); ctx.arc(0, -21, 2.8, 0, Math.PI * 2); ctx.fill();

      // Calligraphic curling incense smoke ribbons
      for (let i = 0; i < 4; i++) {
        const sp = (time * 0.38 + i * 0.25) % 1;
        const sx = Math.sin(sp * Math.PI * 2.8 + i * 1.1) * 9 * sp;
        const sy = -24 - sp * 42;
        ctx.fillStyle = `rgba(244, 240, 230, ${(1 - sp) * 0.42})`;
        ctx.beginPath(); ctx.arc(sx, sy, 2.8 + sp * 6.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'palace-lantern': {
      // Warm radial glow pool
      const glowA = isNightLike ? 0.42 : 0.22;
      const glow = ctx.createRadialGradient(0, -2, 3, 0, -2, 58);
      glow.addColorStop(0, `rgba(255, 186, 92, ${glowA})`);
      glow.addColorStop(0.55, `rgba(240, 128, 62, ${glowA * 0.38})`);
      glow.addColorStop(1, 'rgba(240, 128, 62, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.ellipse(0, 0, 58, 29, 0, 0, Math.PI * 2); ctx.fill();

      drawIsoBox(ctx, 0, 3, 20, 10, 4, '#8e887a', '#645f55', '#4a463f');
      ctx.fillStyle = '#4e3b30';
      ctx.fillRect(-3.2, -28, 6.4, 30);

      // Glowing red-gold hexagonal lantern
      ctx.save();
      ctx.fillStyle = '#ffd17a';
      ctx.shadowColor = '#f48c36';
      ctx.shadowBlur = isNightLike ? 20 : 12;
      roundRect(ctx, -7, -40, 14, 15, 3);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#9c2f27';
      ctx.lineWidth = 1.2;
      roundRect(ctx, -7, -40, 14, 15, 3);
      ctx.stroke();

      // Swaying crimson tassel
      const tsw = Math.sin(time * 2.4) * 2.2;
      ctx.strokeStyle = '#c83c32';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(tsw, -17); ctx.stroke();

      drawDetailedRoof(ctx, 0, -40, 28, 14, 11, 'pointed', weather, '#d4af64');
      break;
    }

    case 'guqin-table': {
      drawIsoBox(ctx, -22, 5, 14, 7, 8, '#bcbeb6', '#8d9088', '#686b64');
      drawIsoBox(ctx, 22, -2, 14, 7, 8, '#bcbeb6', '#8d9088', '#686b64');
      drawIsoBox(ctx, 0, -6, 38, 19, 11, '#c8cabf', '#92958d', '#6e716a');

      // Lacquered 7-string guqin
      ctx.strokeStyle = '#422316';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-13, -9); ctx.lineTo(10, -4); ctx.stroke();
      ctx.strokeStyle = '#f2dca4';
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(9, -4); ctx.stroke();

      // Miniature celadon teapot & cup
      ctx.fillStyle = '#6da6a0';
      ctx.beginPath(); ctx.arc(10, -10, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dcebe8';
      ctx.beginPath(); ctx.arc(4, -12, 1.8, 0, Math.PI * 2); ctx.fill();

      // Faint floating musical ink wave rings
      const mp = (time * 0.48) % 1;
      ctx.strokeStyle = `rgba(116, 178, 174, ${(1 - mp) * 0.42})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, -12 - mp * 14, 10 + mp * 16, 4 + mp * 6, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }

    case 'crane-spirit': {
      const bob = Math.sin(time * 2.1) * 1.8;
      // Slender dark legs
      ctx.strokeStyle = '#25292e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3, 2); ctx.lineTo(-3, -12);
      ctx.moveTo(4, 2); ctx.lineTo(2, -11);
      ctx.stroke();

      // White body + black primary tail plumage
      ctx.fillStyle = '#f6f1e6';
      ctx.beginPath(); ctx.ellipse(0, -16 + bob, 11, 6.2, -0.14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#23282e';
      ctx.beginPath(); ctx.ellipse(-10, -14 + bob, 4.5, 2.8, 0.25, 0, Math.PI * 2); ctx.fill();

      // Graceful curved neck
      ctx.strokeStyle = '#f6f1e6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(7, -18 + bob);
      ctx.quadraticCurveTo(13, -27 + bob, 7, -33 + bob);
      ctx.stroke();

      // Cinnabar crown & gilt beak
      ctx.fillStyle = '#c84038';
      ctx.beginPath(); ctx.arc(7, -34 + bob, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a154';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(8, -33 + bob); ctx.lineTo(16, -31 + bob); ctx.stroke();
      break;
    }

    default: {
      drawIsoBox(ctx, 0, 0, 44, 22, 14, '#cba868', '#967844', '#6f5932');
      break;
    }
  }

  ctx.restore();
}

function drawNameSlip(
  ctx: CanvasRenderingContext2D,
  label: string,
  y: number,
  accentColor: string,
  isSage: boolean,
  isHovered: boolean
): void {
  ctx.font = `400 13.5px "STKaiti", "华文楷体", "KaiTi", "楷体", "Noto Serif SC", serif`;
  const tw = ctx.measureText(label).width + 20;
  roundRect(ctx, -tw * 0.5, y - 10, tw, 20, 2);
  ctx.fillStyle = isHovered ? 'rgba(212, 178, 110, 0.96)' : 'rgba(20, 17, 14, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isHovered ? '#faf0d4' : accentColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (isSage && !isHovered) {
    ctx.fillStyle = '#c43e36';
    ctx.fillRect(-tw * 0.5 + 3, y - 5.5, 2.4, 11);
  }

  ctx.fillStyle = isHovered ? '#16120e' : '#f6eedc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, isSage && !isHovered ? 1.5 : 0, y + 0.6);
}

/**
 * Individually illustrated Song-painting sages (老子、庄子、惠能、玄奘、孔子、王阳明).
 */
export function drawIllustratedSage(
  ctx: CanvasRenderingContext2D,
  sage: Sage,
  cx: number,
  cy: number,
  zoom: number,
  time: number,
  isHovered: boolean
): void {
  const accent = SCHOOL_META[sage.school].color;
  const bob = Math.sin(time * 2.0 + sage.name.charCodeAt(0)) * 1.4;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  // Subtle aura ring beneath sage
  drawGroundShadow(ctx, isHovered ? 24 : 20, 10, 0, 3, 0.28);
  ctx.save();
  ctx.translate(0, 3);
  ctx.scale(1, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, isHovered ? 23 : 19, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = isHovered ? 0.92 : 0.45;
  ctx.lineWidth = isHovered ? 2.2 : 1.3;
  ctx.stroke();
  ctx.restore();

  // Distinct robe color & silhouette accessories per sage
  const palette: Record<string, { robe: string; inner: string; trim: string; hat: string }> = {
    laozi: { robe: '#d8dcd6', inner: '#eef0ea', trim: '#cba868', hat: '#2c3135' },
    zhuangzi: { robe: '#5b8274', inner: '#cfe0d4', trim: '#cba868', hat: '#2b3834' },
    huineng: { robe: '#c78842', inner: '#e8c48d', trim: '#8a4326', hat: '#d6bfa0' },
    xuanzang: { robe: '#b8683a', inner: '#ebd2a6', trim: '#e0b868', hat: '#d6bfa0' },
    confucius: { robe: '#7a3430', inner: '#ede2cb', trim: '#d4af64', hat: '#2b2220' },
    wangyangming: { robe: '#3a5b6b', inner: '#ece4d0', trim: '#d4af64', hat: '#222c34' },
  };
  const pal = palette[sage.id] ?? palette.laozi;

  // Flowing wide-sleeved Song-painting robe (宽袍广袖)
  ctx.fillStyle = pal.robe;
  ctx.beginPath();
  ctx.moveTo(-11, 2 + bob * 0.3);
  ctx.quadraticCurveTo(-13, -10 + bob, -10, -21 + bob);
  ctx.lineTo(-4, -25 + bob);
  ctx.lineTo(4, -25 + bob);
  ctx.lineTo(10, -21 + bob);
  ctx.quadraticCurveTo(13, -10 + bob, 11, 2 + bob * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 18, 16, 0.4)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Crossed collar & waist sash
  ctx.strokeStyle = pal.inner;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, -24 + bob); ctx.lineTo(2, -14 + bob);
  ctx.moveTo(4, -24 + bob); ctx.lineTo(0, -18 + bob);
  ctx.stroke();
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-9, -11 + bob); ctx.lineTo(9, -11 + bob); ctx.stroke();

  // Head
  ctx.fillStyle = '#efd9ba';
  ctx.beginPath(); ctx.arc(0, -30 + bob, 5.6, 0, Math.PI * 2); ctx.fill();

  // Unique iconography per sage
  if (sage.id === 'laozi') {
    // Daoist topknot + long white beard + whisk (拂尘)
    ctx.fillStyle = pal.hat;
    ctx.beginPath(); ctx.arc(0, -36 + bob, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5f2ea';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -26 + bob); ctx.quadraticCurveTo(1, -18 + bob, 0, -13 + bob); ctx.stroke();
    // Whisk
    ctx.strokeStyle = '#735032';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(10, -16 + bob); ctx.lineTo(14, -26 + bob); ctx.stroke();
    ctx.strokeStyle = '#f2eee4';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(14, -26 + bob); ctx.lineTo(18, -32 + bob); ctx.stroke();
  } else if (sage.id === 'zhuangzi') {
    // Relaxed scholar bun + 2 fluttering butterflies (化蝶)
    ctx.fillStyle = pal.hat;
    ctx.beginPath(); ctx.arc(0, -36 + bob, 3, 0, Math.PI * 2); ctx.fill();
    for (let b = 0; b < 2; b++) {
      const ang = time * 2.2 + b * 3.1;
      const bx = 18 + Math.cos(ang) * 9;
      const by = -34 + Math.sin(ang * 1.4) * 6 + bob;
      const flap = Math.abs(Math.sin(time * 12 + b * 2));
      ctx.fillStyle = b === 0 ? '#f4d98d' : '#b8e0d2';
      ctx.beginPath(); ctx.ellipse(bx - 2, by, 3.4 * flap + 0.8, 2.2, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 2, by, 3.4 * flap + 0.8, 2.2, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sage.id === 'huineng') {
    // Serene bald monk head + diagonal saffron kasaya drape + jade halo hint
    ctx.strokeStyle = '#8b3e24';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-7, -23 + bob); ctx.lineTo(8, -11 + bob); ctx.stroke();
    ctx.strokeStyle = 'rgba(95, 164, 160, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -30 + bob, 9.5, 0, Math.PI * 2); ctx.stroke();
  } else if (sage.id === 'xuanzang') {
    // Pilgrim halo + tall golden khakkhara staff (锡杖)
    ctx.strokeStyle = 'rgba(232, 184, 96, 0.58)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, -30 + bob, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#b8893c';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(13, -38 + bob); ctx.stroke();
    ctx.strokeStyle = '#f2ce74';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(13, -41 + bob, 3.6, 0, Math.PI * 2); ctx.stroke();
  } else if (sage.id === 'confucius') {
    // Dignified Ruist ceremonial cap (儒冠) + clasped greeting hands
    ctx.fillStyle = pal.hat;
    ctx.fillRect(-5, -38 + bob, 10, 4);
    ctx.fillRect(-3.5, -42 + bob, 7, 5);
    ctx.fillStyle = '#ede2cb';
    ctx.beginPath(); ctx.ellipse(0, -16 + bob, 4.2, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (sage.id === 'wangyangming') {
    // Ming square scholar cap (方巾) + held glowing scroll
    ctx.fillStyle = pal.hat;
    ctx.fillRect(-6, -39 + bob, 12, 6);
    ctx.fillStyle = '#f6e8be';
    ctx.fillRect(8, -22 + bob, 6, 11);
    ctx.strokeStyle = '#c49646';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, -22 + bob, 6, 11);
  }

  drawNameSlip(ctx, `${sage.name} · ${sage.symbol}`, -54 + bob, accent, true, isHovered);
  ctx.restore();
}

export function drawTraveler(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  zoom: number,
  time: number,
  moving: boolean
): void {
  const bob = Math.sin(time * (moving ? 9 : 2.4)) * (moving ? 2.8 : 1.0);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  drawGroundShadow(ctx, 18, 9, 0, 3, 0.28);

  // Flowing ivory-celadon scholar robe
  ctx.fillStyle = '#e8dfd0';
  ctx.beginPath();
  ctx.moveTo(-9, 2 + bob * 0.35);
  ctx.quadraticCurveTo(-10, -12 + bob, -6, -23 + bob);
  ctx.lineTo(6, -23 + bob);
  ctx.quadraticCurveTo(10, -12 + bob, 9, 2 + bob * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 22, 18, 0.42)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Indigo-cyan scarf & gold sash
  ctx.strokeStyle = '#4e8d8b';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-4, -22 + bob); ctx.lineTo(2, -13 + bob); ctx.stroke();
  ctx.strokeStyle = '#cba868';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -11 + bob); ctx.lineTo(8, -11 + bob); ctx.stroke();

  ctx.fillStyle = '#efd9ba';
  ctx.beginPath(); ctx.arc(0, -28 + bob, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2d3740';
  ctx.beginPath(); ctx.arc(0, -34 + bob, 3.2, 0, Math.PI * 2); ctx.fill();

  drawNameSlip(ctx, '行者', -49 + bob, '#cba868', false, false);
  ctx.restore();
}
