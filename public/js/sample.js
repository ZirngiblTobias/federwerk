// The example novel. It is original material written for this app, so every view
// has something real to show on first start.

import { today } from './calendar.js';
import { LANG, tr } from './i18n.js';

const P = (hair, style, more) => ({ hair, style, ...more });

const characters = [
  { id: 'jette', name: 'Jette Harms', aliases: ['Jettchen'], role: 'lead', color: '#D6273C', born: '1990-03-12', job: 'Uhrmacherin mit eigenem Laden in Hamburg', tags: ['Perspektive', 'Harms'],
    portrait: P('#B4502A', 'bob', { skin: 0, top: 'coat', topColor: '#17708F', back: '#F6CF8E', mouth: 'smirk' }),
    summary: 'Hat die Insel mit achtzehn verlassen und seitdem jede Uhr der Welt repariert, nur nicht die eigene Familie.',
    look: 'Schmal, kupferrotes Haar bis zum Kinn, eine Lupe an der Kordel um den Hals. Ölspuren an den Fingerkuppen.',
    habits: 'Zählt Stufen, Sekunden und Schritte. Stellt fremde Uhren nach, ohne zu fragen.', voice: 'Kurze Sätze. Antwortet auf Gefühle mit Technik.',
    want: 'Herausfinden, wer ihr den Chronometer geschickt hat, und dann sofort wieder abreisen.', need: 'Aufhören, die Vergangenheit der anderen zu reparieren, und einen eigenen Platz wählen.',
    lie: 'Wer bleibt, geht unter.', wound: 'Mit vier Jahren stand sie am Kai, als ihre Mutter die Fähre nahm.', fear: 'So zu werden wie ihr Vater: anwesend und unerreichbar.',
    strengths: 'Geduld, Genauigkeit, sie hört, wenn etwas nicht rund läuft.', weaknesses: 'Vertraut Dingen mehr als Menschen.', secret: 'Sie hat Thies damals einen Brief geschrieben und nie abgeschickt.',
    backstory: 'Aufgewachsen über der Werkstatt ihres Vaters. In der Schule war sie die Enkelin des Mannes, der die Margarethe auf dem Gewissen hat.',
    arc: [{ scene: 's02', text: 'Glaubt, dass ihr Großvater schuld ist.' }, { scene: 's09', text: 'Zweifelt zum ersten Mal an der offiziellen Geschichte.' }, { scene: 's15', text: 'Traut niemandem mehr und will abreisen.' }, { scene: 's17', text: 'Weiß, dass Tjark unschuldig war.' }, { scene: 's24', text: 'Bleibt, weil sie es will.' }],
    interview: { 0: 'Die Lupe meines Großvaters. Sie ist zerkratzt und ich sehe trotzdem alles damit.', 5: 'Niemanden. Ich stelle eine Uhr.' } },
  { id: 'thies', name: 'Thies Brodersen', aliases: [], role: 'lead', color: '#2B66C4', born: '1988-10-27', job: 'Hafenmeister und Wattführer', tags: ['Perspektive', 'Brodersen'],
    portrait: P('#DDB15C', 'short', { skin: 1, beard: 'full', hat: 'beanie', hatColor: '#C1443C', top: 'turtleneck', topColor: '#1F3A5F', back: '#BFE0DC' }),
    summary: 'Kennt jeden Priel mit Namen. Der Letzte seiner Familie, dem auf der Insel noch jemand traut.',
    look: 'Breit, wettergegerbt, rote Mütze zu jeder Jahreszeit.', voice: 'Redet langsam, macht Pausen, in denen andere sich verraten.',
    want: 'Den Hafen vor dem Verkauf bewahren.', need: 'Sich zwischen seinem Vater und der Wahrheit entscheiden.', lie: 'Schweigen ist dasselbe wie Loyalität.', wound: 'Jette ging ohne ein Wort.', secret: 'Er hat einen zweiten Schlüssel zum Turm.',
    arc: [{ scene: 's03', text: 'Hat Jette nicht verziehen.' }, { scene: 's10', text: 'Lässt sie wieder an sich heran.' }, { scene: 's16', text: 'Weiß vom falschen Feuer und verschweigt es.' }, { scene: 's22', text: 'Stellt sich gegen seine Familie.' }] },
  { id: 'klaas', name: 'Klaas Brodersen', aliases: ['Bürgermeister'], role: 'rival', color: '#3A3238', born: '1967-06-15', job: 'Bürgermeister von Rabenoog', tags: ['Brodersen', 'Inselrat'],
    portrait: P('#54352A', 'parted', { skin: 1, top: 'shirt', topColor: '#1F3A5F', back: '#F3D9CE' }),
    summary: 'Will den Leuchtturm an ein Hotel verkaufen, bevor jemand fragt, was 1986 darin geschah.',
    look: 'Zieht das linke Bein nach, wenn das Wetter umschlägt.', voice: 'Freundlich, vollständig, unverbindlich.',
    want: 'Den Turm loswerden und damit die Erinnerung.', need: 'Gestehen, was er mit neunzehn getan hat.', lie: 'Es war ein Befehl.', wound: 'Er hielt die Lampe.', secret: 'Er hat in jener Nacht das falsche Feuer am Strand gehalten.',
    arc: [{ scene: 's07', text: 'Merkt, dass sein Vater Angst hat.' }, { scene: 's12', text: 'Stößt den Pastor und läuft weg.' }, { scene: 's21', text: 'Bricht sein Schweigen.' }] },
  { id: 'enno', name: 'Enno Harms', aliases: [], role: 'support', color: '#6B4BB8', born: '1962-05-04', job: 'Uhrmacher der Insel', tags: ['Harms'],
    portrait: P('#9C9AA1', 'parted', { skin: 1, beard: 'moustache', glasses: true, top: 'shirt', topColor: '#5A4A78', back: '#D9C7EA', old: true }),
    summary: 'Hat seit 1986 kein Wort über seinen Vater verloren. Der Schlüssel zum Turm hängt um seinen Hals.',
    want: 'In Ruhe gelassen werden.', need: 'Um seinen Vater trauern.', wound: 'Er war vierundzwanzig und lag betrunken im Krug, als sein Vater Hilfe brauchte.', voice: 'Halbsätze. Beendet Gespräche, indem er weiterarbeitet.',
    arc: [{ scene: 's04', text: 'Weist Jette ab.' }, { scene: 's19', text: 'Stellt sich neben sie.' }, { scene: 's23', text: 'Zündet das Feuer selbst.' }] },
  { id: 'okka', name: 'Okka Harms', aliases: ['Oma Okka'], role: 'support', color: '#8E2B3E', born: '1938-01-19', job: 'Früher Schneiderin', tags: ['Harms'],
    portrait: P('#ECE9EA', 'bun', { skin: 0, top: 'turtleneck', topColor: '#8E2B3E', back: '#F2B8B5', old: true, mouth: 'smile' }),
    summary: 'Verwechselt Namen und Jahre, aber nie, wem sie was versprochen hat.', secret: 'Sie nimmt seit 1986 Geld von Hinrich und hat das Logbuch behalten.', voice: 'Springt mitten im Satz vierzig Jahre zurück.',
    want: 'Dass das Licht noch einmal brennt, solange sie es sehen kann.' },
  { id: 'lasse', name: 'Lasse Harms', aliases: [], role: 'support', color: '#2F7D5B', born: '1995-08-30', job: 'Elektriker auf Montage', tags: ['Harms'],
    portrait: P('#B4502A', 'messy', { skin: 0, beard: 'stubble', top: 'jacket', topColor: '#2F5D50', back: '#BFE0DC', mouth: 'smile' }),
    summary: 'Jettes kleiner Bruder. Alle glauben, er arbeite in Bergen. Er schläft seit drei Wochen im Turm.', secret: 'Er zündet das Licht an.', want: 'Die Familie zurück auf die Insel holen, notfalls mit einem Trick.' },
  { id: 'hinrich', name: 'Hinrich Brodersen', aliases: ['der alte Brodersen', 'Reeder'], role: 'rival', color: '#5B4A3E', born: '1941-02-11', job: 'Reeder im Ruhestand', tags: ['Brodersen', 'Inselrat'],
    portrait: P('#ECE9EA', 'wreath', { skin: 1, top: 'coat', topColor: '#3A3238', back: '#CFD8C0', old: true }),
    summary: 'Hat die Margarethe für die Versicherung geopfert und zahlt seitdem jeden Monat dafür.', want: 'Sterben, ohne dass es jemand erfährt.', secret: 'Er gab den Befehl für das falsche Feuer.', voice: 'Sagt „man“, wenn er „ich“ meint.' },
  { id: 'rieke', name: 'Rieke Tammen', aliases: [], role: 'support', color: '#B0418C', born: '1979-12-05', job: 'Wirtin', tags: ['Inselrat'],
    portrait: P('#54352A', 'curls', { skin: 0, top: 'apron', topColor: '#8E2B3E', back: '#F6CF8E', mouth: 'smile' }),
    summary: 'Wer im Krug sitzt, erzählt ihr alles. Wer es vergisst, wird daran erinnert.', want: 'Dass die Insel wieder Gäste hat, die länger als ein Wochenende bleiben.' },
  { id: 'mira', name: 'Mira Voss', aliases: ['Kommissarin'], role: 'support', color: '#B9770E', born: '1983-04-08', job: 'Kriminalhauptkommissarin vom Festland', tags: ['Perspektive', 'Polizei'],
    portrait: P('#231B20', 'bangs', { skin: 3, top: 'coat', topColor: '#C9862B', back: '#B9D3EE' }),
    summary: 'Wird seekrank, sagt das jedem und beobachtet, wer ihr ein Glas Wasser holt.', want: 'Einen einfachen Fall.', voice: 'Stellt die gleiche Frage dreimal, jedes Mal freundlicher.' },
  { id: 'jonas', name: 'Jonas Feld', aliases: [], role: 'support', color: '#0F8B8D', born: '1987-02-14', job: 'Podcaster', tags: ['Perspektive'],
    portrait: P('#231B20', 'messy', { skin: 2, beard: 'goatee', top: 'shirt', topColor: '#2F5D50', back: '#F2B8B5', mouth: 'smirk' }),
    summary: 'Erzählt den Untergang der Margarethe in Folgen. Dass sein Vater an Bord war, erwähnt er nicht.', secret: 'Sein Vater ist als Heizer mit der Margarethe untergegangen.', want: 'Einen Schuldigen.' },
  { id: 'alwin', name: 'Alwin Claasen', aliases: ['Pastor', 'Pastor Claasen'], role: 'support', color: '#4C5C68', born: '1955-11-01', job: 'Pastor', tags: ['Inselrat'],
    portrait: P('#9C9AA1', 'wreath', { skin: 1, glasses: true, top: 'clerical', topColor: '#3A3238', back: '#E3DDE2', old: true }),
    summary: 'Kam 1985 auf die Insel und hörte ein Jahr später eine Beichte, die er nicht vergessen darf.', secret: 'Er kennt die Wahrheit seit 1986.' },
  { id: 'maren', name: 'Maren Harms', aliases: [], role: 'extra', color: '#8A6A2B', born: '1964-07-21', job: 'Übersetzerin in Hamburg', tags: ['Harms'],
    portrait: P('#DDB15C', 'long', { skin: 0, top: 'sweater', topColor: '#C9862B', back: '#E3DDE2' }),
    summary: 'Jettes Mutter. Nahm 1994 die Fähre und sagt bis heute nicht, warum.', secret: 'Sie hatte die Police gefunden und geschwiegen.' },
  { id: 'tjark', name: 'Tjark Harms', aliases: ['Großvater'], role: 'support', color: '#1F3A5F', born: '1935-09-02', died: '1986-11-24', job: 'Leuchtturmwärter', tags: ['Harms', 'Vergangenheit'],
    portrait: P('#54352A', 'short', { skin: 1, beard: 'full', hat: 'captain', top: 'jacket', topColor: '#1F3A5F', back: '#B9D3EE' }),
    summary: 'Gilt als der Mann, der das Licht ausgehen ließ. Ruderte in derselben Nacht hinaus und kam nicht zurück.', want: 'Das Schiff retten.' },
];

