// The app's own way of drawing screens: components are plain functions that return a description of the DOM
// (`createElement`, which tsc calls for every JSX tag), and `render` keeps the real DOM in step with it. State lives in
// hooks (`useState`, `useRef`, `useEffect`, ...) kept per component instance; a state change re-draws that
// component and what it contains, reusing elements by type and key so CSS transitions keep running.
//
// It is written for this app and does only what the app needs: function components, keyed children,
// context, portals, error boundaries and lazily loaded components. No virtual DOM is kept apart from the
// instances themselves, and nothing here touches the DOM at import time, so pure modules that import a type or
// `lazy` from here still load in Node for the tests.

// ---------- what a component returns ----------

import { stylesReady } from './css.ts';

export type Key = string | number;
export type Child = VNode | string | number | bigint | boolean | null | undefined | readonly Child[];
export type ReactNode = Child;
export type Props = { [k: string]: any; children?: Child };
export type FC<P = any> = (props: P) => Child;
export type ComponentType<P = any> = FC<P>;
export type LazyExoticComponent<C> = C;

const FRAGMENT = Symbol('fragment');
const PORTAL = Symbol('portal');
const PROVIDER = Symbol('provider');
const BOUNDARY = Symbol('boundary');
const TEXT = '#text';

type Special = typeof FRAGMENT | typeof PORTAL | typeof PROVIDER | typeof BOUNDARY;
type VType = string | FC | Special;

export type VNode = { readonly $v: true; type: VType; props: Props; key: Key | null };

/**
 * The JSX factory: tsc turns `<a b={c}>d</a>` into `createElement('a', { b: c }, d)` (tsconfig `jsxFactory`), so
 * every .tsx file imports `createElement`. Its long name keeps it clear of the short names boards use (`h`).
 */
export function createElement(type: any, props: Props | null, ...children: Child[]): VNode {
  const p: Props = { ...(props ?? {}) };
  let key: Key | null = null;
  if (p.key !== undefined && p.key !== null) key = p.key;
  delete p.key;
  if (children.length === 1) p.children = children[0];
  else if (children.length > 1) p.children = children;
  return { $v: true, type, props: p, key };
}

/** `<>...</>`: its children, with no element of its own. */
/** `createElement` under a short name, for plain .ts files that build elements by hand. */
export const h = createElement;

export function Fragment(props: { children?: Child }): Child {
  return props.children;
}
(Fragment as any).$special = FRAGMENT;

const isVNode = (x: unknown): x is VNode => !!x && typeof x === 'object' && (x as VNode).$v === true;

// ---------- instances ----------

type Hook = { [k: string]: any };
type Effect = { inst: Inst; hook: Hook; layout: boolean };

type Inst = {
  kind: 'text' | 'element' | 'component' | 'fragment' | 'portal' | 'provider' | 'boundary' | 'root';
  type: VType;
  key: string;
  props: Props;
  parent: Inst | null;
  children: Inst[];
  /** Text and element: its node. Portal and root: the element its children go into. */
  dom: Node | null;
  svg: boolean;
  depth: number;
  hooks: Hook[];
  dirty: boolean;
  dead: boolean;
  /** Boundary: the error it caught. */
  error?: unknown;
};

let current: Inst | null = null;
let hookIndex = 0;
const dirty = new Set<Inst>();
let scheduled = false;
let rendering = false;
const layoutQueue: Effect[] = [];
const passiveQueue: Effect[] = [];
let passiveScheduled = false;
const mountFocus: HTMLElement[] = [];

function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    flush();
  });
}

const beforeDraw = new Set<() => void>();
/** Runs `fn` before the DOM changes for a re-draw: for measuring where things were (motion.ts). */
export function onBeforeDraw(fn: () => void) {
  beforeDraw.add(fn);
  return () => beforeDraw.delete(fn);
}

