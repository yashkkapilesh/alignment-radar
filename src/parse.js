// Input parsing: survey JSON (full survey, single web-form response, or a list) and CSV
// exports (Google Forms, Typeform, Microsoft Forms, spreadsheets). Browser-safe.
import { DEFAULT_QUESTIONS, NAME_HEADER, ROLE_HEADER, IGNORED_HEADER, questionForHeader } from './questions.js';

/** Hard caps so a hostile file cannot make the analysis explode. */
export const LIMITS = { chars: 2_000_000, respondents: 400, answerChars: 1_000, questions: 8, minQuestions: 3 };

/**
 * @typedef {{name: string, role: string, answers: Record<string, string>}} Response
 * @typedef {{title: string, date: string, questions: import('./questions.js').Question[], responses: Response[], sources: string[], warnings: string[]}} Survey
 */

export class InputError extends Error {}

/**
 * RFC 4180 CSV parser: quoted fields, escaped quotes, newlines inside quotes, BOM, CRLF.
 * Also accepts semicolon- or tab-separated files (detected from the header line).
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
  const src = String(text).replace(/^﻿/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const counts = [',', ';', '\t'].map((d) => [d, firstLine.split(d).length]);
  const delim = /** @type {string} */ (counts.sort((a, b) => Number(b[1]) - Number(a[1]))[0][0]);
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/**
 * Clean one answer: trim, collapse whitespace, strip control characters, cap length.
 * @param {unknown} v
 */
function cleanAnswer(v) {
  return String(v ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.answerChars);
}

/**
 * Validate custom questions (3 to 8, unique ids).
 * @param {unknown} qs
 * @returns {import('./questions.js').Question[]}
 */
export function normaliseQuestions(qs) {
  if (!Array.isArray(qs) || !qs.length) return DEFAULT_QUESTIONS;
  if (qs.length < LIMITS.minQuestions || qs.length > LIMITS.questions) {
    throw new InputError(`A survey needs ${LIMITS.minQuestions} to ${LIMITS.questions} questions (got ${qs.length}).`);
  }
  const seen = new Set();
  return qs.map((q, i) => {
    const std = DEFAULT_QUESTIONS.find((d) => d.id === (typeof q === 'string' ? q : q?.id));
    if (typeof q === 'string') {
      if (std) return std;
      throw new InputError(`Unknown question id "${q}". Use an object {id, label, short} for custom questions.`);
    }
    const id = String(q?.id ?? `q${i + 1}`).replace(/[^\w-]/g, '').slice(0, 32) || `q${i + 1}`;
    if (seen.has(id)) throw new InputError(`Duplicate question id "${id}".`);
    seen.add(id);
    const label = cleanAnswer(q?.label ?? std?.label ?? id).slice(0, 160);
    const short = cleanAnswer(q?.short ?? std?.short ?? label).slice(0, 24);
    return { id, label, short, phrase: cleanAnswer(q?.phrase ?? std?.phrase ?? short.toLowerCase()).slice(0, 48), hint: std?.hint, match: std?.match };
  });
}

/**
 * Read one response object from JSON (several shapes are accepted).
 * @param {any} r
 * @param {import('./questions.js').Question[]} questions
 * @param {number} n position, for the fallback name
 * @returns {Response}
 */
function responseFromJson(r, questions, n) {
  if (!r || typeof r !== 'object') throw new InputError(`Response ${n} is not an object.`);
  const src = r.answers && typeof r.answers === 'object' ? r.answers : r;
  /** @type {Record<string, string>} */
  const answers = {};
  for (const q of questions) {
    let v = src[q.id];
    if (v === undefined && q.id === 'notdoing') v = src.not_doing ?? src['not-doing'] ?? src.notDoing;
    if (v === undefined) {
      const key = Object.keys(src).find((k) => questionForHeader(k, questions) === q.id);
      if (key) v = src[key];
    }
    answers[q.id] = cleanAnswer(Array.isArray(v) ? v.join('; ') : v);
  }
  return { name: cleanAnswer(r.name ?? r.respondent ?? '').slice(0, 60) || `Respondent ${n}`, role: cleanAnswer(r.role ?? r.team ?? '').slice(0, 60), answers };
}

/**
 * Parse survey JSON. Accepted shapes:
 *  - {survey: {title, date, questions}, responses: [...]}  (a full survey)
 *  - {title, questions, responses: [...]}                    (flat)
 *  - {alignmentRadar: 1, survey: "title", name, role, answers} (one web-form response)
 *  - [ {name, role, answers}, ... ]                           (a list)
 * @param {string} text
 * @param {string} [source]
 * @returns {Survey}
 */
