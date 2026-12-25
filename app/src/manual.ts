// "Kendin oynat": API'si olmayan sohbet yapay zekâları (Claude, ChatGPT uygulaması gibi) için.
// Uygulama istem metnini alttaki panelde gösterir; kullanıcı kopyalayıp kendi sohbetine yapıştırır,
// gelen cevabı buraya geri yapıştırır. Panel tahtayı kapatmaz, küçültülebilir.
import { T } from './i18n';
import { IC } from './ui';
import { ManualCancel } from './ai';
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';

// Telefonda tarayıcı panosu okunamayabiliyor; orada Capacitor eklentisini kullan
const native = Capacitor.isNativePlatform();
export async function writeClip(text: string) {
  if (native) await Clipboard.write({ string: text });
  else await navigator.clipboard.writeText(text);
}
export async function readClip(): Promise<string> {
  if (native) return (await Clipboard.read()).value ?? '';
  return navigator.clipboard.readText();
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let el: HTMLElement | null = null;
let pending: { resolve: (s: string) => void; reject: (e: Error) => void } | null = null;
let small = true; // varsayılan: kısa panel (tahta görünsün)

function panel(): HTMLElement {
  if (!el) {
    el = document.createElement('div');
    el.id = 'manual';
    el.className = 'manual hidden';
    document.body.appendChild(el);
  }
  return el;
}

async function copyText(text: string, ta: HTMLTextAreaElement): Promise<boolean> {
  try {
    await writeClip(text);
    return true;
  } catch {
    ta.focus();
    ta.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

/** Paneli açar; kullanıcı cevabı gönderince resolve olur, duraklatılırsa ManualCancel ile reject olur. */
export function askManual(prompt: string, name: string, retry: boolean): Promise<string> {
  closeManual();
  const p = panel();
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    const render = () => {
      p.classList.toggle('small', small);
      p.innerHTML = `
        <div class="mn-head">
          <b>${T('{p} sırası', { p: esc(name) })}</b>
          <span class="mn-sub">${small ? (retry ? T('Önceki cevap oynanamadı, yeni mesajı kopyala') : T('Kopyala → sohbete yapıştır → cevabı getir')) : ''}</span>
          <button class="icon-btn mn-toggle" id="mn-stop" aria-label="${T('Duraklat')}">${IC.pause}</button>
          <button class="icon-btn mn-toggle" id="mn-toggle" aria-label="${T(small ? 'Büyüt' : 'Küçült')}">${IC.chevron}</button>
        </div>
        ${
          small
            ? `<div class="mn-row"><button class="btn" id="mn-copy">${T('Kopyala')}</button><button class="btn primary" id="mn-paste">${T('Yapıştır ve gönder')}</button></div>
               <button class="link-btn mn-more" id="mn-more">${T('Mesajı gör / elle yaz')}</button>`
            : `
        ${retry ? `<p class="mn-warn">${T('Önceki cevap oynanamadı. Bu yeni mesajı gönder.')}</p>` : ''}
        <textarea class="input mn-prompt" id="mn-prompt" readonly rows="3">${esc(prompt)}</textarea>
        <textarea class="input mn-answer" id="mn-answer" rows="2" placeholder="${T('Cevabı buraya yapıştır ya da hamleyi yaz (ör. Nf3)')}"></textarea>
        <div class="mn-row">
          <button class="btn" id="mn-copy">${T('Kopyala')}</button>
          <button class="btn" id="mn-paste">${T('Yapıştır')}</button>
          <button class="btn primary" id="mn-send">${T('Gönder')}</button>
        </div>`
        }`;
      const q = <E extends HTMLElement>(s: string) => p.querySelector<E>(s);
      const status = (t: string) => {
        const h = q<HTMLElement>('.mn-sub');
        if (h) h.textContent = t;
      };
      q<HTMLButtonElement>('#mn-toggle')!.onclick = () => {
        small = !small;
        render();
      };
      q<HTMLButtonElement>('#mn-copy')!.onclick = async () => {
        const ta = q<HTMLTextAreaElement>('#mn-prompt') ?? Object.assign(document.createElement('textarea'), { value: prompt });
        const ok = await copyText(prompt, ta);
        const b = q<HTMLButtonElement>('#mn-copy')!;
        b.textContent = ok ? T('Kopyalandı ✓') : T('Metni uzun basıp kopyala');
      };
      const more = q<HTMLButtonElement>('#mn-more');
      if (more)
        more.onclick = () => {
          small = false;
          render();
        };
      const answer = q<HTMLTextAreaElement>('#mn-answer');
      const send = (text: string) => {
        if (!text.trim()) {
          status(T('Önce cevabı yapıştır'));
          answer?.focus();
          return;
        }
        const r = pending;
        pending = null;
        p.classList.add('hidden');
        r?.resolve(text);
      };
      q<HTMLButtonElement>('#mn-paste')!.onclick = async () => {
        let text = '';
        try {
          text = await readClip();
        } catch {}
        if (small) {
          if (text.trim()) return send(text);
          small = false;
          render();
          q<HTMLTextAreaElement>('#mn-answer')?.focus();
          return;
        }
        if (text.trim() && answer) answer.value = text;
        else answer?.focus();
      };
      const sendBtn = q<HTMLButtonElement>('#mn-send');
      if (sendBtn) sendBtn.onclick = () => send(answer?.value ?? '');
      const stop = q<HTMLButtonElement>('#mn-stop');
      if (stop) stop.onclick = () => closeManual();
    };
    p.classList.remove('hidden');
    render();
  });
}

/** Açık paneli kapatır (bekleyen istek ManualCancel ile biter). */
export function closeManual() {
  const r = pending;
  pending = null;
  el?.classList.add('hidden');
  r?.reject(new ManualCancel('paused'));
}

export const manualOpen = () => !!pending;
