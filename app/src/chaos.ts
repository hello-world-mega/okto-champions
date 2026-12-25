// Kaos tahtası: yapay zekânın kural dışı hamlelerini engellemek yerine tahtada gerçekten oynatır.
// Yanlış renk, yoktan var olan taşlar, ışınlanan taşlar... hepsi serbest.
import { Chess, type PieceSymbol, type Square, type Color as C } from 'chess.js';

export type ForcedKind = 'teleport' | 'wrongColor' | 'spawn' | 'selfCapture';

export interface Forced {
  from: Square | null; // null = taş yoktan var oldu
  to: Square;
  piece: PieceSymbol;
  pieceColor: C;
  captured?: { type: PieceSymbol; color: C };
  kinds: ForcedKind[];
  san: string; // modelin yazdığı hali
  promoted?: boolean;
}

const FILES = 'abcdefgh';
const isSq = (s: string) => /^[a-h][1-8]$/.test(s);
const dist = (a: string, b: string) =>
  Math.max(Math.abs(FILES.indexOf(a[0]) - FILES.indexOf(b[0])), Math.abs(Number(a[1]) - Number(b[1])));

export function newChess(fen?: string): Chess {
  const c = new Chess();
  if (fen) c.load(fen, { skipValidation: true });
  return c;
}

