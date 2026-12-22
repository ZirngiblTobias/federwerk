// Live connections (server-sent events): who has a project open, and pushing
// changes to them.

export function createHub() {
  const rooms = new Map();
  const write = (c, event, data, eventId) => c.res.write(`${eventId === undefined ? '' : `id: ${eventId}\n`}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const presence = (project) => [...(rooms.get(project)?.values() || [])].map((c) => ({ client: c.client, id: c.user.id, name: c.user.name, color: c.user.color, view: c.view, sel: c.sel }));

  /** Forgets a connection at once; its stream may take a moment to close. */
  function leave(project, c) {
    const room = rooms.get(project);
    if (room?.get(c.client) !== c) return;
    room.delete(c.client);
    c.res.end();
    if (room.size) hub.send(project, 'presence', presence(project)); else rooms.delete(project);
  }

  const hub = {
    /** Keeps the connection open until the browser leaves. */
    join(project, { client, user, session, res }) {
      const old = rooms.get(project)?.get(client);
      if (old) leave(project, old);
      const me = { client, user, session, res, view: '', sel: '' };
      (rooms.get(project) || rooms.set(project, new Map()).get(project)).set(client, me);
      res.on('close', () => leave(project, me));
      hub.send(project, 'presence', presence(project));
      return me;
    },
    send(project, event, data, eventId) { for (const c of rooms.get(project)?.values() || []) write(c, event, data, eventId); },
    sendTo(c, event, data, eventId) { write(c, event, data, eventId); },
    /** Notes which view and entry somebody is looking at. */
    look(project, client, view, sel) {
      const c = rooms.get(project)?.get(client);
      if (!c || (c.view === view && c.sel === sel)) return;
      c.view = view;
      c.sel = sel;
      hub.send(project, 'presence', presence(project));
    },
    /** Ends connections of people who lost access. event tells them why: gone or expired. */
    kick(test, event = 'gone') { for (const [project, room] of rooms) for (const c of [...room.values()]) if (test(project, c.user, c.session)) { write(c, event, {}); leave(project, c); } },
    isOpen: (project) => rooms.has(project),
    close() { clearInterval(beat); const all = [...rooms.values()].flatMap((r) => [...r.values()]); rooms.clear(); for (const c of all) c.res.end(); },
  };
  // Comments keep proxies from closing quiet connections
  const beat = setInterval(() => { for (const room of rooms.values()) for (const c of room.values()) c.res.write(': ping\n\n'); }, 25000);
  beat.unref();
  return hub;
}
