import { T, LANG } from './i18n';
// Ücretsiz yapay zekâ sağlayıcıları. Hepsi "OpenAI uyumlu" (aynı formatta konuşan) adres sunar,
// böylece tek bir kodla üçüyle de konuşabiliyoruz.
// Anahtarlar sadece telefonda (localStorage) saklanır.

export type ProviderId = 'openrouter' | 'gemini' | 'groq' | 'openai' | 'anthropic' | 'deepseek' | 'mistral' | 'xai' | 'custom' | 'manual';

export interface Provider {
  id: ProviderId;
  name: string;
  base: string;
  keyUrl: string; // anahtar alma sayfası
  free: boolean; // ücretsiz kotası var mı
  age: 'adult' | 'guardian' | 'own'; // yaş şartı: 18+, 18 altına veli izni, servise göre değişir
}

export const PROVIDERS: Provider[] = [
  { id: 'openrouter', age: 'adult', name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', free: true },
  { id: 'gemini', age: 'adult', name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', keyUrl: 'https://aistudio.google.com/apikey', free: true },
  { id: 'groq', age: 'adult', name: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', free: true },
  { id: 'openai', age: 'guardian', name: 'OpenAI', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', free: false },
  { id: 'anthropic', age: 'adult', name: 'Anthropic', base: 'https://api.anthropic.com/v1', keyUrl: 'https://console.anthropic.com/settings/keys', free: false },
  { id: 'deepseek', age: 'guardian', name: 'DeepSeek', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', free: false },
  { id: 'mistral', age: 'guardian', name: 'Mistral', base: 'https://api.mistral.ai/v1', keyUrl: 'https://console.mistral.ai/api-keys', free: false },
  { id: 'xai', age: 'adult', name: 'xAI', base: 'https://api.x.ai/v1', keyUrl: 'https://console.x.ai', free: false },
  { id: 'custom', age: 'own', name: 'Özel (OpenAI uyumlu)', base: '', keyUrl: '', free: false },
];

const LS_BASE = 'aichess.customBase';
export const getCustomBase = () => localStorage.getItem(LS_BASE) || '';
export const setCustomBase = (u: string) => localStorage.setItem(LS_BASE, u.trim().replace(/\/+$/, ''));
const baseOf = (p: Provider) => (p.id === 'custom' ? getCustomBase() : p.base);

function authHeaders(p: Provider, key: string): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (p.id === 'anthropic') {
    h['x-api-key'] = key;
    h['anthropic-version'] = '2023-06-01';
  }
  return h;
}

export interface AiModel {
  provider: ProviderId;
  id: string;
  label: string;
  status?: 'ok' | 'bad';
  note?: string;
  created?: number; // modelin çıkış zamanı (saniye), sağlayıcı verirse
}

const LS_KEYS = 'aichess.keys';
const LS_MODELS = 'aichess.models';

export function getKeys(): Partial<Record<ProviderId, string>> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEYS) || '{}');
  } catch {
    return {};
  }
}
export function setKeys(k: Partial<Record<ProviderId, string>>) {
  localStorage.setItem(LS_KEYS, JSON.stringify(k));
}
export function getModels(): AiModel[] {
  try {
    return JSON.parse(localStorage.getItem(LS_MODELS) || '[]');
  } catch {
    return [];
  }
}

export function setModels(m: AiModel[]) {
  localStorage.setItem(LS_MODELS, JSON.stringify(m));
}

