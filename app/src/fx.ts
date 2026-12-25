// Görsel efektler. Hepsi tahtanın üstünde, dokunmayı engellemeden çalışır.
import { PIECE_IMG } from './pieces';

const wrap = () => document.querySelector<HTMLElement>('.board-wrap')!;

function layer(cls: string, html: string, ms: number) {
  const el = document.createElement('div');
  el.className = `fx-layer ${cls}`;
  el.innerHTML = html;
  wrap().appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

/** Şah mat: kral devrilir, yazı çarpar, konfeti yağar. */
export function mateFx(loserColor: 'white' | 'black', title: string) {
  const king = PIECE_IMG[loserColor === 'white' ? 'wking' : 'bking'];
  const colors = ['#2ee6d6', '#8f63ea', '#f0c419', '#ff6b8b', '#ffffff'];
  const confetti = Array.from({ length: 36 }, () => {
    const x = Math.random() * 100;
    const d = 1.2 + Math.random() * 1.4;
    const delay = Math.random() * 0.5;
    const c = colors[Math.floor(Math.random() * colors.length)];
    const r = Math.floor(Math.random() * 360);
    return `<i style="left:${x}%;background:${c};animation-duration:${d}s;animation-delay:${delay}s;transform:rotate(${r}deg)"></i>`;
  }).join('');
  layer('fx-mate', `<div class="mate-king" style="background-image:url('${king}')"></div><div class="mate-title">${title}</div><div class="confetti">${confetti}</div>`, 3200);
  wrap().classList.remove('shake');
  void wrap().offsetWidth;
  wrap().classList.add('shake');
}

/** Kural dışı hamle: tahta bozulur gibi titrer ve bir damga çıkar. */
export function illegalFx(stamp: string) {
  layer('fx-illegal', `<div class="glitch-flash"></div><div class="stamp">${stamp}</div>`, 1600);
  wrap().classList.remove('glitch');
  void wrap().offsetWidth;
  wrap().classList.add('glitch');
}

/** Şah: kısa kırmızı nabız. */
export function checkFx() {
  layer('fx-check', '', 700);
}

/** Tahtayı 3 boyutlu döndürerek çevir. Ortada (kenardan görünürken) yön değişir. */
export function flipFx(apply: () => void, done?: () => void) {
  const b = document.getElementById('board')!;
  const a1 = b.animate([{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(90deg)' }], {
    duration: 260,
    easing: 'ease-in',
  });
  a1.onfinish = () => {
    apply();
    const a2 = b.animate([{ transform: 'perspective(900px) rotateY(-90deg)' }, { transform: 'perspective(900px) rotateY(0deg)' }], {
      duration: 320,
      easing: 'ease-out',
    });
    a2.onfinish = () => done?.();
  };
}

export type Pt = { x: number; y: number }; // tahta üzerinde yüzde olarak kare merkezi

/**
 * Kural dışı hamle animasyonu: taş tahtanın üstünde ayrı bir resim olarak oynar.
 * - teleport: taş büyüyüp havalanır, kaybolur, hedefte yukarıdan düşer
 * - spawn: hedefte ışıltıyla yoktan büyür
 * - wrongColor: taş renk değiştirerek zıplaya zıplaya gider
 * - selfCapture: yenen kendi taşı dönerek küçülür
 * Bittiğinde done() çağrılır. Ekranı bekletmez.
 */
export function pieceFx(kind: 'teleport' | 'spawn' | 'wrongColor' | 'selfCapture', img: string, from: Pt | null, to: Pt, capImg?: string, done?: () => void) {
  const w = wrap();
  const mk = (src: string, p: Pt) => {
    const el = document.createElement('img');
    el.src = src;
    el.className = 'fx-piece';
    el.style.left = `${p.x}%`;
    el.style.top = `${p.y}%`;
    w.appendChild(el);
    return el;
  };
  const anims: Animation[] = [];
  if (capImg && kind === 'selfCapture') {
    const c = mk(capImg, to);
    anims.push(c.animate([{ transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(0) rotate(540deg)', opacity: 0 }], { duration: 700, easing: 'ease-in', fill: 'forwards' }));
  }
  if (kind === 'spawn' || !from) {
    const el = mk(img, to);
    layer('fx-spark', '', 900).style.cssText = `left:${to.x}%;top:${to.y}%`;
    anims.push(el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0) rotate(-200deg)', opacity: 0, filter: 'brightness(3)' },
        { transform: 'translate(-50%,-50%) scale(1.5) rotate(20deg)', opacity: 1, filter: 'brightness(2)', offset: 0.6 },
        { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, filter: 'none' },
      ],
      { duration: 900, easing: 'ease-out', fill: 'forwards' },
    ));
  } else if (kind === 'teleport') {
    const a = mk(img, from);
    anims.push(a.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, filter: 'none' },
        { transform: 'translate(-50%,-90%) scale(1.7)', opacity: 1, filter: 'drop-shadow(0 0 10px #b05cff) brightness(1.6)', offset: 0.35 },
        { transform: 'translate(-50%,-90%) scale(0.2) rotate(180deg)', opacity: 0, filter: 'drop-shadow(0 0 16px #b05cff) brightness(3)' },
      ],
      { duration: 550, easing: 'ease-in', fill: 'forwards' },
    ));
    const b = mk(img, to);
    b.style.opacity = '0';
    anims.push(b.animate(
      [
        { transform: 'translate(-50%,-260%) scale(1.7)', opacity: 0, filter: 'drop-shadow(0 0 16px #b05cff) brightness(3)' },
        { transform: 'translate(-50%,-50%) scale(1.25, 0.8)', opacity: 1, filter: 'drop-shadow(0 0 8px #b05cff)', offset: 0.75 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, filter: 'none' },
      ],
      { duration: 500, delay: 450, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' },
    ));
    setTimeout(() => (layer('fx-spark', '', 900).style.cssText = `left:${to.x}%;top:${to.y}%`), 820);
  } else {
    // wrongColor / selfCapture: kavis çizerek zıplar
    const el = mk(img, from);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const at = (t: number, lift: number, s: number, extra = '') =>
      `translate(-50%,-50%) translate(${dx * t * 8}%, calc(${dy * t * 8}% - ${lift}px)) scale(${s}) ${extra}`;
    anims.push(el.animate(
      [
        { transform: at(0, 0, 1), filter: 'none' },
        { transform: at(0.25, 40, 1.45, 'rotate(-15deg)'), filter: kind === 'wrongColor' ? 'invert(1) hue-rotate(180deg)' : 'none', offset: 0.3 },
        { transform: at(0.6, 30, 1.45, 'rotate(15deg)'), filter: 'none', offset: 0.6 },
        { transform: at(1, 0, 1.2, 'scale(1.1,.8)'), filter: kind === 'wrongColor' ? 'invert(1) hue-rotate(180deg)' : 'none', offset: 0.85 },
        { transform: at(1, 0, 1), filter: 'none' },
      ],
      { duration: 900, easing: 'ease-in-out', fill: 'forwards' },
    ));
  }
  Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {
    w.querySelectorAll('.fx-piece').forEach((e) => e.remove());
    done?.();
  });
}
