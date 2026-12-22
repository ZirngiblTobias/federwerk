# Entwicklung

[English version](../en/development.md)

## Loslegen

```bash
npm ci
npm run dev                 # http://localhost:3000, startet bei Änderungen am Server neu
npm test                    # alle Tests, ohne Netz und ohne Google-Konto
```

Du brauchst Node.js ab Version 22.13. Es gibt keinen Bauschritt: Der Browser lädt die Dateien aus `public/` so, wie sie sind.

| Befehl | Wirkung |
|---|---|
| `npm run lint` | sucht nach Fehlern im Code |
| `npm run texts` | zeigt, welche Texte noch keine Übersetzung haben |
| `npm run handbook` | erzeugt beide Handbücher in `docs/` neu |
| `npm run build:demo` | Demo ohne Server nach `demo/`, läuft auf jedem Webspace |
| `npm run backup -- datei.db` | Backup im laufenden Betrieb |
| `npm run reset-password -- name adresse` | Link für ein neues Passwort |
| `cd desktop && npm ci && npm start` | das Programmfenster, benutzt den Code aus dem Projekt direkt |
| `cd desktop && npm run app` | baut das Programm für diesen Rechner und öffnet es |
| `cd desktop && npm run dist` | packt die Dateien zum Weitergeben nach `desktop/dist` |
| `cd desktop && npm run check` | startet das gepackte Programm einmal und prüft, ob es jemanden anspricht |
| `node test/fake-google.js 4600` | nachgebautes Google, um den Abgleich ohne echtes Konto auszuprobieren |

