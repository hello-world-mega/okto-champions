import './style.css';
import { Board, pieceClass, type Key } from './board';
import { SQUARES, type Move, type PieceSymbol } from 'chess.js';
import { Engine, LEVELS, type Level } from './engine';
import { Host, line, pieceName, mascotSvg } from './host';
import { getBot, botLines, allOptions, defKey, viewOf, myName, type PlayerDef, type PlayerView, type Option } from './players';
import { IC, appBar, slotHtml, pickPlayer, dialog } from './ui';
import { mateFx, illegalFx, checkFx, flipFx, pieceFx, type Pt } from './fx';
import { PIECE_IMG } from './pieces';
import { loadOpenings, openingName, localOpening } from './openings';
import { PROVIDERS, askAiMove, getKeys, getModels, refreshModels, setKeys, setModels, testModel, getCustomBase, setCustomBase, RateLimitError, ManualCancel, setManualHandler, type ChaosMode, type ChatMsg } from './ai';
import { askManual, closeManual, writeClip, readClip } from './manual';
import { chooseCustomMove, customSearch, getCustomBots, upsertCustom, deleteCustom, newBotId, ownBotCount, shareCode, parseCode, customBio, TRAITS, STYLES, BOT_PIECES, BOT_EMOJIS, BOT_COLORS, type CustomBot, type TraitId } from './custombots';
import { customAvatar } from './avatars';
import { Reviewer, GRADES, type Grade, type Review } from './review';
import { play as sfx, soundOn, setSound } from './sound';
import { newChess, legalFromText, interpretForced, applyForced, kingSquare, kingAttacked, type Forced } from './chaos';
import { recordGame, leaderboard } from './ratings';
import { Online, type NetMsg } from './online';
import { T, LANG, LANGS, langChosen, setLang, type Lang } from './i18n';
import * as shop from './shop';
import { remember, recentSaid, report, flushReports, type Said } from './report';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { currentOutfit } from './shop';

type Color = 'white' | 'black';
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');
const toColor = (c: 'w' | 'b'): Color => (c === 'w' ? 'white' : 'black');
const toC = (c: Color): 'w' | 'b' => (c === 'white' ? 'w' : 'b');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header id="host" class="host"></header>
  <main class="arena">
    <div id="card-top" class="card"></div>
    <div class="board-wrap"><div id="board" class="board"></div>
      <div id="badges" class="badges"></div>
      <div id="promo" class="promo hidden"></div>
    </div>
    <div id="card-bottom" class="card"></div>
    <div id="movelist" class="movelist"></div>
    <div id="result" class="result hidden"></div>
  </main>
  <nav class="controls">
    <button id="btn-menu" class="ctl" aria-label="${T('Ana menü')}">${IC.home}<span>${T('Menü')}</span></button>
    <button id="btn-pause" class="ctl">${IC.pause}<span>${T('Duraklat')}</span></button>
    <button id="btn-hint" class="ctl">${IC.bulb}<span>${T('Tavsiye')}</span><em class="ctl-badge"></em></button>
    <button id="btn-undo" class="ctl">${IC.undo}<span>${T('Geri al')}</span><em class="ctl-badge"></em></button>
    <button id="btn-set" class="ctl" aria-label="${T('Ayarlar')}">${IC.gear}<span>${T('Ayarlar')}</span></button>
  </nav>
  <div id="screen" class="screen hidden"></div>
  <div id="modal" class="modal hidden"></div>
`;

const host = new Host(document.getElementById('host')!);
setManualHandler((prompt, model, retry) => askManual(prompt, model.label, retry));
let engine = new Engine();
let game = newChess();

// ---- Ayarlar ----
const LS_SETUP = 'aichess.setup';
const LS_MODE = 'aichess.mode';
let aiTalk = localStorage.getItem('aichess.aiTalk') !== '0';
// "Büyük hile yok": kaos modlarında kral yenemez, şah tehdidi boş verilemez
let noBigCheat = localStorage.getItem('aichess.noBigCheat') === '1';
let chaosMode: ChaosMode = (localStorage.getItem(LS_MODE) as ChaosMode) || 'kaos';
const reviewer = new Reviewer();

let defs: Record<Color, PlayerDef> = { white: { type: 'human', name: 'Sen' }, black: { type: 'bot', botId: 'kaptan-kale' } };
try {
  const saved = JSON.parse(localStorage.getItem(LS_SETUP) || 'null');
  if (saved?.white && saved?.black) defs = saved;
} catch {}
let views: Record<Color, PlayerView> = { white: viewOf(defs.white), black: viewOf(defs.black) };
let orientation: Color = 'white';
let busy = false;
let paused = false;
let gameId = 0;
/** Ultra kaos sohbet geçmişi (her maç için sıfırlanır). */
let ultraHist: { game: number; white: ChatMsg[]; black: ChatMsg[] } = { game: -1, white: [], black: [] };
let ended = false;
let forcedEnd: { winner: Color | null; text: string } | null = null;

// Kendi hamle kaydımız (kural dışı hamleler dahil)
interface LogEntry {
  san: string;
  color: 'w' | 'b';
  from: string | null;
  to: string;
  captured?: PieceSymbol;
  capturedColor?: 'w' | 'b';
  before: string;
  after?: string;
  move?: Move;
  forced?: Forced;
}
let log: LogEntry[] = [];
let viewPly: number | null = null; // hamle listesinden seçilen geçmiş an (null = canlı)
const reviews = new Map<number, Review | { ply: number; grade: Grade; to: string }>();
const illegal: Record<Color, number> = { white: 0, black: 0 };
const cardSay: Record<Color, { text: string; until: number; since?: number; said?: Said }> = { white: { text: '', until: 0 }, black: { text: '', until: 0 } };

const isHuman = (c: Color) => defs[c].type === 'human';
const anyHuman = () => isHuman('white') || isHuman('black');
const isOver = () => ended || !!forcedEnd || game.isGameOver();

function legalDests(): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const s of SQUARES) {
    const ms = game.moves({ square: s, verbose: true });
    if (ms.length) dests.set(s, [...new Set(ms.map((m) => m.to))]); // terfide aynı kare 4 kez gelir
  }
  return dests;
}

const board = new Board(document.getElementById('board')!, (from, to) => void onUserMove(from, to));

function humanCanMove(): boolean {
  return !isOver() && isHuman(toColor(game.turn())) && !busy && !paused;
}

function sync() {
  queueSnapshot();
  const viewing = viewPly !== null && viewPly < log.length;
  if (!viewing) viewPly = null;
  const last = log[(viewing ? viewPly! : log.length) - 1];
  const can = humanCanMove() && !viewing;
  const fen = viewing ? (viewPly === 0 ? newChess().fen() : log[viewPly! - 1].after!) : game.fen();
  board.set({
    fen,
    orientation,
    check: !viewing && game.inCheck() ? (kingSquare(game, game.turn()) as Key | null) : null,
    lastMove: last ? ([last.from ?? last.to, last.to] as Key[]) : undefined,
    dests: can ? legalDests() : new Map(),
  });
  renderCards();
  renderControls();
  renderBadges();
  renderMoveList();
  renderViewBar();
}

function renderViewBar() {
  // Hamle listesinin sağ ucunda durur; yerleşimi değiştirmez, tahta küçülmez
  const ml = document.getElementById('movelist')!;
  let bar = document.querySelector<HTMLElement>('.view-bar');
  ml.classList.toggle('has-view', viewPly !== null);
  if (viewPly === null) {
    bar?.remove();
    return;
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'view-bar';
    ml.after(bar);
  }
  bar.innerHTML = `<button>${T('Canlıya dön')}</button>`;
  bar.querySelector('button')!.onclick = () => {
    viewPly = null;
    sync();
  };
}

// ---- Kartlar ----
const VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const GLYPH: Record<PieceSymbol, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

function captured(by: Color) {
  const caps = log
    .filter((m) => toColor(m.color) === by && m.captured && m.capturedColor !== m.color)
    .map((m) => m.captured!)
    .sort((a, b) => VALUES[b] - VALUES[a]);
  return { list: caps.map((p) => GLYPH[p]).join(''), score: caps.reduce((s, p) => s + VALUES[p], 0) };
}

function cardHtml(color: Color): string {
  const p = views[color];
  const active = !isOver() && toColor(game.turn()) === color;
  const mine = captured(color);
  const diff = mine.score - captured(other(color)).score;
  const say = cardSay[color].until > Date.now() ? cardSay[color].text : '';
  const fresh = Date.now() - (cardSay[color].since ?? 0) < 250;
  return `
    <div class="card-inner ${active ? 'active' : ''}">
      <div class="av">${p.avatar}${defs[color].type === 'ai' && (defs[color] as any).model.provider !== 'manual' && !isOver() ? `<button class="swap-chip" data-swap="${color}" aria-label="${T('Modeli değiştir')}">${IC.swap}</button>` : ''}</div>
      <div class="meta">
        <div class="name">${esc(p.name)} <span class="elo">${p.elo}</span></div>
        <div class="caps ${color === 'white' ? 'caps-black' : 'caps-white'}">${mine.list}${diff > 0 ? `<span class="plus">+${diff}</span>` : ''}${
          illegal[color] ? `<span class="illegal">⚠ ${T('{n} kural dışı', { n: illegal[color] })}</span>` : ''
        }</div>
      </div>
      <div class="side">
        <span class="color-chip ${color}"></span>
        ${active && busy ? '<span class="dots"><i></i><i></i><i></i></span>' : ''}
      </div>
      ${say ? `<div class="card-say ${fresh ? 'fresh' : ''}" data-c="${color}">${esc(say)}${cardSay[color].said ? `<i class="say-flag" aria-label="${T('Bildir')}">${IC.flag}</i>` : ''}</div>` : ''}
    </div>`;
}

function renderCards() {
  document.getElementById('card-top')!.innerHTML = cardHtml(other(orientation));
  document.getElementById('card-bottom')!.innerHTML = cardHtml(orientation);
}

function speak(color: Color, text: string) {
  if (!text) return;
  const ms = Math.min(7000, Math.max(3500, text.split(/\s+/).length * 300 + 1000));
  // Yapay zekâ ve kullanıcıların yaptığı botların sözleri bildirilebilir
  const d = defs[color];
  const src = d.type === 'ai' ? `${d.model.provider}/${d.model.id}` : d.type === 'bot' && d.botId.startsWith('c:') ? 'custom-bot' : '';
  const said: Said | undefined = src ? { by: views[color].name, src, text, at: Date.now() } : undefined;
  if (said) remember(said);
  cardSay[color] = { text, until: Date.now() + ms, since: Date.now(), said };
  renderCards();
  setTimeout(renderCards, ms + 100);
}

function renderControls() {
  const h = document.getElementById('btn-hint') as HTMLButtonElement;
  h.style.display = !isOver() && !onlineGame && !viewPly && humanCanMove() && !(isHuman('white') && isHuman('black')) ? '' : 'none';
  h.querySelector('.ctl-badge')!.textContent = shop.DEV ? '∞' : String(shop.tipsLeft());
  const u = document.getElementById('btn-undo') as HTMLButtonElement;
  const canUndo = undoTarget() !== null;
  u.style.display = canUndo ? '' : 'none';
  u.querySelector('.ctl-badge')!.textContent = shop.DEV ? '∞' : String(shop.undosLeft());
  const b = document.getElementById('btn-pause') as HTMLButtonElement;
  if (ended) {
    b.style.display = '';
    b.innerHTML = `${IC.flag}<span>${T('Sonuç')}</span>`;
    return;
  }
  const show = !isOver() && (paused || !anyHuman());
  b.style.display = show ? '' : 'none';
  b.innerHTML = paused ? `${IC.play}<span>${T('Devam')}</span>` : `${IC.pause}<span>${T('Duraklat')}</span>`;
}

// ---- Ücretli: motorun önerisi ve maç içinde model değiştirme ----
async function needPack(id: shop.ProductId, title: string, body: string): Promise<boolean> {
  if (shop.has(id)) return true;
  const c = await dialog(title, `<p>${body}</p>`, [{ label: `${IC.bag} ${T('Mağazaya git')}`, primary: true }, { label: T('Vazgeç') }]);
  if (c === 0) showStore(() => hideScreen());
  return false;
}

async function showHint() {
  if (!humanCanMove()) return;
  if (shop.tipsLeft() <= 0) {
    const c = await dialog(
      T("Okto'nun tavsiyesi bitti"),
      `<p>${T('Kısa bir reklam izleyerek 1 tavsiye kazanabilir ya da mağazadan paket alabilirsin.')}</p>`,
      [{ label: `${IC.film} ${T('Reklam izle')}`, primary: true }, { label: `${IC.bag} ${T('Mağaza')}` }],
    );
    if (c === 1) return showStore(() => hideScreen());
    if (c !== 0) return;
    if (!(await shop.showRewarded())) {
      await dialog(T('Reklam yok'), `<p>${T('Şu an reklam yüklenemedi. İnternetini kontrol edip tekrar dene.')}</p>`, [{ label: T('Tamam') }]);
      return;
    }
    shop.addTips(1);
  }
  if (!humanCanMove()) return;
  const myGame = gameId;
  const fen = game.fen();
  host.say(T('Okto düşünüyor...'), 'normal', true);
  const a = await engine.analyse(fen, 900, 1).catch(() => null);
  if (myGame !== gameId || game.fen() !== fen || !a?.best) return;
  shop.useTip();
  board.setArrow(a.best.slice(0, 2) as Key, a.best.slice(2, 4) as Key);
  host.say(T('Okto\'nun tavsiyesi: yeşil oku takip et! Kalan tavsiye: {n}', { n: shop.DEV ? '∞' : shop.tipsLeft() }), 'excited', true);
  renderControls();
}

async function switchModel(color: Color) {
  if (defs[color].type !== 'ai' || isOver()) return;
  if (!(await needPack('switch_model', T('Model değiştirme'), T('Maç sürerken yapay zekâyı başka bir modelle değiştirmek için mağazadan "Maç içinde model değiştirme" paketini ya da Premium\'u al.')))) return;
  const cur = defKey(defs[color]);
  const o = await pickPlayer(document.getElementById('modal')!, T('Yeni model'), [cur, defKey(defs[other(color)])], 'ai');
  if (!o || o.def.type !== 'ai' || isOver()) return;
  const oldName = views[color].name;
  // Bekleyen hamle isteğini iptal edip yeni modelle devam et
  const old = gameId;
  gameId++;
  if (ultraHist.game === old) ultraHist = { game: gameId, white: [], black: [] };
  busy = false;
  defs[color] = o.def;
  views[color] = viewOf(o.def);
  host.say(T('Oyuncu değişikliği! {a} çıktı, {b} oyuna girdi.', { a: oldName, b: views[color].name }), 'excited', true);
  sync();
  nextTurn();
}

/** Dil değişince sayfayı yenilemeden yazıları günceller (süren maç kaybolmasın diye) */
function applyLanguage() {
  const labels: [string, string][] = [['btn-menu', 'Menü'], ['btn-hint', 'Tavsiye'], ['btn-undo', 'Geri al'], ['btn-set', 'Ayarlar']];
  for (const [id, k] of labels) document.querySelector(`#${id} span`)!.textContent = T(k);
  document.getElementById('btn-menu')!.setAttribute('aria-label', T('Ana menü'));
  host.relabel();
  if (started) views = { white: viewOf(defs.white), black: viewOf(defs.black) };
  sync();
}

