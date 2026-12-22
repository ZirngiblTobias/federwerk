// Everything the app knows about the shape of a story: entity types with their
// fields, relation types with their stitches, scene states, plot templates.

import { LANG, tr, trAll } from './i18n.js';

export const TYPES = trAll({
  character: { one: 'Figur', many: 'Figuren', icon: 'user-round', fresh: 'Neue Figur' },
  place: { one: 'Ort', many: 'Orte', icon: 'map-pin', fresh: 'Neuer Ort' },
  group: { one: 'Gruppe', many: 'Gruppen', icon: 'users-round', fresh: 'Neue Gruppe' },
  item: { one: 'Gegenstand', many: 'Gegenstände', icon: 'key-round', fresh: 'Neuer Gegenstand' },
  lore: { one: 'Weltwissen', many: 'Weltwissen', icon: 'book-open', fresh: 'Neuer Eintrag' },
  note: { one: 'Notiz', many: 'Notizen und Recherche', icon: 'sticky-note', fresh: 'Neue Notiz' },
});

export const ROLES = trAll({
  lead: { name: 'Hauptfigur', rank: 0, r: 43 },
  rival: { name: 'Gegenspieler', rank: 1, r: 39 },
  support: { name: 'Nebenfigur', rank: 2, r: 34 },
  extra: { name: 'Randfigur', rank: 3, r: 28 },
});

// kind: line = one-line input, area = growing textarea, date, select, place
// simple: also shown in simple mode
export const FIELDS = trAll({
  character: [
    { title: 'Steckbrief', fields: [
      { key: 'role', simple: true, label: 'Rolle', kind: 'select', options: Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, v.name])) },
      { key: 'job', simple: true, label: 'Beruf', kind: 'line' },
      { key: 'born', label: 'Geboren', kind: 'date' },
      { key: 'died', label: 'Gestorben', kind: 'date' },
      { key: 'look', simple: true, label: 'Aussehen', kind: 'area' },
      { key: 'habits', label: 'Ticks und Gewohnheiten', kind: 'area' },
      { key: 'voice', label: 'So spricht die Figur', kind: 'area' },
    ] },
    { title: 'Was die Figur antreibt', fields: [
      { key: 'want', simple: true, label: 'Will', hint: 'Das Ziel, das sie selbst nennen würde', kind: 'area' },
      { key: 'need', label: 'Braucht', hint: 'Was ihr wirklich fehlt', kind: 'area' },
      { key: 'lie', label: 'Glaubt fälschlich', hint: 'Der Irrtum, der sie bremst', kind: 'area' },
      { key: 'wound', label: 'Alte Wunde', kind: 'area' },
      { key: 'fear', simple: true, label: 'Fürchtet', kind: 'area' },
      { key: 'strengths', label: 'Stärken', kind: 'area' },
      { key: 'weaknesses', label: 'Schwächen', kind: 'area' },
      { key: 'secret', simple: true, label: 'Geheimnis', kind: 'area' },
    ] },
    { title: 'Vorgeschichte', fields: [{ key: 'backstory', simple: true, label: 'Was vor dem Roman geschah', kind: 'area' }] },
  ],
  place: [
    { title: 'Lage und Eindruck', fields: [
      { key: 'parent', label: 'Liegt in', kind: 'place' },
      { key: 'mood', simple: true, label: 'Stimmung', kind: 'line' },
      { key: 'see', simple: true, label: 'Sehen', kind: 'area' },
      { key: 'hear', label: 'Hören', kind: 'area' },
      { key: 'smell', label: 'Riechen und Fühlen', kind: 'area' },
      { key: 'backstory', simple: true, label: 'Geschichte des Ortes', kind: 'area' },
    ] },
  ],
  group: [
    { title: 'Wofür sie steht', fields: [
      { key: 'goal', label: 'Ziel', kind: 'area' },
      { key: 'rules', label: 'Regeln und Rituale', kind: 'area' },
      { key: 'backstory', simple: true, label: 'Geschichte', kind: 'area' },
    ] },
  ],
  item: [
    { title: 'Bedeutung', fields: [
      { key: 'look', simple: true, label: 'Aussehen', kind: 'area' },
      { key: 'meaning', label: 'Bedeutung für die Handlung', kind: 'area' },
      { key: 'backstory', simple: true, label: 'Herkunft', kind: 'area' },
    ] },
  ],
  lore: [
    { title: 'Eintrag', fields: [
      { key: 'category', label: 'Bereich', kind: 'select', options: { history: 'Geschichte', culture: 'Kultur und Brauchtum', nature: 'Natur', tech: 'Technik', magic: 'Magie', faith: 'Glaube', language: 'Sprache', law: 'Recht und Politik' } },
      { key: 'text', simple: true, label: 'Text', kind: 'area' },
      { key: 'limits', label: 'Regeln und Grenzen', kind: 'area' },
    ] },
  ],
  note: [
    { title: 'Notiz', fields: [
      { key: 'url', simple: true, label: 'Quelle (Link)', kind: 'line' },
      { key: 'text', simple: true, label: 'Text', kind: 'area' },
    ] },
  ],
});

