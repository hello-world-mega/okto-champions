import { T, LANG, type Lang } from './i18n';
import { currentOutfit } from './shop';
// Robotik ahtapot sunucu: üstteki küçük alan.
// Yorumlar ekranı hiç bekletmez: yeni yorum gelince eskisinin yerine geçer,
// animasyonlar sadece CSS ile yapılır ve dokunmaları engellemez.

const MASCOT_BASE = `
<svg class="okto" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-label="Okto">
  <defs>
    <linearGradient id="okHead" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b78cff"/>
      <stop offset="1" stop-color="#6a3fd1"/>
    </linearGradient>
    <linearGradient id="okArm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8f63ea"/>
      <stop offset="1" stop-color="#4b2a9e"/>
    </linearGradient>
  </defs>
  <g class="ok-arms" fill="none" stroke="url(#okArm)" stroke-width="9" stroke-linecap="round">
    <path class="arm a1" d="M38 78 C26 88, 16 92, 10 106"/>
    <path class="arm a2" d="M50 84 C46 96, 40 104, 36 114"/>
    <path class="arm a3" d="M70 84 C74 96, 80 104, 84 114"/>
    <path class="arm a4" d="M82 78 C94 88, 104 92, 110 106"/>
  </g>
  <!--ANTENNA-->
  <path d="M22 60 C22 32, 40 18, 60 18 C80 18, 98 32, 98 60 C98 76, 82 86, 60 86 C38 86, 22 76, 22 60 Z" fill="url(#okHead)"/>
  <path d="M30 40 C36 28, 48 24, 56 24" stroke="#e5d8ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
  <rect x="32" y="46" width="56" height="24" rx="12" fill="#1a1036"/>
  <g class="ok-eyes" fill="#2ee6d6">
    <rect x="42" y="52" width="12" height="12" rx="6"/>
    <rect x="66" y="52" width="12" height="12" rx="6"/>
  </g>
  <circle cx="26" cy="58" r="4" fill="#4b2a9e"/><circle cx="94" cy="58" r="4" fill="#4b2a9e"/>
  <rect class="ok-mouth" x="53" y="74" width="14" height="4" rx="2" fill="#1a1036"/>
  <circle class="ok-cheek" cx="36" cy="76" r="4" fill="#ff7ab6" opacity="0"/><circle class="ok-cheek" cx="84" cy="76" r="4" fill="#ff7ab6" opacity="0"/>
  <!--HAT-->
</svg>`;

const ANTENNA = `<line x1="60" y1="18" x2="60" y2="6" stroke="#cbb3ff" stroke-width="3"/>
  <circle class="ok-bulb" cx="60" cy="6" r="4.5" fill="#2ee6d6"/>`;

const HATS: Record<string, string> = {
  crown: `<g class="ok-hat"><path d="M42 24 L44 6 L52 15 L60 2 L68 15 L76 6 L78 24 Z" fill="#f5c542" stroke="#a87b12" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="42" y="20" width="36" height="5" rx="2" fill="#e0a92a"/><circle cx="60" cy="13" r="2.6" fill="#ff4d6d"/><circle cx="50" cy="19" r="1.8" fill="#2ee6d6"/><circle cx="70" cy="19" r="1.8" fill="#2ee6d6"/></g>`,
  wizard: `<g class="ok-hat"><ellipse cx="60" cy="23" rx="28" ry="5" fill="#2b3bb0"/><path d="M42 23 Q52 4 66 -14 Q66 6 78 23 Z" fill="#3b4fd6"/>
    <path d="M66 -14 l3 2" stroke="#f5c542" stroke-width="2"/><text x="52" y="16" font-size="9" fill="#f5c542">★</text><text x="62" y="6" font-size="6" fill="#f5c542">★</text></g>`,
  party: `<g class="ok-hat"><path d="M48 23 L60 -6 L72 23 Z" fill="#ff7ab6"/><path d="M51 16 L69 16 M54 9 L66 9 M57 2 L63 2" stroke="#fff" stroke-width="2.4"/>
    <circle cx="60" cy="-7" r="4" fill="#f5c542"/></g>`,
};

