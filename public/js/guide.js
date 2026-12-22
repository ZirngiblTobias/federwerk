// Everything the app explains about itself. The guided tour, the handbook and
// docs/*/handbook.md all read this file, so an explanation is written once.
//
// A chapter belongs to a view (route). Its steps say what a control does:
//   at     CSS selector of the control; without it the tour shows a plain card
//   only   'expert' or 'simple', if the control exists in one mode only
//   where  if it does not exist everywhere: 'full' (server and program, not the
//          demo), 'team' (server), 'admin' (its admins), 'solo' (program), 'demo'
//   open   what the tour selects first: lead, bond, scene, sheet, group
//   path   route of a step that is not on the chapter's own page
// more: paragraphs for the handbook that the tour leaves out: title, text, where.

import { trAll } from './i18n.js';

const e = { only: 'expert' }, s = { only: 'simple' }, full = { where: 'full' }, team = { where: 'team' }, solo = { where: 'solo' }, demo = { where: 'demo' };

export const GUIDE = trAll([
  {
    id: 'start', title: 'Erste Schritte', route: 'netz', lead: 'Federwerk sammelt alles, was du zum Schreiben brauchst: Figuren, Orte, Szenen und die Fäden dazwischen. Auch dein Text entsteht hier.',
    steps: [
      { title: 'Willkommen', text: 'Der Rundgang zeigt dir alles, was du hier einstellen kannst. Was gerade hervorgehoben ist, darfst du gleich ausprobieren. Beenden kannst du jederzeit.' },
      { at: '#spine nav', title: 'Der Einband', text: 'Links am Buchrücken wählst du den Bereich. Das rote Lesezeichen zeigt, wo du bist.', wide: true },
      { at: '.mode', title: 'Einfach oder Experte', text: 'Im einfachen Modus siehst du nur das Nötigste. Der Expertenmodus zeigt alle Funktionen. Du kannst jederzeit wechseln, dabei geht nichts verloren.', wide: true },
      { at: '.toshelf', title: 'Bücherregal', text: 'Hier stehen alle deine Projekte. Du legst neue an, auch mehrere auf einmal, und verbindest sie, zum Beispiel als Fortsetzung oder Vorgeschichte.', wide: true },
      { at: '.booktitle', title: 'Dein Projekt', text: 'Ein Klick auf den Titel öffnet die Projektseite. Dort stehen die Angaben zum Buch, dort verbindest und exportierst du es.', wide: true },
      { at: '.volume', title: 'Band wählen', text: 'Hat dein Projekt mehrere Bände, wählst du hier, welchen die Ansichten zeigen. „Alle Bände“ zeigt die ganze Reihe.', wide: true },
      { at: '.bar [data-act="new-menu"]', title: 'Neu', text: 'Legt eine Figur, einen Ort, eine Szene, einen Faden oder eine Notiz an. Die Taste N tut dasselbe.' },
      { at: '.bar [data-act="search"]', title: 'Suchen', text: 'Findet Figuren, Orte, Szenen und jedes Wort in deinen Notizen. Schneller geht es mit Strg K.' },
      { at: '.bar [data-act="undo"]', title: 'Rückgängig', text: 'Nimmt deine letzten Schritte zurück, der Knopf daneben stellt sie wieder her. Auch mit Strg Z. Was andere inzwischen geändert haben, bleibt.' },
      { at: '.bar [data-act="view-help"]', title: 'Hilfe zu jeder Ansicht', text: 'Das Fragezeichen erklärt immer die Ansicht, in der du gerade bist.' },
      { at: '.foot .links', title: 'Hilfe und Einstellungen', text: 'Hier findest du das Handbuch und deine Einstellungen.', wide: true },
      { at: '#saved', ...solo, title: 'Deine Daten bleiben bei dir', text: 'Alles liegt in einer Datei auf deinem Rechner und sonst nirgends. Federwerk wird nicht gehostet, und niemand liest mit. Hier siehst du, dass alles gespeichert ist.', wide: true },
      { at: '#saved', ...team, title: 'Deine Daten bleiben hier', text: 'Alles liegt auf dem Server, den du gerade benutzt, und sonst nirgends. Hier steht, ob alles gespeichert ist.', wide: true },
      { at: '#saved', ...demo, title: 'Deine Daten bleiben hier', text: 'Die Demo speichert nur in diesem Browser. Nichts wird hochgeladen. Was du behalten willst, sicherst du auf der Projektseite als Datei.', wide: true },
    ],
    more: [['Speichern', 'Du musst nichts speichern. Jede Änderung ist nach einem Augenblick gesichert, das steht dann unten am Einband.'], ['Ohne Netz', 'Fällt das Netz aus, arbeitest du einfach weiter. Federwerk merkt sich deine Änderungen und trägt sie nach.', 'team'], ['Ohne Netz', 'Federwerk braucht kein Netz. Nur der Abgleich mit Google Docs und eine KI im Netz ruhen, bis du wieder verbunden bist.', 'solo'], ['Womit anfangen?', 'Lege zwei Figuren an und verbinde sie mit einem Faden. Oder öffne den Schreibmodus und schreib los. Zwei Beispiele im Bücherregal zeigen, wie ein kleines und ein großes Projekt aussehen: die Kurzgeschichte „Regal 14“ und der Roman „Das Licht von Rabenoog“.']],
  },
  {
    id: 'netz', title: 'Beziehungsnetz', route: 'netz', lead: 'Wer hängt mit wem zusammen, und wie ändert sich das im Lauf der Geschichte? Jede Beziehung ist ein gestickter Faden.',
    steps: [
      { at: '#net-svg', title: 'Figuren und Orte', text: 'Runde Bilder sind Figuren, eckige sind Orte. Ziehe sie, wohin du willst. Ein Klick zeigt alles Weitere rechts. Mit dem Mausrad zoomst du, ein Doppelklick auf eine freie Stelle legt eine neue Figur an.', wide: true },
      { at: '.node.sel .needle', open: 'lead', title: 'Einen Faden knüpfen', text: 'Fährst du über eine Figur, erscheint ein rotes Plus. Ziehe davon eine Linie zu einer anderen Figur oder einem Ort.' },
      { at: '.legend', title: 'Fadenarten', text: 'Jede Art hat ihre Farbe und ihren Stich: Kette für Familie, Zickzack für Konflikt, Punkte für Geheimnis. Ein Klick blendet eine Art aus und wieder ein.' },
      { at: '#clock .track', ...e, title: 'Der rote Faden', text: 'Mit diesem Regler gehst du durch die Geschichte. Das Netz zeigt immer den Stand nach der gewählten Szene. Kleine Knoten markieren Szenen, in denen sich etwas ändert.' },
      { at: '#clock .play', ...e, title: 'Abspielen', text: 'Lässt die Geschichte Szene für Szene ablaufen. Die Leertaste startet und hält an, die Pfeiltasten gehen einzelne Szenen weiter.' },
      { at: '#clock .now', ...e, title: 'Wo du gerade bist', text: 'Zeigt die gewählte Szene. Ein Klick öffnet sie.' },
      { at: '.tools .seg', ...e, title: 'Beziehungen oder gemeinsame Szenen', text: '„Beziehungen“ zeigt die Fäden, die du geknüpft hast. „Gemeinsame Szenen“ zählt, wie oft sich zwei begegnen: je dicker, desto öfter.' },
      { at: '.tools .toggles', ...e, title: 'Ebenen', text: 'Blendet Figuren, Orte, Gegenstände und Gruppen einzeln ein und aus. Gruppen erscheinen als Umrandung um ihre Mitglieder.' },
      { at: '.zoom', title: 'Ansicht', text: 'Von links nach rechts: alle Fäden beschriften, neu ordnen, alles zeigen, kleiner, größer. Neu ordnen lässt sich rückgängig machen.' },
      { at: '.inspector .ihead', open: 'lead', title: 'Die Seitenleiste', text: 'Hier änderst du Name und Kurzbeschreibung. Ein Klick auf das Bild öffnet den Porträt-Baukasten.' },
      { at: '.inspector .rows', open: 'lead', title: 'Fäden einer Figur', text: 'Alle Verbindungen auf einen Blick. Ein Klick auf eine Zeile öffnet den Faden.' },
      { at: '.inspector .strip', open: 'lead', title: 'Auftritte', text: 'Jedes Feld ist eine Szene. Farbige Felder sind Auftritte, ein dunkler Fuß heißt: Hier wird aus dieser Sicht erzählt.' },
      { at: '.inspector .check:has([data-change="off-net"])', open: 'lead', ...e, title: 'Im Netz zeigen', text: 'Nimm den Haken heraus, wenn eine Figur das Netz nur füllt. Sie bleibt überall sonst erhalten.' },
      { at: '.inspector .phases', open: 'bond', title: 'Wendungen', text: 'Ein Faden kann sich ändern. Jede Wendung gilt ab einer Szene und hat eigene Art, Beschreibung und Stärke. Die Stärke bestimmt, wie dick der Faden gezeichnet wird.' },
      { at: '.inspector [data-act="phase-add"]', open: 'bond', ...e, title: 'Wendung hinzufügen', text: 'Stelle zuerst den Regler auf die Szene, in der sich etwas ändert. Dann legst du die Wendung mit einem Klick genau dort an.' },
    ],
    more: [['Familie', 'Bei Fäden der Art „Familie“ wählst du zusätzlich Elternteil, Paar oder Geschwister. Daraus zeichnet sich im Expertenmodus der Stammbaum.'], ['Ab wann ein Faden gilt', 'Im Expertenmodus kann ein Faden auch erst in einer bestimmten Szene beginnen. Vorher ist er im Netz unsichtbar.']],
  },
  {
    id: 'faeden', ...e, title: 'Erzählfäden', route: 'faeden', lead: 'Jede Figur läuft als farbige Linie durch die Szenen. Wo sich Linien treffen, begegnen sich Figuren an einem Ort.',
    steps: [
      { at: '.sgrid', title: 'So liest du das Bild', text: 'Spalten sind Szenen, Zeilen sind Orte. Eine dicke Linie heißt anwesend, eine gepunktete: Die Figur war zuletzt hier. Ein heller Punkt markiert die Perspektive.', wide: true },
      { at: '.castbar', title: 'Eine Figur verfolgen', text: 'Wähle eine Figur, und die anderen treten zurück.' },
      { at: '.tools .seg:first-of-type', title: 'Fäden oder Matrix', text: 'Die Matrix zeigt dasselbe als Tabelle. Ein Klick auf ein Feld nimmt eine Figur in die Szene auf oder heraus. So legst du Besetzungen am schnellsten fest.' },
      { at: '.tools .seg:last-of-type', title: 'Reihenfolge', text: '„Wie erzählt“ folgt deinen Kapiteln. „Wie geschehen“ ordnet nach Datum, Rückblenden wandern dann an ihre wirkliche Stelle.' },
    ],
  },
  {
    id: 'karte', ...e, title: 'Karte', route: 'karte', lead: 'Deine Orte auf einer Karte, und darauf die Figuren, wie sie mit der Geschichte wandern.',
    steps: [
      { at: '#map-svg', title: 'Orte und Figuren', text: 'Die runden Figuren stehen dort, wo sie nach der gewählten Szene sind. Klickst du eine an, siehst du ihren Weg bis hierher.', wide: true },
      { at: '#clock .track', title: 'Durch die Geschichte', text: 'Derselbe rote Faden wie im Beziehungsnetz. Bewege ihn, und die Figuren ziehen weiter.' },
      { at: '.tools [data-act="map-move"]', title: 'Orte verschieben', text: 'Solange dieser Knopf aktiv ist, kannst du die Orte an ihre Stelle ziehen. Danach sind sie wieder fest.' },
      { at: '.tools .file', title: 'Eigene Karte', text: 'Lade ein Bild deiner Karte hoch, zum Beispiel eine Skizze oder einen Stadtplan. Ohne Bild ordnet Federwerk die Orte nebeneinander an.' },
      { at: '.zoom', title: 'Ansicht', text: 'Alles zeigen, kleiner, größer. Das Mausrad und zwei Finger zoomen auch.' },
    ],
    more: [['Neue Orte', 'Orte, die noch nicht auf der Karte liegen, warten links oben. Ein Klick setzt sie in die Mitte, von dort ziehst du sie an ihren Platz.']],
  },
  {
    id: 'stammbaum', ...e, title: 'Stammbaum', route: 'stammbaum', lead: 'Zeichnet sich selbst aus den Fäden der Art „Familie“.',
    steps: [
      { at: '#tree-svg', title: 'Generationen', text: 'Oben stehen die Ältesten. Ketten verbinden Paare, Linien führen zu den Kindern. Ein Klick auf eine Person öffnet sie rechts.', wide: true },
      { at: '.tools [data-act="tree-threads"]', title: 'Andere Fäden zeigen', text: 'Legt Liebe, Konflikte und Geheimnisse über den Stammbaum. So siehst du, was quer zur Familie läuft.' },
      { at: '#clock .track', title: 'Stand der Geschichte', text: 'Auch diese Fäden folgen dem Regler.' },
    ],
    more: [['Verwandtschaft anlegen', 'Knüpfe einen Faden, wähle „Familie“ und dann Elternteil, Paar oder Geschwister. Bei „Elternteil“ ist die erste Person der Vater oder die Mutter der zweiten.']],
  },
  {
    id: 'figuren', title: 'Figuren', route: 'figuren', lead: 'Alle Figuren mit Gesicht, sortiert nach ihrer Rolle.',
    steps: [
      { at: '.bio', title: 'Eine Figur öffnen', text: 'Ein Klick öffnet das ganze Blatt der Figur. Die farbigen Zahlen zählen ihre Fäden nach Art.' },
      { at: '.filter', ...e, title: 'Suchen und filtern', text: 'Tippe einen Namen oder Beruf. Die Schlagwörter daneben filtern die Liste, ein zweiter Klick hebt den Filter auf.' },
      { at: '.filter', ...s, title: 'Suchen', text: 'Tippe einen Namen, einen Beruf oder ein Wort aus der Beschreibung.' },
      { at: '.bigpic', path: 'sheet', title: 'Das Bild', text: 'Öffnet den Porträt-Baukasten mit Haut, Haaren, Bart, Kleidung und Hintergrund. Oder du lädst ein eigenes Bild hoch.' },
      { at: '.sside .field:nth-of-type(1)', path: 'sheet', ...e, title: 'Auch bekannt als', text: 'Spitznamen, durch Komma getrennt. Federwerk erkennt sie in deinem Text.' },
      { at: '.sside .field:nth-of-type(2)', path: 'sheet', ...e, title: 'Schlagwörter', text: 'Frei wählbar. Danach filterst du die Übersicht.' },
      { at: '.sside .field:has(.dots)', path: 'sheet', title: 'Farbe', text: 'In dieser Farbe läuft die Figur durch Erzählfäden, Karte und Spannungsbogen.' },
      { at: '.ego', path: 'sheet', title: 'Kleines Netz', text: 'Alle Verbindungen dieser Figur am Ende der Geschichte. Ein Klick auf Bild oder Faden öffnet Einzelheiten.' },
      { at: '.fset:nth-of-type(1)', path: 'sheet', title: 'Steckbrief', text: 'Rolle, Beruf, Aussehen. Die Rolle bestimmt, wie groß das Bild im Netz ist.' },
      { at: '.fset:nth-of-type(2)', path: 'sheet', title: 'Was die Figur antreibt', text: 'Was sie will, was sie fürchtet und was sie verbirgt. Hier entscheidet sich, ob eine Figur trägt.' },
      { at: '.fset:has(.devs)', path: 'sheet', ...e, title: 'Entwicklung', text: 'Halte fest, was sich ab welcher Szene in der Figur verändert. Im Schreibmodus siehst du den Stand, der gerade gilt.' },
      { at: '.fset:has(.custom)', path: 'sheet', ...e, title: 'Eigene Felder', text: 'Dir fehlt etwas? Lege Felder mit eigener Bezeichnung an.' },
      { at: '.fset.interview', path: 'sheet', ...e, title: 'Interview', text: 'Zehn Fragen, die du in der Stimme der Figur beantwortest. Das hilft, wenn sie noch fremd wirkt.' },
    ],
    more: [['Namen vorschlagen', 'Beim Anlegen einer Figur würfelt Federwerk auf Wunsch Namen aus vier Töpfen: Norddeutsch, Heute, Um 1900 und Fantasy.']],
  },
  {
    id: 'orte', title: 'Orte', route: 'orte', lead: 'Schauplätze mit Stimmung und Sinneseindrücken.',
    steps: [
      { at: '.sight', title: 'Einen Ort öffnen', text: 'Auf dem Blatt beschreibst du, wie es dort aussieht und klingt. Im Schreibmodus steht das neben deinem Text.' },
      { at: '.region', ...e, title: 'Orte in Orten', text: 'Auf dem Blatt legst du unter „Liegt in“ fest, wozu ein Ort gehört. Die Übersicht gruppiert sie danach.', wide: true },
      { at: '.sfoot', title: 'Wer hierherkommt', text: 'Zählt die Szenen an diesem Ort und zeigt, wer dort auftritt.' },
    ],
  },
  {
    id: 'lexikon', ...e, title: 'Lexikon', route: 'lexikon', lead: 'Alles Übrige deiner Welt: Gruppen, Gegenstände, Weltwissen und Notizen.',
    steps: [
      { at: '.tools .seg', title: 'Vier Bereiche', text: 'Gruppen umranden ihre Mitglieder im Netz. Gegenstände können in Szenen auftauchen. Weltwissen hält Regeln und Geschichte fest. Notizen nehmen Recherche und Einfälle auf.' },
      { at: '.tools [data-act="new-entity"]', title: 'Neuer Eintrag', text: 'Legt einen Eintrag in dem Bereich an, den du gerade siehst.' },
      { at: '.entry', title: 'Eintrag öffnen', text: 'Bei Gruppen wählst du auf dem Blatt die Mitglieder und ob die Gruppe im Netz erscheint.' },
    ],
  },
  {
    id: 'notizen', ...s, title: 'Notizen', route: 'notizen', lead: 'Recherche, Einfälle und offene Fragen.',
    steps: [
      { at: '.tools [data-act="new-entity"]', title: 'Neue Notiz', text: 'Eine Notiz hat Titel, Text und auf Wunsch einen Link zur Quelle.' },
      { at: '.entry', title: 'Notiz öffnen', text: 'Ein Klick öffnet das Blatt zum Lesen und Ändern.' },
    ],
  },
  {
    id: 'kapitel', title: 'Kapitel und Szenen', route: 'kapitel', lead: 'Der Aufbau deines Buches, von oben nach unten so, wie es gelesen wird.',
    steps: [
      { at: '.chapter header', title: 'Ein Kapitel', text: 'Den Titel änderst du direkt hier. Rechts siehst du, wie viele Wörter geschrieben sind und wie viele es werden sollen.' },
      { at: '.chapter .doc', title: 'Schreiben', text: 'Führt zum Text dieses Kapitels. Gehört ein Google Doc dazu, steht daneben der Weg dorthin.' },
      { at: '.chapter [data-act="chapter-menu"]', ...e, title: 'Kapitel bearbeiten', text: 'Akt, Wortziel und Band festlegen, das Kapitel verschieben oder löschen.' },
      { at: '.chapter [data-act="chapter-menu"]', ...s, title: 'Kapitel bearbeiten', text: 'Wortziel festlegen, das Kapitel verschieben oder löschen.' },
      { at: '.srow', title: 'Eine Szene', text: 'Ziehe sie am Griff an eine andere Stelle, auch in ein anderes Kapitel. Ein Klick auf den Titel öffnet sie rechts.' },
      { at: '.srow .sstat', title: 'Stand einer Szene', text: 'Von „Idee“ bis „Fertig“. Danach rechnet der Fortschritt.' },
      { at: '.addrow', title: 'Szene hinzufügen', text: 'Legt eine Szene am Ende dieses Kapitels an.' },
      { at: '.after-list', title: 'Kapitel und Gliederung', text: 'Neue Kapitel legst du hier an. „Gliederung einfügen“ macht aus einem Text mit # vor den Kapiteln eine fertige Struktur.' },
      { at: '.inspector .ihead', open: 'scene', title: 'Die Szene im Einzelnen', text: 'Alles zur gewählten Szene. Änderungen gelten sofort überall.' },
      { at: '.inspector .two:has([data-bind$=":pov"])', open: 'scene', title: 'Stand und Perspektive', text: 'Aus wessen Sicht wird erzählt? Die Perspektive erscheint in allen Ansichten.' },
      { at: '.inspector .when', open: 'scene', title: 'Datum und Uhrzeit', text: 'Wann die Szene in der Geschichte spielt. Daraus rechnet Federwerk das Alter der Figuren und prüft, ob alles zusammenpasst.' },
      { at: '.inspector .check:has([data-bind$=":flashback"])', open: 'scene', ...e, title: 'Rückblende', text: 'Setze den Haken, wenn die Szene absichtlich in der Zeit zurückspringt.' },
      { at: '.inspector section:has([data-kind="cast"])', open: 'scene', title: 'Wer dabei ist', text: 'Die Besetzung. Sie bestimmt Auftritte, gemeinsame Szenen und die Wege auf der Karte.' },
      { at: '.inspector section:has(.chip.thread)', open: 'scene', ...e, title: 'Handlungsstränge', text: 'Eine Szene kann mehrere Stränge voranbringen. Der erste gibt ihr die Farbe.' },
      { at: '.inspector section:has([data-bind$=":goal"])', open: 'scene', ...e, title: 'Aufbau und Spannung', text: 'Ziel, Hindernis, Ausgang. Der Regler darunter setzt die Spannung von 1 bis 10 für den Spannungsbogen.' },
      { at: '.inspector section:has(.moods)', open: 'scene', ...e, title: 'Wie es ihnen danach geht', text: 'Links schlecht, rechts gut. Daraus entstehen die Verläufe der Figuren im Spannungsbogen.' },
      { at: '.inspector .two:has([data-bind$=":words"], output.num)', open: 'scene', title: 'Wörter', text: 'Federwerk zählt die Wörter im Text von allein. Solange eine Szene keinen hat, kannst du eine Zahl eintragen.' },
      { at: '.inspector .two:has(.movers)', open: 'scene', title: 'Verschieben', text: 'Kapitel wechseln oder die Szene Schritt für Schritt nach vorn und hinten rücken.' },
    ],
  },
  {
    id: 'raster', ...e, title: 'Plotraster', route: 'raster', lead: 'Handlungsstränge als Zeilen, Kapitel als Spalten, Szenen als Karten.',
    steps: [
      { at: '.pgrid', title: 'Karten legen', text: 'Ziehe eine Szene in ein anderes Kapitel oder einen anderen Strang. Blasse Karten laufen in einem weiteren Strang nur mit.', wide: true },
      { at: '.prowhead', title: 'Ein Strang', text: 'Name und Notiz änderst du direkt. Der farbige Punkt wechselt die Farbe, der Papierkorb löscht den Strang, die Szenen bleiben.' },
      { at: '.padd', title: 'Szene anlegen', text: 'Das Plus in einem Feld legt eine Szene genau hier an.' },
      { at: '.prowhead.add', title: 'Neuer Strang', text: 'Fügt unten eine Zeile an.' },
    ],
  },
  {
    id: 'zeitachse', ...e, title: 'Zeitachse', route: 'zeitachse', lead: 'Oben, wie erzählt wird. Unten, wie es geschehen ist.',
    steps: [
      { at: '.rails', title: 'Zwei Schienen', text: 'Kreuzen sich die Linien, wird nicht der Reihe nach erzählt. Szenen ohne Datum stehen nur oben.', wide: true },
      { at: '.chrono', title: 'Die Tabelle', text: 'Alle Szenen und Ereignisse in zeitlicher Folge, mit dem Alter jeder Figur an diesem Tag.', wide: true },
      { at: '.tools [data-act="event"]', title: 'Ereignis', text: 'Für alles, was vor oder neben dem Buch geschah. Ein Klick auf ein Ereignis in der Tabelle ändert es.' },
      { at: '.tools [data-act="time-life"]', title: 'Geburt und Tod', text: 'Zeigt zusätzlich die Lebensdaten deiner Figuren.' },
    ],
    more: [['Andere Kalender', 'Spielt deine Geschichte in einer erfundenen Welt, legst du auf der Projektseite einen eigenen Kalender mit Monaten und Wochentagen an.']],
  },
  {
    id: 'spannungsbogen', ...e, title: 'Spannungsbogen', route: 'spannungsbogen', lead: 'Der Verlauf der Spannung, das Befinden der Figuren und die Wendepunkte.',
    steps: [
      { at: '#arc-svg', title: 'Die Kurve', text: 'Jeder Punkt ist eine Szene. Ziehe ihn nach oben oder unten. Die Zahlen darüber sind die Wendepunkte deiner Vorlage, die Linie zeigt zur zugeordneten Szene.', wide: true },
      { at: '.fortunes', title: 'Wie es den Figuren geht', text: 'Wähle bis zu vier Figuren. Auch diese Punkte lassen sich ziehen.' },
      { at: '.beats header', title: 'Vorlage', text: 'Drei Akte, 15 Beats, Heldenreise, Krimi, Liebesroman und mehr. Beim Wechsel ordnest du die Szenen neu zu.' },
      { at: '.beats li', title: 'Wendepunkte zuordnen', text: 'Wähle die Szene, die diesen Punkt erfüllt. Federwerk sagt dir, ob sie früher oder später liegt als üblich.' },
    ],
  },
  {
    id: 'andeutungen', ...e, title: 'Andeutungen', route: 'andeutungen', lead: 'Was du früh zeigst und später auflöst.',
    steps: [
      { at: '.seeds svg', title: 'Bögen', text: 'Links beginnt der Bogen mit der Andeutung, rechts endet er mit der Auflösung. Offene Enden hängen lose in der Luft.' },
      { at: '.seed', title: 'Eine Andeutung', text: 'Wähle, in welcher Szene sie auftaucht und wo sie aufgelöst wird. Im Schreibmodus erinnert dich Federwerk daran.' },
      { at: '.tools [data-act="seed-new"]', title: 'Neue Andeutung', text: 'Legt eine weitere an.' },
    ],
  },
  {
    id: 'schreiben', title: 'Schreibmodus', route: 'schreiben', lead: 'Links dein Text, rechts alles, was du für diese Szene im Kopf haben musst.',
    steps: [
      { at: '.wnav', open: 'text', title: 'Kapitel und Szene', text: 'Wähle, woran du schreibst. Das Plus legt eine neue Szene an.' },
      { at: '.sheet .pagebox', open: 'text', title: 'Dein Text', text: 'Schreib einfach los, gespeichert wird von allein. Namen, die Federwerk kennt, sind unterstrichen. Hältst du Strg gedrückt, öffnet ein Klick darauf den Eintrag.', wide: true },
      { at: '.wcount', open: 'text', title: 'Wörter', text: 'Zählt mit, während du schreibst: diese Szene, ihr Ziel und was heute dazugekommen ist.' },
      { at: '.wtools', open: 'text', title: 'Werkzeuge', text: 'Kursiv, fett und drei Sternchen als Absatztrenner. Mehr braucht ein Manuskript nicht.' },
      { at: '.calmbtn', open: 'text', title: 'Nur der Text', text: 'Blendet alles andere aus. Die Taste Esc bringt es zurück.' },
      { at: '.mate .found', open: 'text', title: 'Im Text gefunden', text: 'Taucht jemand im Text auf, der nicht zur Szene gehört, fragt Federwerk nach: „Ist dabei“ nimmt ihn in die Besetzung auf, „Nur erwähnt“ merkt sich das.' },
      { at: '.mate section:has(.mrole)', open: 'text', title: 'Wer im Raum ist', text: 'Die Besetzung mit ihrem Stand in dieser Szene, ihrer Sprechweise und den Fäden zwischen ihnen.' },
      { at: '.mate section:has(.todo)', open: 'text', ...e, title: 'Nicht vergessen', text: 'Andeutungen, die hier gesetzt oder aufgelöst werden sollen.' },
      { at: '.mate section:has([data-bind$=":note"])', open: 'text', title: 'Notiz', text: 'Für alles, was dir beim Schreiben einfällt.' },
      { at: '.wgoogle', open: 'text', ...full, title: 'Google Docs, wenn du magst', text: 'Auf Wunsch gleicht Federwerk deinen Text mit einem Google Doc ab, in beide Richtungen. Nötig ist das nicht.' },
    ],
    more: [
      ['Frühere Textstände', 'Hinter dem Uhr-Symbol liegen frühere Fassungen jeder Szene: etwa alle zwanzig Minuten eine, und immer eine, bevor viel gelöscht wird. Du kannst sie lesen, kopieren und zurückholen.', 'full'],
      ['Beim Tippen', 'Aus geraden Anführungszeichen werden die, die du auf der Projektseite gewählt hast. Zwei Bindestriche werden ein Gedankenstrich, drei Punkte ein Auslassungszeichen. *Wort* wird kursiv, **Wort** fett. Umschalt und Eingabe beginnen eine neue Zeile im selben Absatz.'],
      ['Text von woanders', 'Eingefügter Text behält Kursives und Fettes. Schriften, Farben und Größen fallen weg. Eingefügte Wörter zählen nicht als heute geschrieben.'],
      ['Zu zweit an einer Szene', 'Schreiben zwei zugleich an derselben Szene, führt Federwerk ihre Absätze zusammen. Über dem Text steht, wer noch da ist.', 'team'],
    ],
  },
  {
    id: 'pinnwand', ...e, title: 'Pinnwand', route: 'pinnwand', lead: 'Eine freie Fläche für Gedanken, Bilder und Einträge.',
    steps: [
      { at: '.canvas.board', title: 'Anheften', text: 'Ein Doppelklick auf eine freie Stelle heftet einen Zettel an. Ziehe alles, wohin du willst. Vom roten Plus ziehst du Fäden zwischen den Zetteln, ein Klick auf einen Faden löst ihn.', wide: true },
      { at: '.tools', title: 'Zettel, Eintrag, Bild', text: 'Hefte neben Zetteln auch Figuren, Orte oder eigene Bilder an.' },
      { at: '.zoom', title: 'Ansicht', text: 'Alles zeigen, kleiner, größer.' },
    ],
  },
  {
    id: 'pruefung', ...e, title: 'Prüfung', route: 'pruefung', lead: 'Federwerk liest deinen Plan gegen und meldet, was nicht zusammenpasst.',
    steps: [
      { at: '.checks .sum', title: 'Überblick', text: 'Widersprüche sind sicher falsch, offene Enden fehlt noch etwas, Hinweise sind oft Absicht. Die Zahl am Einband zählt die ersten beiden.' },
      { at: '.issue', title: 'Ein Fund', text: 'Die Knöpfe führen zur betroffenen Szene oder Figur. „Ist Absicht“ räumt den Fund weg, unten holst du ihn zurück.' },
    ],
    more: [['Was geprüft wird', 'Figuren an zwei Orten zugleich, Tote und Ungeborene, die auftreten, Zeitsprünge ohne Rückblende, Andeutungen ohne Auflösung, Szenen ohne Ort oder Perspektive, Figuren, die verschwinden, Stränge mit langer Pause, ähnliche Namen und Namen im Text, die in der Besetzung fehlen. Szenen mit dem Stand „Idee“ lässt Federwerk dabei aus.']],
  },
  {
    id: 'fortschritt', title: 'Fortschritt', route: 'fortschritt', lead: 'Wie weit das Buch ist, und ob du im Plan liegst.',
    steps: [
      { at: '.bookblock', title: 'Der Buchblock', text: 'Jede Säule ist ein Kapitel. Die Höhe ist das Ziel, die Füllung der geschriebene Teil.' },
      { at: '.facts', title: 'Zahlen', text: 'Dein Schnitt an Schreibtagen, Tage in Folge und was pro Tag nötig ist, um rechtzeitig fertig zu werden.' },
      { at: '.daily', title: 'Tage', text: 'Die letzten sechs Wochen. Die gestrichelte Linie ist dein Tagesziel.' },
      { at: '.logform', title: 'Von Hand eintragen', text: 'Hast du woanders geschrieben, trägst du die Wörter des Tages hier nach.' },
      { at: '.goals', title: 'Ziele', text: 'Umfang, Tagesziel und Termin. Alles andere rechnet Federwerk aus.' },
    ],
  },
  {
    id: 'regal', title: 'Bücherregal', route: 'regal', lead: 'Alle deine Projekte, und wie sie zusammengehören.',
    steps: [
      { at: '.bk.on .cover', title: 'Ein Projekt', text: 'Jedes Buch ist ein Projekt mit eigenen Figuren, Orten und Szenen. Ein Klick öffnet es. Das rote Band zeigt, welches gerade offen ist.' },
      { at: '.bk.on [data-act="book-menu"]', title: 'Mehr zu einem Buch', text: 'Eine Fortsetzung oder Vorgeschichte anlegen, mit einem anderen Projekt verbinden, exportieren oder löschen.' },
      { at: '.newbk', title: 'Neues Projekt', text: 'Auch mehrere auf einmal. Bei jedem wählst du, ob es für sich steht, eine Fortsetzung oder Vorgeschichte ist oder im selben Universum spielt. Figuren, Orte und Weltwissen nimmst du auf Wunsch gleich mit.' },
      { at: '.shelfpage .btnrow', title: 'Verbinden und einlesen', text: 'Verbindet das geöffnete Projekt mit einem, das es schon gibt. „Projekt einlesen“ öffnet eine gesicherte Datei.' },
    ],
    more: [
      ['Wie Verbundenes steht', 'Verbundene Geschichten stehen in der Reihenfolge der Handlung nebeneinander. Der Faden dazwischen zeigt, was sie verbindet: Kette für Fortsetzung, lange Stiche für Vorgeschichte, Punkte für dasselbe Universum.'],
      ['Einträge übernehmen', 'Auf der Projektseite holst du Figuren, Orte und anderes aus einem verbundenen Projekt. Das sind Kopien: Was du hier änderst, ändert das andere Buch nicht. Hat sich dort etwas getan, bringst du die Kopie auf Wunsch auf den neuen Stand.'],
      ['Projekt oder Band?', 'Bände eines Projekts teilen sich alles, auch Figuren und Zeitachse. Nimm Bände, wenn du eine Geschichte in mehreren Teilen erzählst. Nimm eigene Projekte, wenn jede Geschichte für sich stehen soll.'],
    ],
  },
  {
    id: 'projekt', title: 'Projektseite', route: 'projekt', lead: 'Angaben zum Buch, Verbindungen, Mitwirkende und Export.',
    steps: [
      { at: '.premise', title: 'Worum es geht', text: 'Titel, ein Satz zur Geschichte, Genre und Themen. Name, Sprache und Anführungszeichen gelten für deinen Text und den Export.' },
      { at: '.ties', title: 'Gehört zu', text: 'Womit diese Geschichte verbunden ist. Von dort übernimmst du Figuren, Orte und anderes.' },
      { at: '.gdocs', ...full, title: 'Google Docs', text: 'Freiwillig: Gleicht deinen Text mit einem Dokument pro Band ab. Hier siehst du, wann das zuletzt geschah und ob etwas fehlt.' },
      { at: '.folk', ...team, title: 'Wer mitmacht', text: 'Lade andere per Link ein. Wer mitschreibt, darf alles ändern. Wer liest, darf kommentieren. Die Rolle änderst du jederzeit.' },
      { at: '.vols', ...e, title: 'Bände', text: 'Für Reihen. Alle Bände teilen sich Figuren, Orte und Weltwissen.' },
      { at: '.cal', ...e, title: 'Kalender', text: 'Für erfundene Welten: eigene Monate, Wochentage und Jahreszählung. Alle Daten der Geschichte richten sich danach.' },
      { at: 'section:has([data-act="history"])', ...full, title: 'Verlauf und Zwischenstände', text: 'Wer hat was geändert? Und wenn ein Umbau schiefgeht, holst du einen früheren Zwischenstand zurück.' },
      { at: '.files', title: 'Exportieren und sichern', text: 'Manuskript und Story-Bibel als PDF oder Markdown. Das ganze Projekt sicherst du als Datei, die sich wieder einlesen lässt.' },
    ],
  },
  {
    id: 'einstellungen', title: 'Einstellungen', route: 'einstellungen', lead: 'Alles, was nur für dich gilt.',
    steps: [
      { at: '.set-mode', title: 'Einfach oder Experte', text: 'Wie viel Federwerk dir zeigt. Dasselbe wie der Schalter am Einband.' },
      { at: '.set-lang', title: 'Sprache', text: 'Deutsch oder Englisch. Das gilt für die Oberfläche. Die Sprache deines Buches wählst du auf der Projektseite.' },
      { at: '.set-look', title: 'Darstellung', text: 'Hell, dunkel oder wie dein Gerät. Wer es größer mag, wählt die große Schrift.' },
      { at: '.set-help', title: 'Rundgang und Handbuch', text: 'Starte den Rundgang neu, ganz oder ab einem bestimmten Kapitel.' },
      { at: '.set-data', title: 'Deine Daten', text: 'Hier steht, wo deine Daten liegen und was diesen Ort verlässt: nichts, solange du weder Google noch eine KI verbindest.' },
      { at: '.set-data .btnrow', ...solo, title: 'Sicherung', text: 'Sichert alles in einer Datei und holt es von dort zurück. Eine Kopie pro Tag macht Federwerk von allein.' },
      { at: '.set-ai', ...solo, title: 'KI-Hilfe', text: 'Wähle einen Dienst oder ein Modell auf deinem eigenen Rechner. Ohne KI funktioniert alles andere genauso.' },
      { at: '.set-ai', ...team, title: 'KI-Hilfe', text: 'Blendet die KI-Knöpfe ein oder aus. Ohne sie funktioniert alles andere genauso.' },
      { at: '.set-ai', ...demo, title: 'KI-Hilfe', text: 'Blendet die KI-Knöpfe ein oder aus. Ohne sie funktioniert alles andere genauso.' },
      { at: '.set-google', ...solo, title: 'Google', text: 'Hier trägst du einmalig deine Zugangsdaten ein und verbindest dann dein Konto.' },
      { at: '.set-google', ...team, title: 'Google', text: 'Verbindet dein Google-Konto oder trennt es wieder.' },
      { at: '.set-account', ...team, title: 'Konto', text: 'Name, Passwort und Abmelden, auch auf anderen Geräten.' },
      { at: '.set-server', where: 'admin', title: 'Server', text: 'Nur für die Verwaltung: Personen einladen, Passwörter zurücksetzen, Backups herunterladen und einspielen.' },
    ],
  },

  /* ---- chapters without a tour ---- */
  {
    id: 'zusammen', title: 'Zusammen arbeiten', lead: 'Mehrere Personen können gleichzeitig am selben Projekt arbeiten.', where: 'team',
    more: [
      ['Einladen', 'Auf der Projektseite erzeugst du einen Link. Er gilt sieben Tage und für eine Person. Wer ihn öffnet, legt ein Konto an oder meldet sich an und ist sofort dabei.'],
      ['Drei Rollen', 'Wem ein Projekt gehört, der darf alles, auch einladen und löschen. Wer mitschreibt, darf alles ändern. Wer liest, sieht alles und kommentiert.'],
      ['Gleichzeitig', 'Änderungen der anderen erscheinen nach einem Augenblick. Ändern zwei dasselbe Feld, gilt die letzte Eingabe. Oben in der Leiste siehst du, wer gerade da ist und wo.'],
      ['Kommentare', 'Zu jeder Figur, jedem Ort, jedem Faden und jeder Szene lässt sich unten in der Seitenleiste ein Kommentar schreiben. Die Sprechblase oben sammelt alle offenen.'],
    ],
  },
  {
    id: 'export', title: 'Exportieren', lead: 'Dein Buch zum Lesen, Drucken, Einreichen und Weiterarbeiten.',
    more: [
      ['Manuskript', 'Dein Text, Kapitel für Kapitel. Als PDF im Format eines Buches oder als Normseite mit 30 Zeilen zu 60 Zeichen, wie Verlage sie gern sehen. Als Markdown für andere Schreibprogramme.'],
      ['Story-Bibel', 'Figuren, Orte, Welt und Handlung zum Nachschlagen und Weitergeben. Geheimnisse lässt du auf Wunsch weg.'],
      ['Ganzes Projekt', 'Eine JSON-Datei mit allem, auch Bildern. Sie ist deine Sicherung und der Weg auf einen anderen Rechner oder Server.'],
      ['Wie das PDF entsteht', 'Das Programm erzeugt die Datei selbst und fragt nur, wohin damit.', 'solo'],
      ['Wie das PDF entsteht', 'Federwerk öffnet das Druckfenster, dort wählst du „Als PDF sichern“. Seitenzahlen setzen Chrome und Edge, Safari und Firefox lassen sie weg.', 'team'],
      ['Wie das PDF entsteht', 'Es öffnet sich das Druckfenster, dort wählst du „Als PDF sichern“. Wo die Demo nicht drucken darf, bekommst du eine Datei, die du im Browser öffnest und von dort druckst.', 'demo'],
    ],
  },
  {
    id: 'google', title: 'Google Docs dazuschalten', lead: 'Federwerk braucht kein Google. Schreibst du trotzdem gern dort, oder sollen andere dort mitlesen, gleicht es den Text ab.', where: 'full',
    more: [
      ['Was dabei entsteht', 'Ein Dokument pro Band, darin ein Tab pro Kapitel und eine Überschrift (Stil „Überschrift 2“) pro Szene. Darunter steht der Text. Neue Szenen und Kapitel trägt Federwerk nach.'],
      ['Was abgeglichen wird', 'Der Text, in beide Richtungen. Was du in Federwerk schreibst, steht nach einer kurzen Pause im Dokument. Was im Dokument dazukommt, holt Federwerk alle paar Minuten oder auf Knopfdruck. Kursives und Fettes bleibt erhalten.'],
      ['Wenn sich beide Seiten ändern', 'Federwerk führt die Absätze zusammen. Nur wo beide dieselbe Stelle geändert haben, gilt das Dokument. Deine Fassung liegt dann bei den früheren Textständen, und Federwerk sagt dir Bescheid.'],
      ['Titel und Reihenfolge', 'Legst du im Dokument eine neue Überschrift 2 an, wird daraus eine Szene. Titel folgen der Seite, auf der du sie zuletzt geändert hast. Ordnest du Szenen im Dokument um, zieht Federwerk nach. Umgekehrt verschiebt Federwerk keinen Text, sondern sagt dir auf der Projektseite, dass die Reihenfolge abweicht.'],
      ['Was nie passiert', 'Federwerk löscht und verschiebt in deinem Dokument keine Überschriften und keine Szenen. Löschst du eine Szene hier, bleibt sie dort stehen. Fehlt im Dokument eine Überschrift, meldet die Projektseite das und fügt sie auf Wunsch samt letztem Textstand wieder ein.'],
      ['Zugangsdaten anlegen', 'Das macht einmal, wer den Server verwaltet. Öffne console.cloud.google.com, lege ein Projekt an und schalte die „Google Docs API“ ein. Richte dann unter „Google Auth Platform“ den Zustimmungsbildschirm ein und erstelle einen Client vom Typ „Fernseher und Geräte mit begrenzter Eingabe“. Client-ID und Secret trägst du in die Datei .env ein und startest Federwerk neu. Die ausführliche Anleitung liegt im Projektordner unter docs/de/google.md.', 'team'],
      ['Zugangsdaten anlegen', 'Das machst du einmal. Öffne console.cloud.google.com, lege ein Projekt an und schalte die „Google Docs API“ ein. Richte dann unter „Google Auth Platform“ den Zustimmungsbildschirm ein und erstelle einen Client vom Typ „Fernseher und Geräte mit begrenzter Eingabe“. Client-ID und Clientschlüssel trägst du in den Einstellungen unter „Google“ ein. Jeden Schritt einzeln zeigt docs/de/google.md auf der GitHub-Seite von Federwerk.', 'solo'],
      ['Damit die Anmeldung nicht abläuft', 'Stelle die Veröffentlichung in der Google-Konsole auf „In Produktion“. Im Testbetrieb verlangt Google sonst alle sieben Tage eine neue Anmeldung. Die Warnung, dass die App nicht geprüft ist, kannst du bei deiner eigenen App übergehen.'],
      ['Zu mehreren schreiben', 'Ein Dokument gehört der Person, die es angelegt hat, und über ihr Konto läuft der Abgleich. Damit andere darin schreiben können, gibt sie es in Google Docs für sie frei.', 'team'],
      ['Vorhandene Manuskripte', 'Federwerk sieht nur Dokumente, die es selbst angelegt hat. Kopiere deinen Text in die Szenen in Federwerk oder im neuen Dokument unter die passenden Überschriften.'],
    ],
  },
  {
    id: 'ki', title: 'KI-Hilfe', lead: 'Ein Gesprächspartner für deinen Plan. Sie schreibt nicht für dich und übernimmt nichts von allein.',
    more: [
      ['Was sie kann', 'Mit einer Figur sprechen, Ideen für eine Szene sammeln, leere Felder vorschlagen, den Text einer Szene auswerten, die Handlung gegenlesen und Fragen zu deinem Projekt beantworten. Letzteres startest du über die Suche.'],
      ['Was verschickt wird', 'Nur wenn du fragst, und nur, was dafür nötig ist: Figurenblätter, Beziehungen und Zusammenfassungen. Den Text einer Szene schickt Federwerk nur beim Auswerten mit.'],
      ['Einschalten', 'Auf dem Server hinterlegt die Verwaltung einen Anbieter. Das kann ein Dienst im Netz sein oder ein Modell auf eigener Hardware, zum Beispiel mit Ollama. Danach erlaubt sie in jedem Projekt, wem es gehört. Die Anleitung liegt unter docs/de/ai.md.', 'team'],
      ['Einschalten', 'In den Einstellungen unter „KI-Hilfe“. Das kann ein Dienst im Netz sein oder ein Modell auf deinem eigenen Rechner, zum Beispiel mit Ollama. Dann verlässt auch hier nichts dein Gerät. Vor der ersten Frage in jedem Projekt fragt Federwerk noch einmal nach.', 'solo'],
      ['Einschalten', 'In der Demo antwortet Claude über deinen eigenen Zugang. Vor der ersten Frage wirst du um Erlaubnis gebeten.', 'demo'],
      ['Ausblenden', 'In den Einstellungen nimmst du die Knöpfe für dich ganz heraus.'],
    ],
  },
  {
    id: 'kalender', ...e, title: 'Eigene Kalender', lead: 'Für Geschichten, in denen der Mai nicht Mai heißt.',
    more: [
      ['Anlegen', 'Auf der Projektseite unter „Kalender“. Wähle eine Vorlage und ändere Monate, Tage und Wochentage. Darunter siehst du sofort, wie ein Datum aussieht.'],
      ['Was sich ändert', 'Alle Daten der Geschichte: Szenen, Ereignisse, Geburt und Tod. Alter, Abstände und Zeitachse rechnen mit deinem Kalender. Dein Abgabetermin bleibt in unserem.'],
      ['Beim Wechsel', 'Vorhandene Daten bleiben stehen. Passt eines nicht in den neuen Kalender, sagt Federwerk dir, wie viele du nachsehen musst.'],
    ],
  },
  {
    id: 'daten', title: 'Deine Daten', lead: 'Alles liegt bei dir und sonst nirgends.',
    more: [
      ['Kein Dienst, kein fremdes Konto', 'Federwerk wird nirgends gehostet. Es gibt keinen Dienst, bei dem du dich anmeldest, keine Statistik und keine Werbung. Der Quelltext ist offen, das lässt sich also nachprüfen.'],
      ['Wo sie liegen', 'In einer einzigen Datei auf deinem Rechner. Den Ordner öffnest du über das Menü „Hilfe“.', 'solo'],
      ['Wo sie liegen', 'In einer einzigen Datenbankdatei auf eurem Server. Wer ihn verwaltet, kommt an sie heran.', 'team'],
      ['Wo sie liegen', 'Im Speicher dieses Browsers. Löschst du die Browserdaten, sind sie weg. Sichere deshalb auf der Projektseite als Datei, was du behalten willst.', 'demo'],
      ['Was hinausgeht', 'Nur, was du selbst anstößt. Verbindest du Google Docs, gehen Titel und Text dorthin. Fragst du eine KI, gehen die nötigen Angaben an den Dienst, der dafür eingetragen ist. Sonst nichts. In den Einstellungen siehst du unter „Deine Daten“, was gerade gilt.'],
      ['Sicherungen', 'An jedem Tag, an dem du Federwerk benutzt, entsteht eine Kopie, die letzten sieben bleiben liegen. Zusätzlich sicherst du in den Einstellungen alles in einer Datei. Einzelne Projekte sicherst du auf der Projektseite.', 'solo'],
      ['Sicherungen', 'Jede Nacht entsteht eine Kopie, die letzten sieben bleiben liegen. Zusätzlich lädt die Verwaltung in den Einstellungen ein Backup herunter. Einzelne Projekte sicherst du auf der Projektseite als Datei.', 'team'],
      ['Zwischenstände', 'Unabhängig davon legt Federwerk in jedem Projekt täglich einen Zwischenstand zurück.', 'full'],
    ],
  },
  {
    id: 'tasten', title: 'Tastenkürzel', lead: 'Für alle, die die Hände auf der Tastatur lassen.',
    keys: [['Strg K oder /', 'Suchen'], ['N', 'Neu anlegen'], ['Strg Z', 'Rückgängig'], ['Strg Umschalt Z', 'Wiederholen'], ['?', 'Hilfe zur Ansicht'], ['Strg I und Strg B', 'Kursiv und fett im Text'], ['Strg Eingabe', 'Nächste Szene, während du schreibst'], ['Esc', 'Seitenleiste schließen'], ['Leertaste', 'Geschichte abspielen (Expertenmodus)'], ['← und →', 'Eine Szene zurück oder weiter (Expertenmodus)'], ['↑ und ↓', 'Spannung ändern, wenn ein Punkt gewählt ist']],
  },
]);

const HERE = { full: (a) => a.edition !== 'demo', team: (a) => a.edition === 'server', admin: (a) => a.edition === 'server' && a.admin, solo: (a) => a.edition === 'solo', demo: (a) => a.edition === 'demo' };
/** Does this chapter or step apply? about: { expert, edition: 'demo', 'solo' or 'server', admin } */
export const applies = (x, about) => (!x.only || (x.only === 'expert') === about.expert) && (!x.where || HERE[x.where](about));
/** The extra paragraphs of a chapter that are true here. */
export const moreOf = (c, about) => (c.more || []).filter(([, , where]) => !where || HERE[where](about));
export const chapterOf = (id) => GUIDE.find((c) => c.id === id);
/** The chapter that explains a route. */
export const chapterFor = (route) => GUIDE.find((c) => c.route === route && c.id !== 'start') || GUIDE[0];
