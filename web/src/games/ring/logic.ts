// Ring: keys and servers on a ring. The ring has a number of places; a key sits on a place, and a server (or
// one of its markers) sits in the gap just after a place. A key belongs to the first server clockwise from it.
//   table: the old way, no ring at all: key number mod the number of servers.
//   add:   a server joins the ring. Only the keys between it and the server before it change hands.
//   even:  a server dies, its keys land on the next one, and markers (virtual nodes) are placed to even the load.

export type Ring = {
  /** Places on the ring. Gap g lies just after place g. */
  slots: number;
  /** The place of each key. */
  keys: number[];
  /** The gap of each server. */
  servers: number[];
};

/** A point on the ring that keys can belong to: a server's own seat, or one of its markers. */
export type Point = { gap: number; server: number };

const ahead = (slots: number, from: number, to: number) => (((to - from) % slots) + slots) % slots;

/** The server each key belongs to: the first point clockwise from the key's place. */
export function owners(slots: number, keys: number[], points: Point[]): number[] {
  return keys.map((place) => {
    let owner = -1;
    let near = Infinity;
    for (const p of points) {
      const far = ahead(slots, place, p.gap);
      if (far < near) {
        near = far;
        owner = p.server;
      }
    }
    return owner;
  });
}

/** How many keys each of the named servers holds. */
export const loads = (own: number[], servers: number[]) => servers.map((s) => own.filter((o) => o === s).length);

/** The busiest server's keys minus the idlest server's. */
export const spread = (held: number[]) => Math.max(...held) - Math.min(...held);

export const seats = (ring: Ring): Point[] => ring.servers.map((gap, server) => ({ gap, server }));

// ---------- the old way ----------

/** The rod each key sits on when keys 1..n are dealt by "key number mod servers". */
export const dealt = (keys: number, servers: number) => Array.from({ length: keys }, (_, i) => (i + 1) % servers);

/** The keys (by number) that change rods when the number of servers changes. */
export function reshuffled(keys: number, from: number, to: number): number[] {
  const a = dealt(keys, from);
  const b = dealt(keys, to);
  return a.flatMap((rod, i) => (rod === b[i] ? [] : [i + 1]));
}

// ---------- a server joins ----------

export type Joined = {
  /** Who holds each key once the server has joined; the new server is numbered after the others. */
  own: number[];
  /** The keys (by index) that changed hands. */
  moved: number[];
  held: number[];
  spread: number;
  /** Keys moved, plus twice the gap between the busiest server and the idlest. */
  cost: number;
};

export const taken = (ring: Ring, gap: number) => ring.servers.includes(gap);

/** Put a new server in a gap. Null when the gap is off the ring or already holds a server. */
export function join(ring: Ring, gap: number): Joined | null {
  if (!Number.isInteger(gap) || gap < 0 || gap >= ring.slots || taken(ring, gap)) return null;
  const before = owners(ring.slots, ring.keys, seats(ring));
  const fresh = ring.servers.length;
  const own = owners(ring.slots, ring.keys, [...seats(ring), { gap, server: fresh }]);
  const moved = own.flatMap((o, i) => (o === before[i] ? [] : [i]));
  const held = loads(own, [...ring.servers.map((_, s) => s), fresh]);
  return { own, moved, held, spread: spread(held), cost: moved.length + 2 * spread(held) };
}

/** The naive place for a new server: the middle of the widest stretch of ring between two servers. */
export function middle(ring: Ring): number {
  const sorted = [...ring.servers].sort((a, b) => a - b);
  let best = { from: sorted[0], wide: 0 };
  sorted.forEach((gap, i) => {
    const wide = ahead(ring.slots, gap, sorted[(i + 1) % sorted.length]) || ring.slots;
    if (wide > best.wide) best = { from: gap, wide };
  });
  return (best.from + Math.floor(best.wide / 2)) % ring.slots;
}

// ---------- a server dies, and markers even the load ----------

export type Even = {
  ring: Ring;
  /** The server that dies. */
  dies: number;
  /** Markers each surviving server may place. */
  markers: number;
};

export type Evened = {
  own: number[];
  /** The keys (by index) that are not where they were before the server died. */
  moved: number[];
  /** The keys each surviving server holds, in server order. */
  held: number[];
  spread: number;
};

export const survivors = (e: Even) => e.ring.servers.map((_, s) => s).filter((s) => s !== e.dies);

/** The ring once the server is dead, with the markers placed so far. */
export function evened(e: Even, placed: Point[]): Evened {
  const before = owners(e.ring.slots, e.ring.keys, seats(e.ring));
  const points = [...seats(e.ring).filter((p) => p.server !== e.dies), ...placed];
  const own = owners(e.ring.slots, e.ring.keys, points);
  const held = loads(own, survivors(e));
  return { own, moved: own.flatMap((o, i) => (o === before[i] ? [] : [i])), held, spread: spread(held) };
}

/** Whether a marker of this server may go in this gap, given the ones already placed. */
export function mayPlace(e: Even, placed: Point[], p: Point): boolean {
  if (!Number.isInteger(p.gap) || p.gap < 0 || p.gap >= e.ring.slots) return false;
  if (!survivors(e).includes(p.server)) return false;
  if (placed.filter((q) => q.server === p.server).length >= e.markers) return false;
  // One point to a gap. The dead server's seat is free again.
  return !placed.some((q) => q.gap === p.gap) && !e.ring.servers.some((gap, s) => s !== e.dies && gap === p.gap);
}

/** The naive markers: each server's spaced evenly round the ring from its own seat (stepping on if a gap is taken). */
export function evenly(e: Even): Point[] {
  const placed: Point[] = [];
  for (const server of survivors(e)) {
    for (let k = 1; k <= e.markers; k++) {
      let gap = (e.ring.servers[server] + Math.round((k * e.ring.slots) / (e.markers + 1))) % e.ring.slots;
      while (!mayPlace(e, placed, { gap, server })) gap = (gap + 1) % e.ring.slots;
      placed.push({ gap, server });
    }
  }
  return placed;
}
