// The small example: a short story with four people and three places. Like the
// novel in sample.js it is original material written for this app. It touches
// every view once, so the guided tour works with it as well. The first five
// scenes are written, so there is a text to read, change and export.

import { today } from './calendar.js';
import { countWords } from './lib.js';

const P = (hair, style, more) => ({ hair, style, ...more });

const characters = [
  { id: 'ines', name: 'Ines Falk', aliases: [], role: 'lead', color: '#D6273C', born: '1990-05-21', job: 'Leitet das Fundbüro im Hauptbahnhof', tags: ['Perspektive', 'Falk'],
    portrait: P('#54352A', 'bun', { skin: 1, top: 'sweater', topColor: '#17708F', back: '#F6CF8E' }),
    summary: 'Gibt seit zwölf Jahren Verlorenes zurück und hat selbst aufgehört, etwas zu suchen.',
    look: 'Dunkles Haar, mit einem Bleistift hochgesteckt. Die Strickjacke hat schon ihre Mutter hier getragen.',
    habits: 'Schätzt, was in einem Koffer ist, bevor sie ihn öffnet.', voice: 'Zählt Dinge auf, statt Gefühle zu nennen.',
    want: 'Den letzten Tag hinter sich bringen, ohne dass jemand eine Rede hält.', need: 'Einmal etwas zurückgeben, das noch jemandem fehlt.',
    lie: 'Was lange liegt, will keiner mehr.', fear: 'Dass niemand merkt, wenn sie geht.',
    strengths: 'Merkt sich, wem was gehört.', weaknesses: 'Fragt nicht nach, wenn die Antwort wehtun könnte.', secret: 'Sie kocht montags den ersten Kaffee immer für zwei.',
    arc: [{ scene: 'k1', text: 'Hält Konrads Frage für eine Marotte.' }, { scene: 'k3', text: 'Will den Schirm zurückgeben, egal, wen das trifft.' }, { scene: 'k5', text: 'Sieht ihre Mutter zum ersten Mal als junge Frau.' }, { scene: 'k7', text: 'Bleibt auf der Treppe stehen und mischt sich nicht ein.' }],
    interview: { 0: 'Den Schlüssel für Regal 1 bis 14. Ab Samstag passt er nirgends mehr.', 5: 'Meine Mutter. Sie schläft auch nicht.' } },
  { id: 'konrad', name: 'Konrad Weiss', aliases: [], role: 'support', color: '#2B66C4', born: '1953-02-08', job: 'Klavierstimmer im Ruhestand', tags: [],
    portrait: P('#ECE9EA', 'parted', { skin: 0, beard: 'moustache', top: 'coat', topColor: '#1F3A5F', back: '#B9D3EE', glasses: true, old: true }),
    summary: 'Fragt seit 37 Jahren jeden Montag um neun nach einem blauen Schirm.',
    voice: 'Höflich. Stellt jede Frage, als wäre es das erste Mal.', habits: 'Hört, wenn irgendwo ein Ton zu tief ist.',
    want: 'Den Schirm. Das sagt er jedenfalls.', fear: 'Dass Lotte damals gewartet hat.', secret: 'Er weiß längst nicht mehr, ob er wegen des Schirms kommt.' },
  { id: 'greta', name: 'Greta Falk', aliases: ['Mama'], role: 'rival', color: '#8E2B3E', born: '1956-10-30', job: 'Früher am selben Schalter', tags: ['Falk'],
    portrait: P('#9C9AA1', 'bob', { skin: 1, top: 'apron', topColor: '#8E2B3E', back: '#F2B8B5', old: true }),
    summary: 'Stand dreißig Jahre dort, wo jetzt ihre Tochter steht. Das falsche Schild an Regal 14 ist von ihr.',
    voice: 'Antwortet mit Gegenfragen. Bietet Tee an, wenn es eng wird.', want: 'Dass der Schirm bleibt, wo er ist.', lie: 'Es hat ja niemandem geschadet.',
    secret: 'Sie hat den Schirm versteckt, damit Konrad wiederkommt.', weaknesses: 'Kann nichts wegwerfen.' },
  { id: 'lotte', name: 'Lotte Brandt', aliases: [], role: 'extra', color: '#5A4A78', born: '1955-07-14', job: 'Notenstecherin', tags: [],
    portrait: P('#ECE9EA', 'curls', { skin: 0, hat: 'brim', hatColor: '#7A7682', top: 'coat', topColor: '#5A4A78', back: '#D9C7EA', old: true }),
    summary: 'Fuhr 1987 elfmal im selben Abteil wie Konrad. Beim letzten Mal ließ sie ihren Schirm liegen, mit Absicht.', secret: 'Sie hat am Gleis gewartet, bis der letzte Zug weg war.' },
];

