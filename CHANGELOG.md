# Changes

[Deutsche Fassung](CHANGELOG.de.md)

All notable changes to Federwerk. Version numbers follow [Semantic Versioning](https://semver.org).

## [1.2.0] - 2026-12-22

**Geflecht is now called Federwerk.** The app now covers the whole way from the first idea to the finished manuscript, and the new name says so: *Feder* is the quill, *Werk* the finished work. Your data comes along. Coming from version 1.1, read the short guide for the [program](docs/en/desktop.md#coming-from-geflecht) or for the [server](docs/en/server.md#coming-from-geflecht) first.

- **An editor of its own.** You write right in Federwerk, with italics, bold type and scene breaks, typographic quotation marks of your choice, word counts while you type, a view that shows nothing but the text, and earlier versions of every scene. Two people can write in the same scene
- **Google Docs is optional.** If you add it, syncing now works in both directions, including italics and bold type. If both sides change the same passage, nothing is lost
- **Several projects on one bookshelf**, connected as a sequel, a prequel or in the same universe. Create several at once and take characters, places and lore along. What changes there later can be brought up to date here
- **Export:** the manuscript as a PDF like a book or as a standard manuscript page, or as Markdown. The story bible with characters, places, world and plot, with or without the secrets. The whole project as a file
- **German and English:** interface, tour, handbook, both examples and all guides. Everybody chooses for themselves, and the language of a book is independent of it
- **An icon** for the program, and one command that builds it on your own computer
- The short story “Shelf 14” now has real scenes to read, change and export
- Fixed: the handbook could fail to open in the program and in the demo
- Fixed: whoever was invited to one of the examples ended up in a copy of their own
- Fixed: foreshadowing took seconds to open in books with hundreds of scenes
- Fixed: in small windows, the tour could hide the very thing it was explaining
- Fixed: in a crowded relationship web, labels lay on top of each other
- Fixed: names missing for screen readers on the status of scenes and on foreshadowing

## [1.1.0] - 2026-12-22

- **As a program** for Mac and Windows: one window, no server, no account, all data on your own computer. GitHub builds the files itself for every new version
- **Two examples to choose from**, at the first start and at every tour: the new short story “Shelf 14” with four characters and three places, or the novel “The Light of Rabenoog”
- **Your data:** the start window and the settings say where everything is and what goes out right now. An automatic check makes sure that the program contacts nobody by itself
- In the program you enter credentials for Google and the AI in the settings; they are stored encrypted and work at once
- Backups move back and forth between program and server
- Drawings for a counter, a kitchen and a platform, plus a second map
- Fixed: with large type, the page was squeezed in windows between 900 and 980 pixels wide
- Fixed: at some window widths, the toolbar of the relationship web was cut off

## [1.0.0] - 2026-12-22

First version with a server of its own.

- Server with accounts, invitations by link, projects and an SQLite database
- Working together in real time with three roles, comments, history and snapshots. It goes on offline; changes are added later
- Google Docs: one document per volume, one tab per chapter, one heading per scene, automatic syncing and earlier versions of the text
- AI help with Anthropic, OpenAI, Azure or models of your own, turned on for each project
- Simple mode and expert mode
- A tour through all settings and a handbook, both matching the mode
- Calendars of your own for invented worlds
- Nightly backups, backup and restore in the app, scripts for the command line
