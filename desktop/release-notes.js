// Text for a release on GitHub, in English and German: which file to take, how
// the first start works, and what is new according to the two change logs.
// Usage: node desktop/release-notes.js v1.2.0

import fs from 'node:fs';
import path from 'node:path';

const version = (process.argv[2] || '').replace(/^v/, '');
/** What a change log says about this version. */
function changes(file) {
  const part = fs.readFileSync(path.join(import.meta.dirname, '..', file), 'utf8').split(/^## /m).find((x) => x.startsWith(`[${version}]`));
  if (!version || !part) { console.error(`${file} has no section for "${version}"`); process.exit(1); }
  // A release has its own address, so links into the project need the whole path
  const repo = process.env.GITHUB_REPOSITORY;
  return part.slice(part.indexOf('\n')).trim().replace(/\]\((?!https?:|#)/g, repo ? `](https://github.com/${repo}/blob/v${version}/` : '](');
}
const mac = (chip) => `\`Federwerk-${version}-mac-${chip}.dmg\``, windows = `\`Federwerk-${version}-windows-x64.exe\``;

console.log(`Deutsch: [siehe unten](#deutsch)

Federwerk as a program: a double-click, no account, no server. **All data stays on your computer.**

| Computer | File |
|---|---|
| Mac with an Apple chip (M1 and later) | ${mac('arm64')} |
| Mac with an Intel chip | ${mac('x64')} |
| Windows 10 and 11 | ${windows} |

**First start.** The program has no paid signature, so your system asks once.

- **Mac:** Open the file, drag Federwerk to “Applications” and start it. Close the message with “Done”. Then, in the System Settings under “Privacy & Security”, scroll down and click “Open Anyway”.
- **Windows:** When you see “Windows protected your PC”, click “More info” and then “Run anyway”.

### New

${changes('CHANGELOG.md')}

## Deutsch

Federwerk als Programm: ein Doppelklick, kein Konto, kein Server. **Alle Daten bleiben auf deinem Rechner.**

| Rechner | Datei |
|---|---|
| Mac mit Apple-Chip (M1 und neuer) | ${mac('arm64')} |
| Mac mit Intel-Chip | ${mac('x64')} |
| Windows 10 und 11 | ${windows} |

**Erster Start.** Das Programm hat keine bezahlte Signatur, deshalb fragt dein System einmal nach.

- **Mac:** Datei öffnen, Federwerk in „Programme“ ziehen und starten. Den Hinweis mit „Fertig“ schließen. Dann in den Systemeinstellungen unter „Datenschutz & Sicherheit“ ganz unten auf „Dennoch öffnen“ klicken.
- **Windows:** Bei „Der Computer wurde durch Windows geschützt“ auf „Weitere Informationen“ und „Trotzdem ausführen“ klicken.

### Neu

${changes('CHANGELOG.de.md')}`);
