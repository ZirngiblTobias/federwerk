// The two examples people can try Federwerk with, in the language of the page.

import { LANG, tr } from './i18n.js';
import { sampleProject } from './sample.js';
import { shortSample } from './sample-short.js';

const words = LANG === 'de' ? null : (await import(`./lang/${LANG}-samples.js`)).default;
const deep = (v) => (typeof v === 'string' ? words[v] ?? v : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
const say = words ? (p) => ({ ...deep(p), lang: LANG, quotes: '' }) : (p) => p;

/** clock: the scene the story slider starts at, so there is something to see. */
export const SAMPLES = {
  short: { id: 'sample-short', name: tr('Kurzgeschichte'), make: () => shortSample(say), clock: 'k5' },
  novel: { id: 'sample', name: tr('Roman'), make: () => sampleProject(say), clock: 's15' },
};
for (const s of Object.values(SAMPLES)) {
  const p = s.make(), count = (type) => p.entities.filter((e) => e.type === type).length;
  Object.assign(s, { title: p.title, people: p.entities.filter((e) => e.type === 'character'), size: { characters: count('character'), places: count('place'), scenes: p.scenes.length } });
}