const places = [
  { id: 'insel', name: 'Rabenoog', aliases: ['die Insel'], vignette: 'island', offNet: true, color: '#4F7C46', summary: 'Nordseeinsel, vierhundert Einwohner, eine Fähre am Tag, wenn der Wind es erlaubt.', mood: 'Weit und eng zugleich' },
  { id: 'turm', name: 'Alter Leuchtturm', aliases: ['Leuchtturm', 'Turm'], vignette: 'lighthouse', parent: 'insel', color: '#C9353F', summary: 'Seit 1986 außer Dienst. 211 Stufen, ein stehendes Uhrwerk, eine Linse, die niemand mehr putzt. Angeblich.', mood: 'Beobachtet', see: 'Abblätternde rote Ringe, Taubenfedern, eine saubere Linse.', hear: 'Wind in den Lüftungsschlitzen, der klingt wie Atmen.', smell: 'Kaltes Eisen, Petroleum, warmer Staub.' },
  { id: 'hafen', name: 'Hafen', aliases: ['Kai', 'Anleger'], vignette: 'harbour', parent: 'insel', color: '#B53440', summary: 'Ein Becken, zwei Molen, ein Büro mit Kaffeemaschine. Hier kommt jeder an und hier sieht jeder, wer ankommt.', hear: 'Fallen, die gegen Masten schlagen.', smell: 'Diesel, Tang, Räucherfisch.' },
  { id: 'werkstatt', name: 'Uhrmacherei Harms', aliases: ['Werkstatt', 'Uhrmacherei'], vignette: 'workshop', parent: 'insel', color: '#9C4A38', summary: 'Unten tickt es in vierzig verschiedenen Takten, oben wohnt Okka.', hear: 'Vierzig Uhren, keine schlägt gleichzeitig.', smell: 'Uhrenöl und Bohnerwachs.' },
  { id: 'krug', name: 'Krug zum Anker', aliases: ['Krug'], vignette: 'inn', parent: 'insel', color: '#6B2F2A', summary: 'Einziges Wirtshaus im Winter. Der Inselrat tagt am Stammtisch, der Klatsch am Tresen.', see: 'Schiffsmodelle unter der Decke. Eines fehlt.', smell: 'Grog, nasse Wolle, Bratkartoffeln.' },
  { id: 'kirche', name: 'Inselkirche', aliases: ['Kirche', 'Sakristei'], vignette: 'church', parent: 'insel', color: '#B65B43', summary: 'Das Kirchenbuch verzeichnet jeden Ertrunkenen seit 1702. Für 1986 fehlt eine Seite.', mood: 'Verschwiegen' },
  { id: 'reederei', name: 'Reederei Brodersen', aliases: ['Reederei'], vignette: 'office', parent: 'insel', color: '#8E3B34', summary: 'Backsteinkontor mit Treppengiebel. Die Schiffe sind verkauft, die Porträts hängen noch.', see: 'Ölbilder, ein leerer Haken, wo die Margarethe hing.' },
  { id: 'wrack', name: 'Wrack der Margarethe', aliases: ['Wrack', 'Margarethe'], vignette: 'wreck', parent: 'insel', color: '#6E4334', summary: 'Liegt auf der Rabenplate und taucht nur bei Springniedrigwasser auf.', smell: 'Rost und Schlick.' },
  { id: 'watt', name: 'Süderwatt', aliases: ['Watt', 'Priel'], vignette: 'mudflats', parent: 'insel', color: '#8E8272', summary: 'Zwei Stunden begehbar, dann läuft der große Priel voll. Wer den Weg nicht kennt, geht nicht.', hear: 'Es knistert, als würde der Boden flüstern.' },
  { id: 'hamburg', name: 'Uhrenladen in Hamburg', aliases: ['Hamburg', 'Ottensen'], vignette: 'city', color: '#33465E', summary: 'Jettes Laden in Ottensen. Drei Quadratmeter Schaufenster, eine Klingel, die sie nie repariert hat.' },
];

