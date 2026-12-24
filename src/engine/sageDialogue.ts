import { DEBATE_PRESETS } from '../data/sages';
import type { DebateTurn, LLMConfig, MindStats, Sage } from '../types/world';

export interface SageReplyResult {
  answer: string;
  quote?: string;
  quoteSource?: string;
  practice?: string;
  statGain: Partial<MindStats>;
  source: 'local' | 'llm' | 'fallback';
  fallbackReason?: string;
}

export interface DebateResult {
  turns: DebateTurn[];
  synthesis: string;
  source: 'preset' | 'local' | 'llm' | 'fallback';
  fallbackReason?: string;
}

function matchLocalTopic(sage: Sage, question: string) {
  const q = question.trim();
  let bestScore = 0;
  let bestTopic = sage.topics[0];

  for (const topic of sage.topics) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  return { topic: bestTopic, matched: bestScore > 0 };
}

function buildLocalReply(sage: Sage, question: string): SageReplyResult {
  const { topic, matched } = matchLocalTopic(sage, question);
  const hash = Array.from(question).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const fallbackQuote = sage.quotes[hash % sage.quotes.length];

  if (matched) {
    return {
      answer: topic.answer,
      quote: topic.quote,
      quoteSource: topic.quoteSource,
      practice: topic.practice,
      statGain: topic.statGain,
      source: 'local',
    };
  }

  return {
    answer: `闻君问「${question.slice(0, 26)}${question.length > 26 ? '…' : ''}」，吾感其诚。${topic.answer}`,
    quote: fallbackQuote.text,
    quoteSource: fallbackQuote.source,
    practice: topic.practice,
    statGain: topic.statGain,
    source: 'local',
  };
}

async function callOpenAICompatible(
  config: LLMConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const base = config.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim() || 'deepseek-chat',
      messages,
      temperature: 0.78,
      max_tokens: 560,
    }),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('模型未返回有效文本');
  }
  return content;
}

export async function askSage(
  sage: Sage,
  question: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  llmConfig: LLMConfig
): Promise<SageReplyResult> {
  const localStat: Partial<MindStats> =
    sage.school === 'dao'
      ? { dao: 2 }
      : sage.school === 'buddhism'
        ? { zen: 2 }
        : { ren: 2 };

  if (!llmConfig.enabled || !llmConfig.apiKey.trim()) {
    return buildLocalReply(sage, question);
  }

  try {
    const messages = [
      { role: 'system' as const, content: sage.systemPrompt },
      ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: question },
    ];
    const reply = await callOpenAICompatible(llmConfig, messages);
    const quote = sage.quotes[history.length % sage.quotes.length];
    return {
      answer: reply,
      quote: quote.text,
      quoteSource: quote.source,
      statGain: localStat,
      source: 'llm',
    };
  } catch (err) {
    const fallback = buildLocalReply(sage, question);
    return {
      ...fallback,
      source: 'fallback',
      fallbackReason: err instanceof Error ? err.message : '网络或密钥校验未通过',
    };
  }
}

function buildLocalDebate(sageA: Sage, sageB: Sage, question: string): DebateResult {
  const turns: DebateTurn[] = [
    {
      speakerId: sageA.id,
      speakerName: sageA.name,
      school: sageA.school,
      round: '立论',
      text: `就「${question}」而言，${sageA.debateStance.opening}`,
    },
    {
      speakerId: sageB.id,
      speakerName: sageB.name,
      school: sageB.school,
      round: '立论',
      text: `我听${sageA.name}所言，却别有一番观照：${sageB.debateStance.opening}`,
    },
    {
      speakerId: sageA.id,
      speakerName: sageA.name,
      school: sageA.school,
      round: '交锋',
      text: sageA.debateStance.counter,
    },
    {
      speakerId: sageB.id,
      speakerName: sageB.name,
      school: sageB.school,
      round: '交锋',
      text: sageB.debateStance.counter,
    },
    {
      speakerId: sageA.id,
      speakerName: sageA.name,
      school: sageA.school,
      round: '合参',
      text: sageA.debateStance.closing,
    },
    {
      speakerId: sageB.id,
      speakerName: sageB.name,
      school: sageB.school,
      round: '合参',
      text: sageB.debateStance.closing,
    },
  ];
  return {
    turns,
    synthesis: `${sageA.name}以「${sageA.debateStance.keyword}」立脚，${sageB.name}以「${sageB.debateStance.keyword}」照映。面对「${question}」，不妨兼收两家之长：${sageA.debateStance.principle} 同时 ${sageB.debateStance.principle}`,
    source: 'local',
  };
}

export async function runSageDebate(
  sageA: Sage,
  sageB: Sage,
  question: string,
  llmConfig: LLMConfig
): Promise<DebateResult> {
  const matchedPreset = DEBATE_PRESETS.find(
    (p) =>
      p.question === question &&
      ((p.sageAId === sageA.id && p.sageBId === sageB.id) ||
        (p.sageAId === sageB.id && p.sageBId === sageA.id))
  );
  if (matchedPreset && !llmConfig.enabled) {
    return {
      turns: matchedPreset.turns,
      synthesis: matchedPreset.synthesis,
      source: 'preset',
    };
  }

  if (!llmConfig.enabled || !llmConfig.apiKey.trim()) {
    return buildLocalDebate(sageA, sageB, question);
  }

  try {
    const prompt = `请你主持一场中国古代先贤跨学派「双圣论道」。
人物A：${sageA.name}（${sageA.schoolLabel}，核心：${sageA.coreTeachings.join('、')}）
人物B：${sageB.name}（${sageB.schoolLabel}，核心：${sageB.coreTeachings.join('、')}）
命题：「${question}」

请严格返回如下 JSON（不要 markdown 代码块）：
{
  "turns": [
    {"speaker": "A", "round": "立论", "text": "..."},
    {"speaker": "B", "round": "立论", "text": "..."},
    {"speaker": "A", "round": "交锋", "text": "..."},
    {"speaker": "B", "round": "交锋", "text": "..."}
  ],
  "synthesis": "一句融合两家智慧的总结"
}
每位发言 60-95 字，保留人物口吻与古雅温度，直击现代人困惑。`;

    const raw = await callOpenAICompatible(llmConfig, [
      { role: 'system', content: '你是博通儒释道的太虚史官，只输出合法 JSON。' },
      { role: 'user', content: prompt },
    ]);
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      turns: { speaker: 'A' | 'B'; round: string; text: string }[];
      synthesis: string;
    };
    const turns: DebateTurn[] = (parsed.turns ?? []).map((t) => {
      const s = t.speaker === 'A' ? sageA : sageB;
      return {
        speakerId: s.id,
        speakerName: s.name,
        school: s.school,
        round: t.round || '论道',
        text: t.text,
      };
    });
    if (turns.length === 0) throw new Error('论道内容为空');
    return {
      turns,
      synthesis: parsed.synthesis || `${sageA.name}与${sageB.name}虽路径不同，然皆照亮此心。`,
      source: 'llm',
    };
  } catch (err) {
    const local = buildLocalDebate(sageA, sageB, question);
    return {
      ...local,
      source: 'fallback',
      fallbackReason: err instanceof Error ? err.message : '模型返回解析失败',
    };
  }
}
