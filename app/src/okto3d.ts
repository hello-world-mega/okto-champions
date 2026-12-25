// 3D Okto: kodla kurulmuş üç boyutlu model (three.js).
// Sadece menüde ve maç başındaki giriş animasyonunda kullanılır; oyun sırasında 2D Okto kalır (hız için).
import * as THREE from 'three';

export type Anim = 'idle' | 'wave' | 'enter';

interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  eyes: THREE.Mesh[];
  mouth: THREE.Mesh;
  arms: { pivot: THREE.Group; seg: THREE.Group[]; side: number; phase: number }[];
  bulb?: THREE.Mesh;
  cheeks: THREE.Mesh[];
}

const PURPLE = 0x9a6cf5;

function buildOkto(outfit: string): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mat = new THREE.MeshPhysicalMaterial({ color: PURPLE, roughness: 0.35, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1036, roughness: 0.2, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x2ee6d6, emissive: 0x2ee6d6, emissiveIntensity: 1.6 });

  // Kafa (hafif basık küre)
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  head.scale.set(1.15, 1, 1);
  body.add(head);
  // Vizör
  const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.75, 8, 24), dark);
  visor.rotation.z = Math.PI / 2;
  visor.position.set(0, 0.05, 0.86);
  visor.scale.set(1, 1, 0.45);
  body.add(visor);
  // Gözler
  const eyes = [-0.27, 0.27].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), glow);
    e.position.set(x, 0.05, 1.0);
    e.scale.set(1, 1, 0.5);
    body.add(e);
    return e;
  });
  // Ağız
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 12), dark);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.36, 0.93);
  body.add(mouth);
  // Yanaklar
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff7ab6, transparent: true, opacity: 0.0, emissive: 0xff4d8d, emissiveIntensity: 0.4 });
  const cheeks = [-0.55, 0.55].map((x) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), cheekMat);
    c.position.set(x, -0.25, 0.83);
    c.scale.set(1, 0.7, 0.3);
    body.add(c);
    return c;
  });
  // Kulak cıvataları
  for (const x of [-1.15, 1.15]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x5a35b8, roughness: 0.4 }));
    b.rotation.z = Math.PI / 2;
    b.position.set(x, 0, 0);
    body.add(b);
  }
  // Anten ya da şapka
  let bulb: THREE.Mesh | undefined;
  if (outfit === 'none') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0xcbb3ff }));
    stick.position.y = 1.15;
    body.add(stick);
    bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glow.clone());
    bulb.position.y = 1.38;
    body.add(bulb);
  } else if (outfit === 'crown') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.9, roughness: 0.25 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.25, 32, 1, true), gold);
    band.position.y = 0.95;
    body.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), gold);
      spike.position.set(Math.sin(a) * 0.55, 1.2, Math.cos(a) * 0.55);
      body.add(spike);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2ee6d6 : 0xff4d6d, emissive: i % 2 ? 0x0a5f58 : 0x5f0a1a }));
      gem.position.set(Math.sin(a) * 0.6, 0.95, Math.cos(a) * 0.6);
      body.add(gem);
    }
  } else if (outfit === 'wizard') {
    const blue = new THREE.MeshStandardMaterial({ color: 0x3b4fd6, roughness: 0.6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.06, 40), blue);
    brim.position.y = 0.88;
    body.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 32), blue);
    cone.position.set(0.05, 1.6, 0);
    cone.rotation.z = -0.18;
    body.add(cone);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0xf5c542, emissiveIntensity: 0.8 }));
    star.position.set(-0.05, 1.45, 0.45);
    body.add(star);
  } else if (outfit === 'party') {
    const pink = new THREE.MeshStandardMaterial({ color: 0xff7ab6, roughness: 0.5 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 32), pink);
    cone.position.y = 1.35;
    body.add(cone);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.9 }));
    pom.position.y = 1.9;
    body.add(pom);
  }

  // Kollar: her biri eklemli küçük kürelerden oluşan bir zincir (kıvrılabilsin diye)
  const armMat = new THREE.MeshPhysicalMaterial({ color: 0x7a4fe0, roughness: 0.4, clearcoat: 0.4 });
  const tipMat = glow;
  const arms: Rig['arms'] = [];
  const spots = [
    [-0.75, -0.55, 0.2, -1],
    [-0.3, -0.8, 0.35, -1],
    [0.3, -0.8, 0.35, 1],
    [0.75, -0.55, 0.2, 1],
  ];
  spots.forEach(([x, y, z, side], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    body.add(pivot);
    const seg: THREE.Group[] = [];
    let parent: THREE.Object3D = pivot;
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group();
      g.position.y = k === 0 ? 0 : -0.2;
      const r = 0.15 - k * 0.018;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), k === 5 ? tipMat : armMat);
      g.add(ball);
      parent.add(g);
      seg.push(g);
      parent = g;
    }
    arms.push({ pivot, seg, side, phase: i * 0.9 });
  });
  root.add(body);
  return { root, body, eyes, mouth, arms, bulb, cheeks };
}

