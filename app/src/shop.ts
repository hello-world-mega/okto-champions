// Mağaza, reklamlar ve oyuncu hakları.
// - Reklamlar: Google AdMob (@capacitor-community/admob)
// - Satın almalar: Google Play Billing (@capgo/native-purchases)
// Tarayıcıda (test için) reklamlar ekranda taklit edilir; satın alma sadece telefonda çalışır.
import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { T } from './i18n';

// ---- AYARLAR: AdMob hesabı açılınca bunlar gerçek kimliklerle değiştirilecek ----
// Şimdilik Google'ın herkese açık TEST reklam kimlikleri kullanılıyor (para kazandırmaz).
export const ADS = {
  testing: true,
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};

export const FREE_DAILY = 10;
export const GIFT_UNDOS = 3;
export const GIFT_TIPS = 3;

/** Geliştirici sürümü (test APK'sı): her şey açık ve sınırsız. Mağaza sürümünde kapalıdır. */
export const DEV = import.meta.env.VITE_DEV_UNLOCK === '1';

export type ProductId = 'switch_model' | 'tips_15' | 'tips_50' | 'remove_ads' | 'undo_15' | 'undo_50' | 'unlimited' | 'tour_16' | 'themes' | 'okto_outfits' | 'premium' | 'bot_workshop';

export interface Product {
  id: ProductId;
  title: string; // Türkçe (T ile çevrilir)
  desc: string;
  usd: string; // telefon fiyatı getiremezse gösterilir
  consumable: boolean;
  undos?: number;
  tips?: number;
}

export const PRODUCTS: Product[] = [
  { id: 'premium', title: 'Premium', desc: "Hepsi bir arada: reklamsız, sınırsız maç, 16 kişilik turnuva, model değiştirme, Bot Atölyesi, tüm görünümler, 30 geri alma ve 30 Okto'nun tavsiyesi.", usd: '$5.99', consumable: false, undos: 30, tips: 30 },
  { id: 'remove_ads', title: 'Reklamları kaldır', desc: 'Maç ve turnuva başındaki reklamlar bir daha çıkmaz.', usd: '$2.99', consumable: false },
  { id: 'unlimited', title: 'Sınırsız maç', desc: 'Günlük 10 maç sınırı kalkar.', usd: '$2.99', consumable: false },
  { id: 'switch_model', title: 'Maç içinde model değiştirme', desc: 'Maç sürerken yapay zekâ oyuncuyu başka bir modelle değiştir.', usd: '$1.99', consumable: false },
  { id: 'tips_15', title: "15 Okto'nun tavsiyesi", desc: 'Sıra sendeyken Okto, Stockfish ile en iyi hamleyi bulup tahtada okla gösterir.', usd: '$0.99', consumable: true, tips: 15 },
  { id: 'tips_50', title: "50 Okto'nun tavsiyesi", desc: 'Sıra sendeyken Okto, Stockfish ile en iyi hamleyi bulup tahtada okla gösterir.', usd: '$1.99', consumable: true, tips: 50 },
  { id: 'bot_workshop', title: 'Bot Atölyesi', desc: 'Sınırsız özel bot, bütün eğilimler, botuna kendi sözlerini yazma ve ekstra görünümler.', usd: '$1.49', consumable: false },
  { id: 'tour_16', title: '16 kişilik turnuva', desc: '16 oyunculu dev turnuvalar kurabilirsin.', usd: '$1.99', consumable: false },
  { id: 'undo_15', title: '15 hamle geri alma', desc: 'Bota ya da yapay zekâya karşı hatalı hamleni geri al.', usd: '$0.99', consumable: true, undos: 15 },
  { id: 'undo_50', title: '50 hamle geri alma', desc: 'Bota ya da yapay zekâya karşı hatalı hamleni geri al.', usd: '$1.99', consumable: true, undos: 50 },
  { id: 'themes', title: 'Tahta temaları', desc: 'Okyanus, Orman ve Gece tahtaları.', usd: '$0.99', consumable: false },
  { id: 'okto_outfits', title: 'Okto kıyafetleri', desc: "Okto'ya taç, sihirbaz şapkası ve parti şapkası.", usd: '$1.99', consumable: false },
];

const PREMIUM_COVERS: ProductId[] = ['remove_ads', 'unlimited', 'tour_16', 'themes', 'okto_outfits', 'switch_model', 'bot_workshop'];