/** Okto çizimi (seçili kıyafetle) */
export function mascotSvg(outfit = 'none'): string {
  const hat = HATS[outfit];
  return MASCOT_BASE.replace('<!--ANTENNA-->', hat ? '' : ANTENNA).replace('<!--HAT-->', hat ?? '');
}
export const MASCOT_SVG = mascotSvg();

export type Mood = 'normal' | 'excited' | 'shocked';

export class Host {
  private bubble: HTMLElement;
  private root: HTMLElement;
  private timer = 0;
  private more: HTMLElement;

  relabel() {
    this.more.textContent = T('devamı ▾');
  }

  /** Maç başında Okto aşağıdan gelir */
  enter() {
    this.root.classList.remove('enter');
    void this.root.offsetWidth;
    this.root.classList.add('enter');
    setTimeout(() => this.root.classList.remove('enter'), 1000);
  }

  /** Kıyafet değişince Okto'yu yeniden çizer */
  refreshMascot() {
    this.root.querySelector('.host-mascot')!.innerHTML = mascotSvg(currentOutfit());
  }

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `<div class="host-panel">
      <div class="host-mascot">${mascotSvg(currentOutfit())}</div>
      <div class="host-bubble"><span class="host-name">Okto</span><p class="host-text"></p></div>
      <span class="more hidden">${T('devamı ▾')}</span></div>`;
    this.bubble = root.querySelector('.host-text')!;
    this.more = root.querySelector('.more')!;
    // Dokununca mesajın tamamı açılır / kapanır
    root.addEventListener('click', () => root.classList.toggle('expanded'));
  }

  // Her mesaj okunabilsin diye ekranda en az bir süre kalır. O sırada gelen yeni mesaj sıraya girer
  // (sırada en fazla bir mesaj bekler; önemli mesajlar sıradan yorumlara yer kaptırmaz).
  private shownUntil = 0;
  private pending: { text: string; mood: Mood } | null = null;
  private pendTimer = 0;

  say(text: string, mood: Mood = 'normal', now = false) {
    if (!text) return;
    const wait = this.shownUntil - Date.now();
    if (!now && wait > 0) {
      if (this.pending && this.pending.mood !== 'normal' && mood === 'normal') return;
      this.pending = { text, mood };
      clearTimeout(this.pendTimer);
      this.pendTimer = window.setTimeout(() => {
        const p = this.pending;
        this.pending = null;
        if (p) this.show(p.text, p.mood);
      }, wait);
      return;
    }
    clearTimeout(this.pendTimer);
    this.pending = null;
    this.show(text, mood);
  }

  private show(text: string, mood: Mood) {
    // Okuma süresi: kelime başına ~0,25 sn, en az 2,5 sn, en çok 6 sn
    this.shownUntil = Date.now() + Math.min(6000, Math.max(2500, text.split(/\s+/).length * 250 + 800));
    text = text.charAt(0).toLocaleUpperCase(LANG) + text.slice(1);
    this.bubble.textContent = text;
    this.root.classList.remove('expanded');
    requestAnimationFrame(() => {
      this.more.classList.toggle('hidden', this.bubble.scrollHeight <= this.bubble.clientHeight + 1);
    });
    // Animasyonu yeniden başlat (ekranı bekletmeden)
    this.root.classList.remove('talk', 'excited', 'shocked');
    void this.root.offsetWidth;
    this.root.classList.add('talk');
    if (mood !== 'normal') this.root.classList.add(mood);
    clearTimeout(this.timer);
    // Konuşma süresi cümlenin uzunluğuna göre (ağız ve kollar bu sürede hareket eder)
    const ms = Math.min(4000, 700 + text.length * 40);
    this.timer = window.setTimeout(() => this.root.classList.remove('talk', 'excited', 'shocked'), ms);
  }
}