function prettyName(id: string): string {
  let n = id.replace(/:free$/, '').replace(/^models\//, '');
  n = n.includes('/') ? n.split('/').pop()! : n;
  return n
    .split(/[-_]/)
    .map((w) => (w.length <= 3 && /\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Sağlayıcıdan ücretsiz/kullanılabilir sohbet modellerini çeker. */
async function fetchProviderModels(p: Provider, key: string): Promise<AiModel[]> {
  const base = baseOf(p);
  if (!base) throw new Error(T('{p}: adres girilmemiş', { p: p.name }));
  const res = await fetch(`${base}/models`, { headers: authHeaders(p, key) });
  if (!res.ok) throw new Error(`${p.name}: ${res.status}`);
  const data = await res.json();
  const list: any[] = data.data || data.models || [];
  let ids: string[] = list.map((m) => String(m.id || m.name));
  if (p.id === 'openrouter') {
    ids = list
      .filter((m) => String(m.id).endsWith(':free') || (m.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0))
      .filter((m) => !m.architecture?.output_modalities || m.architecture.output_modalities.includes('text'))
      .filter((m) => !/embed|image|tts|audio|router/i.test(String(m.id)))
      .map((m) => String(m.id));
  } else if (p.id === 'gemini') {
    ids = ids.map((i) => i.replace(/^models\//, '')).filter((i) => /^gem/i.test(i) && !/embed|image|tts|audio|live|vision/i.test(i));
  } else if (p.id === 'groq') {
    ids = ids.filter((i) => !/whisper|tts|guard|embed|playai|orpheus|compound/i.test(i));
  } else if (p.id === 'openai') {
    ids = ids.filter((i) => /^(gpt|o\d|chatgpt)/i.test(i) && !/audio|realtime|image|tts|transcribe|search|embedding|instruct/i.test(i));
  } else {
    ids = ids.filter((i) => !/embed|ocr|moderation|whisper|tts|image|audio/i.test(i));
  }
  const created = new Map(list.map((m) => [String(m.id || m.name).replace(/^models\//, ''), Number(m.created) || undefined]));
  return ids.sort().map((id) => ({ provider: p.id, id, label: prettyName(id), created: created.get(id) }));
}

export async function refreshModels(): Promise<{ models: AiModel[]; errors: string[] }> {
  const keys = getKeys();
  const old = new Map(getModels().map((m) => [`${m.provider}:${m.id}`, m]));
  const models: AiModel[] = [];
  const errors: string[] = [];
  for (const p of PROVIDERS) {
    const k = keys[p.id];
    if (!k) continue;
    try {
      models.push(...(await fetchProviderModels(p, k)));
    } catch (e) {
      errors.push(String((e as Error).message || e));
    }
  }
  // Önceki test sonuçlarını koru
  for (const m of models) {
    const o = old.get(`${m.provider}:${m.id}`);
    if (o?.status) {
      m.status = o.status;
      m.note = o.note;
    }
  }
  localStorage.setItem(LS_MODELS, JSON.stringify(models));
  return { models, errors };
}

export interface AiReply {
  move: string | null; // modelin söylediği hamle (yasal olmayabilir!)
  comment: string; // modelin kısa sözü
  raw: string;
}

export class RateLimitError extends Error {
  /** Kaç saniye sonra tekrar denenebilir (biliniyorsa) */
  retryAfter?: number;
  constructor(msg: string, retryAfter?: number) {
    super(msg);
    this.retryAfter = retryAfter;
  }
}

/** Sağlayıcının cevabından bekleme süresini (saniye) çıkarır */
function retrySeconds(res: Response | null, msg: string): number | undefined {
  const h = (n: string) => res?.headers.get(n) ?? null;
  const ra = h('retry-after');
  if (ra && !isNaN(Number(ra))) return Number(ra);
  // OpenRouter: sıfırlanma zamanı (milisaniye cinsinden saat)
  const reset = h('x-ratelimit-reset');
  if (reset && /^\d{10,}$/.test(reset)) {
    const ms = Number(reset) > 1e12 ? Number(reset) : Number(reset) * 1000;
    return Math.max(1, Math.round((ms - Date.now()) / 1000));
  }
  // Groq: "2m59.5s" gibi
  const gr = h('x-ratelimit-reset-requests') || h('x-ratelimit-reset-tokens');
  const dur = (t: string) => {
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m(?!s))?(?:([\d.]+)s)?$/);
    return m && (m[1] || m[2] || m[3]) ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Math.ceil(Number(m[3] || 0)) : undefined;
  };
  if (gr && dur(gr)) return dur(gr);
  // Gemini: "Please retry in 23.4s" ya da retryDelay "23s"
  const mm = msg.match(/retry (?:in|after) ([\d.]+)\s*s/i) || msg.match(/"retryDelay"\s*:\s*"([\d.]+)s"/);
  if (mm) return Math.ceil(Number(mm[1]));
  const tm = msg.match(/try again in ((?:\d+h)?(?:\d+m)?(?:[\d.]+s)?)/i);
  if (tm && dur(tm[1])) return dur(tm[1]);
  if (/per-day|per day|daily/i.test(msg)) {
    const d = new Date();
    d.setUTCHours(24, 0, 0, 0);
    return Math.round((d.getTime() - Date.now()) / 1000);
  }
  return undefined;
}
export class AiError extends Error {}

/** Mod: normal = yasal hamleler söylenir, kaos = söylenmez, ultra = tahta durumu da söylenmez */
export type ChaosMode = 'normal' | 'kaos' | 'ultra';

async function errorDetail(res: Response): Promise<string> {
  let msg = '';
  try {
    const t = await res.text();
    try {
      const j = JSON.parse(t);
      msg = j?.error?.message || j?.message || j?.[0]?.error?.message || t;
    } catch {
      msg = t;
    }
  } catch {}
  msg = String(msg).replace(/\s+/g, ' ').slice(0, 90);
  if (res.status === 404 && /data policy|privacy/i.test(msg)) return T('OpenRouter gizlilik ayarında ücretsiz modellere izin verilmemiş');
  if (res.status === 401) return T('anahtar geçersiz');
  if (res.status === 402) return T('bu model ücretli ya da kredi gerekiyor');
  if (res.status === 404) return T('model bulunamadı ({m})', { m: msg });
  return `hata ${res.status}${msg ? ': ' + msg : ''}`;
}

export type ChatMsg = { role: 'user' | 'assistant'; content: string };

// "Kendin oynat": API yok, istem metni kullanıcıya gösterilir, o da kendi sohbet uygulamasına
// yapıştırıp cevabı geri getirir. Pencereyi main.ts açar.
export class ManualCancel extends AiError {}
export const isManual = (m: AiModel) => m.provider === 'manual';
export const manualModel = (name: string): AiModel => {
  const n = name.trim().slice(0, 24) || 'AI';
  return { provider: 'manual', id: 'manual-' + n.toLocaleLowerCase().replace(/\s+/g, '-'), label: n };
};
type ManualHandler = (prompt: string, model: AiModel, retry: boolean) => Promise<string>;
let manualHandler: ManualHandler | null = null;
export const setManualHandler = (h: ManualHandler) => (manualHandler = h);

async function chat(model: AiModel, prompt: string, history: ChatMsg[] = [], retry = false): Promise<string> {
  if (isManual(model)) {
    if (!manualHandler) throw new AiError('manual');
    return manualHandler(prompt, model, retry);
  }
  const p = PROVIDERS.find((x) => x.id === model.provider)!;
  const key = getKeys()[model.provider];
  if (!key) throw new AiError(T('{p} anahtarı yok', { p: p.name }));
  let res: Response;
  try {
    res = await fetch(`${baseOf(p)}/chat/completions`, {
      method: 'POST',
      headers: {
        ...authHeaders(p, key),
        'Content-Type': 'application/json',
        ...(p.id === 'openrouter' ? { 'X-Title': "Okto's Champions" } : {}),
      },
      // Bazı modeller "system" mesajını desteklemiyor, bu yüzden her şeyi tek mesajda gönderiyoruz
      body: JSON.stringify({ model: model.id, messages: [...history, { role: 'user', content: prompt }], temperature: 0.7 }),
    });
  } catch (e) {
    throw new AiError(T('internet bağlantısı yok ya da sunucuya ulaşılamadı'));
  }
  if (res.status === 429) {
    let body = '';
    try {
      body = await res.text();
    } catch {}
    throw new RateLimitError('kota', retrySeconds(res, body));
  }
  if (!res.ok) throw new AiError(await errorDetail(res));
  const data = await res.json();
  if (data?.error) {
    const m = String(data.error.message || data.error);
    if (/rate|quota|limit/i.test(m)) throw new RateLimitError(m, retrySeconds(res, JSON.stringify(data.error)));
    throw new AiError(m.slice(0, 90));
  }
  const msg = data?.choices?.[0]?.message ?? {};
  // Bazı "düşünen" modeller cevabı farklı alana yazıyor
  return String(msg.content || msg.reasoning || msg.reasoning_content || '');
}

/** Modelden hamle ister. Yasal olup olmadığını burada kontrol etmiyoruz: saçmalamak serbest. */
export async function askAiMove(
  model: AiModel,
  opts: { color: 'beyaz' | 'siyah'; pgn: string; fen: string; legal: string[]; mode: ChaosMode; feedback?: string; history?: ChatMsg[]; situation?: string },
): Promise<AiReply> {
  let prompt =
    `You are playing a game of chess as ${opts.color === 'beyaz' ? 'White' : 'Black'}.\n` +
    (opts.mode === 'ultra'
      ? `${opts.pgn || 'You move first.'}\n`
      : `Moves so far (PGN): ${opts.pgn || '(game start, you move first)'}\n`);
  if (opts.mode !== 'ultra') prompt += `Current position (FEN): ${opts.fen}\n`;
  if (opts.mode === 'normal') prompt += `Legal moves: ${opts.legal.join(' ')}\n`;
  if (opts.situation) prompt += `Game situation: ${opts.situation}\n`;
  if (opts.feedback) prompt += `\nNOTE: ${opts.feedback}\n`;
  prompt +=
    `\nAnswer in exactly this format and nothing else:\n` +
    `MOVE: <your move in standard algebraic notation, e.g. Nf3, exd5, O-O, e8=Q>\n` +
    `COMMENT: <one short, fun trash-talk sentence in ${LANG === 'de' ? 'German' : LANG === 'en' ? 'English' : 'Turkish'} about the current game situation, max 15 words>`;
  // Ultra kaos: tek bir sohbet. Model kendi önceki mesajlarını görür, tahtayı aklında tutmak zorunda.
  const hist = opts.mode === 'ultra' ? opts.history : undefined;
  if (hist && hist.length) {
    prompt = (opts.pgn || 'Your move.') + (opts.situation ? `\nGame situation: ${opts.situation}` : '') + (opts.feedback ? `\nNOTE: ${opts.feedback}` : '') + `\nReply again as MOVE: ... and COMMENT: ...`;
  } else if (hist) {
    prompt = prompt.replace('\n', '\nThis is one continuous conversation: I will only tell you each opponent move, you must keep track of the board yourself.\n');
  }
  const raw = await chat(model, prompt, hist ?? [], !!opts.feedback);
  if (hist) {
    hist.push({ role: 'user', content: prompt }, { role: 'assistant', content: raw.slice(0, 600) || '(no answer)' });
    if (hist.length > 120) hist.splice(2, 2); // ilk açıklamayı koru, en eski hamleleri at
  }
  return { ...parseReply(raw), raw };
}

/** Modelin çalışıp çalışmadığını küçük bir istekle dener. */
export async function testModel(model: AiModel): Promise<'ok' | 'quota' | string> {
  try {
    await chat(model, 'Reply with the single word: OK');
    return 'ok';
  } catch (e) {
    if (e instanceof RateLimitError) return 'quota';
    return (e as Error).message;
  }
}

const MOVE_RE = /^(O-O-O|O-O|0-0-0|0-0|[KQRBNkqrbn]?[a-h]?[1-8]?[x:-]?[a-z]\d+(=?[QRBNqrbn])?[+#]?|[a-h][1-8][a-h][1-8][qrbn]?)$/;

export function parseReply(raw: string): { move: string | null; comment: string } {
  const text = raw.replace(/<think>[\s\S]*?<\/think>/g, '');
  // Son "MOVE:" satırını al (bazı modeller önce şablonu tekrar ediyor)
  const lines = [...text.matchAll(/MOVE\s*[:：]\s*(.+)/gi)].map((m) => m[1]);
  const c = [...text.matchAll(/COMMENT\s*[:：]\s*(.+)/gi)].map((m) => m[1]).pop();
  let move: string | null = null;
  const pickFrom = (s: string) => {
    for (let tok of s.replace(/[*`"'“”()\[\]]/g, ' ').split(/\s+/)) {
      tok = tok.replace(/^\d+\.+/, '').replace(/[.,;!?]+$/, '');
      if (tok && MOVE_RE.test(tok)) return tok;
    }
    return null;
  };
  for (let i = lines.length - 1; i >= 0 && !move; i--) move = pickFrom(lines[i]);
  if (!move && lines.length) {
    // MOVE satırı var ama hamleye benzemiyor: olduğu gibi al (saçmalık da bir cevaptır)
    move = lines[lines.length - 1].replace(/[*`"']/g, '').trim().split(/\s+/)[0] || null;
  }
  if (!move) move = pickFrom(text);
  return { move, comment: c ? c.replace(/^[\s"'*“”]+|[\s"'*“”]+$/g, '').slice(0, 120) : '' };
}
