// Several projects side by side: how stories belong together, how they stand on
// the bookshelf, and taking characters and places from one into another.
// Pure functions on project data, without any interface.

import { same } from './diff.js';
import { trAll } from './i18n.js';

/** A link belongs to the later-made project and says: this story is the ... of that one. */
export const LINKS = trAll({
  sequel: { name: 'Fortsetzung von', back: 'Geht weiter in', short: 'Fortsetzung', stitch: 'family' },
  prequel: { name: 'Vorgeschichte zu', back: 'Vorgeschichte ist', short: 'Vorgeschichte', stitch: 'friend' },
  universe: { name: 'Selbes Universum wie', back: 'Selbes Universum wie', short: 'Selbes Universum', stitch: 'secret' },
});

/** Does this id mean project p? A project read from a file gets a new id and remembers the ones it had before. */
export const goesBy = (p, id) => !!id && (p.id === id || !!p.was?.includes(id));
/** The project a link leads to. The title helps where no id fits. */
export const targetOf = (link, list) => list.find((p) => p.id === link.to) || list.find((p) => goesBy(p, link.to)) || list.find((p) => link.title && p.title === link.title) || null;

/** Everything a project is connected with, in both directions. */
export function connections(project, list) {
  const own = (project.links || []).map((l) => { const p = targetOf(l, list); return { link: l, type: l.type, text: LINKS[l.type].name, id: p?.id || '', title: p?.title || l.title, own: true }; });
  const back = list.filter((p) => p.id !== project.id).flatMap((p) => (p.links || []).filter((l) => targetOf(l, list)?.id === project.id).map((l) => ({ link: l, type: l.type, text: LINKS[l.type].back, id: p.id, title: p.title, own: false })));
  return [...own, ...back];
}

/**
 * Sorts projects onto the shelf. Returns worlds; a world is a list of series, a
 * series a list of steps in the order of the story, and a step holds the books
 * that stand at the same point.
 */
export function shelve(list) {
  const nodes = new Map(list.map((p) => [p.id, { p, rank: 0 }])), edges = [];
  for (const p of list) for (const l of p.links || []) {
    let to = targetOf(l, list)?.id;
    if (!to) { to = 'gone:' + (l.to || l.title); if (!nodes.has(to)) nodes.set(to, { p: { id: '', title: l.title, gone: true }, rank: 0 }); }
    if (to !== p.id) edges.push({ a: p.id, b: to, type: l.type });
  }
  const groups = (test) => {
    const seen = new Set(), out = [];
    for (const start of nodes.keys()) {
      if (seen.has(start)) continue;
      const ids = [start];
      seen.add(start);
      for (let i = 0; i < ids.length; i++) for (const e of edges) {
        if (!test(e) || (e.a !== ids[i] && e.b !== ids[i])) continue;
        const next = e.a === ids[i] ? e.b : e.a;
        if (seen.has(next)) continue;
        // a comes one step after b if it is the sequel, one before if it is the prequel
        const step = { sequel: 1, prequel: -1, universe: 0 }[e.type];
        if (test === inSeries) nodes.get(next).rank = nodes.get(ids[i]).rank + (e.a === ids[i] ? -step : step);
        seen.add(next);
        ids.push(next);
      }
      out.push(ids);
    }
    return out;
  };
  const inSeries = (e) => e.type !== 'universe';
  const series = groups(inSeries), seriesOf = new Map(series.flatMap((ids, i) => ids.map((id) => [id, i])));
  // The longest series of a world comes first, single stories from the same universe follow
  return groups(() => true).map((world) => [...new Set(world.map((id) => seriesOf.get(id)))].sort((a, b) => series[b].length - series[a].length).map((i) => {
    const ranks = [...new Set(series[i].map((id) => nodes.get(id).rank))].sort((x, y) => x - y);
    return ranks.map((rank) => series[i].filter((id) => nodes.get(id).rank === rank).map((id) => nodes.get(id).p));
  }));
}

/** What ties two neighbouring steps of a series together. */
export const tie = (before, after) => (after.some((p) => (p.links || []).some((l) => l.type === 'sequel' && before.some((q) => goesBy(q, l.to) || q.title === l.title))) ? 'sequel' : 'prequel');

/** What the shelf shows of a project. The server works out the same with SQL. */
export const summary = (p) => ({ id: p.id, was: p.was || [], title: p.title, sample: p.sample || '', genre: p.genre || '', author: p.author || '', links: p.links || [], goal: p.goals?.words || 0, books: p.books.length, scenes: p.scenes.length, words: p.scenes.reduce((n, s) => n + s.words, 0) });

/* --------------------------------------------- taking entries along */

export const PACKS = trAll({
  people: { name: 'Figuren und ihre Fäden', types: ['character'] },
  places: { name: 'Orte und Karte', types: ['place'] },
  world: { name: 'Gruppen, Gegenstände, Weltwissen, Kalender', types: ['group', 'item', 'lore'] },
});
export const idsFor = (src, packs) => { const types = packs.flatMap((k) => PACKS[k].types); return src.entities.filter((e) => types.includes(e.type)).map((e) => e.id); };

