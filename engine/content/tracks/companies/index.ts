import type { Unit } from '../../types.ts';
import { coAmazon } from './01-amazon.ts';
import { coGoogle } from './02-google.ts';
import { coMeta } from './03-meta.ts';
import { coOpenai } from './04-openai.ts';
import { coAnthropic } from './05-anthropic.ts';
import { coSpacex } from './06-spacex.ts';
import { microsoftPlaybook } from './07-microsoft.ts';
import { applePlaybook } from './08-apple.ts';
import { netflixPlaybook } from './09-netflix.ts';
import { stripePlaybook } from './10-stripe.ts';
import { nvidiaPlaybook } from './11-nvidia.ts';
import { otherCompaniesPlaybook } from './12-others.ts';

export const COMPANIES_UNITS: Unit[] = [coAmazon, coGoogle, coMeta, coOpenai, coAnthropic, coSpacex, microsoftPlaybook, applePlaybook, netflixPlaybook, stripePlaybook, nvidiaPlaybook, otherCompaniesPlaybook];