/** Draws every component whose state changed, parents first, then runs the effects. */
export function flush() {
  if (rendering) return;
  flushPassive();
  if (!dirty.size && !layoutQueue.length && !passiveQueue.length) return;
  for (const fn of beforeDraw) fn();
  rendering = true;
  try {
    while (dirty.size) {
      const list = [...dirty].sort((a, b) => a.depth - b.depth);
      dirty.clear();
      for (const inst of list) if (inst.dirty && !inst.dead) redraw(inst);
    }
  } finally {
    rendering = false;
  }
  commit();
}

function commit() {
  for (const el of mountFocus.splice(0)) if (el.isConnected) el.focus();
  const layouts = byDepth(layoutQueue.splice(0));
  for (const e of layouts) runEffect(e);
  if (passiveQueue.length && !passiveScheduled) {
    passiveScheduled = true;
    const ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
    const go = () => {
      passiveScheduled = false;
      flushPassive();
      if (dirty.size) flush();
    };
    if (ch) {
      ch.port1.onmessage = go;
      ch.port2.postMessage(null);
    } else setTimeout(go, 0);
  }
  if (dirty.size && !rendering) flush();
}

/** Deepest first, keeping order among equals: a child's effects run before its parent's. */
const byDepth = (list: Effect[]) => list.map((e, i) => [e, i] as const).sort((a, b) => b[0].inst.depth - a[0].inst.depth || a[1] - b[1]).map(([e]) => e);

function flushPassive() {
  const list = byDepth(passiveQueue.splice(0));
  for (const e of list) runEffect(e);
}

function runEffect({ inst, hook }: Effect) {
  if (inst.dead || !hook.pending) return;
  hook.pending = false;
  try {
    if (typeof hook.cleanup === 'function') hook.cleanup();
    const out = hook.fn();
    hook.cleanup = typeof out === 'function' ? out : undefined;
  } catch (e) {
    report(inst, e);
  }
}

// ---------- children: flattening and keys ----------

type Norm = { key: string; vnode: VNode | { $v: true; type: typeof TEXT; props: { value: string }; key: null } };

function normalize(child: Child, prefix: string, out: Norm[]) {
  if (child === null || child === undefined || typeof child === 'boolean') return out;
  if (Array.isArray(child)) {
    child.forEach((c: Child, i: number) => {
      if (Array.isArray(c)) normalize(c, `${prefix}${i}.`, out);
      else if (isVNode(c) && c.key !== null) normalize1(c, `${prefix}k${c.key}`, out);
      else normalize1(c, `${prefix}${i}`, out);
    });
    return out;
  }
  // A lone child keeps its key too: a new key is a new instance (a board keyed by its level and attempt).
  normalize1(child, isVNode(child) && child.key !== null ? `${prefix}k${child.key}` : `${prefix}0`, out);
  return out;
}

function normalize1(child: Child, key: string, out: Norm[]) {
  if (child === null || child === undefined || typeof child === 'boolean') return;
  if (isVNode(child)) out.push({ key, vnode: child });
  else if (Array.isArray(child)) normalize(child, `${key}.`, out);
  else out.push({ key, vnode: { $v: true, type: TEXT, props: { value: String(child) }, key: null } });
}


// ---------- mounting, patching, removing ----------

function make(kind: Inst['kind'], type: VType, key: string, props: Props, parent: Inst | null, svg: boolean): Inst {
  return { kind, type, key, props, parent, children: [], dom: null, svg, depth: parent ? parent.depth + 1 : 0, hooks: [], dirty: false, dead: false };
}

function kindOf(type: VType): Inst['kind'] {
  if (type === TEXT) return 'text';
  if (typeof type === 'string') return 'element';
  const t = typeof type === 'function' ? ((type as any).$special ?? type) : type;
  if (t === FRAGMENT) return 'fragment';
  if (t === PORTAL) return 'portal';
  if (t === PROVIDER) return 'provider';
  if (t === BOUNDARY) return 'boundary';
  return 'component';
}

