import { useRef, useState } from 'react';
import {
  CloudRain,
  Download,
  Eraser,
  Hammer,
  Plus,
  ScrollText,
  Snowflake,
  Sparkles,
  Sun,
  Upload,
  Wind,
} from 'lucide-react';
import {
  COURTYARD_ELEMENTS,
  COURTYARD_GRID_COLS,
  COURTYARD_GRID_ROWS,
  COURTYARD_TEMPLATES,
  WEATHER_OPTIONS,
} from '../data/courtyardCatalog';
import { playChimeChord, playGuqinNote } from '../engine/audioAmbient';
import { exportJsonFile, formatMindDelta, type StateUpdater } from '../engine/storage';
import type { Scenario, WeatherMode, UserState } from '../types/world';

interface CreationForgeProps {
  state: UserState;
  updater: StateUpdater;
  onPlayScenario: (scenarioId: string) => void;
  onToast: (msg: string) => void;
}

interface DraftChoice {
  text: string;
  endingTitle: string;
  endingPoem: string;
  sealName: string;
}

export function CreationForge({
  state,
  updater,
  onPlayScenario,
  onToast,
}: CreationForgeProps) {
  const [subTab, setSubTab] = useState<'courtyard' | 'scroll'>('courtyard');
  const [selectedTool, setSelectedTool] = useState<string>('bamboo-grove');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'dao' | 'zen' | 'ren' | 'nature'>('all');
  const [activeNote, setActiveNote] = useState<string>('轻点画卷空位安放灵物；点击已放灵物可静观吟咏。');
  const importScrollRef = useRef<HTMLInputElement | null>(null);

  // Scroll Builder state
  const [scTitle, setScTitle] = useState('');
  const [scDynasty, setScDynasty] = useState('魏晋 · 竹林');
  const [scYear, setScYear] = useState('正始年间');
  const [scRole, setScRole] = useState('携琴访友的山林隐客');
  const [scOpening, setScOpening] = useState('');
  const [scChoices, setScChoices] = useState<DraftChoice[]>([
    {
      text: '抚琴一曲，与竹林群贤长啸共饮',
      endingTitle: '广陵余韵',
      endingPoem: '清风入竹林，孤琴动星辰。不问魏晋事，自在作闲人。',
      sealName: '竹林清音',
    },
    {
      text: '燃灯记言，留下乱世中的风骨诗篇',
      endingTitle: '秉笔存真',
      endingPoem: '寒夜一灯明，字字见赤诚。千秋风骨在，山河自有名。',
      sealName: '魏晋风骨',
    },
  ]);

  const { courtyard } = state;

  const visibleElements =
    categoryFilter === 'all'
      ? COURTYARD_ELEMENTS
      : COURTYARD_ELEMENTS.filter((el) => el.category === categoryFilter);

  const weatherIcon = (w: WeatherMode) => {
    switch (w) {
      case 'clear':
        return <Sun size={13} />;
      case 'rain':
        return <CloudRain size={13} />;
      case 'snow':
        return <Snowflake size={13} />;
      default:
        return <Wind size={13} />;
    }
  };

  const handleCellClick = (x: number, y: number) => {
    const existing = courtyard.items.find((i) => i.x === x && i.y === y);

    if (selectedTool === 'erase') {
      if (existing) {
        updater.updateCourtyard({
          ...courtyard,
          items: courtyard.items.filter((i) => i.id !== existing.id),
        });
        playGuqinNote(0, state.soundEnabled, 0.04);
        setActiveNote('已拂去一处旧景，留白亦是好山水。');
      }
      return;
    }

    if (existing) {
      const meta = COURTYARD_ELEMENTS.find((e) => e.id === existing.elementId);
      if (meta) {
        playGuqinNote((x + y) % 6, state.soundEnabled, 0.07);
        updater.addStats(meta.resonance);
        setActiveNote(`「${meta.name}」：${meta.poetry}（${formatMindDelta(meta.resonance)}）`);
      }
      return;
    }

    const meta = COURTYARD_ELEMENTS.find((e) => e.id === selectedTool);
    if (!meta) return;

    const newItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      elementId: meta.id,
      x,
      y,
    };
    updater.updateCourtyard({
      ...courtyard,
      items: [...courtyard.items, newItem],
    });
    updater.addStats(meta.resonance);
    playGuqinNote((x + y) % 6, state.soundEnabled, 0.06);
    setActiveNote(`安放「${meta.name}」：${meta.poetry}`);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = COURTYARD_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    updater.updateCourtyard(tpl.state);
    playChimeChord(state.soundEnabled);
    onToast(`已化境为「${tpl.name}」`);
  };

  const handleSaveCustomScenario = () => {
    const title = scTitle.trim();
    const opening = scOpening.trim();
    if (!title || !opening) {
      onToast('请至少填写卷轴名称与开篇叙事');
      return;
    }
    const validChoices = scChoices.filter((c) => c.text.trim() && c.endingTitle.trim());
    if (validChoices.length < 1) {
      onToast('请至少填写一条有效抉择与结局');
      return;
    }

    const id = `custom-${Date.now()}`;
    const endings: Scenario['endings'] = {};
    const choices = validChoices.map((c, idx) => {
      const endKey = `end-${idx + 1}`;
      endings[endKey] = {
        id: endKey,
        title: c.endingTitle.trim(),
        poem: c.endingPoem.trim() || '山河入卷梦初成，一念清风万古情。',
        epilogue: `你在《${title}》中选择了「${c.text.trim()}」，成就了一段独属于你的时空记忆。`,
        historicalEcho: `此卷轴由行者「${state.travelerName}」亲手创造于太虚洞天。`,
        sealName: c.sealName.trim() || title.slice(0, 4),
        schoolTint: 'free',
        bonus: { spirit: 2 },
      };
      return {
        id: `c-${idx + 1}`,
        text: c.text.trim(),
        tendency: 'free' as const,
        effect: { spirit: 1, dao: 1 },
        nextNodeId: endKey,
        outcomeNote: `你踏上了通往「${c.endingTitle.trim()}」的道路。`,
      };
    });

    const scenario: Scenario = {
      id,
      dynastyId: 'custom',
      dynastyLabel: scDynasty.trim() || '自创纪年',
      eraYear: scYear.trim() || '无定年',
      title,
      subtitle: opening.slice(0, 46) + (opening.length > 46 ? '…' : ''),
      role: scRole.trim() || '云游过客',
      atmosphere: opening.slice(0, 60),
      featuredFigures: [state.travelerName],
      accentColor: '#7a9e71',
      startNodeId: 'n1',
      isCustom: true,
      nodes: {
        n1: {
          id: 'n1',
          act: '第一幕 · 缘起',
          title: '时空初逢',
          location: scDynasty.trim() || '太虚幻境',
          seasonTime: scYear.trim() || '此刻',
          narrative: opening.split('\n').filter(Boolean),
          choices,
        },
      },
      endings,
    };

    updater.saveCustomScenario(scenario);
    updater.addStats({ spirit: 3, dao: 1 });
    updater.addJournal({
      category: 'forge',
      title: `创作新卷轴《${title}》`,
      summary: `${scDynasty} · 含 ${validChoices.length} 条分支结局`,
    });
    playChimeChord(state.soundEnabled);
    onToast(`《${title}》已入历代星河（风骨+3 · 道心+1）`);
    setScTitle('');
    setScOpening('');
    onPlayScenario(id);
  };

  const handleImportScenario = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Scenario;
        if (!parsed.title || !parsed.nodes || !parsed.endings || !parsed.startNodeId) {
          throw new Error('格式无效');
        }
        const imported: Scenario = {
          ...parsed,
          id: parsed.id || `custom-${Date.now()}`,
          isCustom: true,
        };
        updater.saveCustomScenario(imported);
        onToast(`已导入卷轴《${imported.title}》`);
      } catch {
        onToast('导入失败：请确认是有效的卷轴 JSON');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="page-fade">
      <div className="toolbar-row">
        <div>
          <h2 className="section-title">壶中造物</h2>
          <p className="section-sub">
            方寸庭院纳天地，一卷墨痕演古今。打造你的专属灵境与穿越剧本。
          </p>
        </div>

        <div className="filter-group">
          <button
            className={`btn-ghost ${subTab === 'courtyard' ? 'active' : ''}`}
            onClick={() => setSubTab('courtyard')}
          >
            <Hammer size={14} /> 自建洞天
          </button>
          <button
            className={`btn-ghost ${subTab === 'scroll' ? 'active' : ''}`}
            onClick={() => setSubTab('scroll')}
          >
            <ScrollText size={14} /> 卷轴工坊
          </button>
        </div>
      </div>

      {subTab === 'courtyard' ? (
        <div className="forge-layout">
          <section className="panel courtyard-frame">
            <div className="courtyard-plaque-bar">
              <div className="plaque-sign">{courtyard.plaque || '壶中太虚'}</div>
              <div className="serif" style={{ fontSize: 13, color: 'var(--ink-muted)', letterSpacing: 2 }}>
                “{courtyard.motto || '山中何所有，岭上多白云'}”
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    className={`btn-ghost ${courtyard.weather === w.id ? 'active' : ''}`}
                    style={{ padding: '4px 11px', fontSize: 12 }}
                    onClick={() => {
                      updater.updateCourtyard({ ...courtyard, weather: w.id });
                      playGuqinNote(5, state.soundEnabled, 0.05);
                    }}
                  >
                    {weatherIcon(w.id)} {w.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {COURTYARD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    className="btn-ghost"
                    style={{ padding: '4px 10px', fontSize: 11 }}
                    onClick={() => applyTemplate(tpl.id)}
                    title={tpl.desc}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            <div className={`courtyard-scroll weather-${courtyard.weather}`}>
              {courtyard.weather === 'rain' && (
                <div className="weather-particles" aria-hidden="true">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <span
                      key={i}
                      className="particle-rain"
                      style={{
                        left: `${(i * 4.3) % 100}%`,
                        animationDelay: `${(i * 0.17) % 1.2}s`,
                      }}
                    />
                  ))}
                </div>
              )}
              {courtyard.weather === 'snow' && (
                <div className="weather-particles" aria-hidden="true">
                  {Array.from({ length: 22 }).map((_, i) => (
                    <span
                      key={i}
                      className="particle-snow"
                      style={{
                        left: `${(i * 4.7) % 100}%`,
                        animationDelay: `${(i * 0.42) % 5}s`,
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="courtyard-grid">
                {Array.from({ length: COURTYARD_GRID_ROWS }).map((_, y) =>
                  Array.from({ length: COURTYARD_GRID_COLS }).map((__, x) => {
                    const placed = courtyard.items.find((i) => i.x === x && i.y === y);
                    const meta = placed
                      ? COURTYARD_ELEMENTS.find((e) => e.id === placed.elementId)
                      : null;
                    return (
                      <button
                        key={`${x}-${y}`}
                        className={`grid-cell ${meta ? 'occupied' : ''}`}
                        style={
                          meta
                            ? {
                                background: meta.bgTint,
                                borderColor: meta.color,
                              }
                            : undefined
                        }
                        onClick={() => handleCellClick(x, y)}
                        title={meta ? `${meta.name}：${meta.poetry}` : '点击安放所选灵物'}
                      >
                        {meta ? (
                          <>
                            <span className="cell-glyph" style={{ color: meta.color }}>
                              {meta.glyph}
                            </span>
                            <span className="cell-name">{meta.name}</span>
                          </>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="outcome-banner" style={{ marginTop: 14 }}>
              {activeNote}
            </div>

            <div className="form-row-2" style={{ marginTop: 14 }}>
              <div>
                <label className="form-label">洞天匾额</label>
                <input
                  className="text-input"
                  maxLength={8}
                  value={courtyard.plaque}
                  onChange={(e) =>
                    updater.updateCourtyard({ ...courtyard, plaque: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="form-label">心境题词</label>
                <input
                  className="text-input"
                  maxLength={28}
                  value={courtyard.motto}
                  onChange={(e) =>
                    updater.updateCourtyard({ ...courtyard, motto: e.target.value })
                  }
                />
              </div>
            </div>
          </section>

          <aside className="panel palette-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="serif" style={{ fontSize: 16, letterSpacing: 2, color: 'var(--gold)' }}>
                造景灵物库
              </span>
              <button
                className="icon-btn"
                title="导出庭院 JSON"
                onClick={() => exportJsonFile(courtyard, 'taixu-courtyard.json')}
              >
                <Download size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 10 }}>
              {([
                ['all', '全部'],
                ['dao', '道'],
                ['zen', '禅'],
                ['ren', '儒'],
                ['nature', '山水'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn-ghost ${categoryFilter === key ? 'active' : ''}`}
                  style={{ padding: '3px 10px', fontSize: 11 }}
                  onClick={() => setCategoryFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="palette-grid">
              {visibleElements.map((el) => (
                <button
                  key={el.id}
                  className={`palette-item ${selectedTool === el.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedTool(el.id);
                    playGuqinNote(1, state.soundEnabled, 0.04);
                  }}
                >
                  <span
                    className="palette-glyph"
                    style={{ color: el.color, background: el.bgTint }}
                  >
                    {el.glyph}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="serif" style={{ fontSize: 12, color: 'var(--ink-light)' }}>
                      {el.name}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                      {el.categoryLabel}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <button
              className={`btn-ghost ${selectedTool === 'erase' ? 'active' : ''}`}
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => setSelectedTool('erase')}
            >
              <Eraser size={14} /> 拂尘移除模式
            </button>
          </aside>
        </div>
      ) : (
        <section className="panel" style={{ padding: '26px 28px', maxWidth: 860, margin: '0 auto' }}>
          <div className="section-heading">
            <div>
              <h3 className="section-title">卷轴工坊 · 自创朝代剧本</h3>
              <p className="section-sub">
                编写后立即加入「历代穿越」星河时间轴，可随时试玩或导出 JSON 与朋友共创。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ghost" onClick={() => importScrollRef.current?.click()}>
                <Upload size={14} /> 导入卷轴
              </button>
              <input
                ref={importScrollRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportScenario(f);
                }}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label className="form-label">卷轴标题</label>
              <input
                className="text-input"
                value={scTitle}
                onChange={(e) => setScTitle(e.target.value)}
                placeholder="例如：竹林七贤之夜"
              />
            </div>
            <div className="form-field">
              <label className="form-label">朝代标签</label>
              <input
                className="text-input"
                value={scDynasty}
                onChange={(e) => setScDynasty(e.target.value)}
                placeholder="魏晋 · 竹林"
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label className="form-label">纪年 / 时代</label>
              <input
                className="text-input"
                value={scYear}
                onChange={(e) => setScYear(e.target.value)}
                placeholder="例如：正始年间（240-249）"
              />
            </div>
            <div className="form-field">
              <label className="form-label">行者化身</label>
              <input
                className="text-input"
                value={scRole}
                onChange={(e) => setScRole(e.target.value)}
                placeholder="例如：携琴访友的山林隐客"
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">开篇叙事（可换行分段）</label>
            <textarea
              className="text-area"
              rows={4}
              value={scOpening}
              onChange={(e) => setScOpening(e.target.value)}
              placeholder="描写你穿越抵达时的风物、心境与历史人物相遇的瞬间……"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '18px 0 10px' }}>
            <span className="serif" style={{ color: 'var(--gold)', letterSpacing: 2 }}>
              抉择与结局（{scChoices.length}）
            </span>
            {scChoices.length < 4 && (
              <button
                className="btn-ghost"
                style={{ padding: '4px 12px', fontSize: 12 }}
                onClick={() =>
                  setScChoices((prev) => [
                    ...prev,
                    { text: '', endingTitle: '', endingPoem: '', sealName: '' },
                  ])
                }
              >
                <Plus size={13} /> 添加分支
              </button>
            )}
          </div>

          {scChoices.map((ch, idx) => (
            <div
              key={idx}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(255,255,255,0.025)',
                marginBottom: 12,
              }}
            >
              <div className="form-field">
                <label className="form-label">分支 {idx + 1} · 抉择文案</label>
                <input
                  className="text-input"
                  value={ch.text}
                  onChange={(e) =>
                    setScChoices((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                    )
                  }
                  placeholder="玩家在此刻做出的选择"
                />
              </div>
              <div className="form-row-2">
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label className="form-label">对应结局标题</label>
                  <input
                    className="text-input"
                    value={ch.endingTitle}
                    onChange={(e) =>
                      setScChoices((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, endingTitle: e.target.value } : item
                        )
                      )
                    }
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label className="form-label">篆印文字（4字佳）</label>
                  <input
                    className="text-input"
                    maxLength={6}
                    value={ch.sealName}
                    onChange={(e) =>
                      setScChoices((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, sealName: e.target.value } : item
                        )
                      )
                    }
                  />
                </div>
              </div>
              <input
                className="text-input"
                value={ch.endingPoem}
                onChange={(e) =>
                  setScChoices((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, endingPoem: e.target.value } : item
                    )
                  )
                }
                placeholder="结局诗跋（可选）"
              />
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button className="btn-gold" onClick={handleSaveCustomScenario}>
              <Sparkles size={14} /> 刻卷成书，立即试玩
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
