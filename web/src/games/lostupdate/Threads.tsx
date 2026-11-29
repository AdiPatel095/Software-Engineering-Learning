// Threads as columns of steps, shared by the concurrency games. Each column is a rod; its steps are long
// beads that wait at the bottom and slide to the top when they run, so the gap between the two groups is
// where the thread is. In play a tap anywhere on a column runs its next step; a game that lets the program
// be edited hands in its own handlers for the steps.

import { createElement, Fragment } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';
import type { ButtonHTMLAttributes, CSSProperties } from '../../ui/view.ts';

import { cx } from '../../ui/kit.tsx';

css('games/lostupdate/threads.css');

export type Pill = {
  /** Stays the same when the program around it is edited, so the step glides to its new place. */
  id: string;
  label: string;
  /** `lock` / `unlock`: taking a lock, giving it back. `seat`: an empty place a step can be put in. */
  kind?: 'lock' | 'unlock' | 'seat';
  /** Runs while the thread holds a lock. */
  inside?: boolean;
  /** Chosen, while the program is being edited. */
  on?: boolean;
};

export type Col = {
  name: string;
  /** A word or two of status under the name: "read 0", "asleep". */
  note?: string;
  pills: Pill[];
  /** How many of its steps have run. */
  done: number;
  /** `idle`: not started yet. `asleep`: its next step cannot run now. `still`: nothing is being run. */
  mood: 'idle' | 'ready' | 'asleep' | 'ended' | 'still';
  /** Stuck for good: part of a deadlock, or leaked. */
  hot?: boolean;
};

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & { 'data-held'?: string; style?: CSSProperties };

export function Threads({ cols, onRun, pillProps, slots, heads = true, className }: {
  cols: Col[];
  /** Play: a tap on a column runs that thread's next step. */
  onRun?: (t: number) => void;
  /** Edit: what a step answers to. Null leaves the step as it is. */
  pillProps?: (t: number, i: number) => PillProps | null;
  /** How many steps a rod must have room for. One more than the longest column, unless given. */
  slots?: number;
  /** False when the board names the threads itself. */
  heads?: boolean;
  className?: string;
}) {
  const most = Math.max(...cols.map((c) => c.pills.length));
  return (
    <div className={cx('thd', className)} style={{ '--cols': cols.length, '--slots': slots ?? most + 1, '--most': most } as CSSProperties}>
      {cols.map((c, t) => {
        const body = (
          <>
            {heads && <span className="thd__name">{c.name}</span>}
            {heads && <span className="thd__note">{c.note ?? ''}</span>}
            <span className="thd__rod">
              {c.pills.map((p, i) => {
                const state = i < c.done ? 'done' : i === c.done && c.mood === 'ready' ? 'next' : i === c.done && c.mood === 'asleep' ? 'asleep' : 'todo';
                // Steps that have run stand at the top of the rod; the rest wait at the bottom.
                const place = { '--i': i < c.done ? i : c.pills.length - i } as CSSProperties;
                const props = pillProps?.(t, i);
                const shared = {
                  className: 'thd__pill',
                  'data-state': state,
                  'data-bank': i < c.done ? 'done' : 'todo',
                  'data-kind': p.kind,
                  'data-inside': p.inside ? '' : undefined,
                  'data-on': p.on ? '' : undefined,
                  'data-step': `${t}:${i}`,
                };
                return props ? (
                  <button key={p.id} type="button" {...shared} {...props} style={{ ...place, ...props.style }}>{p.label}</button>
                ) : (
                  <span key={p.id} {...shared} style={place}>{p.label}</span>
                );
              })}
            </span>
          </>
        );
        const shared = { className: 'thd__col', 'data-mood': c.mood, 'data-hot': c.hot ? '' : undefined };
        return onRun ? (
          <button key={t} type="button" {...shared} onClick={() => onRun(t)} aria-label={`${c.name}: ${c.mood === 'ended' ? 'finished' : c.mood === 'ready' ? `run ${c.pills[c.done]?.label ?? 'its next step'}` : c.mood === 'asleep' ? `asleep at ${c.pills[c.done]?.label ?? 'its next step'}` : 'not started'}`}>{body}</button>
        ) : (
          <div key={t} {...shared}>{body}</div>
        );
      })}
    </div>
  );
}