const groups = [
  { id: 'g-harms', name: 'Familie Harms', color: '#D6273C', inNet: true, members: ['jette', 'lasse', 'enno', 'okka', 'tjark', 'maren'], summary: 'Leuchtturmwärter und Uhrmacher. Auf der Insel seit 1811, geduldet seit 1986.', goal: 'Den Namen Tjark Harms wieder aussprechen können.' },
  { id: 'g-brodersen', name: 'Familie Brodersen', color: '#2B66C4', inNet: true, members: ['hinrich', 'klaas', 'thies'], summary: 'Reeder in fünfter Generation, Bürgermeister in dritter.', goal: 'Die Version von 1986 halten.' },
  { id: 'g-rat', name: 'Inselrat', color: '#B9770E', inNet: false, members: ['klaas', 'hinrich', 'rieke', 'alwin'], summary: 'Vier Stimmen entscheiden über den Verkauf des Turms.', rules: 'Abgestimmt wird im Krug, mit Bierdeckeln.' },
];

const items = [
  { id: 'chrono', name: 'Taschenchronometer', aliases: ['Chronometer'], icon: 'watch', color: '#B9770E', summary: 'Geht auf die Sekunde richtig und bleibt jede Nacht um 23:52 Uhr stehen.', meaning: 'Zeigt den Moment, in dem das Licht ausging.', backstory: 'Tjark trug ihn in der Unglücksnacht. Lasse fand ihn im Turm und schickte ihn Jette.' },
  { id: 'logbuch', name: 'Tjarks Logbuch', aliases: ['Logbuch'], icon: 'book-open', color: '#1F3A5F', summary: 'Das Wachbuch des Leuchtturms. Offiziell verbrannt, in Wahrheit hinter dem Uhrwerk versteckt.', meaning: 'Beweist, dass das Licht gelöscht wurde.' },
  { id: 'schluessel', name: 'Turmschlüssel', aliases: ['Schlüssel'], icon: 'key-round', color: '#4C5C68', summary: 'Es soll nur einen geben. Es gibt drei.' },
  { id: 'police', name: 'Police von 1986', aliases: ['Police'], icon: 'file-text', color: '#8E2B3E', summary: 'Versichert die Margarethe drei Wochen vor dem Untergang zum doppelten Wert.' },
  { id: 'linse', name: 'Fresnellinse', aliases: ['Linse'], icon: 'aperture', color: '#17708F', summary: 'Mannshoch, sechzehn Ringe Glas. Jemand hat sie geputzt.' },
];