function mount(n: Norm, parent: Inst): Inst {
  const t = n.vnode.type as VType;
  const kind = kindOf(t);
  const svg = kind === 'element' ? t === 'svg' || (parent.svg && parent.type !== 'foreignObject') : parent.svg;
  const inst = make(kind, t, n.key, n.vnode.props as Props, parent, svg);
  if (kind === 'text') {
    inst.dom = document.createTextNode((n.vnode.props as { value: string }).value);
    return inst;
  }
  if (kind === 'element') {
    const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', t as string) : document.createElement(t as string);
    inst.dom = el;
    const props = n.vnode.props as Props;
    updateProps(el as Element, {}, props, svg);
    (el as any).$props = props;
    children(inst, props.children, el);
    afterChildren(el as Element, props);
    setRef(props.ref, el);
    if (props.autoFocus && el instanceof HTMLElement) mountFocus.push(el);
    return inst;
  }
  if (kind === 'portal') {
    inst.dom = (n.vnode.props as Props).container as Element;
    children(inst, (n.vnode.props as Props).children, inst.dom as Element);
    return inst;
  }
  draw(inst);
  return inst;
}

/** Component-like instances: draw what they render. */
function draw(inst: Inst) {
  if (inst.kind === 'component') {
    const out = callComponent(inst);
    children(inst, out, null);
  } else if (inst.kind === 'boundary') {
    drawBoundary(inst);
  } else {
    children(inst, inst.props.children, null);
  }
}

function callComponent(inst: Inst): Child {
  const prev = current;
  const prevIndex = hookIndex;
  current = inst;
  hookIndex = 0;
  inst.dirty = false;
  dirty.delete(inst);
  try {
    return (inst.type as FC)(inst.props);
  } finally {
    current = prev;
    hookIndex = prevIndex;
  }
}

function drawBoundary(inst: Inst) {
  if (inst.error !== undefined) {
    children(inst, inst.props.fallback(inst.error), null);
    return;
  }
  const layoutMark = layoutQueue.length;
  const passiveMark = passiveQueue.length;
  const focusMark = mountFocus.length;
  try {
    children(inst, inst.props.children, null);
  } catch (e) {
    layoutQueue.length = layoutMark;
    passiveQueue.length = passiveMark;
    mountFocus.length = focusMark;
    console.error(e);
    inst.error = e;
    for (const c of inst.children) remove(c, true);
    inst.children = [];
    children(inst, inst.props.fallback(e), null);
  }
}

function patch(inst: Inst, v: VNode | Norm['vnode']) {
  const props = v.props as Props;
  const old = inst.props;
  inst.props = props;
  switch (inst.kind) {
    case 'text':
      if ((old as { value: string }).value !== (props as { value: string }).value) (inst.dom as Text).nodeValue = (props as { value: string }).value;
      return;
    case 'element': {
      const el = inst.dom as Element;
      if (old.ref !== props.ref) {
        setRef(old.ref, null);
      }
      updateProps(el, old, props, inst.svg);
      (el as any).$props = props;
      children(inst, props.children, el);
      afterChildren(el, props);
      if (old.ref !== props.ref) setRef(props.ref, el);
      return;
    }
    case 'portal':
      if (old.container !== props.container) {
        for (const c of inst.children) remove(c, true);
        inst.children = [];
        inst.dom = props.container;
      }
      children(inst, props.children, inst.dom as Element);
      return;
    case 'boundary':
      if (old.name !== props.name && inst.error !== undefined) {
        inst.error = undefined;
        for (const c of inst.children) remove(c, true);
        inst.children = [];
      }
      drawBoundary(inst);
      return;
    default:
      draw(inst);
  }
}

/** A component re-drawn on its own (its state changed): its nodes go back where they were. */
function redraw(inst: Inst) {
  try {
    if (inst.kind === 'boundary') drawBoundary(inst);
    else draw(inst);
  } catch (e) {
    report(inst, e);
    return;
  }
  const host = hostOf(inst);
  if (host) place(nodesOf(inst), host, nextNodeAfter(inst));
}

/** Hands an error to the nearest boundary above, which shows its fallback. */
function report(inst: Inst, e: unknown) {
  let p: Inst | null = inst.kind === 'boundary' ? inst.parent : inst;
  while (p && p.kind !== 'boundary') p = p.parent;
  if (!p || p.dead) {
    console.error(e);
    return;
  }
  console.error(e);
  p.error = e;
  for (const c of p.children) remove(c, true);
  p.children = [];
  p.dirty = true;
  dirty.add(p);
  schedule();
}

