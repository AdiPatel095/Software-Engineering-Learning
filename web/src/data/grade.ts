// Grading a typed answer through the SEL server (core/grading.ts), with the app's own `api()`.

import { gradeWith, type GradeAsk } from '../core/grading.ts';
import { api } from './api.ts';

export const grade = (ask: GradeAsk, alive?: () => boolean) => gradeWith(api, ask, { alive });
