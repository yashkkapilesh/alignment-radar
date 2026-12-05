// TF-IDF vectors and cosine similarity over short answers. Browser-safe, pure functions.
import { CONCEPT_PREFIX } from './text.js';

/** Concept tokens carry the strategic idea, so they count double. */
export const CONCEPT_WEIGHT = 2;

/** @typedef {Map<string, number>} Vec */

/**
 * TF-IDF vectors (L2-normalised) for a set of token lists. Smoothed IDF:
 * idf = ln((1 + N) / (1 + df)) + 1, so a term everyone uses still counts.
 * @param {string[][]} docs
 * @returns {Vec[]}
 */
export function tfidf(docs) {
  const N = docs.length;
  /** @type {Map<string, number>} */
  const df = new Map();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  return docs.map((d) => {
    /** @type {Vec} */
    const v = new Map();
    for (const t of d) v.set(t, (v.get(t) ?? 0) + (t.startsWith(CONCEPT_PREFIX) ? CONCEPT_WEIGHT : 1));
    for (const [t, tf] of v) v.set(t, tf * (Math.log((1 + N) / (1 + (df.get(t) ?? 0))) + 1));
    return normalise(v);
  });
}

/**
 * Scale a vector to unit length (an empty vector stays empty).
 * @param {Vec} v
 * @returns {Vec}
 */
export function normalise(v) {
  let s = 0;
  for (const x of v.values()) s += x * x;
  if (s === 0) return new Map();
  const n = Math.sqrt(s);
  /** @type {Vec} */
  const out = new Map();
  for (const [k, x] of [...v.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) out.set(k, x / n);
  return out;
}

/**
 * Cosine similarity of two unit vectors (0 when either is empty).
 * @param {Vec} a
 * @param {Vec} b
 */
export function cosine(a, b) {
  if (!a.size || !b.size) return 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [k, x] of small) {
    const y = big.get(k);
    if (y !== undefined) dot += x * y;
  }
  return Math.max(0, Math.min(1, dot));
}

/**
 * Unit-length mean of unit vectors.
 * @param {Vec[]} vs
 * @returns {Vec}
 */
export function centroid(vs) {
  /** @type {Vec} */
  const sum = new Map();
  for (const v of vs) for (const [k, x] of v) sum.set(k, (sum.get(k) ?? 0) + x);
  return normalise(sum);
}
