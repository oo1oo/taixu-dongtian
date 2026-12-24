import { useState } from 'react';
import { Compass, Flame, Hammer, ScrollText, Sparkles } from 'lucide-react';
import { GALLERY_ARTWORKS, type SageArtwork } from '../data/artworks';
import { ORACLE_SIGNS } from '../data/oracles';
import { playChimeChord, playGuqinNote } from '../engine/audioAmbient';
import { computeRealm, formatMindDelta, type StateUpdater } from '../engine/storage';
import type { OracleSign, UserState, ViewTab } from '../types/world';
import { ArtworkLightbox } from './ArtworkLightbox';
import { IsometricCourtyard } from './IsometricCourtyard';
import { MindCompass } from './MindCompass';

interface SanctumHomeProps {
  state: UserState;
  updater: StateUpdater;
  onNavigate: (tab: ViewTab, payload?: { sageId?: string; scenarioId?: string }) => void;
  onToast: (msg: string) => void;
}

export function SanctumHome({ state, updater, onNavigate, onToast }: SanctumHomeProps) {
  const realm = computeRealm(state.stats);
  const totalMind = state.stats.dao + state.stats.zen + state.stats.ren + state.stats.spirit;
  const [drawing, setDrawing] = useState(false);
  const [viewingArtwork, setViewingArtwork] = useState<SageArtwork | null>(null);

  const currentOracle: OracleSign | undefined = state.lastOracleId
    ? ORACLE_SIGNS.find((o) => o.id === state.lastOracleId)
    : ORACLE_SIGNS[0];

  const handleDrawOracle = () => {
    setDrawing(true);
    playChimeChord(state.soundEnabled);
    setTimeout(() => {
      const pool = ORACLE_SIGNS.filter((o) => o.id !== state.lastOracleId);
      const picked = pool[Math.floor(Math.random() * pool.length)] ?? ORACLE_SIGNS[0];
      updater.setLastOracleId(picked.id);
      updater.addStats(picked.effect);
      updater.addJournal({
        category: 'oracle',
        title: `求得灵签 · ${picked.title}`,
        summary: `${picked.rank} · ${picked.insight}`,
      });
      setDrawing(false);
      onToast(`签落：${picked.title}（${formatMindDelta(picked.effect)}）`);
    }, 520);
  };

  return (
    <div className="page-fade">
      {/* Centerpiece: Living 2.5D Isometric Ink-Wash Courtyard */}
      <section style={{ marginBottom: 22 }}>
        <IsometricCourtyard
          state={state}
          updater={updater}
          initialMode="roam"
          height="clamp(470px, calc(100vh - 205px), 565px)"
          onSelectSage={(sageId) => onNavigate('sages', { sageId })}
          onEnterPortal={() => onNavigate('travel')}
          onToast={onToast}
        />
      </section>

      {/* Lower Neo-Chinese Dashboard: Compass + Daily Oracle + Seals/Journal */}
      <div className="home-tri-grid">
        {/* Realm & Mind Compass */}
        <section className="panel compass-panel">
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span className="font-stele" style={{ fontSize: 16.5, letterSpacing: 2.5, color: 'var(--gold)' }}>
              四维心性罗盘
            </span>
            <span className="tag-seal">第 {realm.level} 境 · {realm.title}</span>
          </div>
          <div style={{ width: '100%', fontSize: 12, color: 'var(--ink-muted)', marginBottom: 6 }}>
            {realm.dominantLabel}
            {realm.nextThreshold ? ` · 距下境 ${Math.max(0, realm.nextThreshold - totalMind)}` : ' · 已至化境'}
          </div>

          <MindCompass stats={state.stats} />

          <div className="compass-stats">
            <div className="compass-stat-item">
              <div className="compass-stat-label">道心</div>
              <div className="compass-stat-val">{state.stats.dao}</div>
            </div>
            <div className="compass-stat-item">
              <div className="compass-stat-label">禅定</div>
              <div className="compass-stat-val" style={{ color: 'var(--jade)' }}>
                {state.stats.zen}
              </div>
            </div>
            <div className="compass-stat-item">
              <div className="compass-stat-label">仁义</div>
              <div className="compass-stat-val" style={{ color: '#d87066' }}>
                {state.stats.ren}
              </div>
            </div>
            <div className="compass-stat-item">
              <div className="compass-stat-label">风骨</div>
              <div className="compass-stat-val" style={{ color: '#e5be78' }}>
                {state.stats.spirit}
              </div>
            </div>
          </div>

          <div className="quick-pills-row">
            <button
              className="btn-ghost"
              style={{ padding: '5px 11px', fontSize: 12 }}
              onClick={() => {
                playGuqinNote(0, state.soundEnabled);
                onNavigate('sages');
              }}
            >
              <Flame size={12} /> 三教圣殿
            </button>
            <button
              className="btn-ghost"
              style={{ padding: '5px 11px', fontSize: 12 }}
              onClick={() => {
                playGuqinNote(3, state.soundEnabled);
                onNavigate('travel');
              }}
            >
              <Compass size={12} /> 历代穿越
            </button>
            <button
              className="btn-ghost"
              style={{ padding: '5px 11px', fontSize: 12 }}
              onClick={() => {
                playGuqinNote(4, state.soundEnabled);
                onNavigate('forge');
              }}
            >
              <Hammer size={12} /> 壶中造物
            </button>
          </div>
        </section>

        {/* Daily Metaphysical Oracle */}
        <section className="panel oracle-box">
          <div className="section-heading" style={{ marginBottom: 8 }}>
            <div>
              <h2 className="section-title" style={{ fontSize: 17 }}>今日灵签</h2>
              <p className="section-sub">以易理诗签映照此刻心境</p>
            </div>
            <button className="btn-cinnabar" style={{ padding: '6px 13px', fontSize: 12 }} onClick={handleDrawOracle} disabled={drawing}>
              <Sparkles size={13} /> {drawing ? '摇签中…' : '求签'}
            </button>
          </div>

          {currentOracle && (
            <div className={`oracle-card ${drawing ? 'oracle-shake' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="tag-seal" style={{ fontSize: 11 }}>{currentOracle.rank}</span>
                <span className="font-stele" style={{ fontSize: 15.5, color: 'var(--gold)', letterSpacing: 2 }}>
                  {currentOracle.hexagram} · {currentOracle.title}
                </span>
              </div>
              <p className="oracle-verse" style={{ fontSize: 15 }}>{currentOracle.verse}</p>
              <p style={{ fontSize: 12.5, color: 'var(--ink-mid)', margin: '0 0 12px' }}>
                签意：{currentOracle.insight}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11.5, color: 'var(--jade)' }}>{currentOracle.actionHint}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => onNavigate('sages', { sageId: currentOracle.sageId })}
                  >
                    问道先贤
                  </button>
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => onNavigate('travel', { scenarioId: currentOracle.scenarioId })}
                  >
                    启封卷轴
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Seals & Journal */}
        <section className="panel oracle-box">
          <div className="section-heading" style={{ marginBottom: 8 }}>
            <h2 className="section-title" style={{ fontSize: 17 }}>篆印与《心境录》</h2>
            <span className="section-sub">{state.seals.length} 枚</span>
          </div>

          <div className="seals-wrap">
            {state.seals.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                点庭院左墙「历代时空门」通关任意卷轴即可钤印。
              </span>
            ) : (
              state.seals.map((seal) => (
                <span key={seal.id} className="seal-stamp" title={`得自《${seal.sourceTitle}》`}>
                  {seal.name}
                </span>
              ))
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 16, color: 'var(--gold)', fontSize: 13 }} className="serif">
            <ScrollText size={13} /> 近期足迹
          </div>
          <div className="journal-list" style={{ maxHeight: 210 }}>
            {state.journal.slice(0, 8).map((entry) => (
              <div key={entry.id} className="journal-item">
                <div className="journal-title">{entry.title}</div>
                <div className="journal-summary">{entry.summary}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Five Sages Ink-Wash Gallery */}
      <section className="panel gallery-section">
        <div className="section-heading" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 19 }}>五圣水墨画廊 · 真迹鉴赏</h2>
            <p className="section-sub">点击画卷展开高清鉴赏，可自由切换「宋画宣纸」与「黑漆描金」双版本</p>
          </div>
          <span className="tag-seal">典藏五卷</span>
        </div>

        <div className="gallery-grid">
          {GALLERY_ARTWORKS.map((art) => (
            <button
              key={art.id}
              className="gallery-card"
              onClick={() => {
                playGuqinNote(2, state.soundEnabled, 0.05);
                setViewingArtwork(art);
              }}
            >
              <div className="gallery-frame">
                <img
                  src={art.lightSrc}
                  alt={art.title}
                  className="gallery-img"
                  style={{ objectPosition: art.focalPos }}
                />
              </div>
              <div className="gallery-meta">
                <div className="font-calligraphy gallery-title">{art.title}</div>
                <div className="font-kai gallery-sub">{art.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {viewingArtwork && (
        <ArtworkLightbox
          artwork={viewingArtwork}
          onClose={() => setViewingArtwork(null)}
          onAskSage={(sageId) => onNavigate('sages', { sageId })}
          onTravel={(scenarioId) => onNavigate('travel', { scenarioId })}
        />
      )}
    </div>
  );
}