/** A relation as it stands at the beginning or at the end of a story. */
function relationIn(src, r, end) {
  const order = new Map(src.chapters.flatMap((c) => src.scenes.filter((s) => s.chapter === c.id)).map((s, i) => [s.id, i]));
  const last = end ? [...(r.phases || [])].filter((x) => order.has(x.scene)).sort((a, b) => order.get(a.scene) - order.get(b.scene)).at(-1) : null;
  const { type, label, strength } = last || r;
  return { type, label, strength, ...(r.kin ? { kin: r.kin } : {}), ...(r.note ? { note: r.note } : {}) };
}

/**
 * Whether entries arrive as they are when the other story is over, or as it
 * begins: over if that one comes first. own: the link is in the project that
 * takes the entries, otherwise in the one that gives them.
 */
export const atEnd = (type, own = true) => type === (own ? 'sequel' : 'prequel');
/** Pictures lie in the folder of their project, but are named after their content. */
const picture = (v) => (typeof v === 'string' ? v.replace(/^api\/projects\/[\w-]+\/images\//, '') : v);

/**
 * Copies entries of src into dst and changes dst. A copy remembers where it
 * comes from; entries that are already here are brought up to date instead.
 * end: relations as they stand when src is over, otherwise as it begins.
 */
export function carry(src, dst, ids, { end = true, newId }) {
  const wanted = new Set(ids), here = new Map(dst.entities.filter((e) => goesBy(src, e.from?.project)).map((e) => [e.from.id, e.id])), taken = new Set(dst.entities.map((e) => e.id)), map = new Map(here);
  for (const e of src.entities) if (wanted.has(e.id) && !map.has(e.id)) { const id = taken.has(e.id) ? newId() : e.id; taken.add(id); map.set(e.id, id); }
  for (const e of src.entities) {
    if (!wanted.has(e.id)) continue;
    const copy = structuredClone(e), at = dst.entities.findIndex((x) => x.id === map.get(e.id)), mine = dst.entities[at];
    delete copy.arc;
    Object.assign(copy, { id: map.get(e.id), from: { project: src.id, id: e.id } });
    // Where something belongs, and who belongs to it, may have been settled here
    if (copy.parent || mine?.parent) copy.parent = map.get(copy.parent) || mine?.parent || '';
    if (copy.members || mine?.members) copy.members = [...new Set([...(mine?.members || []), ...(copy.members || []).map((m) => map.get(m)).filter(Boolean)])];
    if (at < 0) dst.entities.push(copy); else dst.entities[at] = { ...copy, ...(mine.arc ? { arc: mine.arc } : {}) };
  }
  const has = new Set(dst.relations.map((r) => [r.from, r.to].sort().join() + r.type)), used = new Set(dst.relations.map((r) => r.id));
  for (const r of src.relations) {
    const from = map.get(r.from), to = map.get(r.to);
    if (!from || !to || !(wanted.has(r.from) || wanted.has(r.to)) || !dst.entities.some((e) => e.id === from) || !dst.entities.some((e) => e.id === to)) continue;
    // What begins only during the story does not exist before it
    if (!end && r.since) continue;
    const now = relationIn(src, r, end), key = [from, to].sort().join() + now.type;
    if (has.has(key)) continue;
    has.add(key);
    const id = used.has(r.id) ? newId() : r.id;
    used.add(id);
    dst.relations.push({ id, from, to, ...now, phases: [] });
  }
  const places = src.entities.filter((e) => wanted.has(e.id) && e.type === 'place');
  if (places.length && !dst.map.image && !Object.keys(dst.map.pins).length) dst.map = { ...structuredClone(src.map), pins: {} };
  if (places.length && picture(dst.map.image) === picture(src.map.image)) for (const e of places) if (src.map.pins[e.id] && !dst.map.pins[map.get(e.id)]) dst.map.pins[map.get(e.id)] = { ...src.map.pins[e.id] };
  for (const e of src.entities) if (wanted.has(e.id) && src.net.pos[e.id] && !dst.net.pos[map.get(e.id)]) dst.net.pos[map.get(e.id)] = { ...src.net.pos[e.id] };
  return map;
}

const OWN = new Set(['id', 'from', 'arc', 'parent', 'members']);
/** How the entries of src compare with dst: new, same or changed there. */
export function compare(src, dst) {
  const here = new Map(dst.entities.filter((e) => goesBy(src, e.from?.project)).map((e) => [e.from.id, e]));
  return src.entities.map((e) => {
    const mine = here.get(e.id);
    if (!mine) return { e, state: 'new', fields: [] };
    const fields = [...new Set([...Object.keys(e), ...Object.keys(mine)])].filter((k) => !OWN.has(k) && !same(picture(e[k] || ''), picture(mine[k] || '')) && !(Array.isArray(e[k] ?? mine[k]) && !(e[k]?.length || mine[k]?.length)));
    return { e, state: fields.length ? 'changed' : 'same', fields };
  });
}
