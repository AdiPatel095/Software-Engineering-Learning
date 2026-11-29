// The pieces every screen is built from: beads, rods, presses, a tally that counts by sliding beads, a pick
// (one bead on a rod of choices), a sheet. Styles are in theme.css and kit.css.

import { createElement, Fragment, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from './view.ts';
import { createPortal } from './view.ts';


export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

// ---------- icons: a few line drawings, 24 x 24 ----------

const ICONS = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  next: 'M9.5 5.5 16 12l-6.5 6.5',
  play: 'M8.5 5.5v13l10.5-6.5z',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'M5 12.5l4.5 4.5L19 7',
  again: 'M19 12a7 7 0 1 1-2.05-4.95M19 5v4.5h-4.5',
  sound: 'M4 9.5v5h3.5L12 18V6L7.5 9.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18V6L7.5 9.5H4zM16 9.5l5 5M21 9.5l-5 5',
  gear: 'M4 8h9.5M18.5 8H20M4 16h1.5M10.5 16H20M16 5.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5zM8 13.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5z',
  mic: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM6 11.5a6 6 0 0 0 12 0M12 17.5v3',
  send: 'M5 12h13M12.5 6l6 6-6 6',
  hint: 'M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3.5z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  plus: 'M12 5v14M5 12h14',
  notes: 'M6 4.5h9l3 3v12H6zM9 10.5h6M9 14h6',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 1.25 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={`${size}rem`} height={`${size}rem`} fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

// ---------- bead ----------

type BeadProps = {
  /** Diameter in rem. */
  d?: number;
  /** A value's place on the sunset ramp, 0 (smallest, pale) to 1 (largest, deep). */
  t?: number;
  state?: 'unknown' | 'hot' | 'dim' | 'seat';
  held?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  onClick?: () => void;
  label?: string;
  disabled?: boolean;
};

export function Bead({ d, t, state, held, className, style, children, onClick, label, disabled }: BeadProps) {
  const css = { ...(d !== undefined && { '--d': `${d}rem` }), ...(t !== undefined && { '--t': t }), ...style } as CSSProperties;
  const shared = { className: cx('bead', className), style: css, 'data-t': t !== undefined ? '' : undefined, 'data-state': state, 'data-held': held ? '' : undefined, 'aria-label': label };
  return onClick ? (
    <button type="button" {...shared} onClick={onClick} disabled={disabled}>{children}</button>
  ) : (
    <span {...shared}>{children}</span>
  );
}

// ---------- press ----------

type PressProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'hue' | 'quiet' | 'bare'; size?: 'small'; icon?: IconName };

export function Press({ kind, size, icon, children, className, ...rest }: PressProps) {
  return (
    <button type="button" className={cx('press', className)} data-kind={kind} data-size={size} {...rest}>
      {icon && <Icon name={icon} size={size === 'small' ? 1 : 1.25} />}
      {children}
    </button>
  );
}

// ---------- a number that rolls to its new value ----------

export function Roll({ value, format = (n: number) => String(n), className }: { value: number; format?: (n: number) => string; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const ms = Math.min(600, 180 + 40 * Math.log2(1 + Math.abs(value - start)));
    let frame = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - (1 - k) ** 3;
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className={cx('roll', className)} data-moving={shown !== value ? '' : undefined}>{format(shown)}</span>;
}

// ---------- tally: counting by sliding beads from the right bank to the left ----------

/**
 * A rod of `total` beads, `count` of them slid to the left. Beads past the total (`over`) arrive hot.
 * It is how the app counts anything: beads spent in a game against its par, minutes against the day's goal.
 */
export function Tally({ total, count, over = 0, d = 1.125, className, label, arrive, delay = 0, fills }: { total: number; count: number; over?: number; d?: number; className?: string; label?: string; arrive?: boolean; delay?: number; /** How far along each waiting bead is, 0-1, nearest the gap first. */ fills?: number[] }) {
  // With `arrive`, the rod is first drawn with every bead waiting, so the count rolls in when it appears.
  const [live, setLive] = useState(!arrive);
  useEffect(() => {
    if (live) return;
    const frame = requestAnimationFrame(() => setLive(true));
    return () => cancelAnimationFrame(frame);
  }, [live]);
  const n = total + over;
  const counted = live ? count + over : 0;
  return (
    <div className={cx('tally', className)} style={{ '--n': n, '--d': `${d}rem`, '--delay': `${delay}ms` } as CSSProperties} role="img" aria-label={label}>
      {Array.from({ length: n }, (_, i) => {
        const part = i >= count && i < total ? fills?.[i - count] : undefined;
        return (
          <i
            key={i}
            className="tally__bead"
            data-in={i < counted ? '' : undefined}
            data-over={i >= total ? '' : undefined}
            data-part={part ? '' : undefined}
            style={{ '--i': i, ...(part ? { '--part': part } : null) } as CSSProperties}
          />
        );
      })}
    </div>
  );
}

// ---------- pick: one bead on a rod of choices ----------

export function Pick<T extends string>({ options, value, onChange, vertical, label }: { options: { id: T; label: string; track?: string }[]; value: T; onChange: (id: T) => void; vertical?: boolean; label: string }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div className="pick" data-vertical={vertical ? '' : undefined} role="tablist" aria-label={label} style={{ '--n': options.length, '--i': i } as CSSProperties}>
      <span className="bead pick__bead" aria-hidden />
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} className="pick__seat" data-track={o.track} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- marks: what a level was solved for ----------

export function Marks({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="marks" role="img" aria-label={`${n} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} data-on={i < n ? '' : undefined} />
      ))}
    </span>
  );
}

// ---------- sheet: rises from the bottom on a phone, comes in from the right on a wide window ----------

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="sheet" onClick={onClose}>
      <div className="sheet__panel" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="sheet__head">
          <h2 className="t-title">{title}</h2>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- code ----------

export function Code({ children }: { children: string }) {
  return (
    <pre className="code t-code selectable">
      <code>{children}</code>
    </pre>
  );
}

/** The width and height of an element, kept current. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