// ---- Tahtayı ekrana sığdır (sayfa kaymasın) ----
function fitBoard() {
  const app = document.getElementById('app')!;
  const wrap = document.querySelector<HTMLElement>('.board-wrap')!;
  const arena = document.querySelector<HTMLElement>('.arena')!;
  wrap.style.width = '100%';
  // Tahta dışındaki her şeyin yüksekliği
  const others = app.scrollHeight - wrap.offsetHeight;
  const room = app.clientHeight - others - 2;
  // 8'in katı olsun ki bütün kareler tam piksele otursun
  const w = Math.floor(Math.max(220, Math.min(arena.clientWidth, room)) / 8) * 8;
  wrap.style.width = `${w}px`;
}
window.addEventListener('resize', () => fitBoard());

// ---- Hamle geri alma (sadece bota / yapay zekâya karşı) ----
function undoTarget(): number | null {
  if (!started || isOver() || onlineGame) return null;
  const humans = (['white', 'black'] as Color[]).filter(isHuman);
  if (humans.length !== 1) return null;
  for (let i = log.length - 1; i >= 0; i--) if (toColor(log[i].color) === humans[0] && !log[i].forced) return i;
  return null;
}

async function doUndo() {
  if (undoTarget() === null) return;
  if (shop.undosLeft() <= 0) {
    const c = await dialog(
      T('Geri alma hakkın kalmadı'),
      `<p>${T('Kısa bir reklam izleyerek 1 geri alma kazanabilir ya da mağazadan paket alabilirsin.')}</p>`,
      [{ label: `${IC.film} ${T('Reklam izle')}`, primary: true }, { label: `${IC.bag} ${T('Mağaza')}` }],
    );
    if (c === 1) return showStore(() => hideScreen());
    if (c !== 0) return;
    if (!(await shop.showRewarded())) {
      await dialog(T('Reklam yok'), `<p>${T('Şu an reklam yüklenemedi. İnternetini kontrol edip tekrar dene.')}</p>`, [{ label: T('Tamam') }]);
      return;
    }
    shop.addUndos(1);
  }
  const j = undoTarget(); // reklam sırasında oyun değişmiş olabilir
  if (j === null || !shop.useUndo()) return renderControls();
  // Sıradaki bilgisayar hamlesini iptal et
  const oldGame = gameId;
  gameId++;
  if (ultraHist.game === oldGame) {
    ultraHist.game = gameId;
    for (const c of ['white', 'black'] as Color[])
      if (ultraHist[c].length) ultraHist[c].push({ role: 'user', content: 'Takeback: the last moves were cancelled. Continue from before them.' }, { role: 'assistant', content: 'OK.' });
  }
  busy = false;
  engine.stop();
  game = newChess(log[j].before);
  log = log.slice(0, j);
  for (const k of [...reviews.keys()]) if (k > j) reviews.delete(k);
  stats.white = emptyStats();
  stats.black = emptyStats();
  for (const r of reviews.values()) if ('move' in r && r.move) stats[toColor(r.move.color)][r.grade]++;
  illegal.white = log.filter((x) => x.forced && toColor(x.color) === 'white').length;
  illegal.black = log.filter((x) => x.forced && toColor(x.color) === 'black').length;
  viewPly = null;
  host.say(T('Hamle geri alındı. Kalan geri alma: {n}', { n: shop.undosLeft() }));
  sync();
  nextTurn();
}

// ---- Hamle listesi ----
function renderMoveList() {
  const el = document.getElementById('movelist')!;
  if (!log.length) {
    el.innerHTML = `<span class="ml-empty">${T('Hamleler burada görünecek')}</span>`;
    return;
  }
  el.innerHTML = log
    .map((m, i) => {
      const r = reviews.get(i + 1);
      const g = r ? GRADES[r.grade] : null;
      const num = i % 2 === 0 ? `<span class="ml-num">${i / 2 + 1}.</span>` : '';
      return `${num}<span class="ml-move ${m.forced ? 'forced' : ''} ${viewPly === i + 1 ? 'viewing' : ''}" data-ply="${i + 1}">${esc(m.san)}${
        g ? `<b class="ml-g" style="--c:${g.color}" title="${T(g.label)}">${g.sym}</b>` : '<b class="ml-g pending">…</b>'
      }</span>`;
    })
    .join('');
  if (viewPly === null) el.scrollLeft = el.scrollWidth;
}

// ---- Rozetler (son iki hamle) ----
const SQ_FILES = 'abcdefgh';
function renderBadges() {
  const el = document.getElementById('badges')!;
  const n = viewPly ?? log.length;
  const parts: string[] = [];
  for (const ply of [n - 1, n]) {
    if (ply < 1) continue;
    const r = reviews.get(ply);
    if (!r) continue;
    const to = 'move' in r ? r.move.to : r.to;
    const g = GRADES[r.grade];
    const f = SQ_FILES.indexOf(to[0]);
    const rank = Number(to[1]) - 1;
    const x = orientation === 'white' ? f : 7 - f;
    const y = orientation === 'white' ? 7 - rank : rank;
    const fx = ply === n ? `fx-${r.grade}` : 'old';
    parts.push(
      `<div class="sq-fx ${fx}" data-k="${ply}-${r.grade}" style="left:${x * 12.5}%;top:${y * 12.5}%;--c:${g.color}"><span class="badge">${g.sym}</span></div>`,
    );
  }
  const key = parts.join('');
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = key;
  }
}

// ---- İnsan hamlesi ----
function isPromotion(orig: Key, dest: Key): boolean {
  const piece = game.get(orig as any);
  return !!piece && piece.type === 'p' && (dest[1] === '8' || dest[1] === '1');
}

function askPromotion(color: Color): Promise<PieceSymbol> {
  const el = document.getElementById('promo')!;
  const pieces: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  el.innerHTML = `<div class="promo-box">${pieces
    .map((p) => `<button data-p="${p}" class="promo-btn"><i class="${pieceClass(toC(color), p)}"></i></button>`)
    .join('')}</div>`;
  el.classList.remove('hidden');
  return new Promise((resolve) => {
    el.querySelectorAll<HTMLButtonElement>('.promo-btn').forEach((b) =>
      b.addEventListener('click', () => {
        el.classList.add('hidden');
        resolve(b.dataset.p as PieceSymbol);
      }),
    );
  });
}

async function onUserMove(orig: Key, dest: Key) {
  let promotion: PieceSymbol | undefined;
  if (isPromotion(orig, dest)) promotion = await askPromotion(toColor(game.turn()));
  const before = game.fen();
  let mv: Move | null = null;
  try {
    mv = game.move({ from: orig, to: dest, promotion });
  } catch {}
  if (!mv) return sync();
  if (onlineGame) net.send({ t: 'move', from: mv.from, to: mv.to, promotion: mv.promotion });
  afterLegal(mv, before);
}

// ---- Hamleden sonra ----
let commentTimer = 0;

function afterLegal(mv: Move, before: string) {
  board.setArrow(null);
  log.push({ san: mv.san, color: mv.color, from: mv.from, to: mv.to, captured: mv.captured, capturedColor: mv.captured ? (mv.color === 'w' ? 'b' : 'w') : undefined, before, after: game.fen(), move: mv });
  const ply = log.length;
  const mover = toColor(mv.color);
  reviewer.review(before, mv, ply, (r) => onReview(r));
  botChatter(mover, mv);
  // Değerlendirme gelmezse yine de bir şey söyle
  clearTimeout(commentTimer);
  commentTimer = window.setTimeout(() => {
    if (log.length === ply && !reviews.get(ply) && !isOver()) host.say(line('filler'));
  }, 2500);
  if (game.isCheckmate()) {
    sfx('mate');
    host.say(line('mate'), 'excited');
    mateFx(toColor(game.turn()), T('ŞAH MAT'));
  } else if (game.isGameOver()) {
    sfx('draw');
    host.say(line('draw'));
  } else if (game.inCheck()) {
    sfx('check');
    checkFx();
  } else sfx(mv.promotion ? 'promote' : /[kq]/.test(mv.flags) ? 'castle' : mv.captured ? 'capture' : 'move');
  sync();
  if (isOver()) return endGame();
  nextTurn();
}

function afterForced(f: Forced, color: Color, before: string) {
  const name = views[color].name;
  const ply = log.length + 1;
  log.push({ san: f.san, color: toC(color), from: f.from, to: f.to, captured: f.captured?.type, capturedColor: f.captured?.color, before, after: game.fen(), forced: f });
  reviews.set(ply, { ply, grade: 'illegal', to: f.to });
  reviewer.markIllegal(ply);
  illegal[color]++;
  // Okto'nun tepkisi
  const k = f.kinds;
  let text = '';
  if (k.includes('spawn')) text = line('spawn', { p: name });
  else if (k.includes('wrongColor')) text = line('wrongColor', { p: name });
  else if (k.includes('selfCapture')) text = line('selfCapture', { p: name });
  else text = line('teleport', { p: name, m: f.san });
  sfx(f.captured?.type === 'k' ? 'kingEaten' : k.includes('spawn') ? 'spawn' : k.includes('wrongColor') ? 'wrongColor' : k.includes('selfCapture') ? 'selfCapture' : 'teleport');
  illegalFx(T(k.includes('spawn') ? 'YOKTAN VAR OLDU!' : k.includes('wrongColor') ? 'RENK KARIŞTI!' : k.includes('selfCapture') ? 'KENDİ TAŞINI YEDİ!' : 'KURAL DIŞI!'));
  const flip = () =>
    flipFx(() => {
      orientation = other(orientation);
      sync();
    });
  // Kral yendi mi?
  if (f.captured?.type === 'k') {
    const winner = f.captured.color === toC(color) ? other(color) : color;
    forcedEnd = { winner, text: T('Kral yendi!') };
    text = line('kingEaten', { p: name });
    mateFx(other(winner), T('KRAL YENDİ'));
  } else if (kingAttacked(game, toC(color)) || !kingSquare(game, game.turn())) {
    // Hamleyi yapan kendi kralını açıkta bıraktı: rakip kralı yer
    forcedEnd = { winner: other(color), text: T('Kral açıkta kaldı!') };
    text = line('kingExposed', { p: name, o: views[other(color)].name });
    mateFx(color, T('KRAL YENDİ'));
  }
  host.say(text, 'shocked');
  sync();
  playForcedFx(f, flip);
  if (isOver()) return endGame();
  nextTurn();
}

const PIECE_KEY: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** Kare merkezinin tahtadaki yeri (yüzde) */
function sqPt(sq: string): Pt {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const col = orientation === 'white' ? f : 7 - f;
  const row = orientation === 'white' ? 7 - r : r;
  return { x: (col + 0.5) * 12.5, y: (row + 0.5) * 12.5 };
}
/** Kural dışı hamleyi tahtada canlandırır (gerçek taş animasyon bitene kadar gizlenir). */
function playForcedFx(f: Forced, flip: () => void) {
  const k = f.kinds;
  const kind = k.includes('spawn') ? 'spawn' : k.includes('wrongColor') ? 'wrongColor' : k.includes('selfCapture') ? 'selfCapture' : 'teleport';
  const img = PIECE_IMG[f.pieceColor + PIECE_KEY[f.piece]];
  const cap = f.captured ? PIECE_IMG[f.captured.color + PIECE_KEY[f.captured.type]] : undefined;
  const target = board.pieceAt(f.to);
  if (target) target.style.visibility = 'hidden';
  pieceFx(kind, img, f.from ? sqPt(f.from) : null, sqPt(f.to), cap, () => {
    if (target) target.style.visibility = '';
    if (k.includes('wrongColor')) flip();
  });
}

// ---- Okto'nun yorumları ----
function botChatter(color: Color, mv: Move) {
  const d = defs[color];
  if (d.type !== 'bot') return;
  const b = getBot(d.botId);
  if (game.isCheckmate()) return speak(color, pick(botLines(b).win));
  if (game.inCheck() && Math.random() < 0.6) return speak(color, pick(botLines(b).check));
  if (mv.captured && Math.random() < 0.35) return speak(color, pick(botLines(b).capture));
}

type Stats = Record<Grade, number>;
const emptyStats = (): Stats => ({ brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0, illegal: 0 });
const stats: Record<Color, Stats> = { white: emptyStats(), black: emptyStats() };

