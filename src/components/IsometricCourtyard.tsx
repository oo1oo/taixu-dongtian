import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  Compass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hammer,
  LocateFixed,
  Snowflake,
  Sun,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  COURTYARD_ELEMENTS,
  COURTYARD_GRID_COLS,
  COURTYARD_GRID_ROWS,
  COURTYARD_TEMPLATES,
  getCourtyardElement,
  WEATHER_OPTIONS,
} from '../data/courtyardCatalog';
import { SAGES } from '../data/sages';
import { playChimeChord, playGuqinNote, playTempleBell } from '../engine/audioAmbient';
import {
  assignSagePositions,
  buildScenicPathTiles,
  getDefaultOrigin,
  hitTestSceneEntities,
  PORTAL_TILE,
  renderIsometricCourtyard,
  screenToIso,
  type IsoFloatingText,
  type IsoRipple,
} from '../engine/isometricRenderer';
import { renderElementThumbnailDataUrl } from '../engine/isoSprites';
import { exportJsonFile, formatMindDelta, type StateUpdater } from '../engine/storage';
import type { UserState, WeatherMode } from '../types/world';

interface IsometricCourtyardProps {
  state: UserState;
  updater: StateUpdater;
  initialMode?: 'roam' | 'build';
  height?: number | string;
  onSelectSage?: (sageId: string) => void;
  onEnterPortal?: () => void;
  onToast: (msg: string) => void;
}

