import { useEffect, useState } from 'react';
import { ArrowLeft, Compass, Eye, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { getArtworkForScenario, type SageArtwork } from '../data/artworks';
import { BUILTIN_SCENARIOS } from '../data/dynasties';
import { playChimeChord, playGuqinNote, playTempleBell } from '../engine/audioAmbient';
import { formatMindDelta, schoolBadgeLabel, type StateUpdater } from '../engine/storage';
import type { Scenario, ScenarioEnding, SceneChoice, UserState } from '../types/world';
import { ArtworkLightbox } from './ArtworkLightbox';

interface DynastyTravelProps {
  state: UserState;
  updater: StateUpdater;
  initialScenarioId?: string;
  onToast: (msg: string) => void;
}

export function DynastyTravel({ state, updater, initialScenarioId, onToast }: DynastyTravelProps) {
  const allScenarios: Scenario[] = [...BUILTIN_SCENARIOS, ...state.customScenarios];

  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    initialScenarioId || null
  );
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [ending, setEnding] = useState<ScenarioEnding | null>(null);
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [viewingArtwork, setViewingArtwork] = useState<SageArtwork | null>(null);

  const activeScenario = allScenarios.find((s) => s.id === activeScenarioId) ?? null;

  const startScenario = (scenario: Scenario) => {
    setActiveScenarioId(scenario.id);
    setNodeId(scenario.startNodeId);
    setEnding(null);
    setLastOutcome(null);
    setTrail([scenario.nodes[scenario.startNodeId]?.title || '启程']);
    playTempleBell(state.soundEnabled);
  };

  useEffect(() => {
    if (initialScenarioId) {
      const target = allScenarios.find((s) => s.id === initialScenarioId);
      if (target) {
        startScenario(target);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialScenarioId]);

  const handleChoose = (choice: SceneChoice) => {
    if (!activeScenario) return;
    playGuqinNote(3, state.soundEnabled);
    updater.addStats(choice.effect);
    setLastOutcome(`${choice.outcomeNote}${formatMindDelta(choice.effect) ? `（${formatMindDelta(choice.effect)}）` : ''}`);

    const nextEnding = activeScenario.endings[choice.nextNodeId];
    if (nextEnding) {
      setEnding(nextEnding);
      setNodeId(null);
      updater.addStats(nextEnding.bonus);
      updater.markScenarioDone(activeScenario.id);
      updater.addSeal(nextEnding.sealName, activeScenario.title);
      updater.addJournal({
        category: 'travel',
        title: `穿越《${activeScenario.title}》 · 结局：${nextEnding.title}`,
        summary: `获篆印「${nextEnding.sealName}」`,
      });
      playChimeChord(state.soundEnabled);
      onToast(`钤印「${nextEnding.sealName}」`);
      return;
    }

    const nextNode = activeScenario.nodes[choice.nextNodeId];
    if (nextNode) {
      setNodeId(nextNode.id);
      setTrail((prev) => [...prev, nextNode.title]);
    }
  };

  if (activeScenario && (nodeId || ending)) {
    const currentNode = nodeId ? activeScenario.nodes[nodeId] : null;

    return (
      <div className="page-fade">
        <div className="toolbar-row">
          <button
            className="btn-ghost"
            onClick={() => {
              setActiveScenarioId(null);
              setNodeId(null);
              setEnding(null);
            }}
          >
            <ArrowLeft size={14} /> 返回历代星河
          </button>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }} className="serif">
            足迹：{trail.join(' → ')}
          </div>
        </div>

        <article className="panel story-theater" style={{ padding: 0, overflow: 'hidden' }}>
          <div
            className="story-art-banner"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(12,16,22,0.12) 0%, rgba(18,24,32,0.92) 100%), url(${getArtworkForScenario(activeScenario.id).darkSrc})`,
              backgroundPosition: `center, ${getArtworkForScenario(activeScenario.id).focalPos}`,
            }}
          >
            <span className="tag-seal" style={{ background: 'rgba(64, 18, 16, 0.88)' }}>
              {activeScenario.dynastyLabel} · {activeScenario.eraYear}
            </span>
            <button
              className="btn-ghost"
              style={{ padding: '4px 11px', fontSize: 12, background: 'rgba(12,16,22,0.78)' }}
              onClick={() => setViewingArtwork(getArtworkForScenario(activeScenario.id))}
            >
              <Eye size={12} /> 赏画卷
            </button>
          </div>

          <div style={{ padding: '8px 30px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 className="font-calligraphy" style={{ fontSize: 36, fontWeight: 400, letterSpacing: 6, margin: '4px 0 4px', color: '#f5e8cc' }}>
              《{activeScenario.title}》
            </h2>
            <span style={{ fontSize: 13, color: activeScenario.accentColor }} className="serif">
              化身：{activeScenario.role}
            </span>
          </div>

          {lastOutcome && !ending && (
            <div className="outcome-banner">
              {lastOutcome}
            </div>
          )}

          {ending ? (
            <div className="ending-card">
              <button
                className="ending-scroll-frame"
                onClick={() => setViewingArtwork(getArtworkForScenario(activeScenario.id))}
                title="点击放大鉴赏宋画原卷"
              >
                <img
                  src={getArtworkForScenario(activeScenario.id).lightSrc}
                  alt={getArtworkForScenario(activeScenario.id).title}
                />
              </button>
              <div style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: 4 }} className="serif">
                卷终 · 结局
              </div>
              <h3 className="font-calligraphy" style={{ fontSize: 36, fontWeight: 400, letterSpacing: 6, margin: '8px 0', color: '#f6ebd2' }}>
                {ending.title}
              </h3>
              <div className="ending-seal-big">{ending.sealName}</div>
              <p className="oracle-verse" style={{ maxWidth: 520, margin: '0 auto 16px' }}>
                {ending.poem}
              </p>
              <p style={{ fontSize: 15, color: 'var(--ink-light)', maxWidth: 580, margin: '0 auto 14px', lineHeight: 1.9 }}>
                {ending.epilogue}
              </p>
              <div
                style={{
                  maxWidth: 600,
                  margin: '18px auto 26px',
                  padding: '12px 16px',
                  borderRadius: 10,
                  background: 'rgba(203,168,104,0.08)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 13,
                  color: 'var(--ink-mid)',
                }}
              >
                <strong style={{ color: 'var(--gold)' }}>历史回响：</strong>
                {ending.historicalEcho}
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn-gold" onClick={() => startScenario(activeScenario)}>
                  <RotateCcw size={14} /> 重走此世，探寻别途
                </button>
                <button
                  className="btn-ghost"
                  onClick={() => {
                    setActiveScenarioId(null);
                    setEnding(null);
                  }}
                >
                  另择朝代
                </button>
              </div>
            </div>
          ) : (
            currentNode && (
              <>
                <div
                  style={{
                    marginTop: 10,
                    padding: '8px 14px',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: 13,
                    color: 'var(--ink-mid)',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    <span style={{ color: 'var(--gold)' }} className="font-stele">{currentNode.act}</span>
                    <span>地点：{currentNode.location}</span>
                    <span>时节：{currentNode.seasonTime}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }} aria-label="幕次进度">
                    {Object.keys(activeScenario.nodes).map((nid, idx) => (
                      <span
                        key={nid}
                        style={{
                          width: 22,
                          height: 4,
                          borderRadius: 2,
                          background:
                            nid === currentNode.id
                              ? 'var(--gold)'
                              : idx < Object.keys(activeScenario.nodes).indexOf(currentNode.id)
                                ? 'rgba(203,168,104,0.45)'
                                : 'rgba(255,255,255,0.12)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="story-narrative">
                  {currentNode.narrative.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                <div className="choice-list">
                  {currentNode.choices.map((choice) => (
                    <button
                      key={choice.id}
                      className="choice-btn"
                      onClick={() => handleChoose(choice)}
                    >
                      <span className="serif" style={{ fontSize: 15, letterSpacing: 0.6 }}>
                        {choice.text}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {choice.tendency && (
                          <span className="tag-school" style={{ color: 'var(--gold)' }}>
                            {schoolBadgeLabel(choice.tendency)}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )
          )}
          </div>
        </article>

        {viewingArtwork && (
          <ArtworkLightbox
            artwork={viewingArtwork}
            onClose={() => setViewingArtwork(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="page-fade">
      <div className="toolbar-row">
        <div>
          <h2 className="section-title">历代穿越 · 时空卷轴</h2>
          <p className="section-sub">
            择一朝代，化作时代中的无名行者，在历史拐点处亲历人物命运并钤盖专属篆印。
          </p>
        </div>
        <span className="realm-pill">
          <Compass size={14} color="#cba868" />
          已通关 {state.completedScenarioIds.length} / {allScenarios.length} 卷
        </span>
      </div>

      <div className="timeline-grid">
        {allScenarios.map((sc) => {
          const done = state.completedScenarioIds.includes(sc.id);
          const art = getArtworkForScenario(sc.id);
          return (
            <div key={sc.id} className="card card-interactive dynasty-card" style={{ padding: 0 }}>
              <div className="dynasty-cover-wrap">
                <img
                  src={art.darkSrc}
                  alt={sc.title}
                  className="dynasty-cover-img"
                  style={{ objectPosition: art.focalPos }}
                />
                <div className="dynasty-cover-scrim" />
                <div className="dynasty-cover-badges">
                  <span className="serif" style={{ fontSize: 12.5, color: '#f5e8cc', letterSpacing: 1.5, textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}>
                    {sc.dynastyLabel}
                  </span>
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    {sc.isCustom && (
                      <span className="tag-school" style={{ color: '#9ed092', background: 'rgba(12,16,22,0.75)' }}>
                        自创
                      </span>
                    )}
                    {done && (
                      <span className="tag-seal" style={{ fontSize: 11, background: 'rgba(120,32,26,0.86)' }}>
                        已通关
                      </span>
                    )}
                    <button
                      className="icon-btn"
                      style={{ width: 26, height: 26, background: 'rgba(12,16,22,0.72)' }}
                      title="赏析画卷"
                      onClick={() => setViewingArtwork(art)}
                    >
                      <Eye size={12} />
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ padding: '12px 18px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, gap: 10 }}>
              <div>
                <h3 className="font-calligraphy" style={{ fontSize: 28, fontWeight: 400, letterSpacing: 4, margin: '0 0 4px', color: '#f4e8ce' }}>
                  《{sc.title}》
                </h3>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 10, lineHeight: 1.6 }}>
                  {sc.eraYear} · <span style={{ display: 'inline-block' }}>{sc.role}</span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--ink-mid)', margin: '0 0 12px', lineHeight: 1.7 }}>
                  {sc.subtitle}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {sc.featuredFigures.map((fig) => (
                    <span
                      key={fig}
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: 'rgba(255,255,255,0.04)',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      {fig}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <button className="btn-gold" style={{ flex: 1 }} onClick={() => startScenario(sc)}>
                  <Sparkles size={14} /> 启程穿越
                </button>
                {sc.isCustom && (
                  <button
                    className="icon-btn"
                    title="删除自创剧本"
                    onClick={() => {
                      if (window.confirm(`确定删除自创卷轴《${sc.title}》？`)) {
                        updater.deleteCustomScenario(sc.id);
                        onToast(`已移除《${sc.title}》`);
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              </div>
            </div>
          );
        })}
      </div>

      {viewingArtwork && (
        <ArtworkLightbox
          artwork={viewingArtwork}
          onClose={() => setViewingArtwork(null)}
          onTravel={(scenarioId) => {
            const target = allScenarios.find((s) => s.id === scenarioId);
            if (target) startScenario(target);
          }}
        />
      )}
    </div>
  );
}
