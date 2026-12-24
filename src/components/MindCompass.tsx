import type { MindStats } from '../types/world';

interface MindCompassProps {
  stats: MindStats;
}

export function MindCompass({ stats }: MindCompassProps) {
  const cx = 110;
  const cy = 104;
  const maxR = 72;
  const maxVal = Math.max(20, stats.dao, stats.zen, stats.ren, stats.spirit) * 1.15;

  const scale = (v: number) => Math.max(12, Math.min(maxR, (v / maxVal) * maxR));

  const ptTop = { x: cx, y: cy - scale(stats.dao) };
  const ptRight = { x: cx + scale(stats.ren), y: cy };
  const ptBottom = { x: cx, y: cy + scale(stats.spirit) };
  const ptLeft = { x: cx - scale(stats.zen), y: cy };

  const polygonPoints = `${ptTop.x},${ptTop.y} ${ptRight.x},${ptRight.y} ${ptBottom.x},${ptBottom.y} ${ptLeft.x},${ptLeft.y}`;

  return (
    <svg viewBox="0 0 220 208" width="220" height="208" aria-label="四维心性罗盘">
      <defs>
        <radialGradient id="compassFill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(203, 168, 104, 0.42)" />
          <stop offset="100%" stopColor="rgba(95, 164, 160, 0.12)" />
        </radialGradient>
      </defs>

      {[0.33, 0.66, 1].map((ratio) => (
        <circle
          key={ratio}
          cx={cx}
          cy={cy}
          r={maxR * ratio}
          fill="none"
          stroke="rgba(203, 168, 104, 0.16)"
          strokeDasharray={ratio === 1 ? undefined : '3 4'}
        />
      ))}

      <line
        x1={cx}
        y1={cy - maxR - 4}
        x2={cx}
        y2={cy + maxR + 4}
        stroke="rgba(203, 168, 104, 0.2)"
      />
      <line
        x1={cx - maxR - 4}
        y1={cy}
        x2={cx + maxR + 4}
        y2={cy}
        stroke="rgba(203, 168, 104, 0.2)"
      />

      <polygon
        points={polygonPoints}
        fill="url(#compassFill)"
        stroke="#cba868"
        strokeWidth="1.8"
      />

      {[ptTop, ptRight, ptBottom, ptLeft].map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r="3.6" fill="#f0d9a8" stroke="#141921" strokeWidth="1" />
      ))}

      <text x={cx} y={18} textAnchor="middle" fill="#cba868" fontSize="15.5" letterSpacing="2" fontFamily="'STXinwei', '华文新魏', 'STLiti', '华文隶书', 'STKaiti', serif">
        道心
      </text>
      <text x={cx + maxR + 20} y={cy + 5} textAnchor="middle" fill="#c95c52" fontSize="15.5" letterSpacing="2" fontFamily="'STXinwei', '华文新魏', 'STLiti', '华文隶书', 'STKaiti', serif">
        仁义
      </text>
      <text x={cx} y={cy + maxR + 22} textAnchor="middle" fill="#e0b36a" fontSize="15.5" letterSpacing="2" fontFamily="'STXinwei', '华文新魏', 'STLiti', '华文隶书', 'STKaiti', serif">
        风骨
      </text>
      <text x={cx - maxR - 20} y={cy + 5} textAnchor="middle" fill="#5fa4a0" fontSize="15.5" letterSpacing="2" fontFamily="'STXinwei', '华文新魏', 'STLiti', '华文隶书', 'STKaiti', serif">
        禅定
      </text>
    </svg>
  );
}
