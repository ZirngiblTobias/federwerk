// Turns the difference between two states of a project into small operations
// that can be sent, replayed and undone. Browser and server share this file, so
// both always arrive at the same result.
//
// Operations:
//   { o: 'set',   p: path, v: value }   sets a field, or adds / replaces a record
//   { o: 'del',   p: path }             removes a field or a record
//   { o: 'order', p: path, v: [ids] }   puts the records of a list in order
//   { o: 'edit',  p: path, v: change }  changes some paragraphs of a scene's text
//
// A path is a list of keys. Records in lists are addressed by identity, not by
// position: ['scenes', '#s12', 'title']. That way two people can work on the
// same list, or on the same scene, without overwriting each other.

import { applyEdit, editOf } from './prose.js';

/** Lists whose entries have an identity. Every other array is one value. */
export const KEYS = {
  books: 'id', chapters: 'id', scenes: 'id', entities: 'id', relations: 'id', threads: 'id', seeds: 'id', events: 'id',
  comments: 'id', links: 'id', log: 'date', 'board.items': 'id',
};

const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const copy = (v) => (v !== null && typeof v === 'object' ? structuredClone(v) : v);
const keyOf = (path, end = path.length) => KEYS[path.slice(0, end).join('.')];
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

export function same(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  const keys = Object.keys(a).filter((k) => a[k] !== undefined);
  return keys.length === Object.keys(b).filter((k) => b[k] !== undefined).length && keys.every((k) => same(a[k], b[k]));
}

/** Operations that turn state a into state b. */
export function diff(a, b, path = [], out = []) {
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k], p = [...path, k];
    if (y === undefined) { if (x !== undefined) out.push({ o: 'del', p }); continue; }
    if (same(x, y)) continue;
    const key = keyOf(p);
    if (key && Array.isArray(x) && Array.isArray(y)) diffList(x, y, key, p, out);
    else if (plain(x) && plain(y)) diff(x, y, p, out);
    else if (x && y && path[0] === 'texts' && typeof x === 'string' && typeof y === 'string') out.push({ o: 'edit', p, v: editOf(x, y) });
    else out.push({ o: 'set', p, v: copy(y) });
  }
  return out;
}

function diffList(x, y, key, p, out) {
  const before = new Map(x.map((r) => [String(r[key]), r])), after = new Map(y.map((r) => [String(r[key]), r]));
  for (const id of before.keys()) if (!after.has(id)) out.push({ o: 'del', p: [...p, '#' + id] });
  for (const [id, r] of after) {
    const old = before.get(id);
    if (!old) out.push({ o: 'set', p: [...p, '#' + id], v: copy(r) });
    else if (!same(old, r)) diff(old, r, [...p, '#' + id], out);
  }
  const now = [...after.keys()];
  const then = [...[...before.keys()].filter((id) => after.has(id)), ...now.filter((id) => !before.has(id))];
  if (now.some((id, i) => id !== then[i])) out.push({ o: 'order', p, v: now });
}

/** Applies operations to a state in place. What no longer exists is skipped. */
export function apply(root, ops) {
  for (const { o, p, v } of ops) {
    if (!p.length || p.some((k) => FORBIDDEN.has(k))) continue;
    let node = root;
    for (let i = 0; i < p.length - 1 && node; i++) {
      const k = p[i];
      if (k[0] === '#') { const key = keyOf(p, i); node = key && Array.isArray(node) ? node.find((r) => String(r[key]) === k.slice(1)) : null; continue; }
      if (node[k] === undefined || node[k] === null) { if (o !== 'set' && o !== 'edit') { node = null; break; } node[k] = keyOf(p, i + 1) ? [] : {}; }
      node = node[k];
    }
    if (!node || typeof node !== 'object') continue;
    const last = p[p.length - 1];
    if (last[0] === '#') {
      const key = keyOf(p, p.length - 1);
      if (!key || !Array.isArray(node)) continue;
      const at = node.findIndex((r) => String(r[key]) === last.slice(1));
      if (o === 'del') { if (at >= 0) node.splice(at, 1); } else if (at >= 0) node[at] = copy(v); else node.push(copy(v));
    } else if (o === 'del') delete node[last];
    else if (o === 'edit') node[last] = applyEdit(typeof node[last] === 'string' ? node[last] : '', v);
    else if (o === 'order') { if (Array.isArray(node[last]) && keyOf(p)) reorder(node[last], keyOf(p), v); } else node[last] = copy(v);
  }
  return root;
}

/** Sorts a list by ids. Entries the order does not know stay behind the entry they followed. */
function reorder(list, key, ids) {
  const rank = new Map(ids.map((id, i) => [String(id), i]));
  let last = -1;
  const rows = list.map((r, i) => {
    const known = rank.get(String(r[key]));
    if (known !== undefined) { last = known; return { r, a: known, b: -1 }; }
    return { r, a: last, b: i };
  });
  rows.sort((x, y) => x.a - y.a || x.b - y.b);
  rows.forEach((row, i) => { list[i] = row.r; });
}

const under = (a, b) => a.every((k, i) => k === b[i]);

/** Joins two runs of operations. Typing into one field stays one operation. */
export function join(first, second) {
  const out = [...first];
  for (const op of second) {
    // The last operation that has to do with the same place, if any
    let i = out.length - 1;
    while (i >= 0 && !under(out[i].p, op.p) && !under(op.p, out[i].p)) i--;
    const prev = out[i], here = prev && prev.p.length === op.p.length;
    if (here && op.o === 'set' && prev.o === 'set') out[i] = op;
    else if (here && op.o === 'edit' && prev.o === 'edit' && prev.v.at === op.v.at && op.v.del.length && same(prev.v.ins, op.v.del)) out[i] = { ...op, v: { ...prev.v, ins: op.v.ins } };
    else out.push(op);
  }
  return out;
}

/** Throws unless ops is a well-formed list of operations. Used by the server. */
export function checkOps(ops, { max = 20000 } = {}) {
  if (!Array.isArray(ops) || !ops.length || ops.length > max) throw new Error('ops');
  for (const op of ops) {
    if (!plain(op) || !['set', 'del', 'order', 'edit'].includes(op.o) || !Array.isArray(op.p) || !op.p.length || op.p.length > 10) throw new Error('op');
    for (const k of op.p) if (typeof k !== 'string' || !k || k.length > 120 || FORBIDDEN.has(k)) throw new Error('path');
    if (op.o === 'set' && op.v === undefined) throw new Error('value');
    if (op.o === 'edit' && !(op.p.length === 2 && op.p[0] === 'texts' && plain(op.v) && Number.isInteger(op.v.at) && op.v.at >= 0 && [op.v.pre, op.v.post ?? null].every((t) => t === null || typeof t === 'string') && [op.v.del, op.v.ins].every((l) => Array.isArray(l) && l.length <= max && l.every((t) => typeof t === 'string')))) throw new Error('edit');
    if (op.o === 'order' && (!Array.isArray(op.v) || op.v.length > max || op.v.some((id) => typeof id !== 'string'))) throw new Error('order');
  }
  return ops;
}
