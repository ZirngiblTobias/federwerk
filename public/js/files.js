// Handing files to the person: a download in the browser, a save dialog in the
// program, and the page host's own dialog where the demo runs inside one.

import { tr } from './lib.js';
import { toast } from './shell.js';

/** Are we inside a page that belongs to somebody else and has its own way to save? */
export const hosted = () => !!window.claude?.use;

export async function saveFile(filename, data, type) {
  if (hosted()) {
    const downloads = await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 5000))]);
    if (!downloads) { toast(tr('Speichern ist in dieser Ansicht nicht möglich. Nutze „Kopieren“.')); return false; }
    try { await downloads.save({ filename, data }); toast(tr('Datei gespeichert.')); return true; } catch (err) { if (err?.code !== 'declined') toast(tr('Die Datei ließ sich hier nicht speichern.')); return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  return true;
}

/** "Das Licht: Teil 2" -> "das-licht-teil-2" */
export const slug = (title) => String(title).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || tr('projekt');
