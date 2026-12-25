// Kendi satranç tahtamız: taşları çizer, kaydırma ve dokunmayla hamle alır, kare vurgularını gösterir.
// Kuralları bilmez; hangi hamlelerin yapılabileceği dışarıdan verilir. Bütün konumlar yüzde ile
// hesaplanır, bu yüzden tahta büyüyüp küçülünce yeniden çizmek gerekmez.
import type { Square } from 'chess.js';
import { PIECE_IMG } from './pieces';

export type Key = Square;
type Side = 'white' | 'black';

export interface BoardState {
  fen: string;
  orientation: Side;
  /** Şah çekilen kralın karesi */
  check?: Key | null;
  lastMove?: Key[];
  /** Oynanabilir hamleler: kare → gidebileceği kareler. Boşsa tahta kilitlidir. */
  dests: Map<Key, Key[]>;
}

const NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const DRAG_START = 5; // piksel: bundan az hareket dokunma sayılır

/** Bir taşın CSS sınıfı (resim, sınıf üzerinden bir kez yüklenir) */
export const pieceClass = (color: 'w' | 'b', type: string) => `pc pc-${color}${NAMES[type]}`;

function addPieceStyles() {
  const st = document.createElement('style');
  st.textContent = Object.entries(PIECE_IMG)
    .map(([k, url]) => `.pc-${k}{background-image:url("${url}")}`)
    .join('');
  document.head.appendChild(st);
}

/** FEN metninin ilk bölümünü kare → taş ("wp", "bk") tablosuna çevirir */
function readFen(fen: string): Map<Key, string> {
  const out = new Map<Key, string>();
  fen
    .split(' ')[0]
    .split('/')
    .forEach((row, y) => {
      let x = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) x += Number(ch);
        else {
          const low = ch.toLowerCase();
          out.set(`${'abcdefgh'[x]}${8 - y}` as Key, (ch === low ? 'b' : 'w') + low);
          x++;
        }
      }
    });
  return out;
}

interface Piece {
  el: HTMLElement;
  code: string;
  sq: Key;
}

export class Board {
  private state: BoardState = { fen: '8/8/8/8/8/8/8/8 w - - 0 1', orientation: 'white', dests: new Map() };
  private pieces: Piece[] = [];
  private selected: Key | null = null;
  private drag: { p: Piece; id: number; x: number; y: number; moving: boolean; wasSelected: boolean } | null = null;
  private marks = document.createElement('div');
  private layer = document.createElement('div');
  private coords = document.createElement('div');
  private arrow = document.createElement('div');

  private root: HTMLElement;
  private onMove: (from: Key, to: Key) => void;

  constructor(root: HTMLElement, onMove: (from: Key, to: Key) => void) {
    this.root = root;
    this.onMove = onMove;
    addPieceStyles();
    this.marks.className = 'bd-marks';
    this.coords.className = 'bd-coords';
    this.layer.className = 'bd-pieces';
    this.arrow.className = 'bd-arrow';
    root.append(this.marks, this.coords, this.layer, this.arrow);
    root.addEventListener('pointerdown', (e) => this.down(e));
    root.addEventListener('pointermove', (e) => this.move(e));
    root.addEventListener('pointerup', (e) => this.up(e));
    root.addEventListener('pointercancel', () => this.cancel());
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.drawCoords();
  }

  set(next: BoardState) {
    const turned = next.orientation !== this.state.orientation;
    if (turned || next.fen !== this.state.fen) this.setArrow(null);
    this.state = next;
    if (this.selected && !next.dests.has(this.selected)) this.selected = null;
    if (this.drag && !next.dests.has(this.drag.p.sq)) this.cancel();
    this.layPieces(turned);
    if (turned) this.drawCoords();
    this.drawMarks();
  }

  /** Bir karedeki taşın ekrandaki öğesi */
  pieceAt(sq: string): HTMLElement | undefined {
    return this.pieces.find((p) => p.sq === sq)?.el;
  }

  /** Tavsiye oku (null: oku kaldırır) */
  setArrow(from: Key | null, to?: Key) {
    if (!from || !to) {
      this.arrow.innerHTML = '';
      return;
    }
    const a = this.xy(from);
    const b = this.xy(to);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const [sx, sy] = [a.x + 0.5 + ux * 0.25, a.y + 0.5 + uy * 0.25];
    const [tx, ty] = [b.x + 0.5 + ux * 0.12, b.y + 0.5 + uy * 0.12]; // okun ucu
    const [hx, hy] = [tx - ux * 0.42, ty - uy * 0.42]; // ucun tabanı
    const head = `${tx},${ty} ${hx - uy * 0.26},${hy + ux * 0.26} ${hx + uy * 0.26},${hy - ux * 0.26}`;
    this.arrow.innerHTML = `<svg viewBox="0 0 8 8"><line x1="${sx}" y1="${sy}" x2="${hx}" y2="${hy}"/><polygon points="${head}"/></svg>`;
    this.arrow.dataset.move = from + to;
  }

  // ---- Çizim ----
  /** Karenin ekrandaki sütunu ve satırı (0-7) */
  private xy(sq: Key) {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    return this.state.orientation === 'white' ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
  }

  private put(p: Piece, animate: boolean) {
    const { x, y } = this.xy(p.sq);
    p.el.classList.toggle('still', !animate);
    p.el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  }