const places = [
  { id: 'fundbuero', name: 'Fundbüro', aliases: ['Schalter', 'Lager'], vignette: 'counter', color: '#8E3B34', summary: 'Ein Schalter, vierzehn Regale, kein Fenster. Am Freitag schließt es für immer.', see: 'Schilder an Schnüren, ein einzelner Kinderschuh auf dem Tresen.', hear: 'Durchsagen durch die Wand.', smell: 'Nasse Wolle, Leder, Kaffee.', mood: 'Aufgeräumte Traurigkeit' },
  { id: 'kueche', name: 'Gretas Küche', aliases: ['Küche'], vignette: 'kitchen', color: '#B9770E', summary: 'Zweiter Stock, Blick auf die Gleise. Hier wird nichts weggeworfen.', smell: 'Pfefferminztee und Bohnerwachs.', hear: 'Eine Uhr, die vorgeht.' },
  { id: 'gleis', name: 'Gleis 4', aliases: ['Bahnsteig'], vignette: 'platform', color: '#33465E', summary: 'Sonntags hält hier nur noch ein Zug.', see: 'Zwei Bänke, von denen eine immer nass ist.', mood: 'Zugig, aber hell' },
];

const type = (t, list) => list.map((e) => ({ type: t, tags: [], aliases: [], ...e }));
const others = [
  ...type('group', [{ id: 'g-falk', name: 'Familie Falk', color: '#D6273C', inNet: true, members: ['ines', 'greta'], summary: 'Zwei Generationen an einem Schalter.', goal: 'Nicht darüber reden.' }]),
  ...type('item', [
    { id: 'schirm', name: 'Blauer Schirm', aliases: ['Schirm'], icon: 'umbrella', color: '#2B66C4', summary: 'Hing 37 Jahre hinter einem Schild mit der Aufschrift „Damenhut, grau“.', meaning: 'Eine Einladung, die nie ankam.' },
    { id: 'zettel', name: 'Zettel im Schirm', aliases: ['Zettel'], icon: 'file-text', color: '#4C5C68', summary: '„Sonntag, 16 Uhr, Gleis 4. Wenn du kommst, bleibe ich. L.“' },
  ]),
  ...type('lore', [{ id: 'l-regal', name: 'Die Ordnung der Regale', category: 'culture', icon: 'layout-grid', color: '#5A4A78', summary: 'Eins bis dreizehn nach Datum. Vierzehn ist für alles, was niemand sucht.', text: 'Greta hat die Regel erfunden, Ines hat sie übernommen und nie gefragt, warum es sie gibt.' }]),
  ...type('note', [{ id: 'n-fragen', name: 'Fragen ans echte Fundbüro', icon: 'sticky-note', color: '#4C5C68', summary: 'Vor der Überarbeitung dort anrufen.', text: 'Was passiert mit Dingen, die keiner abholt? Wer nimmt am letzten Tag den Schlüssel entgegen? Gibt es noch ein Buch aus Papier?' }]),
];

const chapters = [['a1', 'Montag', 1, 200], ['a2', 'Donnerstag', 2, 800], ['a3', 'Freitag und Sonntag', 3, 400]].map(([id, title, act, target]) => ({ id, book: 'b1', title, act, target, doc: null }));

const sc = (id, chapter, title, when, place, pov, cast, thread, tension, status, summary, more = {}) =>
  ({ id, chapter, title, when, place, pov, cast: cast.split(' '), threads: thread.split(' '), tension, status, words: 0, summary, items: [], mood: {}, target: 200, ...more });