function onReview(r: Review) {
  const e = log[r.ply - 1];
  if (!e || e.move !== r.move) return; // eski oyundan kalan sonuç
  reviews.set(r.ply, r);
  const color = toColor(r.move.color);
  stats[color][r.grade]++;
  renderBadges();
  renderMoveList();
  if (isOver() || r.ply !== log.length) return;
  // Her hamleye bir yorum
  const p = views[color].name;
  const isAi = defs[color].type === 'ai';
  const mv = r.move;
  let text: string;
  let mood: 'normal' | 'excited' | 'shocked' = 'normal';
  if (r.grade === 'blunder' && isAi && Math.random() < 0.6) text = line('aiBlunder', { p });
  else if (r.grade === 'brilliant' && isAi) text = line('aiBrilliant', { p });
  else text = line(r.grade as any, { p });
  if (r.grade === 'blunder' || r.grade === 'mistake' || r.grade === 'miss') mood = 'shocked';
  if (r.grade === 'brilliant' || r.grade === 'great') mood = 'excited';
  if (mv.captured === 'q') text = line('queenTaken') + ' ' + text;
  else if (mv.captured && Math.random() < 0.5) text = line('capture', { p, x: pieceName(mv.captured) }) + ' ' + text;
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) text = line('castle') + ' ' + text;
  if (mv.isPromotion()) text = line('promote') + ' ' + text;
  if (game.inCheck()) text = T('Şah! ') + text;
  // Açılışın adı (kural dışı hamle olmadıysa)
  const op = log.some((x) => x.forced) ? null : openingName(log.map((x) => x.san));
  let situation = '';
  if (op && op !== lastOpening) {
    lastOpening = op;
    const o = line('opening', { o: localOpening(op) });
    text = r.grade === 'book' ? o : o + ' ' + text;
  } else if (r.score !== undefined) {
    // Oyunun gidişatı: kim önde, dengeler değişti mi?
    lastScore = r.score;
    const leader: Color | null = r.score > 150 ? 'white' : r.score < -150 ? 'black' : null;
    if (leader && lastLeader && leader !== lastLeader) situation = line('swing', { p: views[leader].name });
    else if (leader && !lastLeader && Math.abs(r.score) > 300) situation = line('leadBig', { p: views[leader].name });
    else if (leader && Math.abs(r.score) > 900 && saidCrush !== other(leader)) {
      saidCrush = other(leader);
      situation = line('crushing', { o: views[other(leader)].name });
    }
    if (leader) lastLeader = leader;
  }
  if (situation) text += ' ' + situation;
  else if ((r.grade === 'good' || r.grade === 'excellent') && Math.random() < 0.35) text += ' ' + line('filler');
  host.say(text, mood);
}

// ---- Bilgisayar tarafı ----
async function nextTurn() {
  const color = toColor(game.turn());
  const d = defs[color];
  if (d.type === 'human' || d.type === 'remote' || paused || busy || isOver()) return;
  const myGame = gameId;
  busy = true;
  sync();
  const t0 = Date.now();
  let res: { legal?: Move; before?: string; forced?: Forced } | null = null;
  if (d.type === 'stockfish') res = await engineMove(LEVELS[d.level - 1], myGame);
  else if (d.type === 'bot') {
    const b = getBot(d.botId);
    res = b.custom ? await customMove(b.custom, myGame) : await engineMove(b.level, myGame);
  }
  else if (d.type === 'ai') res = await aiMove(color, myGame);
  if (myGame !== gameId) return;
  // Akış okunabilsin diye her bilgisayar hamlesi en az 2,5 saniye sürer
  const wait = 2500 - (Date.now() - t0);
  if (res && wait > 0) await sleep(wait);
  if (myGame !== gameId) return;
  busy = false;
  if (res?.legal) {
    let mv: Move | null = null;
    try {
      mv = game.move(res.legal.san);
    } catch {}
    if (!mv) {
      game.load(res.legal.after, { skipValidation: true });
      mv = res.legal;
    }
    afterLegal(mv, res.before!);
  } else if (res?.forced) {
    afterForced(res.forced, color, res.before!);
  } else sync();
}

function randomMove(): Move | null {
  const ms = game.moves({ verbose: true });
  return ms.length ? pick(ms) : null;
}

/** Hamleyi asıl oyunu değiştirmeden bir deneme tahtasında hesaplar. */
function trial(fn: (g: ReturnType<typeof newChess>) => Move | null): { legal?: Move; before: string } | null {
  const before = game.fen();
  const g = newChess(before);
  const mv = fn(g);
  return mv ? { legal: mv, before } : null;
}

async function engineMove(lv: Level, myGame: number) {
  if (Math.random() < lv.blunder) {
    await sleep(250 + Math.random() * 400);
    const r = randomMove();
    return r && myGame === gameId ? trial((g) => g.move(r.san)) : null;
  }
  const fen = game.fen();
  let timer = 0;
  const timeout = new Promise<null>((r) => (timer = window.setTimeout(() => r(null), lv.movetime + 5000)));
  const uci = await Promise.race([engine.bestMove(fen, lv), timeout]);
  clearTimeout(timer);
  if (myGame !== gameId) return null;
  if (!uci || uci === '(none)') {
    // Motor takıldı: yeniden başlat ve rastgele oyna
    engine.terminate();
    engine = new Engine();
    const r = randomMove();
    return r ? trial((g) => g.move(r.san)) : null;
  }
  return trial((g) => {
    try {
      return g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      return null;
    }
  });
}

/** Özel bot: motorun en iyi adayları arasından kişiliğine göre seçer */
async function customMove(c: CustomBot, myGame: number) {
  const fen = game.fen();
  const S = customSearch(c.elo);
  let timer = 0;
  const timeout = new Promise<null>((r) => (timer = window.setTimeout(() => r(null), S.movetime + 6000)));
  const cands = await Promise.race([engine.candidates(fen, S.n, S.movetime, S.depth), timeout]);
  clearTimeout(timer);
  if (myGame !== gameId) return null;
  if (!cands) {
    engine.terminate();
    engine = new Engine();
  }
  const g = newChess(fen);
  const mv = chooseCustomMove(c, g, cands ?? [], log.length);
  return mv ? trial((t) => t.move({ from: mv.from, to: mv.to, promotion: mv.promotion })) : null;
}

function lastMoveText(): string {
  const m = log[log.length - 1];
  return m ? `Opponent's last move: ${m.san}` : '';
}

function pgnMoves(): string {
  return log.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san)).join(' ');
}

/** Yapay zekâya oyunun durumu (laf atarken buna göre konuşsun diye) */
function aiSituation(color: Color): string {
  const parts: string[] = [];
  if (lastOpening) parts.push(`Opening: ${lastOpening}.`);
  const s = color === 'white' ? lastScore : -lastScore;
  const ev = s > 900 ? 'you are completely winning' : s > 300 ? 'you are clearly better' : s > 100 ? 'you are slightly better' : s < -900 ? 'you are completely lost' : s < -300 ? 'you are clearly worse' : s < -100 ? 'you are slightly worse' : 'the game is roughly equal';
  if (log.length > 1) parts.push(`Engine evaluation: ${ev}.`);
  const last = log[log.length - 1];
  const rv = reviews.get(log.length);
  if (last && toColor(last.color) !== color) parts.push(`Your opponent ${views[other(color)].name} just played ${last.san}${rv ? ` (rated: ${rv.grade})` : ''}.`);
  if (illegal[other(color)]) parts.push(`Your opponent has made ${illegal[other(color)]} illegal moves so far.`);
  if (noBigCheat && chaosMode !== 'normal') {
    parts.push('House rule: you may never capture the king and you may never ignore a check.');
    if (kingAttacked(game, toC(color))) parts.push('Your king is in check right now!');
  }
  return parts.join(' ');
}

async function aiMove(color: Color, myGame: number): Promise<{ legal?: Move; before: string; forced?: Forced } | null> {
  const d = defs[color] as Extract<PlayerDef, { type: 'ai' }>;
  const name = views[color].name;
  let feedback: string | undefined;
  let waits = 0;
  let errors = 0;
  while (myGame === gameId && !paused) {
    try {
      const r = await askAiMove(d.model, {
        color: color === 'white' ? 'beyaz' : 'siyah',
        pgn: chaosMode === 'ultra' ? lastMoveText() : pgnMoves(),
        fen: game.fen(),
        legal: game.moves(),
        mode: chaosMode,
        feedback,
        situation: aiSituation(color),
        history: (ultraHist.game === myGame ? ultraHist : (ultraHist = { game: myGame, white: [], black: [] }))[color],
      });
      if (myGame !== gameId) return null;
      errors = 0;
      if (r.comment && aiTalk) speak(color, r.comment);
      const said = r.move ?? '';
      // 1) Gerçek hamle mi?
      const legal = said ? trial((g) => legalFromText(g, said)) : null;
      if (legal) return legal;
      // 2) Kural dışı ama tahtada oynatılabilir mi? (Normal modda kurallara uyulur)
      if (said && chaosMode !== 'normal') {
        const before = game.fen();
        const f = interpretForced(game, said, toC(color));
        if (f) {
          const g = newChess(before);
          applyForced(g, f, toC(color));
          const bigCheat = f.captured?.type === 'k' || !kingSquare(g, toC(color)) || kingAttacked(g, toC(color));
          if (noBigCheat && bigCheat) {
            // Büyük hile yok: hamle oynatılmaz, model tekrar denemeli
            illegal[color]++;
            const inCheck = kingAttacked(game, toC(color));
            sfx('rejected');
            host.say(line(f.captured?.type === 'k' ? 'bigCheatKing' : inCheck ? 'bigCheatCheck' : 'bigCheatExpose', { p: name, m: said }), 'shocked');
            renderCards();
            feedback =
              f.captured?.type === 'k'
                ? `Your move "${said}" tries to capture the king, which is not allowed. Play a different move.`
                : inCheck
                  ? `Your move "${said}" ignores that your king is in check. You must get your king out of check. Play a different move.`
                  : `Your move "${said}" would leave your own king in check, which is not allowed. Play a different move.`;
            await sleep(1500);
            continue;
          }
          game = g;
          return { forced: f, before };
        }
      }
      // 3) Hiç anlamı yok: tekrar sor
      illegal[color]++;
      host.say(line('nonsense', { p: name, m: said || T('(boş cevap)') }), 'shocked');
      renderCards();
      feedback = `Your previous answer "${said}" could not be played. Answer with a legal move in standard algebraic notation.`;
      await sleep(1500);
    } catch (e) {
      if (myGame !== gameId) return null;
      if (e instanceof ManualCancel) {
        // Kendin oynat: kullanıcı duraklattı
        paused = true;
        renderControls();
        return null;
      }
      const msg = (e as Error).message || String(e);
      if (e instanceof RateLimitError && e.retryAfter && e.retryAfter > 90) {
        // Uzun bekleme (ör. günlük kota): ne kadar bekleneceğini söyle ve maçı durdur
        const back = new Date(Date.now() + e.retryAfter * 1000);
        const c = back.toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' });
        host.say(line('quotaLong', { p: name, t: waitText(e.retryAfter), c }), 'shocked', true);
        paused = true;
        return null;
      }
      if (e instanceof RateLimitError && waits < 5) {
        waits++;
        const secs = e.retryAfter ? e.retryAfter + 1 : 6 * waits;
        host.say(e.retryAfter ? line('quotaWait', { p: name, t: waitText(secs) }) : line('quota', { p: name }), 'normal', true);
        await sleep(secs * 1000);
        continue;
      }
      errors++;
      console.warn(e);
      if (errors >= 3 || e instanceof RateLimitError) {
        host.say(line('aiPaused', { p: name, e: msg }), 'shocked');
        paused = true;
        return null;
      }
      host.say(line('aiError', { p: name, e: msg }), 'shocked');
      await sleep(3000 * errors);
    }
  }
  return null;
}

/** Bekleme süresini okunur yazar: "40 saniye", "3 dakika", "2 saat 10 dakika" */
function waitText(sec: number): string {
  if (sec < 60) return T('{n} saniye', { n: Math.ceil(sec) });
  const m = Math.ceil(sec / 60);
  if (m < 60) return T('{n} dakika', { n: m });
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? T('{h} saat {m} dakika', { h, m: r }) : T('{n} saat', { n: h });
}

// ---- Oyun sonu ----
function resultOf(): { winner: Color | null; text: string } {
  if (forcedEnd) return forcedEnd;
  if (game.isCheckmate()) return { winner: game.turn() === 'w' ? 'black' : 'white', text: T('Şah mat!') };
  if (game.isStalemate()) return { winner: null, text: T('Pat') };
  if (game.isThreefoldRepetition()) return { winner: null, text: T('Üç kez tekrar') };
  if (game.isInsufficientMaterial()) return { winner: null, text: T('Yetersiz taş') };
  return { winner: null, text: T('Berabere') };
}

function summaryHtml(): string {
  const show: Grade[] = ['brilliant', 'great', 'best', 'inaccuracy', 'mistake', 'miss', 'blunder', 'illegal'];
  const cols = show.filter((g) => g !== 'illegal' || illegal.white || illegal.black);
  const head = cols.map((g) => `<b class="sum-sym" style="--c:${GRADES[g].color}" title="${T(GRADES[g].label)}">${GRADES[g].sym}</b>`).join('');
  const row = (c: Color) =>
    `<span class="sum-name"><span class="av xs">${views[c].avatar}</span><span>${esc(views[c].name)}</span></span>${cols
      .map((g) => {
        const n = g === 'illegal' ? illegal[c] : stats[c][g];
        return `<span class="sum-n ${n ? '' : 'zero'}">${n}</span>`;
      })
      .join('')}`;
  return `<div class="summary" style="--n:${cols.length}"><span></span>${head}${row('white')}${row('black')}</div>`;
}