const lore = [
  { id: 'l-kennung', name: 'Kennung des Leuchtfeuers', aliases: [], category: 'tech', icon: 'lightbulb', color: '#5A4A78', summary: 'Drei kurz, eins lang, alle zwanzig Sekunden.', text: 'Jedes Leuchtfeuer hat ein eigenes Muster, an dem Schiffe es erkennen. Rabenoog blinkt dreimal kurz und einmal lang. Ein stehendes Licht am Strand sieht von See aus wie die Einfahrt zum Hafen.', limits: 'Das Uhrwerk muss alle vier Stunden aufgezogen werden.' },
  { id: 'l-flut', name: 'Die Nacht vom 23. November 1986', aliases: ['Unglücksnacht'], category: 'history', icon: 'waves', color: '#2B66C4', summary: 'Elf Tote, ein Schuldiger, keine Verhandlung.', text: 'Um 23:52 Uhr erlischt das Feuer von Rabenoog. Die Margarethe hält auf ein Licht am Strand zu und läuft auf die Rabenplate. Tjark Harms rudert hinaus und wird nie gefunden.' },
  { id: 'l-watt', name: 'Wattwege', aliases: [], category: 'nature', icon: 'waves', color: '#0F8B8D', summary: 'Der große Priel füllt sich zuerst, von hinten.', text: 'Die Flut kommt nicht als Welle, sie schließt den Rückweg. Pricken markieren den Weg, werden aber nach jedem Sturm neu gesteckt.' },
];

const notes = [
  { id: 'n-podcast', name: 'Wie klingt Jonas?', aliases: [], icon: 'mic', color: '#4C5C68', summary: 'Folgenanfang immer mit einem Geräusch statt mit einem Satz.', text: 'Folge 12 beginnt mit dem Ticken des Chronometers. Jette erkennt daran, dass er sie aufgenommen hat.' },
  { id: 'n-recht', name: 'Verjährung klären', aliases: [], icon: 'scale', color: '#4C5C68', summary: 'Was wäre 2024 noch strafbar?', text: 'Brandstiftung und Versicherungsbetrug sind verjährt. Mord nicht. Mira braucht einen Grund, trotzdem zu ermitteln.' },
];

const type = (t, list) => list.map((e) => ({ type: t, tags: [], aliases: [], ...e }));

/* ------------------------------------------------------------------ scenes */

const chapters = [
  ['k01', 'Heimkehr', 1], ['k02', 'Die Fähre', 1], ['k03', 'Der Turm brennt', 1], ['k04', 'Alte Schulden', 1],
  ['k05', 'Gezeiten', 2], ['k06', 'Das Kirchenbuch', 2], ['k07', 'Die Kommissarin', 2], ['k08', 'Verrat', 2], ['k09', 'Sturmwarnung', 2],
  ['k10', 'Jahrestag', 3], ['k11', 'Die Nacht der Margarethe', 3], ['k12', 'Das Licht', 3],
].map(([id, title, act]) => ({ id, book: 'b1', title, act, target: 6000, doc: null }));
chapters.push({ id: 'k13', book: 'b2', title: 'Ideen für Band 2', act: 1, target: 6000, doc: null });

const sc = (id, chapter, title, when, place, pov, cast, threads, tension, status, words, summary, more = {}) =>
  ({ id, chapter, title, when, place, pov, cast: cast.split(' ').filter(Boolean), threads: threads.split(' '), tension, status, words, summary, items: [], mood: {}, target: 1800, ...more });

