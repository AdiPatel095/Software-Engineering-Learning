// Tolls is played on the floor from Rings (../rings/logic.ts), with one change: stepping into a room has a
// price. A label is the cheapest total from the door, written from what is known at the moment of the tap.
// The rod along the bottom is `waiting()`: every room that could be written on now, the cheapest first.
// What is here is what Tolls adds: what "always take the cheapest" comes to, whichever way its ties fall.

import { tap, waiting, start, type Floor, type State } from '../rings/logic.ts';

export { PRICE, byCheapest, byRings, byRoute, byWalking, cheapest, done, fewestTaps, floor, offer, stale, staleNow, start, steps, tap, waiting } from '../rings/logic.ts';
export type { Floor, Kind, State, Waiting } from '../rings/logic.ts';

/**
 * What a floor costs when the cheapest waiting room is always taken, over every way the ties can fall:
 * the least and the most. With no price below zero both are one label a room. With a slide they are not.
 */
export function cheapestFirst(f: Floor): { least: number; most: number } {
  const known = new Map<string, [number, number]>();
  const from = (s: State): [number, number] => {
    const key = s.label.join();
    const seen = known.get(key);
    if (seen) return seen;
    const line = waiting(f, s);
    let range: [number, number] = [0, 0];
    if (line.length) {
      range = [Infinity, -Infinity];
      for (const w of line.filter((x) => x.offer === line[0].offer)) {
        const [least, most] = from(tap(f, s, w.room).state);
        range = [Math.min(range[0], least + 1), Math.max(range[1], most + 1)];
      }
    }
    known.set(key, range);
    return range;
  };
  const [least, most] = from(start(f));
  return { least, most };
}

/** The smallest label a floor ever shows: below zero only if a slide sits too near the door. */
export const lowest = (labels: number[], f: Floor) => Math.min(...f.rooms.map((room) => labels[room]));