function endGame() {
  if (ended) return;
  ended = true;
  busy = false;
  const r = resultOf();
  const winnerName = r.winner ? views[r.winner].name : null;
  if (r.winner) {
    const ld = defs[other(r.winner)];
    if (ld.type === 'bot') speak(other(r.winner), pick(botLines(getBot(ld.botId)).lose));
  }
  // ELO
  let eloHtml = '';
  if (defKey(defs.white) !== defKey(defs.black) && !noRate) {
    const score = r.winner === 'white' ? 1 : r.winner === 'black' ? 0 : 0.5;
    const ch = recordGame(defs.white, views.white.name, defs.black, views.black.name, score);
    const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
    const cls = (n: number) => (n >= 0 ? 'up' : 'down');
    eloHtml = `<div class="elo-change"><span>${esc(views.white.name)} <b class="${cls(ch.white)}">${fmt(ch.white)}</b></span><span>${esc(views.black.name)} <b class="${cls(ch.black)}">${fmt(ch.black)}</b></span></div>`;
  }
  const el = document.getElementById('result')!;
  const inTour = !!tour && tour.playing;
  const decisive = !!r.winner;
  const head = r.winner
    ? `<span class="av lg">${views[r.winner].avatar}</span><small class="res-kicker">${T('KAZANAN')}</small><b class="res-title">${esc(winnerName!)}</b>`
    : `<span class="res-draw">½</span><b class="res-title">${T('Berabere')}</b>`;
  el.innerHTML = `<div class="result-box">
      ${head}
      <span class="result-reason">${r.text}</span>
      ${eloHtml}
      ${summaryHtml()}
      <div class="res-actions">
        <button class="btn" id="btn-hide">${T('Tahtaya bak')}</button>
        <button class="btn primary" id="btn-again">${T(inTour ? 'Turnuvaya dön' : onlineGame ? 'Rövanş' : 'Yeni maç')}</button>
      </div></div>`;
  el.classList.add('hidden');
  // Efektler görünsün diye sonuç kartı biraz sonra açılır
  setTimeout(() => {
    if (ended && gameIdAtEnd === gameId) el.classList.remove('hidden');
  }, decisive ? 2400 : 900);
  const gameIdAtEnd = gameId;
  if (inTour) finishTourMatch(r.winner);
  document.getElementById('btn-again')!.onclick = () => {
    if (inTour) return showTournament();
    if (onlineGame) {
      if (!net.connected) return host.say(T('Arkadaşınla bağlantı koptu. Menüden yeni bir oda kurabilirsin.'));
      net.send({ t: 'rematch' });
      return startRematch();
    }
    openSetup();
  };
  document.getElementById('btn-hide')!.onclick = () => {
    el.classList.add('hidden');
    renderControls();
  };
  setTimeout(() => {
    const s = el.querySelector('.summary');
    if (s) s.outerHTML = summaryHtml();
  }, 1500);
  renderControls();
}

// ---- Yeni oyun ----
function startGame() {
  gameId++;
  closeManual();
  started = true;
  lastOpening = null;
  lastLeader = null;
  saidCrush = null;
  lastScore = 0;
  loadOpenings();
  noRate = false;
  busy = false;
  paused = false;
  ended = false;
  forcedEnd = null;
  engine.stop();
  game = newChess();
  log = [];
  viewPly = null;
  illegal.white = illegal.black = 0;
  reviewer.reset();
  reviews.clear();
  stats.white = emptyStats();
  stats.black = emptyStats();
  cardSay.white.until = cardSay.black.until = 0;
  hideScreen();
  document.getElementById('result')!.classList.add('hidden');
  document.getElementById('promo')!.classList.add('hidden');
  views = { white: viewOf(defs.white), black: viewOf(defs.black) };
  orientation = isHuman('white') ? 'white' : isHuman('black') ? 'black' : 'white';
  localStorage.setItem(LS_SETUP, JSON.stringify(defs));
  engine.newGame();
  enter3D();
  sfx('start');
  host.say(line('start'), 'excited', true);
  for (const c of ['white', 'black'] as Color[]) {
    const d = defs[c];
    if (d.type === 'bot') speak(c, pick(botLines(getBot(d.botId)).start));
  }
  sync();
  requestAnimationFrame(fitBoard);
  nextTurn();
}

function stopGame() {
  gameId++;
  closeManual();
  busy = false;
  engine.stop();
}

// ---- Maçı kaydet / geri yükle (telefon uygulamayı arka planda kapatırsa maç kaybolmasın) ----
const LS_LIVE = 'aichess.live';
interface Snapshot {
  defs: Record<Color, PlayerDef>;
  fen: string;
  log: LogEntry[];
  reviews: [number, unknown][];
  stats: Record<Color, Stats>;
  illegal: Record<Color, number>;
  orientation: Color;
  ultra: { white: ChatMsg[]; black: ChatMsg[] } | null;
  tour: boolean;
  opening: string | null;
}
let snapTimer = 0;
function saveSnapshot() {
  clearTimeout(snapTimer);
  try {
    if (!started || isOver() || onlineGame) return localStorage.removeItem(LS_LIVE);
    const snap: Snapshot = {
      defs,
      fen: game.fen(),
      log,
      reviews: [...reviews.entries()],
      stats,
      illegal,
      orientation,
      ultra: ultraHist.game === gameId ? { white: ultraHist.white, black: ultraHist.black } : null,
      tour: !!tour?.playing,
      opening: lastOpening,
    };
    localStorage.setItem(LS_LIVE, JSON.stringify(snap));
  } catch {}
}
function queueSnapshot() {
  try {
    clearTimeout(snapTimer);
    snapTimer = window.setTimeout(saveSnapshot, 300);
  } catch {} // açılışta henüz tanımlı değilse
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveSnapshot());
window.addEventListener('pagehide', saveSnapshot);

function restoreSnapshot(): boolean {
  let snap: Snapshot | null = null;
  try {
    snap = JSON.parse(localStorage.getItem(LS_LIVE) || 'null');
  } catch {}
  if (!snap?.defs?.white || !snap.fen) return false;
  if (snap.tour && !(tour && tour.current && tour.champion === undefined)) snap.tour = false;
  gameId++;
  started = true;
  ended = false;
  forcedEnd = null;
  busy = false;
  paused = false;
  defs = snap.defs;
  game = newChess(snap.fen);
  log = snap.log || [];
  reviews.clear();
  for (const [k, v] of snap.reviews || []) reviews.set(k, v as Review);
  stats.white = { ...emptyStats(), ...snap.stats?.white };
  stats.black = { ...emptyStats(), ...snap.stats?.black };
  illegal.white = snap.illegal?.white ?? 0;
  illegal.black = snap.illegal?.black ?? 0;
  orientation = snap.orientation || 'white';
  if (snap.ultra) ultraHist = { game: gameId, white: snap.ultra.white, black: snap.ultra.black };
  if (snap.tour && tour) tour.playing = true;
  lastOpening = snap.opening ?? null;
  views = { white: viewOf(defs.white), black: viewOf(defs.black) };
  loadOpenings();
  engine.newGame();
  host.say(T('Kaldığımız yerden devam ediyoruz!'), 'excited', true);
  return true;
}

// ---- İnternetten oynama ----
const net = new Online();
let onlineGame = false;
let noRate = false; // bağlantı koparsa ELO hesaplanmaz
let myOnlineColor: Color = 'white';
let oppName = 'Arkadaşın';

function leaveOnline() {
  if (onlineGame || net.connected) net.close();
  onlineGame = false;
}

function startOnlineGame(color: Color) {
  myOnlineColor = color;
  defs = { white: { type: 'human', name: 'Sen' }, black: { type: 'remote', name: oppName } };
  if (color === 'black') defs = { white: { type: 'remote', name: oppName }, black: { type: 'human', name: 'Sen' } };
  if (tour) tour.playing = false;
  startGame();
  onlineGame = true;
  host.say(T('İnternet maçı başladı! {o} bağlandı. Sen {c}.', { o: oppName, c: T(color === 'white' ? 'beyazsın' : 'siyahsın') }), 'excited');
}

function startRematch() {
  startOnlineGame(other(myOnlineColor));
}