const scenes = [
  sc('s01', 'k01', 'Drei kurz, eins lang', '1986-11-23T23:40', 'turm', 'tjark', 'tjark okka', 't2 t1', 7, 'done', 1180, 'Tjark hält das Feuer gegen den Befehl des Reeders in Gang. Um 23:52 Uhr wird es dunkel, und er weiß, dass er es nicht war.', { flashback: true, items: ['chrono', 'logbuch', 'linse'], goal: 'Das Feuer am Brennen halten, bis die Margarethe vorbei ist.', conflict: 'Jemand hat unten den Strom gekappt.', outcome: 'Er rudert hinaus.', mood: { tjark: -3 } }),
  sc('s02', 'k01', 'Das Paket ohne Absender', '2024-10-18T10:15', 'hamburg', 'jette', 'jette maren', 't1 t4', 3, 'done', 1640, 'Jette bekommt den Chronometer ihres Großvaters zugeschickt. Er geht auf die Sekunde richtig und bleibt jede Nacht um 23:52 Uhr stehen.', { items: ['chrono'], goal: 'Den Fehler im Uhrwerk finden.', conflict: 'Es gibt keinen Fehler.', outcome: 'Sie kauft ein Fährticket.', mood: { jette: 0 } }),
  sc('s03', 'k02', 'Überfahrt', '2024-10-19T14:00', 'hafen', 'jette', 'jette thies jonas', 't3 t1', 3, 'done', 1890, 'Auf der Fähre trifft Jette den Podcaster Jonas Feld. Am Kai steht Thies, den sie vor sechzehn Jahren ohne Abschied verlassen hat.', { goal: 'Ungesehen ankommen.', conflict: 'Der Hafenmeister führt die Passagierliste.', outcome: 'Thies trägt sie als Gast ein.', mood: { jette: -1, thies: -1 } }),
  sc('s04', 'k02', 'Vaters Werkstatt', '2024-10-19T17:30', 'werkstatt', 'jette', 'jette enno', 't4', 5, 'done', 1520, 'Enno öffnet nur einen Spalt weit. Er will weder den Chronometer sehen noch über den Turm reden.', { items: ['chrono', 'schluessel'], goal: 'Wissen, wer das Paket geschickt hat.', conflict: 'Enno erkennt die Uhr und schließt die Tür.', outcome: 'Sie zieht in den Krug.', mood: { jette: -2, enno: -1 } }),
  sc('s05', 'k03', 'Abend im Krug', '2024-10-19T21:00', 'krug', 'jette', 'jette rieke jonas klaas', 't1 t5', 4, 'done', 2010, 'Rieke erzählt, dass das Licht seit drei Wochen wieder brennt. Klaas kündigt den Verkauf des Turms an.', { goal: 'Ein Zimmer und keine Fragen.', conflict: 'Alle fragen.', outcome: 'Sie beschließt, noch in dieser Nacht hinaufzusteigen.', mood: { jette: 0, klaas: 2 } }),
  sc('s06', 'k03', '23:52 Uhr', '2024-10-19T23:50', 'turm', 'jette', 'jette thies', 't1 t3', 7, 'done', 1760, 'Jette und Thies steigen in den Turm. Die Linse ist warm, die Treppe leer.', { items: ['chrono', 'linse', 'schluessel'], goal: 'Den Unbekannten im Turm erwischen.', conflict: 'Thies hat einen Schlüssel, den es nicht geben dürfte.', outcome: 'Der Chronometer bleibt stehen, das Licht geht aus.', mood: { jette: 1, thies: 1 } }),
  sc('s07', 'k04', 'Der Reeder empfängt', '2024-10-21T11:00', 'reederei', 'klaas', 'klaas hinrich', 't5 t2', 5, 'revise', 1430, 'Hinrich verlangt, dass der Turm vor dem Jahrestag verkauft ist. Klaas begreift, dass sein Vater Angst hat.', { items: ['police'], goal: 'Mehr Zeit für den Verkauf.', conflict: 'Hinrich kennt kein Später.', outcome: 'Klaas lügt den Käufer an.', mood: { klaas: 0 } }),
  sc('s08', 'k04', 'Okkas Kammer', '2024-10-21T15:30', 'werkstatt', 'jette', 'jette okka', 't2 t4', 4, 'revise', 1580, 'Okka hält Jette für Maren und verspricht sich: Das Logbuch sei nie verbrannt.', { items: ['logbuch'], goal: 'Okka wiedersehen.', conflict: 'Okka spricht mit jemandem, der vor dreißig Jahren ging.', outcome: 'Jette weiß, wonach sie suchen muss.', mood: { jette: 1 } }),
  sc('s09', 'k05', 'Zum Wrack', '2024-10-23T06:40', 'wrack', 'thies', 'thies jette', 't2 t3', 6, 'revise', 2240, 'Bei Niedrigwasser führt Thies Jette zum Wrack. Im Rumpf fehlt die Ladung, die laut Frachtbrief an Bord war.', { goal: 'Jette zeigen, dass es dort nichts zu finden gibt.', conflict: 'Es gibt dort wirklich nichts, und genau das stimmt nicht.', outcome: 'Der Frachtbrief war gefälscht.', mood: { jette: 2, thies: 1 } }),
  sc('s10', 'k05', 'Die Flut kommt früher', '2024-10-23T08:10', 'watt', 'jette', 'jette thies', 't3', 8, 'revise', 1970, 'Der Priel läuft voll. Thies zieht Jette heraus, und zum ersten Mal sprechen sie über damals.', { goal: 'Trocken zurückkommen.', conflict: 'Jemand hat die Pricken versetzt.', outcome: 'Sie überleben. Er küsst sie nicht.', mood: { jette: 2, thies: 2 } }),
  sc('s11', 'k06', 'Die fehlende Seite', '2024-10-25T16:00', 'kirche', 'jette', 'jette alwin', 't2', 5, 'revise', 1490, 'Pastor Claasen zeigt Jette den Eintrag von 1986. Eine Seite ist sauber herausgetrennt.', { goal: 'Tjarks Eintrag lesen.', conflict: 'Der Pastor will mehr sagen, als er darf.', outcome: 'Er bestellt sie für den nächsten Morgen.', mood: { jette: 1 } }),
  sc('s12', 'k06', 'Sturz', '2024-10-25T22:30', 'kirche', 'alwin', 'alwin klaas', 't2 t5', 8, 'draft', 980, 'Jemand wartet in der Sakristei. Claasen erkennt die Stimme, bevor er fällt.', { goal: 'Die Seite aus dem Versteck holen.', conflict: 'Klaas ist schon da.', outcome: 'Claasen liegt bewusstlos am Fuß der Treppe.', mood: { klaas: -2, alwin: -3 } }),
  sc('s13', 'k07', 'Befragung', '2024-10-26T09:30', 'krug', 'mira', 'mira rieke jonas thies', 't1 t5', 4, 'draft', 1850, 'Mira Voss setzt sich in den Krug und lässt die Insel zu sich kommen. Alle erzählen ihr dieselbe Lüge.', { goal: 'Einen Zeugen finden.', conflict: 'Die Insel hat sich abgesprochen.', outcome: 'Der Einzige, der abweicht, ist Thies.', mood: { thies: -1 } }),
  sc('s14', 'k07', 'Enno schweigt', '2024-10-26T14:00', 'werkstatt', 'mira', 'mira enno jette', 't4 t2', 5, 'draft', 1320, 'Enno hat für die Nacht kein Alibi. Jette deckt ihn und belügt die Kommissarin.', { items: ['schluessel'], goal: 'Ennos Alibi prüfen.', conflict: 'Jette antwortet für ihn.', outcome: 'Mira weiß, dass sie lügt, und sagt es nicht.', mood: { jette: -1, enno: 0 } }),
  sc('s15', 'k08', 'Folge 12', '2024-10-28T20:00', 'krug', 'jonas', 'jonas jette rieke', 't1 t2', 6, 'draft', 1240, 'Jonas veröffentlicht Jettes Vertrauen als Podcastfolge. Die Insel hört mit.', { goal: 'Die Wahrheit über seinen Vater erzwingen.', conflict: 'Er verkauft dafür die einzige Freundin, die er hier hat.', outcome: 'Jette packt ihre Tasche.', mood: { jette: -3 } }),
  sc('s16', 'k08', 'Zwei Brodersens am Kai', '2024-10-28T20:00', 'hafen', '', 'thies klaas rieke', 't5 t3', 6, 'planned', 0, 'Thies stellt seinen Vater zur Rede. Klaas bietet ihm das Schweigen als Erbe an.', { goal: 'Hören, dass es nicht stimmt.', conflict: 'Es stimmt.', outcome: 'Thies schweigt mit.', mood: { thies: -3, klaas: -1 } }),
  sc('s17', 'k09', 'Hinter dem Uhrwerk', '2024-11-02T19:00', 'turm', 'jette', 'jette lasse', 't1 t2 t4', 8, 'planned', 0, 'Jette findet Tjarks Logbuch. Die letzte Zeile stammt nicht von ihm. Im Türrahmen steht ihr Bruder Lasse.', { items: ['logbuch', 'linse'], goal: 'Den Turm ein letztes Mal sehen und abreisen.', conflict: 'Der Unbekannte ist ihr Bruder.', outcome: 'Sie bleibt, wütend.', mood: { jette: 0 } }),
  sc('s18', 'k09', 'Das zweite Licht', '1986-11-23T22:10', 'watt', 'hinrich', 'hinrich klaas', 't2', 9, 'planned', 0, 'Hinrich lässt am Strand ein falsches Feuer setzen. Der neunzehnjährige Klaas hält die Lampe.', { flashback: true, goal: 'Die Margarethe auf die Plate locken.', conflict: 'Klaas will gehen.', outcome: 'Er bleibt stehen, bis das Bein taub ist.' }),
  sc('s19', 'k10', 'Bierdeckel', '2024-11-20T18:00', 'krug', 'klaas', 'klaas hinrich rieke jette enno', 't5 t4', 7, 'planned', 0, 'Vor dem Inselrat legt Jette die Police auf den Tisch. Enno stellt sich zum ersten Mal neben sie.', { items: ['police'], goal: 'Den Verkauf beschließen.', conflict: 'Die Police liegt zwischen den Bierdeckeln.', outcome: 'Zwei zu zwei.', mood: { jette: 1, klaas: -2, enno: 1 } }),
  sc('s20', 'k10', 'Maren ruft an', '2024-11-21T08:00', 'werkstatt', 'jette', 'jette maren', 't4', 4, 'planned', 0, 'Maren gesteht, warum sie die Insel verlassen hat. Sie kannte die Police seit 1994.', { items: ['police'], mood: { jette: -1 } }),
  sc('s21', 'k11', 'Hinrich ist fort', '2024-11-23T21:30', 'reederei', 'mira', 'mira klaas thies', 't5 t2', 8, 'planned', 0, 'Am Jahrestag ist Hinrichs Sessel leer, die Tür zum Deich steht offen. Klaas bricht sein Schweigen.', { mood: { klaas: -3, thies: -2 } }),
  sc('s22', 'k11', 'Falsches Feuer', '2024-11-23T23:40', 'watt', 'thies', 'thies jette hinrich', 't2 t3 t1', 10, 'planned', 0, 'Hinrich ist ins Watt gelaufen, dorthin, wo er damals das Feuer setzte. Der Priel läuft voll. Ohne das Licht findet keiner zurück.', { items: ['chrono'], goal: 'Hinrich holen, bevor der Priel schließt.', conflict: 'Er sucht noch immer die Lampe von damals und hört nicht zu.', outcome: 'Um 23:52 Uhr geht das Licht an.', mood: { jette: 1, thies: 2 } }),
  sc('s23', 'k12', 'Das Feuer aufziehen', '2024-11-24T00:10', 'turm', 'enno', 'enno lasse okka', 't1 t4', 9, 'planned', 0, 'Enno zieht das Uhrwerk seines Vaters auf. Drei kurz, eins lang.', { items: ['schluessel', 'linse'], mood: { enno: 3 } }),
  sc('s24', 'k12', 'Ebbe', '2024-11-25T07:20', 'hafen', 'jette', 'jette thies enno okka', 't3 t4', 3, 'planned', 0, 'Jette verpasst die Fähre. Mit Absicht.', { mood: { jette: 3, thies: 3, enno: 2 } }),
  sc('s25', 'k13', 'Der Taucher', '', 'wrack', '', 'mira', 't2', 5, 'idea', 0, 'Im Frühjahr findet ein Taucher eine zwölfte Leiche. An Bord waren elf.'),
  sc('s26', 'k13', 'Post aus Bergen', '', '', '', 'lasse', 't1', 4, 'idea', 0, 'Lasse bekommt einen Brief von jemandem, der von seinem Trick wusste.'),
];

