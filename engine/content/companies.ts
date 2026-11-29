import type { TrackId } from './types.ts';

export type CompanyId = 'amazon' | 'google' | 'meta' | 'microsoft' | 'apple' | 'openai' | 'anthropic' | 'spacex' | 'netflix' | 'stripe' | 'nvidia' | 'other';

export type Company = {
  id: CompanyId;
  name: string;
  /** How much each track counts toward readiness for this company's loop. Sums to 1. */
  weights: Partial<Record<TrackId, number>>;
  /** Unit id of the company's playbook in the companies track, when there is one. */
  playbook?: string;
};

/**
 * Weights reflect what each loop spends its rounds on (see docs/research/company-interviews.md):
 * e.g. Amazon spends a large share of every round on Leadership Principles; AI labs add ML/LLM depth
 * and practical coding; Google weighs coding most heavily.
 */
export const COMPANIES: Company[] = [
  { id: 'amazon', name: 'Amazon', playbook: 'co-amazon', weights: { coding: 0.3, 'system-design': 0.22, behavioral: 0.33, projects: 0.1, fundamentals: 0.05 } },
  { id: 'google', name: 'Google', playbook: 'co-google', weights: { coding: 0.45, 'system-design': 0.22, behavioral: 0.13, fundamentals: 0.12, projects: 0.08 } },
  { id: 'meta', name: 'Meta', playbook: 'co-meta', weights: { coding: 0.45, 'system-design': 0.25, behavioral: 0.18, projects: 0.07, fundamentals: 0.05 } },
  { id: 'microsoft', name: 'Microsoft', playbook: 'co-microsoft', weights: { coding: 0.38, 'system-design': 0.22, behavioral: 0.2, projects: 0.1, fundamentals: 0.1 } },
  { id: 'apple', name: 'Apple', playbook: 'co-apple', weights: { coding: 0.35, 'system-design': 0.2, fundamentals: 0.2, behavioral: 0.13, projects: 0.12 } },
  { id: 'openai', name: 'OpenAI', playbook: 'co-openai', weights: { coding: 0.33, 'system-design': 0.2, projects: 0.17, 'ml-ai': 0.15, behavioral: 0.1, fundamentals: 0.05 } },
  { id: 'anthropic', name: 'Anthropic', playbook: 'co-anthropic', weights: { coding: 0.32, 'system-design': 0.18, behavioral: 0.17, projects: 0.13, 'ml-ai': 0.13, fundamentals: 0.07 } },
  { id: 'spacex', name: 'SpaceX', playbook: 'co-spacex', weights: { coding: 0.3, fundamentals: 0.25, 'system-design': 0.15, projects: 0.18, behavioral: 0.12 } },
  { id: 'netflix', name: 'Netflix', playbook: 'co-netflix', weights: { 'system-design': 0.3, coding: 0.28, behavioral: 0.25, projects: 0.12, fundamentals: 0.05 } },
  { id: 'stripe', name: 'Stripe', playbook: 'co-stripe', weights: { coding: 0.4, 'system-design': 0.22, behavioral: 0.15, projects: 0.13, fundamentals: 0.1 } },
  { id: 'nvidia', name: 'Nvidia', playbook: 'co-nvidia', weights: { coding: 0.33, fundamentals: 0.25, 'system-design': 0.15, 'ml-ai': 0.12, projects: 0.08, behavioral: 0.07 } },
  { id: 'other', name: 'Other', weights: { coding: 0.35, 'system-design': 0.25, behavioral: 0.2, projects: 0.12, fundamentals: 0.08 } },
];

export const companyOf = (id: CompanyId) => COMPANIES.find((c) => c.id === id) ?? COMPANIES[COMPANIES.length - 1];