net.onMessage = (m: NetMsg) => {
  if (m.t === 'move') {
    if (!onlineGame || isOver()) return;
    if (defs[toColor(game.turn())].type !== 'remote') return;
    const before = game.fen();
    let mv: Move | null = null;
    try {
      mv = game.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {}
    if (mv) {
      viewPly = null;
      afterLegal(mv, before);
    }
  } else if (m.t === 'rematch') {
    if (onlineGame) startRematch();
  } else if (m.t === 'resign') {
    if (onlineGame && !isOver()) {
      forcedEnd = { winner: myOnlineColor, text: T('{o} pes etti', { o: oppName }) };
      sync();
      endGame();
    }
  }
};
net.onClose = () => {
  if (!onlineGame) return;
  host.say(T('{o} ile bağlantı koptu.', { o: oppName }), 'shocked');
  if (!isOver()) {
    noRate = true;
    forcedEnd = { winner: null, text: T('Bağlantı koptu (ELO değişmedi)') };
    sync();
    endGame();
  }
};

// ---- Ekranlar ----
let screenBack: () => void = () => showMenu();

function showScreen(html: string) {
  menu3D?.dispose();
  menu3D = null;
  const s = document.getElementById('screen')!;
  s.innerHTML = html;
  s.classList.remove('hidden');
  s.scrollTop = 0;
  const b = s.querySelector<HTMLButtonElement>('#bar-back');
  if (b) b.onclick = () => screenBack();
  return s;
}
function hideScreen() {
  menu3D?.dispose();
  menu3D = null;
  document.getElementById('screen')!.classList.add('hidden');
}

let lastOpening: string | null = null;
let lastLeader: Color | null = null;
let saidCrush: Color | null = null;
let lastScore = 0;
let started = false; // bir maç başladı mı (menüye dönünce devam edebilsin diye)

function showLangPicker(next: () => void) {
  const s = showScreen(`
    <div class="menu lang-menu">
      <div class="menu-hero">
        <div class="menu-mascot wave">${mascotSvg(currentOutfit())}</div>
        <h1>Okto's <span lang="en">Champions</span></h1>
      </div>
      <div class="card-box lang-box">
        <label>Dil seç · Choose language · Sprache wählen</label>
        ${LANGS.map((l) => `<button class="btn lang-btn" data-l="${l.id}"><span class="flag">${l.flag}</span>${l.name}</button>`).join('')}
      </div>
    </div>`);
  s.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach(
    (b) =>
      (b.onclick = () => {
        const changed = b.dataset.l !== LANG;
        setLang(b.dataset.l as Lang);
        // Ekranlardaki sabit yazılar yeni dilde yeniden kurulsun diye sayfa yenilenir
        if (changed) location.reload();
        else next();
      }),
  );
}

let menuEntered = false;
// ---- 3D Okto (menüde ve maç başında) ----
type Okto3D = { play: (a: 'idle' | 'wave' | 'enter') => void; talk: (ms?: number) => void; dispose: () => void };
let menu3D: Okto3D | null = null;
let okto3dMod: Promise<typeof import('./okto3d')> | null = null;
const load3D = () => (okto3dMod ??= import('./okto3d'));
async function mountMenu3D(el: HTMLElement) {
  menu3D?.dispose();
  menu3D = null;
  const m = await load3D().catch(() => null);
  if (!m || !m.webglOk() || !el.isConnected) return;
  el.classList.add('is3d');
  el.innerHTML = '';
  menu3D = m.mountOkto3D(el, currentOutfit(), menuEntered ? 'wave' : 'enter');
}
/** Maç başında 3D Okto aşağıdan fırlar, el sallar ve yerine (üstteki panele) süzülür. Dokunmayı engellemez. */
let intro3D: { dispose(): void; el: HTMLElement } | null = null;
/** Maç başı: 3D Okto aşağıdan çıkar, el sallar, sonra üstteki yerine uçar.
 *  O sırada üstteki küçük Okto gizli kalır, 3D Okto yerine varınca görünür. */
async function enter3D() {
  const mascot = document.querySelector<HTMLElement>('#host .host-mascot')!;
  intro3D?.dispose();
  intro3D = null;
  mascot.classList.add('away');
  const m = await load3D().catch(() => null);
  if (!m || !m.webglOk()) {
    mascot.classList.remove('away');
    host.enter();
    return;
  }
  const el = document.createElement('div');
  el.className = 'okto3d-intro';
  document.body.appendChild(el);
  const o = m.mountOkto3D(el, currentOutfit(), 'enter');
  const me = { el, dispose: () => { o.dispose(); el.remove(); mascot.classList.remove('away'); } };
  intro3D = me;
  setTimeout(() => intro3D === me && el.classList.add('leave'), 3000);
  setTimeout(() => {
    if (intro3D !== me) return;
    mascot.classList.remove('away');
    host.enter();
  }, 3600);
  setTimeout(() => {
    if (intro3D !== me) return;
    me.dispose();
    intro3D = null;
  }, 3800);
}
function showMenu() {
  if (!langChosen()) return showLangPicker(() => showMenu());
  setTimeout(() => (menuEntered = true), 50);
  screenBack = () => showMenu();
  const named = !!localStorage.getItem('aichess.name');
  const live = started && !ended;
  const resumeLabel = onlineGame ? 'Çevrim içi maça dön' : tour?.playing ? 'Turnuva maçına dön' : 'Maça dön';
  const greet = named ? line('greet', { n: myName() }) : T('Selam! Ben Okto.');
  const s = showScreen(`
    <div class="menu">
      <div class="menu-hero">
        <div class="menu-greet">${esc(greet)}</div>
        <div class="menu-mascot wave ${menuEntered ? '' : 'enter'}" id="m-okto">${mascotSvg(currentOutfit())}</div>
        <h1>Okto's <span lang="en">Champions</span></h1>
        ${named ? '' : `<p class="menu-sub">${T('Yapay zekâlar satranç oynarsa ne olur? Gel, birlikte izleyelim.')}</p>`}
      </div>
      ${
        named
          ? ''
          : `<div class="card-box name-box"><label>${T('Önce adını söyler misin?')}</label><div class="row"><input class="input" id="m-name" maxlength="16" placeholder="${T('Adın')}" /><button class="btn primary" id="m-name-ok">${T('Kaydet')}</button></div></div>`
      }
      ${live ? `<button class="btn primary big resume-btn" id="m-resume">${IC.play} ${T(resumeLabel)}</button>` : ''}
      <div class="tiles">
        <button class="tile hero-tile" id="m-1v1"><span class="tile-ic">${IC.swords}</span><b>${T('Tek maç')}</b><small>${T('Sen, botlar ya da yapay zekâlar')}</small></button>
        <button class="tile hero-tile gold" id="m-tour"><span class="tile-ic">${IC.trophy}</span><b>${T('Turnuva')}</b><small>${T(tour && tour.champion === undefined ? 'Turnuvaya devam' : 'Eleme usulü şampiyona')}</small></button>
        <button class="tile" id="m-online"><span class="tile-ic">${IC.globe}</span><b>${T('Çevrim içi')}</b><small>${T('Arkadaşınla oyna')}</small></button>
        <button class="tile" id="m-elo"><span class="tile-ic">${IC.chart}</span><b>${T('Sıralama')}</b><small>${T('ELO puanları')}</small></button>
        <button class="tile wide" id="m-bots"><span class="tile-ic">${IC.robot}</span><span class="tile-text"><b>${T('Botlarım')}</b><small>${T('Kendi botunu yap, arkadaşınla paylaş')}</small></span><span class="slot-go">${IC.chevron}</span></button>
      </div>
      <div class="menu-links">
        <button class="btn" id="m-shop">${IC.bag} ${T('Mağaza')}</button>
        <button class="btn" id="m-set">${IC.gear} ${T('Ayarlar')}</button>
      </div>
      ${shop.DEV ? `<p class="hint small center">${T('Geliştirici sürümü: her şey açık ve sınırsız.')}</p>` : shop.has('unlimited') ? '' : `<p class="hint small center">${T('Bugün kalan ücretsiz maç: {n}', { n: shop.creditsLeft() })}</p>`}
    </div>`);
  const ok = s.querySelector<HTMLButtonElement>('#m-name-ok');
  if (ok)
    ok.onclick = () => {
      const v = s.querySelector<HTMLInputElement>('#m-name')!.value.trim();
      if (v) {
        localStorage.setItem('aichess.name', v);
        showMenu();
      }
    };
  // Okto'ya dokununca el sallar ve yeni bir şey söyler
  const okto = s.querySelector<HTMLElement>('#m-okto')!;
  mountMenu3D(okto);
  okto.onclick = () => {
    menu3D?.play('wave');
    okto.classList.remove('wave');
    void okto.offsetWidth;
    okto.classList.add('wave');
    const g = s.querySelector<HTMLElement>('.menu-greet')!;
    g.textContent = line('greet', { n: myName() });
    g.classList.remove('pop');
    void g.offsetWidth;
    g.classList.add('pop');
  };
  s.querySelector<HTMLButtonElement>('#m-resume')?.addEventListener('click', () => hideScreen());
  s.querySelector<HTMLButtonElement>('#m-1v1')!.onclick = () => openSetup();
  s.querySelector<HTMLButtonElement>('#m-tour')!.onclick = () => showTournament();
  s.querySelector<HTMLButtonElement>('#m-online')!.onclick = () => showOnline();
  s.querySelector<HTMLButtonElement>('#m-elo')!.onclick = () => showLeaderboard();
  s.querySelector<HTMLButtonElement>('#m-bots')!.onclick = () => showBots();
  s.querySelector<HTMLButtonElement>('#m-set')!.onclick = () => openSettings(() => showMenu());
  s.querySelector<HTMLButtonElement>('#m-shop')!.onclick = () => showStore(() => showMenu());
}

/** Arkada süren bir maç varsa, yeni maçtan önce oyuncuya sorar. */
async function confirmAbandon(): Promise<boolean> {
  if (!started || ended) return true;
  const c = await dialog(
    T('Devam eden bir maç var'),
    `<p>${T('Yeni maç başlarsa arkada süren maçın ilerlemesi kaybolur.')}</p>`,
    [{ label: T('Yeni maçı başlat'), primary: true }, { label: T('Vazgeç') }],
  );
  return c === 0;
}

// ---- Mağaza ve haklar ----
/** Günlük hakkı kullanır; bittiyse oyuncuya söyler. */
async function takeCredit(): Promise<boolean> {
  if (shop.useCredit()) return true;
  const c = await dialog(
    T('Bugünlük haklar bitti'),
    `<p>${T('Ücretsiz sürümde günde {n} maç ya da turnuva başlatabilirsin. Yarın hakların yenilenir.', { n: shop.FREE_DAILY })}</p>`,
    [{ label: `${IC.bag} ${T('Sınırsız maç al')}`, primary: true }, { label: T('Tamam') }],
  );
  if (c === 0) showStore(() => showMenu());
  return false;
}

function applyTheme() {
  const t = shop.currentTheme();
  const el = document.getElementById('board')!;
  let sq = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) sq += `<rect x="${x}" y="${y}" width="1" height="1" fill="${t.dark}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect width="8" height="8" fill="${t.light}"/>${sq}</svg>`;
  el.style.setProperty('--board-img', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  el.style.setProperty('--sq-light', t.light);
  el.style.setProperty('--sq-dark', t.dark);
  el.classList.add('themed');
}

/** Mağazada seçili tahta temasının küçük önizlemesi */
function miniBoard() {
  const t = shop.currentTheme();
  let sq = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) sq += `<rect x="${x}" y="${y}" width="1" height="1" fill="${(x + y) % 2 ? t.dark : t.light}"/>`;
  return `<svg viewBox="0 0 4 4" shape-rendering="crispEdges">${sq}</svg>`;
}

function showStore(back: () => void) {
  screenBack = back;
  const render = () => {
    const y = document.getElementById('screen')!.scrollTop;
    const card = (p: shop.Product) => {
      const owned = !p.consumable && shop.has(p.id);
      return `<div class="shop-item ${p.id === 'premium' ? 'premium' : ''} ${owned ? 'owned' : ''}">
          <div class="shop-text"><b>${T(p.title)}</b><small>${T(p.desc)}</small></div>
          ${owned ? `<span class="tag ok">${T('Sende var')}</span>` : `<button class="btn primary buy" data-id="${p.id}">${shop.priceOf(p)}</button>`}
        </div>`;
    };
    const chips = <X extends { id: string; name: string; paid: boolean }>(list: X[], cur: string, pack: shop.ProductId, kind: string) =>
      list
        .map((x) => {
          const locked = x.paid && !shop.has(pack);
          return `<button class="chip ${x.id === cur ? 'on' : ''}" data-k="${kind}" data-id="${x.id}" ${locked ? 'disabled' : ''}>${locked ? IC.lock : ''}${T(x.name)}</button>`;
        })
        .join('');
    const s = showScreen(`
      ${appBar(T('Mağaza'))}
      <div class="panel">
        <div class="card-box shop-stats">
          <div><b>${shop.DEV ? '∞' : shop.undosLeft()}</b><small>${T('geri alma hakkı')}</small></div>
          <div><b>${shop.DEV ? '∞' : shop.tipsLeft()}</b><small>${T('tavsiye hakkı')}</small></div>
          <div><b>${shop.has('unlimited') ? '∞' : shop.creditsLeft()}</b><small>${T('bugün kalan maç')}</small></div>
        </div>
        ${shop.DEV ? `<p class="hint center">${T('Geliştirici sürümü: her şey açık ve sınırsız.')}</p>` : ''}
        <button class="btn" id="sh-ad">${IC.film} ${T('Reklam izle, 1 geri alma kazan')}</button>
        ${shop.PRODUCTS.map(card).join('')}
        <section class="card-box">
          <h3>${T('Görünüm')}</h3>
          <label>${T('Tahta')}</label>
          <div class="chips">${chips(shop.THEMES, shop.currentTheme().id, 'themes', 'theme')}</div>
          <label>${T('Okto')}</label>
          <div class="chips">${chips(shop.OUTFITS, currentOutfit(), 'okto_outfits', 'outfit')}</div>
          <div class="shop-previews"><div class="shop-board">${miniBoard()}</div><div class="shop-preview">${mascotSvg(currentOutfit())}</div></div>
        </section>
        <p class="hint" id="sh-status"></p>
        <button class="link-btn" id="sh-restore">${T('Satın alımları geri yükle')}</button>
      </div>`);
    s.scrollTop = y;
    const status = s.querySelector<HTMLElement>('#sh-status')!;
    s.querySelectorAll<HTMLButtonElement>('.buy').forEach(
      (b) =>
        (b.onclick = async () => {
          b.disabled = true;
          const r = await shop.buy(b.dataset.id as shop.ProductId);
          if (r === true) {
            render();
            host.refreshMascot();
            applyTheme();
            s.querySelector('#sh-status')!.textContent = T('Teşekkürler! Paket eklendi.');
          } else {
            status.textContent = r;
            b.disabled = false;
          }
        }),
    );
    s.querySelector<HTMLButtonElement>('#sh-ad')!.onclick = async () => {
      if (await shop.showRewarded()) {
        shop.addUndos(1);
        render();
      } else status.textContent = T('Şu an reklam yüklenemedi. İnternetini kontrol edip tekrar dene.');
    };
    s.querySelector<HTMLButtonElement>('#sh-restore')!.onclick = async () => {
      status.textContent = await shop.restore();
      host.refreshMascot();
      applyTheme();
    };
    s.querySelectorAll<HTMLButtonElement>('.chip').forEach(
      (b) =>
        (b.onclick = () => {
          // Sayfayı baştan çizmeden sadece seçimi ve önizlemeyi güncelle (kayma/titreme olmasın)
          if (b.dataset.k === 'theme') {
            shop.setTheme(b.dataset.id!);
            applyTheme();
            s.querySelector('.shop-board')!.innerHTML = miniBoard();
          } else {
            shop.setOutfit(b.dataset.id!);
            host.refreshMascot();
            s.querySelector('.shop-preview')!.innerHTML = mascotSvg(currentOutfit());
          }
          s.querySelectorAll<HTMLButtonElement>(`.chip[data-k="${b.dataset.k}"]`).forEach((x) => x.classList.toggle('on', x === b));
        }),
    );
  };
  render();
}

// ---- Tek maç kurulumu ----
let setupSel: { white?: Option; black?: Option } = {};

function openSetup() {
  const all = allOptions();
  setupSel.white ??= all.find((o) => o.key === defKey(defs.white));
  setupSel.black ??= all.find((o) => o.key === defKey(defs.black));
  const render = () => {
    screenBack = () => showMenu();
    const s = showScreen(`
      ${appBar(T('Tek maç'))}
      <div class="panel">
        <div class="versus">
          ${slotHtml(setupSel.white, T('Beyaz'), 'slot-w')}
          <button class="icon-btn swap-btn" id="su-swap" aria-label="${T('Renkleri değiştir')}">${IC.swap}</button>
          ${slotHtml(setupSel.black, T('Siyah'), 'slot-b')}
        </div>
        <p class="hint">${T(getModels().length ? 'İki bilgisayar oyuncusu seçersen maçı izlersin.' : 'Yapay zekâ modelleri eklemek için Ayarlar ekranından bir API anahtarı gir.')}</p>
        <button class="btn primary big" id="su-start">${IC.play} ${T('Maçı başlat')}</button>
      </div>`);
    const choose = async (side: 'white' | 'black') => {
      const o = await pickPlayer(document.getElementById('modal')!, T(side === 'white' ? 'Beyaz oyuncu' : 'Siyah oyuncu'));
      if (o) setupSel[side] = o;
      render();
    };
    s.querySelector<HTMLButtonElement>('#slot-w')!.onclick = () => choose('white');
    s.querySelector<HTMLButtonElement>('#slot-b')!.onclick = () => choose('black');
    s.querySelector<HTMLButtonElement>('#su-swap')!.onclick = () => {
      setupSel = { white: setupSel.black, black: setupSel.white };
      render();
    };
    s.querySelector<HTMLButtonElement>('#su-start')!.onclick = async () => {
      if (!setupSel.white || !setupSel.black) return;
      if (!(await confirmAbandon())) return;
      if (!(await takeCredit())) return;
      defs = { white: setupSel.white.def, black: setupSel.black.def };
      if (tour) tour.playing = false;
      leaveOnline();
      await shop.showInterstitial();
      startGame();
    };
  };
  render();
}