const scenes = [
  sc('k1', 'a1', 'Montag, neun Uhr', '2024-12-02T09:00', 'fundbuero', 'ines', 'ines konrad', 't1', 3, 'done', 'Konrad fragt wie jeden Montag nach dem blauen Schirm. Ines sagt wie jeden Montag nein. Am Freitag schließt das Fundbüro.', { goal: 'Den Tag herumbringen.', conflict: 'Konrad bedankt sich, als wäre es das letzte Mal.', outcome: 'Sie sagt ihm nicht, dass es das ist.', mood: { ines: -1, konrad: 1 } }),
  sc('k2', 'a2', 'Regal 14', '2024-12-05T17:30', 'fundbuero', 'ines', 'ines', 't1', 5, 'done', 'Beim Ausräumen findet Ines einen blauen Schirm. Auf dem Schild steht „Damenhut, grau“, in der Handschrift ihrer Mutter.', { items: ['schirm'], goal: 'Das letzte Regal leer bekommen.', conflict: 'Der Schirm ist da. Er war immer da.', outcome: 'Sie spannt ihn auf.', mood: { ines: 1 } }),
  sc('k3', 'a2', 'Elf Wörter', '2024-12-05T18:20', 'fundbuero', 'ines', 'ines', 't1 t2', 6, 'revise', 'Im Schirm steckt ein Zettel: Sonntag, 16 Uhr, Gleis 4. Wenn du kommst, bleibe ich. L.', { items: ['schirm', 'zettel'], goal: 'Wissen, wem der Schirm gehört.', conflict: 'Der Zettel ist 37 Jahre alt.', outcome: 'Sie fährt zu ihrer Mutter.', mood: { ines: -1 } }),
  sc('k4', 'a2', 'Der erste Montag', '1987-11-16T09:05', 'fundbuero', 'greta', 'greta konrad', 't2', 5, 'draft', 'Greta hat den Schirm unter dem Tresen. Dann sieht sie den Mann, der ihn sucht, und sagt: leider nein.', { flashback: true, items: ['schirm'], goal: 'Dass er noch einen Moment bleibt.', conflict: 'Dafür muss sie lügen.', outcome: 'Er sagt: Dann bis nächsten Montag.', mood: { greta: 2, konrad: -1 } }),
  sc('k5', 'a2', 'Küche, spät', '2024-12-05T21:00', 'kueche', 'ines', 'ines greta', 't2', 8, 'draft', 'Ines legt den Schirm auf den Küchentisch. Greta fragt nicht, woher sie ihn hat.', { items: ['schirm', 'zettel'], goal: 'Eine Erklärung.', conflict: 'Greta bietet Tee an.', outcome: '„Er wäre nie wiedergekommen“, sagt Greta.', mood: { ines: -3, greta: -2 } }),
  sc('k6', 'a3', 'Neun Brandts', '2024-12-06T10:20', 'fundbuero', 'ines', 'ines lotte', 't1', 7, 'planned', 'Im alten Fundbuch steht ein Name: L. Brandt. Am letzten Tag ruft Ines alle Brandts der Stadt an. Die neunte heißt Lotte.', { items: ['zettel'], goal: 'Lotte finden, bevor sie mittags den Schlüssel abgibt.', conflict: 'Lotte legt auf.', outcome: 'Eine Stunde später klingelt es.', mood: { ines: 1, lotte: -2 } }),
  sc('k7', 'a3', 'Gleis 4', '2024-12-08T16:00', 'gleis', 'ines', 'ines konrad lotte', 't1 t2', 9, 'planned', 'Konrad steht unter dem blauen Schirm, obwohl es nicht regnet. Der Zug hat vier Minuten Verspätung.', { items: ['schirm'], goal: 'Da sein, falls niemand kommt.', conflict: 'Der Zug fährt wieder ab, und der Bahnsteig ist leer.', outcome: 'Fast leer. Am anderen Ende steht eine Frau mit grauem Hut.', mood: { ines: 2, konrad: 3, lotte: 3 } }),
];

