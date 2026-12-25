// Stockfish satranç motoru ile konuşan küçük yardımcı.
// Motor ayrı bir "worker" içinde çalışır, böylece düşünürken ekran donmaz.

export interface Level {
  level: number;
  skill: number; // Stockfish "Skill Level" (0-20)
  movetime: number; // ms
  depth?: number;
  blunder: number; // rastgele hamle yapma ihtimali (0-1), düşük seviyeleri insanlaştırır
  elo: number; // yaklaşık gösterim puanı
}

export const LEVELS: Level[] = [
  { level: 1, skill: 0, movetime: 50, depth: 1, blunder: 0.6, elo: 400 },
  { level: 2, skill: 0, movetime: 50, depth: 1, blunder: 0.4, elo: 700 },
  { level: 3, skill: 2, movetime: 80, depth: 2, blunder: 0.25, elo: 1000 },
  { level: 4, skill: 4, movetime: 120, depth: 4, blunder: 0.12, elo: 1300 },
  { level: 5, skill: 8, movetime: 200, depth: 6, blunder: 0.05, elo: 1600 },
  { level: 6, skill: 12, movetime: 400, depth: 8, blunder: 0, elo: 1900 },
  { level: 7, skill: 16, movetime: 800, depth: 12, blunder: 0, elo: 2300 },
  { level: 8, skill: 20, movetime: 1200, blunder: 0, elo: 3000 },
  // Stockfish Max: tam güç, daha uzun düşünür
  { level: 9, skill: 20, movetime: 2400, blunder: 0, elo: 3500 },
];

export interface Analysis {
  best: string | null; // en iyi hamle (UCI)
  score: number; // beyaz açısından
  second?: number; // ikinci en iyi hamlenin puanı (beyaz açısından)
}

export class Engine {
  private worker: Worker;
  private listeners: ((line: string) => void)[] = [];
  private ready: Promise<void>;

  constructor() {
    this.worker = new Worker('engine/stockfish-19-lite-single.js');
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';
      this.listeners.slice().forEach((l) => l(line));
    };
    this.ready = this.waitFor('uciok', 'uci').then(() => this.waitFor('readyok', 'isready')).then(() => {});
  }

  private send(cmd: string) {
    this.worker.postMessage(cmd);
  }

  private waitFor(prefix: string, cmd?: string): Promise<string> {
    return new Promise((resolve) => {
      const l = (line: string) => {
        if (line.startsWith(prefix)) {
          this.listeners = this.listeners.filter((x) => x !== l);
          resolve(line);
        }
      };
      this.listeners.push(l);
      if (cmd) this.send(cmd);
    });
  }

  async newGame() {
    await this.ready;
    this.send('ucinewgame');
    await this.waitFor('readyok', 'isready');
  }

  /** Verilen pozisyon için hamle ister. Sonuç UCI formatında, örn. "e2e4" ya da "e7e8q". */
  async bestMove(fen: string, lv: Level): Promise<string> {
    await this.ready;
    this.send(`setoption name Skill Level value ${lv.skill}`);
    this.send(`position fen ${fen}`);
    const go = lv.depth ? `go depth ${lv.depth} movetime ${lv.movetime}` : `go movetime ${lv.movetime}`;
    const line = await this.waitFor('bestmove', go);
    return line.split(' ')[1];
  }

  /** Pozisyonu analiz eder. Puan her zaman BEYAZ açısından santipiyon (mat = ±10000). */
  async analyse(fen: string, movetime: number, multipv = 2): Promise<Analysis> {
    await this.ready;
    const whiteToMove = fen.split(' ')[1] === 'w';
    const lines = new Map<number, { score: number; move: string }>();
    const onInfo = (line: string) => {
      if (!line.startsWith('info') || !line.includes(' pv ')) return;
      const mpv = Number(line.match(/ multipv (\d+)/)?.[1] ?? 1);
      const cp = line.match(/ score cp (-?\d+)/);
      const mate = line.match(/ score mate (-?\d+)/);
      let score = cp ? Number(cp[1]) : mate ? (Number(mate[1]) > 0 ? 10000 : -10000) : 0;
      if (!whiteToMove) score = -score;
      lines.set(mpv, { score, move: line.split(' pv ')[1].split(' ')[0] });
    };
    this.listeners.push(onInfo);
    this.send('setoption name Skill Level value 20');
    this.send(`setoption name MultiPV value ${multipv}`);
    this.send(`position fen ${fen}`);
    const best = await this.waitFor('bestmove', `go movetime ${movetime}`);
    this.listeners = this.listeners.filter((x) => x !== onInfo);
    this.send('setoption name MultiPV value 1');
    const l1 = lines.get(1);
    const l2 = lines.get(2);
    const bm = best.split(' ')[1];
    return { best: bm && bm !== '(none)' ? bm : null, score: l1?.score ?? 0, second: l2?.score };
  }

  /** En iyi n aday hamle (UCI) ve puanları (sırası gelen taraf açısından santipiyon). Özel botlar bunlardan seçer. */
  async candidates(fen: string, n: number, movetime: number, depth?: number): Promise<{ move: string; score: number }[]> {
    await this.ready;
    const lines = new Map<number, { score: number; move: string }>();
    const onInfo = (line: string) => {
      if (!line.startsWith('info') || !line.includes(' pv ')) return;
      const mpv = Number(line.match(/ multipv (\d+)/)?.[1] ?? 1);
      const cp = line.match(/ score cp (-?\d+)/);
      const mate = line.match(/ score mate (-?\d+)/);
      const score = cp ? Number(cp[1]) : mate ? (Number(mate[1]) > 0 ? 10000 - Number(mate[1]) : -10000 - Number(mate[1])) : 0;
      lines.set(mpv, { score, move: line.split(' pv ')[1].split(' ')[0] });
    };
    this.listeners.push(onInfo);
    this.send('setoption name Skill Level value 20');
    this.send(`setoption name MultiPV value ${n}`);
    this.send(`position fen ${fen}`);
    await this.waitFor('bestmove', depth ? `go depth ${depth} movetime ${movetime}` : `go movetime ${movetime}`);
    this.listeners = this.listeners.filter((x) => x !== onInfo);
    this.send('setoption name MultiPV value 1');
    return [...lines.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }

  terminate() {
    try {
      this.worker.terminate();
    } catch {}
  }

  stop() {
    this.send('stop');
  }
}