// ---- Çevrim içi ----
function showOnline() {
  screenBack = () => showMenu();
  const s = showScreen(`
    ${appBar(T('Çevrim içi maç'))}
    <div class="panel">
      <div class="card-box">
        <label>${T('Görünen adın')}</label>
        <input class="input" id="on-name" maxlength="16" value="${esc(myName())}" />
      </div>
      <div class="card-box">
        <h3>${T('Oda kur')}</h3>
        <p class="hint">${T('Bir kod alırsın, arkadaşın bu kodla sana katılır.')}</p>
        <button class="btn primary" id="on-host">${T('Oda kur')}</button>
      </div>
      <div class="card-box">
        <h3>${T('Odaya katıl')}</h3>
        <input class="input code-input" id="on-code" maxlength="5" placeholder="${T('KOD')}" autocapitalize="characters" />
        <button class="btn" id="on-join">${T('Katıl')}</button>
      </div>
      <div id="on-status" class="on-status"></div>
      <p class="hint small">${T('İki telefon birbirine doğrudan bağlanır. Bazı okul ya da iş ağları bunu engelleyebilir; bağlanamazsan mobil veriyle dene.')}</p>
    </div>`);
  const status = s.querySelector<HTMLElement>('#on-status')!;
  const saveName = () => localStorage.setItem('aichess.name', s.querySelector<HTMLInputElement>('#on-name')!.value.trim() || T('Oyuncu'));
  const handshake = (isHost: boolean) => {
    const prev = net.onMessage;
    net.onMessage = (m) => {
      if (m.t !== 'hello') return prev(m);
      oppName = (m.name || T('Rakip')).slice(0, 16);
      net.onMessage = prev;
      if (isHost) startOnlineGame(hostColor);
      else {
        net.send({ t: 'hello', name: myName() });
        startOnlineGame(m.hostColor === 'white' ? 'black' : 'white');
      }
    };
  };
  let hostColor: Color = 'white';
  s.querySelector<HTMLButtonElement>('#on-host')!.onclick = async () => {
    if (!(await confirmAbandon())) return;
    stopGame();
    leaveOnline();
    saveName();
    status.textContent = T('Oda kuruluyor...');
    try {
      handshake(true);
      await net.host((code) => {
        status.innerHTML = `<span class="hint">${T('Oda kodun')}</span><b class="big-code">${code}</b><span class="hint">${T('Bu kodu arkadaşına gönder. Bağlanmasını bekliyorum...')}</span>`;
      });
      hostColor = Math.random() < 0.5 ? 'white' : 'black';
      await sleep(400);
      net.send({ t: 'hello', name: myName(), hostColor });
      status.textContent = T('Arkadaşın bağlandı!');
    } catch (e) {
      status.textContent = (e as Error).message;
    }
  };
  s.querySelector<HTMLButtonElement>('#on-join')!.onclick = async () => {
    if (!(await confirmAbandon())) return;
    stopGame();
    leaveOnline();
    saveName();
    const code = s.querySelector<HTMLInputElement>('#on-code')!.value.trim();
    if (code.length < 5) return (status.textContent = T('Oda kodu 5 karakterden oluşur.'));
    status.textContent = T('Bağlanıyor...');
    try {
      handshake(false);
      await net.join(code);
      status.textContent = T('Bağlandı, maç başlıyor...');
    } catch (e) {
      status.textContent = (e as Error).message;
    }
  };
}

// ---- Sıralama ----
// ---- Botlarım: özel botlar ----
function showBots() {
  screenBack = () => showMenu();
  const list = getCustomBots();
  const s = showScreen(`
    ${appBar(T('Botlarım'))}
    <div class="panel">
      <div class="row bots-actions">
        <button class="btn primary" id="cb-new">+ ${T('Yeni bot')}</button>
        <button class="btn" id="cb-import">${T('Kodla ekle')}</button>
      </div>
      ${
        list.length
          ? list
              .map(
                (b) => `<div class="card-box cb-card">
            <div class="cb-top"><span class="av">${customAvatar(b)}</span>
              <span class="cb-text"><b>${esc(b.name)}</b><small>ELO ${b.elo}${b.from ? ' · ' + T('{n} paylaştı', { n: esc(b.from) }) : ''}</small><small>${esc(customBio(b))}</small></span></div>
            <div class="row cb-btns">
              <button class="btn primary" data-play="${b.id}">${IC.play} ${T('Oyna')}</button>
              <button class="btn" data-edit="${b.id}">${T('Düzenle')}</button>
              <button class="btn" data-share="${b.id}">${T('Paylaş')}</button>
              <button class="icon-btn" data-del="${b.id}" aria-label="${T('Sil')}">${IC.close}</button>
            </div></div>`,
              )
              .join('')
          : `<div class="empty-state">${T('Henüz botun yok. "Yeni bot" ile kendi rakibini tasarla ya da arkadaşının kodunu ekle.')}</div>`
      }
      <p class="hint small">${IC.info} ${shop.has('bot_workshop') ? T('Bot Atölyesi açık: sınırsız bot ve bütün eğilimler.') : T('Ücretsiz: {n} bot. Arkadaşlarından gelen botlar sınıra sayılmaz.', { n: shop.FREE_BOTS })}</p>
    </div>`);
  s.querySelector<HTMLButtonElement>('#cb-new')!.onclick = async () => {
    if (!shop.has('bot_workshop') && ownBotCount() >= shop.FREE_BOTS) {
      const c = await dialog(T('Bot sınırı'), `<p>${T('Ücretsiz sürümde {n} bot yapabilirsin. Bot Atölyesi ile sınırsız bot yap.', { n: shop.FREE_BOTS })}</p>`, [{ label: `${IC.bag} ${T('Mağaza')}`, primary: true }, { label: T('Vazgeç') }]);
      if (c === 0) showStore(() => showBots());
      return;
    }
    editBot();
  };
  s.querySelector<HTMLButtonElement>('#cb-import')!.onclick = () => importBot();
  const byId = (id: string) => list.find((b) => b.id === id)!;
  s.querySelectorAll<HTMLButtonElement>('[data-play]').forEach(
    (b) =>
      (b.onclick = () => {
        defs = { white: { type: 'human', name: 'Sen' }, black: { type: 'bot', botId: b.dataset.play! } };
        localStorage.setItem(LS_SETUP, JSON.stringify(defs));
        openSetup();
      }),
  );
  s.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((b) => (b.onclick = () => editBot(byId(b.dataset.edit!))));
  s.querySelectorAll<HTMLButtonElement>('[data-share]').forEach((b) => (b.onclick = () => shareBot(byId(b.dataset.share!))));
  s.querySelectorAll<HTMLButtonElement>('[data-del]').forEach(
    (b) =>
      (b.onclick = async () => {
        const bot = byId(b.dataset.del!);
        const c = await dialog(T('Bot silinsin mi?'), `<p>${T('{n} silinecek. Paylaştığın kodlar çalışmaya devam eder.', { n: esc(bot.name) })}</p>`, [{ label: T('Sil'), primary: true }, { label: T('Vazgeç') }]);
        if (c === 0) {
          deleteCustom(bot.id);
          showBots();
        }
      }),
  );
}

function editBot(orig?: CustomBot) {
  screenBack = () => showBots();
  const ws = () => shop.has('bot_workshop');
  const b: CustomBot = orig
    ? JSON.parse(JSON.stringify(orig))
    : { id: newBotId(), name: '', look: 'knight', color: Math.floor(Math.random() * BOT_COLORS.length), elo: 1200, style: 'balanced', traits: [] };
  const render = () => {
    const y = document.getElementById('screen')!.scrollTop;
    const looks = [...BOT_PIECES.map((p) => ({ id: p, paid: false })), ...BOT_EMOJIS.map((e) => ({ id: e, paid: true }))];
    const s = showScreen(`
      ${appBar(T(orig ? 'Botu düzenle' : 'Yeni bot'))}
      <div class="panel">
        <div class="cb-preview"><span class="av">${customAvatar(b)}</span><div><b>${esc(b.name || T('İsimsiz bot'))}</b><small>ELO ${b.elo} · ${esc(customBio(b))}</small></div></div>
        <section class="card-box">
          <label>${T('İsim')}</label>
          <input class="input" id="cb-name" maxlength="20" value="${esc(b.name)}" placeholder="${T('ör. Şimşek Şahin')}" autocomplete="off" />
          <label>${T('Görünüm')}</label>
          <div class="chips cb-looks">${looks
            .map((l) => {
              const locked = l.paid && !ws();
              const img = PIECE_IMG['w' + l.id];
              return `<button class="chip look ${b.look === l.id ? 'on' : ''}" data-look="${l.id}" ${locked ? 'data-locked="1"' : ''}>${locked ? IC.lock : ''}${img ? `<img src="${img}" alt="" />` : l.id}</button>`;
            })
            .join('')}</div>
          <div class="chips">${BOT_COLORS.map((c, i) => `<button class="chip swatch ${b.color === i ? 'on' : ''}" data-color="${i}" style="background:linear-gradient(135deg,${c[0]},${c[1]})" aria-label="${i + 1}"></button>`).join('')}</div>
        </section>
        <section class="card-box">
          <label>${T('Güç (ELO): {e}', { e: `<b id="cb-elo-v">${b.elo}</b>` })}</label>
          <input type="range" id="cb-elo" min="400" max="3000" step="50" value="${b.elo}" />
          <label>${T('Oyun tarzı')}</label>
          <div class="chips">${STYLES.map((x) => `<button class="chip ${b.style === x.id ? 'on' : ''}" data-style="${x.id}">${T(x.name)}</button>`).join('')}</div>
          <p class="hint">${T(STYLES.find((x) => x.id === b.style)!.desc)}</p>
        </section>
        <section class="card-box">
          <h3>${T('Eğilimler')}</h3>
          <p class="hint">${T('İstediğin kadar seçebilirsin. Kilitliler bir reklam izleyerek kalıcı açılır.')}</p>
          <div class="cb-traits">${TRAITS.map((t) => {
            const on = b.traits.includes(t.id);
            const locked = t.premium && !shop.traitUnlocked(t.id);
            return `<button class="cb-trait ${on ? 'on' : ''} ${locked ? 'locked' : ''}" data-trait="${t.id}"><b>${locked ? IC.lock : ''}${T(t.name)}</b><small>${T(t.desc)}</small></button>`;
          }).join('')}</div>
        </section>
        <section class="card-box">
          <h3>${T('Sözleri')} ${ws() ? '' : IC.lock}</h3>
          ${
            ws()
              ? ([['start', 'Maç başında'], ['capture', 'Taş alınca'], ['check', 'Şah çekince'], ['win', 'Kazanınca'], ['lose', 'Kaybedince']] as [keyof NonNullable<CustomBot['lines']>, string][])
                  .map(([k, l]) => `<label>${T(l)}</label><input class="input" data-line="${k}" maxlength="80" value="${esc(b.lines?.[k] ?? '')}" placeholder="${T('Boş bırakırsan tarzına göre konuşur')}" />`)
                  .join('')
              : `<p class="hint">${T('Botuna kendi cümlelerini Bot Atölyesi ile yazdırabilirsin. Şimdilik tarzına uygun konuşur.')}</p><button class="btn" id="cb-shop">${IC.bag} ${T('Bot Atölyesi')}</button>`
          }
        </section>
        <p class="hint" id="cb-hint"></p>
        <button class="btn primary big" id="cb-save">${T('Kaydet')}</button>
      </div>`);
    s.scrollTop = y;
    const nameIn = s.querySelector<HTMLInputElement>('#cb-name')!;
    nameIn.oninput = () => (b.name = nameIn.value);
    const elo = s.querySelector<HTMLInputElement>('#cb-elo')!;
    elo.oninput = () => {
      b.elo = Number(elo.value);
      s.querySelector('#cb-elo-v')!.textContent = String(b.elo);
    };
    elo.onchange = () => render();
    s.querySelectorAll<HTMLInputElement>('[data-line]').forEach(
      (i) =>
        (i.oninput = () => {
          b.lines = { ...(b.lines ?? {}), [i.dataset.line!]: i.value };
        }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-look]').forEach(
      (x) =>
        (x.onclick = async () => {
          if (x.dataset.locked) {
            const c = await dialog(T('Ekstra görünümler'), `<p>${T('Hayvan ve emoji görünümleri Bot Atölyesi ile açılır.')}</p>`, [{ label: `${IC.bag} ${T('Mağaza')}`, primary: true }, { label: T('Vazgeç') }]);
            if (c === 0) showStore(() => editBot(b));
            return;
          }
          b.look = x.dataset.look!;
          render();
        }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-color]').forEach(
      (x) =>
        (x.onclick = () => {
          b.color = Number(x.dataset.color);
          render();
        }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-style]').forEach(
      (x) =>
        (x.onclick = () => {
          b.style = x.dataset.style as CustomBot['style'];
          render();
        }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-trait]').forEach(
      (x) =>
        (x.onclick = async () => {
          const t = TRAITS.find((q) => q.id === x.dataset.trait)!;
          if (t.premium && !shop.traitUnlocked(t.id)) {
            const c = await dialog(
              T(t.name),
              `<p>${T('Bu eğilimi kısa bir reklam izleyerek kalıcı olarak açabilirsin. Bot Atölyesi ile hepsi birden açılır.')}</p>`,
              [{ label: `${IC.film} ${T('Reklam izle')}`, primary: true }, { label: `${IC.bag} ${T('Bot Atölyesi')}` }],
            );
            if (c === 1) return showStore(() => editBot(b));
            if (c !== 0) return;
            if (!(await shop.showRewarded())) {
              await dialog(T('Reklam yok'), `<p>${T('Şu an reklam yüklenemedi. İnternetini kontrol edip tekrar dene.')}</p>`, [{ label: T('Tamam') }]);
              return;
            }
            shop.unlockTrait(t.id);
          }
          if (b.traits.includes(t.id)) b.traits = b.traits.filter((q) => q !== t.id);
          else b.traits = [...b.traits.filter((q) => q !== t.conflicts), t.id as TraitId];
          render();
        }),
    );
    s.querySelector<HTMLButtonElement>('#cb-shop')?.addEventListener('click', () => showStore(() => editBot(b)));
    s.querySelector<HTMLButtonElement>('#cb-save')!.onclick = () => {
      b.name = b.name.trim();
      if (!b.name) {
        s.querySelector('#cb-hint')!.textContent = T('Botuna bir isim ver.');
        nameIn.focus();
        return;
      }
      if (!ws()) delete b.lines;
      upsertCustom(b);
      showBots();
    };
  };
  render();
}

