// Deterministic text normalisation: lowercase, fold punctuation, map synonym phrases to
// concepts, drop stopwords, light stemming. Browser-safe, pure functions.
import { STOPWORDS, NON_ANSWERS } from './lexicon/stopwords.js';
import { CONCEPTS, CONCEPT_LABELS } from './lexicon/synonyms.js';

/** Prefix that marks a concept token (never produced by the word tokenizer). */
export const CONCEPT_PREFIX = '#';

/**
 * Fold an answer to plain lowercase words separated by single spaces.
 * Hyphens, slashes and punctuation become spaces; apostrophes are dropped.
 * @param {string} text
 * @returns {string}
 */
export function fold(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, ' ')
    .replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * True when an answer is empty or a non-answer such as "not sure" or "?".
 * @param {string} text
 */
export function isNonAnswer(text) {
  const raw = String(text ?? '').trim().toLowerCase();
  if (NON_ANSWERS.has(raw)) return true;
  const f = fold(text);
  return f === '' || NON_ANSWERS.has(f);
}

/**
 * A light suffix-stripping stemmer (English). Deterministic and conservative:
 * it only needs to make "integrations" and "integration" meet, not to be linguistically exact.
 * @param {string} w lowercase word
 * @returns {string}
 */
export function stem(w) {
  if (w.length <= 3 || /\d/.test(w)) return w;
  /** @type {[string, string, number][]} suffix, replacement, minimum stem length left */
  const rules = [
    ['ational', 'ate', 3], ['ization', 'ize', 3], ['isation', 'ize', 3], ['fulness', 'ful', 3], ['iveness', 'ive', 3],
    ['ousness', 'ous', 3], ['ations', 'ate', 3], ['ation', 'ate', 3], ['ments', '', 4], ['ment', '', 4], ['ness', '', 4],
    ['ings', '', 3], ['ing', '', 3], ['edly', '', 3], ['ies', 'y', 2], ['ied', 'y', 2], ['ed', '', 3], ['ers', 'er', 3],
    ['sses', 'ss', 2], ['ches', 'ch', 2], ['shes', 'sh', 2], ['xes', 'x', 2], ['ss', 'ss', 2], ['us', 'us', 2], ['is', 'is', 2], ['s', '', 3],
  ];
  for (const [suf, rep, min] of rules) {
    if (w.endsWith(suf) && w.length - suf.length >= min) {
      let s = w.slice(0, w.length - suf.length) + rep;
      // "shipping" -> "shipp" -> "ship"
      if ((suf === 'ing' || suf === 'ed' || suf === 'ings') && /([b-df-hj-np-tv-z])\1$/.test(s) && !/(ll|ss|zz)$/.test(s)) s = s.slice(0, -1);
      return s;
    }
  }
  return w;
}

/**
 * @typedef {{
 *   phrases: Map<string, string>,
 *   stems: Map<string, string>,
 *   maxWords: number,
 *   labels: Record<string, string>,
 * }} Lexicon
 */

/**
 * Build a lexicon from concept groups (bundled plus user-supplied).
 * @param {Record<string, string[]>} [extra] user groups, e.g. {"retention": ["logo churn"]}
 * @returns {Lexicon}
 */
export function buildLexicon(extra = {}) {
  /** @type {Map<string, string>} */
  const phrases = new Map();
  /** @type {Map<string, string>} */
  const stems = new Map();
  /** @type {Record<string, string>} */
  const labels = { ...CONCEPT_LABELS };
  let maxWords = 1;
  const add = (/** @type {string} */ concept, /** @type {string[]} */ list) => {
    for (const p of list) {
      const f = fold(p);
      if (!f || phrases.has(f)) continue;
      phrases.set(f, concept);
      const n = f.split(' ').length;
      if (n > maxWords) maxWords = n;
      if (n === 1 && !stems.has(stem(f))) stems.set(stem(f), concept);
    }
  };
  // User groups first so they can claim phrases from the bundled list.
  for (const [concept, list] of Object.entries(extra)) {
    const key = fold(concept).replace(/ /g, '-');
    if (!key || !Array.isArray(list)) continue;
    if (!labels[key]) labels[key] = String(concept).slice(0, 40);
    add(key, [concept, ...list.map(String)]);
  }
  for (const [concept, list] of Object.entries(CONCEPTS)) add(concept, list);
  return { phrases, stems, maxWords: Math.min(maxWords, 6), labels };
}

/** The bundled lexicon, built once. */
export const DEFAULT_LEXICON = buildLexicon();

/**
 * @typedef {{token: string, surface: string}} Term
 */

/**
 * Turn an answer into weighted terms: concept tokens ("#retention") and word stems.
 * Returns each term with the surface form that produced it (for readable labels).
 * @param {string} text
 * @param {Lexicon} [lex]
 * @returns {Term[]}
 */
export function terms(text, lex = DEFAULT_LEXICON) {
  const words = fold(text).split(' ').filter(Boolean);
  /** @type {Term[]} */
  const out = [];
  let i = 0;
  while (i < words.length) {
    let matched = false;
    for (let n = Math.min(lex.maxWords, words.length - i); n >= 1; n--) {
      const phrase = words.slice(i, i + n).join(' ');
      const c = lex.phrases.get(phrase);
      if (c) {
        out.push({ token: CONCEPT_PREFIX + c, surface: lex.labels[c] ?? c });
        i += n;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const w = words[i++];
    if (STOPWORDS.has(w) || w.length < 2 || /^\d+(\.\d+)?$/.test(w) || /^\d+[a-z]{0,2}$/.test(w)) continue;
    const s = stem(w);
    const c = lex.stems.get(s);
    if (c) out.push({ token: CONCEPT_PREFIX + c, surface: lex.labels[c] ?? c });
    else if (!STOPWORDS.has(s)) out.push({ token: s, surface: w });
  }
  return out;
}