function remove(inst: Inst, detach: boolean) {
  if (inst.dead) return;
  inst.dead = true;
  dirty.delete(inst);
  for (const hook of inst.hooks) {
    if (typeof hook.cleanup === 'function') {
      try {
        hook.cleanup();
      } catch (e) {
        console.error(e);
      }
      hook.cleanup = undefined;
    }
    if (hook.unsubscribe) hook.unsubscribe();
  }
  const owns = inst.kind === 'element' || inst.kind === 'text';
  // An element's nodes leave with it; a portal's children are taken out of the element they were put in.
  for (const c of inst.children) remove(c, inst.kind === 'portal' ? true : detach && !owns);
  if (inst.kind === 'element') setRef(inst.props.ref, null);
  if (owns && detach && inst.dom && inst.dom.parentNode) inst.dom.parentNode.removeChild(inst.dom);
}

/** Matches new children to old by key and type, then puts their nodes in order when `host` is their element. */
function children(inst: Inst, child: Child, host: Node | null) {
  const next = normalize(child, '', []);
  const old = new Map<string, Inst>();
  for (const c of inst.children) old.set(c.key, c);
  const made: Inst[] = [];
  const seen = new Set<string>();
  try {
    for (const n of next) {
      if (seen.has(n.key)) {
        console.warn(`Two children share the key ${n.key}`);
        n.key = `${n.key}~${made.length}`;
      }
      seen.add(n.key);
      const prev = old.get(n.key);
      if (prev && prev.type === n.vnode.type) {
        old.delete(n.key);
        patch(prev, n.vnode);
        made.push(prev);
      } else {
        made.push(mount(n, inst));
      }
    }
  } catch (e) {
    // Keep what was matched or made, so a boundary above can take every node out again.
    const keep = new Set(made);
    inst.children = [...made, ...inst.children.filter((c) => !keep.has(c) && !c.dead)];
    throw e;
  }
  for (const c of old.values()) remove(c, true);
  inst.children = made;
  if (host) place(made.flatMap(nodesOf), host, null);
}

/** The top-level nodes an instance puts in its parent element. */
function nodesOf(inst: Inst): Node[] {
  if (inst.kind === 'text' || inst.kind === 'element') return inst.dom ? [inst.dom] : [];
  if (inst.kind === 'portal') return [];
  return inst.children.flatMap(nodesOf);
}

/** The element an instance's nodes live in. */
function hostOf(inst: Inst): Node | null {
  let p = inst.parent;
  while (p && p.kind !== 'element' && p.kind !== 'portal' && p.kind !== 'root') p = p.parent;
  return p ? p.dom : null;
}

/** The first node after an instance's own, in its element: where its nodes go back before. */
function nextNodeAfter(inst: Inst): Node | null {
  let at: Inst = inst;
  let p = inst.parent;
  while (p) {
    const i = p.children.indexOf(at);
    for (let k = i + 1; k < p.children.length; k++) {
      const nodes = nodesOf(p.children[k]);
      if (nodes.length) return nodes[0];
    }
    if (p.kind === 'element' || p.kind === 'portal' || p.kind === 'root') return null;
    at = p;
    p = p.parent;
  }
  return null;
}

function place(nodes: Node[], host: Node, end: Node | null) {
  let ref = end;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.parentNode !== host || n.nextSibling !== ref) host.insertBefore(n, ref);
    ref = n;
  }
}

// ---------- properties ----------

const UNITLESS = new Set([
  'animationIterationCount', 'aspectRatio', 'borderImageOutset', 'borderImageSlice', 'borderImageWidth', 'boxFlex', 'boxFlexGroup',
  'boxOrdinalGroup', 'columnCount', 'columns', 'flex', 'flexGrow', 'flexPositive', 'flexShrink', 'flexNegative', 'flexOrder',
  'gridArea', 'gridRow', 'gridRowEnd', 'gridRowSpan', 'gridRowStart', 'gridColumn', 'gridColumnEnd', 'gridColumnSpan',
  'gridColumnStart', 'fontWeight', 'lineClamp', 'lineHeight', 'opacity', 'order', 'orphans', 'scale', 'tabSize', 'widows',
  'zIndex', 'zoom', 'fillOpacity', 'floodOpacity', 'stopOpacity', 'strokeDasharray', 'strokeDashoffset', 'strokeMiterlimit',
  'strokeOpacity', 'strokeWidth',
]);