export const INTERVIEW = trAll([
  'Was trägst du immer bei dir, und warum?',
  'Wem hast du zuletzt nicht die Wahrheit gesagt?',
  'Welcher Geruch bringt dich sofort nach Hause?',
  'Worauf bist du heimlich stolz?',
  'Was verzeihst du niemandem?',
  'Wen rufst du nachts um drei an?',
  'Welche Entscheidung würdest du zurücknehmen?',
  'Was halten andere für deine größte Schwäche?',
  'Wofür würdest du alles aufgeben?',
  'Was soll einmal über dich erzählt werden?',
]);

/** Every relation type has its own colour and its own stitch. */
export const RELATIONS = trAll({
  family: { name: 'Familie', stitch: 'chain', color: 'var(--y-family)' },
  love: { name: 'Liebe', stitch: 'yarn', color: 'var(--y-love)' },
  friend: { name: 'Freundschaft', stitch: 'running', color: 'var(--y-friend)' },
  conflict: { name: 'Konflikt', stitch: 'zigzag', color: 'var(--y-conflict)' },
  secret: { name: 'Geheimnis', stitch: 'dots', color: 'var(--y-secret)' },
  work: { name: 'Arbeit und Pakt', stitch: 'back', color: 'var(--y-work)' },
  bond: { name: 'Ort und Besitz', stitch: 'fine', color: 'var(--y-bond)' },
});

export const KIN = trAll({ parent: 'Elternteil von', partner: 'Paar', sibling: 'Geschwister' });

export const STATUS = trAll({
  idea: { name: 'Idee', share: 0 },
  planned: { name: 'Geplant', share: 0.1 },
  draft: { name: 'Rohfassung', share: 0.5 },
  revise: { name: 'Überarbeiten', share: 0.75 },
  done: { name: 'Fertig', share: 1 },
});

export { THREAD_COLORS } from './model.js';