const threads = [
  { id: 't1', title: 'Das Licht im Turm', color: '#D6273C', note: 'Hauptstrang: Wer zündet das Feuer an, und warum?' },
  { id: 't2', title: 'Der Untergang der Margarethe', color: '#2B66C4', note: 'Was geschah am 23. November 1986?' },
  { id: 't3', title: 'Jette und Thies', color: '#B0418C', note: 'Kann man jemandem verzeihen, der ohne Abschied ging?' },
  { id: 't4', title: 'Vater und Tochter', color: '#B9770E', note: 'Enno lernt zu reden, Jette zu bleiben.' },
  { id: 't5', title: 'Verkauf des Turms', color: '#0F8B8D', note: 'Der Zeitdruck: Bis zum Jahrestag soll alles unterschrieben sein.' },
];

/* --------------------------------------------------------------- relations */

let rid = 0;
const r = (from, to, kind, label, strength = 3, more = {}) => ({ id: 'r' + String(++rid).padStart(2, '0'), from, to, type: kind, label, strength, phases: [], ...more });
const ph = (scene, kind, label, strength) => ({ scene, type: kind, label, strength });

const relations = [
  // Family tree
  r('tjark', 'okka', 'family', 'verheiratet', 4, { kin: 'partner' }),
  r('tjark', 'enno', 'family', 'Vater', 3, { kin: 'parent' }),
  r('okka', 'enno', 'family', 'Mutter', 3, { kin: 'parent' }),
  r('enno', 'maren', 'family', 'getrennt seit 1994', 2, { kin: 'partner' }),
  r('enno', 'jette', 'family', 'Vater', 3, { kin: 'parent' }),
  r('maren', 'jette', 'family', 'Mutter', 3, { kin: 'parent' }),
  r('enno', 'lasse', 'family', 'Vater', 3, { kin: 'parent' }),
  r('maren', 'lasse', 'family', 'Mutter', 3, { kin: 'parent' }),
  r('hinrich', 'klaas', 'family', 'Vater', 4, { kin: 'parent' }),
  r('klaas', 'thies', 'family', 'Vater', 3, { kin: 'parent' }),
  // What moves the story
  r('jette', 'thies', 'love', 'Jugendliebe, nie ausgesprochen', 2, { phases: [ph('s03', 'conflict', 'er hat ihr nicht verziehen', 3), ph('s10', 'love', 'nähern sich wieder an', 3), ph('s16', 'secret', 'er verschweigt ihr das falsche Feuer', 4), ph('s22', 'love', 'vertrauen sich ihr Leben an', 5)] }),
  r('jette', 'enno', 'conflict', 'reden seit Jahren nicht miteinander', 3, { phases: [ph('s14', 'secret', 'sie deckt ihn vor der Polizei', 3), ph('s19', 'friend', 'er stellt sich neben sie', 5)] }),
  r('jette', 'lasse', 'friend', 'schreiben sich Postkarten', 2, { phases: [ph('s17', 'conflict', 'er hat sie mit dem Licht hergelockt', 3), ph('s23', 'friend', 'arbeiten zusammen', 4)] }),
  r('jette', 'rieke', 'friend', 'beste Freundin aus der Schulzeit', 4),
  r('jette', 'jonas', 'friend', 'Verbündete auf Zeit', 2, { since: 's03', phases: [ph('s15', 'conflict', 'er hat sie heimlich aufgenommen', 5)] }),
  r('jette', 'klaas', 'conflict', 'kämpfen um den Turm', 3, { since: 's05', phases: [ph('s19', 'conflict', 'sie kennt die Police', 5)] }),
  r('jette', 'mira', 'secret', 'sie belügt die Kommissarin', 3, { since: 's14', phases: [ph('s21', 'work', 'ermitteln gemeinsam', 3)] }),
  r('okka', 'jette', 'friend', 'die Einzige, die ihr schreibt', 3),
  r('tjark', 'hinrich', 'conflict', 'widersetzte sich seinem Befehl', 5),
  r('enno', 'hinrich', 'conflict', 'gibt ihm die Schuld am Tod des Vaters', 4),
  r('hinrich', 'okka', 'secret', 'zahlt ihr seit 1986 Schweigegeld', 4),
  r('hinrich', 'alwin', 'secret', 'Beichte von 1986', 3),
  r('klaas', 'alwin', 'work', 'sitzen gemeinsam im Rat', 1, { phases: [ph('s12', 'conflict', 'hat ihn gestoßen', 5)] }),
  r('thies', 'klaas', 'conflict', 'verlangt die Wahrheit', 4, { since: 's16', phases: [ph('s21', 'friend', 'hilft ihm zu gestehen', 3)] }),
  r('jonas', 'tjark', 'secret', 'hält ihn für den Mörder seines Vaters', 4),
  r('okka', 'lasse', 'secret', 'sie weiß, wer das Licht anzündet', 4),
  r('alwin', 'okka', 'friend', 'besucht sie jeden Sonntag', 2),
  r('rieke', 'thies', 'friend', 'Skatrunde am Donnerstag', 3),
  r('rieke', 'klaas', 'work', 'er ist ihr Verpächter', 2),
  r('thies', 'lasse', 'friend', 'segeln zusammen', 2),
  r('mira', 'klaas', 'work', 'er bremst ihre Ermittlung', 2, { since: 's13', phases: [ph('s21', 'conflict', 'er ist ihr Verdächtiger', 4)] }),
  r('mira', 'thies', 'work', 'der Einzige, der nicht lügt', 2, { since: 's13' }),
  // Characters and places
  r('enno', 'werkstatt', 'bond', 'lebt und arbeitet hier', 3),
  r('okka', 'werkstatt', 'bond', 'Kammer im Obergeschoss', 2),
  r('rieke', 'krug', 'bond', 'Wirtin', 3),
  r('hinrich', 'reederei', 'bond', 'Eigentümer', 3),
  r('klaas', 'reederei', 'bond', 'aufgewachsen im Kontor', 2),
  r('alwin', 'kirche', 'bond', 'Pastor seit 1985', 3),
  r('thies', 'hafen', 'bond', 'Hafenmeister', 3),
  r('thies', 'watt', 'bond', 'kennt jeden Weg', 2),
  r('tjark', 'turm', 'bond', 'Wärter bis 1986', 3),
  r('lasse', 'turm', 'secret', 'wohnt heimlich im Turm', 4),
  r('klaas', 'turm', 'conflict', 'will ihn verkaufen', 3),
  r('jette', 'hamburg', 'bond', 'ihr Laden', 2),
  r('jonas', 'wrack', 'secret', 'sein Vater war an Bord', 4),
  // Characters and things
  r('jette', 'chrono', 'bond', 'geerbt', 3),
  r('okka', 'logbuch', 'secret', 'hat es versteckt', 3),
  r('enno', 'schluessel', 'bond', 'trägt ihn um den Hals', 3),
  r('hinrich', 'police', 'secret', 'hat sie unterschrieben', 4),
  r('linse', 'turm', 'bond', 'Herz des Leuchtfeuers', 2),
];

