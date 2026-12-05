import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const read = (/** @type {string} */ p) => readFileSync(join(ROOT, p), 'utf8');
/** Build a JSON survey from rows of [name, role, goal, priority, metric, risk, notdoing]. */
export function survey(rows, title = '') {
  return JSON.stringify({ survey: { title }, responses: rows.map(([name, role, goal, priority, metric, risk, notdoing]) => ({ name, role, answers: { goal, priority, metric, risk, notdoing } })) });
}
