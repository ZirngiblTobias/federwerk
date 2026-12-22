# Publishing on GitHub

[Deutsche Fassung](../de/github.md)

## Adjust first

| Where | What |
|---|---|
| `LICENSE` | the name after `Copyright (c) 2026` |
| `README.md`, `README.de.md` and the guides in `docs/` | replace `YOUR-NAME` with your GitHub name |

All places at once, on a Mac and on Linux:

```bash
grep -rl YOUR-NAME README*.md docs | xargs perl -pi -e 's/YOUR-NAME/your-github-name/g'
```

## Uploading

Private first, so that you can look at everything in peace:

```bash
cd federwerk
git init -b main
git add .
git status          # no .env, no data/, no *.db
git commit -m "Federwerk 1.2.0"
gh repo create federwerk --private --source=. --push \
  --description "A writing desk for novelists: characters, places, scenes, the threads between them, and your text. Everything stays on your computer."
```

Look at the page in the browser, the pictures too. Then make it public. You cannot take back copies that others make from then on:

```bash
gh repo edit --visibility public --accept-visibility-change-consequences
```

Without the [GitHub CLI](https://cli.github.com): create an empty, private repository on GitHub and follow the commands shown there for an existing project. Later you make it public under “Settings”, “General”, “Danger Zone”.

Matching topics for the page: `writing`, `novel`, `editor`, `worldbuilding`, `story-planner`, `privacy`, `self-hosted`, `electron`, `google-docs`, `sqlite`.

## Offering the program for download

GitHub builds the program for Mac and Windows itself. You need no Mac, no developer account and no keys for that:

```bash
git tag v1.2.0
git push --tags
```

After a few minutes the files are under “Releases”, with instructions for the first start in English and German. You see the progress under “Actions”, “Program”. For public repositories this is [free](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

- **Trying it first:** “Actions”, “Program”, “Run workflow”. The files are then only attached to that run; there is no release.
- **No release?** The run shows why. If the step “Start it once” fails, the program does not start, or it tried to contact somebody on the internet. Nobody should download either.
- **Once more:** delete the tag with `git push --delete origin v1.2.0 && git tag -d v1.2.0`, fix the mistake, set it again.

Without a paid signature, Mac and Windows ask at the first start. The [guide for the program](desktop.md) and every release explain that. If you want to get rid of the question on the Mac one day, you need the Apple Developer Program for 99 US dollars a year and enter certificate and access as secrets, see [electron-builder](https://www.electron.build/code-signing-mac).

## What never belongs in the repository

- `.env` with the credentials for Google and the AI
- the data folder with all stories, backups, `secret.key`, `keys.enc`
- exported projects and the JSON file that Google offers when you create the client

`.gitignore` keeps the first two away. If a key has been uploaded after all, deleting it is not enough, because it stays visible in the history. Create new credentials at once: at Google under “Clients”, for the AI with your provider.

## Because of Google

- **Every installation needs credentials of its own.** Google forbids embedding credentials in open source projects. That is why `.env.example` stays empty, and the [guide](google.md) explains to everybody how to create their own.
- **No appearance of a connection to Google.** No Google logo in the project, no “Google” in the name, and the note in the README stays.
- **No code from Google in the project.** Federwerk talks to the interface directly. So Google does not matter for the choice of your license.
- **A public instance is something else than public code.** If you let strangers onto your server, Google's terms require a privacy policy, and in Germany an imprint and the GDPR come on top.

The rules are in the [Google APIs Terms of Service](https://developers.google.com/terms). This is not legal advice.

## Automatic checks

On every push the tests and the style check run; then the Docker image and the program are started once. You do not have to set up anything for that. Under “Settings”, “Advanced Security”, also turn on Dependabot, secret scanning and “Private vulnerability reporting”.

## Demo on GitHub Pages

`npm run build:demo` creates the folder `demo/` with a version without a server that stores everything in the browser. You can put it on any web space, GitHub Pages included.
