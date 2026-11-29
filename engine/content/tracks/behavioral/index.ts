import type { Unit } from '../../types.ts';
import { craft } from './01-craft.ts';
import { yourStory } from './02-your-story.ts';
import { storyBank } from './03-story-bank.ts';
import { hardQuestions } from './04-hard-questions.ts';

export const BEHAVIORAL_UNITS: Unit[] = [craft, yourStory, storyBank, hardQuestions];
