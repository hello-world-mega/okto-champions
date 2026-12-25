// ELO sistemi: her oyuncunun puanı telefonda saklanır ve her maçtan sonra güncellenir.
import { LEVELS } from './engine';
import { getBot, defKey, type PlayerDef } from './players';

// Yapay zekâların başlangıç puanları: LLM Chess Arena (chess.louisguichard.fr) sıralamasından,
// Aralık 2026. Bu puanlar yapay zekâların birbirine karşı oynadığı maçlardan geliyor.
// Listede olmayan modeller için 600-1000 arası sabit bir "rastgele" puan verilir.
const AI_TABLE: [RegExp, number][] = [
  [/gemini-3\.5-flash/, 1561],
  [/gemini-3(\.\d)?-pro/, 1483],
  [/gemini-3(\.\d)?-flash-lite/, 1023],
  [/gemini-3(\.\d)?-flash/, 1354],
  [/gemini-2\.5-pro/, 1098],
  [/gemini-2\.5-flash-lite/, 825],
  [/gemini-2\.5-flash/, 952],
  [/gpt-5(\.\d)?-mini/, 1478],
  [/gpt-5(\.\d)?-nano/, 1362],
  [/gpt-oss-120b/, 1288],
  [/gpt-oss-20b/, 1154],
  [/kimi-k2\.[56]/, 1286],
  [/kimi-k2/, 923],
  [/deepseek-v4/, 1255],
  [/deepseek-v3\.2/, 1136],
  [/deepseek-v3\.1/, 1040],
  [/deepseek-r1/, 1004],
  [/deepseek/, 1015],
  [/gemma-4-31b/, 1209],
  [/gemma-4-26b/, 1168],
  [/gemma-4/, 1100],
  [/gemma-3-27b/, 849],
  [/gemma-3/, 760],
  [/gemma/, 700],
  [/qwen3\.6/, 1157],
  [/qwen3-30b/, 864],
  [/qwen/, 850],
  [/minimax-m2\.1/, 1172],
  [/minimax/, 1147],
  [/mistral-medium/, 1094],
  [/mistral-large/, 1048],
  [/mistral-small/, 897],
  [/ministral/, 877],
  [/llama-4-maverick/, 1024],
  [/llama-4/, 950],
  [/llama/, 800],
  [/grok-4/, 1283],
  [/claude-opus/, 1232],
  [/claude-sonnet/, 1093],
];

export function aiBaseElo(modelId: string): { elo: number; known: boolean } {
  const id = modelId.toLowerCase();
  for (const [re, elo] of AI_TABLE) if (re.test(id)) return { elo, known: true };
  // Listede yok: model adından türetilen sabit bir rastgele puan (her seferinde aynı)
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { elo: 600 + (h % 401), known: false };
}

function baseElo(d: PlayerDef): number {
  switch (d.type) {
    case 'human':
    case 'remote':
      return 1200;
    case 'stockfish':
      return LEVELS[d.level - 1].elo;
    case 'bot':
      return getBot(d.botId).elo;
    case 'ai':
      return aiBaseElo(d.model.id).elo;
  }
}

interface Entry {
  name: string;
  elo: number;
  games: number;
  w: number;
  d: number;
  l: number;
}

const LS = 'aichess.ratings';
function load(): Record<string, Entry> {
  try {
    return JSON.parse(localStorage.getItem(LS) || '{}');
  } catch {
    return {};
  }
}
function save(r: Record<string, Entry>) {
  localStorage.setItem(LS, JSON.stringify(r));
}

export function getElo(d: PlayerDef): number {
  return Math.round(load()[defKey(d)]?.elo ?? baseElo(d));
}

const kFactor = (games: number) => (games < 5 ? 64 : games < 15 ? 32 : 20);

/** score: beyaz açısından 1 = kazandı, 0.5 = berabere, 0 = kaybetti. Değişimleri döndürür. */
export function recordGame(white: PlayerDef, wName: string, black: PlayerDef, bName: string, score: number) {
  const r = load();
  const get = (d: PlayerDef, name: string): Entry => {
    const k = defKey(d);
    if (!r[k]) r[k] = { name, elo: baseElo(d), games: 0, w: 0, d: 0, l: 0 };
    r[k].name = name;
    return r[k];
  };
  const W = get(white, wName);
  const B = get(black, bName);
  const expW = 1 / (1 + Math.pow(10, (B.elo - W.elo) / 400));
  const dW = kFactor(W.games) * (score - expW);
  const dB = kFactor(B.games) * (1 - score - (1 - expW));
  W.elo += dW;
  B.elo += dB;
  W.games++;
  B.games++;
  if (score === 1) (W.w++, B.l++);
  else if (score === 0) (W.l++, B.w++);
  else (W.d++, B.d++);
  save(r);
  return { white: Math.round(dW), black: Math.round(dB) };
}

export function leaderboard(): Entry[] {
  return Object.values(load()).sort((a, b) => b.elo - a.elo);
}
