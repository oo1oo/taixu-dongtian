import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Flame,
  Hammer,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CreationForge } from './components/CreationForge';
import { DynastyTravel } from './components/DynastyTravel';
import { InkBackdrop } from './components/InkBackdrop';
import { SagesHall } from './components/SagesHall';
import { SanctumHome } from './components/SanctumHome';
import { SettingsModal } from './components/SettingsModal';
import { playGuqinNote } from './engine/audioAmbient';
import {
  applyMindDelta,
  DEFAULT_USER_STATE,
  loadUserState,
  prependJournal,
  saveUserState,
  type StateUpdater,
} from './engine/storage';
import type { UserState, ViewTab } from './types/world';

export default function App() {
  const [state, setState] = useState<UserState>(() => loadUserState());
  const [activeTab, setActiveTab] = useState<ViewTab>('home');
  const [targetSageId, setTargetSageId] = useState<string | undefined>(undefined);
  const [targetScenarioId, setTargetScenarioId] = useState<string | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveUserState(state);
  }, [state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updater: StateUpdater = useMemo(
    () => ({
      addStats: (delta) =>
        setState((prev) => ({
          ...prev,
          stats: applyMindDelta(prev.stats, delta),
        })),
      addJournal: (entry) =>
        setState((prev) => ({
          ...prev,
          journal: prependJournal(prev.journal, entry),
        })),
      addSeal: (name, sourceTitle) =>
        setState((prev) => {
          if (prev.seals.some((s) => s.name === name)) return prev;
          return {
            ...prev,
            seals: [
              {
                id: `seal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                name,
                sourceTitle,
                acquiredAt: Date.now(),
              },
              ...prev.seals,
            ],
          };
        }),
      markScenarioDone: (scenarioId) =>
        setState((prev) =>
          prev.completedScenarioIds.includes(scenarioId)
            ? prev
            : {
                ...prev,
                completedScenarioIds: [...prev.completedScenarioIds, scenarioId],
              }
        ),
      updateCourtyard: (courtyard) =>
        setState((prev) => ({
          ...prev,
          courtyard,
        })),
      saveCustomScenario: (scenario) =>
        setState((prev) => {
          const exists = prev.customScenarios.some((s) => s.id === scenario.id);
          return {
            ...prev,
            customScenarios: exists
              ? prev.customScenarios.map((s) => (s.id === scenario.id ? scenario : s))
              : [scenario, ...prev.customScenarios],
          };
        }),
      deleteCustomScenario: (scenarioId) =>
        setState((prev) => ({
          ...prev,
          customScenarios: prev.customScenarios.filter((s) => s.id !== scenarioId),
        })),
      updateLLMConfig: (llmConfig) =>
        setState((prev) => ({
          ...prev,
          llmConfig,
        })),
      setSoundEnabled: (soundEnabled) =>
        setState((prev) => ({
          ...prev,
          soundEnabled,
        })),
      setTravelerName: (travelerName) =>
        setState((prev) => ({
          ...prev,
          travelerName,
        })),
      setLastOracleId: (lastOracleId) =>
        setState((prev) => ({
          ...prev,
          lastOracleId,
        })),
      importState: (imported) => setState(imported),
      resetState: () => setState(DEFAULT_USER_STATE),
    }),
    []
  );

  const handleNavigate = (
    tab: ViewTab,
    payload?: { sageId?: string; scenarioId?: string }
  ) => {
    setTargetSageId(payload?.sageId);
    setTargetScenarioId(payload?.scenarioId);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: { id: ViewTab; label: string; icon: JSX.Element }[] = [
    { id: 'home', label: '太虚总览', icon: <Sparkles size={14} /> },
    { id: 'sages', label: '三教圣殿', icon: <Flame size={14} /> },
    { id: 'travel', label: '历代穿越', icon: <Compass size={14} /> },
    { id: 'forge', label: '壶中造物', icon: <Hammer size={14} /> },
  ];

  return (
    <div className="app-shell">
      <InkBackdrop />

      <header className="top-nav">
        <div className="top-nav-inner">
          <button
            className="brand-mark"
            onClick={() => {
              playGuqinNote(0, state.soundEnabled, 0.05);
              handleNavigate('home');
            }}
          >
            <div className="seal-emblem">
              太虚
              <br />
              洞天
            </div>
            <div>
              <div className="brand-title">太虚洞天</div>
              <div className="brand-sub">TAIXU DONGTIAN</div>
            </div>
          </button>

          <nav className="nav-tabs" aria-label="主导航">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-tab ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => {
                  playGuqinNote(navItems.findIndex((n) => n.id === item.id), state.soundEnabled, 0.04);
                  handleNavigate(item.id);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="nav-tools">
            <div className="stat-strip" aria-label="当前心性">
              <span className="stat-chip">
                道<strong>{state.stats.dao}</strong>
              </span>
              <span className="stat-chip">
                禅<strong style={{ color: 'var(--jade)' }}>{state.stats.zen}</strong>
              </span>
              <span className="stat-chip">
                仁<strong style={{ color: '#d87066' }}>{state.stats.ren}</strong>
              </span>
              <span className="stat-chip">
                骨<strong style={{ color: '#e5be78' }}>{state.stats.spirit}</strong>
              </span>
            </div>

            <button
              className="icon-btn"
              title={state.soundEnabled ? '静音' : '开启古琴音效'}
              onClick={() => updater.setSoundEnabled(!state.soundEnabled)}
            >
              {state.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            <button
              className="icon-btn"
              title="设置 / 接入 LLM / 档案备份"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'home' && (
          <SanctumHome
            state={state}
            updater={updater}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}
        {activeTab === 'sages' && (
          <SagesHall
            state={state}
            updater={updater}
            initialSageId={targetSageId}
            onToast={showToast}
          />
        )}
        {activeTab === 'travel' && (
          <DynastyTravel
            state={state}
            updater={updater}
            initialScenarioId={targetScenarioId}
            onToast={showToast}
          />
        )}
        {activeTab === 'forge' && (
          <CreationForge
            state={state}
            updater={updater}
            onPlayScenario={(scenarioId) => handleNavigate('travel', { scenarioId })}
            onToast={showToast}
          />
        )}
      </main>

      <footer className="footer-note">
        太虚洞天 · 以儒立心，以道安身，以佛观照，于古今交错间照见本心 · MVP v0.1
      </footer>

      {settingsOpen && (
        <SettingsModal
          state={state}
          updater={updater}
          onClose={() => setSettingsOpen(false)}
          onToast={showToast}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
