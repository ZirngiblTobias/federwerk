# Google Docs dazuschalten

[English version](../en/google.md)

Du brauchst Google nicht. Federwerk hat einen eigenen Editor, und dein Text liegt bei deinen Projekten. Der Abgleich ist eine Zugabe für alle, die gern in Google Docs schreiben, unterwegs am Handy weiterarbeiten oder andere dort mitlesen lassen.

Einmal eingerichtet, legt Federwerk für jeden Band ein Dokument an und hält beide Seiten auf demselben Stand: Was du in Federwerk schreibst, steht kurz darauf im Dokument, und umgekehrt. Dafür brauchst du einmalig eigene Zugangsdaten von Google. Das dauert etwa zehn Minuten und geht im Programm genauso wie auf dem Server.

1. [Zugangsdaten anlegen](#zugangsdaten-anlegen)
2. [In Federwerk eintragen](#in-federwerk-eintragen)
3. [Konto verbinden und Dokument anlegen](#konto-verbinden-und-dokument-anlegen)
4. [Wie der Abgleich arbeitet](#wie-der-abgleich-arbeitet)
5. [Zu mehreren schreiben](#zu-mehreren-schreiben)
6. [Was Google und Federwerk voneinander sehen](#was-google-und-federwerk-voneinander-sehen)
7. [Wenn etwas klemmt](#wenn-etwas-klemmt)

## Zugangsdaten anlegen

Google baut die Konsole gelegentlich um. Heißt ein Menüpunkt bei dir etwas anders, suche ihn über das Suchfeld oben.

**1. Projekt anlegen.** Öffne [console.cloud.google.com](https://console.cloud.google.com), klicke oben auf die Projektauswahl und lege ein neues Projekt an, zum Beispiel „Federwerk“. Achte darauf, dass es danach oben ausgewählt ist.

**2. Schnittstelle einschalten.** „APIs und Dienste“, „Bibliothek“, dort nach **Google Docs API** suchen und „Aktivieren“ klicken. Mehr braucht Federwerk nicht.

**3. Zustimmungsbildschirm einrichten.** Öffne „Google Auth Platform“ und beginne mit der Einrichtung:

- App-Name, zum Beispiel „Mein Federwerk“, und deine E-Mail-Adresse
- Zielgruppe: **Extern**
- Kontaktadresse für Google, noch einmal deine E-Mail-Adresse

**4. Auf „In Produktion“ stellen.** In der „Google Auth Platform“ unter „Zielgruppe“ auf „App veröffentlichen“ klicken. Das klingt größer, als es ist: Niemand außer dir und, wenn du einen Server betreibst, den Menschen dort benutzt diese Zugangsdaten. Lässt du den Status auf „Testen“, läuft jede Anmeldung nach sieben Tagen ab.

**5. Client erstellen.** „Clients“, „Client erstellen“, Anwendungstyp **Fernseher und Geräte mit begrenzter Eingabe**. Der Name ist egal. Kopiere danach Client-ID und Clientschlüssel gleich, der Schlüssel wird später nicht mehr vollständig angezeigt.

Warum dieser Typ? Andere verlangen eine öffentliche Adresse mit HTTPS, zu der Google zurückleitet. Bei diesem gibst du stattdessen einen kurzen Code ein, und Federwerk muss von außen nicht erreichbar sein.

## In Federwerk eintragen

**Im Programm:** Einstellungen, „Google“. Client-ID und Clientschlüssel einfügen und speichern. Sie liegen danach verschlüsselt in deinem Datenordner.

**Auf dem Server** in der `.env`:

```env
GOOGLE_CLIENT_ID=1234567890-abc….apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=…
```

Danach:

```bash
docker compose up -d
```

Diese Werte sind wie ein Passwort. Gib sie nicht weiter. Die `.env` kommt nie ins Repository.

## Konto verbinden und Dokument anlegen

1. Einstellungen, „Google“, „Mit Google verbinden“. Federwerk zeigt einen Code.
2. Öffne die Google-Seite, melde dich an und gib den Code ein.
3. Erlaube den Zugriff auf die Dateien, die Federwerk anlegt. Setze den Haken, falls Google danach fragt.
4. Projektseite, „Google Docs“, beim Band auf „Dokument anlegen“. Was du in Federwerk schon geschrieben hast, kommt gleich mit.

Warnt Google, dass es die App nicht überprüft hat, ist das richtig: Es ist deine eigene. Über „Erweitert“ geht es weiter. Eine Überprüfung verlangt Google bei privater Nutzung mit weniger als hundert Personen nicht.

Hast du schon ein Manuskript in Google Docs, kopiere den Text in die passenden Szenen, hier oder dort. Vorhandene Dokumente kann Federwerk nicht übernehmen, weil es nur seine eigenen sehen darf. Einen Link darauf kannst du beim Kapitel trotzdem hinterlegen.

## Wie der Abgleich arbeitet

| In Federwerk | Im Dokument |
|---|---|
| Band | ein Dokument |
| Kapitel | ein Tab |
| Szene | eine Überschrift im Stil „Überschrift 2“ |
| Text der Szene | alles unter der Überschrift, bis zur nächsten |

**Wann.** Was du in Federwerk schreibst, geht eine Viertelminute nach dem letzten Tastendruck hinaus, beim Durchschreiben spätestens alle anderthalb Minuten. Was im Dokument dazukommt, holt Federwerk alle fünf Minuten (auf dem Server einstellbar mit `GOOGLE_SYNC_MINUTES`), beim Öffnen des Schreibmodus und auf Knopfdruck. Hat sich nichts geändert, fragt es nur die Versionsnummer ab.

**Text.** Absätze, Kursives und Fettes wandern in beide Richtungen. Andere Formatierungen im Dokument fasst Federwerk nicht an, zeigt sie aber auch nicht. Im Dokument ändert es nur die Absätze, die anders sind, und lässt den Rest stehen.

**Beide Seiten geändert.** Federwerk führt die Absätze zusammen. Nur wo beide dieselbe Stelle geändert haben, gilt das Dokument. Deine Fassung liegt dann bei den früheren Textständen hinter dem Uhr-Symbol, und über dem Text steht ein Hinweis.

**Neue Szenen** in Federwerk bekommen eine Überschrift an der passenden Stelle. Eine neue „Überschrift 2“ im Dokument wird zu einer Szene.

**Titel** folgen der Seite, auf der du sie zuletzt geändert hast. Hast du beide geändert, gilt Federwerk.

**Reihenfolge der Szenen in einem Kapitel.** Ordnest du im Dokument um, zieht Federwerk nach. Umgekehrt verschiebt Federwerk keinen Text, sondern sagt dir auf der Projektseite, dass die Reihenfolge abweicht.

**Kapitel** legst du in Federwerk an, dort änderst du auch ihre Reihenfolge. Die Nummer im Tab-Titel passt Federwerk an, den Tab selbst schiebst du im Dokument an seinen Platz. Eigene Tabs, zum Beispiel für Notizen, lässt Federwerk in Ruhe.

**Szenen und Kapitel löscht Federwerk im Dokument nie.** Löschst du eine Szene in Federwerk, bleibt ihr Text im Dokument stehen. Fehlt eine Überschrift im Dokument, bietet dir die Projektseite an, sie mit dem letzten Textstand wieder einzufügen.

**Vorschläge**, die noch niemand angenommen hat, zählen nicht mit.

**Wörter von heute.** Der Zuwachs im Dokument zählt für dein Tagesziel. Mehr als 8.000 Wörter auf einmal wertet Federwerk als eingefügt und zählt sie nicht als geschrieben.

**Trennen.** Auf der Projektseite beendest du den Abgleich. Dokument und Text bleiben, jeder für sich.

## Zu mehreren schreiben

Ein Dokument gehört der Person, die es angelegt hat, und über ihr Konto läuft der Abgleich. Damit andere darin schreiben können, gibt sie es in Google Docs für sie frei. Wer in Federwerk schreibt, braucht kein Google-Konto.

Verlässt diese Person das Projekt, trenne die Verbindung auf der Projektseite und lege ein neues Dokument an. Federwerk füllt es mit dem letzten Textstand.

## Was Google und Federwerk voneinander sehen

**Federwerk darf** Dokumente anlegen und nur diese lesen und ändern (Berechtigung `drive.file`). Alles andere in deinem Google Drive bleibt unsichtbar. Außerdem erfährt es deine E-Mail-Adresse, um das verbundene Konto anzuzeigen.

**Google bekommt** Kapitel- und Szenentitel und den Text der Szenen in Bänden, für die du ein Dokument angelegt hast. Figuren, Beziehungen, Notizen und alles Übrige bleiben bei dir.

**Gespeichert** wird ein Zugangsschlüssel für jedes verbundene Konto, verschlüsselt in der Datenbank. Der Schlüssel dazu liegt daneben in `secret.key` oder steht auf dem Server als `SECRET_KEY` in der `.env`. „Verbindung trennen“ in den Einstellungen löscht ihn und widerruft den Zugriff bei Google. Unter [myaccount.google.com/connections](https://myaccount.google.com/connections) kannst du ihn auch dort entziehen.

**Bedingungen:** Mit den Zugangsdaten nimmst du die [Nutzungsbedingungen der Google-Schnittstellen](https://developers.google.com/terms?hl=de) an. Betreibst du Federwerk nur für dich und Menschen, die du kennst, ist damit alles getan. Willst du es öffentlich für Fremde anbieten, verlangt Google unter anderem eine eigene Datenschutzerklärung.

## Wenn etwas klemmt

| Meldung | Lösung |
|---|---|
| „Google ist hier noch nicht eingerichtet“ | Im Programm fehlen die Zugangsdaten in den Einstellungen. Auf dem Server fehlen `GOOGLE_CLIENT_ID` und `GOOGLE_CLIENT_SECRET` in der `.env`, oder `docker compose up -d` steht noch aus |
| „Google kennt die hinterlegten Zugangsdaten nicht“ | Tippfehler, oder der Client hat einen anderen Typ als „Fernseher und Geräte mit begrenzter Eingabe“ |
| „… ist die Google Docs API nicht eingeschaltet“ | Schritt 2 nachholen. Es kann ein paar Minuten dauern, bis Google es merkt |
| „Die Verwaltung deines Google-Kontos erlaubt diesen Zugriff nicht“ | Firmen- oder Schulkonto. Nimm ein privates oder frag die Verwaltung |
| „Bitte erlaube Federwerk im Google-Fenster den Zugriff …“ | Beim Anmelden fehlte der Haken. Verbinde neu und setze ihn |
| „Die Anmeldung bei Google ist abgelaufen“ | Neu verbinden. Passiert das jede Woche, steht der Status noch auf „Testen“ (Schritt 4) |
| „Das Dokument ist nicht mehr da“ | Es liegt im Papierkorb von Google Drive. Hol es zurück, oder trenne die Verbindung und lege ein neues an |
| „Google bittet um eine kurze Pause“ | Zu viele Anfragen. Der nächste Versuch folgt von allein |