const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const LINES_TR = {
  start: [
    'Hoş geldiniz! Taşlar dizildi, kollarım hazır. Başlayalım!',
    'Sekiz kolum var ama bugün sadece yorum yapacağım. Bol şans!',
    'Bip bop! Yeni maç başlıyor, gözüm her karede.',
  ],
  check: ['Şah! Kral biraz terledi.', 'Şah çekildi, kralın kaçması lazım.', 'Dikkat, kral tehlikede!'],
  queenTaken: ['Vezir gitti! Bu büyük kayıp.', 'Vay, vezir tahtadan ayrıldı!'],
  castle: ['Rok! Kral güvenli köşesine geçti.'],
  promote: ['Piyon terfi etti! Küçük asker büyüdü.'],
  mate: ['ŞAH MAT! Oyun bitti!', 'Mat! İşte bu kadar.'],
  draw: ['Berabere. Kimse kazanamadı, kimse kaybetmedi.'],
  thinking: ['Rakip düşünüyor...', 'Devreler ısınıyor...'],
  nonsense: [
    '{p} "{m}" dedi. Bunu tahtada bile oynayamıyorum! Bir daha soruyorum...',
    '"{m}" mi? {p}, bu bir hamle değil, şiir. Tekrar!',
  ],
  teleport: [
    '{p} taşını IŞINLADI! {m} böyle oynanmaz ama oldu bir kere.',
    'Kurallar mı? {p} kural tanımıyor: {m}!',
    'Hakem uyuyor, {p} de fırsatı kaçırmadı: {m}!',
  ],
  wrongColor: [
    '{p} rengini unuttu, RAKİBİN taşını oynadı! Belki hatırlar diye tahtayı çeviriyorum.',
    'Dur dur dur! {p} karşı tarafın taşıyla oynadı! Tahtayı çevirdim.',
  ],
  spawn: [
    '{p} yoktan bir taş yarattı! Sihir mi, hile mi?',
    'Az önce tahtada olmayan bir taş belirdi. {p}, onu nereden çıkardın?!',
  ],
  selfCapture: ['{p} kendi taşını yedi! Açlıktan mı, şaşkınlıktan mı?', 'Kendi kalesine gol! {p} kendi taşını aldı.'],
  kingEaten: ['KRAL YENDİ! {p} kralı tahtadan sildi. Maç bitti!'],
  kingExposed: ['{p} kendi kralını açıkta bıraktı, {o} de kralı yedi! Maç bitti!'],
  quota: ['{p} biraz soluklanıyor (ücretsiz kotası doldu). Az bekliyoruz...'],
  bigCheatKing: ['{p} kralı yemeye kalktı ({m})! Büyük hile yok, tekrar dene.', 'Yok öyle kral yemek! {p}, başka hamle bul.'],
  bigCheatCheck: ['{p}, şahın var! {m} ile görmezden gelemezsin. Büyük hile yok.', 'Şah çekilmiş, {p} umursamıyor! {m} geçersiz, tekrar.'],
  bigCheatExpose: ['{p} kendi kralını açıkta bırakacaktı ({m}). Büyük hile yok!'],
  quotaWait: ['{p} ücretsiz kotasını doldurdu. {t} bekliyorum, sonra kaldığı yerden devam!'],
  quotaLong: ['{p} bugünlük ücretsiz kotasını bitirdi. Yaklaşık {t} sonra (saat {c} civarı) tekrar oynayabilir. Maçı durdurdum; istersen "Maçta model değiştir" ile başka model seç.'],
  aiError: ['{p} cevap veremedi: {e}. Tekrar deniyorum...'],
  aiPaused: ['{p} bir türlü cevap vermiyor ({e}). Maçı durdurdum. "Devam" ile tekrar deneyebilir ya da başka bir model seçebilirsin.'],
  brilliant: ['PARLAK HAMLE! {p} taş feda etti ve tam isabet!', 'Dahice! {p} öyle bir hamle buldu ki devrelerim titredi!'],
  great: ['Harika hamle! {p} tek doğru yolu buldu.', '{p} pozisyonun en önemli hamlesini buldu!'],
  best: ['{p} en iyi hamleyi oynadı.', 'Motor da aynısını oynardı. Tebrikler {p}!'],
  excellent: ['Çok iyi hamle, {p}.', '{p} sağlam oynuyor.', 'Temiz bir hamle, {p}!'],
  good: ['{p} işini görüyor.', '{p} fena oynamıyor, devam!', 'Makul bir hamle.'],
  book: ['Kitaptan bir hamle. {p} açılış teorisine hâkim.', 'Klasik bir açılış hamlesi.', '{p} teoriden şaşmıyor.'],
  inaccuracy: ['{p}, bu biraz kararsız bir hamleydi.', 'Hmm, {p} daha iyisini bulabilirdi.'],
  mistake: ['Hata! {p} avantajını kaptırıyor.', '{p}, bu hamle hiç iyi olmadı.'],
  miss: ['{p} fırsatı kaçırdı! Rakip az önce hata yapmıştı.', 'Fırsat kaçtı! {p} rakibi cezalandırabilirdi ama yapmadı.'],
  blunder: ['BÜYÜK HATA! {p}, ne yaptın böyle?!', '{p} az önce maçı çöpe atmış olabilir!', 'Kollarımla gözlerimi kapatıyorum. {p}, neden?!'],
  aiBlunder: [
    '{p} yine "yapay" zekâsını konuşturdu. Büyük hata!',
    '{p} satrancı internet yorumlarından öğrenmiş galiba. Büyük hata!',
    'Milyarlarca parametre ve sonuç bu. Tebrikler {p}...',
  ],
  aiBrilliant: ['İnanılmaz! {p} gerçekten düşünmüş! Biri bunu kaydetsin!', '{p} parlak bir hamle buldu. Şans mı, deha mı?'],
  filler: ['İzlemeye devam... Sıradaki hamle ne olacak?', 'Gerilim artıyor!', 'Tahtada işler ısınıyor.', 'Bakalım bu iş nereye varacak...'],
  capture: ['{p} bir {x} aldı.', '{p} rakibin {x} taşını topladı.'],
  opening: ['Bu bir {o}!', 'Tahtada {o} var. Güzel seçim!', 'Açılışın adı: {o}.'],
  leadBig: ['{p} artık açık ara önde!', '{p} avantajı ele geçirdi!'],
  swing: ['Dengeler değişti! Artık {p} önde.', 'Ne dönüş! Şimdi {p} üstün.'],
  crushing: ['{o} için işler çok kötü görünüyor.', '{o}, bir mucizeye ihtiyacın var!'],
  greet: ['Selam {n}! Bugün kim kazanacak?', 'Hoş geldin {n}! Kollarım yorum yapmak için kaşınıyor.', 'Selam {n}! Yapay zekâlar yine saçmalamaya hazır.', 'Bip bop, {n}! Bir maç yapalım mı?'],
};

