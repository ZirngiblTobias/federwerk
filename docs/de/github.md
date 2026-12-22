# Auf GitHub veröffentlichen

[English version](../en/github.md)

## Vorher anpassen

| Wo | Was |
|---|---|
| `LICENSE` | den Namen hinter `Copyright (c) 2026` |
| `README.md`, `README.de.md` und die Anleitungen in `docs/` | `YOUR-NAME` durch deinen GitHub-Namen ersetzen |

Alle Stellen auf einmal, auf dem Mac und unter Linux:

```bash
grep -rl YOUR-NAME README*.md docs | xargs perl -pi -e 's/YOUR-NAME/dein-github-name/g'
```

## Hochladen

Erst privat, damit du alles in Ruhe ansehen kannst:

```bash
cd federwerk
git init -b main
git add .
git status          # keine .env, kein data/, keine *.db
git commit -m "Federwerk 1.2.0"
gh repo create federwerk --private --source=. --push \
  --description "A writing desk for novelists: characters, places, scenes, the threads between them, and your text. Everything stays on your computer."
```

Sieh dir die Seite im Browser an, auch die Bilder. Dann machst du sie öffentlich. Kopien, die andere danach ziehen, bekommst du nicht zurück:

```bash
gh repo edit --visibility public --accept-visibility-change-consequences
```

Ohne die [GitHub-CLI](https://cli.github.com): auf GitHub ein leeres, privates Repository anlegen und den dort angezeigten Befehlen für ein bestehendes Projekt folgen. Öffentlich machst du es später unter „Settings“, „General“, „Danger Zone“.

Passende Themen für die Seite: `writing`, `novel`, `editor`, `worldbuilding`, `story-planner`, `privacy`, `self-hosted`, `electron`, `google-docs`, `sqlite`.

## Das Programm zum Herunterladen anbieten

Das Programm für Mac und Windows baut GitHub selbst. Du brauchst dafür keinen Mac, kein Entwicklerkonto und keine Schlüssel:

```bash
git tag v1.2.0
git push --tags
```

Nach einigen Minuten stehen die Dateien unter „Releases“, mit Anleitung für den ersten Start auf Deutsch und Englisch. Den Fortschritt siehst du unter „Actions“, „Program“. Für öffentliche Repositorys ist das [kostenlos](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

- **Vorher ausprobieren:** „Actions“, „Program“, „Run workflow“. Die Dateien hängen dann nur an diesem Durchlauf, ein Release entsteht nicht.
- **Kein Release?** Der Durchlauf zeigt, woran es lag. Schlägt der Schritt „Start it once“ fehl, startet das Programm nicht oder es wollte jemanden im Internet ansprechen. Beides soll niemand herunterladen.
- **Noch einmal:** Tag löschen mit `git push --delete origin v1.2.0 && git tag -d v1.2.0`, Fehler beheben, neu setzen.

Ohne bezahlte Signatur fragen Mac und Windows beim ersten Start nach. Das steht in der [Anleitung zum Programm](desktop.md) und in jedem Release. Willst du die Rückfrage auf dem Mac eines Tages loswerden, brauchst du das Apple Developer Program für 99 US-Dollar im Jahr und trägst Zertifikat und Zugang als Secrets ein, siehe [electron-builder](https://www.electron.build/code-signing-mac).

## Was nie ins Repository gehört

- `.env` mit den Zugangsdaten für Google und die KI
- der Datenordner mit allen Geschichten, Backups, `secret.key`, `keys.enc`
- exportierte Projekte und die JSON-Datei, die Google beim Anlegen des Clients anbietet

`.gitignore` hält die ersten beiden fern. Ist doch einmal ein Schlüssel hochgeladen worden, reicht Löschen nicht, denn er bleibt im Verlauf sichtbar. Erzeuge sofort neue Zugangsdaten: bei Google unter „Clients“, bei der KI beim Anbieter.

## Wegen Google

- **Jede Installation braucht eigene Zugangsdaten.** Google verbietet, Zugangsdaten in offene Projekte einzubetten. `.env.example` bleibt deshalb leer, und die [Anleitung](google.md) erklärt allen, wie sie eigene anlegen.
- **Kein Anschein einer Verbindung zu Google.** Kein Google-Logo im Projekt, kein „Google“ im Namen, und der Hinweis in der README bleibt stehen.
- **Kein Code von Google im Projekt.** Federwerk spricht die Schnittstelle direkt an. Für die Wahl deiner Lizenz hat Google also keine Bedeutung.
- **Eine öffentliche Instanz ist etwas anderes als öffentlicher Code.** Lässt du Fremde auf deinen Server, brauchst du nach den Bedingungen von Google eine Datenschutzerklärung, und in Deutschland kommen Impressum und DSGVO dazu.

Die Regeln stehen in den [Google APIs Terms of Service](https://developers.google.com/terms). Das ist keine Rechtsberatung.

## Automatische Prüfung

Bei jedem Push laufen Tests und Stilprüfung, danach werden Docker-Image und Programm einmal gestartet. Dafür musst du nichts einrichten. Schalte unter „Settings“, „Advanced Security“ zusätzlich Dependabot, Secret Scanning und „Private vulnerability reporting“ ein.

## Demo auf GitHub Pages

`npm run build:demo` erzeugt den Ordner `demo/` mit einer Version ohne Server, die alles im Browser speichert. Du kannst ihn auf jeden Webspace legen, auch auf GitHub Pages.
