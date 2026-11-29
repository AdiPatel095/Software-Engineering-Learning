// How dates and amounts are written. Every time the app shows is in America/New_York and says so (EST / EDT).

const ZONE = 'America/New_York';

const day = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric' });
const shortDay = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const weekday = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'short' });

/** "Friday, November 13" */
export const longDay = (ms: number) => day.format(ms);
/** "Nov 13" */
export const briefDay = (ms: number) => shortDay.format(ms);
/** "2:28 PM EST" */
export const timeOfDay = (ms: number) => clock.format(ms);
/** "Nov 13, 2:28 PM EST" */
export const dayAndTime = (ms: number) => `${shortDay.format(ms)}, ${clock.format(ms)}`;
/** "Fri" */
export const weekdayOf = (ms: number) => weekday.format(ms);

/** A `YYYY-MM-DD` day key as "Nov 13". Keys are local days, so noon keeps them on the right date. */
export function dayKeyLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d, 12));
}

export const percent = (x: number) => `${Math.round(x * 100)}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "45 min", "1 h 20 min" */
export function minutes(n: number) {
  const m = Math.round(n);
  return m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