  private layPieces(turned: boolean) {
    const want = readFen(this.state.fen);
    // Yerinde duran taşlar
    const loose: Piece[] = [];
    const keep: Piece[] = [];
    for (const p of this.pieces) {
      if (want.get(p.sq) === p.code) {
        want.delete(p.sq);
        keep.push(p);
        if (turned) this.put(p, false);
      } else loose.push(p);
    }
    // Yer değiştirenler: aynı türden en yakın taş yeni karesine kayar
    for (const [sq, code] of want) {
      const to = this.xy(sq);
      let best = -1;
      let bestD = Infinity;
      loose.forEach((p, i) => {
        if (p.code !== code) return;
        const at = this.xy(p.sq);
        const d = Math.hypot(at.x - to.x, at.y - to.y);
        if (d < bestD) [best, bestD] = [i, d];
      });
      let p: Piece;
      if (best >= 0) {
        p = loose.splice(best, 1)[0];
        p.sq = sq;
        this.put(p, !turned);
      } else {
        p = { el: document.createElement('div'), code, sq };
        p.el.className = pieceClass(code[0] as 'w' | 'b', code[1]);
        this.put(p, false);
        this.layer.appendChild(p.el);
      }
      keep.push(p);
    }
    for (const p of loose) p.el.remove();
    this.pieces = keep;
  }

  private drawMarks(hover?: Key | null) {
    const out: string[] = [];
    const add = (sq: Key, cls: string) => {
      const { x, y } = this.xy(sq);
      out.push(`<i class="${cls}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`);
    };
    for (const sq of new Set(this.state.lastMove ?? [])) add(sq, 'mk-last');
    if (this.state.check) add(this.state.check, 'mk-check');
    if (this.selected) {
      add(this.selected, 'mk-sel');
      for (const sq of this.state.dests.get(this.selected) ?? []) add(sq, this.pieceAt(sq) ? 'mk-take' : 'mk-dest');
    }
    if (hover) add(hover, 'mk-hover');
    this.marks.innerHTML = out.join('');
  }

  private drawCoords() {
    const white = this.state.orientation === 'white';
    let html = '';
    for (let i = 0; i < 8; i++) {
      const rank = white ? 8 - i : i + 1;
      const file = 'abcdefgh'[white ? i : 7 - i];
      html += `<b class="${i % 2 ? 'on-dark' : 'on-light'}" style="left:0;top:${i * 12.5}%">${rank}</b>`;
      html += `<b class="file ${i % 2 ? 'on-light' : 'on-dark'}" style="left:${i * 12.5}%;top:87.5%">${file}</b>`;
    }
    this.coords.innerHTML = html;
  }

  // ---- Dokunma ve sürükleme ----
  private squareAt(e: PointerEvent): Key | null {
    const r = this.root.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * 8);
    const y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    const white = this.state.orientation === 'white';
    return `${'abcdefgh'[white ? x : 7 - x]}${white ? 8 - y : y + 1}` as Key;
  }

  private canGo(from: Key, to: Key) {
    return !!this.state.dests.get(from)?.includes(to);
  }

  private down(e: PointerEvent) {
    if (this.drag || e.button !== 0) return;
    const sq = this.squareAt(e);
    if (!sq) return;
    if (this.selected && this.canGo(this.selected, sq)) return this.commit(this.selected, sq, true);
    const p = this.pieces.find((q) => q.sq === sq);
    if (!p || !this.state.dests.has(sq)) {
      this.selected = null;
      return this.drawMarks();
    }
    e.preventDefault();
    this.drag = { p, id: e.pointerId, x: e.clientX, y: e.clientY, moving: false, wasSelected: this.selected === sq };
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {}
    this.selected = sq;
    this.drawMarks();
  }

  private move(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moving) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START) return;
      d.moving = true;
      d.p.el.classList.add('still', 'dragging');
    }
    const r = this.root.getBoundingClientRect();
    const s = r.width / 8;
    d.p.el.style.transform = `translate(${e.clientX - r.left - s / 2}px, ${e.clientY - r.top - s / 2}px) scale(1.15)`;
    const over = this.squareAt(e);
    this.drawMarks(over && this.canGo(d.p.sq, over) ? over : null);
  }

  private up(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const sq = this.squareAt(e);
    this.drag = null;
    d.p.el.classList.remove('dragging');
    if (d.moving && sq && this.canGo(d.p.sq, sq)) return this.commit(d.p.sq, sq, false);
    if (d.moving) this.put(d.p, true);
    else if (d.wasSelected) this.selected = null; // seçili taşa ikinci dokunuş seçimi kaldırır
    this.drawMarks();
  }

  private cancel() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.p.el.classList.remove('dragging');
    this.put(d.p, true);
    this.drawMarks();
  }

  /** Taşı hemen yeni karesine koyar ve hamleyi bildirir (geçersiz çıkarsa set() eski hâline döndürür) */
  private commit(from: Key, to: Key, animate: boolean) {
    const p = this.pieces.find((q) => q.sq === from)!;
    this.pieces = this.pieces.filter((q) => {
      if (q.sq !== to) return true;
      q.el.remove();
      return false;
    });
    p.sq = to;
    this.put(p, animate);
    this.selected = null;
    this.state = { ...this.state, dests: new Map() };
    this.drawMarks();
    this.onMove(from, to);
  }
}
