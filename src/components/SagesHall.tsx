import { useEffect, useRef, useState } from 'react';
import { Eye, Flame, MessageSquareText, Send, Sparkles, Swords } from 'lucide-react';
import { getArtworkForSage, type SageArtwork } from '../data/artworks';
import { DEBATE_PRESETS, SAGES, SCHOOL_META } from '../data/sages';
import { playGuqinNote } from '../engine/audioAmbient';
import { askSage, runSageDebate, type DebateResult } from '../engine/sageDialogue';
import { formatMindDelta, type StateUpdater } from '../engine/storage';
import type { Sage, School, UserState } from '../types/world';
import { ArtworkLightbox } from './ArtworkLightbox';

interface SagesHallProps {
  state: UserState;
  updater: StateUpdater;
  initialSageId?: string;
  onToast: (msg: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  quote?: string;
  quoteSource?: string;
  practice?: string;
  source?: 'local' | 'llm' | 'fallback';
  fallbackReason?: string;
}

export function SagesHall({ state, updater, initialSageId, onToast }: SagesHallProps) {
  const [mode, setMode] = useState<'talk' | 'debate'>('talk');
  const [filter, setFilter] = useState<'all' | School>('all');
  const [selectedSageId, setSelectedSageId] = useState<string>(initialSageId || 'laozi');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [histories, setHistories] = useState<Record<string, ChatMessage[]>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Debate state
  const [sageAId, setSageAId] = useState('laozi');
  const [sageBId, setSageBId] = useState('confucius');
  const [debateQuestion, setDebateQuestion] = useState(DEBATE_PRESETS[0].question);
  const [debateResult, setDebateResult] = useState<DebateResult>({
    turns: DEBATE_PRESETS[0].turns,
    synthesis: DEBATE_PRESETS[0].synthesis,
    source: 'preset',
  });
  const [debateLoading, setDebateLoading] = useState(false);
  const [viewingArtwork, setViewingArtwork] = useState<SageArtwork | null>(null);

  useEffect(() => {
    if (initialSageId && SAGES.some((s) => s.id === initialSageId)) {
      setSelectedSageId(initialSageId);
      setMode('talk');
    }
  }, [initialSageId]);

  const visibleSages =
    filter === 'all' ? SAGES : SAGES.filter((s) => s.school === filter);

  const selectedSage: Sage =
    SAGES.find((s) => s.id === selectedSageId) ?? SAGES[0];

  const currentMessages: ChatMessage[] = histories[selectedSage.id] ?? [
    {
      id: `greet-${selectedSage.id}`,
      role: 'assistant',
      content: `道友请坐。我是${selectedSage.name}（${selectedSage.courtesy}）。${selectedSage.bio} 心中有何困惑、念想或想聊的人间事，但说无妨。`,
      quote: selectedSage.quotes[0].text,
      quoteSource: selectedSage.quotes[0].source,
      source: 'local',
    },
  ];

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      if (!scrollRef.current) return;
      if (currentMessages.length > 1 || loading) {
        scrollRef.current.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      } else {
        scrollRef.current.scrollTop = 0;
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [currentMessages.length, loading, selectedSageId]);

  const handleAsk = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? input).trim();
    if (!q || loading) return;
    setInput('');
    playGuqinNote(1, state.soundEnabled);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    };
    const nextBase = [...currentMessages, userMsg];
    setHistories((prev) => ({ ...prev, [selectedSage.id]: nextBase }));
    setLoading(true);

    const reply = await askSage(
      selectedSage,
      q,
      nextBase.map((m) => ({ role: m.role, content: m.content })),
      state.llmConfig
    );

    const sageMsg: ChatMessage = {
      id: `s-${Date.now()}`,
      role: 'assistant',
      content: reply.answer,
      quote: reply.quote,
      quoteSource: reply.quoteSource,
      practice: reply.practice,
      source: reply.source,
      fallbackReason: reply.fallbackReason,
    };

    setHistories((prev) => ({
      ...prev,
      [selectedSage.id]: [...nextBase, sageMsg],
    }));
    updater.addStats(reply.statGain);
    updater.addJournal({
      category: 'sage',
      title: `焚香问${selectedSage.name}`,
      summary: q.slice(0, 42),
    });
    setLoading(false);
    playGuqinNote(4, state.soundEnabled);
    const deltaText = formatMindDelta(reply.statGain);
    if (reply.source === 'fallback') {
      onToast(`灵识接口暂不可用（${reply.fallbackReason}），已由经典语料引擎作答`);
    } else if (deltaText) {
      onToast(`心有所悟 · ${deltaText}`);
    }
  };

  const handleDebate = async (preset?: (typeof DEBATE_PRESETS)[number]) => {
    const aId = preset ? preset.sageAId : sageAId;
    const bId = preset ? preset.sageBId : sageBId;
    const q = (preset ? preset.question : debateQuestion).trim();
    if (!q) return;
    if (aId === bId) {
      onToast('请择选两位不同先贤相对而坐');
      return;
    }
    const sageA = SAGES.find((s) => s.id === aId) ?? SAGES[0];
    const sageB = SAGES.find((s) => s.id === bId) ?? SAGES[4];
    setSageAId(aId);
    setSageBId(bId);
    setDebateQuestion(q);
    setDebateLoading(true);
    playGuqinNote(2, state.soundEnabled);

    const res = await runSageDebate(sageA, sageB, q, state.llmConfig);
    setDebateResult(res);
    updater.addStats({ spirit: 2, dao: 1 });
    updater.addJournal({
      category: 'debate',
      title: `旁听论道 · ${sageA.name} × ${sageB.name}`,
      summary: q.slice(0, 42),
    });
    setDebateLoading(false);
    playGuqinNote(5, state.soundEnabled);
    onToast('论道启思 · 风骨+2 · 道心+1');
  };

  return (
    <div className="page-fade">
      <div className="toolbar-row">
        <div>
          <h2 className="section-title">三教圣殿</h2>
          <p className="section-sub">
            {state.llmConfig.enabled && state.llmConfig.apiKey
              ? `当前为「灵识 LLM 模式」· ${state.llmConfig.model}`
              : '当前为「本地经典语料引擎」· 零密钥即刻问道（可在右上角设置接入 LLM）'}
          </p>
        </div>

        <div className="filter-group">
          <button
            className={`btn-ghost ${mode === 'talk' ? 'active' : ''}`}
            onClick={() => setMode('talk')}
          >
            <MessageSquareText size={14} /> 焚香问道
          </button>
          <button
            className={`btn-ghost ${mode === 'debate' ? 'active' : ''}`}
            onClick={() => setMode('debate')}
          >
            <Swords size={14} /> 双圣论道
          </button>
        </div>
      </div>

      {mode === 'talk' ? (
        <>
          <div className="filter-group" style={{ marginBottom: 16 }}>
            {(['all', 'dao', 'buddhism', 'confucianism'] as const).map((key) => (
              <button
                key={key}
                className={`btn-ghost ${filter === key ? 'active' : ''}`}
                style={{ padding: '5px 14px', fontSize: 12 }}
                onClick={() => setFilter(key)}
              >
                {key === 'all' ? '三教同参（6）' : `${SCHOOL_META[key].label} · ${SCHOOL_META[key].motto}`}
              </button>
            ))}
          </div>

          <div className="sages-layout">
            <aside className="sage-roster">
              {visibleSages.map((sage) => (
                <button
                  key={sage.id}
                  className={`sage-item ${selectedSage.id === sage.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedSageId(sage.id);
                    playGuqinNote(0, state.soundEnabled, 0.05);
                  }}
                >
                  <div
                    className="sage-avatar"
                    style={{ color: sage.color, background: sage.accentBg }}
                  >
                    {sage.symbol}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="font-calligraphy" style={{ fontSize: 22, fontWeight: 400, letterSpacing: 2 }}>
                        {sage.name}
                      </span>
                      <span className="tag-school" style={{ color: sage.color }}>
                        {sage.schoolLabel}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                      {sage.title}
                    </div>
                  </div>
                </button>
              ))}
            </aside>

            <section className="panel chat-chamber">
              <div
                className="chat-header sage-art-header"
                style={{
                  backgroundImage: `linear-gradient(90deg, rgba(12, 16, 22, 0.92) 0%, rgba(12, 16, 22, 0.72) 56%, rgba(12, 16, 22, 0.45) 100%), url(${getArtworkForSage(selectedSage.id).darkSrc})`,
                  backgroundPosition: `center, ${getArtworkForSage(selectedSage.id).focalPos}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, position: 'relative', zIndex: 1 }}>
                  <div
                    className="sage-avatar"
                    style={{ color: selectedSage.color, background: 'rgba(14, 18, 24, 0.78)' }}
                  >
                    {selectedSage.symbol}
                  </div>
                  <div>
                    <div className="font-calligraphy" style={{ fontSize: 27, fontWeight: 400, letterSpacing: 4, textShadow: '0 2px 8px rgba(0,0,0,0.7)' }}>
                      {selectedSage.name}
                      <span className="font-kai" style={{ fontSize: 13, color: '#dfd6c2', marginLeft: 10, letterSpacing: 1.5 }}>
                        {selectedSage.dynasty} · {selectedSage.courtesy}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      {selectedSage.coreTeachings.map((t) => (
                        <span
                          key={t}
                          style={{
                            fontSize: 11,
                            padding: '1px 8px',
                            borderRadius: 4,
                            background: 'rgba(12, 16, 22, 0.62)',
                            border: '1px solid rgba(203, 168, 104, 0.25)',
                            color: '#eae0cb',
                          }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative', zIndex: 1 }}>
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 12px', fontSize: 12, background: 'rgba(12,16,22,0.72)' }}
                    onClick={() => setViewingArtwork(getArtworkForSage(selectedSage.id))}
                  >
                    <Eye size={12} /> 赏原卷
                  </button>
                  <span className="tag-school" style={{ color: selectedSage.color, background: 'rgba(12,16,22,0.72)' }}>
                    <Flame size={11} style={{ marginRight: 4 }} /> 焚香对谈
                  </span>
                </div>
              </div>

              <div className="chat-messages" ref={scrollRef}>
                {currentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`msg-bubble ${msg.role === 'user' ? 'msg-user' : 'msg-sage'}`}
                  >
                    <div>{msg.content}</div>
                    {msg.quote && (
                      <div className="msg-quote">
                        “{msg.quote}”
                        {msg.quoteSource && (
                          <span
                            style={{
                              color: 'var(--ink-muted)',
                              marginLeft: 8,
                              fontSize: 12.5,
                              display: 'inline-block',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            —— {msg.quoteSource}
                          </span>
                        )}
                      </div>
                    )}
                    {msg.practice && (
                      <div className="msg-practice">
                        今日小修：{msg.practice}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="msg-bubble msg-sage" style={{ color: 'var(--ink-muted)' }}>
                    {selectedSage.name}静思片刻…
                  </div>
                )}
              </div>

              <div className="chat-prompts">
                {selectedSage.quickPrompts.map((p) => (
                  <button
                    key={p}
                    className="prompt-chip"
                    onClick={() => handleAsk(p)}
                    disabled={loading}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <form
                className="chat-input-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAsk();
                }}
              >
                <input
                  className="text-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`向${selectedSage.name}倾诉你的困惑、迷茫或随想…`}
                />
                <button className="btn-gold" type="submit" disabled={loading || !input.trim()}>
                  <Send size={14} /> 问道
                </button>
              </form>
            </section>
          </div>
        </>
      ) : (
        <section className="panel debate-container" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="debate-dual-banner">
            <div
              className="debate-half-art"
              style={{
                backgroundImage: `url(${getArtworkForSage(sageAId).darkSrc})`,
                backgroundPosition: getArtworkForSage(sageAId).focalPos,
              }}
            />
            <div
              className="debate-half-art"
              style={{
                backgroundImage: `url(${getArtworkForSage(sageBId).darkSrc})`,
                backgroundPosition: getArtworkForSage(sageBId).focalPos,
              }}
            />
            <div className="debate-dual-scrim" />
            <div className="debate-dual-title font-stele">
              {SAGES.find((s) => s.id === sageAId)?.name} × {SAGES.find((s) => s.id === sageBId)?.name} · 论道
            </div>
          </div>

          <div style={{ padding: '20px 26px 26px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {DEBATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                className="btn-ghost"
                style={{ fontSize: 12 }}
                onClick={() => handleDebate(preset)}
              >
                <Sparkles size={12} /> {preset.title}
              </button>
            ))}
          </div>

          <div className="debate-controls">
            <select
              className="select-input"
              value={sageAId}
              onChange={(e) => setSageAId(e.target.value)}
            >
              {SAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.schoolLabel}）
                </option>
              ))}
            </select>
            <span className="serif" style={{ textAlign: 'center', color: 'var(--gold)', letterSpacing: 2 }}>
              × 论道 ×
            </span>
            <select
              className="select-input"
              value={sageBId}
              onChange={(e) => setSageBId(e.target.value)}
            >
              {SAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.schoolLabel}）
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
            <input
              className="text-input"
              value={debateQuestion}
              onChange={(e) => setDebateQuestion(e.target.value)}
              placeholder="输入你想请两位先贤辩论的命题…"
            />
            <button
              className="btn-gold"
              style={{ flexShrink: 0 }}
              onClick={() => handleDebate()}
              disabled={debateLoading}
            >
              {debateLoading ? '论道中…' : '开坛论道'}
            </button>
          </div>

          <div>
            {debateResult.turns.map((turn, idx) => {
              const color = SCHOOL_META[turn.school].color;
              return (
                <div
                  key={`${turn.speakerId}-${idx}`}
                  className="debate-turn"
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span className="serif" style={{ fontWeight: 600, color }}>
                      {turn.speakerName}
                    </span>
                    <span className="tag-school" style={{ color }}>
                      {SCHOOL_META[turn.school].label}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      第 {idx + 1} 回 · {turn.round}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--ink-light)', lineHeight: 1.8 }}>
                    {turn.text}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="debate-synthesis">
            <div className="serif" style={{ color: 'var(--gold)', fontSize: 14, letterSpacing: 2, marginBottom: 6 }}>
              太虚史官 · 合参结语
            </div>
            <div style={{ fontSize: 14, color: '#f1e6cf', lineHeight: 1.8 }}>
              {debateResult.synthesis}
            </div>
          </div>
          </div>
        </section>
      )}

      {viewingArtwork && (
        <ArtworkLightbox
          artwork={viewingArtwork}
          onClose={() => setViewingArtwork(null)}
        />
      )}
    </div>
  );
}
