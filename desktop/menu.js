// The menu bar and the menu for the right mouse button, in German and English.

import { app, Menu } from 'electron';

const mac = process.platform === 'darwin';
const line = { type: 'separator' };

// A Mac and Windows have their own words for the same thing
const TEXT = {
  de: {
    about: 'Über Federwerk', settings: 'Einstellungen …', hide: 'Federwerk ausblenden', hideOthers: 'Andere ausblenden', unhide: 'Alle einblenden', quit: mac ? 'Federwerk beenden' : 'Beenden',
    file: mac ? 'Ablage' : 'Datei', new: 'Neues Projekt …', shelf: 'Bücherregal', project: 'Projekt', export: 'Exportieren …', backup: 'Backup sichern …', close: mac ? 'Fenster schließen' : 'Schließen',
    edit: 'Bearbeiten', undo: mac ? 'Widerrufen' : 'Rückgängig', redo: 'Wiederholen', cut: 'Ausschneiden', copy: 'Kopieren', paste: mac ? 'Einsetzen' : 'Einfügen', all: 'Alles auswählen', search: 'Suchen …',
    view: 'Darstellung', reset: 'Originalgröße', bigger: 'Vergrößern', smaller: 'Verkleinern', full: 'Vollbild', tools: 'Entwicklerwerkzeuge', write: 'Schreibmodus', calm: 'Nur der Text',
    window: 'Fenster', minimize: mac ? 'Im Dock ablegen' : 'Minimieren', zoom: 'Zoomen', help: 'Hilfe', tour: 'Rundgang', guide: 'Handbuch', folder: 'Datenordner öffnen', learn: 'Wort lernen',
  },
  en: {
    about: 'About Federwerk', settings: 'Settings …', hide: 'Hide Federwerk', hideOthers: 'Hide Others', unhide: 'Show All', quit: mac ? 'Quit Federwerk' : 'Exit',
    file: 'File', new: 'New Project …', shelf: 'Bookshelf', project: 'Project', export: 'Export …', backup: 'Save Backup …', close: mac ? 'Close Window' : 'Close',
    edit: 'Edit', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', all: 'Select All', search: 'Search …',
    view: 'View', reset: 'Actual Size', bigger: 'Zoom In', smaller: 'Zoom Out', full: 'Full Screen', tools: 'Developer Tools', write: 'Writing Mode', calm: 'Text Only',
    window: 'Window', minimize: 'Minimize', zoom: 'Zoom', help: 'Help', tour: 'Tour', guide: 'Handbook', folder: 'Open Data Folder', learn: 'Learn Spelling',
  },
};
let t = TEXT.de;

export function mainMenu({ lang, tell, openData }) {
  t = TEXT[lang] || TEXT.en;
  const say = (what, accelerator) => ({ label: t[what], accelerator, click: () => tell(what) });
  const settings = say('settings', 'CmdOrCtrl+,');
  const quit = { role: 'quit', label: t.quit };
  const about = { label: t.about, click: () => app.showAboutPanel() };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: 'Federwerk', submenu: [about, line, settings, line, { role: 'hide', label: t.hide }, { role: 'hideOthers', label: t.hideOthers }, { role: 'unhide', label: t.unhide }, line, quit] }] : []),
    { label: t.file, submenu: [say('new', 'Shift+CmdOrCtrl+N'), say('shelf', 'CmdOrCtrl+O'), say('project'), line, say('export', 'Shift+CmdOrCtrl+E'), say('backup'), line, ...(mac ? [{ role: 'close', label: t.close }] : [settings, line, quit])] },
    {
      label: t.edit,
      submenu: [say('undo', 'CmdOrCtrl+Z'), say('redo', 'Shift+CmdOrCtrl+Z'), line,
        { role: 'cut', label: t.cut }, { role: 'copy', label: t.copy }, { role: 'paste', label: t.paste }, { role: 'selectAll', label: t.all }, line, say('search', 'CmdOrCtrl+K')],
    },
    { label: t.view, submenu: [say('write', 'Shift+CmdOrCtrl+W'), say('calm', 'Shift+CmdOrCtrl+F'), line, { role: 'resetZoom', label: t.reset }, { role: 'zoomIn', label: t.bigger }, { role: 'zoomOut', label: t.smaller }, line, { role: 'togglefullscreen', label: t.full }, ...(app.isPackaged ? [] : [line, { role: 'toggleDevTools', label: t.tools }])] },
    { label: t.window, role: 'window', submenu: [{ role: 'minimize', label: t.minimize }, ...(mac ? [{ role: 'zoom', label: t.zoom }] : [{ role: 'close', label: t.close }])] },
    { label: t.help, role: 'help', submenu: [say('tour'), say('guide'), line, { label: t.folder, click: openData }, ...(mac ? [] : [line, about])] },
  ]));
}

export function contextMenu(win, { isEditable, selectionText, editFlags, misspelledWord, dictionarySuggestions }) {
  const words = misspelledWord ? [...dictionarySuggestions.slice(0, 5).map((w) => ({ label: w, click: () => win.webContents.replaceMisspelling(w) })), { label: t.learn, click: () => win.webContents.session.addWordToSpellCheckerDictionary(misspelledWord) }, line] : [];
  const items = isEditable ? [...words, { role: 'cut', label: t.cut, enabled: editFlags.canCut }, { role: 'copy', label: t.copy, enabled: editFlags.canCopy }, { role: 'paste', label: t.paste, enabled: editFlags.canPaste }, line, { role: 'selectAll', label: t.all }]
    : selectionText.trim() ? [{ role: 'copy', label: t.copy }] : [];
  if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
}
