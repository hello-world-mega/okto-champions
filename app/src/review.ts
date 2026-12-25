// Hamle değerlendirme: her hamleden sonra arka planda ayrı bir Stockfish ile analiz yapar
// ve hamleye bir sembol verir. Oyunu hiç bekletmez; sonuç hazır olunca gösterilir.
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import { newChess, kingSquare } from './chaos';
import { Engine, type Analysis } from './engine';

export type Grade = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder' | 'illegal';

export const GRADES: Record<Grade, { label: string; sym: string; color: string }> = {
  brilliant: { label: 'Parlak', sym: '!!', color: '#1fc8b8' },
  great: { label: 'Harika', sym: '!', color: '#5b8bf5' },
  best: { label: 'En iyi', sym: '★', color: '#7cc444' },
  excellent: { label: 'Mükemmel', sym: '👍', color: '#7cc444' },
  good: { label: 'İyi', sym: '✓', color: '#8fae6b' },
  book: { label: 'Kitap', sym: '📖', color: '#a88865' },
  illegal: { label: 'Kural dışı', sym: '⚠', color: '#b05cff' },
  inaccuracy: { label: 'Kararsız', sym: '?!', color: '#f0c419' },
  mistake: { label: 'Hata', sym: '?', color: '#f08a24' },
  miss: { label: 'Kaçırdı', sym: '✕', color: '#e5675a' },
  blunder: { label: 'Büyük hata', sym: '??', color: '#e0413a' },
};

/** Santipiyon puanını kazanma yüzdesine çevirir (0-100). */
const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export interface Review {
  ply: number; // kaçıncı hamle (1'den başlar)
  move: Move;
  grade: Grade;
  loss: number; // kaybedilen kazanma yüzdesi
  score?: number; // hamleden sonraki değerlendirme (beyaz açısından, santipiyon)
}

/** Taş tehlikeye atıldı mı? (basit fedakârlık kontrolü) */
function isSacrifice(after: Chess, mv: Move): boolean {
  if (mv.piece === 'p' || mv.piece === 'k') return false;
  const to = mv.to as Square;
  const attackers = after.attackers(to, after.turn());
  if (!attackers.length) return false;
  const gained = mv.captured ? VAL[mv.captured] : 0;
  const minAtt = Math.min(...attackers.map((sq) => VAL[after.get(sq)!.type] || 99));
  const defended = after.attackers(to, mv.color).length > 0;
  const risk = defended ? VAL[mv.piece] - minAtt : VAL[mv.piece];
  return risk - gained >= 2;
}

export class Reviewer {
  private engine = new Engine();

  /** Motor 4 saniyede cevap vermezse (garip pozisyon vb.) yeniden başlatılır. */
  private async safeAnalyse(fen: string): Promise<Analysis | null> {
    let timer = 0;
    const timeout = new Promise<null>((r) => (timer = window.setTimeout(() => r(null), 4000)));
    const res = await Promise.race([this.engine.analyse(fen, 300, 2), timeout]);
    clearTimeout(timer);
    if (!res) {
      this.engine.terminate();
      this.engine = new Engine();
    }
    return res;
  }
  private cache = new Map<string, Analysis>();
  private queue: Promise<void> = Promise.resolve();
  private gen = 0;
  private grades: Grade[] = [];

  reset() {
    this.gen++;
    this.grades = [];
  }

  /** Kural dışı (zorla oynanmış) hamleyi işaretle, böylece "Kaçırdı" hesabı doğru kalır. */
  markIllegal(ply: number) {
    this.grades[ply - 1] = 'illegal';
  }

  private async analyse(fen: string, game: Chess): Promise<Analysis | null> {
    if (!kingSquare(game, 'w') || !kingSquare(game, 'b')) return null;
    if (game.isCheckmate()) return { best: null, score: game.turn() === 'w' ? -10000 : 10000 };
    if (game.isDraw() || game.isStalemate()) return { best: null, score: 0 };
    const hit = this.cache.get(fen);
    if (hit) return hit;
    const a = await this.safeAnalyse(fen);
    if (a) this.cache.set(fen, a);
    return a;
  }

  /** Hamleyi sıraya koyar; değerlendirme bitince onDone çağrılır. */
  review(fenBefore: string, mv: Move, ply: number, onDone: (r: Review) => void) {
    const gen = this.gen;
    this.queue = this.queue.then(async () => {
      if (gen !== this.gen) return;
      const before = newChess(fenBefore);
      const after = newChess(fenBefore);
      try {
        after.move(mv.san);
      } catch {
        return;
      }
      const A = await this.analyse(fenBefore, before);
      const B = await this.analyse(after.fen(), after);
      if (gen !== this.gen || !A || !B) return;
      const sign = mv.color === 'w' ? 1 : -1;
      const wBefore = winPct(sign * A.score);
      const wAfter = winPct(sign * B.score);
      const loss = Math.max(0, wBefore - wAfter);
      const uci = mv.from + mv.to + (mv.promotion ?? '');
      const isBest = A.best === uci;
      const prev = this.grades[ply - 2];

      let grade: Grade;
      if (loss > 20) grade = prev === 'blunder' || prev === 'mistake' ? 'miss' : 'blunder';
      else if (loss > 10) grade = prev === 'blunder' ? 'miss' : 'mistake';
      else if (loss > 5) grade = 'inaccuracy';
      else if (ply <= 8 && loss <= 3) grade = 'book';
      else if (loss <= 2 && wAfter >= 30 && wAfter <= 97 && isSacrifice(after, mv)) grade = 'brilliant';
      else if (isBest && A.second !== undefined && wBefore - winPct(sign * A.second) > 12 && wAfter < 97) grade = 'great';
      else if (isBest) grade = 'best';
      else if (loss <= 2) grade = 'excellent';
      else grade = 'good';
      if (game_over_mate(after) && grade !== 'book') grade = 'best';

      this.grades[ply - 1] = grade;
      onDone({ ply, move: mv, grade, loss, score: B.score });
    });
  }
}

function game_over_mate(g: Chess) {
  return g.isCheckmate();
}