/** Bir kutunun içine 3D Okto çizer. Dönen fonksiyonlar animasyonu değiştirir ve temizler. */
export function mountOkto3D(el: HTMLElement, outfit = 'none', start: Anim = 'enter') {
  const w = el.clientWidth || 160;
  const h = el.clientHeight || 160;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, w / h, 0.1, 50);
  cam.position.set(0, 0.1, 7.2);
  scene.add(new THREE.HemisphereLight(0xd9ccff, 0x1a1036, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x2ee6d6, 1.6);
  rim.position.set(-3, 1, -2);
  scene.add(rim);
  const rig = buildOkto(outfit);
  rig.root.position.y = 0.35;
  scene.add(rig.root);

  let anim: Anim = start;
  let t0 = performance.now();
  let raf = 0;
  let talking = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const t = (now - t0) / 1000;
    const T = now / 1000;
    // Temel duruş: hafif süzülme ve sallanma
    let y = 0.35 + Math.sin(T * 2) * 0.08;
    let rotY = Math.sin(T * 0.7) * 0.25;
    let scale = 1;
    if (anim === 'enter') {
      // Aşağıdan fırlayıp dönerek yerine oturur
      const p = Math.min(1, t / 1.1);
      const e = 1 - Math.pow(1 - p, 3);
      y = -4 + e * 4.35 + Math.sin(p * Math.PI) * 0.6;
      rotY = (1 - e) * Math.PI * 2;
      scale = 0.5 + e * 0.5;
      if (p >= 1) setAnim('wave');
    }
    rig.root.position.y = y;
    rig.root.rotation.y = rotY;
    rig.root.scale.setScalar(scale);
    // Göz kırpma
    const blink = (T % 4) > 3.85 ? 0.15 : 1;
    rig.eyes.forEach((e) => (e.scale.y = blink));
    if (rig.bulb) (rig.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 1 + Math.sin(T * 4) * 0.7;
    // Konuşma: ağız açılıp kapanır
    const tk = talking > now;
    rig.mouth.scale.set(1, tk ? 1 + Math.abs(Math.sin(T * 14)) * 2.2 : 1, 1);
    // Kollar: dalgalanma; el sallarken sağ dış kol yukarı kalkar
    rig.arms.forEach((a, i) => {
      const waving = anim === 'wave' && i === 3 && t < 2.6;
      a.pivot.rotation.z = waving ? 2.3 + Math.sin(t * 9) * 0.35 : a.side * (0.25 + Math.sin(T * 2.2 + a.phase) * 0.15);
      a.pivot.rotation.x = 0.25 + Math.sin(T * 1.7 + a.phase) * 0.12;
      a.seg.forEach((s, k) => {
        if (k === 0) return;
        s.rotation.z = (waving ? 0.15 : a.side * 0.18) + Math.sin(T * 3 + a.phase + k * 0.6) * (waving ? 0.25 : 0.12);
      });
    });
    const cheekOn = anim === 'wave' && t < 2.6;
    rig.cheeks.forEach((c) => ((c.material as THREE.MeshStandardMaterial).opacity = cheekOn ? 0.85 : 0));
    if (anim === 'wave' && t > 2.6) setAnim('idle');
    renderer.render(scene, cam);
  };
  const setAnim = (a: Anim) => {
    anim = a;
    t0 = performance.now();
    if (a === 'wave' || a === 'enter') talking = performance.now() + 1600;
  };
  raf = requestAnimationFrame(loop);
  // Görünmüyorsa çizimi durdur (pil için)
  const vis = () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else raf = requestAnimationFrame(loop);
  };
  document.addEventListener('visibilitychange', vis);
  return {
    play: setAnim,
    talk: (ms = 1500) => (talking = performance.now() + ms),
    dispose: () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', vis);
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      renderer.domElement.remove();
    },
  };
}

/** WebGL yoksa (çok eski telefon) 2D Okto kullanılır */
export function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