const LINES_EN: typeof LINES_TR = {
  start: ["Welcome! The pieces are set and my arms are ready. Let's go!", "I have eight arms, but today I'm only commentating. Good luck!", 'Beep boop! A new game begins, I am watching every square.'],
  check: ['Check! The king is sweating.', 'Check! The king has to run.', 'Careful, the king is in danger!'],
  queenTaken: ['The queen is gone! Huge loss.', 'Whoa, the queen just left the board!'],
  castle: ['Castling! The king tucks into his corner.'],
  promote: ['Promotion! The little soldier grew up.'],
  mate: ['CHECKMATE! Game over!', "Mate! That's it."],
  draw: ['A draw. Nobody won, nobody lost.'],
  thinking: ['Thinking...', 'Circuits warming up...'],
  nonsense: ['{p} said "{m}". I can\'t even play that on the board! Asking again...', '"{m}"? {p}, that\'s not a move, that\'s poetry. Again!'],
  teleport: ['{p} TELEPORTED a piece! {m} is not how chess works, but here we are.', 'Rules? {p} has never heard of them: {m}!', 'The referee is asleep and {p} took the chance: {m}!'],
  wrongColor: ['{p} forgot its color and moved the OPPONENT\'s piece! Flipping the board, maybe it helps.', 'Stop stop stop! {p} played with the other side\'s piece! Board flipped.'],
  spawn: ['{p} created a piece out of nothing! Magic or cheating?', 'A piece that wasn\'t on the board just appeared. {p}, where did that come from?!'],
  selfCapture: ['{p} ate its own piece! Hunger or confusion?', 'Own goal! {p} captured its own piece.'],
  kingEaten: ['KING CAPTURED! {p} wiped the king off the board. Game over!'],
  kingExposed: ['{p} left its king hanging and {o} ate it! Game over!'],
  quota: ['{p} is catching its breath (free quota used up). Waiting a bit...'],
  bigCheatKing: ['{p} tried to eat the king ({m})! No big cheats, try again.', 'No king snacks! {p}, find another move.'],
  bigCheatCheck: ['{p}, you are in check! You can\'t ignore it with {m}. No big cheats.', 'Check! And {p} doesn\'t care! {m} is rejected, again.'],
  bigCheatExpose: ['{p} would leave its own king hanging ({m}). No big cheats!'],
  quotaWait: ['{p} used up its free quota. Waiting {t}, then we carry on!'],
  quotaLong: ['{p} used up today\'s free quota. It can play again in about {t} (around {c}). I paused the game; you can switch to another model if you like.'],
  aiError: ["{p} couldn't answer: {e}. Trying again..."],
  aiPaused: ['{p} just won\'t answer ({e}). I paused the game. Tap "Resume" to try again or pick another model.'],
  brilliant: ['BRILLIANT MOVE! {p} sacrificed and it lands perfectly!', 'Genius! {p} found a move that made my circuits shiver!'],
  great: ['Great move! {p} found the only good path.', '{p} found the key move of the position!'],
  best: ['{p} played the best move.', 'The engine would play the same. Well done, {p}!'],
  excellent: ['Very good move, {p}.', '{p} is playing solidly.', 'Clean move, {p}!'],
  good: ['{p} gets the job done.', '{p} is doing fine, keep going!', 'A reasonable move.'],
  book: ['A book move. {p} knows the opening theory.', 'A classic opening move.', '{p} sticks to theory.'],
  inaccuracy: ['{p}, that was a bit hesitant.', 'Hmm, {p} could have found better.'],
  mistake: ['Mistake! {p} is letting the advantage slip.', '{p}, that move was not good at all.'],
  miss: ['{p} missed the chance! The opponent had just slipped.', 'Chance missed! {p} could have punished that, but didn\'t.'],
  blunder: ['HUGE BLUNDER! {p}, what have you done?!', '{p} may have just thrown the game away!', 'I\'m covering my eyes with my arms. {p}, why?!'],
  aiBlunder: ['{p} showed off its "artificial" intelligence again. Blunder!', '{p} must have learned chess from internet comments. Blunder!', 'Billions of parameters and this is the result. Congrats, {p}...'],
  aiBrilliant: ['Unbelievable! {p} actually thought! Someone save this!', '{p} found a brilliant move. Luck or genius?'],
  filler: ['Still watching... what comes next?', 'The tension is rising!', 'Things are heating up on the board.', "Let's see where this goes..."],
  capture: ['{p} took a {x}.', '{p} collected the opponent\'s {x}.'],
  opening: ['This is the {o}!', "We've got the {o} on the board. Nice choice!", 'The opening: {o}.'],
  leadBig: ['{p} is now clearly ahead!', '{p} has taken the advantage!'],
  swing: ['The tables have turned! {p} is ahead now.', 'What a comeback! {p} is on top now.'],
  crushing: ['Things look really bad for {o}.', '{o}, you need a miracle!'],
  greet: ['Hi {n}! Who wins today?', 'Welcome, {n}! My arms are itching to commentate.', 'Hi {n}! The AIs are ready to talk nonsense again.', 'Beep boop, {n}! Shall we play?'],
};
const LINES_DE: typeof LINES_TR = {
  start: ['Willkommen! Die Figuren stehen, meine Arme sind bereit. Los geht\'s!', 'Ich habe acht Arme, aber heute kommentiere ich nur. Viel Glück!', 'Piep piep! Ein neues Spiel beginnt, ich sehe jedes Feld.'],
  check: ['Schach! Der König schwitzt.', 'Schach! Der König muss fliehen.', 'Vorsicht, der König ist in Gefahr!'],
  queenTaken: ['Die Dame ist weg! Ein großer Verlust.', 'Wow, die Dame hat das Brett verlassen!'],
  castle: ['Rochade! Der König bringt sich in Sicherheit.'],
  promote: ['Umwandlung! Der kleine Soldat ist groß geworden.'],
  mate: ['SCHACHMATT! Spiel vorbei!', 'Matt! Das war\'s.'],
  draw: ['Remis. Niemand hat gewonnen, niemand verloren.'],
  thinking: ['Denkt nach...', 'Die Schaltkreise laufen warm...'],
  nonsense: ['{p} sagte "{m}". Das kann ich nicht mal auf dem Brett spielen! Ich frage nochmal...', '"{m}"? {p}, das ist kein Zug, das ist Poesie. Nochmal!'],
  teleport: ['{p} hat eine Figur TELEPORTIERT! {m} geht so nicht, aber nun ist es passiert.', 'Regeln? {p} kennt keine: {m}!', 'Der Schiedsrichter schläft und {p} nutzt das aus: {m}!'],
  wrongColor: ['{p} hat seine Farbe vergessen und die Figur des GEGNERS gezogen! Ich drehe das Brett, vielleicht hilft das.', 'Halt halt halt! {p} hat mit einer fremden Figur gespielt! Brett gedreht.'],
  spawn: ['{p} hat eine Figur aus dem Nichts erschaffen! Magie oder Betrug?', 'Da ist eine Figur aufgetaucht, die es nicht gab. {p}, woher kommt die?!'],
  selfCapture: ['{p} hat die eigene Figur gefressen! Hunger oder Verwirrung?', 'Eigentor! {p} hat die eigene Figur geschlagen.'],
  kingEaten: ['KÖNIG GESCHLAGEN! {p} hat den König vom Brett gefegt. Spiel vorbei!'],
  kingExposed: ['{p} hat den eigenen König ungeschützt gelassen und {o} hat ihn geschlagen! Spiel vorbei!'],
  quota: ['{p} macht eine Pause (Gratis-Kontingent aufgebraucht). Kurz warten...'],
  bigCheatKing: ['{p} wollte den König fressen ({m})! Kein großer Schummel, nochmal.', 'Keine Königssnacks! {p}, such einen anderen Zug.'],
  bigCheatCheck: ['{p}, du stehst im Schach! Mit {m} kannst du das nicht ignorieren. Kein großer Schummel.', 'Schach! Und {p} ist es egal! {m} gilt nicht, nochmal.'],
  bigCheatExpose: ['{p} würde den eigenen König offen lassen ({m}). Kein großer Schummel!'],
  quotaWait: ['{p} hat sein Gratis-Kontingent aufgebraucht. Ich warte {t}, dann geht es weiter!'],
  quotaLong: ['{p} hat das Gratis-Kontingent für heute aufgebraucht. In etwa {t} (gegen {c} Uhr) kann es wieder spielen. Ich habe das Spiel pausiert; du kannst auch ein anderes Modell wählen.'],
  aiError: ['{p} konnte nicht antworten: {e}. Ich versuche es nochmal...'],
  aiPaused: ['{p} antwortet einfach nicht ({e}). Ich habe das Spiel pausiert. Mit "Weiter" kannst du es nochmal versuchen oder ein anderes Modell wählen.'],
  brilliant: ['BRILLANTER ZUG! {p} opfert und trifft genau!', 'Genial! {p} hat einen Zug gefunden, der meine Schaltkreise zittern lässt!'],
  great: ['Großartiger Zug! {p} hat den einzigen guten Weg gefunden.', '{p} hat den Schlüsselzug der Stellung gefunden!'],
  best: ['{p} hat den besten Zug gespielt.', 'Die Engine hätte dasselbe gespielt. Gut gemacht, {p}!'],
  excellent: ['Sehr guter Zug, {p}.', '{p} spielt solide.', 'Sauberer Zug, {p}!'],
  good: ['{p} macht seine Sache.', '{p} spielt ordentlich, weiter so!', 'Ein vernünftiger Zug.'],
  book: ['Ein Theoriezug. {p} kennt die Eröffnung.', 'Ein klassischer Eröffnungszug.', '{p} bleibt bei der Theorie.'],
  inaccuracy: ['{p}, das war etwas zögerlich.', 'Hmm, {p} hätte Besseres finden können.'],
  mistake: ['Fehler! {p} verspielt den Vorteil.', '{p}, dieser Zug war gar nicht gut.'],
  miss: ['{p} hat die Chance verpasst! Der Gegner hatte gerade gepatzt.', 'Chance vertan! {p} hätte das bestrafen können.'],
  blunder: ['RIESENPATZER! {p}, was hast du getan?!', '{p} hat vielleicht gerade das Spiel weggeworfen!', 'Ich halte mir die Augen mit den Armen zu. {p}, warum?!'],
  aiBlunder: ['{p} zeigt wieder seine "künstliche" Intelligenz. Patzer!', '{p} hat Schach wohl aus Internetkommentaren gelernt. Patzer!', 'Milliarden Parameter und das ist das Ergebnis. Glückwunsch, {p}...'],
  aiBrilliant: ['Unglaublich! {p} hat wirklich nachgedacht! Jemand muss das speichern!', '{p} hat einen brillanten Zug gefunden. Glück oder Genie?'],
  filler: ['Ich schaue weiter zu... was kommt jetzt?', 'Die Spannung steigt!', 'Auf dem Brett wird es heiß.', 'Mal sehen, wohin das führt...'],
  capture: ['{p} hat einen {x} geschlagen.', '{p} hat den {x} des Gegners eingesammelt.'],
  opening: ['Eröffnung: {o}!', 'Auf dem Brett: {o}. Gute Wahl!', 'Wir sehen hier: {o}.'],
  leadBig: ['{p} liegt jetzt klar vorne!', '{p} hat den Vorteil übernommen!'],
  swing: ['Das Blatt hat sich gewendet! Jetzt führt {p}.', 'Was für eine Wende! Jetzt ist {p} oben.'],
  crushing: ['Für {o} sieht es richtig schlecht aus.', '{o}, jetzt hilft nur noch ein Wunder!'],
  greet: ['Hallo {n}! Wer gewinnt heute?', 'Willkommen, {n}! Meine Arme jucken schon zum Kommentieren.', 'Hallo {n}! Die KIs sind bereit, wieder Unsinn zu reden.', 'Piep piep, {n}! Spielen wir eine Runde?'],
};
const LINES = { tr: LINES_TR, en: LINES_EN, de: LINES_DE };

const PIECES: Record<Lang, Record<string, string>> = {
  tr: { p: 'piyon', n: 'at', b: 'fil', r: 'kale', q: 'vezir', k: 'şah' },
  en: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
  de: { p: 'Bauern', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' },
};
export const pieceName = (p: string) => PIECES[LANG][p] ?? p;

export const line = (k: keyof typeof LINES_TR, vars: Record<string, string> = {}) =>
  pick(LINES[LANG][k]).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