const threads = [
  { id: 't1', title: 'Der Schirm', color: '#2B66C4', note: 'Wem gehört er, und warum hat ihn niemand gefunden?' },
  { id: 't2', title: 'Mutter und Tochter', color: '#B0418C', note: 'Was Greta verschweigt und Ines nie gefragt hat.' },
];

let rid = 0;
const r = (from, to, kind, label, strength = 3, more = {}) => ({ id: 'f' + (++rid), from, to, type: kind, label, strength, phases: [], ...more });
const ph = (scene, kind, label, strength) => ({ scene, type: kind, label, strength });
const relations = [
  r('greta', 'ines', 'family', 'Mutter', 4, { kin: 'parent' }),
  r('ines', 'konrad', 'friend', 'montags um neun', 2, { phases: [ph('k2', 'secret', 'verschweigt ihm ihren Fund', 3), ph('k7', 'friend', 'gibt ihm den Schirm zurück', 5)] }),
  r('greta', 'konrad', 'secret', 'hat seinen Schirm versteckt', 4),
  r('konrad', 'lotte', 'love', 'elf gemeinsame Zugfahrten', 3, { phases: [ph('k7', 'love', 'stehen am selben Gleis', 5)] }),
  r('ines', 'greta', 'conflict', 'stellt sie zur Rede', 4, { since: 'k5' }),
  r('ines', 'lotte', 'work', 'sucht sie im Telefonbuch', 2, { since: 'k6' }),
  r('ines', 'fundbuero', 'bond', 'seit zwölf Jahren am Schalter', 3),
  r('greta', 'kueche', 'bond', 'wohnt hier seit 1983', 3),
  r('lotte', 'gleis', 'bond', 'hat hier gewartet', 2),
  r('lotte', 'schirm', 'bond', 'gehört ihr', 2),
];

const seeds = [
  { id: 'h1', title: 'Damenhut, grau', setup: 'k2', payoff: 'k7', note: 'Auf dem falschen Schild steht der Hut, den Lotte am Ende trägt. Nicht erklären.' },
  { id: 'h2', title: 'Dann bis nächsten Montag', setup: 'k1', payoff: 'k4', note: '' },
  { id: 'h3', title: 'Der einzelne Kinderschuh', setup: 'k1', payoff: '', note: 'Steht seit Jahren auf dem Tresen. Wem gehört er?' },
];

const events = [
  { id: 'v1', title: 'Lotte lässt ihren Schirm im Zug liegen', when: '1987-11-13T17:40', place: 'gleis', cast: ['lotte', 'konrad'] },
  { id: 'v2', title: 'Lotte wartet vergeblich', when: '1987-11-22T16:00', place: 'gleis', cast: ['lotte'] },
  { id: 'v3', title: 'Ines übernimmt den Schalter', when: '2012-03-01', place: 'fundbuero', cast: ['ines', 'greta'] },
];

