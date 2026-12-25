import { LANG } from './i18n';
// Profil resimleri: hepsi koddan üretilen, uygulamaya ait çizimler.
import { PIECE_IMG } from './pieces';
import type { PlayerDef } from './players';
import { findCustom, BOT_COLORS, type CustomBot } from './custombots';

const BOT_STYLE: Record<string, { piece: string; a: string; b: string }> = {
  'piyon-pala': { piece: 'wpawn', a: '#ffd36b', b: '#ff9a3c' },
  'kaptan-kale': { piece: 'wrook', a: '#4fb3ff', b: '#1e4fd6' },
  'profesor-fil': { piece: 'wbishop', a: '#9be37a', b: '#2f9c5a' },
  'kralice-zumrut': { piece: 'wqueen', a: '#3ff0c2', b: '#0a8f86' },
  'kara-sovalye': { piece: 'bknight', a: '#5b5370', b: '#16121f' },
};

const PROVIDER_STYLE: Record<string, { a: string; b: string }> = {
  openrouter: { a: '#8a7dff', b: '#4b3bd6' },
  gemini: { a: '#5ab0ff', b: '#7d5cff' },
  groq: { a: '#ff8a5c', b: '#e0413a' },
  openai: { a: '#5fd3a8', b: '#127a5b' },
  anthropic: { a: '#e8a77c', b: '#b0613a' },
  deepseek: { a: '#6d8dff', b: '#2a46c9' },
  mistral: { a: '#ffb347', b: '#f06a24' },
  xai: { a: '#9aa0ad', b: '#2b2f38' },
  custom: { a: '#c08cff', b: '#6a3fd1' },
  manual: { a: '#ffd36b', b: '#e0567a' },
};

let uid = 0;
const circle = (a: string, b: string, inner: string) => {
  const id = `av${++uid}`;
  return `<svg viewBox="0 0 64 64" class="av-svg" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="31" fill="url(#${id})"/>
    <circle cx="32" cy="32" r="30" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>
    ${inner}</svg>`;
};

const letters = (t: string, size = 26) =>
  `<text x="32" y="${32 + size * 0.36}" text-anchor="middle" font-family="Rubik, system-ui, sans-serif" font-weight="800" font-size="${size}" fill="#fff">${t}</text>`;

const chip = `<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.2" stroke-linecap="round">
    <rect x="17" y="17" width="30" height="30" rx="7"/>
    <path d="M24 12v5M32 12v5M40 12v5M24 47v5M32 47v5M40 47v5M12 24h5M12 32h5M12 40h5M47 24h5M47 32h5M47 40h5"/></g>`;

export function family(id: string): string {
  const n = id.toLowerCase().split('/').pop()!.replace(/:free$/, '');
  const known: [RegExp, string][] = [
    [/gemini/, 'GM'], [/gemma/, 'GE'], [/llama/, 'LL'], [/qwen/, 'QW'], [/deepseek/, 'DS'], [/mistral|ministral/, 'MI'],
    [/gpt|o\d/, 'GP'], [/claude/, 'CL'], [/kimi/, 'KI'], [/glm/, 'GL'], [/minimax/, 'MM'], [/grok/, 'GR'], [/phi/, 'PH'],
  ];
  for (const [re, t] of known) if (re.test(n)) return t;
  return n.replace(/[^a-z]/g, '').slice(0, 2).toUpperCase() || 'AI';
}