// ---- Kayıt ----
interface State {
  owned: ProductId[];
  undos: number;
  gift: boolean;
  day: string;
  used: number;
  theme: string;
  outfit: string;
  games?: number; // şimdiye kadar başlatılan maç/turnuva
  tips?: number;
  giftTips?: boolean;
  traits?: string[]; // reklamla açılan bot eğilimleri
}
const LS = 'aichess.shop';
const today = () => new Date().toISOString().slice(0, 10);
let st: State = (() => {
  try {
    return { owned: [], undos: 0, gift: false, day: today(), used: 0, theme: 'classic', outfit: 'none', ...JSON.parse(localStorage.getItem(LS) || '{}') };
  } catch {
    return { owned: [], undos: 0, gift: false, day: today(), used: 0, theme: 'classic', outfit: 'none' };
  }
})();
const save = () => localStorage.setItem(LS, JSON.stringify(st));
if (!st.gift) {
  st.undos += GIFT_UNDOS;
  st.gift = true;
  save();
}
if (!st.giftTips) {
  st.tips = (st.tips ?? 0) + GIFT_TIPS;
  st.giftTips = true;
  save();
}

export const has = (id: ProductId) => DEV || st.owned.includes(id) || (st.owned.includes('premium') && PREMIUM_COVERS.includes(id));
export const undosLeft = () => (DEV ? 999 : st.undos);
export const tipsLeft = () => (DEV ? 999 : st.tips ?? 0);
export function useTip(): boolean {
  if (DEV) return true;
  if ((st.tips ?? 0) <= 0) return false;
  st.tips = (st.tips ?? 0) - 1;
  save();
  return true;
}
export function addTips(n: number) {
  st.tips = (st.tips ?? 0) + n;
  save();
}

function rollDay() {
  if (st.day !== today()) {
    st.day = today();
    st.used = 0;
    save();
  }
}
/** Bugün kalan ücretsiz hak (sınırsız ise Infinity) */
export function creditsLeft(): number {
  if (has('unlimited')) return Infinity;
  rollDay();
  return Math.max(0, FREE_DAILY - st.used);
}
/** Bir hak kullanır. Hak yoksa false döner. */
export function useCredit(): boolean {
  if (has('unlimited')) return true;
  rollDay();
  if (st.used >= FREE_DAILY) return false;
  st.used++;
  save();
  return true;
}
// ---- Özel botlar ----
export const FREE_BOTS = 1;
/** Reklam izleyerek kalıcı açılmış eğilim mi? */
export const traitUnlocked = (id: string) => has('bot_workshop') || (st.traits ?? []).includes(id);
export function unlockTrait(id: string) {
  st.traits = [...new Set([...(st.traits ?? []), id])];
  save();
}

export function useUndo(): boolean {
  if (DEV) return true;
  if (st.undos <= 0) return false;
  st.undos--;
  save();
  return true;
}
export function addUndos(n: number) {
  st.undos += n;
  save();
}

// ---- Görünüm ----
export const THEMES: { id: string; name: string; light: string; dark: string; paid: boolean }[] = [
  { id: 'classic', name: 'Klasik', light: '#f0d9b5', dark: '#b58863', paid: false },
  { id: 'ocean', name: 'Okyanus', light: '#dbe9f4', dark: '#4f7fa8', paid: true },
  { id: 'forest', name: 'Orman', light: '#e9edcc', dark: '#6f9a4f', paid: true },
  { id: 'night', name: 'Gece', light: '#9c8fc7', dark: '#4b3d82', paid: true },
];
export const OUTFITS: { id: string; name: string; paid: boolean }[] = [
  { id: 'none', name: 'Kıyafetsiz', paid: false },
  { id: 'crown', name: 'Taç', paid: true },
  { id: 'wizard', name: 'Sihirbaz şapkası', paid: true },
  { id: 'party', name: 'Parti şapkası', paid: true },
];
export const currentTheme = () => (THEMES.find((t) => t.id === st.theme && (!t.paid || has('themes'))) ?? THEMES[0]);
export const currentOutfit = () => (OUTFITS.find((o) => o.id === st.outfit && (!o.paid || has('okto_outfits'))) ?? OUTFITS[0]).id;
export function setTheme(id: string) {
  st.theme = id;
  save();
}
export function setOutfit(id: string) {
  st.outfit = id;
  save();
}

// ---- Reklamlar ----
const native = Capacitor.isNativePlatform();
let adsReady: Promise<void> | null = null;

export function initAds(): Promise<void> {
  if (adsReady) return adsReady;
  adsReady = (async () => {
    if (!native) return;
    try {
      await AdMob.initialize({ initializeForTesting: ADS.testing });
      // Avrupa (GDPR) için izin penceresi: gerekiyorsa gösterilir
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
    } catch (e) {
      console.warn('AdMob başlatılamadı', e);
    }
  })();
  return adsReady;
}

/** Avrupa gibi bölgelerde reklam izni sonradan değiştirilebilir olmalı */
export async function consentNeeded(): Promise<boolean> {
  if (!native) return false;
  try {
    return (await AdMob.requestConsentInfo()).privacyOptionsRequirementStatus === 'REQUIRED';
  } catch {
    return false;
  }
}
export const openConsent = () => AdMob.showPrivacyOptionsForm().catch(() => {});

