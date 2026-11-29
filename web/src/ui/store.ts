// A store of shared state that components read through a hook: `const useThing = create((set, get) => ({...}))`,
// then `useThing((s) => s.part)` in a component re-draws it when that part changes. `getState`, `setState` and
// `subscribe` work outside components. Setting merges into a new object, so a selector that returns the whole
// state sees every change.

import { useExternal } from './view.ts';

type SetState<S> = (partial: Partial<S> | ((s: S) => Partial<S>), replace?: boolean) => void;

export type Store<S> = {
  <U = S>(select?: (s: S) => U): U;
  getState: () => S;
  setState: SetState<S>;
  subscribe: (listener: (s: S, prev: S) => void) => () => void;
};

export function create<S>(init: (set: SetState<S>, get: () => S) => S): Store<S> {
  let state: S;
  const listeners = new Set<(s: S, prev: S) => void>();
  const setState: SetState<S> = (partial, replace) => {
    const next = typeof partial === 'function' ? (partial as (s: S) => Partial<S>)(state) : partial;
    if (Object.is(next, state)) return;
    const prev = state;
    state = replace ? (next as S) : Object.assign({}, state, next);
    for (const l of [...listeners]) l(state, prev);
  };
  const getState = () => state;
  const subscribe = (l: (s: S, prev: S) => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  state = init(setState, getState);
  const use = (<U = S>(select?: (s: S) => U): U =>
    useExternal(
      (onChange) => subscribe(onChange),
      () => (select ? select(state) : (state as unknown as U)),
    )) as Store<S>;
  use.getState = getState;
  use.setState = setState;
  use.subscribe = subscribe;
  return use;
}
