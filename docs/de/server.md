# Federwerk auf dem eigenen Server

[English version](../en/server.md)

Diese Anleitung gilt für Federwerk auf dem eigenen Server. Schreibst du allein und nur an einem Rechner, ist das [Programm für Mac und Windows](desktop.md) einfacher.

1. [Voraussetzungen](#voraussetzungen)
2. [Installation mit Docker](#installation-mit-docker)
3. [Einstellungen in der .env](#einstellungen-in-der-env)
4. [Erster Start](#erster-start)
5. [Andere einladen](#andere-einladen)
6. [HTTPS und Zugriff von unterwegs](#https-und-zugriff-von-unterwegs)
7. [Federwerk im eigenen Fenster](#federwerk-im-eigenen-fenster)
8. [Updates](#updates)
9. [Umstieg von Geflecht](#umstieg-von-geflecht)
10. [Backups](#backups)
11. [Passwort vergessen](#passwort-vergessen)
12. [Ohne Docker](#ohne-docker)
13. [Fehlersuche](#fehlersuche)

## Voraussetzungen

- Ein Rechner, der läuft, wenn du schreibst: Heimserver, NAS, Raspberry Pi oder gemieteter Server. Er braucht ein 64-Bit-System (Intel, AMD oder ARM).
- [Docker Engine mit Compose](https://docs.docker.com/engine/install/). [Ohne Docker](#ohne-docker) geht es auch.
- Ein aktueller Browser. Geprüft wird mit Chrome und mit WebKit, der Grundlage von Safari.

## Installation mit Docker

```bash
git clone https://github.com/ZirngiblTobias/federwerk.git
cd federwerk
cp .env.example .env
nano .env                                  # BIND_IP und APP_PORT prüfen
docker compose up -d --build
docker compose ps                          # Status sollte "healthy" werden
curl http://localhost:3005/healthz         # {"ok":true,"version":"1.2.0"}
```

Hast du statt des Repositorys eine Zip-Datei, entpacke sie und beginne bei `cd federwerk`.

Alle Daten liegen im Docker-Volume `federwerk_data`. Neustarts und Updates lassen es unangetastet. **Führe niemals `docker compose down -v` aus**, das `-v` löscht das Volume.

## Einstellungen in der .env

Nach jeder Änderung einmal `docker compose up -d` ausführen.

| Variable | Standard | Bedeutung |
|---|---|---|
| `BIND_IP` | `0.0.0.0` | Über welche Netzwerkverbindung Federwerk erreichbar ist, siehe unten |
| `APP_PORT` | `3005` | Port auf dem Server. Jede App braucht ihren eigenen |
| `COOKIE_SECURE` | `false` | `true`, sobald du Federwerk nur noch über HTTPS öffnest |
| `TRUST_PROXY` | `false` | `true` hinter einem Reverse-Proxy. Sind es mehrere hintereinander, ihre Anzahl |
| `APP_TIMEZONE` | `Europe/Berlin` | Bestimmt, wann ein neuer Schreibtag beginnt und wann die nächtliche Sicherung läuft |
| `BACKUP_KEEP` | `7` | Wie viele nächtliche Sicherungen liegen bleiben, `0` schaltet sie ab |
| `DATA_VOLUME` | `federwerk_data` | Name des Docker-Volumes |
| `SECRET_KEY` | leer | Verschlüsselt die gespeicherten Google-Anmeldungen. Leer heißt: Federwerk legt selbst einen Schlüssel im Datenordner an |
| `GOOGLE_…` | leer | [Google Docs dazuschalten](google.md) |
| `AI_…` | leer | [KI-Hilfe einrichten](ai.md) |

### Welche `BIND_IP`?

| Wert | Erreichbar | Wann |
|---|---|---|
| `0.0.0.0` | über alle Verbindungen | Server zu Hause hinter dem Router, ohne Portfreigabe |
| `192.168.178.50` (Adresse deines Servers) | nur aus dem Heimnetz | zu Hause, als zusätzliche Absicherung |
| `127.0.0.1` | nur vom Server selbst | ein Reverse-Proxy wie Caddy oder Nginx sitzt davor |
| Adresse aus Tailscale oder WireGuard | nur über das VPN | Zugriff ausschließlich über VPN |

**Wichtig:** Docker trägt freigegebene Ports an der Firewall `ufw` vorbei ein. Verwende auf einem Server mit öffentlicher Adresse deshalb nie `0.0.0.0`.

## Erster Start

Öffne `http://SERVER-IP:3005`. Wer zuerst kommt, legt das erste Konto an und verwaltet damit den Server. Mach das gleich nach der Installation, bevor du die Adresse weitergibst. Das Passwort braucht mindestens 8 Zeichen.

Federwerk spricht Deutsch und Englisch. Es beginnt in der Sprache deines Browsers, auf der Anmeldeseite, im Startfenster und in den Einstellungen wechselst du sie. Jede Person wählt für sich.

Danach entscheidest du dich zwischen einfachem Modus und Expertenmodus und zwischen zwei Beispielen, einer Kurzgeschichte und einem Roman. Ein Rundgang zeigt dir darin alles. Eigene Projekte legst du im Bücherregal an, dort steht auch das andere Beispiel.

## Andere einladen

- **In ein Projekt:** Projektseite, „Wer mitmacht“. Der Link gilt sieben Tage und für eine Person. Wer noch kein Konto hat, legt dabei eines an.
- **Nur auf den Server:** Einstellungen, „Server“. So bekommt jemand ein Konto für eigene Projekte.

Wer den Server verwaltet, sieht Namen und Anzahl der Projekte, aber keine Inhalte fremder Projekte in der App. In der Datenbank und in Backups liegen sie allerdings unverschlüsselt. Lade also nur Menschen ein, die dir das zutrauen, und sag ihnen das.

## HTTPS und Zugriff von unterwegs

Im Heimnetz reicht HTTP. Richte für unterwegs **keine Portweiterleitung** auf Port 3005 ein. Besser ist einer dieser Wege:

**Tailscale oder WireGuard.** Server und Geräte sind in einem privaten Netz. Mit `tailscale serve --bg 3005` gibt es HTTPS gleich dazu.

**Reverse-Proxy mit eigener Domain.** Setze `BIND_IP=127.0.0.1`. Mit [Caddy](https://caddyserver.com) genügt:

```text
buch.example.de {
    reverse_proxy 127.0.0.1:3005
}
```

Mit Nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:3005;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;      # Verbindung für Änderungen der anderen
    client_max_body_size 0;     # Bilder und Backups
}
```

In beiden Fällen danach in der `.env`:

```env
COOKIE_SECURE=true
TRUST_PROXY=true
```

Mit `COOKIE_SECURE=true` klappt die Anmeldung **nur noch über HTTPS**.

Federwerk gehört auf eine eigene Adresse oder Subdomain, nicht in einen Unterordner wie `example.de/federwerk`.

## Federwerk im eigenen Fenster

Auf Mac und Windows lässt sich Federwerk wie ein Programm öffnen, mit eigenem Symbol und ohne Adressleiste:

- **Chrome und Edge:** Symbol zum Installieren rechts in der Adressleiste. Das gibt es nur über HTTPS oder auf dem Server selbst unter `localhost`.
- **Safari auf dem Mac:** Ablage, „Zum Dock hinzufügen“.
- **iPad und iPhone:** Teilen, „Zum Home-Bildschirm“.

## Updates

```bash
cd federwerk
docker compose exec federwerk npm run backup      # zur Sicherheit
git pull
docker compose up -d --build
```

Hast du Federwerk als Zip-Datei, ersetze stattdessen die Dateien im Ordner. Deine `.env` behältst du. Änderungen an der Datenbank laufen beim Start von allein.

Zurück auf eine ältere Version geht es nur mit einem Backup von vor dem Update.

## Umstieg von Geflecht

Bis Version 1.1 hieß Federwerk „Geflecht“. Container und Volume tragen jetzt den neuen Namen, deshalb braucht dieses eine Update zwei Schritte mehr:

```bash
cd geflecht
docker compose exec geflecht npm run backup       # zur Sicherheit
docker compose down                               # ohne -v
```

Hole die neue Version in einen Ordner `federwerk`, nimm deine alte `.env` mit und sag Federwerk darin, wo die Daten liegen:

```env
DATA_VOLUME=geflecht_data
```

Dann `docker compose up -d --build`. Federwerk findet die alte Datenbank, benennt sie um und bringt sie auf den neuen Stand. Konten, Anmeldungen, Projekte und die Verbindung zu Google bleiben.

Wer Federwerk ohne Docker betreibt, zeigt mit `DATA_DIR` einfach auf den bisherigen Datenordner.

## Backups

**Von allein.** Jede Nacht nach 3 Uhr entsteht eine Kopie im Datenordner unter `backups/`. Die letzten sieben bleiben liegen. Sie schützt vor Versehen, nicht vor einer kaputten Festplatte, denn sie liegt auf demselben Rechner.

**In der App.** Einstellungen, „Server“, „Backup herunterladen“. Bewahre die Datei woanders auf. „Backup einspielen“ ersetzt alles auf dem Server durch den Inhalt der Datei.

**Per Skript**, zum Beispiel für einen Cronjob:

```bash
docker compose exec -T federwerk npm run backup -- /data/backups/federwerk.db
docker compose cp federwerk:/data/backups/federwerk.db ./federwerk-$(date +%F).db
docker compose exec -T federwerk rm /data/backups/federwerk.db
```

Alle drei Wege funktionieren im laufenden Betrieb. Ein Backup enthält Projekte, Texte, Bilder, frühere Textstände, Verlauf und Konten, Passwörter nur als nicht umkehrbaren Prüfwert. Nicht enthalten sind laufende Anmeldungen, Einladungen und die Verbindung zu Google.

**Umzug auf einen neuen Server.** Neu installieren, ein beliebiges erstes Konto anlegen, Backup einspielen und mit dem alten Konto anmelden. Google verbindest du danach neu.

**Wenn gar nichts mehr startet:** Ein Backup ist eine fertige Datenbank. Lege sie als `federwerk.db` in den Datenordner:

```bash
docker compose stop
docker run --rm --user root -v federwerk_data:/data -v "$PWD":/hier federwerk sh -c \
  'rm -f /data/federwerk.db* && cp /hier/federwerk-backup.db /data/federwerk.db && chown 1000:1000 /data/federwerk.db'
docker compose start
```

**Einzelne Projekte** sicherst du auf der Projektseite unter „Exportieren“ als Datei. Dort holst du auch einen früheren Zwischenstand zurück, ohne ein Backup zu brauchen.

## Passwort vergessen

- **Jemand anderes:** Einstellungen, „Server“, Schlüssel-Symbol neben der Person. Den Link schickst du ihr.
- **Du selbst:** Lass dir auf dem Server einen Link geben. Die Adresse am Ende ist die, unter der du Federwerk öffnest:

```bash
docker compose exec federwerk npm run reset-password -- tobi http://192.168.178.50:3005
```

Weißt du den Anmeldenamen nicht mehr, gib irgendeinen ein. Das Skript listet dann alle auf.

## Ohne Docker

Du brauchst [Node.js](https://nodejs.org) ab Version 22.13.

```bash
npm ci --omit=dev
cp .env.example .env        # BIND_IP, APP_PORT und DATA_VOLUME gelten nur für Docker
node server.js
```

Ohne Docker gelten drei andere Variablen: `PORT` (Standard 3000), `HOST` (Standard `0.0.0.0`) und `DATA_DIR` (Standard `./data`).

Als Dienst mit systemd, Datei `/etc/systemd/system/federwerk.service`:

```ini
[Unit]
Description=Federwerk
After=network-online.target

[Service]
WorkingDirectory=/opt/federwerk
ExecStart=/usr/bin/node server.js
Environment=NODE_ENV=production PORT=3005 DATA_DIR=/var/lib/federwerk
User=federwerk
StateDirectory=federwerk
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Dann `sudo systemctl enable --now federwerk`.

## Fehlersuche

| Problem | Lösung |
|---|---|
| Seite lädt nicht | `docker compose ps` und `docker compose logs federwerk` ansehen, `BIND_IP` und `APP_PORT` prüfen |
| „port is already allocated“ | Eine andere App nutzt den Port. Ändere `APP_PORT` |
| Nach dem Update ist alles leer | Das alte Volume heißt `geflecht_data`, siehe [Umstieg von Geflecht](#umstieg-von-geflecht) |
| Nach dem Anmelden wieder die Anmeldeseite | `COOKIE_SECURE=true` ist gesetzt, du öffnest Federwerk aber über HTTP |
| „Die Anfrage kam nicht von Federwerk selbst“ | Der Reverse-Proxy gibt den Host nicht weiter. Bei Nginx fehlt `proxy_set_header Host $http_host` |
| „Zu viele Versuche“ trifft alle auf einmal | Hinter einem Reverse-Proxy fehlt `TRUST_PROXY=true` |
| Links unten steht „Keine Verbindung“ | Der Server ist nicht erreichbar. Deine Änderungen liegen solange im Browser und werden nachgetragen |
| Änderungen anderer erscheinen erst nach dem Neuladen | Ein Proxy hält die Live-Verbindung zurück. `/api/projects/…/live` darf nicht gepuffert werden |
| Google oder KI melden einen Fehler | Tabellen in [Google Docs dazuschalten](google.md#wenn-etwas-klemmt) und [KI-Hilfe](ai.md#wenn-etwas-klemmt) |
| „The database is from a newer version“ | Du hast eine ältere Version gestartet. Spiele die neuere wieder ein |
