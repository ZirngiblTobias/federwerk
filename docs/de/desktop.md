# Federwerk als Programm

[English version](../en/desktop.md)

Ein Fenster, ein Doppelklick, kein Server und kein Konto. **Alles, was du eingibst, bleibt auf deinem Rechner.**

Das Programm kann dasselbe wie die [Server-Version](server.md), nur ohne alles, wofür man mehrere Menschen oder Geräte braucht: Einladungen, gemeinsames Schreiben und den Zugriff vom Handy. Deine Projekte kannst du jederzeit [von einem zum anderen mitnehmen](#umziehen).

1. [Herunterladen](#herunterladen)
2. [Erster Start auf dem Mac](#erster-start-auf-dem-mac)
3. [Erster Start unter Windows](#erster-start-unter-windows)
4. [Umstieg von Geflecht](#umstieg-von-geflecht)
5. [Wo deine Daten liegen](#wo-deine-daten-liegen)
6. [Was deinen Rechner verlässt](#was-deinen-rechner-verlässt)
7. [Umziehen](#umziehen)
8. [Neue Versionen](#neue-versionen)
9. [Selbst bauen](#selbst-bauen)
10. [Wenn etwas klemmt](#wenn-etwas-klemmt)

## Herunterladen

Es gibt Federwerk nur hier auf GitHub, in keinem App Store. Auf der Seite [Releases](https://github.com/ZirngiblTobias/federwerk/releases/latest) liegt für jeden Rechner eine Datei:

| Rechner | Datei |
|---|---|
| Mac mit Apple-Chip (M1 und neuer), ab macOS 13 | `Federwerk-…-mac-arm64.dmg` |
| Mac mit Intel-Chip, ab macOS 13 | `Federwerk-…-mac-x64.dmg` |
| Windows 10 und 11 | `Federwerk-…-windows-x64.exe` |

Welcher Chip in deinem Mac steckt, steht unter „Apfel-Menü“, „Über diesen Mac“. In `SHA256SUMS.txt` findest du Prüfsummen, falls du den Download kontrollieren möchtest.

## Erster Start auf dem Mac

1. Die `.dmg` öffnen und Federwerk in den Ordner „Programme“ ziehen.
2. Federwerk öffnen. Der Mac meldet, dass er das Programm nicht überprüfen kann. Klicke auf **Fertig**, nicht auf „In den Papierkorb legen“.
3. „Systemeinstellungen“, „Datenschutz & Sicherheit“, ganz nach unten zu „Sicherheit“. Dort steht, dass Federwerk blockiert wurde. Klicke auf **Dennoch öffnen** und bestätige. Der Knopf bleibt nach dem Versuch etwa eine Stunde lang stehen.

Danach öffnet es sich wie jedes andere Programm.

**Warum das nötig ist:** Apple prüft Programme nur für Entwicklerinnen und Entwickler, die dafür 99 US-Dollar im Jahr bezahlen. Federwerk hat eine kostenlose Signatur. Sie genügt dem Mac, um das Programm auszuführen, sagt ihm aber nicht, von wem es stammt. Deshalb fragt er einmal nach. Wer das nicht möchte, [baut Federwerk selbst](#selbst-bauen), dann entfällt die Frage.

## Erster Start unter Windows

Öffne die `.exe`. Erscheint „Der Computer wurde durch Windows geschützt“, klicke auf **Weitere Informationen** und dann auf **Trotzdem ausführen**. Der Grund ist derselbe wie beim Mac: Die Datei hat keine bezahlte Signatur. Installiert wird nur für dein Benutzerkonto, Administratorrechte braucht es nicht.

**Sprache:** Federwerk beginnt in der Sprache deines Systems, Deutsch oder Englisch. Im Startfenster und in den Einstellungen wechselst du sie, die Menüs ziehen mit.

## Umstieg von Geflecht

Bis Version 1.1 hieß das Programm „Geflecht“. Beim ersten Start holt sich Federwerk von dort alles: Projekte, Einstellungen und Zugangsdaten. Der alte Datenordner ist danach leer.

1. Geflecht beenden.
2. Federwerk installieren und öffnen. Prüfe, ob deine Projekte da sind.
3. Geflecht löschen, auf dem Mac aus „Programme“, unter Windows über „Einstellungen“, „Apps“.

## Wo deine Daten liegen

| | Ordner |
|---|---|
| Mac | `~/Library/Application Support/Federwerk/data` |
| Windows | `%APPDATA%\Federwerk\data` |

Du öffnest ihn im Programm über das Menü „Hilfe“, „Datenordner öffnen“.

| Datei | Inhalt |
|---|---|
| `federwerk.db` | alle Projekte mit Texten, Bildern, Verlauf und früheren Textständen |
| `backups/` | eine Kopie für jeden Tag, an dem du Federwerk benutzt, die letzten sieben |
| `keys.enc`, `secret.key` | deine Zugangsdaten für Google und die KI, verschlüsselt, und der Schlüssel dazu |
| `protokoll.txt` | Fehlermeldungen, falls es welche gab |

Die Kopien liegen auf demselben Rechner. Sichere deshalb ab und zu ein Backup woandershin: „Ablage“ (unter Windows „Datei“), „Backup sichern“. Time Machine und andere Sicherungsprogramme erfassen den Ordner auch von allein.

Löschst du das Programm, bleiben deine Daten liegen. Willst du auch sie loswerden, lösche danach den Ordner `Federwerk`.

## Was deinen Rechner verlässt

Von allein nichts. Es gibt keinen Dienst hinter Federwerk, keine Anmeldung, keine Statistik und keine Suche nach Updates. Zwei Ausnahmen richtest du selbst ein, und in den Einstellungen siehst du unter „Deine Daten“ jederzeit, ob sie an sind:

- **Google Docs:** Kapitel- und Szenentitel und der Text deiner Szenen. Figuren, Beziehungen und Notizen nicht. [Einrichten](google.md)
- **KI-Hilfe:** die Angaben, die für deine Frage nötig sind, und nur, wenn du eine stellst. Mit einem Modell auf deinem eigenen Rechner verlässt auch das ihn nicht. [Einrichten](ai.md)

**So ist das abgesichert:**

- Das Fenster darf nur mit dem Programm selbst reden, jede andere Adresse ist gesperrt. Links öffnen sich in deinem Browser.
- Das Programm nimmt nur Verbindungen von deinem eigenen Rechner an, und auch davon nur die des eigenen Fensters. Bei jedem Start gilt ein neues Geheimnis.
- Kamera, Mikrofon, Standort und Zwischenablage bleiben zu. Nur kopieren darf Federwerk, wenn du auf „Kopieren“ klickst.
- Bevor GitHub eine neue Version anbietet, wird sie dort einmal gestartet und dabei mitgeschrieben, welche Adressen sie anspricht. Ist eine fremde dabei, gibt es keine neue Version. Die Prüfung steht in [`desktop/check.js`](../../desktop/check.js).

## Umziehen

**Auf einen anderen Rechner.** Im alten Programm „Backup sichern“, im neuen „Einstellungen“, „Deine Daten“, „Backup einspielen“. Es ersetzt alles, was dort schon liegt. Die Zugangsdaten für Google und die KI sind nicht dabei, trage sie neu ein.

**Vom Server zum Programm.** Genauso: Auf dem Server unter „Einstellungen“, „Server“ ein Backup herunterladen und im Programm einspielen. Es zeigt dann die Projekte des ersten Kontos, das den Server verwaltet.

**Vom Programm auf einen Server.** Das Backup dort einspielen. Danach heißt das einzige Konto `ich` und hat noch kein Passwort. Lass dir auf dem Server einen Link dafür geben:

```bash
docker compose exec federwerk npm run reset-password -- ich http://SERVER-IP:3005
```

**Einzelne Projekte** gibst du als Datei weiter, auch zwischen Programm, Server und Demo: Projektseite, „Exportieren“, „Ganzes Projekt“. Im Bücherregal liest „Projekt einlesen“ sie wieder ein.

## Neue Versionen

Federwerk sucht nicht nach Updates, denn dafür müsste es nach draußen fragen. Willst du Bescheid bekommen, klicke auf der GitHub-Seite auf „Watch“, „Custom“, „Releases“.

Zum Aktualisieren lädst du die neue Datei und ersetzt das alte Programm. Deine Daten bleiben. Der Mac fragt bei jeder heruntergeladenen Version noch einmal nach.

## Selbst bauen

Du brauchst [Node.js](https://nodejs.org) ab Version 22.13. So entsteht ein richtiges Programm für den Rechner, an dem du sitzt, mit eigenem Symbol, und es öffnet sich gleich:

```bash
git clone https://github.com/ZirngiblTobias/federwerk.git
cd federwerk && npm ci
cd desktop && npm ci
npm run app
```

Es liegt danach in `desktop/dist`. Auf dem Mac ziehst du es von dort in „Programme“. Selbst gebaute Programme öffnet der Mac ohne Rückfrage, weil sie nicht aus dem Internet kommen.

`npm start` öffnet nur das Fenster, ohne etwas zu bauen, und `npm run dist` packt die Dateien, die auch auf der Seite Releases liegen.

## Wenn etwas klemmt

| Problem | Lösung |
|---|---|
| Der Mac nennt Federwerk „beschädigt“ | Beim Herunterladen ist etwas schiefgegangen, lade die Datei neu. Hilft das nicht, entferne im Terminal den Vermerk des Browsers: `xattr -dr com.apple.quarantine /Applications/Federwerk.app` |
| „Dennoch öffnen“ fehlt | Versuche zuerst, Federwerk zu öffnen. Der Knopf erscheint erst danach und verschwindet nach etwa einer Stunde wieder |
| „… übernimmt deine Daten aus Geflecht“ | Das alte Programm läuft noch. Beende es und starte Federwerk noch einmal |
| „Federwerk startet nicht“ | In der Meldung steht der Grund. Deine Daten sind unverändert. Mehr steht in `protokoll.txt` im Datenordner |
| „… stammen aus einer neueren Version“ | Du hast eine ältere Version gestartet. Lade die aktuelle |
| Auf der Adresse im Browser steht nur „Federwerk läuft als Programm“ | So soll es sein. Nur das Programmfenster kommt an deine Daten |
| Google oder die KI melden einen Fehler | Tabellen in [Google Docs dazuschalten](google.md#wenn-etwas-klemmt) und [KI-Hilfe](ai.md#wenn-etwas-klemmt) |