const ALIASES: Record<string, string> = {
  className: 'class',
  htmlFor: 'for',
  tabIndex: 'tabindex',
  readOnly: 'readonly',
  maxLength: 'maxlength',
  minLength: 'minlength',
  autoComplete: 'autocomplete',
  autoCapitalize: 'autocapitalize',
  autoCorrect: 'autocorrect',
  spellCheck: 'spellcheck',
  inputMode: 'inputmode',
  enterKeyHint: 'enterkeyhint',
  rowSpan: 'rowspan',
  colSpan: 'colspan',
  crossOrigin: 'crossorigin',
  dateTime: 'datetime',
  accessKey: 'accesskey',
  contentEditable: 'contenteditable',
  xlinkHref: 'href',
};

/** SVG attributes whose names keep their capitals; every other camelCase name is written with dashes. */
const SVG_CAMEL = new Set([
  'viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform', 'patternUnits', 'patternContentUnits', 'patternTransform',
  'markerWidth', 'markerHeight', 'markerUnits', 'refX', 'refY', 'pathLength', 'textLength', 'lengthAdjust', 'spreadMethod',
  'stdDeviation', 'baseFrequency', 'numOctaves', 'clipPathUnits', 'maskUnits', 'maskContentUnits', 'primitiveUnits', 'filterUnits',
  'startOffset', 'attributeName', 'repeatCount', 'keyTimes', 'keySplines', 'calcMode', 'tableValues', 'edgeMode', 'kernelMatrix',
  'surfaceScale', 'specularExponent', 'xChannelSelector', 'yChannelSelector',
]);

const BOOLEAN = new Set(['disabled', 'checked', 'selected', 'readOnly', 'required', 'multiple', 'hidden', 'open', 'autoPlay', 'controls', 'loop', 'muted', 'noValidate', 'inert', 'reversed']);
const ENUM_BOOL = new Set(['spellCheck', 'draggable', 'contentEditable']);
const SKIP = new Set(['children', 'key', 'ref', 'autoFocus', 'defaultValue', 'defaultChecked', 'dangerouslySetInnerHTML', 'value', 'checked']);

const listeners = new WeakMap<Element, Record<string, (e: Event) => void>>();

function eventName(prop: string, el: Element): string {
  if (prop === 'onDoubleClick') return 'dblclick';
  if (prop === 'onChange') {
    const tag = el.tagName.toLowerCase();
    const type = (el as HTMLInputElement).type;
    if (tag === 'textarea' || (tag === 'input' && type !== 'checkbox' && type !== 'radio' && type !== 'file')) return 'input';
    return 'change';
  }
  return prop.slice(2).toLowerCase();
}

function attrName(prop: string, svg: boolean) {
  if (ALIASES[prop]) return ALIASES[prop];
  if (prop.startsWith('aria-') || prop.startsWith('data-')) return prop;
  if (svg) return SVG_CAMEL.has(prop) ? prop : prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return prop.toLowerCase();
}

function styleValue(name: string, v: unknown) {
  if (v === null || v === undefined || v === false || v === '') return '';
  if (typeof v === 'number' && v !== 0 && !name.startsWith('--') && !UNITLESS.has(name)) return `${v}px`;
  return String(v);
}

const kebab = (name: string) => (name.startsWith('--') ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/^(webkit|moz|ms)-/, '-$1-'));

function setStyle(el: HTMLElement | SVGElement, old: Record<string, unknown> | undefined, next: Record<string, unknown> | undefined) {
  const style = el.style;
  if (old) for (const k of Object.keys(old)) if (!next || !(k in next)) style.removeProperty(kebab(k));
  if (next)
    for (const [k, v] of Object.entries(next)) {
      if (old && Object.is(old[k], v)) continue;
      const value = styleValue(k, v);
      if (value === '') style.removeProperty(kebab(k));
      else style.setProperty(kebab(k), value);
    }
}