Code, Kommentare und Ausgaben sind auf Englisch. Was Menschen in der App lesen, steht auf Deutsch im Code und wird [von dort übersetzt](#texte-und-sprachen).

## Überblick

```text
server.js              liest die Einstellungen und startet
src/create-app.js      setzt die Teile zusammen
src/db.js              SQLite: Schema und Migrationen
src/auth.js            Konten, Anmeldungen, Einladungen
src/projects.js        Projekte laden, ändern, Verlauf, Zwischenstände, Texte, Bilder
src/live.js            offene Verbindungen, wer gerade da ist
src/google/            Anmeldung, Dokumente lesen und schreiben, Abgleich
src/ai.js              Anfragen an Sprachmodelle
src/backup.js          Backups schreiben und einspielen
src/security.js        Antwort-Kopfzeilen, Schutz vor fremden Seiten
src/solo.js            Einzelplatz: ein Fenster statt Konten, Zugangsdaten aus den Einstellungen
src/routes/            die Adressen unter /api

desktop/main.js        Fenster, Start des Servers dahinter, PDF, was das Fenster darf
desktop/menu.js        Menüleiste und Kontextmenü in beiden Sprachen
desktop/stage.js       stellt zusammen, was ins Programm kommt
desktop/check.js       Probestart mit Blick auf jede Verbindung
desktop/electron-builder.yml   wie das Programm gepackt wird
desktop/release-notes.js       Text für ein Release auf GitHub

public/js/store.js     geöffnetes Projekt, commit(), Rückgängig
public/js/backend-*.js Speichern: auf dem Server oder, in der Demo, im Browser
public/js/shell.js     Klicks, Eingaben, Dialoge, Neuzeichnen
public/js/story.js     alles Abgeleitete: Reihenfolge, Stand einer Beziehung, Prüfungen
public/js/schema.js    Felder, Rollen, Fadenarten, Vorlagen
public/js/editor.js    das Textfeld im Schreibmodus
public/js/prose.js     wie Text gespeichert, geändert und zusammengeführt wird
public/js/library.js   Verbindungen zwischen Projekten, Einträge übernehmen
public/js/manuscript.js, export.js   Manuskript und Story-Bibel als PDF oder Markdown
public/js/guide.js     Texte für Rundgang und Handbuch
public/js/i18n.js, lang/   Übersetzung
public/js/privacy.js   wo die Daten liegen und was hinausgeht
public/js/samples.js   die beiden Beispiele
public/js/views/       eine Datei je Ansicht

public/js/diff.js, model.js, prose.js, calendar.js, sample*.js   nutzen Browser und Server gemeinsam
```

## Ein Projekt ist ein Dokument

Ein Projekt ist ein JSON-Dokument mit `entities` (Figuren, Orte, Gegenstände, Gruppen, Weltwissen, Notizen), `relations`, `books`, `chapters`, `scenes`, `texts`, `threads`, `seeds`, `events`, `board`, `map`, `links` (Verbindungen zu anderen Projekten) und einigen kleineren Teilen. `clean()` in `model.js` beschreibt jedes Feld und repariert, was nicht passt. Das gilt für alles, was von außen kommt: Dateien, Backups, Änderungen anderer.

### Der Weg einer Änderung

1. Eine Ansicht ruft `commit('Titel ändern', (p) => { … })` auf und verändert das Dokument direkt.
2. `store.js` vergleicht es mit dem Stand davor. `diff()` macht daraus kleine Operationen, zum Beispiel `{ o: 'set', p: ['scenes', '#s12', 'title'], v: 'Der Brief' }`. Datensätze werden über ihre Kennung angesprochen, nicht über ihre Position. Deshalb stören sich Änderungen an verschiedenen Stellen nicht.
3. `backend-server.js` schickt die Operationen gesammelt an `/ops`. Unterwegs ist immer höchstens ein Paket. Ohne Verbindung sammelt es weiter und merkt sich alles im Browser.
4. `projects.change()` wendet sie an, prüft Rechte, repariert mit `cleanTouched()`, speichert und vergibt eine fortlaufende Nummer.
5. Alle anderen bekommen die Änderung über `/live` und legen sie unter ihre eigenen, noch nicht bestätigten.

Rückgängig machen heißt: die umgekehrten Operationen schicken. So bleibt stehen, was andere inzwischen geändert haben.

### Text

Der Text einer Szene steht in `texts` unter ihrer Kennung, als schlichte Zeichenkette: Absätze durch eine Leerzeile getrennt, `\n` für eine neue Zeile im Absatz, `*kursiv*`, `**fett**`, `***` für einen Absatztrenner, `\*` für ein echtes Sternchen. `prose.js` übersetzt zwischen dieser Form und dem, was der Editor zeigt.

Ändert sich ein Text, schickt `diff()` keinen neuen Text, sondern eine Operation `edit` mit den geänderten Absätzen und ein paar Orientierungspunkten davor und danach. Deshalb können zwei Menschen in derselben Szene schreiben. Auf dem Server liegen die Texte in einer eigenen Tabelle (`prose`), damit beim Tippen nicht jedes Mal das ganze Projekt geschrieben wird. Frühere Fassungen stehen in `texts`: eine etwa alle zwanzig Minuten und immer eine, bevor viel gelöscht wird, höchstens 40 je Szene.

### Google Docs

`src/google/sync.js` merkt sich zu jeder Szene, worauf sich beide Seiten zuletzt geeinigt haben (`prose.base`). Daraus erkennt es, wer etwas geändert hat, und `merge()` führt beide Fassungen absatzweise zusammen. Im Dokument ändert es nur Absätze, die anders sind. Weicht das Dokument beim Schreiben von dem ab, was gelesen wurde, lehnt Google die Änderung ab, und der Abgleich liest neu.

### Neuzeichnen

Jede Ansicht hat `render(el)` und `update()`. Nach jeder Änderung läuft `update()`. `redraw()` tauscht nur aus, was anders ist, und wartet, solange jemand in einem Feld tippt oder die Maus gedrückt hält. `html` maskiert alle eingesetzten Werte, unverändert übernimmt es nur, was ausdrücklich mit `raw()` markiert ist.

## Texte und Sprachen

Deutsche Texte stehen direkt im Code und sind zugleich die Schlüssel für die anderen Sprachen:

```js
html`<button>Szene hinzufügen</button>`      // html übersetzt seinen eigenen Text
tr('Szene hinzufügen')                       // alles andere mit tr()
tr`„${title}“ löschen?`                      // mit Werten, Schlüssel: „{1}“ löschen?
plural(n, tr('Szene'), tr('Szenen'))         // Zahl und Hauptwort
trAll({ lead: 'Hauptfigur', … })             // ganze Tabellen
```

Das Englische steht in `public/js/lang/en.js`, das der Beispiele in `lang/en-samples.js`. `npm run texts` zeigt, was fehlt oder nicht mehr gebraucht wird, und ein Test besteht nur, wenn beide Sprachen vollständig sind.

- Beschriftungen im Verlauf (`commit('…')`) werden auf Deutsch gespeichert und beim Anzeigen übersetzt. Zwei Menschen mit verschiedenen Sprachen sehen so denselben Verlauf, jeder in seiner.
- Meldungen des Servers sind im Code deutsch. `create-app.js` übersetzt sie nach dem Kopf `Accept-Language`.
- Wörter, die in ein Manuskript kommen („Kapitel 1“), folgen der Sprache des Buches, nicht der Oberfläche.
- Tage, Uhrzeiten und Zahlen folgen dem Land, auf das der Browser eingestellt ist: „October 28, 8:00 p.m.“ oder „28 October, 20:00“. Darum kümmert sich `calendar.js`.

**Eine weitere Sprache:** `lang/xx.js` und `lang/xx-samples.js` nach dem Vorbild von `en` anlegen, sie in `LANGS` in `i18n.js` und in `PREFS` in `auth.js` eintragen und `early.js` sagen, bei welcher Browsersprache sie gilt. Die Menüs des Programms stehen in `desktop/menu.js`.

## Das Programm

Das Programm ist kein zweites Federwerk, sondern derselbe Server und dieselbe Seite in einem Fenster von [Electron](https://www.electronjs.org).

1. `desktop/main.js` denkt sich bei jedem Start ein Geheimnis aus, startet `createApp({ dataDir, solo: geheimnis })` auf `127.0.0.1` und gibt es dem eigenen Fenster als Cookie `federwerk_solo` mit. Alle anderen bekommen 401, auch ein Browser auf demselben Rechner.
2. Mit `solo` gibt es genau ein Konto (`ich`), und alles für mehrere Menschen antwortet mit 404 (`src/solo.js`).
3. Zugangsdaten für Google und die KI kommen aus den Einstellungen statt aus der `.env`. Sie liegen verschlüsselt in `keys.enc` und gelten sofort. Das Fenster erfährt nur, ob es einen Schlüssel gibt, nie den Schlüssel selbst.
4. `lockDown()` sperrt für das Fenster jede Adresse außer der eigenen und jede Berechtigung außer dem Kopieren. Die Seite hat keinen Zugriff auf Node.js, die Menüleiste schickt ihr nur Namen wie `settings` oder `undo`.
5. PDFs macht das Programm selbst: Die Seite füllt `#print` und fragt `/api/pdf`, das Programm druckt sein eigenes Fenster in eine Datei. Im Browser öffnet sich stattdessen das Druckfenster.

Welche Fassung läuft, sagt `edition()` in `privacy.js`: `solo`, `server` oder `demo`. Texte in `guide.js`, die nur für eine gelten, tragen `where`.

Electron lädt für die Rechtschreibprüfung sonst Wörterbücher von Google, auch wenn man sie im Fenster ausschaltet. Deshalb steht in `lockDown()` ausdrücklich, dass es das lassen soll, und `check.js` würde es merken. Nimm beides nicht heraus.

`npm audit` im Ordner `desktop/` kann Funde in electron-builder melden. Dieses Werkzeug packt nur die Dateien dieses Projekts auf dem Rechner, der baut. Im fertigen Programm steckt nichts davon.

## Etwas ergänzen

**Ein Feld für Figuren oder Orte.** In `schema.js` unter `FIELDS` eintragen, dann kennen es Blatt, Suche, Story-Bibel und KI-Hilfe. Textfelder brauchen sonst nichts, für andere Arten kommt eine Zeile in `model.js` dazu. `simple: true` zeigt es auch im einfachen Modus.

**Eine Ansicht.** Datei in `views/` nach dem Vorbild von `seeds.js`, in `main.js` eintragen, Menüpunkt in `index.html` mit `data-only="expert"` oder ohne. Dazu gehört ein Kapitel in `guide.js`, sonst schlägt ein Test fehl.

**Eine Erklärung.** `guide.js` und `lang/en.js` ändern, danach `npm run handbook`. Rundgang, Handbuch in der App und die beiden Handbücher in `docs/` lesen dieselben Texte.

**Eine Art, Projekte zu verbinden.** In `library.js` unter `LINKS`, dazu der Wert in `LINK_TYPES` in `model.js`.

**Eine Änderung an der Datenbank.** In `src/db.js` einen Eintrag an `MIGRATIONS` anhängen, nie einen alten ändern. Backups älterer Versionen bringt derselbe Weg auf den neuen Stand.

**Eine Prüfung.** In `checks()` in `story.js`. Der Schlüssel jeder Meldung muss gleich bleiben, denn an ihm hängt „Ist Absicht“.

## Sicherheit

- Passwörter mit scrypt, Sitzungen nur als Prüfsumme gespeichert, nach acht falschen Versuchen eine Viertelstunde Pause
- Jede verändernde Anfrage braucht den Kopf `X-Federwerk: 1` und muss von derselben Adresse kommen. Fremde Seiten können ihn nicht mitschicken
- Content-Security-Policy ohne fremde Quellen und ohne eingebettete Skripte
- Rechte prüft immer der Server. Wer keinen Zugriff hat, bekommt dieselbe Antwort wie bei einem Projekt, das es nicht gibt
- Google-Zugänge und die Zugangsdaten im Programm mit AES-256-GCM verschlüsselt, der Schlüssel liegt nicht in der Datenbank und nicht im Backup
- Eingefügter Text wird auf Absätze, Kursives und Fettes reduziert, bevor er in die Seite kommt
- Im Container läuft Federwerk ohne Root-Rechte und mit schreibgeschütztem Dateisystem

Eine Lücke gefunden? Bitte nicht als öffentliches Issue melden, sondern über „Security“, „Report a vulnerability“ im Repository.

## Tests

`npm test` startet echte Server auf freien Ports und redet mit ihnen wie ein Browser. Google und die KI-Anbieter sind nachgebaut (`test/fake-google.js`, `test/ai.test.js`). Der Nachbau weist falsche Positionen zurück und vergibt eigene Kennungen für Tabs und Überschriften, ersetzt aber keinen Versuch mit einem echten Konto.

Bei jedem Push laufen Tests und Stilprüfung mit Node 22 und 24. Danach wird das Docker-Image gebaut und gestartet und das Programm einmal unter Linux geöffnet (`.github/workflows/ci.yml`).

## Neue Version

1. `CHANGELOG.md` und `CHANGELOG.de.md` ergänzen und die Version in `package.json` und `desktop/package.json` anpassen, danach in beiden Ordnern `npm install --package-lock-only`
2. `npm run handbook && npm run lint && npm test`
3. Commit, dann `git tag v1.3.0 && git push --follow-tags`

Der Tag startet `.github/workflows/desktop.yml`: Programm für Mac und Windows bauen, Signatur prüfen, Probestart, und wenn alles stimmt, ein Release mit den Dateien und den Abschnitten aus beiden Änderungslisten. Passen Tag und Version nicht zusammen, bricht es ab.