export function IsometricCourtyard({
  state,
  updater,
  initialMode = 'roam',
  height = 560,
  onSelectSage,
  onEnterPortal,
  onToast,
}: IsometricCourtyardProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<'roam' | 'build'>(initialMode);
  const [selectedTool, setSelectedTool] = useState<string>('bamboo-grove');
  const [catFilter, setCatFilter] = useState<'all' | 'dao' | 'zen' | 'ren' | 'nature'>('all');
  const [showSages, setShowSages] = useState<boolean>(true);
  const [editingPlaque, setEditingPlaque] = useState<boolean>(false);

  const [zoom, setZoom] = useState<number>(0.92);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 12 });
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);

  const sizeRef = useRef({ width: 1000, height: 540 });
  const viewRef = useRef({ zoom: 0.92, panX: 0, panY: 12 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    basePanX: number;
    basePanY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
  });
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const hoverPortalRef = useRef<boolean>(false);
  const hoverSageRef = useRef<string | null>(null);
  const travelerRef = useRef({ x: 4, y: 4, tx: 4, ty: 4, facingLeft: false, moving: false });
  const parallaxRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const ripplesRef = useRef<IsoRipple[]>([]);
  const floatsRef = useRef<IsoFloatingText[]>([]);

  const stateRef = useRef(state);
  const modeRef = useRef(mode);
  const toolRef = useRef(selectedTool);
  const showSagesRef = useRef(showSages);

  stateRef.current = state;
  modeRef.current = mode;
  toolRef.current = selectedTool;
  showSagesRef.current = showSages;
  viewRef.current = { zoom, panX: pan.x, panY: pan.y };

  const pathTiles = useMemo(() => buildScenicPathTiles(), []);
  const sageActors = useMemo(
    () => assignSagePositions(SAGES, state.courtyard.items),
    [state.courtyard.items]
  );
  const sageActorsRef = useRef(sageActors);
  sageActorsRef.current = sageActors;

  // Real 2.5D miniature thumbnails for build-mode dock
  const thumbnails = useMemo(() => {
    const map: Record<string, string> = {};
    for (const el of COURTYARD_ELEMENTS) {
      map[el.id] = renderElementThumbnailDataUrl(el.id);
    }
    return map;
  }, []);

  const visibleElements =
    catFilter === 'all'
      ? COURTYARD_ELEMENTS
      : COURTYARD_ELEMENTS.filter((e) => e.category === catFilter);

  const weatherIcon = (w: WeatherMode) => {
    switch (w) {
      case 'clear':
        return <Sun size={12} />;
      case 'rain':
        return <CloudRain size={12} />;
      case 'snow':
        return <Snowflake size={12} />;
      default:
        return <Wind size={12} />;
    }
  };

  // Native wheel listener: only zoom when Ctrl/Meta is held so plain scrolling scrolls the page smoothly with zero console warnings!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.07 : 0.07;
        setZoom((z) => Math.max(0.62, Math.min(1.42, Number((z + delta).toFixed(2)))));
      }
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onNativeWheel);
  }, []);

  // ResizeObserver & 60fps render loop
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(380, Math.floor(rect.height));
      sizeRef.current = { width: w, height: h };
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (w < 680 && viewRef.current.zoom > 0.72) {
        setZoom(0.64);
      } else if (h < 500 && viewRef.current.zoom > 0.85) {
        setZoom(0.8);
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);

    let raf = 0;
    let lastTs = performance.now();
    const startTs = lastTs;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsed = (now - startTs) / 1000;

      const tr = travelerRef.current;
      const dx = tr.tx - tr.x;
      const dy = tr.ty - tr.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.04) {
        const speed = 2.6 * dt;
        const step = Math.min(dist, speed);
        tr.x += (dx / dist) * step;
        tr.y += (dy / dist) * step;
        tr.facingLeft = dx < dy;
        tr.moving = true;
      } else {
        tr.x = tr.tx;
        tr.y = tr.ty;
        tr.moving = false;
      }

      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, age: r.age + dt }))
        .filter((r) => r.age < r.maxAge);
      floatsRef.current = floatsRef.current
        .map((f) => ({ ...f, age: f.age + dt }))
        .filter((f) => f.age < f.maxAge);

      const plx = parallaxRef.current;
      plx.x += (plx.tx - plx.x) * Math.min(1, dt * 4.5);
      plx.y += (plx.ty - plx.y) * Math.min(1, dt * 4.5);

      const { width: cw, height: ch } = sizeRef.current;
      const { zoom: cz, panX, panY } = viewRef.current;
      const { originX, originY } = getDefaultOrigin(cw, ch, cz, panX, panY);

      renderIsometricCourtyard({
        ctx,
        width: cw,
        height: ch,
        originX,
        originY,
        panX,
        panY,
        parallaxX: plx.x,
        parallaxY: plx.y,
        zoom: cz,
        time: elapsed,
        weather: stateRef.current.courtyard.weather,
        items: stateRef.current.courtyard.items,
        sages: sageActorsRef.current,
        showSages: showSagesRef.current,
        traveler: tr,
        hoveredTile: hoverTileRef.current,
        hoveredPortal: hoverPortalRef.current,
        hoveredSageId: hoverSageRef.current,
        buildMode: modeRef.current === 'build',
        selectedTool: toolRef.current,
        ripples: ripplesRef.current,
        floatingTexts: floatsRef.current,
        pathTiles,
      });

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [pathTiles]);

  const getPointerInfo = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { entity: null, tile: null };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { width: cw, height: ch } = sizeRef.current;
    const { zoom: cz, panX, panY } = viewRef.current;
    const { originX, originY } = getDefaultOrigin(cw, ch, cz, panX, panY);

    const entity = hitTestSceneEntities(
      sx,
      sy,
      originX,
      originY,
      cz,
      sageActorsRef.current,
      showSagesRef.current,
      modeRef.current === 'build'
    );

    const { gx, gy } = screenToIso(sx, sy, originX, originY, cz);
    const tx = Math.round(gx);
    const ty = Math.round(gy);
    const tile =
      tx >= 0 && tx < COURTYARD_GRID_COLS && ty >= 0 && ty < COURTYARD_GRID_ROWS
        ? { x: tx, y: ty }
        : null;

    return { entity, tile };
  };

  const updateHover = (clientX: number, clientY: number) => {
    const { entity, tile } = getPointerInfo(clientX, clientY);
    hoverPortalRef.current = entity?.kind === 'portal';
    hoverSageRef.current = entity?.kind === 'sage' ? entity.sage.id : null;
    hoverTileRef.current = entity ? null : tile;

    if (entity?.kind === 'portal') {
      setHoveredInfo('历代时空门 · 点击穿越先秦、盛唐、大宋、大明');
      return;
    }
    if (entity?.kind === 'sage') {
      setHoveredInfo(`${entity.sage.name}（${entity.sage.schoolLabel}）· 点击焚香问道`);
      return;
    }

    if (!tile) {
      setHoveredInfo(null);
      return;
    }

    const item = stateRef.current.courtyard.items.find((i) => i.x === tile.x && i.y === tile.y);
    if (item) {
      const meta = getCourtyardElement(item.elementId);
      if (meta) {
        setHoveredInfo(
          modeRef.current === 'build' && toolRef.current === 'erase'
            ? `点击移除「${meta.name}」`
            : `「${meta.name}」· ${meta.poetry}`
        );
        return;
      }
    }

    if (modeRef.current === 'build') {
      const meta = getCourtyardElement(toolRef.current);
      setHoveredInfo(meta ? `点击安放「${meta.name}」` : '选择灵物开始营造');
    } else {
      setHoveredInfo(null);
    }
  };

  const handleSceneClick = (clientX: number, clientY: number) => {
    const { entity, tile } = getPointerInfo(clientX, clientY);
    const { courtyard, soundEnabled } = stateRef.current;

    if (modeRef.current === 'roam') {
      if (entity?.kind === 'portal') {
        playTempleBell(soundEnabled);
        ripplesRef.current.push({ x: PORTAL_TILE.x, y: PORTAL_TILE.y, age: 0, maxAge: 1.0, color: '#f0d394' });
        onEnterPortal?.();
        return;
      }
      if (entity?.kind === 'sage') {
        playGuqinNote(4, soundEnabled, 0.07);
        ripplesRef.current.push({ x: entity.x, y: entity.y, age: 0, maxAge: 0.9, color: entity.sage.color });
        onSelectSage?.(entity.sage.id);
        return;
      }
      if (!tile) return;

      const item = courtyard.items.find((i) => i.x === tile.x && i.y === tile.y);
      if (item) {
        const meta = getCourtyardElement(item.elementId);
        if (meta) {
          updater.addStats(meta.resonance);
          playGuqinNote((tile.x + tile.y) % 6, soundEnabled, 0.065);
          ripplesRef.current.push({ x: tile.x, y: tile.y, age: 0, maxAge: 0.9, color: meta.color });
          floatsRef.current.push({
            x: tile.x,
            y: tile.y,
            text: `${meta.poetry.slice(0, 14)}…`,
            age: 0,
            maxAge: 1.9,
            color: '#f3e3b8',
          });
          onToast(`「${meta.name}」：${meta.poetry}（${formatMindDelta(meta.resonance)}）`);
        }
        return;
      }

      travelerRef.current.tx = tile.x;
      travelerRef.current.ty = tile.y;
      ripplesRef.current.push({ x: tile.x, y: tile.y, age: 0, maxAge: 0.75, color: '#cba868' });
      playGuqinNote((tile.x + tile.y) % 5, soundEnabled, 0.032);
      return;
    }

    // Build mode
    if (!tile) return;
    if (tile.x === PORTAL_TILE.x && tile.y === PORTAL_TILE.y) {
      onToast('「历代时空门」乃洞天根基，不可覆盖');
      return;
    }
    if ((tile.x === 4 || tile.x === 5) && tile.y === 2) {
      onToast('石阶正道宜保持通畅');
      return;
    }

    const existing = courtyard.items.find((i) => i.x === tile.x && i.y === tile.y);
    if (toolRef.current === 'erase') {
      if (existing) {
        updater.updateCourtyard({
          ...courtyard,
          items: courtyard.items.filter((i) => i.id !== existing.id),
        });
        ripplesRef.current.push({ x: tile.x, y: tile.y, age: 0, maxAge: 0.7, color: '#c95c52' });
        floatsRef.current.push({ x: tile.x, y: tile.y, text: '留白', age: 0, maxAge: 1.1, color: '#ebe3d0' });
        playGuqinNote(0, soundEnabled, 0.045);
      }
      return;
    }

    if (existing) {
      const meta = getCourtyardElement(existing.elementId);
      if (meta) {
        ripplesRef.current.push({ x: tile.x, y: tile.y, age: 0, maxAge: 0.85, color: meta.color });
        floatsRef.current.push({ x: tile.x, y: tile.y, text: meta.name, age: 0, maxAge: 1.3, color: meta.color });
        playGuqinNote((tile.x + tile.y) % 6, soundEnabled, 0.06);
      }
      return;
    }

    const meta = getCourtyardElement(toolRef.current);
    if (!meta) return;
    updater.updateCourtyard({
      ...courtyard,
      items: [
        ...courtyard.items,
        { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, elementId: meta.id, x: tile.x, y: tile.y },
      ],
    });
    updater.addStats(meta.resonance);
    ripplesRef.current.push({ x: tile.x, y: tile.y, age: 0, maxAge: 0.9, color: meta.color });
    floatsRef.current.push({
      x: tile.x,
      y: tile.y,
      text: `${meta.name} · ${formatMindDelta(meta.resonance)}`,
      age: 0,
      maxAge: 1.6,
      color: '#f2dfb0',
    });
    playGuqinNote((tile.x + tile.y) % 6, soundEnabled, 0.065);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: pan.x,
      basePanY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      parallaxRef.current.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -28;
      parallaxRef.current.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -18;
    }
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        dragRef.current.moved = true;
        setPan({ x: dragRef.current.basePanX + dx, y: dragRef.current.basePanY + dy });
        return;
      }
    }
    updateHover(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    if (!wasMoved) {
      handleSceneClick(e.clientX, e.clientY);
    }
  };

  const applyTemplate = (tplId: string) => {
    const tpl = COURTYARD_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    updater.updateCourtyard(tpl.state);
    playChimeChord(state.soundEnabled);
    onToast(`庭院已化境为「${tpl.name}」`);
  };

  return (
    <div className="iso-stage-wrapper panel" ref={wrapRef} style={{ height }}>
      <canvas
        ref={canvasRef}
        className="iso-canvas"
        style={{
          cursor: dragRef.current.active && dragRef.current.moved
            ? 'grabbing'
            : hoveredInfo
              ? 'pointer'
              : 'grab',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          hoverTileRef.current = null;
          hoverPortalRef.current = false;
          hoverSageRef.current = null;
          setHoveredInfo(null);
        }}
      />

      {/* Top HUD */}
      <div className="iso-hud-top">
        <div className="iso-plaque-group">
          <button
            className="plaque-sign iso-plaque-btn"
            onClick={() => setEditingPlaque((v) => !v)}
            title="点击修改洞天匾额与题词"
          >
            {state.courtyard.plaque || '太虚洞天'}
          </button>
          <span className="iso-motto serif">“{state.courtyard.motto || '山中何所有，岭上多白云'}”</span>

          {editingPlaque && (
            <div className="iso-popover panel">
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label className="form-label">匾额</label>
                <input
                  className="text-input"
                  maxLength={8}
                  value={state.courtyard.plaque}
                  onChange={(e) => updater.updateCourtyard({ ...state.courtyard, plaque: e.target.value })}
                />
              </div>
              <div className="form-field" style={{ marginBottom: 10 }}>
                <label className="form-label">题词</label>
                <input
                  className="text-input"
                  maxLength={28}
                  value={state.courtyard.motto}
                  onChange={(e) => updater.updateCourtyard({ ...state.courtyard, motto: e.target.value })}
                />
              </div>
              <button className="btn-gold" style={{ width: '100%', padding: '6px 12px' }} onClick={() => setEditingPlaque(false)}>
                落款完成
              </button>
            </div>
          )}
        </div>

        <div className="iso-hud-controls">
          <div className="iso-pill-bar">
            {WEATHER_OPTIONS.map((w) => (
              <button
                key={w.id}
                className={`iso-mini-btn ${state.courtyard.weather === w.id ? 'active' : ''}`}
                onClick={() => {
                  updater.updateCourtyard({ ...state.courtyard, weather: w.id });
                  playGuqinNote(5, state.soundEnabled, 0.045);
                }}
                title={w.poetry}
              >
                {weatherIcon(w.id)}
                <span>{w.label}</span>
              </button>
            ))}
          </div>

          <div className="iso-pill-bar">
            {COURTYARD_TEMPLATES.map((t) => (
              <button
                key={t.id}
                className="iso-mini-btn"
                onClick={() => applyTemplate(t.id)}
                title={t.desc}
              >
                {t.name}
              </button>
            ))}
            <button
              className="iso-mini-btn"
              title="导出庭院布局 JSON"
              onClick={() => exportJsonFile(state.courtyard, 'taixu-courtyard.json')}
            >
              <Download size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoveredInfo && <div className="iso-tooltip serif">{hoveredInfo}</div>}

      {/* Bottom HUD: Mode group separated clearly from Sages visibility toggle */}
      <div className="iso-hud-bottom">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="iso-pill-bar">
            <button
              className={`iso-mini-btn ${mode === 'roam' ? 'active' : ''}`}
              onClick={() => setMode('roam')}
            >
              <Compass size={13} /> 漫游观心
            </button>
            <button
              className={`iso-mini-btn ${mode === 'build' ? 'active' : ''}`}
              onClick={() => setMode('build')}
            >
              <Hammer size={13} /> 营造布景
            </button>
          </div>

          <button
            className={`iso-toggle-chip ${showSages ? 'on' : ''}`}
            onClick={() => setShowSages((v) => !v)}
            title="显示或隐藏庭中先贤"
          >
            {showSages ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{showSages ? '先贤在院' : '已隐先贤'}</span>
          </button>
        </div>

        <div className="iso-hint serif">
          {mode === 'roam'
            ? '点先贤问道 · 点月洞门穿越 · 点空地漫步 · Ctrl+滚轮缩放'
            : '点下方 2.5D 灵物再点空地安放 · 拂尘移除 · Ctrl+滚轮缩放'}
        </div>

        <div className="iso-zoom-controls">
          <button className="iso-mini-btn" onClick={() => setZoom((z) => Math.max(0.62, Number((z - 0.1).toFixed(2))))} title="缩小">
            <ZoomOut size={13} />
          </button>
          <button className="iso-mini-btn" onClick={() => { setZoom(0.92); setPan({ x: 0, y: 12 }); }} title="居中复位">
            <LocateFixed size={13} />
          </button>
          <button className="iso-mini-btn" onClick={() => setZoom((z) => Math.min(1.42, Number((z + 0.1).toFixed(2))))} title="放大">
            <ZoomIn size={13} />
          </button>
        </div>
      </div>

      {/* Build Mode Floating Palette Dock with REAL 2.5D miniature thumbnails */}
      {mode === 'build' && (
        <div className="iso-dock">
          <div className="iso-dock-cats">
            {([
              ['all', '全部'],
              ['dao', '道'],
              ['zen', '禅'],
              ['ren', '儒'],
              ['nature', '山水'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                className={`iso-cat-btn ${catFilter === key ? 'active' : ''}`}
                onClick={() => setCatFilter(key)}
              >
                {label}
              </button>
            ))}
            <button
              className={`iso-cat-btn ${selectedTool === 'erase' ? 'active-erase' : ''}`}
              onClick={() => setSelectedTool('erase')}
              title="移除已放灵物"
            >
              <Eraser size={12} /> 拂尘
            </button>
          </div>
          <div className="iso-dock-items">
            {visibleElements.map((el) => (
              <button
                key={el.id}
                className={`iso-dock-item ${selectedTool === el.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedTool(el.id);
                  playGuqinNote(2, state.soundEnabled, 0.04);
                }}
                title={el.description}
              >
                {thumbnails[el.id] ? (
                  <img
                    src={thumbnails[el.id]}
                    alt={el.name}
                    className="iso-dock-thumb"
                    draggable={false}
                  />
                ) : (
                  <span className="iso-dock-glyph" style={{ color: el.color, background: el.bgTint }}>
                    {el.glyph}
                  </span>
                )}
                <span className="iso-dock-name">{el.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