const b = (name, at, hint) => ({ name, at, hint });
export const TEMPLATES = trAll({
  three: { name: 'Drei Akte', beats: [
    b('Aufhänger', 2, 'Ein Bild oder eine Frage, die sofort hineinzieht.'),
    b('Auslösendes Ereignis', 12, 'Etwas bringt das gewohnte Leben aus dem Tritt.'),
    b('Erster Wendepunkt', 25, 'Die Hauptfigur kann nicht mehr zurück.'),
    b('Mittelpunkt', 50, 'Eine Entdeckung dreht das Ziel oder den Einsatz.'),
    b('Zweiter Wendepunkt', 75, 'Der Plan scheitert, der Preis ist sichtbar.'),
    b('Höhepunkt', 90, 'Die Entscheidung, auf die alles zulief.'),
    b('Auflösung', 97, 'Was bleibt, und wer die Figur jetzt ist.'),
  ] },
  fifteen: { name: '15 Beats nach Blake Snyder', beats: [
    b('Eröffnungsbild', 1, 'Eine Momentaufnahme der Welt vor der Veränderung.'),
    b('Thema klingt an', 5, 'Jemand sagt beiläufig, worum es wirklich geht.'),
    b('Ausgangslage', 7, 'Alltag, Mängel und wichtige Figuren.'),
    b('Auslöser', 11, 'Das Ereignis, das alles in Bewegung setzt.'),
    b('Zweifel', 15, 'Die Hauptfigur zögert und wägt ab.'),
    b('Aufbruch', 21, 'Sie entscheidet sich und betritt neues Gebiet.'),
    b('Nebengeschichte', 24, 'Eine Beziehung, die das Thema spiegelt.'),
    b('Versprechen der Idee', 36, 'Die Szenen, wegen derer man das Buch kauft.'),
    b('Mittelpunkt', 50, 'Scheinbarer Sieg oder scheinbare Niederlage.'),
    b('Druck von allen Seiten', 62, 'Gegner und eigene Schwächen rücken näher.'),
    b('Alles verloren', 74, 'Der tiefste Verlust.'),
    b('Tiefpunkt', 78, 'Stille, bevor die Einsicht kommt.'),
    b('Neuer Plan', 82, 'Haupt- und Nebengeschichte greifen ineinander.'),
    b('Finale', 92, 'Die Figur wendet an, was sie gelernt hat.'),
    b('Schlussbild', 99, 'Das Gegenstück zum ersten Bild.'),
  ] },
  hero: { name: 'Heldenreise', beats: [
    b('Gewohnte Welt', 4, 'Das Leben, bevor der Ruf kommt.'), b('Ruf', 10, 'Eine Aufgabe, die nur sie betrifft.'),
    b('Weigerung', 14, 'Angst oder Pflicht halten sie zurück.'), b('Mentor', 18, 'Jemand gibt Rat, Werkzeug oder Mut.'),
    b('Erste Schwelle', 25, 'Der Schritt ins Unbekannte.'), b('Prüfungen', 37, 'Verbündete, Feinde, erste Siege.'),
    b('Vordringen', 47, 'Der gefährlichste Ort rückt näher.'), b('Entscheidende Prüfung', 53, 'Die größte Angst wird wahr.'),
    b('Belohnung', 60, 'Sie gewinnt, was sie suchte.'), b('Rückweg', 73, 'Die Folgen holen sie ein.'),
    b('Auferstehung', 89, 'Die letzte Prüfung verlangt den ganzen Menschen.'), b('Rückkehr', 97, 'Sie bringt etwas nach Hause mit.'),
  ] },
  seven: { name: 'Sieben Punkte', beats: [
    b('Aufhänger', 2, 'Das Gegenteil des Endzustands.'), b('Erste Wende', 24, 'Der Konflikt kommt ins Rollen.'),
    b('Erster Druck', 37, 'Etwas geht schief und zwingt zum Handeln.'), b('Mittelpunkt', 50, 'Vom Reagieren zum Agieren.'),
    b('Zweiter Druck', 63, 'Es sieht hoffnungslos aus.'), b('Zweite Wende', 76, 'Das letzte Puzzlestück.'), b('Auflösung', 97, 'Der Konflikt ist entschieden.'),
  ] },
  crime: { name: 'Krimi', beats: [
    b('Die Tat', 4, 'Das Verbrechen oder seine erste Spur.'), b('Hineingezogen', 12, 'Warum gerade diese Person ermittelt.'),
    b('Falsche Fährte', 26, 'Eine schlüssige, aber falsche Erklärung.'), b('Zweite Tat', 46, 'Der Fall ist größer als gedacht.'),
    b('Falscher Verdacht', 60, 'Jemand Unschuldiges gerät ins Visier.'), b('Rückschlag', 74, 'Beweis, Zeuge oder Vertrauen gehen verloren.'),
    b('Der entscheidende Hinweis', 82, 'Er lag die ganze Zeit offen da.'), b('Gegenüberstellung', 91, 'Täter und Ermittlerin im selben Raum.'), b('Aufklärung', 97, 'Warum es geschah.'),
  ] },
  romance: { name: 'Liebesroman', beats: [
    b('Erste Begegnung', 7, 'Funken oder Reibung.'), b('Widerstand', 17, 'Warum es nicht sein kann.'), b('Erzwungene Nähe', 27, 'Die Umstände bringen sie zusammen.'),
    b('Erste Öffnung', 40, 'Jemand zeigt eine verletzliche Seite.'), b('Nähe', 50, 'Es könnte gut werden.'), b('Alte Zweifel', 62, 'Die Wunde meldet sich.'),
    b('Trennung', 75, 'Der Bruch.'), b('Einsicht', 85, 'Was der andere wirklich bedeutet.'), b('Große Geste', 92, 'Ein Risiko für die Liebe.'), b('Gemeinsam', 98, 'Der neue Zustand.'),
  ] },
  four: { name: 'Kishōtenketsu', beats: [
    b('Einführung', 10, 'Figuren und Welt, ohne Konflikt.'), b('Entwicklung', 35, 'Vertiefung des Bekannten.'),
    b('Wendung', 65, 'Etwas Unerwartetes tritt daneben.'), b('Zusammenführung', 93, 'Beide Teile ergeben ein neues Bild.'),
  ] },
});

