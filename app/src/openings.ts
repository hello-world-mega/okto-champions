// Açılış adları: lichess chess-openings veritabanı (CC0, kamu malı).
// Veri büyük olduğu için ilk ihtiyaçta yüklenir.
import { LANG } from './i18n';

let book: Record<string, string> | null = null;
export function loadOpenings() {
  if (!book) import('./openings.json').then((m) => (book = m.default as Record<string, string>));
}

/** Hamle listesine (SAN) uyan en uzun açılışın adı */
export function openingName(sans: string[]): string | null {
  if (!book) return null;
  for (let n = Math.min(sans.length, 24); n > 0; n--) {
    const name = book[sans.slice(0, n).join(' ')];
    if (name) return name;
  }
  return null;
}

// Ana açılış adlarının Türkçe ve Almanca karşılıkları (varyant adları İngilizce kalır)
const FAM: Record<string, [string, string]> = {
  'Sicilian Defense': ['Sicilya Savunması', 'Sizilianische Verteidigung'],
  "Queen's Gambit Declined": ['Vezir Gambiti (Reddedilmiş)', 'Abgelehntes Damengambit'],
  "Queen's Gambit Accepted": ['Vezir Gambiti (Kabul)', 'Angenommenes Damengambit'],
  "Queen's Gambit": ['Vezir Gambiti', 'Damengambit'],
  "Queen's Pawn Game": ['Vezir Piyonu Oyunu', 'Damenbauernspiel'],
  "King's Pawn Game": ['Şah Piyonu Oyunu', 'Königsbauernspiel'],
  'French Defense': ['Fransız Savunması', 'Französische Verteidigung'],
  'Caro-Kann Defense': ['Caro-Kann Savunması', 'Caro-Kann-Verteidigung'],
  'Italian Game': ['İtalyan Oyunu', 'Italienische Partie'],
  'Ruy Lopez': ['İspanyol Açılışı (Ruy Lopez)', 'Spanische Partie'],
  "King's Indian Defense": ['Şah Hint Savunması', 'Königsindische Verteidigung'],
  "Queen's Indian Defense": ['Vezir Hint Savunması', 'Damenindische Verteidigung'],
  'Nimzo-Indian Defense': ['Nimzo-Hint Savunması', 'Nimzowitsch-Indische Verteidigung'],
  'English Opening': ['İngiliz Açılışı', 'Englische Eröffnung'],
  'Scandinavian Defense': ['İskandinav Savunması', 'Skandinavische Verteidigung'],
  'London System': ['Londra Sistemi', 'Londoner System'],
  'Scotch Game': ['İskoç Oyunu', 'Schottische Partie'],
  "King's Gambit": ['Şah Gambiti', 'Königsgambit'],
  'Dutch Defense': ['Hollanda Savunması', 'Holländische Verteidigung'],
  'Slav Defense': ['Slav Savunması', 'Slawische Verteidigung'],
  'Semi-Slav Defense': ['Yarı Slav Savunması', 'Halbslawische Verteidigung'],
  'Petrov\'s Defense': ['Rus Savunması (Petrov)', 'Russische Verteidigung'],
  'Russian Game': ['Rus Savunması', 'Russische Verteidigung'],
  'Vienna Game': ['Viyana Oyunu', 'Wiener Partie'],
  'Four Knights Game': ['Dört At Oyunu', 'Vierspringerspiel'],
  'Three Knights Opening': ['Üç At Açılışı', 'Dreispringerspiel'],
  'Pirc Defense': ['Pirc Savunması', 'Pirc-Verteidigung'],
  'Modern Defense': ['Modern Savunma', 'Moderne Verteidigung'],
  "Alekhine Defense": ['Alekhine Savunması', 'Aljechin-Verteidigung'],
  'Grünfeld Defense': ['Grünfeld Savunması', 'Grünfeld-Indische Verteidigung'],
  'Benoni Defense': ['Benoni Savunması', 'Benoni-Verteidigung'],
  'Bishop\'s Opening': ['Fil Açılışı', 'Läuferspiel'],
  'Philidor Defense': ['Philidor Savunması', 'Philidor-Verteidigung'],
  'Center Game': ['Merkez Oyunu', 'Mittelgambit'],
  'Danish Gambit': ['Danimarka Gambiti', 'Nordisches Gambit'],
  'Evans Gambit': ['Evans Gambiti', 'Evans-Gambit'],
  'Catalan Opening': ['Katalan Açılışı', 'Katalanische Eröffnung'],
  'Réti Opening': ['Réti Açılışı', 'Réti-Eröffnung'],
  'Bird Opening': ['Bird Açılışı', 'Bird-Eröffnung'],
  'Zukertort Opening': ['Zukertort Açılışı', 'Zukertort-Eröffnung'],
  "Van't Kruijs Opening": ["Van't Kruijs Açılışı", "Van't-Kruijs-Eröffnung"],
  'Hungarian Opening': ['Macar Açılışı', 'Ungarische Eröffnung'],
  'Polish Opening': ['Polonya Açılışı', 'Polnische Eröffnung'],
  'Owen Defense': ['Owen Savunması', 'Owen-Verteidigung'],
  'Elephant Gambit': ['Fil Gambiti', 'Elefantengambit'],
  'Englund Gambit': ['Englund Gambiti', 'Englund-Gambit'],
  'Budapest Defense': ['Budapeşte Savunması', 'Budapester Gambit'],
  'Indian Defense': ['Hint Savunması', 'Indische Verteidigung'],
  'Trompowsky Attack': ['Trompowsky Hücumu', 'Trompowsky-Angriff'],
  'Ponziani Opening': ['Ponziani Açılışı', 'Ponziani-Eröffnung'],
  'Nimzowitsch Defense': ['Nimzowitsch Savunması', 'Nimzowitsch-Verteidigung'],
  "Amar Opening": ['Amar Açılışı', 'Amar-Eröffnung'],
};

export function localOpening(name: string): string {
  if (LANG === 'en') return name;
  const [fam, rest] = name.split(/:(.*)/s);
  const t = FAM[fam.trim()];
  if (!t) return name;
  return t[LANG === 'tr' ? 0 : 1] + (rest ? `:${rest}` : '');
}
