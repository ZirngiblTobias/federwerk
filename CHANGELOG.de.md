# Änderungen

[English version](CHANGELOG.md)

Alle nennenswerten Änderungen an Federwerk. Die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## [1.2.0] - 2026-12-22

**Geflecht heißt jetzt Federwerk.** Die App begleitet jetzt den ganzen Weg vom ersten Einfall bis zum fertigen Manuskript, und das sagt auch der Name: die Feder für den ersten Strich, das Werk für das fertige Buch. Deine Daten kommen mit. Wer von Version 1.1 kommt, liest zuerst die kurze Anleitung für das [Programm](docs/de/desktop.md#umstieg-von-geflecht) oder den [Server](docs/de/server.md#umstieg-von-geflecht).

- **Ein eigener Editor.** Du schreibst direkt in Federwerk: kursiv, fett, Absatztrenner, typografische Anführungszeichen nach deiner Wahl, Wortzahl beim Tippen, eine Ansicht, die nur den Text zeigt, und frühere Textstände zu jeder Szene. Auch zu zweit in derselben Szene
- **Google Docs ist freiwillig.** Schaltest du es dazu, läuft der Abgleich jetzt in beide Richtungen, auch mit Kursivem und Fettem. Ändern beide Seiten dieselbe Stelle, geht nichts verloren
- **Mehrere Projekte in einem Bücherregal**, verbunden als Fortsetzung, Vorgeschichte oder im selben Universum. Lege mehrere auf einmal an und nimm Figuren, Orte und Weltwissen mit. Was sich dort später ändert, bringst du hier auf den neuen Stand
- **Export:** das Manuskript als PDF wie im Buch oder als Normseite, oder als Markdown. Die Story-Bibel mit Figuren, Orten, Welt und Handlung, mit oder ohne Geheimnisse. Das ganze Projekt als Datei
- **Deutsch und Englisch:** Oberfläche, Rundgang, Handbuch, beide Beispiele und alle Anleitungen. Jede Person wählt für sich, und die Sprache eines Buches ist davon unabhängig
- **Ein Symbol** für das Programm und ein Befehl, der es auf deinem eigenen Rechner baut
- Die Kurzgeschichte „Regal 14“ hat jetzt echte Szenen zum Lesen, Ändern und Exportieren
- Behoben: Im Programm und in der Demo ließ sich das Handbuch manchmal nicht öffnen
- Behoben: Wer in eines der Beispiele eingeladen wurde, landete in einer eigenen Kopie davon
- Behoben: In Büchern mit Hunderten von Szenen brauchten die Andeutungen Sekunden zum Öffnen
- Behoben: In kleinen Fenstern konnte der Rundgang genau das verdecken, was er gerade erklärt
- Behoben: In einem vollen Beziehungsnetz lagen Beschriftungen übereinander
- Behoben: Beim Stand von Szenen und bei Andeutungen fehlten Namen für Vorleseprogramme

## [1.1.0] - 2026-12-22

- **Als Programm** für Mac und Windows: ein Fenster, kein Server, kein Konto, alle Daten auf dem eigenen Rechner. GitHub baut die Dateien bei jeder neuen Version selbst
- **Zwei Beispiele zur Auswahl**, beim ersten Start und bei jedem Rundgang: die neue Kurzgeschichte „Regal 14“ mit vier Figuren und drei Orten oder der Roman „Das Licht von Rabenoog“
- **Deine Daten:** Das Startfenster und die Einstellungen sagen, wo alles liegt und was gerade hinausgeht. Eine automatische Prüfung stellt sicher, dass das Programm von allein niemanden anspricht
- Zugangsdaten für Google und die KI trägst du im Programm in den Einstellungen ein, verschlüsselt gespeichert und sofort wirksam
- Backups wandern zwischen Programm und Server hin und her
- Zeichnungen für Schalter, Küche und Bahnsteig, dazu eine zweite Karte
- Behoben: Mit großer Schrift war die Seite in Fenstern zwischen 900 und 980 Punkten Breite zusammengequetscht
- Behoben: Bei manchen Fensterbreiten war die Werkzeugleiste des Beziehungsnetzes abgeschnitten

## [1.0.0] - 2026-12-22

Erste Version mit eigenem Server.

- Server mit Konten, Einladungen per Link, Projekten und einer SQLite-Datenbank
- Zusammen arbeiten in Echtzeit mit drei Rollen, Kommentaren, Verlauf und Zwischenständen. Offline geht es weiter, Änderungen werden nachgetragen
- Google Docs: ein Dokument pro Band, ein Tab pro Kapitel, eine Überschrift pro Szene, automatischer Abgleich und frühere Textstände
- KI-Hilfe mit Anthropic, OpenAI, Azure oder eigenen Modellen, pro Projekt einzuschalten
- Einfacher Modus und Expertenmodus
- Rundgang durch alle Einstellungen und Handbuch, beides passend zum Modus
- Eigene Kalender für erfundene Welten
- Nächtliche Backups, Backup und Wiederherstellung in der App, Skripte für die Kommandozeile
