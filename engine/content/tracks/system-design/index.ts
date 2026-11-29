import type { Unit } from '../../types.ts';
import { sdFramework } from './01-framework.ts';
import { sdStorage } from './02-storage.ts';
import { sdBlocks } from './03-building-blocks.ts';
import { sdReliability } from './04-reliability.ts';
import { sdClassics } from './05-classic-designs.ts';
import { sdLld } from './06-low-level-design.ts';

export const SYSTEM_DESIGN_UNITS: Unit[] = [sdFramework, sdStorage, sdBlocks, sdReliability, sdClassics, sdLld];
