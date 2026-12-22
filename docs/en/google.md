# Add Google Docs

[Deutsche Fassung](../de/google.md)

You do not need Google. Federwerk has an editor of its own, and your text is stored with your projects. Syncing is an extra for everybody who likes to write in Google Docs, to go on working on their phone, or to let others read along there.

Once it is set up, Federwerk creates one document per volume and keeps both sides in step: what you write in Federwerk is in the document shortly after, and the other way round. For that you need credentials of your own from Google, once. It takes about ten minutes and works the same way in the program and on the server.

1. [Creating credentials](#creating-credentials)
2. [Entering them in Federwerk](#entering-them-in-federwerk)
3. [Connecting an account and creating a document](#connecting-an-account-and-creating-a-document)
4. [How syncing works](#how-syncing-works)
5. [Writing with several people](#writing-with-several-people)
6. [What Google and Federwerk see of each other](#what-google-and-federwerk-see-of-each-other)
7. [If something is stuck](#if-something-is-stuck)

## Creating credentials

Google rearranges its console from time to time. If a menu item has a slightly different name for you, look for it with the search field at the top.

**1. Create a project.** Open [console.cloud.google.com](https://console.cloud.google.com), click the project selector at the top and create a new project, for example “Federwerk”. Make sure that it is selected at the top afterwards.

**2. Turn on the interface.** “APIs & Services”, “Library”, search there for **Google Docs API** and click “Enable”. Federwerk needs nothing more.

**3. Set up the consent screen.** Open “Google Auth Platform” and begin the setup:

- App name, for example “My Federwerk”, and your email address
- Audience: **External**
- Contact address for Google, your email address once more

**4. Set it to “In production”.** In the “Google Auth Platform”, under “Audience”, click “Publish app”. That sounds bigger than it is: nobody but you and, if you run a server, the people on it use these credentials. If you leave the status at “Testing”, every sign-in expires after seven days.

**5. Create a client.** “Clients”, “Create client”, application type **TVs and Limited Input devices**. The name does not matter. Then copy the client ID and the client secret right away; the secret will not be shown in full again.

Why this type? Others demand a public address with HTTPS that Google sends people back to. With this one you type in a short code instead, and Federwerk does not have to be reachable from outside.

## Entering them in Federwerk

**In the program:** settings, “Google”. Paste the client ID and the client secret and save. After that they are in your data folder, encrypted.

**On the server**, in `.env`:

```env
GOOGLE_CLIENT_ID=1234567890-abc….apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=…
```

Then:

```bash
docker compose up -d
```

These values are like a password. Do not pass them on. `.env` never goes into the repository.

## Connecting an account and creating a document

1. Settings, “Google”, “Connect to Google”. Federwerk shows a code.
2. Open the Google page, sign in and enter the code.
3. Allow access to the files that Federwerk creates. Check the box if Google asks about it.
4. Project page, “Google Docs”, “Create document” next to the volume. Whatever you have already written in Federwerk comes along.

If Google warns you that it has not verified the app, that is correct: it is your own. “Advanced” takes you further. For private use with fewer than a hundred people, Google does not require verification.

If you already have a manuscript in Google Docs, copy the text into the matching scenes, here or there. Federwerk cannot take over existing documents, because it may only see its own. You can still store a link to one with a chapter.

## How syncing works

| In Federwerk | In the document |
|---|---|
| Volume | one document |
| Chapter | one tab |
| Scene | one heading in the style “Heading 2” |
| Text of the scene | everything below the heading, up to the next one |

**When.** What you write in Federwerk goes out a quarter of a minute after the last keystroke, and at least every minute and a half while you keep writing. What is added in the document, Federwerk fetches every five minutes (on the server you can set this with `GOOGLE_SYNC_MINUTES`), when you open writing mode and at the press of a button. If nothing has changed, it only asks for the version number.

**Text.** Paragraphs, italics and bold type travel in both directions. Federwerk does not touch any other formatting in the document, but does not show it either. In the document it only changes the paragraphs that are different and leaves the rest alone.

**Both sides changed.** Federwerk merges the paragraphs. Only where both have changed the same passage does the document win. Your version is then among the earlier versions of the text, behind the clock symbol, and there is a note above the text.

**New scenes** in Federwerk get a heading in the right spot. A new “Heading 2” in the document becomes a scene.

**Titles** follow the side on which you changed them last. If you changed both, Federwerk wins.

**Order of the scenes in a chapter.** If you rearrange them in the document, Federwerk follows. The other way round, Federwerk does not move any text but tells you on the project page that the order differs.

**Chapters** are created in Federwerk, and that is also where you change their order. Federwerk adjusts the number in the tab title; you move the tab itself to its place in the document. Federwerk leaves tabs of your own alone, for example for notes.

**Federwerk never deletes scenes or chapters in the document.** If you delete a scene in Federwerk, its text stays in the document. If a heading is missing in the document, the project page offers to put it back with the last version of the text.

**Suggestions** nobody has accepted yet do not count.

**Words of today.** What is added in the document counts toward your daily goal. More than 8,000 words at once are taken as pasted and do not count as written.

**Disconnecting.** You end the syncing on the project page. Document and text stay, each on its own.

## Writing with several people

A document belongs to the person who created it, and syncing runs through their account. So that others can write in it, that person shares it with them in Google Docs. Whoever writes in Federwerk needs no Google account.

If that person leaves the project, disconnect on the project page and create a new document. Federwerk fills it with the last version of the text.

## What Google and Federwerk see of each other

**Federwerk may** create documents, and read and change only those (permission `drive.file`). Everything else in your Google Drive stays invisible. It also learns your email address, in order to show the connected account.

**Google gets** titles of chapters and scenes and the text of the scenes in volumes for which you created a document. Characters, relationships, notes and everything else stay with you.

**What is stored** is an access key for every connected account, encrypted in the database. The key to it is next to it in `secret.key` or, on the server, in `.env` as `SECRET_KEY`. “Disconnect” in the settings deletes it and revokes the access at Google. You can also withdraw it there, at [myaccount.google.com/connections](https://myaccount.google.com/connections).

**Terms:** With the credentials you accept the [terms of service of the Google interfaces](https://developers.google.com/terms). If you run Federwerk only for yourself and people you know, that is all there is to do. If you want to offer it to strangers in public, Google demands a privacy policy of your own, among other things.

## If something is stuck

| Message | Solution |
|---|---|
| “Google has not been set up here yet” | In the program, the credentials are missing in the settings. On the server, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are missing in `.env`, or `docker compose up -d` is still to be done |
| “Google does not know the stored credentials” | A typing error, or the client has another type than “TVs and Limited Input devices” |
| “The Google Docs API is not turned on …” | Do step 2. It can take a few minutes until Google notices |
| “The administrators of your Google account do not allow this access” | An account from work or school. Use a private one or ask the administrators |
| “Please allow Federwerk to access its own files …” | The box was not checked when signing in. Connect again and check it |
| “The Google sign-in has expired” | Connect again. If that happens every week, the status is still “Testing” (step 4) |
| “The document is no longer there” | It is in the trash of Google Drive. Bring it back, or disconnect and create a new one |
| “Google asks for a short break” | Too many requests. The next attempt follows by itself |
