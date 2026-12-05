// Public, browser-safe API.
import { parseInput, mergeSurveys } from './parse.js';
import { analyse } from './analyze.js';
import { redactSurvey } from './redact.js';

export const VERSION = '0.1.0';
export { DEFAULT_QUESTIONS, questionForHeader } from './questions.js';
export { parseInput, parseJson, parseSurveyCsv, parseCsv, mergeSurveys, InputError, LIMITS } from './parse.js';
export { analyse, verdictFor, SAME_VIEW } from './analyze.js';
export { terms, stem, fold, isNonAnswer, buildLexicon } from './text.js';
export { tfidf, cosine, centroid } from './vector.js';
export { cluster } from './cluster.js';
export { redactSurvey, scrub } from './redact.js';
export { FINDING_RULES, FIXES } from './findings.js';

/**
 * Parse one or more inputs and analyse them in one call.
 * @param {{text: string, name?: string}[]} inputs
 * @param {{redact?: boolean, redactNames?: string[], synonyms?: Record<string, string[]>, title?: string}} [opts]
 * @returns {import('./analyze.js').Report}
 */
export function review(inputs, opts = {}) {
  let survey = mergeSurveys(inputs.map((i) => parseInput(i.text, i.name ?? 'input')));
  if (opts.title) survey.title = opts.title;
  if (opts.redact) survey = redactSurvey(survey, { names: opts.redactNames });
  return analyse(survey, { synonyms: opts.synonyms, version: VERSION });
}