/** Pots to draw names from. They depend on the language, not on a translation. */
const POTS = { de: {
  north: { name: 'Norddeutsch', f: 'Antje Beeke Elske Fenja Frauke Gesa Imke Insa Levke Meike Neele Silke Stine Swantje Talea Wiebke', m: 'Arfst Boje Eike Fiete Hauke Henning Ipke Keno Lüder Malte Nils Onno Sönke Tade Uwe Volkert', l: 'Andresen Boysen Carstensen Detlefsen Feddersen Ingwersen Jürgensen Lorenzen Momsen Petersen Rickmers Sievers Thomsen Volquardsen' },
  today: { name: 'Heute', f: 'Amira Clara Dilara Emma Hannah Ida Jana Lea Leyla Marie Nora Paula Sophie Thea Yasmin Zoe', m: 'Ali Anton Ben David Elias Emil Felix Jakob Karim Leon Luca Milan Noah Paul Samuel Tarek', l: 'Becker Demir Fischer Hoffmann Kaya Klein Kowalski Krüger Lange Nguyen Richter Schuster Vogt Wagner Winter Yilmaz' },
  old: { name: 'Um 1900', f: 'Adelheid Auguste Charlotte Dorothea Elfriede Emilie Ernestine Frieda Gertrud Hedwig Henriette Ottilie Pauline Theodora Wilhelmine', m: 'Albert August Bernhard Eduard Ernst Ferdinand Friedrich Gustav Heinrich Hermann Konrad Ludwig Otto Richard Theodor', l: 'Ahrens Bergmann Brandt Eckhardt Falkenberg Hartung Kessler Lindner Mertens Rosenthal Schilling Seidel Steinbach Thalberg Wiegand' },
  fantasy: { name: 'Fantasy', f: 'Aelwyn Brania Corelis Daerith Elinor Fenwyn Galadia Ilmira Kaelis Lorenia Nimue Orrith Sylria Taris Vaelia', m: 'Aldric Bramor Corvan Daemir Eldor Fenric Galdur Halvar Kaelen Lorcan Mordrin Orwen Rhagar Tharion Vaelor', l: 'Aschenborn Dunkelfels Eisenhain Falkenmark Graustein Mondtal Nebelwacht Rabenwald Silberbach Sturmfels Winterborn' },
}, en: {
  today: { name: 'Heute', f: 'Alice Amara Chloe Daisy Ella Freya Grace Hannah Imogen Layla Maya Nia Olivia Priya Ruby Sadie Zara', m: 'Aaron Arjun Ben Caleb Dylan Ethan Finn Jamal Jude Kai Leo Malik Noah Oscar Rohan Theo Zach', l: 'Adeyemi Bennett Carter Chen Clarke Diaz Foster Hughes Khan Mitchell Murphy Okafor Patel Reed Shaw Turner Walsh' },
  north: { name: 'Schottisch und irisch', f: 'Ailsa Aoife Bridget Catriona Eilidh Fiona Isla Kirsty Maeve Mairead Morag Niamh Orla Rhona Saoirse Sorcha', m: 'Angus Cillian Conall Declan Duncan Eoin Ewan Fergus Finlay Hamish Lachlan Magnus Niall Ruairi Seamus', l: 'Byrne Campbell Doherty Drummond Gallagher Gunn Kerr MacLeod McBride Morrison Munro Nolan Quinn Ross Sinclair' },
  old: { name: 'Um 1900', f: 'Ada Agnes Beatrice Blanche Clementine Constance Dorothea Edith Ethel Florence Harriet Ivy Mabel Maud Millicent Winifred', m: 'Albert Alfred Arthur Bertram Cecil Clarence Edmund Ernest Herbert Hubert Percival Reginald Silas Walter Wilfred', l: 'Abernathy Ashworth Blackwood Crompton Fairfax Gladwell Hargreaves Hawthorne Pemberton Pritchard Thornton Wainwright Whitlock Winterbourne' },
  fantasy: { name: 'Fantasy', f: 'Aelwyn Brania Corelis Daerith Elinor Fenwyn Galadia Ilmira Kaelis Lorenia Nimue Orrith Sylria Taris Vaelia', m: 'Aldric Bramor Corvan Daemir Eldor Fenric Galdur Halvar Kaelen Lorcan Mordrin Orwen Rhagar Tharion Vaelor', l: 'Ashvale Blackthorn Brightwater Duskwood Emberfell Frostmere Greystone Hollowbrook Ironvein Moonwell Ravencrest Stormhold Thornfield Wintermoor' },
} }[LANG];
export const NAMES = Object.fromEntries(Object.entries(POTS).map(([k, x]) => [k, { ...x, name: tr(x.name) }]));