const seeds = [
  { id: 'a1', title: 'Drei kurz, eins lang', setup: 's01', payoff: 's23', note: 'Die Kennung muss im Finale ohne Erklärung verstanden werden.' },
  { id: 'a2', title: 'Der Chronometer bleibt um 23:52 Uhr stehen', setup: 's06', payoff: 's22', note: 'Nur beiläufig, als letzter Satz der Szene.' },
  { id: 'a3', title: 'Klaas zieht das Bein nach', setup: 's07', payoff: 's18', note: 'Vorher nur nebenbei, nie erklären.' },
  { id: 'a4', title: 'Okka verwechselt Jette mit Maren', setup: 's08', payoff: 's20', note: '' },
  { id: 'a5', title: 'Thies kennt den Weg durchs Watt', setup: 's09', payoff: 's22', note: '' },
  { id: 'a6', title: 'Die herausgetrennte Seite', setup: 's11', payoff: 's19', note: 'Der Pastor hatte sie in der Police versteckt.' },
  { id: 'a7', title: 'Riekes Kellertür klemmt', setup: 's05', payoff: '', note: 'Schöne Idee, aber noch ohne Auflösung.' },
];

const events = [
  { id: 'e1', title: 'Die Margarethe läuft vom Stapel', when: '1979-05-12', place: 'hafen', cast: ['hinrich'] },
  { id: 'e2', title: 'Hinrich verdoppelt die Versicherung', when: '1986-11-03', place: 'reederei', cast: ['hinrich'] },
  { id: 'e3', title: 'Die Margarethe läuft auf die Rabenplate', when: '1986-11-23T23:58', place: 'wrack', cast: ['tjark'] },
  { id: 'e4', title: 'Maren nimmt die Fähre', when: '1994-08-01', place: 'hafen', cast: ['maren', 'jette', 'enno'] },
  { id: 'e5', title: 'Jette verlässt die Insel', when: '2008-07-15', place: 'hafen', cast: ['jette', 'thies'] },
  { id: 'e6', title: 'Das Licht brennt zum ersten Mal wieder', when: '2024-09-27T23:52', place: 'turm', cast: ['lasse'] },
];

const beatScenes = ['s01', 's02', 's04', 's05', 's06', 's08', 's03', 's09', 's12', 's15', 's16', 's17', 's19', 's22', 's24'];

