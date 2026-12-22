<p align="center"><img src="docs/images/icon.png" width="128" height="128" alt=""></p>

<h1 align="center">Federwerk</h1>

<p align="center"><b>A writing desk for novelists, from the first idea to the finished manuscript.</b><br>Characters, places, scenes, the threads between them, and your text.</p>

<p align="center"><b>English</b> &nbsp;|&nbsp; <a href="README.de.md">Deutsch</a></p>

<p align="center">
<a href="https://github.com/ZirngiblTobias/federwerk/actions/workflows/ci.yml"><img src="https://github.com/ZirngiblTobias/federwerk/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
<a href="https://github.com/ZirngiblTobias/federwerk/releases/latest"><img src="https://img.shields.io/github/v/release/ZirngiblTobias/federwerk?label=release" alt="Latest release"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5b1230" alt="MIT License"></a>
</p>

> **Your stories stay with you.** Federwerk is not hosted anywhere. It runs as a program on your computer or on a server of your own, without an account elsewhere, without statistics and without looking for updates. Only what you switch on yourself goes out: your text to Google Docs, and questions to an AI. [More about that](#your-data)

![The relationship web: characters and places, connected by stitched threads](docs/images/en/web.png)

*Feder* is the German word for a quill, *Werk* for a finished work. A *Federwerk* is also what drives a clock.

## Contents

- [What it is for](#what-it-is-for)
- [What it can do](#what-it-can-do)
- [Getting started](#getting-started): [program](#as-a-program-for-mac-and-windows), [server](#on-your-own-server), [demo](#just-to-have-a-look)
- [The first quarter of an hour](#the-first-quarter-of-an-hour)
- [Several books](#several-books)
- [Google Docs, if you like](#google-docs-if-you-like)
- [Getting your text out](#getting-your-text-out)
- [Your data](#your-data)
- [Documentation](#documentation)
- [Questions and answers](#questions-and-answers)
- [Under the hood](#under-the-hood)
- [Contributing](#contributing)
- [A note about Google](#a-note-about-google)
- [How it was made](#how-it-was-made)
- [License](#license)

## What it is for

A novel is made of more than its text. Who knows what about whom, and since when? Where was the key in chapter four? Does the timeline work out, and is the gun on the wall ever fired? Federwerk keeps track of all that, shows how it hangs together, and puts exactly what matters for the scene next to the page you are writing.

It suits you if you

- plan before you write, or want to understand afterwards what you have written,
- have more than a handful of characters, several plot lines or several volumes,
- want your drafts on your own computer and not in somebody's cloud.

There is a simple mode with the bare necessities and an expert mode with everything. You can switch at any time without losing anything.

## What it can do

### Writing

- **An editor that stays out of the way.** Italics, bold type, scene breaks, typographic quotation marks of your choice, and a view that shows nothing but the text
- **Everything about the scene next to it:** what it is about, who is there and how they speak, how things stand between them at this very moment, what the place sounds and smells like, which clue still has to be planted
- **Names are recognized.** If somebody turns up in the text who is missing from the scene, Federwerk asks
- **Earlier versions** of every scene, about one every twenty minutes, and always one before a lot is deleted
- **Progress** with word counts, a daily goal, a streak and the day on which you will be done at this pace

![Writing mode: the text on the left, everything about the scene on the right](docs/images/en/write.png)

### Seeing how things hang together

- **Relationship web** with seven kinds of threads, each with its own stitch. A slider goes through the story scene by scene, and the web shows what is true at that point
- **Story threads and matrix:** who is where, when, and with whom
- **Map** with a picture of your own, on which the characters travel with the plot
- **Family tree** that draws itself from the family threads

### Building the plot

- Chapters and scenes, a **plot grid** with plot lines, a **timeline** that shows how the story is told and how it happened, a **tension curve** with seven templates from three acts to the hero's journey
- **Foreshadowing** and its payoff, drawn as arcs. Open ends are easy to see
- **Checks for contradictions:** somebody in two places at once, dead people who turn up, jumps in time, characters who disappear
- **Calendars of your own** for invented worlds, with months, weekdays and years that all dates follow

| | |
|---|---|
| ![Map with the characters where they are right now](docs/images/en/map.png) | ![Plot grid with plot lines and chapters](docs/images/en/grid.png) |
| ![Timeline: how it is told and how it happened](docs/images/en/time.png) | ![Simple mode with the bare necessities](docs/images/en/simple.png) |

### And around it

- **German and English**, for the interface, the tour, the handbook and the examples. Your books can be in another language than the app
- **A tour** through every setting, with a short story or a novel as an example, and a handbook you can search
- **Working together** on your own server in real time, with three roles, comments, history and snapshots, even in the same scene
- **AI help, if you want it:** a conversation with your character, ideas for a scene, a second pair of eyes on the plot. With Anthropic, OpenAI, Azure or a model on your own hardware. It never writes your book, and it is off until you set it up
- Light and dark, large type, keyboard shortcuts, usable on tablet and phone

## Getting started

### As a program for Mac and Windows

For everybody who writes alone at one computer. [Download](https://github.com/ZirngiblTobias/federwerk/releases/latest), open, done.

| Computer | File |
|---|---|
| Mac with an Apple chip (M1 and later) | `Federwerk-…-mac-arm64.dmg` |
| Mac with an Intel chip | `Federwerk-…-mac-x64.dmg` |
| Windows 10 and 11 | `Federwerk-…-windows-x64.exe` |

The program has no paid signature, so your system asks once at the first start. [First start, step by step](docs/en/desktop.md#first-start-on-a-mac)

You can also [build it yourself](docs/en/desktop.md#building-it-yourself) with a few commands; then nobody asks.

### On your own server

For several devices or several people. You need a computer with [Docker](https://docs.docker.com/engine/install/), for example your home server.

```bash
git clone https://github.com/ZirngiblTobias/federwerk.git
cd federwerk
cp .env.example .env
docker compose up -d --build
```

Then open `http://SERVER-IP:3005` and create the first account. It manages the server. [Everything about running a server](docs/en/server.md)

### Just to have a look

```bash
npm ci && npm run build:demo
npx serve demo
```

The demo runs entirely in your browser and stores everything there. It lacks what needs a server: working together, Google Docs, AI help, history and earlier versions of the text.

![The first start: how much Federwerk shows, and which example to begin with](docs/images/en/start.png)

## The first quarter of an hour

1. **Take the tour.** It begins in one of the two examples: the short story “Shelf 14” with four characters and three places, or the novel “The Light of Rabenoog” with thirteen characters and everything Federwerk can do.
2. **Create a project of your own** on the bookshelf.
3. **Create two characters** and drag a thread from one to the other. What connects them? That is often where the story begins.
4. **Write the first scene.** Create it in writing mode and start typing. Everything is saved by itself.
5. **Look at the checks** when the first chapters are there.

The question mark at the top right explains the view you are in at any time.

## Several books

Every book is a project of its own and stands on the bookshelf. Connected stories stand next to each other in the order of the plot:

- **Sequel to …** and **prequel to …** for series in which every book stands on its own
- **Same universe as …** for stories that share a world but no plot

When you create one, you take characters, places and lore along if you like. A sequel gets them the way they are at the end of the story, a prequel the way they were at the beginning. These are copies, so a change in one book never breaks another. If something changes in the original, you can bring the copy up to date with one click.

If you tell *one* story in several parts, use volumes within a project instead. They share everything, including the timeline.

![The bookshelf with connected stories](docs/images/en/shelf.png)

## Google Docs, if you like

Federwerk does not need Google. If you like writing there anyway, or your editor is to read along there, Federwerk keeps your text in step with a document: one per volume, a tab per chapter, a heading per scene, in both directions, including italics and bold type. If both sides change the same passage, the document wins and your version is put aside for you.

For that you create credentials of your own at Google, once. That takes about ten minutes. [Step by step](docs/en/google.md)

## Getting your text out

Your text is yours, and it should be able to leave at any time:

| | Format | What for |
|---|---|---|
| **Manuscript** | PDF, like a book | reading, printing, giving away |
| | PDF, standard manuscript page with 30 lines of 60 characters | submitting to publishers and competitions |
| | Markdown | working on in Word, Papyrus, Scrivener, Obsidian and others |
| **Story bible** | PDF or Markdown | characters, places, world and plot for looking things up, with or without the secrets |
| **Whole project** | JSON with all pictures | backup, moving to another computer or server |

![Export: manuscript, story bible or the whole project, and the finished PDF](docs/images/en/export.png)

## Your data

Everything is in one file on your computer or your server. Federwerk has no service of its own in the background, no statistics and no ads, and it does not look for updates either. In two cases data leaves that place, and you switch on both yourself:

| | What goes out | What stays |
|---|---|---|
| **Google Docs** | titles of chapters and scenes and the text of the scenes | characters, places, relationships, notes, comments |
| **AI help** | the details needed for your question, and only when you ask one | everything, with a model on your own hardware |

Under “Your data”, the settings show which of them is on right now. The program's window may only talk to the program itself, and every new version is checked before it is published to make sure that it contacts nobody by itself. [How that works](docs/en/desktop.md#what-leaves-your-computer)

**Backups:** the program makes a copy every day you use it, the server every night, and both keep the last seven. In the settings you save everything in one file, which works in the program and on the server.

## Documentation

| | |
|---|---|
| [Handbook](docs/en/handbook.md) | Every view and every setting, also in the app |
| [Federwerk as a program](docs/en/desktop.md) | Download, first start on Mac and Windows, where your data is, moving, building it yourself |
| [Your own server](docs/en/server.md) | Setting it up, HTTPS, updates, backups, forgotten password, troubleshooting |
| [Add Google Docs](docs/en/google.md) | Credentials of your own, and how syncing works |
| [Set up AI help](docs/en/ai.md) | Providers, models of your own, what is sent |
| [Development](docs/en/development.md) | How the code is organized, languages, tests, extending |
| [API](docs/en/api.md) | All addresses of the server |
| [Publishing on GitHub](docs/en/github.md) | For copies of your own |
| [Changes](CHANGELOG.md) | What is new |

## Questions and answers

**Does it cost anything?** No. Federwerk is free software. An AI may cost something if you use one, and then you pay your provider directly.

**Do I need the internet?** Not for writing and planning. Only Google Docs and an AI on the net need it.

**I have started a manuscript already. Can I bring it in?** Paste the text into the scenes; italics and bold type are kept. A list of chapters and scenes becomes a structure with “Paste outline”.

**Program or server?** The program if you write alone and at one computer. The server if you want to write at several devices or with others. You can move from one to the other with a backup.

**Why does my Mac warn me?** Because the program is not signed with a paid Apple account. The [guide](docs/en/desktop.md#first-start-on-a-mac) shows the three clicks.

**What happens to my data if the project ends?** You have the program, the source code and a file with everything. Nothing depends on a service that could be switched off.

**Is there an app for the phone?** No. With a server of your own, Federwerk runs in the browser of your phone and can be put on the home screen.

## Under the hood

Node.js with Express, one SQLite file, and in the browser plain JavaScript without a framework and without a build step. Two direct dependencies. Fonts and icons are part of the project; the page loads nothing from other servers. The program is the same application in a window of Electron. Changes travel as small operations, so several people can work at the same time and undo only takes back one's own steps. [More about how it is built](docs/en/development.md)

```bash
npm ci
npm run dev      # http://localhost:3000
npm test         # without a network and without a Google account
```

## Contributing

Mistakes and ideas are welcome as an [issue](https://github.com/ZirngiblTobias/federwerk/issues). Please report security problems under “Security”, “Report a vulnerability”, not in public.

For changes to the code: `npm run lint` and `npm test` should pass, every text of the interface needs German and English (`npm run texts` shows what is missing), and a new view needs a chapter in the tour. Another language is mostly a matter of one file, see [Texts and languages](docs/en/development.md#texts-and-languages).

## A note about Google

Federwerk is not a Google product and is not affiliated with Google. “Google Docs” and “Google Drive” are trademarks of Google LLC. Whoever runs Federwerk creates credentials of their own at Google and follows Google's terms. There are no credentials in this repository.

## How it was made

The idea, the concept and the feature set are mine, and so is the framework: a server of your own or a program, with all data kept local. Software architecture, code, tests, texts and graphics were created with AI to my specifications (Claude Opus 5.6, vibe coding). The code is tested automatically but has not been fully reviewed by a human.

## License

[MIT](LICENSE). Fonts and icons have licenses of their own, which are free as well, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
