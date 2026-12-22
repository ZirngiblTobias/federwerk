// Finds every text of the interface and compares it with the dictionaries in
// public/js/lang. German texts are written straight into the code and are the
// keys of the other languages.
//
//   node scripts/texts.js            what is missing or no longer used
//   node scripts/texts.js --list     every text, one JSON string per line

import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { eachRun, IDS, sourceOf } from '../public/js/i18n.js';

const root = path.join(import.meta.dirname, '..');
const files = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('lang')).map((f) => path.join(dir, f));

const keyOf = (quasis) => quasis.map((q, i) => (i ? `{${i}}` : '') + q).join('');
/** In tables, short words without a space are texts only if they start with a capital letter. */
const wordy = (s) => /[A-Za-zÄÖÜäöüß]{2}/.test(s) && !/^(https?:|[#.[]|--)/.test(s) && (/^[^a-z]*[A-ZÄÖÜ]/.test(s) || /\s/.test(s)) && !/^#?[0-9A-F]{6}$/i.test(s);

/** Pieces of a tag that are built with html`` hold no text. */
const attributes = (s) => /^(?:data-[a-z-]+|(?:[a-z{}\d-]+="[^"]*"\s*)+)$/.test(s);

/** Every text in the code: key -> file where it is used first. */
export function collect() {
  const found = new Map();
  const add = (key, file) => { if (/\p{L}/u.test(key.replace(/\{\d+\}|<[^>]*>|&\w+;/g, '')) && !attributes(key) && !found.has(key)) found.set(key, file); };
  const walk = (node, file, table) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const n of node) walk(n, file, table); return; }
    if (!node.type) return;
    const name = node.callee?.name;
    if (node.type === 'CallExpression') {
      const [first] = node.arguments;
      if (['tr', 'trMany', 'commit', 'bad', 'denied', 'missing', 'field'].includes(name) || node.callee?.property?.name === 'say') for (const a of node.arguments.slice(0, name === 'field' ? 3 : 1)) for (const lit of literals(a)) if (name === 'tr' || wordy(lit)) add(lit, file);
      if (name === 'trAll') { walk(node.arguments, file, true); return; }
      if (name === 'tr' && first?.type === 'Literal') return;
    }
    if (table && node.type === 'Property' && IDS.has(node.key.name)) return;
    // Labels of changes the server or the sync makes
    if (node.type === 'Property' && node.key.name === 'label' && file.startsWith('src')) for (const lit of literals(node.value)) if (wordy(lit)) add(lit, file);
    if (name === 'changed') for (const lit of literals(node.arguments[0])) add(lit, file);
    // Messages of the server are whole German sentences wherever they stand
    if (file.startsWith('src') && !file.endsWith('db.js')) for (const lit of literals(node)) if (/^\p{Lu}.*\s.*[.?!]$/u.test(lit) && !/^(SELECT|INSERT|UPDATE|DELETE)\b/.test(lit)) add(lit, file);
    if (node.type === 'TaggedTemplateExpression') {
      const quasis = node.quasi.quasis.map((q) => q.value.cooked);
      if (node.tag.name === 'tr') add(keyOf(quasis), file);
      if (node.tag.name === 'html') eachRun(sourceOf(quasis), (key) => { add(key, file); return key; });
    }
    // Names to draw from are lists, not texts; only what the pots are called is one
    if (node.type === 'VariableDeclarator' && node.id.name === 'POTS') { for (const m of JSON.stringify(node).matchAll(/"key":\{[^}]*"name":"name"\},"value":\{[^}]*"value":"([^"]+)"/g)) add(m[1], file); return; }
    if (node.type === 'VariableDeclarator' && node.id.name === 'LABELS') { walk(node.init, file, true); return; }
    if (table && node.type === 'Literal' && typeof node.value === 'string' && wordy(node.value)) add(node.value, file);
    for (const [k, v] of Object.entries(node)) if (k !== 'type' && v && typeof v === 'object') walk(v, file, table);
  };
  // 'a' or x ? 'a' : 'b' or `a ${b}`
  const literals = (n) => (!n ? [] : n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : n.type === 'ConditionalExpression' ? [...literals(n.consequent), ...literals(n.alternate)] : n.type === 'LogicalExpression' ? [...literals(n.left), ...literals(n.right)] : n.type === 'TemplateLiteral' ? [keyOf(n.quasis.map((q) => q.value.cooked))] : []);
  for (const file of [...files('public/js'), ...files('src')]) walk(parse(fs.readFileSync(path.join(root, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), file, false);
  // The page itself
  const page = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<head>[\s\S]*?<\/head>/, '');
  for (const m of page.matchAll(/>([^<>]+)</g)) add(m[1].trim(), 'public/index.html');
  for (const m of page.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g)) add(m[1], 'public/index.html');
  return found;
}

if (process.argv[1] === import.meta.filename) {
  const found = collect();
  // Written in one go: leaving with process.exit() could cut off a long list in a pipe
  if (process.argv.includes('--list')) fs.writeSync(1, [...found].map(([key, file]) => JSON.stringify(key) + (process.argv.includes('--files') ? `\t${file}` : '') + '\n').join(''));
  else await compare(found);
}

async function compare(found) {
  let wrong = 0;
  for (const f of fs.readdirSync(path.join(root, 'public/js/lang')).filter((x) => /^[a-z]{2}\.js$/.test(x))) {
    const { default: dict } = await import(path.join(root, 'public/js/lang', f));
    const gone = Object.keys(dict).filter((k) => !found.has(k)), none = [...found].filter(([k]) => dict[k] === undefined);
    console.log(`${f}: ${found.size} texts, ${none.length} missing, ${gone.length} no longer used`);
    for (const [k, file] of none.slice(0, 40)) console.log(`  missing (${file}): ${JSON.stringify(k)}`);
    for (const k of gone.slice(0, 40)) console.log(`  unused: ${JSON.stringify(k)}`);
    wrong += none.length + gone.length;
  }
  if (wrong) process.exitCode = 1;
}
