// Kendi botunu yap: isim, görünüm, ELO, oyun tarzı ve eğilimler.
// Bot, Stockfish'in en iyi birkaç aday hamlesi arasından kendi kişiliğine göre seçer.
import type { Chess, Move } from 'chess.js';
import { T, LANG, type Lang } from './i18n';

export type Style = 'aggressive' | 'balanced' | 'defensive' | 'chaotic';
export type TraitId =
  | 'gambit'
  | 'castle'
  | 'trader'
  | 'notrade'
  | 'earlyqueen'
  | 'nobn'
  | 'enpassant'
  | 'underpromo'
  | 'checker'
  | 'kingwalk'
  | 'knights';

export interface Trait {
  id: TraitId;
  name: string; // Türkçe (T ile çevrilir)
  desc: string;
  premium: boolean; // reklamla ya da Bot Atölyesi ile açılır
  conflicts?: TraitId;
}

export const TRAITS: Trait[] = [
  { id: 'gambit', name: 'Gambit sever', desc: 'Açılışta piyon feda etmeyi sever.', premium: false },
  { id: 'castle', name: 'Rok aşığı', desc: 'Fırsat bulunca hemen rok yapar.', premium: false },
  { id: 'trader', name: 'Takas sever', desc: 'Eşit taş takaslarına bayılır.', premium: false, conflicts: 'notrade' },
  { id: 'notrade', name: 'Takastan kaçar', desc: 'Taşlarına çok bağlı, takas etmez.', premium: false, conflicts: 'trader' },
  { id: 'earlyqueen', name: 'Erken vezir', desc: 'Veziri oyunun başında ortaya çıkarır.', premium: false },
  { id: 'nobn', name: 'Fil-at takası yapmaz', desc: 'Filiyle at, atıyla fil asla almaz.', premium: true },
  { id: 'enpassant', name: 'En passant ustası', desc: 'Geçerken almayı asla kaçırmaz.', premium: true },
  { id: 'underpromo', name: 'Hep ata terfi', desc: 'Piyonu sona gelince vezir değil at yapar.', premium: true },
  { id: 'checker', name: 'Şah manyağı', desc: 'Şah çekebiliyorsa çeker.', premium: true },
  { id: 'kingwalk', name: 'Kral yürüyüşü', desc: 'Kralını tahtada gezdirmeyi sever.', premium: true },
  { id: 'knights', name: 'At delisi', desc: 'Atlarını oynatmaya bayılır.', premium: true },
];

export const STYLES: { id: Style; name: string; desc: string }[] = [
  { id: 'aggressive', name: 'Saldırgan', desc: 'Alır, şah çeker, ileri gider.' },
  { id: 'balanced', name: 'Dengeli', desc: 'Ne gerekiyorsa onu yapar.' },
  { id: 'defensive', name: 'Savunmacı', desc: 'Önce sağlam durur, sonra bakar.' },
  { id: 'chaotic', name: 'Kaotik', desc: 'Ne yapacağı hiç belli olmaz.' },
];

export const BOT_PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const;
export const BOT_EMOJIS = ['🐱', '🦊', '🐸', '🐼', '🐙', '🦉', '🐲', '👻', '🤖', '🦄', '🐧', '🍕'];
export const BOT_COLORS: [string, string][] = [
  ['#ffd36b', '#ff9a3c'],
  ['#4fb3ff', '#1e4fd6'],
  ['#9be37a', '#2f9c5a'],
  ['#3ff0c2', '#0a8f86'],
  ['#ff7ab6', '#b8227a'],
  ['#c08cff', '#6a3fd1'],
  ['#ff6b6b', '#a3171f'],
  ['#5b5370', '#16121f'],
];

export interface CustomLines {
  start?: string;
  capture?: string;
  check?: string;
  win?: string;
  lose?: string;
}

