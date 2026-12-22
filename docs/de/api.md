# API

[English version](../en/api.md)

Alle Adressen beginnen mit `/api`, Daten sind JSON. Die Anmeldung steckt im Cookie `federwerk_session`. Jede Anfrage, die etwas ändert, braucht den Kopf `X-Federwerk: 1`.

```bash
curl -c cookies -H 'X-Federwerk: 1' -H 'Content-Type: application/json' \
  -d '{"login":"tobi","password":"…"}' http://localhost:3005/api/login
curl -b cookies http://localhost:3005/api/projects
```

Fehler haben die Form `{ "error": "Meldung für Menschen", "code": "kurz" }`. Die Meldung kommt auf Deutsch oder Englisch, je nach dem Kopf `Accept-Language`. Ohne Anmeldung kommt 401, ohne Recht 403, bei fremden oder unbekannten Projekten 404.

## Anmeldung und Konto

| Anfrage | Inhalt | Antwort |
|---|---|---|
| `GET /session` | | `setup` (noch kein Konto da), `user`, `server` |
| `POST /setup` | `name`, `login`, `password` | erstes Konto, nur auf einem leeren Server |
| `POST /login` | `login`, `password` | `user`, `server` |
| `POST /logout` | | |
| `GET /invites/:token` | | wofür der Link gilt |
| `POST /invites/:token` | `name`, `login`, `password`, bei Zurücksetzen nur `password`, angemeldet nichts | `user`, `project` |
| `PUT /me` | `name` | `user` |
| `PUT /me/prefs` | `mode`, `theme`, `size`, `lang`, `ai`, `welcomed`, `seen` | `prefs` |
| `PUT /me/password` | `old`, `password` | |
| `POST /me/logout-others` | | beendet alle anderen Anmeldungen |
| `GET /google` | | Zustand der Verbindung |
| `POST /google` | | beginnt die Anmeldung, liefert Code und Adresse |
| `DELETE /google` | | trennt und widerruft |

## Im Programm

Das [Programm](desktop.md) benutzt dieselben Adressen. `server.solo` in `GET /session` ist dann `true`. Statt der Anmeldung gilt das Cookie `federwerk_solo`, das nur das Programmfenster kennt. Alles, wofür es mehrere Menschen braucht (`/setup`, `/login`, `/logout`, `/invites`, `/me/password`, `/me/logout-others`, `/admin/users`, `/admin/invites` und das Verwalten von Mitgliedern), antwortet mit 404. Dazu kommen:

| Anfrage | Inhalt | Antwort |
|---|---|---|
| `GET /keys` | | `google` (`id`, `secret`: vorhanden?), `ai` (`provider`, `model`, `base`, `key`: vorhanden?) |
| `PUT /keys/google` | `id`, `secret`. Leere `id` entfernt die Zugangsdaten | `keys`, `server` |
| `PUT /keys/ai` | `provider` (`anthropic`, `openai` oder leer), `key`, `model`, `base` | `keys`, `server` |
| `POST /pdf` | | druckt, was gerade im Programmfenster in `#print` steht, und liefert die PDF-Datei |

Ein leeres `secret` oder `key` lässt den gespeicherten Schlüssel, wie er ist.

## Projekte

