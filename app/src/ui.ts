import { T } from './i18n';
import { family } from './avatars';
// Arayüz parçaları: simgeler ve oyuncu seçme ekranı.
import { allOptions, viewOf, defKey, type Option, type PlayerDef } from './players';
import { manualModel } from './ai';

const svg = (d: string, extra = '') =>
  `<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const IC = {
  swords: svg('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M9.5 6.5 21 18v3h-3l-2-2"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/>'),
  trophy: svg('<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3"/><path d="M7 5H4v2a3 3 0 0 0 3 3"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>'),
  chart: svg('<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  swap: svg('<path d="M7 4v16"/><path d="m3 8 4-4 4 4"/><path d="M17 20V4"/><path d="m21 16-4 4-4-4"/>'),
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
  play: svg('<path d="M7 4v16l13-8z"/>', 'fill="currentColor"'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  home: svg('<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  flag: svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  bag: svg('<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>'),
  film: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/>'),
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  bulb: svg('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
  robot: svg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4"/><circle cx="12" cy="3" r="1"/><circle cx="9" cy="14" r="1.3" fill="currentColor"/><circle cx="15" cy="14" r="1.3" fill="currentColor"/><path d="M2 13v3M22 13v3"/>'),
  chevron: svg('<path d="m9 18 6-6-6-6"/>'),
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Ekran başlığı (geri düğmesiyle) */
export const appBar = (title: string, backId = 'bar-back') =>
  `<div class="appbar"><button class="icon-btn" id="${backId}" aria-label="${T('Geri')}">${IC.back}</button><h2>${title}</h2></div>`;

/** Oyuncu kartı (seçim slotu) */
export function slotHtml(o: Option | undefined, label: string, id: string) {
  if (!o) return `<button class="slot empty" id="${id}"><span class="slot-label">${label}</span><span>${T('Oyuncu seç')}</span></button>`;
  const v = viewOf(o.def);
  return `<button class="slot" id="${id}">
      <span class="av">${v.avatar}</span>
      <span class="slot-text"><span class="slot-label">${label}</span><b>${esc(v.name)}</b><small>${esc(v.sub ?? T(o.group))} · ELO ${v.elo}</small></span>
      <span class="slot-go">${IC.chevron}</span></button>`;
}

const TABS: { id: string; label: string; test: (o: Option) => boolean }[] = [
  { id: 'ai', label: 'Yapay zekâ', test: (o) => o.def.type === 'ai' && o.group !== 'İnsan' && !o.group.startsWith('Çalışmayan') },
  { id: 'bot', label: 'Botlar', test: (o) => o.def.type === 'bot' },
  { id: 'sf', label: 'Stockfish', test: (o) => o.def.type === 'stockfish' },
  { id: 'human', label: 'İnsan', test: (o) => o.def.type === 'human' || o.group === 'İnsan' },
  { id: 'bad', label: 'Çalışmayan', test: (o) => o.group.startsWith('Çalışmayan') },
];

/** Oyuncu seçme penceresi. Seçilen seçenekle resolve olur (vazgeçilirse null). */
// Model ailesi kodu → okunur ad (filtre düğmeleri için)
const FAMILY_NAMES: Record<string, string> = {
  GM: 'Gemini', GE: 'Gemma', LL: 'Llama', QW: 'Qwen', DS: 'DeepSeek', MI: 'Mistral', GP: 'GPT', CL: 'Claude', KI: 'Kimi', GL: 'GLM', MM: 'MiniMax', GR: 'Grok', PH: 'Phi',
};
const ELO_BANDS: { id: string; label: string; min: number; max: number }[] = [
  { id: 'all', label: 'Hepsi', min: -1, max: 1e9 },
  { id: 'hi', label: '1100+', min: 1100, max: 1e9 },
  { id: 'mid', label: '800-1100', min: 800, max: 1099 },
  { id: 'lo', label: '<800', min: -1, max: 799 },
];

/** Oyuncu seçme penceresi. Seçilen seçenekle resolve olur (vazgeçilirse null). */
export function pickPlayer(modal: HTMLElement, title: string, exclude: string[] = [], only?: string): Promise<Option | null> {
  const opts = allOptions().filter((o) => !exclude.includes(o.key));
  const tabs = TABS.filter((t) => (!only || t.id === only) && opts.some(t.test));
  let tab = tabs.find((t) => t.id === 'bot')?.id ?? tabs[0]?.id;
  // Yapay zekâ filtreleri
  let q = '';
  let fam = 'all';
  let band = 'all';
  let sort: 'elo' | 'new' | 'name' = 'elo';
  return new Promise((resolve) => {
    let list: Option[] = [];
    const renderList = () => {
      const t = tabs.find((x) => x.id === tab)!;
      list = opts.filter(t.test);
      if (t.id === 'ai') {
        const b = ELO_BANDS.find((x) => x.id === band)!;
        const ql = q.trim().toLocaleLowerCase();
        list = list
          .filter((o) => o.def.type === 'ai')
          .filter((o) => !ql || `${o.label} ${(o.def as any).model.id}`.toLocaleLowerCase().includes(ql))
          .filter((o) => fam === 'all' || family((o.def as any).model.id) === fam)
          .filter((o) => {
            const e = Number(viewOf(o.def).elo);
            return e >= b.min && e <= b.max;
          });
        const elo = (o: Option) => Number(viewOf(o.def).elo);
        if (sort === 'elo') list.sort((a, c) => elo(c) - elo(a));
        else if (sort === 'new') list.sort((a, c) => ((c.def as any).model.created ?? 0) - ((a.def as any).model.created ?? 0));
        else list.sort((a, c) => viewOf(a.def).name.localeCompare(viewOf(c.def).name));
      }
      const grid = modal.querySelector<HTMLElement>('.pk-grid')!;
      grid.innerHTML = list.length
        ? list
            .map((o, i) => {
              const v = viewOf(o.def);
              if (o.def.type === 'ai' && o.def.model.provider === 'manual')
                return `<button class="pk-item" data-i="${i}"><span class="av">${v.avatar}</span><b>${T('Kendin oynat')}</b><small>${esc(v.name)} · ELO ${v.elo}</small></button>`;
              return `<button class="pk-item" data-i="${i}"><span class="av">${v.avatar}</span><b>${esc(v.name)}</b><small>${
                o.def.type === 'ai' ? esc(v.sub ?? '') + ' · ' : ''
              }ELO ${v.elo}</small></button>`;
            })
            .join('')
        : t.id === 'ai'
          ? `<p class="hint">${T(opts.some(t.test) ? 'Aramana uyan model yok.' : 'Henüz yapay zekâ modeli yok. Ayarlar ekranından bir anahtar ekle.')}</p>`
          : '';
      grid.querySelectorAll<HTMLButtonElement>('.pk-item').forEach(
        (b) =>
          (b.onclick = () => {
            const o = list[Number(b.dataset.i)];
            if (o.def.type === 'ai' && o.def.model.provider === 'manual') return askManualName(o);
            modal.classList.add('hidden');
            resolve(o);
          }),
      );
    };
    // "Kendin oynat" seçilince: hangi sohbet yapay zekâsını oynatacağını sor (ELO'su bu isimle tutulur)
    const askManualName = (o: Option) => {
      const cur = o.def.type === 'ai' ? o.def.model.label : '';
      const sheet = modal.querySelector<HTMLElement>('.sheet')!;
      sheet.innerHTML = `
        <div class="sheet-head"><h2>${T('Kendin oynat')}</h2><button class="icon-btn" id="pk-close" aria-label="${T('Kapat')}">${IC.close}</button></div>
        <div class="dialog-body">
          <p class="hint">${T('API anahtarı olmayan bir sohbet yapay zekâsını (Claude, ChatGPT, Gemini uygulaması gibi) sen oynatırsın: uygulama her hamlede bir mesaj hazırlar, sen onu sohbete yapıştırırsın, gelen cevabı buraya geri yapıştırırsın. Kaos modunda kural dışı hamleler de oynanır.')}</p>
          <label class="hint">${T('Hangi yapay zekâyı oynatacaksın?')}</label>
          <input class="input" id="mn-name" maxlength="24" value="${esc(cur)}" placeholder="Claude, ChatGPT..." autocomplete="off" />
          <div class="chips sm">${['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'DeepSeek', 'Grok'].map((n) => `<button class="chip" data-mn="${n}">${n}</button>`).join('')}</div>
        </div>
        <div class="dialog-actions"><button class="btn primary" id="mn-ok">${T('Seç')}</button></div>`;
      const inp = sheet.querySelector<HTMLInputElement>('#mn-name')!;
      sheet.querySelectorAll<HTMLButtonElement>('[data-mn]').forEach((b) => (b.onclick = () => (inp.value = b.dataset.mn!)));
      sheet.querySelector<HTMLButtonElement>('#pk-close')!.onclick = () => {
        modal.classList.add('hidden');
        resolve(null);
      };
      sheet.querySelector<HTMLButtonElement>('#mn-ok')!.onclick = () => {
        const name = inp.value.trim() || 'Claude';
        localStorage.setItem('aichess.manualName', name);
        const def: PlayerDef = { type: 'ai', model: manualModel(name) };
        modal.classList.add('hidden');
        resolve({ ...o, key: defKey(def), def, label: name });
      };
    };
    const render = () => {
      const isAi = tab === 'ai';
      const aiOpts = opts.filter((o) => o.def.type === 'ai');
      const fams = [...new Set(aiOpts.map((o) => family((o.def as any).model.id)))].sort();
      modal.innerHTML = `
        <div class="sheet picker">
          <div class="sheet-head"><h2>${title}</h2><button class="icon-btn" id="pk-close" aria-label="${T('Kapat')}">${IC.close}</button></div>
          <div class="tabs">${tabs.map((x) => `<button data-t="${x.id}" class="${x.id === tab ? 'on' : ''}">${T(x.label)}</button>`).join('')}</div>
          ${
            isAi && aiOpts.length
              ? `<div class="pk-filters">
              <input class="input" id="pk-q" placeholder="${T('Model ara...')}" value="${esc(q)}" autocomplete="off" />
              <div class="chips sm">${[['all', T('Hepsi')], ...fams.map((f) => [f, FAMILY_NAMES[f] ?? f])].map(([id, l]) => `<button class="chip ${fam === id ? 'on' : ''}" data-fam="${id}">${esc(l)}</button>`).join('')}</div>
              <div class="pk-row">
                <div class="chips sm">${ELO_BANDS.map((b) => `<button class="chip ${band === b.id ? 'on' : ''}" data-band="${b.id}">ELO ${T(b.label)}</button>`).join('')}</div>
                <select class="input pk-sort" id="pk-sort">
                  <option value="elo" ${sort === 'elo' ? 'selected' : ''}>${T('ELO\'ya göre')}</option>
                  <option value="new" ${sort === 'new' ? 'selected' : ''}>${T('En yeni')}</option>
                  <option value="name" ${sort === 'name' ? 'selected' : ''}>${T('İsme göre')}</option>
                </select>
              </div>
            </div>`
              : ''
          }
          <div class="pk-grid"></div>
        </div>`;
      modal.querySelector<HTMLButtonElement>('#pk-close')!.onclick = () => {
        modal.classList.add('hidden');
        resolve(null);
      };
      modal.querySelectorAll<HTMLButtonElement>('.tabs button').forEach(
        (b) =>
          (b.onclick = () => {
            tab = b.dataset.t!;
            render();
          }),
      );
      const qi = modal.querySelector<HTMLInputElement>('#pk-q');
      if (qi)
        qi.oninput = () => {
          q = qi.value;
          renderList();
        };
      modal.querySelectorAll<HTMLButtonElement>('[data-fam]').forEach(
        (b) =>
          (b.onclick = () => {
            fam = b.dataset.fam!;
            render();
          }),
      );
      modal.querySelectorAll<HTMLButtonElement>('[data-band]').forEach(
        (b) =>
          (b.onclick = () => {
            band = b.dataset.band!;
            render();
          }),
      );
      const so = modal.querySelector<HTMLSelectElement>('#pk-sort');
      if (so)
        so.onchange = () => {
          sort = so.value as typeof sort;
          renderList();
        };
      renderList();
    };
    modal.classList.remove('hidden');
    render();
  });
}

/** Alttan açılan basit bir pencere. Basılan düğmenin sırasıyla (kapatılırsa null) çözülür. */
export function dialog(title: string, body: string, buttons: { label: string; primary?: boolean }[]): Promise<number | null> {
  const modal = document.getElementById('modal')!;
  return new Promise((resolve) => {
    modal.innerHTML = `
      <div class="sheet dialog">
        <div class="sheet-head"><h2>${title}</h2><button class="icon-btn" id="dl-close" aria-label="${T('Kapat')}">${IC.close}</button></div>
        <div class="dialog-body">${body}</div>
        <div class="dialog-actions">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('')}</div>
      </div>`;
    modal.classList.remove('hidden');
    const done = (v: number | null) => {
      modal.classList.add('hidden');
      resolve(v);
    };
    modal.querySelector<HTMLButtonElement>('#dl-close')!.onclick = () => done(null);
    modal.querySelectorAll<HTMLButtonElement>('.dialog-actions button').forEach((b) => (b.onclick = () => done(Number(b.dataset.i))));
  });
}
