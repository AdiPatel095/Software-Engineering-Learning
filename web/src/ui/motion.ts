// Layout motion: an element that moves because the layout changed glides from where it was, on a spring.
// `useGlide(ref, id?)`: with an `id`, an element that leaves and another with the same id that arrives in the
// same draw count as one, so a bead taken from one place and put in another flies between them.
// Positions are measured just before every draw (view.ts `onBeforeDraw`) and again just after.

import { h, onBeforeDraw, useLayoutEffect, useRef, type Child, type RefObject } from './view.ts';

export type Spring = { stiffness: number; damping: number; mass?: number };

type Box = { x: number; y: number };
const live = new Map<Element, { id?: string }>();
const before = new Map<Element, Box>();
const departed = new Map<string, { box: Box; at: number }>();
let hooked = false;

function measure(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top };
}

function hook() {
  if (hooked) return;
  hooked = true;
  onBeforeDraw(() => {
    before.clear();
    for (const el of live.keys()) if (el.isConnected) before.set(el, measure(el));
  });
}

/** The spring as keyframes of how far is left to go, 1 to 0, a frame apart. */
function curve({ stiffness, damping, mass = 1 }: Spring): number[] {
  const out: number[] = [];
  let x = 1;
  let v = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 240; i++) {
    out.push(x);
    // Several small steps per frame keep the integration stable for stiff springs.
    for (let k = 0; k < 8; k++) {
      const a = (-stiffness * x - damping * v) / mass;
      v += (a * dt) / 8;
      x += (v * dt) / 8;
    }
    if (Math.abs(x) < 0.0015 && Math.abs(v) < 0.02) break;
  }
  out.push(0);
  return out;
}

const curves = new Map<string, number[]>();
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function glide(el: Element, from: Box, spring: Spring) {
  const to = measure(el);
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
  if (still() || typeof (el as HTMLElement).animate !== 'function') return;
  const key = `${spring.stiffness}/${spring.damping}/${spring.mass ?? 1}`;
  let c = curves.get(key);
  if (!c) curves.set(key, (c = curve(spring)));
  const frames = c.map((k) => ({ transform: `translate(${dx * k}px, ${dy * k}px)` }));
  (el as HTMLElement).animate(frames, { duration: (c.length - 1) * (1000 / 60), easing: 'linear', composite: 'add' });
}

/** Makes the element in `ref` glide to wherever a draw puts it. */
export function useGlide(ref: RefObject<HTMLElement | null>, spring: Spring, id?: string) {
  hook();
  const was = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (was.current !== el) {
      // Just arrived: from where the element with the same id left, if one left a moment ago.
      was.current = el;
      live.set(el, { id });
      const gone = id ? departed.get(id) : undefined;
      if (gone && performance.now() - gone.at < 1000) glide(el, gone.box, spring);
      if (id) departed.delete(id);
    } else {
      const from = before.get(el);
      if (from) glide(el, from, spring);
    }
  });
  useLayoutEffect(
    () => () => {
      const el = was.current;
      if (!el) return;
      live.delete(el);
      const box = before.get(el);
      if (id && box) departed.set(id, { box, at: performance.now() });
    },
    [],
  );
}

/** A `div` or `span` that glides to its new place after every draw (`id`: across places, see `useGlide`). */
export function Glide({ as = 'div', id, spring, children, ...rest }: { as?: 'div' | 'span'; id?: string; spring: Spring; children?: Child; [attr: string]: unknown }): Child {
  const ref = useRef<HTMLElement | null>(null);
  useGlide(ref, spring, id);
  return h(as, { ...rest, ref }, children);
}
