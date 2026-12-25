// Oyuncu türleri: insan, Stockfish seviyeleri, kişilikli botlar ve yapay zekâ modelleri.
import { LEVELS, type Level } from './engine';
import { getModels, PROVIDERS, manualModel, type AiModel } from './ai';
import { getElo } from './ratings';
import { avatarSvg } from './avatars';
import { T, LANG, type Lang } from './i18n';
import { getCustomBots, findCustom, customLines, customBio, customSearch, type CustomBot } from './custombots';

type BotLines = { start: string[]; capture: string[]; check: string[]; win: string[]; lose: string[] };

export interface Bot {
  id: string;
  name: Record<Lang, string>;
  elo: number;
  level: Level; // altındaki motor ayarı
  bio: Record<Lang, string>;
  lines: Record<Lang, BotLines>;
  custom?: CustomBot; // kullanıcının yaptığı bot
}

const lv = (base: number, blunder: number, depth: number | undefined, skill: number, movetime?: number): Level => ({
  ...LEVELS[base - 1],
  blunder,
  depth,
  skill,
  ...(movetime ? { movetime } : {}),
});

// Bize ait orijinal karakterler
export const BOTS: Bot[] = [
  {
    id: 'piyon-pala',
    name: { tr: 'Piyon Pala', en: 'Pawn Pete', de: 'Bauer Bodo' },
    elo: 350,
    level: lv(1, 0.7, 1, 0),
    bio: {
      tr: 'Satrancı dün öğrendi. Atın nasıl gittiğinden hâlâ emin değil.',
      en: 'Learned chess yesterday. Still not sure how the knight moves.',
      de: 'Hat gestern Schach gelernt. Weiß immer noch nicht genau, wie der Springer zieht.',
    },
    lines: {
      tr: { start: ['Merhaba! Hangi taş hangisiydi?', 'Bugün kazanacağım, hissediyorum!'], capture: ['Hop! Bunu yiyebiliyormuşum!', 'Oha, taş aldım!'], check: ['Şah mı bu? Galiba şah!'], win: ['NASIL YANİ KAZANDIM?!'], lose: ['İyi oyundu... sanırım.'] },
      en: { start: ['Hi! Which piece was which again?', "I'm winning today, I can feel it!"], capture: ['Oh! I can eat that?!', 'Whoa, I took a piece!'], check: ['Is that check? I think it is!'], win: ['WAIT, I WON?!'], lose: ['Good game... I think.'] },
      de: { start: ['Hallo! Welche Figur war nochmal welche?', 'Heute gewinne ich, ich spüre es!'], capture: ['Hoppla! Das darf ich schlagen?!', 'Wow, ich hab eine Figur!'], check: ['Ist das Schach? Ich glaube schon!'], win: ['MOMENT, ICH HAB GEWONNEN?!'], lose: ['Gutes Spiel... glaube ich.'] },
    },
  },
  {
    id: 'kaptan-kale',
    name: { tr: 'Kaptan Kale', en: 'Captain Rook', de: 'Kapitän Turm' },
    elo: 800,
    level: lv(2, 0.35, 2, 1),
    bio: { tr: 'Emekli korsan. Kalelerini gemisi gibi korur.', en: 'A retired pirate. Guards his rooks like his ship.', de: 'Ein Pirat im Ruhestand. Hütet seine Türme wie sein Schiff.' },
    lines: {
      tr: { start: ['Yelkenler fora! Tahtaya çıkıyoruz!', 'Arrr! Hazır mısın tayfa?'], capture: ['Ganimet benim!', 'Bu da hazineme eklendi!'], check: ['Kralına top ateşi!'], win: ['Hazine bizim, tayfa!'], lose: ['Gemim batıyor... Arrr.'] },
      en: { start: ['Hoist the sails! To the board!', 'Arrr! Ready, crew?'], capture: ['The loot is mine!', 'Another one for my treasure!'], check: ['Cannon fire at your king!'], win: ['The treasure is ours, crew!'], lose: ['My ship is sinking... Arrr.'] },
      de: { start: ['Segel setzen! Ab aufs Brett!', 'Arrr! Bereit, Mannschaft?'], capture: ['Die Beute gehört mir!', 'Noch ein Stück für meinen Schatz!'], check: ['Kanonenfeuer auf deinen König!'], win: ['Der Schatz gehört uns!'], lose: ['Mein Schiff sinkt... Arrr.'] },
    },
  },
  {
    id: 'profesor-fil',
    name: { tr: 'Profesör Fil', en: 'Professor Bishop', de: 'Professor Läufer' },
    elo: 1300,
    level: lv(4, 0.1, 4, 5),
    bio: { tr: 'Her hamleyi kitaptan bilir, kitapta olmayanı bilmez.', en: "Knows every move from the book, and nothing that isn't in it.", de: 'Kennt jeden Zug aus dem Buch, aber nichts, was nicht drinsteht.' },
    lines: {
      tr: { start: ['Ders başlıyor. Not almayı unutma.', 'Açılış teorisine hoş geldin.'], capture: ['Teorik olarak bu taş zaten benimdi.', 'Kitapta yazdığı gibi.'], check: ['Şah. Bunu sınavda soracağım.'], win: ['Ders bitti. Ödevin: bu oyunu tekrar incele.'], lose: ['Bu varyant kitapta yoktu!'] },
      en: { start: ["Class is in session. Don't forget to take notes.", 'Welcome to opening theory.'], capture: ['Theoretically, this piece was already mine.', 'Just like the book says.'], check: ["Check. This will be on the exam."], win: ['Class dismissed. Homework: review this game.'], lose: ["This line wasn't in the book!"] },
      de: { start: ['Der Unterricht beginnt. Vergiss nicht mitzuschreiben.', 'Willkommen in der Eröffnungstheorie.'], capture: ['Theoretisch gehörte mir diese Figur schon.', 'Genau wie im Buch.'], check: ['Schach. Das kommt in der Prüfung dran.'], win: ['Unterricht vorbei. Hausaufgabe: Partie nachspielen.'], lose: ['Diese Variante stand nicht im Buch!'] },
    },
  },
  {
    id: 'kralice-zumrut',
    name: { tr: 'Kraliçe Zümrüt', en: 'Queen Emerald', de: 'Königin Smaragd' },
    elo: 1800,
    level: lv(6, 0.03, 7, 10),
    bio: { tr: 'Saldırgan ve gösterişli. Vezirini asla saklamaz.', en: 'Aggressive and flashy. Never hides her queen.', de: 'Angriffslustig und auffällig. Versteckt nie ihre Dame.' },
    lines: {
      tr: { start: ['Diz çök ve oyunu başlat.', 'Sarayıma hoş geldin. Kısa sürecek.'], capture: ['Bunu almam gerekiyordu, tatlım.', 'Bir taş daha koleksiyonuma.'], check: ['Kralın bana selam versin!'], win: ['Taç yine bende.'], lose: ['Bu... affedilemez.'] },
      en: { start: ['Kneel and begin.', "Welcome to my palace. This won't take long."], capture: ['I had to take that, darling.', 'Another piece for my collection.'], check: ['Let your king bow to me!'], win: ['The crown stays with me.'], lose: ['This... is unforgivable.'] },
      de: { start: ['Knie nieder und fang an.', 'Willkommen in meinem Palast. Es wird nicht lange dauern.'], capture: ['Das musste ich nehmen, Schätzchen.', 'Noch eine Figur für meine Sammlung.'], check: ['Dein König soll sich verneigen!'], win: ['Die Krone bleibt bei mir.'], lose: ['Das... ist unverzeihlich.'] },
    },
  },
  {
    id: 'kara-sovalye',
    name: { tr: 'Kara Şövalye', en: 'Black Knight', de: 'Schwarzer Ritter' },
    elo: 2400,
    level: lv(7, 0, 12, 17),
    bio: { tr: 'Gölgelerden gelen usta. Az konuşur, çok düşünür.', en: 'A master from the shadows. Speaks little, thinks a lot.', de: 'Ein Meister aus den Schatten. Redet wenig, denkt viel.' },
    lines: {
      tr: { start: ['...', 'Başla.'], capture: ['Gereksizdi o taş.', 'Hm.'], check: ['Şah.'], win: ['Beklendiği gibi.'], lose: ['İlginç. Seni hatırlayacağım.'] },
      en: { start: ['...', 'Begin.'], capture: ['That piece was unnecessary.', 'Hm.'], check: ['Check.'], win: ['As expected.'], lose: ['Interesting. I will remember you.'] },
      de: { start: ['...', 'Fang an.'], capture: ['Die Figur war überflüssig.', 'Hm.'], check: ['Schach.'], win: ['Wie erwartet.'], lose: ['Interessant. Ich werde mich an dich erinnern.'] },
    },
  },
  {
    id: 'pamuk',
    name: { tr: 'Pamuk', en: 'Pamuk', de: 'Pamuk' },
    elo: 2700,
    level: lv(8, 0, 16, 19),
    bio: {
      tr: 'Minicik, tüylü ve çok tatlı bir hamster. Tahtada ise hiç acımaz.',
      en: 'A tiny, fluffy, very cute hamster. Shows no mercy on the board.',
      de: 'Ein winziger, flauschiger, sehr süßer Hamster. Auf dem Brett kennt er keine Gnade.',
    },
    lines: {
      tr: { start: ['Merhaba! Ben çok tatlıyım... ve sen kaybedeceksin. 🐹', 'Yanaklarıma taşlarını dolduracağım.'], capture: ['Nom nom. Bir taş daha yanağıma.', 'Üzgünüm, çok açtım. Aslında hiç üzgün değilim.'], check: ['Şah! Tatlı değil miyim?', 'Kralın titriyor. Sarılalım mı?'], win: ['Yine kazandım. Şimdi tekerleğimde koşma vakti.', 'Tatlı görünüşüme kandın, değil mi?'], lose: ['Bu... bu olmamalıydı. Tekerleğime dönüyorum.'] },
      en: { start: ["Hi! I'm so cute... and you're going to lose. 🐹", "I'll stuff your pieces in my cheeks."], capture: ['Nom nom. Another piece for my cheeks.', "Sorry, I was hungry. Actually, I'm not sorry."], check: ["Check! Aren't I adorable?", 'Your king is shaking. Want a hug?'], win: ['I won again. Time to run on my wheel.', 'You fell for the cute face, right?'], lose: ["This... wasn't supposed to happen. Back to my wheel."] },
      de: { start: ['Hallo! Ich bin so süß... und du wirst verlieren. 🐹', 'Ich stopfe mir deine Figuren in die Backen.'], capture: ['Mampf mampf. Noch eine Figur für meine Backen.', 'Sorry, ich hatte Hunger. Eigentlich tut es mir nicht leid.'], check: ['Schach! Bin ich nicht süß?', 'Dein König zittert. Eine Umarmung?'], win: ['Wieder gewonnen. Zeit für mein Laufrad.', 'Du bist auf das süße Gesicht reingefallen, oder?'], lose: ['Das... hätte nicht passieren dürfen. Ab ins Laufrad.'] },
    },
  },
  {
    id: 'kivilcim',
    name: { tr: 'Kıvılcım', en: 'Spark', de: 'Funke' },
    elo: 3100,
    level: lv(8, 0, undefined, 20, 1600),
    bio: {
      tr: 'Ateşten doğmuş bir saldırı ustası. Her hamlesi bir alev topu.',
      en: 'An attacking master born from fire. Every move is a fireball.',
      de: 'Ein Angriffsmeister aus Feuer geboren. Jeder Zug ein Feuerball.',
    },
    lines: {
      tr: { start: ['Tahta ısınıyor. Hazırsan yakalım! 🔥', 'Savunma mı? O ne demek?'], capture: ['Yandı gitti!', 'Kül oldu!', 'Bir taş daha alevlere!'], check: ['Kralın terliyor, çünkü burası çok sıcak!', 'Şah! Alevler yaklaşıyor!'], win: ['Geriye sadece kül kaldı.', 'Ateşle oynamamalıydın.'], lose: ['Söndürüldüm... ama yine alevleneceğim.'] },
      en: { start: ["The board is heating up. Let's burn! 🔥", 'Defense? What is that?'], capture: ['Burned!', 'Turned to ash!', 'Another piece into the flames!'], check: ["Your king is sweating, because it's hot in here!", 'Check! The flames are getting closer!'], win: ['Only ashes remain.', "You shouldn't play with fire."], lose: ["I've been put out... but I'll blaze again."] },
      de: { start: ['Das Brett wird heiß. Lass es brennen! 🔥', 'Verteidigung? Was ist das?'], capture: ['Verbrannt!', 'Zu Asche!', 'Noch eine Figur in die Flammen!'], check: ['Dein König schwitzt, denn hier ist es heiß!', 'Schach! Die Flammen kommen näher!'], win: ['Nur Asche bleibt übrig.', 'Mit Feuer spielt man nicht.'], lose: ['Ich wurde gelöscht... aber ich lodere wieder auf.'] },
    },
  },
];