// Pamuk: tüylü hamster yüzü
const HAMSTER = `<g>
    <circle cx="17" cy="19" r="7" fill="#e89a5c"/><circle cx="47" cy="19" r="7" fill="#e89a5c"/>
    <circle cx="17" cy="19" r="3.5" fill="#ffb3c7"/><circle cx="47" cy="19" r="3.5" fill="#ffb3c7"/>
    <ellipse cx="32" cy="36" rx="21" ry="18" fill="#f0a868"/>
    <ellipse cx="32" cy="42" rx="14" ry="11" fill="#fff3e4"/>
    <circle cx="24" cy="32" r="3.4" fill="#2a1a2e"/><circle cx="40" cy="32" r="3.4" fill="#2a1a2e"/>
    <circle cx="25.2" cy="30.8" r="1.1" fill="#fff"/><circle cx="41.2" cy="30.8" r="1.1" fill="#fff"/>
    <path d="M21 27 l6 2.5 M43 27 l-6 2.5" stroke="#2a1a2e" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="32" cy="38" rx="2.6" ry="2" fill="#e0567a"/>
    <path d="M28 42 q4 3 8 0" stroke="#2a1a2e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <circle cx="18" cy="40" r="4" fill="#ff8fab" opacity=".7"/><circle cx="46" cy="40" r="4" fill="#ff8fab" opacity=".7"/>
  </g>`;

// Kıvılcım: gözlü alev
const FLAME = `<g>
    <path d="M32 7 C36 17 48 21 46 36 C45 48 39 55 32 55 C24 55 18 48 18 38 C18 30 23 25 25 19 C27 25 29 27 31 27 C30 20 30 13 32 7 Z" fill="#ffd23e"/>
    <path d="M32 22 C35 29 42 32 41 41 C40 49 36 52 32 52 C27 52 23 48 23 42 C23 37 26 34 27 30 C29 34 31 35 33 34 C32 30 31 26 32 22 Z" fill="#ff7a1a"/>
    <path d="M25 37 l5 2 M39 37 l-5 2" stroke="#3a0a00" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="28" cy="42" r="2.4" fill="#3a0a00"/><circle cx="36" cy="42" r="2.4" fill="#3a0a00"/>
    <path d="M28 48 q4 -2.5 8 0" stroke="#3a0a00" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  </g>`;

export function avatarSvg(d: PlayerDef, name: string): string {
  switch (d.type) {
    case 'human':
      return circle('#2ee6d6', '#7a4fe0', letters((name.trim()[0] || '?').toLocaleUpperCase(LANG), 28));
    case 'remote':
      return circle('#ff7ab6', '#7a4fe0', letters((name.trim()[0] || '?').toLocaleUpperCase(LANG), 28) + '<circle cx="51" cy="51" r="7" fill="#3ddc84" stroke="#120d24" stroke-width="3"/>');
    case 'bot': {
      if (d.botId === 'pamuk') return circle('#ffe0b8', '#ff9fc4', HAMSTER);
      if (d.botId === 'kivilcim') return circle('#ffb02e', '#c8211b', FLAME);
      const c = d.botId.startsWith('c:') ? findCustom(d.botId) : undefined;
      if (c) return customAvatar(c);
      const s = BOT_STYLE[d.botId] ?? { piece: 'wpawn', a: '#888', b: '#444' };
      return circle(s.a, s.b, `<image href="${PIECE_IMG[s.piece]}" x="10" y="9" width="44" height="44"/>`);
    }
    case 'stockfish':
      return circle('#3b4a6b', '#141a2b', letters('SF', 20) + `<text x="32" y="52" text-anchor="middle" font-family="Rubik, system-ui" font-weight="700" font-size="10" fill="${d.level >= 9 ? '#f5c542' : '#2ee6d6'}">${d.level >= 9 ? 'MAX' : d.level}</text>`);
    case 'ai': {
      const s = PROVIDER_STYLE[d.model.provider] ?? PROVIDER_STYLE.custom;
      return circle(s.a, s.b, chip + letters(family(d.model.id), 15));
    }
  }
}

/** Özel botun resmi: renk + taş ya da emoji */
export function customAvatar(c: Pick<CustomBot, 'look' | 'color'>): string {
  const [a, b] = BOT_COLORS[c.color] ?? BOT_COLORS[0];
  const img = PIECE_IMG['w' + c.look];
  return circle(a, b, img ? `<image href="${img}" x="10" y="9" width="44" height="44"/>` : `<text x="32" y="43" text-anchor="middle" font-size="30">${c.look}</text>`);
}
