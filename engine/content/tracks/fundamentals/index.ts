import type { Unit } from '../../types.ts';
import { osConcurrency } from './01-os-concurrency.ts';
import { networking } from './02-networking.ts';
import { databases } from './03-databases.ts';
import { javaDeepDive } from './04-java.ts';
import { goDeepDive } from './05-go.ts';

export const FUNDAMENTALS_UNITS: Unit[] = [osConcurrency, networking, databases, javaDeepDive, goDeepDive];