export const botName = (b: Bot) => b.name[LANG];
export const botLines = (b: Bot) => b.lines[LANG];

/** Özel botu normal bot biçimine çevirir */
function fromCustom(c: CustomBot): Bot {
  const same = <V>(v: V): Record<Lang, V> => ({ tr: v, en: v, de: v });
  const S = customSearch(c.elo);
  return {
    id: c.id,
    name: same(c.name),
    elo: c.elo,
    level: { level: 0, skill: 20, movetime: S.movetime, depth: S.depth, blunder: 0, elo: c.elo },
    bio: same(customBio(c)),
    lines: same(customLines(c)),
    custom: c,
  };
}
/** Bot kimliğinden bot (silinmiş özel bot için yedek) */
export function getBot(id: string): Bot {
  const b = BOTS.find((x) => x.id === id);
  if (b) return b;
  const c = findCustom(id);
  if (c) return fromCustom(c);
  return fromCustom({ id, name: T('Silinmiş bot'), look: 'pawn', color: 7, elo: 1000, style: 'balanced', traits: [] });
}

export type PlayerDef =
  | { type: 'human'; name: string }
  | { type: 'stockfish'; level: number }
  | { type: 'bot'; botId: string }
  | { type: 'ai'; model: AiModel }
  | { type: 'remote'; name: string };