const texts = {
  k1: `Um neun Uhr klopfte es, obwohl der Schalter offen stand. Es klopfte jeden Montag.

»Guten Morgen«, sagte Konrad Weiss. »Ich wollte fragen, ob vielleicht ein Schirm abgegeben wurde.«

»Welche Farbe?«, fragte Ines, weil es dazugehörte.

»Blau. Wie der Himmel danach.«

Sie schob den Kinderschuh beiseite, der seit Jahren auf dem Tresen stand und auf sein Gegenstück wartete, und schlug das Buch auf. Drei Handschuhe, ein Gebiss, eine Geburtstagstorte mit der Zahl Vier. Sie blätterte langsam, weil er es verdient hatte, dass jemand nachsah.

»Leider nein.«

Er nickte, als wäre das eine Auskunft, mit der er etwas anfangen konnte. Dann trank er den Kaffee, von dem sie montags immer versehentlich zu viel kochte, und horchte auf die Durchsage für Gleis 4.

»Ihr Gong ist einen halben Ton zu tief«, sagte er. »Seit Donnerstag.«

»Ich gebe es weiter.«

Hinter ihr lehnte der Brief der Bahn an der Kasse, das Datum in Fettdruck: Freitag, zwölf Uhr, Übergabe der Schlüssel. Ines stellte das Buch davor.

»Vielen Dank, Frau Falk.« Konrad setzte den Hut auf und verbeugte sich ein wenig, wie nach einem Konzert, das zu Ende ist. »Dann bis nächsten Montag.«

»Bis Montag«, sagte sie.`,

  k2: `Regal 14 kam zuletzt dran, weil dort nur Dinge lagen, nach denen nie jemand gefragt hatte. Ines las die Schilder laut vor, damit es nicht so still war. Ein Gehstock. Zwei Posaunen ohne Koffer. Ein Damenhut, grau.

Sie griff hinter den Stapel, um den Hut herauszuziehen, und hatte einen Schirm in der Hand.

Er war blau. Nicht irgendein Blau, sondern genau das, das Konrad seit zwölf Jahren beschrieb, jeden Montag, mit denselben vier Wörtern: wie der Himmel danach.

Ines drehte das Schild um. Sie kannte die Schrift. Das große D mit dem Haken stand auch auf ihrem ersten Schulheft.

»Greta Falk«, sagte sie in den leeren Raum, so wie man jemanden aufruft, der sich vorgedrängelt hat.

Durch die Wand fuhr ein Zug ab. Sie wartete, bis es vorbei war. Dann löste sie das Band und spannte den Schirm auf.`,

  k3: `Der Zettel fiel nicht heraus. Er klemmte zwischen den Speichen, klein gefaltet, so wie man etwas versteckt, das gefunden werden soll.

Ines hielt ihn unter die Lampe. Das Papier war an den Kanten braun, die Schrift gerade und sehr eng, als hätte jemand gelernt, mit wenig Platz auszukommen.

*Sonntag, 16 Uhr, Gleis 4. Wenn du kommst, bleibe ich. L.*

Elf Wörter, wenn man das L mitzählte. Ines zählte es mit. Welcher Sonntag, stand nicht da. Das hatte L. wohl für selbstverständlich gehalten.

Am Griff hing noch der Anhänger mit dem Stempel. 14. November 1987. Da war Ines nicht einmal geboren, und an diesem Tresen stand ihre Mutter, einunddreißig Jahre alt, in derselben Strickjacke.

Sie rechnete, weil Rechnen half. Siebenunddreißig Jahre. Mehr als eintausendneunhundert Montage, und an jedem davon hatte jemand mit dem Namen Falk gesagt: Leider nein.

Dann klappte sie den Schirm zu, schloss den Schalter eine halbe Stunde zu früh und fuhr zu ihrer Mutter.`,

  k4: `Der Schirm lag unter dem Tresen, weil Greta noch kein Schild geschrieben hatte. Er war am Samstag gekommen, zusammen mit zwei Büchern und einem Hamster, der die Reise gut überstanden hatte.

Den Zettel hatte sie gelesen. Natürlich hatte sie ihn gelesen.

Um fünf nach neun stand ein Mann vor ihr, der seinen Hut in beiden Händen hielt, als könnte ihn jemand mitnehmen.

»Ich suche einen Schirm«, sagte er. »Eigentlich gehört er mir nicht.«

»Welche Farbe?«

Er überlegte so lange, dass hinter ihm zwei Züge angesagt wurden. »Blau. Wie der Himmel danach.«

»Wonach?«

»Nach dem Regen.« Er wurde rot. »So hat sie es gesagt.«

Greta legte die Hand auf den Griff. Er war aus Holz und noch ein wenig feucht. Eine Bewegung, eine Unterschrift, und der Mann wäre am Sonntag um vier auf Gleis 4 gewesen und danach nirgends mehr, wo sie ihn hätte sehen können.

»Leider nein«, sagte sie.

Es war leichter, als sie gedacht hatte. Das erschreckte sie erst am Abend.

Er setzte den Hut auf, nahm ihn wieder ab und bedankte sich. »Dann bis nächsten Montag.«

Bis zum Mittag blieb das Schild leer. Dann schrieb Greta in ihrer schönsten Schrift: *Damenhut, grau.*`,

  k5: `Ines legte den Schirm auf den Küchentisch, zwischen die Zuckerdose und die Zeitung von gestern.

Greta sah ihn an und drehte die Herdplatte kleiner. »Pfefferminz oder Kamille?«

»Er hing hinter deinem Schild.«

»Du hast also ausgeräumt.«

»Bis Regal 14.« Ines legte den Zettel daneben. »Siebenunddreißig Jahre, Mama. Er kommt jeden Montag. Und ich habe ihm jeden Montag gesagt, dass nichts da ist.«

»Dann hast du ja nicht gelogen.«

Die Uhr über der Tür ging vor, wie immer. Unten fuhr ein Güterzug durch, und die Tassen im Schrank redeten miteinander, bis er vorbei war.

»Warum?«, fragte Ines.

Ihre Mutter wischte den Tisch ab, um den Schirm herum, so sorgfältig, als hätte er immer dort gelegen. Auf einmal sah sie nicht mehr aus wie jemand, der etwas erklären muss. Sie sah aus wie eine Frau von einunddreißig Jahren, die an einem Schalter steht und hofft, dass es klopft.

»Er wäre nie wiedergekommen«, sagte Greta.

Das Wasser kochte. Keine von beiden rührte sich.`,
};

