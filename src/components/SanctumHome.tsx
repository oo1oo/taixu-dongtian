import { useState } from 'react';
import { ArrowRight, Compass, Flame, Hammer, ScrollText, Sparkles } from 'lucide-react';
import { ORACLE_SIGNS } from '../data/oracles';
import { playChimeChord, playGuqinNote } from '../engine/audioAmbient';
import { computeRealm, formatMindDelta, type StateUpdater } from '../engine/storage';
import type { OracleSign, UserState, ViewTab } from '../types/world';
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
      {/* Hero + Mind Compass */}
      <div className="hero-grid">
        <section className="panel hero-card">
          <svg
            className="hero-astrolabe"
            viewBox="0 0 240 240"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="120" cy="120" r="110" stroke="#cba868" strokeWidth="1" strokeDasharray="6 6" />
            <circle cx="120" cy="120" r="88" stroke="#cba868" strokeWidth="1.2" />
            <circle cx="120" cy="120" r="56" stroke="#ebe3d0" strokeWidth="1" strokeDasharray="3 5" />
            <path
              d="M120 84 A18 18 0 0 1 120 120 A18 18 0 0 0 120 156 A36 36 0 0 1 120 84 Z"
              fill="#cba868"
              opacity="0.7"
            />
            <circle cx="120" cy="102" r="5" fill="#0d1117" />
            <circle cx="120" cy="138" r="5" fill="#cba868" />
            {Array.from({ length: 8 }).map((_, i) => {
              const angle = (i * Math.PI) / 4;
              const x1 = 120 + Math.cos(angle) * 88;
              const y1 = 120 + Math.sin(angle) * 88;
              const x2 = 120 + Math.cos(angle) * 108;
              const y2 = 120 + Math.sin(angle) * 108;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#cba868"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>

          <div>
            <div className="hero-eyebrow">儒 · 释 · 道 · 历代时空 · 壶中造物</div>
            <h1 className="hero-title">太虚洞天</h1>
            <p className="hero-desc">
              欢迎归来，<strong>{state.travelerName}</strong>。这里是安放东方灵魂的精神家园——与老庄、惠能、玄奘、孔子和王阳明焚香论道，穿越先秦至明季的烽烟与明月，并在方寸山水中筑起属于自己的洞天福地。
            </p>
          </div>

          <div className="hero-actions">
            <div className="realm-pill">
              <span className="tag-seal">第 {realm.level} 境</span>
              <span>{realm.title}</span>
              <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                {realm.dominantLabel}
                {realm.nextThreshold ? ` · 距下境 ${Math.max(0, realm.nextThreshold - totalMind)}` : ' · 已至化境'}
              </span>
            </div>
            <button
              className="btn-gold"
              onClick={() => {
                playGuqinNote(2, state.soundEnabled);
                onNavigate('travel');
              }}
            >
              启程穿越 <ArrowRight size={15} />
            </button>
          </div>
        </section>

        <section className="panel compass-panel">
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="serif" style={{ fontSize: 15, letterSpacing: 2, color: 'var(--gold)' }}>
              四维心性罗盘
            </span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{realm.subtitle}</span>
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
        </section>
      </div>

      {/* 3 Pillars Entry */}
      <div className="pillars-grid">
        <button
          className="card card-interactive pillar-card"
          onClick={() => {
            playGuqinNote(0, state.soundEnabled);
            onNavigate('sages');
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span className="pillar-glyph" style={{ color: '#cba868', background: 'rgba(203,168,104,0.12)' }}>
              悟
            </span>
            <Flame size={16} color="#cba868" />
          </div>
          <h3 className="pillar-title">三教圣殿</h3>
          <p className="pillar-desc">
            老子、庄子、惠能、玄奘、孔子、王阳明共居一堂。焚香问道解惑，或开启「双圣论道」跨派辩经。
          </p>
        </button>

        <button
          className="card card-interactive pillar-card"
          onClick={() => {
            playGuqinNote(3, state.soundEnabled);
            onNavigate('travel');
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span className="pillar-glyph" style={{ color: '#5fa4a0', background: 'rgba(95,164,160,0.12)' }}>
              游
            </span>
            <Compass size={16} color="#5fa4a0" />
          </div>
          <h3 className="pillar-title">历代穿越</h3>
          <p className="pillar-desc">
            已收录先秦、盛唐、大宋、大明四部多分支卷轴{state.customScenarios.length > 0 ? ` + ${state.customScenarios.length} 部自创剧本` : ''}，亲历变迁收集篆印。
          </p>
        </button>

        <button
          className="card card-interactive pillar-card"
          onClick={() => {
            playGuqinNote(4, state.soundEnabled);
            onNavigate('forge');
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span className="pillar-glyph" style={{ color: '#d87066', background: 'rgba(185,60,52,0.14)' }}>
              造
            </span>
            <Hammer size={16} color="#d87066" />
          </div>
          <h3 className="pillar-title">壶中造物</h3>
          <p className="pillar-desc">
            自由布置你的水墨庭院与四时天象；亦可踏入「卷轴工坊」，书写并导出新的朝代穿越故事。
          </p>
        </button>
      </div>

      {/* Oracle + Seals & Journal */}
      <div className="home-lower">
        <section className="panel oracle-box">
          <div className="section-heading" style={{ marginBottom: 8 }}>
            <div>
              <h2 className="section-title">今日灵签</h2>
              <p className="section-sub">以易理诗签映照此刻心境，亦指一程去向</p>
            </div>
            <button className="btn-cinnabar" onClick={handleDrawOracle} disabled={drawing}>
              <Sparkles size={14} /> {drawing ? '摇签中…' : '求签问心'}
            </button>
          </div>

          {currentOracle && (
            <div className={`oracle-card ${drawing ? 'oracle-shake' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag-seal">{currentOracle.rank}</span>
                <span className="serif" style={{ fontSize: 16, color: 'var(--gold)', letterSpacing: 2 }}>
                  {currentOracle.hexagram} · {currentOracle.title}
                </span>
              </div>
              <p className="oracle-verse">{currentOracle.verse}</p>
              <p style={{ fontSize: 13, color: 'var(--ink-mid)', margin: '0 0 12px' }}>
                签意：{currentOracle.insight}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: 'var(--jade)' }}>{currentOracle.actionHint}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn-ghost"
                    style={{ padding: '5px 12px', fontSize: 12 }}
                    onClick={() => onNavigate('sages', { sageId: currentOracle.sageId })}
                  >
                    问道先贤
                  </button>
                  <button
                    className="btn-ghost"
                    style={{ padding: '5px 12px', fontSize: 12 }}
                    onClick={() => onNavigate('travel', { scenarioId: currentOracle.scenarioId })}
                  >
                    启封卷轴
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="panel oracle-box">
          <div className="section-heading" style={{ marginBottom: 8 }}>
            <h2 className="section-title">篆印与《心境录》</h2>
            <span className="section-sub">已获 {state.seals.length} 枚篆印</span>
          </div>

          <div className="seals-wrap">
            {state.seals.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                尚未集得篆印——赴「历代穿越」通关任意卷轴即可钤盖专属红印。
              </span>
            ) : (
              state.seals.map((seal) => (
                <span key={seal.id} className="seal-stamp" title={`得自《${seal.sourceTitle}》`}>
                  {seal.name}
                </span>
              ))
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18, color: 'var(--gold)', fontSize: 13 }} className="serif">
            <ScrollText size={14} /> 近期足迹
          </div>
          <div className="journal-list">
            {state.journal.slice(0, 8).map((entry) => (
              <div key={entry.id} className="journal-item">
                <div className="journal-title">{entry.title}</div>
                <div className="journal-summary">{entry.summary}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