export function defKey(d: PlayerDef): string {
  switch (d.type) {
    case 'human':
      return `human:${d.name}`;
    case 'stockfish':
      return `sf:${d.level}`;
    case 'bot':
      return `bot:${d.botId}`;
    case 'ai':
      return `ai:${d.model.provider}:${d.model.id}`;
    case 'remote':
      return `remote:${d.name}`;
  }
}

export interface PlayerView {
  name: string;
  elo: string;
  avatar: string;
  kind: 'human' | 'bot' | 'ai' | 'remote';
  sub?: string;
}

/** İnsan oyuncunun ekranda görünen adı. "Sen" yerine kullanıcının kendi adı kullanılır (Okto'nun cümleleri düzgün olsun diye). */
export const myName = () => localStorage.getItem('aichess.name') || T('Oyuncu');
export function humanName(d: { name: string }): string {
  if (d.name === 'Sen') return myName();
  if (d.name === 'Arkadaşın') return T('Misafir');
  return d.name;
}

export function viewOf(d: PlayerDef): PlayerView {
  const v = (name: string, kind: PlayerView['kind'], sub?: string): PlayerView => ({
    name,
    elo: String(getElo(d)),
    avatar: avatarSvg(d, name),
    kind,
    sub,
  });
  switch (d.type) {
    case 'human':
      return v(humanName(d), 'human');
    case 'stockfish':
      return v(sfName(d.level), 'bot');
    case 'bot':
      return v(botName(getBot(d.botId)), 'bot');
    case 'remote':
      return v(d.name, 'remote');
    case 'ai':
      if (d.model.provider === 'manual') return v(d.model.label, 'ai', T('Kendin oynat'));
      return v(d.model.label, 'ai', PROVIDERS.find((x) => x.id === d.model.provider)?.name);
  }
}