async function shareBot(b: CustomBot) {
  const code = shareCode(b, myName());
  const p = dialog(
    T('{n} botunu paylaş', { n: esc(b.name) }),
    `<p>${T('Bu kodu arkadaşına gönder. O da Botlarım ekranında "Kodla ekle" ile ekler.')}</p><textarea class="input mn-prompt" readonly rows="3">${esc(code)}</textarea>`,
    [{ label: T('Kopyala'), primary: true }, { label: T('Kapat') }],
  );
  const c = await p;
  if (c === 0) {
    try {
      await writeClip(code);
      host.say(T('Bot kodu kopyalandı. Arkadaşına yapıştırıp gönder!'));
    } catch {}
  }
}

async function importBot() {
  const p = dialog(
    T('Kodla bot ekle'),
    `<p>${T('Arkadaşının gönderdiği kodu yapıştır.')}</p><textarea class="input mn-answer" id="cb-code" rows="3" placeholder="OKTO1-..."></textarea><p class="mn-warn" id="cb-err"></p>`,
    [{ label: T('Ekle'), primary: true }, { label: T('Yapıştır') }],
  );
  const ta = document.querySelector<HTMLTextAreaElement>('#cb-code')!;
  // "Yapıştır" pencereyi kapatmasın
  const pasteBtn = document.querySelector<HTMLButtonElement>('.dialog-actions [data-i="1"]')!;
  pasteBtn.onclick = async () => {
    try {
      ta.value = await readClip();
    } catch {
      ta.focus();
    }
  };
  const addBtn = document.querySelector<HTMLButtonElement>('.dialog-actions [data-i="0"]')!;
  const prev = addBtn.onclick;
  addBtn.onclick = (ev) => {
    const bot = parseCode(ta.value);
    if (!bot) {
      document.querySelector('#cb-err')!.textContent = T('Bu kod çalışmadı. Tamamını kopyaladığından emin ol.');
      return;
    }
    upsertCustom(bot);
    prev?.call(addBtn, ev);
  };
  const c = await p;
  if (c === 0) showBots();
}

function showLeaderboard() {
  screenBack = () => showMenu();
  const rows = leaderboard();
  showScreen(`
    ${appBar(T('Sıralama'))}
    <div class="panel">
      ${
        rows.length
          ? `<div class="lb">${rows
              .map(
                (r, i) => `<div class="lb-row ${i < 3 ? 'top top' + (i + 1) : ''}">
                  <span class="lb-rank">${i + 1}</span>
                  <span class="lb-name">${esc(r.name)}<small>${T('{w} galibiyet · {d} beraberlik · {l} mağlubiyet', { w: r.w, d: r.d, l: r.l })}</small></span>
                  <b class="lb-elo">${Math.round(r.elo)}</b></div>`,
              )
              .join('')}</div>`
          : `<div class="empty-state">${T('Henüz maç oynanmadı. İlk maçından sonra sıralama burada görünecek.')}</div>`
      }
      <p class="hint small">${IC.info} ${T('Yapay zekâların başlangıç puanları LLM Chess Arena sıralamasından alındı. Orada olmayan modellere 600 ile 1000 arasında bir başlangıç puanı verilir.')}</p>
    </div>`);
}

// ---- Turnuva (eleme usulü) ----
interface TMatch {
  a: number;
  b: number;
  aWhite: boolean;
  winner?: number;
  note?: string;
}
interface Tour {
  players: PlayerDef[];
  names: string[];
  rounds: TMatch[][];
  playing: boolean;
  current?: { r: number; i: number };
  champion?: number;
}
const LS_TOUR = 'aichess.tour';
let tour: Tour | null = null;
try {
  tour = JSON.parse(localStorage.getItem(LS_TOUR) || 'null');
  if (tour) tour.playing = false;
} catch {}
const saveTour = () => localStorage.setItem(LS_TOUR, JSON.stringify(tour));

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pairRound(ids: number[]): TMatch[] {
  const out: TMatch[] = [];
  for (let i = 0; i < ids.length; i += 2) out.push({ a: ids[i], b: ids[i + 1], aWhite: Math.random() < 0.5 });
  return out;
}

const ROUND_NAMES: Record<number, string> = { 1: 'Final', 2: 'Yarı final', 4: 'Çeyrek final', 8: 'Son 16' };

function showTournament() {
  if (!tour) return openTourSetup();
  screenBack = () => showMenu();
  const t = tour;
  const lastRound = t.rounds[t.rounds.length - 1];
  const nextMatch = lastRound.findIndex((m) => m.winner === undefined);
  const row = (id: number, m: TMatch, color: 'w' | 'b') => {
    const st = m.winner === undefined ? '' : m.winner === id ? 'win' : 'lose';
    return `<div class="br-p ${st}"><span class="av sm">${viewOf(t.players[id]).avatar}</span><span class="br-name">${esc(t.names[id])}</span><i class="chip-${color}"></i></div>`;
  };
  const s = showScreen(`
    ${appBar(T('Turnuva'))}
    <div class="panel">
      ${
        t.champion !== undefined
          ? `<div class="champion"><span class="av lg">${viewOf(t.players[t.champion]).avatar}</span><small>${T('ŞAMPİYON')}</small><b>${esc(t.names[t.champion])}</b></div>`
          : ''
      }
      <div class="bracket">${t.rounds
        .map(
          (round) => `<div class="round"><h3>${ROUND_NAMES[round.length] ? T(ROUND_NAMES[round.length]) : T('{n} kişilik tur', { n: round.length * 2 })}</h3>${round
            .map((m) => {
              const w = m.aWhite ? m.a : m.b;
              const b = m.aWhite ? m.b : m.a;
              return `<div class="match">${row(w, m, 'w')}${row(b, m, 'b')}${m.note ? `<small>${esc(T(m.note))}</small>` : ''}</div>`;
            })
            .join('')}</div>`,
        )
        .join('')}</div>
      ${t.champion === undefined ? `<button class="btn primary big" id="t-next">${IC.play} ${T(t.playing && started && !ended ? 'Turnuva maçına dön' : 'Sıradaki maçı başlat')}</button>` : ''}
      <button class="btn" id="t-new">${T('Yeni turnuva kur')}</button>
      <p class="hint small">${IC.info} ${T('Berabere biten maçta siyah taşlarla oynayan tur atlar (Armageddon kuralı).')}</p>
    </div>`);
  s.querySelector<HTMLButtonElement>('#t-new')!.onclick = () => openTourSetup();
  const nb = s.querySelector<HTMLButtonElement>('#t-next');
  if (nb)
    nb.onclick = async () => {
      if (t.playing && started && !ended) return hideScreen();
      if (!(await confirmAbandon())) return;
      leaveOnline();
      const r = t.rounds.length - 1;
      const m = lastRound[nextMatch];
      t.current = { r, i: nextMatch };
      t.playing = true;
      saveTour();
      defs = { white: t.players[m.aWhite ? m.a : m.b], black: t.players[m.aWhite ? m.b : m.a] };
      startGame();
      host.say(T('Turnuva maçı: {a} ile {b} karşı karşıya!', { a: t.names[m.aWhite ? m.a : m.b], b: t.names[m.aWhite ? m.b : m.a] }), 'excited');
    };
}

function finishTourMatch(winner: Color | null) {
  const t = tour!;
  t.playing = false;
  const cur = t.current!;
  const m = t.rounds[cur.r][cur.i];
  const whiteId = m.aWhite ? m.a : m.b;
  const blackId = m.aWhite ? m.b : m.a;
  if (winner) m.winner = winner === 'white' ? whiteId : blackId;
  else {
    m.winner = blackId;
    m.note = 'Berabere bitti, siyah tur atladı';
  }
  const round = t.rounds[cur.r];
  if (round.every((x) => x.winner !== undefined)) {
    if (round.length === 1) {
      t.champion = round[0].winner;
      host.say(T('VE ŞAMPİYON... {n}! Sekiz kolumla alkışlıyorum!', { n: t.names[t.champion!] }), 'excited');
    } else t.rounds.push(pairRound(round.map((x) => x.winner!)));
  }
  t.current = undefined;
  saveTour();
}

function openTourSetup() {
  let size = 4;
  let ads8 = 0; // 8 kişilik turnuva için izlenen reklam sayısı
  const tour8Ok = () => ads8 >= 2 || shop.has('tour_16');
  let slots: (Option | undefined)[] = [];
  const render = () => {
    screenBack = () => (tour ? showTournament() : showMenu());
    slots = Array.from({ length: size }, (_, i) => slots[i]);
    const s = showScreen(`
      ${appBar(T('Yeni turnuva'))}
      <div class="panel">
        <div class="seg" id="t-size">
          <button data-v="4" class="${size === 4 ? 'on' : ''}">${T('{n} oyuncu', { n: 4 })}</button>
          <button data-v="8" class="${size === 8 ? 'on' : ''}">${T('{n} oyuncu', { n: 8 })}${tour8Ok() ? '' : `<small>${IC.film} ${ads8}/2</small>`}</button>
          <button data-v="16" class="${size === 16 ? 'on' : ''}">${T('{n} oyuncu', { n: 16 })}${shop.has('tour_16') ? '' : `<small>${IC.lock}</small>`}</button>
        </div>
        <div class="slots">${slots.map((o, i) => slotHtml(o, T('{n}. oyuncu', { n: i + 1 }), `ts-${i}`)).join('')}</div>
        <button class="btn" id="t-rand">${IC.dice} ${T('Boşlukları rastgele doldur')}</button>
        <p class="hint" id="t-hint">${T('Kendini de ekleyebilirsin. Senin maçlarını sen oynarsın, diğerlerini izlersin.')}</p>
        <button class="btn primary big" id="t-go">${IC.trophy} ${T('Kuraları çek')}</button>
      </div>`);
    s.querySelectorAll<HTMLButtonElement>('#t-size button').forEach(
      (b) =>
        (b.onclick = async () => {
          const v = Number(b.dataset.v);
          if (v === 8 && !tour8Ok()) {
            const c = await dialog(
              T('8 kişilik turnuva'),
              `<p>${T('8 kişilik turnuvayı açmak için 2 kısa reklam izle.')}</p><p class="hint">${T('İzlenen: {n}/2', { n: ads8 })}</p>`,
              [{ label: `${IC.film} ${T('Reklam izle')}`, primary: true }, { label: T('Premium ile hepsini aç') }],
            );
            if (c === 1) return showStore(() => openTourSetup());
            if (c !== 0) return;
            if (await shop.showRewarded()) ads8++;
            else await dialog(T('Reklam yok'), `<p>${T('Şu an reklam yüklenemedi. İnternetini kontrol edip tekrar dene.')}</p>`, [{ label: T('Tamam') }]);
            if (!tour8Ok()) return render();
          }
          if (v === 16 && !shop.has('tour_16')) {
            const c = await dialog(T('16 kişilik turnuva'), `<p>${T('16 kişilik turnuvalar mağazadaki paketle açılır.')}</p>`, [{ label: `${IC.bag} ${T('Mağazaya git')}`, primary: true }]);
            if (c === 0) showStore(() => openTourSetup());
            return;
          }
          size = v;
          render();
        }),
    );
    slots.forEach((_, i) => {
      s.querySelector<HTMLButtonElement>(`#ts-${i}`)!.onclick = async () => {
        const taken = slots.filter((x, j) => x && j !== i).map((x) => x!.key);
        const o = await pickPlayer(document.getElementById('modal')!, T('{n}. oyuncu', { n: i + 1 }), taken);
        if (o) slots[i] = o;
        render();
      };
    });
    s.querySelector<HTMLButtonElement>('#t-rand')!.onclick = () => {
      const taken = new Set(slots.filter(Boolean).map((x) => x!.key));
      const pool = allOptions().filter((o) => o.def.type !== 'human' && o.group !== 'İnsan' && !o.group.startsWith('Çalışmayan') && !taken.has(o.key));
      const picks = [...shuffle(pool.filter((o) => o.def.type === 'ai')), ...shuffle(pool.filter((o) => o.def.type !== 'ai'))];
      slots = slots.map((x) => x ?? picks.shift());
      render();
    };
    s.querySelector<HTMLButtonElement>('#t-go')!.onclick = async () => {
      if (slots.some((x) => !x)) {
        s.querySelector('#t-hint')!.textContent = T('Önce bütün oyuncuları seç ya da boşlukları rastgele doldur.');
        return;
      }
      if (tour?.playing && started && !ended) {
        if (!(await confirmAbandon())) return;
        stopGame();
        started = false;
      }
      if (!(await takeCredit())) return;
      await shop.showInterstitial();
      const players = slots.map((x) => x!.def);
      const ids = shuffle(players.map((_, i) => i));
      tour = { players, names: players.map((p) => viewOf(p).name), rounds: [pairRound(ids)], playing: false };
      saveTour();
      showTournament();
    };
  };
  render();
}

const SOURCE_URL = 'https://github.com/hello-world-mega/okto-champions';
const PRIVACY_URL = `${SOURCE_URL}/blob/main/PRIVACY.md`;