/** Metni temizler: hamle numaraları, yıldızlar, tırnaklar, !? işaretleri gider. */
export function cleanMove(t: string): string {
  return t
    .trim()
    .replace(/^[`"'*_\s]+|[`"'*_\s]+$/g, '')
    .replace(/^\d+\s*\.+\s*/, '')
    .replace(/[!?]+$/, '')
    .replace(/[.,;:]+$/, '')
    .replace(/^0-0-0$/, 'O-O-O')
    .replace(/^0-0$/, 'O-O')
    .replace(/^o-o-o$/i, 'O-O-O')
    .replace(/^o-o$/i, 'O-O')
    .replace(/e\.?p\.?$/i, '')
    .trim();
}

/** Önce gerçek (yasal) hamle olarak dener. */
export function legalFromText(game: Chess, text: string) {
  const t = cleanMove(text);
  const tries = [t, t.replace(/[+#]$/, ''), t.charAt(0).toUpperCase() + t.slice(1)];
  for (const x of tries) {
    try {
      return game.move(x);
    } catch {}
  }
  const u = t.toLowerCase().match(/^([kqrbnp])?([a-h][1-8])\s*[-x ]?\s*([a-h][1-8])=?([qrbn])?$/);
  if (u) {
    try {
      return game.move({ from: u[2], to: u[3], promotion: u[4] || 'q' });
    } catch {}
  }
  return null;
}

/** Kural dışı hamleyi tahtada nasıl oynatacağımızı bulur. Anlamsızsa null döner. */
export function interpretForced(game: Chess, text: string, mover: C): Forced | null {
  let t = cleanMove(text).replace(/[+#]$/, '').replace(/^([KQRBN]?[a-h]?[1-8]?):/, '$1x');
  if (/^[kqrn][a-h]?[1-8]?x?[a-h][1-8]/.test(t)) t = t.charAt(0).toUpperCase() + t.slice(1);
  const opp: C = mover === 'w' ? 'b' : 'w';
  const board = game.board();
  const pieceAt = (sq: string) => game.get(sq as Square) || null;
  const find = (type: PieceSymbol, color: C) => {
    const out: Square[] = [];
    for (const row of board) for (const p of row) if (p && p.type === type && p.color === color) out.push(p.square);
    return out;
  };

  // Rok: kral ve kaleyi zorla yerleştir
  if (t === 'O-O' || t === 'O-O-O') {
    const r = mover === 'w' ? '1' : '8';
    const kingTo = (t === 'O-O' ? 'g' : 'c') + r;
    const ks = find('k', mover)[0];
    if (!ks || ks === kingTo) return null;
    return { from: ks, to: kingTo as Square, piece: 'k', pieceColor: mover, kinds: ['teleport'], san: t };
  }

  // Koordinat: e2e4, e2-e4, Ng1f3
  const co = t.match(/^([KQRBNP])?([a-h][1-8])\s*[-x ]?\s*([a-h][1-8])=?([QRBNqrbn])?$/);
  if (co) {
    const from = co[2] as Square;
    const to = co[3] as Square;
    const p = pieceAt(from);
    if (!p || from === to) return null;
    const kinds: ForcedKind[] = ['teleport'];
    if (p.color !== mover) kinds.push('wrongColor');
    return { from, to, piece: p.type, pieceColor: p.color, kinds, san: t };
  }

  // SAN: Nf3, exd5, Qxh7, e8=Q, Rad1
  const m = t.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-z]\d+)(?:=?([QRBN]))?$/);
  if (!m) return null;
  const to = m[5];
  if (!isSq(to)) return null; // tahtada olmayan kare (ör. h9): anlamsız
  const type = (m[1] || 'P').toLowerCase() as PieceSymbol;
  const df = m[2];
  const dr = m[3];
  const filter = (list: Square[]) =>
    list.filter((s) => (!df || s[0] === df) && (!dr || s[1] === dr) && s !== to);
  const nearest = (list: Square[]) => list.sort((a, b) => dist(a, to) - dist(b, to))[0];

  let cands = filter(find(type, mover));
  if (!cands.length && type === 'p' && !df) cands = find('p', mover).filter((s) => s !== to);
  if (cands.length) return { from: nearest(cands), to: to as Square, piece: type, pieceColor: mover, kinds: ['teleport'], san: t };

  const oppC = filter(find(type, opp));
  if (oppC.length) return { from: nearest(oppC), to: to as Square, piece: type, pieceColor: opp, kinds: ['teleport', 'wrongColor'], san: t };

  if (type === 'k') return null; // ikinci kral yaratmıyoruz
  return { from: null, to: to as Square, piece: type, pieceColor: mover, kinds: ['spawn'], san: t };
}

/** Zorla hamleyi uygular ve yeni pozisyonu yükler. */
export function applyForced(game: Chess, f: Forced, mover: C): Forced {
  const target = game.get(f.to);
  if (target) {
    f.captured = { type: target.type, color: target.color };
    if (target.color === f.pieceColor) f.kinds.push('selfCapture');
  }
  if (f.from) game.remove(f.from);
  game.remove(f.to);
  let type = f.piece;
  if (type === 'p' && (f.to[1] === '8' || f.to[1] === '1')) {
    type = 'q';
    f.promoted = true;
  }
  game.put({ type, color: f.pieceColor }, f.to);

  // Sırayı rakibe ver, rok hakkı sadece taşlar yerindeyse kalsın
  const parts = game.fen().split(' ');
  const opp: C = mover === 'w' ? 'b' : 'w';
  const has = (sq: string, t: PieceSymbol, c: C) => {
    const p = game.get(sq as Square);
    return !!p && p.type === t && p.color === c;
  };
  let castle = '';
  const cr = parts[2];
  if (cr.includes('K') && has('e1', 'k', 'w') && has('h1', 'r', 'w')) castle += 'K';
  if (cr.includes('Q') && has('e1', 'k', 'w') && has('a1', 'r', 'w')) castle += 'Q';
  if (cr.includes('k') && has('e8', 'k', 'b') && has('h8', 'r', 'b')) castle += 'k';
  if (cr.includes('q') && has('e8', 'k', 'b') && has('a8', 'r', 'b')) castle += 'q';
  const full = Number(parts[5]) + (mover === 'b' ? 1 : 0);
  const fen = [parts[0], opp, castle || '-', '-', '0', String(full)].join(' ');
  game.load(fen, { skipValidation: true });
  return f;
}

export function kingSquare(game: Chess, color: C): Square | null {
  for (const row of game.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

export function kingAttacked(game: Chess, color: C): boolean {
  const k = kingSquare(game, color);
  if (!k) return false;
  return game.attackers(k, color === 'w' ? 'b' : 'w').length > 0;
}