export interface CustomBot {
  id: string; // 'c:...'
  name: string;
  look: string; // taş adı (pawn...) ya da emoji
  color: number; // BOT_COLORS sırası
  elo: number; // 400-3000
  style: Style;
  traits: TraitId[];
  lines?: CustomLines; // özel sözler (Bot Atölyesi)
  from?: string; // arkadaştan geldiyse gönderenin adı
}

const LS = 'aichess.customBots';
export function getCustomBots(): CustomBot[] {
  try {
    return JSON.parse(localStorage.getItem(LS) || '[]');
  } catch {
    return [];
  }
}
export function saveCustomBots(list: CustomBot[]) {
  localStorage.setItem(LS, JSON.stringify(list));
}
export const findCustom = (id: string) => getCustomBots().find((b) => b.id === id);
export function upsertCustom(b: CustomBot) {
  const list = getCustomBots();
  const i = list.findIndex((x) => x.id === b.id);
  if (i >= 0) list[i] = b;
  else list.push(b);
  saveCustomBots(list);
}
export function deleteCustom(id: string) {
  saveCustomBots(getCustomBots().filter((b) => b.id !== id));
}
export const newBotId = () => 'c:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** Kendi yaptığın botlar (arkadaştan gelenler sayılmaz) */
export const ownBotCount = () => getCustomBots().filter((b) => !b.from).length;

// ---- Paylaşma kodu ----
const PREFIX = 'OKTO1-';
const clampElo = (e: number) => Math.max(400, Math.min(3000, Math.round(e / 50) * 50));