const withTimeout = <V>(p: Promise<V>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/** Tarayıcıda test için sahte reklam */
function fakeAd(kind: 'interstitial' | 'rewarded'): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'fake-ad';
    el.innerHTML = `<div><b>${kind === 'rewarded' ? T('Ödüllü reklam') : T('Reklam')}</b><small>(test)</small></div>`;
    document.body.appendChild(el);
    setTimeout(() => {
      el.remove();
      resolve(true);
    }, 1200);
  });
}

/** Maç ya da turnuva başında tam ekran reklam. Reklamsız pakette ya da hata olursa sessizce geçer. */
export async function showInterstitial(): Promise<void> {
  if (has('remove_ads')) return;
  // İlk 3 maçta reklam yok (oyuncu önce oyunu tanısın), banner reklam hiç yok
  st.games = (st.games ?? 0) + 1;
  save();
  if (st.games <= 3) return;
  // Sonrasında iki maçta bir reklam
  if (st.games % 2 === 1) return;
  if (!native) {
    if (localStorage.getItem('aichess.fakeAds')) await fakeAd('interstitial');
    return;
  }
  try {
    await initAds();
    await withTimeout(AdMob.prepareInterstitial({ adId: ADS.interstitial, isTesting: ADS.testing }), 6000);
    await AdMob.showInterstitial();
  } catch (e) {
    console.warn('Reklam gösterilemedi', e);
  }
}

/** Ödüllü reklam. Sonuna kadar izlenirse true döner. */
export async function showRewarded(): Promise<boolean> {
  if (!native) return fakeAd('rewarded');
  try {
    await initAds();
    await withTimeout(AdMob.prepareRewardVideoAd({ adId: ADS.rewarded, isTesting: ADS.testing }), 10000);
    const r = await AdMob.showRewardVideoAd();
    return !!r && r.amount > 0;
  } catch (e) {
    console.warn('Ödüllü reklam gösterilemedi', e);
    return false;
  }
}

// ---- Satın alma ----
const prices: Partial<Record<ProductId, string>> = {};

export async function loadPrices(): Promise<void> {
  if (!native) return;
  try {
    const { products } = await NativePurchases.getProducts({ productIdentifiers: PRODUCTS.map((p) => p.id), productType: PURCHASE_TYPE.INAPP });
    for (const p of products) prices[p.identifier as ProductId] = p.priceString;
  } catch (e) {
    console.warn('Fiyatlar alınamadı', e);
  }
}
export const priceOf = (p: Product) => prices[p.id] ?? p.usd;

function grant(p: Product) {
  if (p.consumable) {
    st.undos += p.undos ?? 0;
    st.tips = (st.tips ?? 0) + (p.tips ?? 0);
  } else if (!st.owned.includes(p.id)) {
    st.owned.push(p.id);
    // Premium'un 30 geri alması ve 30 tavsiyesi
    if (p.undos) st.undos += p.undos;
    if (p.tips) st.tips = (st.tips ?? 0) + p.tips;
  }
  save();
}

/** Satın alır. Başarılıysa true, vazgeçilirse ya da hata olursa hata mesajıyla false. */
export async function buy(id: ProductId): Promise<true | string> {
  const p = PRODUCTS.find((x) => x.id === id)!;
  if (!native) {
    // Sadece geliştirici testi için: tarayıcıda sahte satın alma
    if (localStorage.getItem('aichess.fakeStore')) {
      grant(p);
      return true;
    }
    return T('Satın alma sadece telefondaki uygulamada çalışır.');
  }
  try {
    await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, isConsumable: p.consumable });
    grant(p);
    return true;
  } catch (e) {
    const m = String((e as Error)?.message || e);
    if (/cancel/i.test(m)) return T('Satın alma iptal edildi.');
    return T('Satın alma yapılamadı: {e}', { e: m.slice(0, 80) });
  }
}

/** Daha önce alınmış kalıcı paketleri geri yükler (telefon değişince ya da yeniden kurulunca). */
export async function restore(): Promise<string> {
  if (!native) return T('Satın alma sadece telefondaki uygulamada çalışır.');
  try {
    await NativePurchases.restorePurchases().catch(() => {});
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
    let n = 0;
    for (const t of purchases) {
      const p = PRODUCTS.find((x) => x.id === t.productIdentifier);
      if (p && !p.consumable && !st.owned.includes(p.id)) {
        st.owned.push(p.id);
        n++;
      }
    }
    save();
    return T('{n} paket geri yüklendi.', { n });
  } catch (e) {
    return T('Geri yükleme yapılamadı: {e}', { e: String((e as Error)?.message || e).slice(0, 80) });
  }
}