function updateProps(el: Element, old: Props, next: Props, svg: boolean) {
  for (const k of Object.keys(old)) if (!(k in next) && !SKIP.has(k)) setProp(el, k, old[k], undefined, svg);
  for (const k of Object.keys(next)) {
    if (SKIP.has(k)) continue;
    if (Object.is(old[k], next[k]) && k !== 'style') continue;
    setProp(el, k, old[k], next[k], svg);
  }
}

function setProp(el: Element, k: string, old: unknown, v: unknown, svg: boolean) {
  if (k === 'style') {
    setStyle(el as HTMLElement, old as Record<string, unknown>, v as Record<string, unknown>);
    return;
  }
  if (k.length > 2 && k.startsWith('on') && k[2] === k[2].toUpperCase()) {
    let table = listeners.get(el);
    if (!table) listeners.set(el, (table = {}));
    const type = eventName(k, el);
    if (typeof v === 'function') {
      if (!table[type]) {
        const handle = (e: Event) => dispatchEvent(el, type, e);
        el.addEventListener(type, handle);
        (table as any)[`$${type}`] = handle;
      }
      table[type] = v as (e: Event) => void;
    } else if (table[type]) {
      el.removeEventListener(type, (table as any)[`$${type}`]);
      delete table[type];
      delete (table as any)[`$${type}`];
    }
    return;
  }
  const name = attrName(k, svg);
  if (v === null || v === undefined) {
    el.removeAttribute(name);
    return;
  }
  if (BOOLEAN.has(k)) {
    if (v) el.setAttribute(name, '');
    else el.removeAttribute(name);
    if (k in el) (el as any)[k] = !!v;
    return;
  }
  if (typeof v === 'boolean') {
    if (name.startsWith('aria-') || name.startsWith('data-') || ENUM_BOOL.has(k)) el.setAttribute(name, String(v));
    else if (v) el.setAttribute(name, '');
    else el.removeAttribute(name);
    return;
  }
  el.setAttribute(name, String(v));
}

/** Controlled values, set once the children (a select's options) exist. */
function afterChildren(el: Element, props: Props) {
  if ('value' in props) {
    const want = props.value === null || props.value === undefined ? '' : String(props.value);
    const input = el as HTMLInputElement;
    if (input.value !== want) input.value = want;
  } else if ('defaultValue' in props && !(el as any).$defaulted) {
    (el as any).$defaulted = true;
    (el as HTMLInputElement).value = String(props.defaultValue ?? '');
  }
  if ('checked' in props) {
    const input = el as HTMLInputElement;
    if (input.checked !== !!props.checked) input.checked = !!props.checked;
  }
}

/** Calls the element's handler, draws what it changed at once, and puts a controlled value back if it was refused. */
function dispatchEvent(el: Element, type: string, e: Event) {
  const fn = listeners.get(el)?.[type];
  if (!fn) return;
  fn(e);
  flush();
  // A controlled field keeps the value its state says, even when the handler refused the change.
  if (type === 'input' || type === 'change') afterChildren(el, (el as any).$props ?? {});
}

function setRef(ref: unknown, value: unknown) {
  if (!ref) return;
  if (typeof ref === 'function') ref(value);
  else (ref as { current: unknown }).current = value;
}

// ---------- hooks ----------

function hook(): Hook {
  const inst = current;
  if (!inst) throw new Error('A hook was called outside a component');
  const i = hookIndex++;
  return (inst.hooks[i] ??= {});
}

function invalidate(inst: Inst) {
  if (inst.dead) return;
  inst.dirty = true;
  dirty.add(inst);
  if (!rendering) schedule();
}

export type SetStateAction<S> = S | ((prev: S) => S);
export type Dispatch<A> = (value: A) => void;

