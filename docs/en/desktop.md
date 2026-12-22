# Federwerk as a program

[Deutsche Fassung](../de/desktop.md)

One window, one double-click, no server and no account. **Everything you type stays on your computer.**

The program does the same as the [server version](server.md), only without everything that takes several people or devices: invitations, writing together and access from your phone. You can [take your projects from one to the other](#moving) at any time.

1. [Download](#download)
2. [First start on a Mac](#first-start-on-a-mac)
3. [First start on Windows](#first-start-on-windows)
4. [Coming from Geflecht](#coming-from-geflecht)
5. [Where your data is](#where-your-data-is)
6. [What leaves your computer](#what-leaves-your-computer)
7. [Moving](#moving)
8. [New versions](#new-versions)
9. [Building it yourself](#building-it-yourself)
10. [If something is stuck](#if-something-is-stuck)

## Download

Federwerk is only available here on GitHub, not in any app store. The [Releases](https://github.com/ZirngiblTobias/federwerk/releases/latest) page has one file for each kind of computer:

| Computer | File |
|---|---|
| Mac with an Apple chip (M1 and later), macOS 13 or later | `Federwerk-…-mac-arm64.dmg` |
| Mac with an Intel chip, macOS 13 or later | `Federwerk-…-mac-x64.dmg` |
| Windows 10 and 11 | `Federwerk-…-windows-x64.exe` |

You find out which chip your Mac has under “Apple menu”, “About This Mac”. `SHA256SUMS.txt` holds checksums in case you want to verify the download.

## First start on a Mac

1. Open the `.dmg` and drag Federwerk to the “Applications” folder.
2. Open Federwerk. The Mac says that it cannot check the program. Click **Done**, not “Move to Trash”.
3. “System Settings”, “Privacy & Security”, all the way down to “Security”. It says there that Federwerk was blocked. Click **Open Anyway** and confirm. The button stays for about an hour after you tried.

After that it opens like any other program.

**Why this is necessary:** Apple only checks programs for developers who pay 99 US dollars a year for it. Federwerk has a free signature. That is enough for the Mac to run the program, but it does not say who made it. So the Mac asks once. If you would rather not see that, [build Federwerk yourself](#building-it-yourself), then there is no question.

## First start on Windows

Open the `.exe`. If you see “Windows protected your PC”, click **More info** and then **Run anyway**. The reason is the same as on a Mac: the file has no paid signature. It is only installed for your user account and needs no administrator rights.

**Language:** Federwerk starts in the language of your system, German or English. You change it in the start window or in the settings, and the menus follow.

## Coming from Geflecht

Up to version 1.1 the program was called “Geflecht”. When Federwerk starts for the first time, it takes over everything from there: projects, settings and credentials. The old data folder is empty afterwards.

1. Quit Geflecht.
2. Install Federwerk and open it. Check that your projects are there.
3. Delete Geflecht, on a Mac from “Applications”, on Windows under “Settings”, “Apps”.

## Where your data is

| | Folder |
|---|---|
| Mac | `~/Library/Application Support/Federwerk/data` |
| Windows | `%APPDATA%\Federwerk\data` |

In the program you open it from the menu “Help”, “Open Data Folder”.

| File | What it holds |
|---|---|
| `federwerk.db` | all projects with texts, pictures, history and earlier versions of the text |
| `backups/` | one copy for every day you use Federwerk, the last seven |
| `keys.enc`, `secret.key` | your credentials for Google and the AI, encrypted, and the key to them |
| `protokoll.txt` | error messages, if there were any |

The copies are on the same computer. So save a backup somewhere else from time to time: “File”, “Save Backup”. Time Machine and other backup programs also include the folder by themselves.

If you delete the program, your data stays. If you want to get rid of that, too, delete the folder `Federwerk` afterwards.

## What leaves your computer

By itself, nothing. There is no service behind Federwerk, no login, no statistics and no looking for updates. You set up two exceptions yourself, and the settings always show under “Your data” whether they are on:

- **Google Docs:** titles of chapters and scenes and the text of your scenes. Not your characters, relationships and notes. [Setting it up](google.md)
- **AI help:** the details needed for your question, and only when you ask one. With a model on your own computer, not even that leaves it. [Setting it up](ai.md)

**How this is secured:**

- The window may only talk to the program itself; every other address is blocked. Links open in your browser.
- The program only accepts connections from your own computer, and of those only the ones from its own window. Every start uses a new secret.
- Camera, microphone, location and clipboard stay closed. Federwerk may only copy when you click “Copy”.
- Before GitHub offers a new version, it is started there once while every address it contacts is recorded. If there is a foreign one among them, there is no new version. The check is in [`desktop/check.js`](../../desktop/check.js).

## Moving

**To another computer.** In the old program “Save Backup”, in the new one “Settings”, “Your data”, “Restore backup”. It replaces everything that is already there. The credentials for Google and the AI are not included; enter them again.

**From the server to the program.** The same way: download a backup on the server under “Settings”, “Server” and restore it in the program. It then shows the projects of the first account that manages the server.

**From the program to a server.** Restore the backup there. After that, the only account is called `ich` and has no password yet. Get a link for it on the server:

```bash
docker compose exec federwerk npm run reset-password -- ich http://SERVER-IP:3005
```

**Single projects** are passed on as a file, also between program, server and demo: project page, “Export”, “Whole project”. On the bookshelf, “Import project” brings them back in.

## New versions

Federwerk does not look for updates, because it would have to ask outside for that. If you want to be told, click “Watch”, “Custom”, “Releases” on the GitHub page.

To update, download the new file and replace the old program. Your data stays. The Mac asks once more for every version you download.

## Building it yourself

You need [Node.js](https://nodejs.org) 22.13 or later. This makes a real program for the computer you are sitting at, with its own icon, and opens it right away:

```bash
git clone https://github.com/ZirngiblTobias/federwerk.git
cd federwerk && npm ci
cd desktop && npm ci
npm run app
```

You find it in `desktop/dist`. On a Mac, drag it from there to “Applications”. The Mac opens programs you built yourself without asking, because they do not come from the internet.

`npm start` only opens the window without building anything, and `npm run dist` packs the files that are also on the Releases page.

## If something is stuck

| Problem | Solution |
|---|---|
| The Mac calls Federwerk “damaged” | Something went wrong while downloading; get the file again. If that does not help, remove the browser's mark in the Terminal: `xattr -dr com.apple.quarantine /Applications/Federwerk.app` |
| “Open Anyway” is missing | Try to open Federwerk first. The button only appears after that and disappears again after about an hour |
| “… takes over your data from Geflecht” | The old program is still running. Quit it and start Federwerk again |
| “Federwerk cannot start” | The message gives the reason. Your data is unchanged. There is more in `protokoll.txt` in the data folder |
| “… comes from a newer version” | You started an older version. Get the current one |
| The address in a browser only shows “Federwerk is running as a program” | That is how it should be. Only the program's window gets at your data |
| Google or the AI report an error | Tables in [Add Google Docs](google.md#if-something-is-stuck) and [AI help](ai.md#if-something-is-stuck) |
