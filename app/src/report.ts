// "Bildir": oyuncu, uygunsuz bir yapay zekâ ya da özel bot sözünü uygulamadan çıkmadan geliştiriciye iletir.
// Kendi sunucumuz olmadığı için bildirimler bir Google Form'a düşer.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LANG } from './i18n';

/** Google Form kimliği (/forms/d/e/<id>/) ve sorunun alan adı (entry.<numara>) */
export const FORM = { id: '1FAIpQLSeKDQxbVj-8iwgm5qF0apR3dUHRsJxrKFgJi-IUKqolaTSO_g', field: 'entry.651712464' };

export interface Said {
  by: string; // oyuncunun adı
  src: string; // model ya da bot kimliği
  text: string;
  at: number;
  reported?: boolean;
}

const LS_RECENT = 'aichess.said';
const LS_QUEUE = 'aichess.reports';
const load = <T>(k: string): T[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const save = (k: string, v: unknown[]) => localStorage.setItem(k, JSON.stringify(v));

/** Son söylenen 20 söz: baloncuk kaybolduktan sonra da bildirilebilsin */
export const recentSaid = () => load<Said>(LS_RECENT);
export function remember(s: Said) {
  save(LS_RECENT, [s, ...recentSaid()].slice(0, 20));
}

async function post(body: string): Promise<boolean> {
  if (!FORM.id) return false;
  try {
    const r = await fetch(`https://docs.google.com/forms/d/e/${FORM.id}/formResponse`, {
      method: 'POST',
      // Tarayıcıda Google cevabı okutmaz; telefonda istek uygulamanın kendisinden gider ve sonucu görürüz
      mode: Capacitor.isNativePlatform() ? 'cors' : 'no-cors',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `${encodeURIComponent(FORM.field)}=${encodeURIComponent(body)}`,
    });
    return r.ok || r.type === 'opaque';
  } catch {
    return false;
  }
}

let flushing: Promise<boolean> | null = null;
/** Bekleyen bildirimleri gönderir. Hepsi gittiyse true; gitmeyenler sonraki açılışta yeniden denenir. */
export function flushReports(): Promise<boolean> {
  return (flushing ??= (async () => {
    for (let q = load<string>(LS_QUEUE); q.length; q = load<string>(LS_QUEUE)) {
      if (!(await post(q[0]))) return false;
      save(LS_QUEUE, load<string>(LS_QUEUE).slice(1));
    }
    return true;
  })().finally(() => (flushing = null)));
}

export async function report(s: Said): Promise<boolean> {
  save(LS_RECENT, recentSaid().map((x) => (x.at === s.at && x.text === s.text ? { ...x, reported: true } : x)));
  const version = Capacitor.isNativePlatform() ? await App.getInfo().then((i) => i.version).catch(() => '?') : 'web';
  save(LS_QUEUE, [...load<string>(LS_QUEUE), `${s.text}\n---\n${s.src} · ${LANG} · v${version}`].slice(-20));
  return flushReports();
}