export function shareCode(b: CustomBot, author: string): string {
  const data = { n: b.name, k: b.look, c: b.color, e: b.elo, s: b.style, t: b.traits, l: b.lines, a: author };
  const json = JSON.stringify(data);
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return PREFIX + b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Kodu bota çevirir; bozuksa null */
export function parseCode(code: string): CustomBot | null {
  const m = code.trim().match(/OKTO1-([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const d = JSON.parse(new TextDecoder().decode(bytes));
    const traits = (Array.isArray(d.t) ? d.t : []).filter((t: string) => TRAITS.some((x) => x.id === t));
    const style = STYLES.some((x) => x.id === d.s) ? d.s : 'balanced';
    const look = typeof d.k === 'string' && d.k.length <= 8 ? d.k : 'pawn';
    const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : undefined);
    const lines: CustomLines | undefined = d.l && typeof d.l === 'object' ? { start: str(d.l.start), capture: str(d.l.capture), check: str(d.l.check), win: str(d.l.win), lose: str(d.l.lose) } : undefined;
    return {
      id: newBotId(),
      name: String(d.n || 'Bot').slice(0, 20),
      look,
      color: Math.max(0, Math.min(BOT_COLORS.length - 1, Number(d.c) || 0)),
      elo: clampElo(Number(d.e) || 1200),
      style,
      traits,
      lines,
      from: String(d.a || '?').slice(0, 20),
    };
  } catch {
    return null;
  }
}

// ---- Varsayılan sözler (tarza göre) ----
type L5 = { start: string[]; capture: string[]; check: string[]; win: string[]; lose: string[] };
const STYLE_LINES: Record<Style, Record<Lang, L5>> = {
  aggressive: {
    tr: { start: ['Hücum! Geri adım yok!'], capture: ['Bir tane daha!', 'Yut bakalım!'], check: ['Şah! Kaçabilirsen kaç!'], win: ['Saldırı her zaman kazanır!'], lose: ['Daha çok saldırmalıydım...'] },
    en: { start: ['Attack! No retreat!'], capture: ['One more!', 'Gulp!'], check: ['Check! Run if you can!'], win: ['Attack always wins!'], lose: ['I should have attacked more...'] },
    de: { start: ['Angriff! Kein Rückzug!'], capture: ['Noch einer!', 'Happs!'], check: ['Schach! Lauf, wenn du kannst!'], win: ['Angriff gewinnt immer!'], lose: ['Ich hätte mehr angreifen sollen...'] },
  },
  balanced: {
    tr: { start: ['İyi bir oyun olsun.'], capture: ['Teşekkürler, alıyorum.'], check: ['Şah.'], win: ['Güzel maçtı.'], lose: ['Tebrikler, hak ettin.'] },
    en: { start: ['Have a good game.'], capture: ["Thanks, I'll take that."], check: ['Check.'], win: ['Nice game.'], lose: ['Congrats, well deserved.'] },
    de: { start: ['Gutes Spiel!'], capture: ['Danke, das nehme ich.'], check: ['Schach.'], win: ['Schönes Spiel.'], lose: ['Glückwunsch, verdient.'] },
  },
  defensive: {
    tr: { start: ['Kalem sağlam. Gel bakalım.'], capture: ['Sabırla bekledim.'], check: ['Sıra bende. Şah.'], win: ['Sabır kazandı.'], lose: ['Duvarım yıkıldı...'] },
    en: { start: ['My fortress is solid. Come on.'], capture: ['I waited patiently.'], check: ['My turn. Check.'], win: ['Patience wins.'], lose: ['My wall fell...'] },
    de: { start: ['Meine Festung steht. Komm nur.'], capture: ['Ich habe geduldig gewartet.'], check: ['Jetzt ich. Schach.'], win: ['Geduld gewinnt.'], lose: ['Meine Mauer ist gefallen...'] },
  },
  chaotic: {
    tr: { start: ['Plan mı? Hiç olmadı ki!'], capture: ['Neden aldım bilmiyorum ama aldım!'], check: ['Şah! Sanırım?'], win: ['Kaos kazandı!'], lose: ['Kaos bu sefer bana döndü.'] },
    en: { start: ['A plan? Never had one!'], capture: ["Don't know why I took it, but I did!"], check: ['Check! I think?'], win: ['Chaos wins!'], lose: ['Chaos turned on me this time.'] },
    de: { start: ['Ein Plan? Hatte ich nie!'], capture: ['Keine Ahnung warum, aber genommen!'], check: ['Schach! Glaube ich?'], win: ['Das Chaos siegt!'], lose: ['Diesmal hat sich das Chaos gegen mich gewendet.'] },
  },
};

export function customLines(b: CustomBot): L5 {
  const base = STYLE_LINES[b.style][LANG];
  const l = b.lines ?? {};
  const pickL = (own: string | undefined, def: string[]) => (own && own.trim() ? [own.trim()] : def);
  return { start: pickL(l.start, base.start), capture: pickL(l.capture, base.capture), check: pickL(l.check, base.check), win: pickL(l.win, base.win), lose: pickL(l.lose, base.lose) };
}

export function customBio(b: CustomBot): string {
  const st = STYLES.find((s) => s.id === b.style)!;
  const tr = b.traits.map((t) => T(TRAITS.find((x) => x.id === t)!.name));
  return [T(st.name), ...tr].join(' · ');
}

// ---- Hamle seçimi ----
/** Motor ayarı (ELO'ya göre) */
export function customSearch(elo: number): { n: number; movetime: number; depth?: number; blunder: number; tol: number } {
  const depth = elo < 800 ? 2 : elo < 1200 ? 4 : elo < 1700 ? 7 : elo < 2200 ? 10 : undefined;
  const movetime = elo < 1200 ? 150 : elo < 2000 ? 400 : elo < 2600 ? 800 : 1400;
  const blunder = elo < 600 ? 0.4 : elo < 900 ? 0.2 : elo < 1200 ? 0.08 : elo < 1500 ? 0.03 : 0;
  const tol = Math.max(25, Math.min(400, (2900 - elo) / 5));
  return { n: 8, movetime, depth, blunder, tol };
}

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Aday hamleler arasından botun kişiliğine göre birini seçer. cands: motorun UCI hamleleri ve puanları. */
export function chooseCustomMove(b: CustomBot, g: Chess, cands: { move: string; score: number }[], ply: number): Move | null {
  const legal = g.moves({ verbose: true });
  if (!legal.length) return null;
  const has = (t: TraitId) => b.traits.includes(t);
  const uci = (m: Move) => m.from + m.to + (m.promotion ?? '');
  const promo = (m: Move): Move => {
    if (has('underpromo') && m.promotion && m.promotion !== 'n') return legal.find((x) => x.from === m.from && x.to === m.to && x.promotion === 'n') ?? m;
    return m;
  };
  // Kesin eğilim: en passant varsa hep alır
  if (has('enpassant')) {
    const ep = legal.find((m) => m.isEnPassant());
    if (ep) return ep;
  }
  const isBN = (m: Move) => !!m.captured && ((m.piece === 'b' && m.captured === 'n') || (m.piece === 'n' && m.captured === 'b'));
  const S = customSearch(b.elo);
  // Rastgele hata (düşük ELO ve kaotik tarz)
  const blunder = S.blunder * (b.style === 'chaotic' ? 1.5 : 1) + (b.style === 'chaotic' ? 0.05 : 0);
  let pool = legal;
  if (has('nobn') && pool.some((m) => !isBN(m))) pool = pool.filter((m) => !isBN(m));
  if (Math.random() < blunder) return promo(pool[Math.floor(Math.random() * pool.length)]);

  let list = cands
    .map((c) => ({ c, m: pool.find((m) => uci(m) === c.move || (m.from + m.to === c.move.slice(0, 4) && !c.move[4])) }))
    .filter((x): x is { c: { move: string; score: number }; m: Move } => !!x.m);
  if (!list.length) {
    // Motor bir şey bulamadı ya da hepsi yasak: havuzdan rastgele
    return promo(pool[Math.floor(Math.random() * pool.length)]);
  }
  const best = Math.max(...list.map((x) => x.c.score));
  const tol = S.tol + (b.traits.length ? 40 : 0) + (b.style === 'chaotic' ? 80 : 0);
  // Mat varsa kaçırma (yüksek ELO), kendini mat ettirme
  list = list.filter((x) => x.c.score >= best - tol || x.c.score > 9000);
  const opening = ply < 20;
  const bonus = (m: Move): number => {
    let s = 0;
    const check = m.san.includes('+') || m.san.includes('#');
    const forward = m.color === 'w' ? Number(m.to[1]) - Number(m.from[1]) : Number(m.from[1]) - Number(m.to[1]);
    if (b.style === 'aggressive') s += (m.captured ? 40 : 0) + (check ? 40 : 0) + (forward > 0 ? 12 : 0);
    if (b.style === 'defensive') s += (forward < 0 ? 15 : 0) + (m.captured ? -10 : 0) + (m.isKingsideCastle() || m.isQueensideCastle() ? 40 : 0);
    if (b.style === 'chaotic') s += (Math.random() - 0.5) * 240;
    if (has('castle') && (m.isKingsideCastle() || m.isQueensideCastle())) s += 150;
    const equalTrade = !!m.captured && VAL[m.captured] === VAL[m.piece] && m.piece !== 'p';
    if (has('trader') && equalTrade) s += 90;
    if (has('notrade') && equalTrade) s -= 120;
    if (has('earlyqueen') && opening && m.piece === 'q') s += 100;
    if (has('checker') && check) s += 110;
    if (has('kingwalk') && m.piece === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle() && ply > 10) s += 100;
    if (has('knights') && m.piece === 'n') s += 70;
    if (has('gambit') && opening && m.piece === 'p') {
      // Piyon rakibe "buyur al" diyor mu?
      try {
        g.move(m.san);
        if (g.moves({ verbose: true }).some((r) => r.to === m.to && r.captured === 'p')) s += 130;
        g.undo();
      } catch {}
    }
    return s;
  };
  let pick = list[0];
  let top = -Infinity;
  for (const x of list) {
    const v = x.c.score + bonus(x.m) + Math.random() * 10;
    if (v > top) {
      top = v;
      pick = x;
    }
  }
  return promo(pick.m);
}
