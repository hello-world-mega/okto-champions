import { T } from './i18n';
// İnternetten arkadaşla oynama: iki telefon birbirine doğrudan bağlanır (eşler arası bağlantı).
// Bağlantıyı kurmak için PeerJS'in ücretsiz genel sunucusu kullanılır; hesap gerekmez.
import Peer, { type DataConnection } from 'peerjs';

export type NetMsg =
  | { t: 'hello'; name: string; hostColor?: 'white' | 'black' }
  | { t: 'move'; from: string; to: string; promotion?: string }
  | { t: 'rematch' }
  | { t: 'resign' };

const PREFIX = 'aichess-okto-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışan harfler (O/0, I/1) yok

function peerOptions() {
  // Test için farklı sunucu ayarlanabilir
  try {
    const o = JSON.parse(localStorage.getItem('aichess.peerServer') || 'null');
    if (o) return o;
  } catch {}
  return {};
}

export class Online {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  onMessage: (m: NetMsg) => void = () => {};
  onClose: () => void = () => {};
  connected = false;

  private bind(conn: DataConnection) {
    this.conn = conn;
    conn.on('data', (d) => this.onMessage(d as NetMsg));
    conn.on('close', () => {
      this.connected = false;
      this.onClose();
    });
    conn.on('error', () => {
      this.connected = false;
      this.onClose();
    });
  }

  /** Oda kurar. Kod hazır olunca onCode, arkadaş bağlanınca promise çözülür. */
  host(onCode: (code: string) => void): Promise<void> {
    this.close();
    const code = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + code, peerOptions());
      this.peer = peer;
      peer.on('open', () => onCode(code));
      peer.on('error', (e) => reject(new Error(errText(e))));
      peer.on('connection', (conn) => {
        if (this.connected) return conn.close(); // oda dolu
        conn.on('open', () => {
          this.connected = true;
          this.bind(conn);
          resolve();
        });
      });
    });
  }

  /** Arkadaşın odasına katılır. */
  join(code: string): Promise<void> {
    this.close();
    return new Promise((resolve, reject) => {
      const peer = new Peer(peerOptions());
      this.peer = peer;
      peer.on('error', (e) => reject(new Error(errText(e))));
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
        const t = setTimeout(() => reject(new Error(T('Odaya ulaşılamadı. Kodu kontrol et.'))), 15000);
        conn.on('open', () => {
          clearTimeout(t);
          this.connected = true;
          this.bind(conn);
          resolve();
        });
      });
    });
  }

  send(m: NetMsg) {
    if (this.conn && this.connected) this.conn.send(m);
  }

  close() {
    this.connected = false;
    try {
      this.conn?.close();
    } catch {}
    try {
      this.peer?.destroy();
    } catch {}
    this.conn = null;
    this.peer = null;
  }
}

function errText(e: any): string {
  const type = e?.type || '';
  if (type === 'peer-unavailable') return T('Bu kodla bir oda bulunamadı. Kodu kontrol et.');
  if (type === 'network' || type === 'server-error' || type === 'socket-error') return T('Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol et.');
  if (type === 'unavailable-id') return T('Bu oda kodu kullanımda, tekrar dene.');
  return T('Bağlantı hatası: ') + (e?.message || type || '?');
}