export function useState<S>(initial: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
export function useState<S>(initial?: S | (() => S)): [S, Dispatch<SetStateAction<S>>] {
  const inst = current!;
  const hk = hook();
  if (!('value' in hk)) {
    hk.value = typeof initial === 'function' ? (initial as () => S)() : initial;
    hk.set = (action: SetStateAction<S>) => {
      const next = typeof action === 'function' ? (action as (p: S) => S)(hk.value) : action;
      if (Object.is(next, hk.value)) return;
      hk.value = next;
      invalidate(inst);
    };
  }
  return [hk.value, hk.set];
}

export type RefObject<T> = { current: T };

export function useRef<T>(initial: T): RefObject<T>;
export function useRef<T>(initial: T | null): RefObject<T | null>;
export function useRef<T>(initial: T | undefined): RefObject<T | undefined>;
export function useRef<T = undefined>(): RefObject<T | undefined>;
export function useRef<T>(initial?: T): RefObject<T | undefined> {
  const hk = hook();
  if (!hk.ref) hk.ref = { current: initial };
  return hk.ref;
}

const sameDeps = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined) =>
  !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

export function useMemo<T>(fn: () => T, deps: readonly unknown[]): T {
  const hk = hook();
  if (!('value' in hk) || !sameDeps(hk.deps, deps)) {
    hk.value = fn();
    hk.deps = deps;
  }
  return hk.value;
}

export function useCallback<T extends (...args: any[]) => any>(fn: T, deps: readonly unknown[]): T {
  return useMemo(() => fn, deps);
}

type EffectFn = () => void | (() => void);

function effect(fn: EffectFn, deps: readonly unknown[] | undefined, layout: boolean) {
  const inst = current!;
  const hk = hook();
  if (hk.deps !== undefined && deps !== undefined && sameDeps(hk.deps, deps) && hk.ran) return;
  hk.fn = fn;
  hk.deps = deps;
  hk.ran = true;
  hk.pending = true;
  (layout ? layoutQueue : passiveQueue).push({ inst, hook: hk, layout });
}

export function useEffect(fn: EffectFn, deps?: readonly unknown[]) {
  effect(fn, deps, false);
}

export function useLayoutEffect(fn: EffectFn, deps?: readonly unknown[]) {
  effect(fn, deps, true);
}

let ids = 0;
export function useId(): string {
  const hk = hook();
  return (hk.id ??= `:v${(ids++).toString(36)}:`);
}

/** Re-draws the component whenever `subscribe` reports a change to what `read` returns. */
export function useExternal<T>(subscribe: (onChange: () => void) => () => void, read: () => T): T {
  const inst = current!;
  const hk = hook();
  hk.read = read;
  const value = read();
  hk.last = value;
  if (!hk.unsubscribe) {
    hk.unsubscribe = subscribe(() => {
      if (inst.dead) return;
      const now = hk.read();
      if (!Object.is(now, hk.last)) invalidate(inst);
    });
  }
  return value;
}

// ---------- context ----------

export type Context<T> = { Provider: FC<{ value: T; children?: Child }>; $default: T };

export function createContext<T>(fallback: T): Context<T> {
  const ctx = { $default: fallback } as Context<T>;
  const Provider = ((props: { value: T; children?: Child }) => props.children) as FC<{ value: T; children?: Child }>;
  (Provider as any).$special = PROVIDER;
  (Provider as any).$ctx = ctx;
  ctx.Provider = Provider;
  return ctx;
}

export function useContext<T>(ctx: Context<T>): T {
  let p = current?.parent ?? null;
  while (p) {
    if (p.kind === 'provider' && (p.type as any).$ctx === ctx) return p.props.value as T;
    p = p.parent;
  }
  return ctx.$default;
}

// ---------- portals, boundaries, lazy parts ----------

export function createPortal(children: Child, container: Element): VNode {
  return { $v: true, type: PORTAL, props: { children, container }, key: null };
}

/** Shows `fallback(error)` instead of its children when drawing them throws. A new `name` tries again. */
export function Boundary(props: { name: string; fallback: (error: unknown) => Child; children?: Child }): Child {
  return props.children;
}
(Boundary as any).$special = BOUNDARY;

