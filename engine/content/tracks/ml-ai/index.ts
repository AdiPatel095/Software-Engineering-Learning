import type { Unit } from '../../types.ts';
import { foundations } from './01-foundations.ts';
import { fitting } from './02-fitting.ts';
import { gradientDescent } from './03-gradient-descent.ts';
import { classification } from './04-classification.ts';
import { generalization } from './05-generalization.ts';
import { evaluation } from './06-evaluation.ts';
import { neuralNetworks } from './07-neural-networks.ts';
import { unsupervised } from './08-unsupervised.ts';
import { languageModels } from './09-language-models.ts';
import { agents } from './10-agents.ts';
import { llmSystems } from './11-llm-systems.ts';
import { ragEvals } from './12-rag-evals.ts';
import { agentsSafety } from './13-agents-safety.ts';

/** Machine learning fundamentals, from first principles to LLM systems, as one SEL track. */
export const ML_UNITS: Unit[] = [foundations, fitting, gradientDescent, classification, generalization, evaluation, neuralNetworks, unsupervised, languageModels, agents, llmSystems, ragEvals, agentsSafety];