| Anfrage | Wer | Inhalt und Antwort |
|---|---|---|
| `GET /projects` | alle | Liste der eigenen Projekte mit Titel, Genre, Umfang und `links`, den Verbindungen zu anderen |
| `POST /projects` | alle | `project`: Inhalt einer Projektdatei. Antwort: `id` |
| `GET /projects/:id` | Mitglieder | `project`, `rev`, `role`, `members`, `google` |
| `DELETE /projects/:id` | Eigentümer | |
| `POST /projects/:id/ops` | Mitschreibende, Lesende nur für Kommentare | `client`, `rev`, `label`, `ops`. Antwort: alle Änderungen seit `rev` |
| `GET /projects/:id/changes?since=` | Mitglieder | Nummern der Änderungen seit `since` |
| `GET /projects/:id/live?client=&since=` | Mitglieder | Ereignisstrom, siehe unten |
| `POST /projects/:id/look` | Mitglieder | `client`, `view`, `sel`: was jemand gerade ansieht |
| `GET /projects/:id/export` | Mitglieder | Projektdatei mit Bildern |
| `GET /projects/:id/images/:hash` | Mitglieder | ein Bild |
| `GET /projects/:id/history?before=` | Mitglieder | `changes`, `versions` |
| `POST /projects/:id/versions` | Mitschreibende | `name`: Zwischenstand anlegen |
| `POST /projects/:id/versions/:v/restore` | Eigentümer | Zwischenstand zurückholen |
| `GET /projects/:id/members` | Mitglieder | |
| `PUT /projects/:id/members/:user` | Eigentümer | `role`: `owner`, `editor` oder `reader` |
| `DELETE /projects/:id/members/:user` | Eigentümer, jede Person sich selbst | |
| `POST /projects/:id/invites` | Eigentümer | `role`: `editor` oder `reader`. Antwort: `token`, `expires` |
| `POST /projects/:id/google/:book` | Mitschreibende | legt das Dokument eines Bandes an |
| `POST /projects/:id/google/:book/sync` | Mitglieder | gleicht ab. `force`, `again`: Kennungen, die wieder eingefügt werden, `seen`: Szenen, deren Hinweis auf zwei Fassungen gelesen ist |
| `DELETE /projects/:id/google/:book` | Eigentümer | beendet den Abgleich |
| `GET /projects/:id/texts/:scene` | Mitglieder | frühere Textstände |
| `GET /projects/:id/texts/:scene/:text` | Mitglieder | einer davon |
| `POST /projects/:id/ai` | Mitschreibende | `system`, `messages`. Antwort: `text`, `truncated` |

Der Link einer Einladung ist `https://ADRESSE/#einladung-TOKEN`.

### Operationen

| Operation | Wirkung |
|---|---|
| `{ "o": "set", "p": ["scenes", "#s12", "title"], "v": "Der Brief" }` | setzt ein Feld |
| `{ "o": "set", "p": ["scenes", "#s99"], "v": { … } }` | legt einen Datensatz an oder ersetzt ihn |
| `{ "o": "del", "p": ["scenes", "#s12"] }` | löscht |
| `{ "o": "order", "p": ["scenes"], "v": ["s3", "s1", "s2"] }` | ordnet eine Liste neu |
| `{ "o": "edit", "p": ["texts", "s12"], "v": { … } }` | ändert einige Absätze eines Szenentextes, siehe `editOf()` in `public/js/prose.js` |

`#` steht vor der Kennung eines Datensatzes. Einen Szenentext setzt auch `{ "o": "set", "p": ["texts", "s12"], "v": "…" }` als Ganzes. Unbekannte Felder und ungültige Werte entfernt der Server.

### Ereignisse

| Ereignis | Inhalt |
|---|---|
| `change` | `rev`, `user`, `who`, `client`, `label`, `at`, `ops`. Die Nummer ist zugleich die Ereignis-Kennung, nach einem Abbruch geht es dort weiter |
| `presence` | wer das Projekt offen hat und wo |
| `members` | geänderte Mitglieder und Rollen |
| `google` | Zustand der Dokumente |
| `reload` | zu viel verpasst, Projekt neu laden |
| `gone` | Zugriff beendet oder Projekt gelöscht |
| `expired` | Anmeldung beendet, zum Beispiel nach einem Passwortwechsel |

## Verwaltung

Nur für Konten mit „Verwaltung“.

| Anfrage | Wirkung |
|---|---|
| `GET /admin/users` | alle Konten |
| `PUT /admin/users/:id` | `admin`: `true` oder `false` |
| `DELETE /admin/users/:id` | löscht das Konto und seine eigenen Projekte. Abgelehnt, solange andere darin arbeiten |
| `POST /admin/users/:id/reset` | Link für ein neues Passwort |
| `POST /admin/invites` | Link für ein neues Konto |
| `GET /admin/backup` | Backup als Datei |
| `POST /admin/restore` | Backup als Inhalt der Anfrage, ersetzt alles |

## Ohne Anmeldung

`GET /healthz` (ohne `/api`) antwortet mit `{ "ok": true, "version": "…" }`.
