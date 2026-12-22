# Development

[Deutsche Fassung](../de/development.md)

## Getting going

```bash
npm ci
npm run dev                 # http://localhost:3000, restarts when the server code changes
npm test                    # all tests, without a network and without a Google account
```

You need Node.js 22.13 or later. There is no build step: the browser loads the files in `public/` just as they are.

| Command | What it does |
|---|---|
| `npm run lint` | looks for mistakes in the code |
| `npm run texts` | shows which texts have no translation yet |
| `npm run handbook` | writes both handbooks in `docs/` again |
| `npm run build:demo` | demo without a server in `demo/`, runs on any web space |
| `npm run backup -- file.db` | backup while the app is running |
| `npm run reset-password -- name address` | link for a new password |
| `cd desktop && npm ci && npm start` | the program's window, uses the code in the project directly |
| `cd desktop && npm run app` | builds the program for this computer and opens it |
| `cd desktop && npm run dist` | packs the files to give away into `desktop/dist` |
| `cd desktop && npm run check` | starts the packed program once and checks whether it contacts anybody |
| `node test/fake-google.js 4600` | a pretend Google for trying out the syncing without a real account |

Code, comments and output are in English. What people read in the app stands in the code in German and is [translated from there](#texts-and-languages).

## Overview

```text
server.js              reads the settings and starts
src/create-app.js      puts the parts together
src/db.js              SQLite: schema and migrations
src/auth.js            accounts, logins, invitations
src/projects.js        loading and changing projects, history, snapshots, texts, pictures
src/live.js            open connections, who is here right now
src/google/            sign-in, reading and writing documents, syncing
src/ai.js              requests to language models
src/backup.js          writing and restoring backups
src/security.js        response headers, protection from other sites
src/solo.js            one person: a window instead of accounts, credentials from the settings
src/routes/            the addresses under /api

desktop/main.js        window, starting the server behind it, PDF, what the window may do
desktop/menu.js        menu bar and context menu in both languages
desktop/stage.js       collects what goes into the program
desktop/check.js       trial start with an eye on every connection
desktop/electron-builder.yml   how the program is packed
desktop/release-notes.js       text for a release on GitHub

public/js/store.js     the open project, commit(), undo
public/js/backend-*.js saving: on the server or, in the demo, in the browser
public/js/shell.js     clicks, input, dialogs, redrawing
public/js/story.js     everything derived: order, state of a relationship, checks
public/js/schema.js    fields, roles, kinds of threads, templates
public/js/editor.js    the text field in writing mode
public/js/prose.js     how text is stored, changed and merged
public/js/library.js   connections between projects, taking entries over
public/js/manuscript.js, export.js   manuscript and story bible as PDF or Markdown
public/js/guide.js     texts for the tour and the handbook
public/js/i18n.js, lang/   translation
public/js/privacy.js   where the data is and what goes out
public/js/samples.js   the two examples
public/js/views/       one file per view

public/js/diff.js, model.js, prose.js, calendar.js, sample*.js   are shared by browser and server
```

## A project is a document

A project is a JSON document with `entities` (characters, places, items, groups, lore, notes), `relations`, `books`, `chapters`, `scenes`, `texts`, `threads`, `seeds`, `events`, `board`, `map`, `links` (connections to other projects) and a few smaller parts. `clean()` in `model.js` describes every field and repairs what does not fit. That applies to everything that comes from outside: files, backups, what others change.

### The way of a change

1. A view calls `commit('Titel ändern', (p) => { … })` and changes the document directly.
2. `store.js` compares it with the state before. `diff()` turns that into small operations, for example `{ o: 'set', p: ['scenes', '#s12', 'title'], v: 'The letter' }`. Records are addressed by their id, not by their position. That is why changes in different places do not get in each other's way.
3. `backend-server.js` sends the operations in batches to `/ops`. There is never more than one batch on its way. Without a connection it keeps collecting and remembers everything in the browser.
4. `projects.change()` applies them, checks permissions, repairs with `cleanTouched()`, saves and assigns a running number.
5. Everybody else gets the change through `/live` and puts it underneath their own changes that have not been confirmed yet.

Undo means sending the reverse operations. That way, what others have changed in the meantime stays.

### Text

The text of a scene is in `texts` under its id, as a plain string: paragraphs separated by an empty line, `\n` for a new line within a paragraph, `*italic*`, `**bold**`, `***` for a scene break, `\*` for a real asterisk. `prose.js` translates between this form and what the editor shows.

When a text changes, `diff()` does not send a new text but an operation `edit` with the changed paragraphs and a few landmarks before and after them. That is why two people can write in the same scene. On the server the texts are in a table of their own (`prose`), so that typing does not write the whole project every time. Earlier versions are in `texts`: about one every twenty minutes and always one before a lot is deleted, at most 40 per scene.

### Google Docs

For every scene, `src/google/sync.js` remembers what both sides last agreed on (`prose.base`). From that it knows who has changed something, and `merge()` merges both versions paragraph by paragraph. In the document it only changes paragraphs that are different. If the document differs from what was read at the moment of writing, Google refuses the change, and the sync reads again.

### Redrawing

Every view has `render(el)` and `update()`. After every change, `update()` runs. `redraw()` only replaces what is different, and waits while somebody types in a field or holds down the mouse. `html` escapes all values it is given; it only takes over unchanged what is explicitly marked with `raw()`.

## Texts and languages

German texts stand directly in the code and are the keys for the other languages at the same time:

```js
html`<button>Szene hinzufügen</button>`      // html translates its own text
tr('Szene hinzufügen')                       // everything else with tr()
tr`„${title}“ löschen?`                      // with values, key: „{1}“ löschen?
plural(n, tr('Szene'), tr('Szenen'))         // number and noun
trAll({ lead: 'Hauptfigur', … })             // whole tables
```

The English is in `public/js/lang/en.js`, that of the examples in `lang/en-samples.js`. `npm run texts` shows what is missing or no longer used, and a test only passes if both languages are complete.

- Labels in the history (`commit('…')`) are stored in German and translated when they are shown. So two people with different languages see the same history, each in their own.
- Messages of the server are in German in the code. `create-app.js` translates them according to the header `Accept-Language`.
- Words that go into a manuscript (“Chapter 1”) follow the language of the book, not that of the interface.
- Dates, times and numbers follow the country the browser is set to: “October 28, 8:00 p.m.” or “28 October, 20:00”. `calendar.js` takes care of that.

**Another language:** create `lang/xx.js` and `lang/xx-samples.js` following the example of `en`, add it to `LANGS` in `i18n.js` and to `PREFS` in `auth.js`, and tell `early.js` for which browser language it applies. The menus of the program are in `desktop/menu.js`.

## The program

The program is not a second Federwerk but the same server and the same page in a window of [Electron](https://www.electronjs.org).

1. `desktop/main.js` makes up a secret at every start, starts `createApp({ dataDir, solo: secret })` on `127.0.0.1` and gives the secret to its own window as the cookie `federwerk_solo`. Everybody else gets a 401, including a browser on the same computer.
2. With `solo` there is exactly one account (`ich`), and everything for several people answers with 404 (`src/solo.js`).
3. Credentials for Google and the AI come from the settings instead of `.env`. They are stored in `keys.enc`, encrypted, and work at once. The window only learns whether there is a key, never the key itself.
4. `lockDown()` blocks every address for the window except its own, and every permission except copying. The page has no access to Node.js; the menu bar only sends it names such as `settings` or `undo`.
5. The program makes PDFs itself: the page fills `#print` and asks `/api/pdf`, and the program prints its own window into a file. In a browser, the print window opens instead.

`edition()` in `privacy.js` tells which version is running: `solo`, `server` or `demo`. Texts in `guide.js` that only apply to one of them carry `where`.

Electron would otherwise download dictionaries from Google for the spell check, even if it is turned off in the window. That is why `lockDown()` explicitly tells it not to, and `check.js` would notice. Do not take out either of them.

`npm audit` in the folder `desktop/` can list findings in electron-builder. That tool only packs this project's own files on the computer that builds; none of it is in the finished program.

## Adding something

**A field for characters or places.** Add it in `schema.js` under `FIELDS`; then sheet, search, story bible and AI help know it. Text fields need nothing else, other kinds need a line in `model.js`. `simple: true` also shows it in simple mode.

**A view.** A file in `views/` following the example of `seeds.js`, an entry in `main.js`, a menu item in `index.html` with or without `data-only="expert"`. It needs a chapter in `guide.js`, or a test fails.

**An explanation.** Change `guide.js` and `lang/en.js`, then `npm run handbook`. The tour, the handbook in the app and the two handbooks in `docs/` read the same texts.

**A way to connect projects.** In `library.js` under `LINKS`, plus the value in `LINK_TYPES` in `model.js`.

**A change to the database.** Append an entry to `MIGRATIONS` in `src/db.js`, never change an old one. Backups of older versions are brought up to date the same way.

**A check.** In `checks()` in `story.js`. The key of every message has to stay the same, because “Intended” depends on it.

## Security

- Passwords with scrypt, sessions stored only as a checksum, a quarter of an hour's break after eight wrong attempts
- Every request that changes something needs the header `X-Federwerk: 1` and has to come from the same address. Other sites cannot send it along
- Content Security Policy without foreign sources and without inline scripts
- The server always checks permissions. Whoever has no access gets the same answer as for a project that does not exist
- Access to Google and the credentials in the program are encrypted with AES-256-GCM; the key is neither in the database nor in the backup
- Pasted text is reduced to paragraphs, italics and bold type before it gets into the page
- In the container Federwerk runs without root rights and with a read-only file system

Found a hole? Please do not report it as a public issue but through “Security”, “Report a vulnerability” in the repository.

## Tests

`npm test` starts real servers on free ports and talks to them like a browser. Google and the AI providers are imitated (`test/fake-google.js`, `test/ai.test.js`). The imitation refuses wrong positions and assigns ids of its own to tabs and headings, but it does not replace a try with a real account.

On every push, tests and style check run with Node 22 and 24. After that the Docker image is built and started, and the program is opened once on Linux (`.github/workflows/ci.yml`).

## A new version

1. Add to `CHANGELOG.md` and `CHANGELOG.de.md` and adjust the version in `package.json` and `desktop/package.json`, then run `npm install --package-lock-only` in both folders
2. `npm run handbook && npm run lint && npm test`
3. Commit, then `git tag v1.3.0 && git push --follow-tags`

The tag starts `.github/workflows/desktop.yml`: build the program for Mac and Windows, check the signature, start it once, and if everything is right, create a release with the files and the sections from both change logs. If tag and version do not match, it stops.
