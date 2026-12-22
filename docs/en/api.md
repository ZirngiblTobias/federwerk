# API

[Deutsche Fassung](../de/api.md)

All addresses begin with `/api`, data is JSON. The login is in the cookie `federwerk_session`. Every request that changes something needs the header `X-Federwerk: 1`.

```bash
curl -c cookies -H 'X-Federwerk: 1' -H 'Content-Type: application/json' \
  -d '{"login":"tobi","password":"…"}' http://localhost:3005/api/login
curl -b cookies http://localhost:3005/api/projects
```

Errors have the form `{ "error": "message for people", "code": "short" }`. The message comes in English or German, depending on the header `Accept-Language`. Without a login you get 401, without permission 403, and 404 for projects that are unknown or belong to others.

## Login and account

| Request | Content | Answer |
|---|---|---|
| `GET /session` | | `setup` (no account yet), `user`, `server` |
| `POST /setup` | `name`, `login`, `password` | first account, only on an empty server |
| `POST /login` | `login`, `password` | `user`, `server` |
| `POST /logout` | | |
| `GET /invites/:token` | | what the link is for |
| `POST /invites/:token` | `name`, `login`, `password`; only `password` for a reset; nothing when logged in | `user`, `project` |
| `PUT /me` | `name` | `user` |
| `PUT /me/prefs` | `mode`, `theme`, `size`, `lang`, `ai`, `welcomed`, `seen` | `prefs` |
| `PUT /me/password` | `old`, `password` | |
| `POST /me/logout-others` | | ends all other logins |
| `GET /google` | | state of the connection |
| `POST /google` | | begins the sign-in, returns code and address |
| `DELETE /google` | | disconnects and revokes |

## In the program

The [program](desktop.md) uses the same addresses. `server.solo` in `GET /session` is `true` then. Instead of the login, the cookie `federwerk_solo` counts, which only the program's window knows. Everything that takes several people (`/setup`, `/login`, `/logout`, `/invites`, `/me/password`, `/me/logout-others`, `/admin/users`, `/admin/invites` and managing members) answers with 404. On top of that there are:

| Request | Content | Answer |
|---|---|---|
| `GET /keys` | | `google` (`id`, `secret`: is there one?), `ai` (`provider`, `model`, `base`, `key`: is there one?) |
| `PUT /keys/google` | `id`, `secret`. An empty `id` removes the credentials | `keys`, `server` |
| `PUT /keys/ai` | `provider` (`anthropic`, `openai` or empty), `key`, `model`, `base` | `keys`, `server` |
| `POST /pdf` | | prints what is in `#print` in the program's window right now and returns the PDF file |

An empty `secret` or `key` leaves the stored one as it is.

## Projects

| Request | Who | Content and answer |
|---|---|---|
| `GET /projects` | everybody | list of one's own projects with title, genre, length and `links`, the connections to others |
| `POST /projects` | everybody | `project`: contents of a project file. Answer: `id` |
| `GET /projects/:id` | members | `project`, `rev`, `role`, `members`, `google` |
| `DELETE /projects/:id` | owners | |
| `POST /projects/:id/ops` | editors, readers only for comments | `client`, `rev`, `label`, `ops`. Answer: all changes since `rev` |
| `GET /projects/:id/changes?since=` | members | numbers of the changes since `since` |
| `GET /projects/:id/live?client=&since=` | members | stream of events, see below |
| `POST /projects/:id/look` | members | `client`, `view`, `sel`: what somebody is looking at |
| `GET /projects/:id/export` | members | project file with pictures |
| `GET /projects/:id/images/:hash` | members | one picture |
| `GET /projects/:id/history?before=` | members | `changes`, `versions` |
| `POST /projects/:id/versions` | editors | `name`: create a snapshot |
| `POST /projects/:id/versions/:v/restore` | owners | restore a snapshot |
| `GET /projects/:id/members` | members | |
| `PUT /projects/:id/members/:user` | owners | `role`: `owner`, `editor` or `reader` |
| `DELETE /projects/:id/members/:user` | owners, everybody themselves | |
| `POST /projects/:id/invites` | owners | `role`: `editor` or `reader`. Answer: `token`, `expires` |
| `POST /projects/:id/google/:book` | editors | creates the document of a volume |
| `POST /projects/:id/google/:book/sync` | members | syncs. `force`, `again`: ids to put back in, `seen`: scenes whose note about two versions has been read |
| `DELETE /projects/:id/google/:book` | owners | ends the syncing |
| `GET /projects/:id/texts/:scene` | members | earlier versions of the text |
| `GET /projects/:id/texts/:scene/:text` | members | one of them |
| `POST /projects/:id/ai` | editors | `system`, `messages`. Answer: `text`, `truncated` |

The link of an invitation is `https://ADDRESS/#einladung-TOKEN`.

### Operations

| Operation | Effect |
|---|---|
| `{ "o": "set", "p": ["scenes", "#s12", "title"], "v": "The letter" }` | sets a field |
| `{ "o": "set", "p": ["scenes", "#s99"], "v": { … } }` | adds a record or replaces it |
| `{ "o": "del", "p": ["scenes", "#s12"] }` | deletes |
| `{ "o": "order", "p": ["scenes"], "v": ["s3", "s1", "s2"] }` | puts a list in a new order |
| `{ "o": "edit", "p": ["texts", "s12"], "v": { … } }` | changes some paragraphs of a scene's text, see `editOf()` in `public/js/prose.js` |

`#` stands before the id of a record. `{ "o": "set", "p": ["texts", "s12"], "v": "…" }` sets the text of a scene as a whole. The server removes unknown fields and invalid values.

### Events

| Event | Content |
|---|---|
| `change` | `rev`, `user`, `who`, `client`, `label`, `at`, `ops`. The number is also the event id; after an interruption it goes on from there |
| `presence` | who has the project open, and where |
| `members` | changed members and roles |
| `google` | state of the documents |
| `reload` | too much missed, load the project again |
| `gone` | access ended or project deleted |
| `expired` | login ended, for example after a change of password |

## Administration

Only for accounts that manage the server.

| Request | Effect |
|---|---|
| `GET /admin/users` | all accounts |
| `PUT /admin/users/:id` | `admin`: `true` or `false` |
| `DELETE /admin/users/:id` | deletes the account and its own projects. Refused as long as others work in them |
| `POST /admin/users/:id/reset` | link for a new password |
| `POST /admin/invites` | link for a new account |
| `GET /admin/backup` | backup as a file |
| `POST /admin/restore` | backup as the body of the request, replaces everything |

## Without a login

`GET /healthz` (without `/api`) answers with `{ "ok": true, "version": "…" }`.
