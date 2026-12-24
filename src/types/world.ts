export type School = 'dao' | 'buddhism' | 'confucianism';

export type MindStatKey = 'dao' | 'zen' | 'ren' | 'spirit';

export interface MindStats {
  dao: number;
  zen: number;
  ren: number;
  spirit: number;
}

export interface SageTopicAnswer {
  keywords: string[];
  topicLabel: string;
  answer: string;
  quote: string;
  quoteSource: string;
  practice: string;
  statGain: Partial<MindStats>;
}

export interface Sage {
  id: string;
  name: string;
  courtesy: string;
  title: string;
  dynasty: string;
  school: School;
  schoolLabel: string;
  symbol: string;
  color: string;
  accentBg: string;
  bio: string;
  coreTeachings: string[];
  quickPrompts: string[];
  quotes: { text: string; source: string }[];
  topics: SageTopicAnswer[];
  debateStance: {
    keyword: string;
    principle: string;
    opening: string;
    counter: string;
    closing: string;
  };
  systemPrompt: string;
}

export interface DebateTurn {
  speakerId: string;
  speakerName: string;
  school: School;
  round: string;
  text: string;
}

export interface DebatePreset {
  id: string;
  title: string;
  question: string;
  sageAId: string;
  sageBId: string;
  turns: DebateTurn[];
  synthesis: string;
}

export type DynastyId = 'pre-qin' | 'tang' | 'song' | 'ming' | 'custom';

export interface SceneChoice {
  id: string;
  text: string;
  tendency?: School | 'free';
  requirement?: { stat: MindStatKey; min: number; label: string };
  effect: Partial<MindStats>;
  nextNodeId: string;
  outcomeNote: string;
  sealReward?: string;
}

export interface SceneNode {
  id: string;
  act: string;
  title: string;
  location: string;
  seasonTime: string;
  narrative: string[];
  choices: SceneChoice[];
}

export interface ScenarioEnding {
  id: string;
  title: string;
  poem: string;
  epilogue: string;
  historicalEcho: string;
  sealName: string;
  schoolTint: School | 'free';
  bonus: Partial<MindStats>;
}

export interface Scenario {
  id: string;
  dynastyId: DynastyId;
  dynastyLabel: string;
  eraYear: string;
  title: string;
  subtitle: string;
  role: string;
  atmosphere: string;
  featuredFigures: string[];
  accentColor: string;
  startNodeId: string;
  nodes: Record<string, SceneNode>;
  endings: Record<string, ScenarioEnding>;
  isCustom?: boolean;
}

export type CourtyardCategory = 'dao' | 'zen' | 'ren' | 'nature';

export interface CourtyardElement {
  id: string;
  name: string;
  glyph: string;
  category: CourtyardCategory;
  categoryLabel: string;
  color: string;
  bgTint: string;
  poetry: string;
  resonance: Partial<MindStats>;
  description: string;
}

export interface PlacedItem {
  id: string;
  elementId: string;
  x: number;
  y: number;
  note?: string;
}

export type WeatherMode = 'mist' | 'clear' | 'rain' | 'snow';

export interface CourtyardState {
  plaque: string;
  motto: string;
  weather: WeatherMode;
  items: PlacedItem[];
}

export interface OracleSign {
  id: string;
  rank: string;
  hexagram: string;
  title: string;
  verse: string;
  insight: string;
  sageId: string;
  scenarioId: string;
  actionHint: string;
  effect: Partial<MindStats>;
}

export interface JournalEntry {
  id: string;
  timestamp: number;
  category: 'oracle' | 'sage' | 'debate' | 'travel' | 'forge';
  title: string;
  summary: string;
}

export interface SealRecord {
  id: string;
  name: string;
  sourceTitle: string;
  acquiredAt: number;
}

export interface LLMConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface UserState {
  version: number;
  travelerName: string;
  stats: MindStats;
  seals: SealRecord[];
  completedScenarioIds: string[];
  journal: JournalEntry[];
  courtyard: CourtyardState;
  customScenarios: Scenario[];
  llmConfig: LLMConfig;
  soundEnabled: boolean;
  lastOracleId?: string;
}

export interface RealmInfo {
  title: string;
  level: number;
  subtitle: string;
  nextThreshold: number | null;
  dominantLabel: string;
}

export type ViewTab = 'home' | 'sages' | 'travel' | 'forge';