export const sfName = (lvl: number) => (lvl >= LEVELS.length ? 'Stockfish Max' : T('Stockfish {n}. seviye', { n: lvl }));

export interface Option {
  key: string;
  label: string;
  group: string;
  def: PlayerDef;
}

export function allOptions(): Option[] {
  const opts: Option[] = [];
  const add = (group: string, label: string, def: PlayerDef) => opts.push({ key: defKey(def), label, group, def });
  const e = (d: PlayerDef) => ` (${getElo(d)})`;
  const human1: PlayerDef = { type: 'human', name: 'Sen' };
  const human2: PlayerDef = { type: 'human', name: 'Arkadaşın' };
  add('İnsan', T('{n} (sen)', { n: myName() }) + e(human1), human1);
  add('İnsan', T('Misafir (aynı telefonda)') + e(human2), human2);
  // Kendin oynat: kullanıcı istemi kendi sohbet yapay zekâsına (Claude, ChatGPT...) taşır
  const lastManual = localStorage.getItem('aichess.manualName') || 'Claude';
  const man: PlayerDef = { type: 'ai', model: manualModel(lastManual) };
  add('İnsan', T('Kendin oynat') + e(man), man);
  for (const b of BOTS) {
    const d: PlayerDef = { type: 'bot', botId: b.id };
    add('Kişilikli botlar', `${botName(b)}${e(d)}`, d);
  }
  for (const c of getCustomBots()) {
    const d: PlayerDef = { type: 'bot', botId: c.id };
    add('Benim botlarım', `${c.name}${e(d)}`, d);
  }
  for (const L of LEVELS) {
    const d: PlayerDef = { type: 'stockfish', level: L.level };
    add('Stockfish', `${sfName(L.level)}${e(d)}`, d);
  }
  const models = getModels();
  for (const m of models.filter((x) => x.status !== 'bad')) {
    const g = `Yapay zekâ · ${PROVIDERS.find((x) => x.id === m.provider)?.name ?? m.provider}`;
    const d: PlayerDef = { type: 'ai', model: m };
    add(g, (m.status === 'ok' ? '✓ ' : '') + m.label + e(d), d);
  }
  for (const m of models.filter((x) => x.status === 'bad')) add('Çalışmayan modeller (testte hata verdi)', `✗ ${m.label}`, { type: 'ai', model: m });
  return opts;
}