// ---- Ayarlar ----
function openSettings(back: () => void) {
  screenBack = back;
  const keys = getKeys();
  const models = getModels();
  const tested = models.filter((m) => m.status);
  const provRow = (p: (typeof PROVIDERS)[number]) => `
    <details class="prov" ${keys[p.id] || p.id === 'openrouter' ? 'open' : ''}>
      <summary><span>${T(p.name)}</span>${p.free ? `<em class="tag free">${T('ücretsiz kota')}</em>` : `<em class="tag">${T('ücretli')}</em>`}${keys[p.id] ? `<em class="tag ok">${T('bağlı')}</em>` : ''}</summary>
      ${p.id === 'custom' ? `<input class="input" id="custom-base" placeholder="${T('Adres, ör. https://api.ornek.com/v1')}" value="${esc(getCustomBase())}" />` : ''}
      <input class="input" type="password" id="key-${p.id}" value="${esc(keys[p.id] || '')}" placeholder="${T('API anahtarını yapıştır')}" autocomplete="off" />
      ${p.keyUrl ? `<a href="${p.keyUrl}" target="_blank" rel="noopener">${T('Anahtar nasıl alınır?')}</a>` : `<span class="hint small">${T('OpenAI biçiminde çalışan herhangi bir servis.')}</span>`}
      <span class="hint small age">${p.age === 'adult' ? T('Bu servis 18 yaş ve üstü içindir.') : p.age === 'guardian' ? T('18 yaşından küçüksen bu servis için velinin izni gerekir.') : T('Yaş şartı için seçtiğin servisin kurallarına bak.')}</span>
    </details>`;
  const s = showScreen(`
    ${appBar(T('Ayarlar'))}
    <div class="panel">
      <section class="card-box">
        <h3>${T('Profil')}</h3>
        <label>${T('Adın')}</label>
        <input class="input" id="set-name" maxlength="16" value="${esc(myName())}" />
        <label>${T('Dil')}</label>
        <div class="seg" id="set-lang">${LANGS.map((l) => `<button data-l="${l.id}" class="${l.id === LANG ? 'on' : ''}">${l.flag} ${l.name}</button>`).join('')}</div>
        <label class="switch"><input type="checkbox" id="snd" ${soundOn() ? 'checked' : ''}/><span>${T('Sesler')}</span></label>
      </section>

      <section class="card-box">
        <h3>${T('Yapay zekâ bağlantıları')}</h3>
        <p class="hint">${T('Anahtarlar telefonunda saklanır, bize gönderilmez. Ücretsiz başlamak için OpenRouter yeterli.')}</p>
        ${PROVIDERS.filter((p) => p.free).map(provRow).join('')}
        <h4>${T('Ücretli servisler')}</h4>
        ${PROVIDERS.filter((p) => !p.free).map(provRow).join('')}
        <button class="btn primary" id="btn-save">${T('Kaydet ve modelleri yükle')}</button>
        <p class="hint" id="model-status">${T('{n} model kayıtlı', { n: models.length })}${tested.length ? ` · ${T('{a}/{b} test edildi ve çalışıyor', { a: tested.filter((m) => m.status === 'ok').length, b: tested.length })}` : ''}</p>
        <button class="btn" id="btn-test">${T('Modelleri test et')}</button>
        <p class="hint small">${T('Test, her modele kısa bir mesaj gönderip cevap verip vermediğine bakar. Cevap vermeyenler ayrı bir gruba taşınır.')}</p>
      </section>

      <section class="card-box">
        <h3>${T('Yapay zekâ modu')}</h3>
        <div class="modes">
          ${(
            [
              ['normal', 'Normal', 'Yasal hamleler söylenir, kurallar uygulanır.'],
              ['kaos', 'Kaos', 'Yasal hamleler söylenmez. Kural dışı hamleler tahtada oynanır.'],
              ['ultra', 'Ultra kaos', 'Yapay zekâ tahtayı görmez, maçı tek bir sohbette hafızasından oynar.'],
            ] as const
          )
            .map(
              ([v, t, d]) => `<label class="mode ${chaosMode === v ? 'on' : ''}"><input type="radio" name="mode" value="${v}" ${chaosMode === v ? 'checked' : ''}/><b>${T(t)}</b><small>${T(d)}</small></label>`,
            )
            .join('')}
        </div>
        <label class="switch"><input type="checkbox" id="no-cheat" ${noBigCheat ? 'checked' : ''}/><span><b>${T('Büyük hile yok')}</b><br><small>${T('Kaos modlarında kral yenemez ve şah tehdidi boş verilemez. Böyle bir hamle oynanmaz, yapay zekâ başka hamle bulmak zorunda.')}</small></span></label>
        <label class="switch"><input type="checkbox" id="ai-talk" ${aiTalk ? 'checked' : ''}/><span>${T('Yapay zekâların laf atmasını göster')}</span></label>
        <p class="hint small">${T('Yapay zekâ sözleri model tarafından üretilir. Uygunsuz bir söz görürsen baloncuğuna dokunarak gizleyip bize bildirebilirsin.')}</p>
        <button class="btn" id="btn-said">${T('Son sözleri gör ve bildir')}</button>
      </section>

      <section class="card-box">
        <h3>${T('Hakkında')}</h3>
        <a class="btn" href="${PRIVACY_URL}" target="_blank" rel="noopener">${T('Gizlilik politikası')}</a>
        <button class="btn hidden" id="btn-consent">${T('Reklam izni ayarları')}</button>
        <a class="btn" href="${SOURCE_URL}" target="_blank" rel="noopener">${T('Kaynak kod')}</a>
        <button class="btn" id="btn-lic">${T('Lisanslar ve teşekkürler')}</button>
      </section>
    </div>`);
  s.querySelector<HTMLInputElement>('#set-name')!.onchange = (e) => {
    const v = (e.target as HTMLInputElement).value.trim();
    if (v) localStorage.setItem('aichess.name', v);
  };
  s.querySelectorAll<HTMLButtonElement>('#set-lang button').forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.l === LANG) return;
        setLang(b.dataset.l as Lang);
        applyLanguage();
        openSettings(back);
      }),
  );
  s.querySelectorAll<HTMLInputElement>('input[name=mode]').forEach(
    (r) =>
      (r.onchange = () => {
        chaosMode = r.value as ChaosMode;
        localStorage.setItem(LS_MODE, chaosMode);
        s.querySelectorAll('.mode').forEach((m) => m.classList.toggle('on', (m.querySelector('input') as HTMLInputElement).checked));
      }),
  );
  s.querySelector<HTMLInputElement>('#snd')!.onchange = (e) => {
    setSound((e.target as HTMLInputElement).checked);
    if (soundOn()) sfx('move');
  };
  s.querySelector<HTMLInputElement>('#no-cheat')!.onchange = (e) => {
    noBigCheat = (e.target as HTMLInputElement).checked;
    localStorage.setItem('aichess.noBigCheat', noBigCheat ? '1' : '0');
  };
  s.querySelector<HTMLInputElement>('#ai-talk')!.onchange = (e) => {
    aiTalk = (e.target as HTMLInputElement).checked;
    localStorage.setItem('aichess.aiTalk', aiTalk ? '1' : '0');
  };
  // Avrupa'daki oyuncular reklam iznini sonradan değiştirebilsin
  const consent = s.querySelector<HTMLButtonElement>('#btn-consent')!;
  void shop.consentNeeded().then((need) => consent.classList.toggle('hidden', !need));
  consent.onclick = () => void shop.openConsent();
  s.querySelector<HTMLButtonElement>('#btn-said')!.onclick = () => showSaid(() => openSettings(back));
  s.querySelector<HTMLButtonElement>('#btn-lic')!.onclick = () => showLicenses(() => openSettings(back));
  s.querySelector<HTMLButtonElement>('#btn-save')!.onclick = async () => {
    const k: Record<string, string> = {};
    for (const p of PROVIDERS) {
      const v = s.querySelector<HTMLInputElement>(`#key-${p.id}`)!.value.trim();
      if (v) k[p.id] = v;
    }
    setKeys(k);
    setCustomBase(s.querySelector<HTMLInputElement>('#custom-base')!.value);
    const status = s.querySelector('#model-status')!;
    status.textContent = T('Modeller yükleniyor...');
    const { models, errors } = await refreshModels();
    status.textContent = T('{n} model hazır.', { n: models.length }) + (errors.length ? T(' Sorun: ') + errors.join(', ') : '');
  };
  s.querySelector<HTMLButtonElement>('#btn-test')!.onclick = async () => {
    const status = s.querySelector('#model-status')!;
    const models = getModels();
    let ok = 0,
      bad = 0;
    for (let i = 0; i < models.length; i++) {
      const m = models[i];
      status.textContent = T('Test ediliyor ({i}/{n}): {m}', { i: i + 1, n: models.length, m: m.label });
      let r = await testModel(m);
      if (r === 'quota') {
        await sleep(5000);
        r = await testModel(m);
      }
      if (r === 'ok') {
        m.status = 'ok';
        m.note = undefined;
        ok++;
      } else if (r !== 'quota') {
        m.status = 'bad';
        m.note = r;
        bad++;
      }
      setModels(models);
      await sleep(400);
    }
    status.textContent = T('Test bitti: {a} model çalışıyor, {b} model cevap vermedi.', { a: ok, b: bad });
  };
}

function showLicenses(back: () => void) {
  screenBack = back;
  showScreen(`
    ${appBar(T('Lisanslar'))}
    <div class="panel">
      <div class="card-box lic">
        <p>${T('Bu uygulama açık kaynak bileşenler kullanır. Teşekkürler!')}</p>
        <p><b>Stockfish</b> (stockfish.js) · GPL-3.0 · ${T('Stockfish geliştiricileri')}, Nathan Rugg</p>
        <p><b>chess.js</b> · BSD-2-Clause · Jeff Hlywa</p>
        <p><b>${T('Taş resimleri (cburnett)')}</b> · BSD · Colin M.L. Burnett</p>
        <p><b>PeerJS</b> · MIT</p>
        <p><b>Capacitor</b> · MIT · Ionic</p>
        <p><b>${T('Rubik yazı tipi')}</b> · SIL Open Font License 1.1</p>
        <p>${T('GPL lisansı gereği uygulamanın kaynak kodu da GPL-3.0 ile paylaşılır.')}<br /><a href="${SOURCE_URL}" target="_blank" rel="noopener">${SOURCE_URL.replace('https://', '')}</a></p>
        <p>${T('Yapay zekâ ELO başlangıç puanları: LLM Chess Arena (chess.louisguichard.fr).')}</p>
        <p>${T('Şirket ve model adları yalnızca hangi servise bağlanıldığını göstermek için kullanılır; bu uygulama o şirketlerle bağlantılı değildir.')}</p>
      </div>
    </div>`);
}

// Konuşma baloncuğuna dokununca gizlenir; yapay zekâ ve özel bot sözleri bildirilebilir
document.querySelector('.arena')!.addEventListener('click', (e) => {
  const sw = (e.target as HTMLElement).closest<HTMLElement>('[data-swap]');
  if (sw) return void switchModel(sw.dataset.swap as Color);
  const b = (e.target as HTMLElement).closest<HTMLElement>('.card-say');
  if (!b) return;
  const s = cardSay[b.dataset.c as Color];
  s.until = 0;
  renderCards();
  if (s.said) void askReport(s.said);
});

/** Sözü bildirmeyi sorar; bildirildiyse true */
async function askReport(s: Said): Promise<boolean> {
  const c = await dialog(
    T('Bu sözü bildir'),
    `<p class="said-quote">“${esc(s.text)}”</p><p>${T('Uygunsuz ya da kırıcıysa bize bildir. Yalnızca bu söz, yapay zekânın ya da botun türü, dil ve uygulama sürümü gönderilir.')}</p>`,
    [{ label: `${IC.flag} ${T('Bildir')}`, primary: true }, { label: T('Sadece gizle') }],
  );
  if (c !== 0) return false;
  const sent = await report(s);
  await dialog(T('Teşekkürler'), `<p>${sent ? T('Bildirimin gönderildi.') : T('Şu an gönderilemedi. Bildirimin saklandı, uygulama sonraki açılışta yeniden deneyecek.')}</p>`, [{ label: T('Tamam'), primary: true }]);
  return true;
}
void flushReports();

/** Baloncuğu kaçıranlar için son sözler */
function showSaid(back: () => void) {
  screenBack = back;
  const all = recentSaid();
  const s = showScreen(`
    ${appBar(T('Son sözler'))}
    <div class="panel"><div class="card-box">
      ${all.length ? '' : `<p class="hint">${T('Henüz bir yapay zekâ sözü yok.')}</p>`}
      ${all.map((x, i) => `<div class="said-row"><div><b>${esc(x.by)}</b><p>${esc(x.text)}</p></div><button class="btn" data-i="${i}" ${x.reported ? 'disabled' : ''}>${x.reported ? T('Bildirildi') : T('Bildir')}</button></div>`).join('')}
    </div></div>`);
  s.querySelectorAll<HTMLButtonElement>('.said-row button').forEach((b) => (b.onclick = async () => (await askReport(all[Number(b.dataset.i)])) && showSaid(back)));
}

// Hamle listesine dokununca o anki tahtayı göster
document.getElementById('movelist')!.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('.ml-move');
  if (!t) return;
  const ply = Number(t.dataset.ply);
  viewPly = ply === log.length || viewPly === ply ? null : ply;
  sync();
});

// ---- Düğmeler ----
document.getElementById('btn-menu')!.onclick = () => showMenu();
document.getElementById('btn-set')!.onclick = () => openSettings(() => hideScreen());
document.getElementById('btn-undo')!.onclick = () => doUndo();
document.getElementById('btn-hint')!.onclick = () => showHint();
document.getElementById('btn-pause')!.onclick = () => {
  if (ended) {
    document.getElementById('result')!.classList.toggle('hidden');
    return;
  }
  paused = !paused;
  if (paused) closeManual();
  renderControls();
  sync();
  if (!paused) nextTurn();
};

// ---- Telefonun geri tuşu: uygulamadan çıkmak yerine bir önceki ekrana döner ----
function goBack() {
  const modal = document.getElementById('modal')!;
  if (!modal.classList.contains('hidden')) return modal.querySelector<HTMLButtonElement>('#pk-close, #dl-close')?.click();
  const screen = document.getElementById('screen')!;
  if (screen.classList.contains('hidden')) return showMenu();
  if (screen.querySelector('#bar-back')) return screenBack();
  // Ana menüdeyiz: uygulama arka plana alınır (süren maç kapanmaz)
  void CapApp.minimizeApp();
}
if (Capacitor.isNativePlatform()) void CapApp.addListener('backButton', goBack);

// Açılışta ana menü (yarım kalan maç varsa geri yüklenir)
applyTheme();
const restored = restoreSnapshot();
sync();
if (restored) nextTurn();
fitBoard();
showMenu();
shop.initAds().then(() => shop.loadPrices());