/** A component loaded when it is first drawn. Until then it draws nothing. */
export function lazy<P>(load: () => Promise<{ default: FC<P> }>): FC<P> {
  let loaded: FC<P> | null = null;
  let failed: unknown;
  let loading: Promise<void> | null = null;
  const waiting = new Set<Inst>();
  const Lazy = (props: P): Child => {
    if (loaded) return createElement(loaded, props as Props);
    if (failed !== undefined) throw failed;
    const inst = current!;
    waiting.add(inst);
    loading ??= load().then(
      async (m) => {
        // Its stylesheets arrive before it is drawn, so it is never seen without them.
        await stylesReady();
        loaded = m.default;
      },
      (e) => {
        failed = e;
      },
    ).then(() => {
      for (const i of waiting) invalidate(i);
      waiting.clear();
    });
    return null;
  };
  return Lazy;
}

/** Nothing to wait for: lazy parts draw nothing until they arrive. */
export function Suspense(props: { fallback?: Child; children?: Child }): Child {
  return props.children;
}

// ---------- the root ----------

/** Draws `child` into `container`, replacing what an earlier call drew there. */
export function render(child: Child, container: Element) {
  let root = (container as any).$root as Inst | undefined;
  if (!root) {
    root = make('root', 'root', 'root', {}, null, false);
    root.dom = container;
    (container as any).$root = root;
  }
  rendering = true;
  try {
    children(root, child, container);
  } finally {
    rendering = false;
  }
  commit();
}

// ---------- types for JSX ----------

export type CSSProperties = { [name: string]: string | number | null | undefined };

type Ev<E, T> = E & { currentTarget: T };
export type MouseEvent<T = Element> = Ev<globalThis.MouseEvent, T>;
export type PointerEvent<T = Element> = Ev<globalThis.PointerEvent, T>;
export type KeyboardEvent<T = Element> = Ev<globalThis.KeyboardEvent, T>;
export type FormEvent<T = Element> = Ev<Event, T>;
export type ChangeEvent<T = Element> = Event & { currentTarget: T; target: T };
export type FocusEvent<T = Element> = globalThis.FocusEvent & { currentTarget: T; target: T };

export type Ref<T> = RefObject<T | null> | RefObject<T> | ((el: T | null) => void);

export interface DOMProps<T> {
  [attr: string]: unknown;
  key?: Key | null;
  ref?: Ref<any>;
  children?: Child;
  className?: string;
  style?: CSSProperties;
  onClick?: (e: MouseEvent<T>) => void;
  onDoubleClick?: (e: MouseEvent<T>) => void;
  onKeyDown?: (e: KeyboardEvent<T>) => void;
  onKeyUp?: (e: KeyboardEvent<T>) => void;
  onChange?: (e: ChangeEvent<T>) => void;
  onInput?: (e: ChangeEvent<T>) => void;
  onSubmit?: (e: FormEvent<T>) => void;
  onBlur?: (e: FocusEvent<T>) => void;
  onFocus?: (e: FocusEvent<T>) => void;
  onPointerDown?: (e: PointerEvent<T>) => void;
  onPointerMove?: (e: PointerEvent<T>) => void;
  onPointerUp?: (e: PointerEvent<T>) => void;
  onPointerCancel?: (e: PointerEvent<T>) => void;
  onPointerEnter?: (e: PointerEvent<T>) => void;
  onPointerLeave?: (e: PointerEvent<T>) => void;
  onLostPointerCapture?: (e: PointerEvent<T>) => void;
  onDragStart?: (e: DragEvent & { currentTarget: T }) => void;
  onContextMenu?: (e: MouseEvent<T>) => void;
}

export type HTMLAttributes<T> = DOMProps<T>;
export type ButtonHTMLAttributes<T> = DOMProps<T>;
export type InputHTMLAttributes<T> = DOMProps<T>;

type HTMLTags = HTMLElementTagNameMap;
type SVGTags = SVGElementTagNameMap;
export type Intrinsics = { [K in keyof HTMLTags]: DOMProps<HTMLTags[K]> } & { [K in Exclude<keyof SVGTags, keyof HTMLTags>]: DOMProps<SVGTags[K]> };
