import type { Track, TrackId } from './types.ts';

/** Display order of the tracks. */
export const TRACKS: Track[] = [
  { id: 'coding', title: 'Coding & DSA', short: 'Coding', blurb: 'Patterns, data structures and complexity for the coding rounds.' },
  { id: 'system-design', title: 'System Design', short: 'Design', blurb: 'Scaling, storage, consistency and the classic design problems.' },
  { id: 'behavioral', title: 'Behavioral & Stories', short: 'Behavioral', blurb: 'STAR stories from your own work, and how to tell them.' },
  { id: 'companies', title: 'Company Playbooks', short: 'Companies', blurb: 'How each company interviews, what it screens for, and your scripts.' },
  { id: 'projects', title: 'Your Projects', short: 'Projects', blurb: 'Explain and defend what you built: your own projects and your day jobs.' },
  { id: 'fundamentals', title: 'CS Fundamentals', short: 'Fundamentals', blurb: 'Networking, concurrency, databases, OS and language deep-dives.' },
  { id: 'ml-ai', title: 'ML & AI', short: 'ML & AI', blurb: 'Machine learning from first principles, LLMs and AI engineering.' },
];

export const trackOf = (id: TrackId) => TRACKS.find((t) => t.id === id)!;
