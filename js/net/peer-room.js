// Online play outside claude.ai: the same small "room" interface that table.js
// uses, built on PeerJS (WebRTC data channels between browsers). PeerJS's free
// public server only introduces the devices; game data then goes directly
// between them. No account or key is needed.
//
// The host device takes the peer id made from the table code, and every friend
// connects to it (a star). Each device has a shared state ("presence"); the
// host keeps everyone's and sends the full list to every friend when one changes.
//
// For local tests, ?peerserver=host:port points at a private PeerJS server.

const PREFIX = 'ashurbanipal-playtest-';
// The host says "still here" this often. A page that dies suddenly sends no goodbye, so a friend who
// misses several in a row connects again.
const BEAT_MS = 4000;
const MISSED_BEATS = 3;

function peerOptions() {
  const opt = { debug: 0 };
  try {
    const at = new URLSearchParams(location.search).get('peerserver');
    if (at) {
      const [host, port] = at.split(':');
      Object.assign(opt, { host, port: Number(port) || 9000, path: '/', secure: location.protocol === 'https:' });
    }
  } catch {
    // Not in a browser page: use the public server.
  }
  return opt;
}

/** Listeners with an unsubscribe function, as the room interface returns. */
function emitter() {
  const set = new Set();
  return {
    on(fn) {
      set.add(fn);
      return () => set.delete(fn);
    },
    emit(...args) {
      for (const fn of [...set]) {
        try {
          fn(...args);
        } catch (e) {
          console.warn(e);
        }
      }
    },
  };
}

function roomError(message, code) {
  const e = new Error(message);
  e.code = code;
  return e;
}

/** Resolves when the peer is registered with the server, or rejects with its first error. */
function opened(peer) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(roomError('Timed out reaching the connection server.', 'network')), 15000);
    peer.once('open', (id) => {
      clearTimeout(timer);
      resolve(id);
    });
    peer.once('error', (e) => {
      clearTimeout(timer);
      reject(roomError(e?.message ?? 'Could not connect.', e?.type === 'unavailable-id' ? 'limit_reached' : e?.type ?? 'network'));
    });
  });
}

/** A lobby whose join(name, role) gives a room; `Peer` is the PeerJS class. */
export function peerLobby(Peer) {
  return {
    async join(name, role) {
      return role === 'host' ? hostRoom(Peer, PREFIX + name) : guestRoom(Peer, PREFIX + name);
    },
  };
}

async function hostRoom(Peer, id) {
  const peer = new Peer(id, peerOptions());
  try {
    await opened(peer);
  } catch (e) {
    peer.destroy();
    throw e;
  }
  const me = peer.id;
  let mine = {};
  const conns = new Map(); // friend peer id -> data connection
  const shared = new Map(); // friend peer id -> presence
  const peersChanged = emitter();
  const connChanged = emitter();
  let up = true;

  const beat = setInterval(() => {
    for (const c of conns.values()) if (c.open) c.send({ t: 'beat' });
  }, BEAT_MS);

  const list = () => [[me, mine], ...[...shared].filter(([pid]) => conns.get(pid)?.open)];
  const broadcast = () => {
    const msg = { t: 'all', list: list() };
    for (const c of conns.values()) if (c.open) c.send(msg);
  };
  const changed = () => {
    broadcast();
    peersChanged.emit();
  };

  peer.on('connection', (conn) => {
    conn.on('open', () => {
      conns.get(conn.peer)?.close();
      conns.set(conn.peer, conn);
      shared.set(conn.peer, shared.get(conn.peer) ?? {});
      changed();
    });
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object' || msg.t !== 'p' || !msg.d || typeof msg.d !== 'object') return;
      shared.set(conn.peer, { ...(shared.get(conn.peer) ?? {}), ...msg.d });
      changed();
    });
    const gone = () => {
      if (conns.get(conn.peer) !== conn) return;
      conns.delete(conn.peer);
      shared.delete(conn.peer);
      changed();
    };
    conn.on('close', gone);
    conn.on('error', gone);
  });
  // Losing the introduction server keeps existing friends connected; try to get it back for new ones.
  peer.on('disconnected', () => {
    up = false;
    connChanged.emit();
    setTimeout(() => !peer.destroyed && peer.reconnect(), 2000);
  });
  peer.on('open', () => {
    up = true;
    connChanged.emit();
  });
  peer.on('error', (e) => console.warn('Connection problem:', e?.type));

  return {
    peers: () => list().map(([pid, presence]) => ({ peer: pid, isMe: pid === me, sameTab: pid === me, presence })),
    onPeers: (fn) => peersChanged.on(fn),
    onConnection: (fn) => connChanged.on(fn),
    connected: () => up && !peer.destroyed,
    async presence(obj) {
      mine = { ...mine, ...obj };
      changed();
    },
    async leave() {
      clearInterval(beat);
      peer.destroy();
    },
  };
}

async function guestRoom(Peer, hostId) {
  const peer = new Peer(peerOptions());
  await opened(peer);
  const me = peer.id;
  let mine = {};
  let others = []; // [peer id, presence] from the host, without me
  let conn = null;
  let closed = false;
  let retry = null;
  let missed = null; // beats missed in a row; null until this host has sent one
  const peersChanged = emitter();
  const connChanged = emitter();

  const connect = () => {
    if (closed) return;
    clearTimeout(retry);
    missed = null;
    const old = conn;
    const c = peer.connect(hostId, { reliable: true });
    conn = c;
    old?.close();
    // A host that has just vanished may never answer, and no error comes: ask again.
    retry = setTimeout(connect, 12000);
    if (!c) return; // cut off from the introduction server for a moment
    c.on('open', () => {
      if (conn !== c) return;
      clearTimeout(retry);
      c.send({ t: 'p', d: mine });
      connChanged.emit();
    });
    c.on('data', (msg) => {
      if (conn !== c) return;
      if (msg?.t === 'beat' || missed !== null) missed = 0;
      if (!msg || msg.t !== 'all' || !Array.isArray(msg.list)) return;
      others = msg.list.filter((e) => Array.isArray(e) && e[0] !== me && e[1] && typeof e[1] === 'object');
      peersChanged.emit();
    });
    c.on('close', () => {
      if (conn !== c) return;
      clearTimeout(retry);
      others = [];
      peersChanged.emit();
      connChanged.emit();
      retry = setTimeout(connect, 3000);
    });
  };
  const watch = setInterval(() => {
    if (missed === null || ++missed <= MISSED_BEATS) return;
    others = [];
    connect();
    peersChanged.emit();
    connChanged.emit();
  }, BEAT_MS);
  // The table may not be hosted yet, or the host may be reloading: keep trying.
  peer.on('error', (e) => {
    if (e?.type === 'peer-unavailable') {
      clearTimeout(retry);
      retry = setTimeout(connect, 3000);
    } else console.warn('Connection problem:', e?.type);
  });
  peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
  connect();

  return {
    peers: () => [{ peer: me, isMe: true, sameTab: true, presence: mine }, ...others.map(([pid, presence]) => ({ peer: pid, isMe: false, sameTab: false, presence }))],
    onPeers: (fn) => peersChanged.on(fn),
    onConnection: (fn) => connChanged.on(fn),
    connected: () => Boolean(conn?.open),
    async presence(obj) {
      mine = { ...mine, ...obj };
      if (conn?.open) conn.send({ t: 'p', d: obj });
    },
    async leave() {
      closed = true;
      clearTimeout(retry);
      clearInterval(watch);
      peer.destroy();
    },
  };
}