const spots = (map) => Object.fromEntries(Object.entries(map).map(([k, [x, y]]) => [k, { x, y }]));

/** t puts the texts into another language. */
export function shortSample(t = (x) => x) {
  const p = t(structuredClone({
    id: 'sample-short', v: 1, sample: 'short', title: 'Regal 14', genre: 'Kurzgeschichte', author: '', lang: 'de', quotes: 'angle',
    logline: 'Jeden Montag fragt ein alter Mann im Fundbüro nach einem blauen Schirm. In der letzten Woche, bevor es schließt, findet Ines ihn, und darin eine Verabredung, die 37 Jahre zu spät kommt.',
    themes: ['Was wir zurückhalten', 'Verpasste Verabredungen'],
    goals: { words: 1400, daily: 100, deadline: today(9) }, books: [{ id: 'b1', title: 'Regal 14' }],
    entities: [...type('character', characters), ...type('place', places), ...others],
    relations, chapters, scenes, threads, seeds, events,
    beats: { template: 'three', scenes: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7'] },
    map: { image: 'builtin:bahnhof', pins: spots({ fundbuero: [520, 430], kueche: [240, 250], gleis: [870, 466] }) },
    board: {
      items: [
        { id: 'q1', kind: 'note', x: 40, y: 50, w: 240, color: '#F6CF8E', text: 'Worum es geht: Manche Dinge gehen nicht verloren. Jemand behält sie.' },
        { id: 'q2', kind: 'entity', x: 360, y: 40, ref: 'schirm' }, { id: 'q3', kind: 'entity', x: 360, y: 250, ref: 'greta' },
        { id: 'q4', kind: 'note', x: 660, y: 110, w: 220, color: '#D9C7EA', text: 'Kein Kuss am Ende. Nur der Hut.' },
      ],
      links: [['q1', 'q3'], ['q2', 'q3'], ['q2', 'q4']],
    },
    net: { pos: spots({ ines: [-40, -10], konrad: [240, -90], greta: [-270, 110], lotte: [330, 170], fundbuero: [146, -208], kueche: [-430, -40], gleis: [540, 60], schirm: [110, 160], zettel: [120, 300] }) },
    texts, log: [], ignored: [], links: [],
  }));
  // The word log of the last days adds up to exactly what the scenes contain
  for (const s of p.scenes) s.words = countWords(p.texts[s.id]);
  const days = [0, 80, 150, 0, 70, 0, 130, 0, 90, 160, 0], before = days.reduce((a, d) => a + d, 0);
  p.log = [...days, p.scenes.reduce((a, s) => a + s.words, 0) - before].map((w, i) => ({ date: today(i - days.length - 1), words: w })).filter((x) => x.words);
  return p;
}
