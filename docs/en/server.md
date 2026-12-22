# Federwerk on your own server

[Deutsche Fassung](../de/server.md)

This guide is about Federwerk on a server of your own. If you write alone and only at one computer, the [program for Mac and Windows](desktop.md) is easier.

1. [What you need](#what-you-need)
2. [Installing with Docker](#installing-with-docker)
3. [Settings in .env](#settings-in-env)
4. [First start](#first-start)
5. [Inviting others](#inviting-others)
6. [HTTPS and access from elsewhere](#https-and-access-from-elsewhere)
7. [Federwerk in a window of its own](#federwerk-in-a-window-of-its-own)
8. [Updates](#updates)
9. [Coming from Geflecht](#coming-from-geflecht)
10. [Backups](#backups)
11. [Forgotten password](#forgotten-password)
12. [Without Docker](#without-docker)
13. [Troubleshooting](#troubleshooting)

## What you need

- A computer that is on whenever you write: a home server, NAS, Raspberry Pi or rented server. It needs a 64-bit system (Intel, AMD or ARM).
- [Docker Engine with Compose](https://docs.docker.com/engine/install/). It also works [without Docker](#without-docker).
- A current browser. Tests run with Chrome and with WebKit, the basis of Safari.

## Installing with Docker

```bash
git clone https://github.com/ZirngiblTobias/federwerk.git
cd federwerk
cp .env.example .env
nano .env                                  # check BIND_IP and APP_PORT
docker compose up -d --build
docker compose ps                          # the status should become "healthy"
curl http://localhost:3005/healthz         # {"ok":true,"version":"1.2.0"}
```

If you have a zip file instead of the repository, unpack it and begin with `cd federwerk`.

All data is in the Docker volume `federwerk_data`. Restarts and updates leave it alone. **Never run `docker compose down -v`**; the `-v` deletes the volume.

## Settings in .env

Run `docker compose up -d` after every change.

| Variable | Default | Meaning |
|---|---|---|
| `BIND_IP` | `0.0.0.0` | Through which network connection Federwerk can be reached, see below |
| `APP_PORT` | `3005` | Port on the server. Every app needs its own |
| `COOKIE_SECURE` | `false` | `true` as soon as you only open Federwerk through HTTPS |
| `TRUST_PROXY` | `false` | `true` behind a reverse proxy. If there are several in a row, their number |
| `APP_TIMEZONE` | `Europe/Berlin` | Decides when a new writing day begins and when the nightly backup runs |
| `BACKUP_KEEP` | `7` | How many nightly backups are kept, `0` turns them off |
| `DATA_VOLUME` | `federwerk_data` | Name of the Docker volume |
| `SECRET_KEY` | empty | Encrypts the stored Google sign-ins. Empty means that Federwerk makes its own key in the data folder |
| `GOOGLE_…` | empty | [Add Google Docs](google.md) |
| `AI_…` | empty | [Set up AI help](ai.md) |

### Which `BIND_IP`?

| Value | Reachable | When |
|---|---|---|
| `0.0.0.0` | through all connections | server at home behind the router, no port forwarding |
| `192.168.178.50` (your server's address) | only from your home network | at home, as extra protection |
| `127.0.0.1` | only from the server itself | a reverse proxy such as Caddy or Nginx in front |
| an address from Tailscale or WireGuard | only through the VPN | access through the VPN only |

**Important:** Docker opens published ports past the firewall `ufw`. So never use `0.0.0.0` on a server with a public address.

## First start

Open `http://SERVER-IP:3005`. Whoever comes first creates the first account and manages the server with it. Do that right after installing, before you pass on the address. The password needs at least 8 characters.

Federwerk speaks German and English. It starts in the language of your browser; you change it on the login page, in the start window and in the settings. Everybody chooses for themselves.

After that you decide between simple mode and expert mode, and between two examples, a short story and a novel. A tour shows you everything in them. You create projects of your own on the bookshelf, where you also find the other example.

## Inviting others

- **To a project:** project page, “Who takes part”. The link is valid for seven days and for one person. Whoever has no account yet creates one on the way.
- **Only to the server:** settings, “Server”. That gives somebody an account for projects of their own.

Whoever manages the server sees names and the number of projects, but not the contents of other people's projects in the app. In the database and in backups, however, they are not encrypted. So only invite people who trust you with that, and tell them.

## HTTPS and access from elsewhere

HTTP is enough in your home network. For access from elsewhere, **do not forward port 3005** in your router. One of these ways is better:

**Tailscale or WireGuard.** Server and devices are in one private network. `tailscale serve --bg 3005` adds HTTPS right away.

**Reverse proxy with a domain of your own.** Set `BIND_IP=127.0.0.1`. With [Caddy](https://caddyserver.com) this is enough:

```text
book.example.com {
    reverse_proxy 127.0.0.1:3005
}
```

With Nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:3005;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;      # connection for what others change
    client_max_body_size 0;     # pictures and backups
}
```

In both cases, add this to `.env` afterwards:

```env
COOKIE_SECURE=true
TRUST_PROXY=true
```

With `COOKIE_SECURE=true`, logging in works **only through HTTPS**.

Federwerk needs an address or subdomain of its own, not a subfolder such as `example.com/federwerk`.

## Federwerk in a window of its own

On Mac and Windows you can open Federwerk like a program, with its own icon and without an address bar:

- **Chrome and Edge:** the install symbol on the right of the address bar. It only appears with HTTPS, or on the server itself under `localhost`.
- **Safari on a Mac:** File, “Add to Dock”.
- **iPad and iPhone:** Share, “Add to Home Screen”.

## Updates

```bash
cd federwerk
docker compose exec federwerk npm run backup      # to be safe
git pull
docker compose up -d --build
```

If you have Federwerk as a zip file, replace the files in the folder instead. You keep your `.env`. Changes to the database happen by themselves at the start.

You can only go back to an older version with a backup from before the update.

## Coming from Geflecht

Up to version 1.1 Federwerk was called “Geflecht”. Container and volume now carry the new name, so this one update takes two more steps:

```bash
cd geflecht
docker compose exec geflecht npm run backup       # to be safe
docker compose down                               # without -v
```

Get the new version into a folder `federwerk`, take your old `.env` along and tell Federwerk in it where the data is:

```env
DATA_VOLUME=geflecht_data
```

Then run `docker compose up -d --build`. Federwerk finds the old database, renames it and brings it up to date. Accounts, logins, projects and the connection to Google stay.

If you run Federwerk without Docker, simply point `DATA_DIR` to the data folder you had.

## Backups

**By itself.** Every night after 3 a.m. a copy is made in the data folder under `backups/`. The last seven are kept. It protects you from accidents, not from a broken disk, because it is on the same computer.

**In the app.** Settings, “Server”, “Download backup”. Keep the file somewhere else. “Restore backup” replaces everything on the server with the contents of the file.

**With a script**, for example for a cron job:

```bash
docker compose exec -T federwerk npm run backup -- /data/backups/federwerk.db
docker compose cp federwerk:/data/backups/federwerk.db ./federwerk-$(date +%F).db
docker compose exec -T federwerk rm /data/backups/federwerk.db
```

All three ways work while the app is running. A backup holds projects, texts, pictures, earlier versions of the text, history and accounts, passwords only as a checksum that cannot be reversed. It does not hold current logins, invitations and the connection to Google.

**Moving to a new server.** Install it anew, create any first account, restore the backup and log in with the old account. Then connect Google again.

**If nothing starts anymore:** A backup is a complete database. Put it into the data folder as `federwerk.db`:

```bash
docker compose stop
docker run --rm --user root -v federwerk_data:/data -v "$PWD":/here federwerk sh -c \
  'rm -f /data/federwerk.db* && cp /here/federwerk-backup.db /data/federwerk.db && chown 1000:1000 /data/federwerk.db'
docker compose start
```

**Single projects** are saved as a file on the project page under “Export”. There you also bring back an earlier snapshot without needing a backup.

## Forgotten password

- **Somebody else:** settings, “Server”, the key symbol next to the person. You send them the link.
- **You yourself:** Get a link on the server. The address at the end is the one under which you open Federwerk:

```bash
docker compose exec federwerk npm run reset-password -- tobi http://192.168.178.50:3005
```

If you no longer know the login name, enter any. The script then lists all of them.

## Without Docker

You need [Node.js](https://nodejs.org) 22.13 or later.

```bash
npm ci --omit=dev
cp .env.example .env        # BIND_IP, APP_PORT and DATA_VOLUME are for Docker only
node server.js
```

Without Docker there are three other variables: `PORT` (default 3000), `HOST` (default `0.0.0.0`) and `DATA_DIR` (default `./data`).

As a service with systemd, file `/etc/systemd/system/federwerk.service`:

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

Then `sudo systemctl enable --now federwerk`.

## Troubleshooting

| Problem | Solution |
|---|---|
| The page does not load | Look at `docker compose ps` and `docker compose logs federwerk`, check `BIND_IP` and `APP_PORT` |
| “port is already allocated” | Another app uses the port. Change `APP_PORT` |
| Everything is empty after the update | The old volume is called `geflecht_data`, see [Coming from Geflecht](#coming-from-geflecht) |
| The login page again after logging in | `COOKIE_SECURE=true` is set, but you open Federwerk through HTTP |
| “The request did not come from Federwerk itself” | The reverse proxy does not pass on the host. With Nginx, `proxy_set_header Host $http_host` is missing |
| “Too many attempts” hits everybody at once | `TRUST_PROXY=true` is missing behind a reverse proxy |
| “No connection” at the bottom left | The server cannot be reached. Meanwhile your changes are in the browser and are added later |
| What others change only appears after loading again | A proxy holds back the live connection. `/api/projects/…/live` must not be buffered |
| Google or the AI report an error | Tables in [Add Google Docs](google.md#if-something-is-stuck) and [AI help](ai.md#if-something-is-stuck) |
| “The database is from a newer version” | You started an older version. Install the newer one again |