export function parseJson(text, source = 'input.json') {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new InputError(`${source}: not valid JSON (${/** @type {Error} */ (e).message}).`);
  }
  const meta = data && !Array.isArray(data) && typeof data.survey === 'object' && data.survey ? data.survey : data ?? {};
  const questions = normaliseQuestions(Array.isArray(data) ? undefined : meta.questions ?? data.questions);
  /** @type {any[]} */
  let list;
  if (Array.isArray(data)) list = data;
  else if (Array.isArray(data.responses)) list = data.responses;
  else if (data.answers) list = [data];
  else throw new InputError(`${source}: no "responses" list or "answers" object found.`);
  const title = cleanAnswer(Array.isArray(data) ? '' : (typeof data.survey === 'string' ? data.survey : meta.title) ?? '').slice(0, 120);
  const date = cleanAnswer(Array.isArray(data) ? '' : meta.date ?? data.date ?? '').slice(0, 40);
  return { title, date, questions, responses: list.map((r, i) => responseFromJson(r, questions, i + 1)), sources: [source], warnings: [] };
}

/**
 * Parse a CSV export: one row per respondent, one column per question.
 * @param {string} text
 * @param {string} [source]
 * @param {{questions?: import('./questions.js').Question[], title?: string}} [opts]
 * @returns {Survey}
 */
export function parseSurveyCsv(text, source = 'input.csv', opts = {}) {
  const questions = opts.questions ?? DEFAULT_QUESTIONS;
  const rows = parseCsv(text);
  if (rows.length < 2) throw new InputError(`${source}: needs a header row and at least one response.`);
  const header = rows[0].map((h) => h.trim());
  /** @type {Record<string, number>} */
  const col = {};
  let nameCol = -1;
  let roleCol = -1;
  /** @type {string[]} */
  const warnings = [];
  header.forEach((h, i) => {
    if (nameCol < 0 && NAME_HEADER.test(h)) nameCol = i;
    else if (roleCol < 0 && ROLE_HEADER.test(h)) roleCol = i;
    else if (IGNORED_HEADER.test(h)) return;
    else {
      const q = questionForHeader(h, questions);
      if (q && col[q] === undefined) col[q] = i;
      else if (h) warnings.push(`Ignored column "${h.slice(0, 60)}".`);
    }
  });
  const found = Object.keys(col).length;
  if (found < LIMITS.minQuestions) {
    throw new InputError(`${source}: matched ${found} of ${questions.length} questions in the header. Name columns goal, priority, metric, risk, notdoing (or use the question wording).`);
  }
  for (const q of questions) if (col[q.id] === undefined) warnings.push(`No column for "${q.short}"; every answer counts as blank.`);
  const responses = rows.slice(1).map((r, i) => {
    /** @type {Record<string, string>} */
    const answers = {};
    for (const q of questions) answers[q.id] = col[q.id] === undefined ? '' : cleanAnswer(r[col[q.id]]);
    return { name: (nameCol >= 0 ? cleanAnswer(r[nameCol]).slice(0, 60) : '') || `Respondent ${i + 1}`, role: roleCol >= 0 ? cleanAnswer(r[roleCol]).slice(0, 60) : '', answers };
  });
  return { title: opts.title ?? '', date: '', questions, responses, sources: [source], warnings };
}

/**
 * Parse any supported input by sniffing its content.
 * @param {string} text
 * @param {string} [source]
 * @returns {Survey}
 */
export function parseInput(text, source = 'input') {
  if (typeof text !== 'string') throw new InputError(`${source}: expected text.`);
  if (text.length > LIMITS.chars) throw new InputError(`${source}: ${text.length} characters; the limit is ${LIMITS.chars}.`);
  const t = text.replace(/^﻿/, '').trimStart();
  return t.startsWith('{') || t.startsWith('[') ? parseJson(t, source) : parseSurveyCsv(t, source);
}

/**
 * Merge several parsed inputs (for example one JSON file per respondent from the web form).
 * Questions come from the first input; later inputs must use the same question ids.
 * @param {Survey[]} surveys
 * @returns {Survey}
 */
export function mergeSurveys(surveys) {
  if (!surveys.length) throw new InputError('No input.');
  const [first] = surveys;
  const ids = first.questions.map((q) => q.id).join(',');
  /** @type {Response[]} */
  const responses = [];
  const warnings = [...first.warnings];
  for (const s of surveys) {
    if (s.questions.map((q) => q.id).join(',') !== ids) throw new InputError(`${s.sources[0]} uses different questions from ${first.sources[0]}.`);
    responses.push(...s.responses);
    if (s !== first) warnings.push(...s.warnings);
  }
  if (responses.length > LIMITS.respondents) throw new InputError(`${responses.length} responses; the limit is ${LIMITS.respondents}.`);
  // Disambiguate repeated names ("Alex", "Alex (2)").
  /** @type {Map<string, number>} */
  const seen = new Map();
  for (const r of responses) {
    const k = r.name.toLowerCase();
    const c = (seen.get(k) ?? 0) + 1;
    seen.set(k, c);
    if (c > 1) r.name = `${r.name} (${c})`;
  }
  return {
    title: surveys.map((s) => s.title).find(Boolean) ?? '',
    date: surveys.map((s) => s.date).find(Boolean) ?? '',
    questions: first.questions,
    responses,
    sources: surveys.flatMap((s) => s.sources),
    warnings,
  };
}