/* Positions in the relationship view, arranged by hand as a starting point. */
const pos = {
  jette: [0, -60], thies: [262, -98], enno: [-238, 95], okka: [-130, 222], lasse: [-108, -285], tjark: [-345, 305], maren: [-275, -92],
  klaas: [478, 92], hinrich: [372, 292], rieke: [205, -296], mira: [482, -284], jonas: [-466, 62], alwin: [88, 402],
  werkstatt: [-512, 214], krug: [352, -398], reederei: [604, 236], kirche: [-66, 456], hafen: [626, -76], watt: [196, 108], turm: [-338, -302], wrack: [-606, -62], hamburg: [66, 72], insel: [760, 330],
  chrono: [104, -168], logbuch: [-232, 372], schluessel: [-344, 34], police: [486, 376], linse: [-452, -366],
};

const prose = `Die Treppe zählte zweihundertelf Stufen. Jette wusste das noch, so wie man eine Telefonnummer behält, unter der längst niemand mehr abnimmt. Vor ihr ging Thies, die Taschenlampe nach unten gerichtet, damit das Licht sie nicht verriet.

»Dein Vater gibt den Schlüssel seit Jahren nicht mehr aus der Hand«, sagte er. »Enno würde mich erschlagen, wenn er wüsste, dass ich einen zweiten habe.«

»Er würde dich nicht erschlagen. Er würde einfach nie wieder mit dir reden.«

Oben roch es nach warmem Staub. Das war das Erste, was nicht stimmte. Jette legte die Hand auf die Linse und zog sie sofort zurück.

»Sie ist heiß.«

Thies sah auf die Uhr. Unten im Ort gingen im Krug die Fenster aus, eines nach dem anderen, als würde Rieke die Nacht zuklappen. In Jettes Manteltasche hörte der Chronometer auf zu ticken.

Es war 23:52 Uhr.`;

/** Word log for the last weeks, adding up to exactly what the scenes contain. */
function wordLog(total) {
  const pattern = [620, 0, 540, 810, 460, 0, 0, 710, 930, 380, 560, 0, 1180, 640, 0, 720, 510, 890, 0, 430, 760, 1040, 0, 580, 690, 0, 820, 470, 950, 0, 610, 740, 0, 560, 880, 640];
  const scale = total / pattern.reduce((a, x) => a + x, 0);
  const log = pattern.map((w, i) => ({ date: today(i - pattern.length), words: Math.round((w * scale) / 10) * 10 }));
  log[log.length - 1].words += total - log.reduce((a, x) => a + x.words, 0);
  return log.filter((x) => x.words);
}

const spots = (map) => Object.fromEntries(Object.entries(map).map(([k, [x, y]]) => [k, { x, y }]));

/** t puts the texts into another language. */
export function sampleProject(t = (x) => x) {
  const total = scenes.reduce((a, s) => a + s.words, 0);
  return t(structuredClone({
    id: 'sample', v: 1, sample: 'novel', title: 'Das Licht von Rabenoog', genre: 'Küstenkrimi', author: '', lang: 'de', quotes: 'angle',
    logline: 'Als das Leuchtfeuer von Rabenoog nach 38 Jahren wieder brennt, kehrt eine Uhrmacherin auf ihre Insel zurück und stößt auf die Wahrheit über ein Unglück, an dem ihr Großvater schuld sein soll.',
    themes: ['Schuld und Schweigen', 'Was wir erben', 'Heimkehr'],
    goals: { words: 72000, daily: 600, deadline: today(150) },
    books: [{ id: 'b1', title: 'Das Licht von Rabenoog' }, { id: 'b2', title: 'Die zwölfte Seele' }],
    entities: [...type('character', characters), ...type('place', places), ...type('group', groups), ...type('item', items), ...type('lore', lore), ...type('note', notes)],
    relations, chapters, scenes, threads, seeds, events,
    beats: { template: 'fifteen', scenes: beatScenes },
    map: { image: 'builtin:rabenoog', pins: spots({ turm: [196, 356], kirche: [392, 346], werkstatt: [520, 404], krug: [668, 430], reederei: [824, 396], hafen: [606, 530], wrack: [992, 150], watt: [838, 604], hamburg: [1036, 714] }) },
    board: {
      items: [
        { id: 'p1', kind: 'note', x: 40, y: 40, w: 230, color: '#F6CF8E', text: 'Kernfrage: Darf man eine Lüge stehen lassen, wenn sie eine Insel zusammenhält?' },
        { id: 'p2', kind: 'entity', x: 360, y: 60, ref: 'okka' }, { id: 'p3', kind: 'entity', x: 640, y: 40, ref: 'hinrich' },
        { id: 'p4', kind: 'note', x: 470, y: 260, w: 220, color: '#F2B8B5', text: 'Schweigegeld kommt immer am 23. Rieke sieht die Umschläge.' },
        { id: 'p5', kind: 'entity', x: 100, y: 270, ref: 'logbuch' }, { id: 'p6', kind: 'note', x: 780, y: 250, w: 210, color: '#BFE0DC', text: 'Hinrich im Watt: kein Schurke mehr, nur ein alter Mann, der den Weg kennt.' },
        { id: 'p7', kind: 'note', x: 120, y: 470, w: 230, color: '#D9C7EA', text: 'Anderes Ende? Enno löscht das Licht selbst und lässt die Frage offen.' },
      ],
      links: [['p2', 'p4'], ['p3', 'p4'], ['p2', 'p5'], ['p3', 'p6'], ['p1', 'p2']],
    },
    net: { pos: spots(pos) },
    texts: { s06: prose }, excerpt: { s06: true },
    log: wordLog(total), ignored: [], links: [],
  }));
}

export function emptyProject(title) {
  const name = title || tr('Mein Roman');
  return {
    id: 'p' + Date.now().toString(36), v: 1, title: name, genre: '', author: '', logline: '', themes: [], lang: LANG,
    goals: { words: 80000, daily: 500, deadline: '' }, books: [{ id: 'b1', title: name }],
    entities: [], relations: [], chapters: [{ id: 'k01', book: 'b1', title: tr('Kapitel 1'), act: 1, target: 5000, doc: null }], scenes: [],
    threads: [{ id: 't1', title: tr('Haupthandlung'), color: '#D6273C', note: '' }], seeds: [], events: [], beats: { template: 'three', scenes: [] },
    map: { image: '', pins: {} }, board: { items: [], links: [] }, net: { pos: {} }, texts: {}, log: [], ignored: [], links: [],
  };
}
