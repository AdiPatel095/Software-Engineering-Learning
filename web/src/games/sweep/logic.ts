// Reachable: a heap of objects that hold references to each other, and a few roots. An object is alive when
// some chain of references leads to it from a root; everything else is garbage, however many references point
// at it. The player marks what has to be kept, then sweeps the rest.
//
// A heap can be in two areas. When only the young area is collected, the old one is not looked at: instead
// the references that lead from old objects into the young area (the remembered set) stand in as roots.

export type Area = 'young' | 'old';

/** Places are in units of a box 120 wide and 100 high. */
export const WIDE = 120;
/** The diameter of an object in those units. */
export const SIZE = 13;

export type Obj = { id: string; x: number; y: number; area?: Area };
export type Root = { id: string; name: string; x: number; to: string[] };

export type Heap = {
  roots: Root[];
  objects: Obj[];
  /** References between objects: [holder, target]. */
  links: [string, string][];
  /** Only this area is collected: objects elsewhere are neither marked nor swept. */
  collect?: Area;
  /** Where the rod of the remembered set stands, when the heap has two areas. */
  rod?: number;
};

export const areaOf = (heap: Heap, id: string): Area => heap.objects.find((o) => o.id === id)?.area ?? 'young';

/** Is this object part of what is being collected? */
export const inPlay = (heap: Heap, id: string) => !heap.collect || areaOf(heap, id) === heap.collect;

function trace(from: string[], follow: (id: string) => string[]): Set<string> {
  const seen = new Set<string>();
  const stack = [...from];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...follow(id));
  }
  return seen;
}

const targets = (heap: Heap, id: string) => heap.links.filter(([from]) => from === id).map(([, to]) => to);

/** Every object a root can reach, in whatever area. */
export const reachable = (heap: Heap): Set<string> => trace(heap.roots.flatMap((r) => r.to), (id) => targets(heap, id));

/** The remembered set: references from an object that is not being collected to one that is. */
export const remembered = (heap: Heap): [string, string][] => (heap.collect ? heap.links.filter(([from, to]) => !inPlay(heap, from) && inPlay(heap, to)) : []);

/** Where marking starts: what the roots point at, and what the remembered set points at. */
export const starts = (heap: Heap): string[] => [...new Set([...heap.roots.flatMap((r) => r.to), ...remembered(heap).map(([, to]) => to)])].filter((id) => inPlay(heap, id));

/** What has to be kept: everything reached from the starts without leaving the area being collected. */
export const live = (heap: Heap): Set<string> => trace(starts(heap), (id) => targets(heap, id).filter((to) => inPlay(heap, to)));

/** How many references point at an object, from roots and from other objects: what reference counting sees. */
export const incoming = (heap: Heap, id: string) => heap.links.filter(([, to]) => to === id).length + heap.roots.filter((r) => r.to.includes(id)).length;

export type Swept = {
  /** Alive and not marked: swept from under the program. */
  crashed: string[];
  /** Marked and not alive: garbage that was kept. */
  kept: string[];
  freed: string[];
  /** 1 for every mark, and 1 more for every piece of garbage kept. */
  cost: number;
};

/** Sweep everything in play that is not marked. */
export function sweep(heap: Heap, marked: Set<string>): Swept {
  const must = live(heap);
  const ids = heap.objects.map((o) => o.id).filter((id) => inPlay(heap, id));
  const crashed = ids.filter((id) => must.has(id) && !marked.has(id));
  const kept = ids.filter((id) => marked.has(id) && !must.has(id));
  const freed = ids.filter((id) => !marked.has(id));
  return { crashed, kept, freed, cost: ids.filter((id) => marked.has(id)).length + kept.length };
}

/** Where a remembered reference crosses the rod: the height of its bead. */
export function crossing(heap: Heap, from: string, to: string): number {
  const a = heap.objects.find((o) => o.id === from)!;
  const b = heap.objects.find((o) => o.id === to)!;
  return a.y + ((heap.rod! - a.x) / (b.x - a.x)) * (b.y - a.y);
}
