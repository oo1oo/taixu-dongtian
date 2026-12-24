import { DEFAULT_COURTYARD } from '../data/courtyardCatalog';
import { SCHOOL_META } from '../data/sages';
import type {
  CourtyardState,
  JournalEntry,
  LLMConfig,
  MindStats,
  RealmInfo,
  Scenario,
  UserState,
} from '../types/world';

const STORAGE_KEY = 'taixu-dongtian-state-v1';

export const DEFAULT_USER_STATE: UserState = {
  version: 1,
  travelerName: '云游行者',
  stats: { dao: 6, zen: 5, ren: 5, spirit: 6 },
  seals: [],
  completedScenarioIds: [],
  journal: [
    {
      id: 'init-welcome',
      timestamp: Date.now(),
      category: 'oracle',
      title: '初入太虚洞天',
      summary: '推开山门，儒释道六位先贤已静候于圣殿，四朝时空卷轴静待启封。',
    },
  ],
  courtyard: DEFAULT_COURTYARD,
  customScenarios: [],
  llmConfig: {
    enabled: false,
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
  },
  soundEnabled: true,
};

export function loadUserState(): UserState {
  if (typeof window === 'undefined') return DEFAULT_USER_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_STATE;
    const parsed = JSON.parse(raw) as Partial<UserState>;
    return {
      ...DEFAULT_USER_STATE,
      ...parsed,
      stats: { ...DEFAULT_USER_STATE.stats, ...(parsed.stats ?? {}) },
      courtyard: parsed.courtyard?.items ? parsed.courtyard : DEFAULT_COURTYARD,
      llmConfig: { ...DEFAULT_USER_STATE.llmConfig, ...(parsed.llmConfig ?? {}) },
      seals: Array.isArray(parsed.seals) ? parsed.seals : [],
      completedScenarioIds: Array.isArray(parsed.completedScenarioIds)
        ? parsed.completedScenarioIds
        : [],
      journal: Array.isArray(parsed.journal) ? parsed.journal : DEFAULT_USER_STATE.journal,
      customScenarios: Array.isArray(parsed.customScenarios) ? parsed.customScenarios : [],
    };
  } catch {
    return DEFAULT_USER_STATE;
  }
}

export function saveUserState(state: UserState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota failures
  }
}

export function applyMindDelta(stats: MindStats, delta: Partial<MindStats>): MindStats {
  return {
    dao: Math.max(0, stats.dao + (delta.dao ?? 0)),
    zen: Math.max(0, stats.zen + (delta.zen ?? 0)),
    ren: Math.max(0, stats.ren + (delta.ren ?? 0)),
    spirit: Math.max(0, stats.spirit + (delta.spirit ?? 0)),
  };
}

export function formatMindDelta(delta: Partial<MindStats>): string {
  const map: { key: keyof MindStats; label: string }[] = [
    { key: 'dao', label: '道心' },
    { key: 'zen', label: '禅定' },
    { key: 'ren', label: '仁义' },
    { key: 'spirit', label: '风骨' },
  ];
  return map
    .filter((m) => (delta[m.key] ?? 0) > 0)
    .map((m) => `${m.label}+${delta[m.key]}`)
    .join(' · ');
}

export function prependJournal(
  journal: JournalEntry[],
  entry: Omit<JournalEntry, 'id' | 'timestamp'>
): JournalEntry[] {
  const item: JournalEntry = {
    ...entry,
    id: `j-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  return [item, ...journal].slice(0, 40);
}

export function computeRealm(stats: MindStats): RealmInfo {
  const total = stats.dao + stats.zen + stats.ren + stats.spirit;
  const entries: { key: keyof MindStats; label: string; value: number }[] = [
    { key: 'dao', label: '道心清旷', value: stats.dao },
    { key: 'zen', label: '禅定澄明', value: stats.zen },
    { key: 'ren', label: '仁义温润', value: stats.ren },
    { key: 'spirit', label: '风骨凛然', value: stats.spirit },
  ];
  entries.sort((a, b) => b.value - a.value);
  const dominantLabel = entries[0].label;

  if (total < 30) {
    return {
      title: '凡尘问客',
      level: 1,
      subtitle: '初叩山门，万物方显清音',
      nextThreshold: 30,
      dominantLabel,
    };
  }
  if (total < 55) {
    return {
      title: '观澜行者',
      level: 2,
      subtitle: '渐识本心，于古今间得一隅安宁',
      nextThreshold: 55,
      dominantLabel,
    };
  }
  if (total < 85) {
    return {
      title: '壶中居士',
      level: 3,
      subtitle: '闹市守静，自辟一方精神日月',
      nextThreshold: 85,
      dominantLabel,
    };
  }
  if (total < 125) {
    return {
      title: '三教通明',
      level: 4,
      subtitle: '儒道禅融会贯通，动静皆有法度',
      nextThreshold: 125,
      dominantLabel,
    };
  }
  return {
    title: '太虚真人',
    level: 5,
    subtitle: '此心光明，天地与我并生',
    nextThreshold: null,
    dominantLabel,
  };
}

export function exportJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function schoolBadgeLabel(school: 'dao' | 'buddhism' | 'confucianism' | 'free'): string {
  if (school === 'free') return '自在';
  return SCHOOL_META[school].label;
}

export type StateUpdater = {
  addStats: (delta: Partial<MindStats>) => void;
  addJournal: (entry: Omit<JournalEntry, 'id' | 'timestamp'>) => void;
  addSeal: (name: string, sourceTitle: string) => void;
  markScenarioDone: (scenarioId: string) => void;
  updateCourtyard: (courtyard: CourtyardState) => void;
  saveCustomScenario: (scenario: Scenario) => void;
  deleteCustomScenario: (scenarioId: string) => void;
  updateLLMConfig: (config: LLMConfig) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setTravelerName: (name: string) => void;
  setLastOracleId: (id: string) => void;
  importState: (state: UserState) => void;
  resetState: () => void;
};
