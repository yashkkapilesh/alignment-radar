// The alignment engine. Pure and deterministic: the same answers always give the same numbers.
//
// Per question: answers -> terms (synonyms, stopwords, stems) -> TF-IDF vectors -> pairwise
// cosine similarity -> average-linkage clusters ("camps"). The largest camp with at least two
// people is the consensus. Aligned = share of all respondents in that camp. Each person's
// distance from consensus = 1 - cosine(their answer, the consensus centroid); blanks are 1.
import { terms, isNonAnswer, buildLexicon, DEFAULT_LEXICON, CONCEPT_PREFIX } from './text.js';
import { tfidf, cosine, centroid } from './vector.js';
import { cluster, cohesion } from './cluster.js';
import { FINDING_RULES } from './findings.js';

/** Two answers belong to the same camp when their average similarity is at least this. */
export const SAME_VIEW = 0.25;

/**
 * @typedef {{
 *   label: string, size: number, share: number, members: number[], terms: string[], quote: string, quoteBy: number
 * }} Camp
 * @typedef {{
 *   id: string, label: string, short: string, phrase: string,
 *   aligned: number, alignedCount: number, cohesion: number, answered: number, blank: number,
 *   camps: Camp[], consensus: string, split: boolean, noConsensus: boolean
 * }} QuestionResult
 * @typedef {{
 *   name: string, role: string, answers: Record<string, string>,
 *   distance: number[], withMajority: boolean[], blank: boolean[], camp: number[],
 *   meanDistance: number, alignedCount: number, outlier: boolean
 * }} PersonResult
 * @typedef {{kind: string, severity: 'high'|'medium'|'low'|'good', question?: string, people?: number[], title: string, detail: string, fix: string}} Finding
 * @typedef {{
 *   tool: string, version: string, title: string, date: string, sources: string[], warnings: string[],
 *   n: number, questions: QuestionResult[], people: PersonResult[],
 *   overall: number, verdict: string, headline: string, lede: string,
 *   lowest: string, highest: string, splits: number, outliers: number,
 *   pairs: {matrix: number[][], shared: number[][], closest: [number, number, number]|null, furthest: [number, number, number]|null},
 *   findings: Finding[], commentary?: string
 * }} Report
 */

/**
 * Verdict for an overall alignment share.
 * @param {number} overall 0..1
 */
export function verdictFor(overall) {
  if (overall >= 0.75) return 'Aligned';
  if (overall >= 0.55) return 'Mostly aligned';
  if (overall >= 0.35) return 'Split';
  return 'Not aligned';
}

/** @param {number} x */
const pct = (x) => Math.round(x * 100);
/** @param {number} x */
const r3 = (x) => Math.round(x * 1000) / 1000;

/**
 * Readable label for a camp: its strongest two or three terms.
 * @param {import('./vector.js').Vec[]} vecs
 * @param {Map<string, Map<string, number>>} surfaces token -> surface -> count
 * @param {Record<string, string>} labels
 */
function campLabel(vecs, surfaces, labels) {
  /** @type {Map<string, number>} */
  const sum = new Map();
  for (const v of vecs) for (const [k, x] of v) sum.set(k, (sum.get(k) ?? 0) + x);
  const ranked = [...sum.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  // The strongest term always; a second only when it is nearly as strong and reads differently.
  const top = ranked.slice(0, 1);
  if (ranked[1] && ranked[1][1] >= 0.6 * ranked[0][1]) top.push(ranked[1]);
  /** @type {string[]} */
  const words = [];
  for (const [k] of top) {
    let w = k;
    if (k.startsWith(CONCEPT_PREFIX)) w = labels[k.slice(1)] ?? k.slice(1);
    else {
      const s = surfaces.get(k);
      if (s) w = [...s.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
    }
    if (!words.some((x) => x.toLowerCase().includes(w.toLowerCase()) || w.toLowerCase().includes(x.toLowerCase()))) words.push(w);
  }
  return { label: words.join(', '), terms: top.map(([k]) => k) };
}

/**
 * Analyse one question.
 * @param {import('./parse.js').Survey} survey
 * @param {import('./questions.js').Question} q
 * @param {import('./text.js').Lexicon} lex
 */
function analyseQuestion(survey, q, lex) {
  const n = survey.responses.length;
  const raw = survey.responses.map((r) => r.answers[q.id] ?? '');
  /** @type {Map<string, Map<string, number>>} */
  const surfaces = new Map();
  const termLists = raw.map((a) => {
    if (isNonAnswer(a)) return null;
    const ts = terms(a, lex);
    for (const t of ts) {
      const m = surfaces.get(t.token) ?? new Map();
      m.set(t.surface, (m.get(t.surface) ?? 0) + 1);
      surfaces.set(t.token, m);
    }
    return ts.length ? ts.map((t) => t.token) : null;
  });
  const answered = termLists.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
  const vecs = tfidf(answered.map((i) => /** @type {string[]} */ (termLists[i])));
  const sim = answered.map((_, a) => answered.map((__, b) => (a === b ? 1 : cosine(vecs[a], vecs[b]))));
  const groups = cluster(sim, SAME_VIEW);

  // Pick the consensus camp: largest; on a tie, the more cohesive; then the earliest.
  const ranked = [...groups].sort((a, b) => b.length - a.length || cohesion(sim, b) - cohesion(sim, a) || a[0] - b[0]);
  const majority = ranked.length && ranked[0].length >= 2 ? ranked[0] : null;
  const consensusVec = centroid((majority ?? answered.map((_, k) => k)).map((k) => vecs[k]));

  /** @type {Camp[]} */
  const camps = ranked.map((g) => {
    const members = g.map((k) => answered[k]);
    const gv = g.map((k) => vecs[k]);
    const c = centroid(gv);
    let best = g[0];
    let bestSim = -1;
    for (const k of g) {
      const s = cosine(vecs[k], c);
      if (s > bestSim + 1e-12) {
        best = k;
        bestSim = s;
      }
    }
    const { label, terms: ts } = campLabel(gv, surfaces, lex.labels);
    return { label, size: g.length, share: r3(g.length / n), members, terms: ts, quote: raw[answered[best]], quoteBy: answered[best] };
  });

  const distance = raw.map(() => 1);
  const camp = raw.map(() => -1);
  answered.forEach((idx, k) => {
    distance[idx] = r3(1 - cosine(vecs[k], consensusVec));
  });
  camps.forEach((c, ci) => c.members.forEach((m) => (camp[m] = ci)));

  const alignedCount = majority ? majority.length : 0;
  const second = camps[1];
  const split = Boolean(majority && second && second.size >= Math.max(2, Math.ceil(0.25 * n)));
  /** @type {QuestionResult} */
  const result = {
    id: q.id,
    label: q.label,
    short: q.short,
    phrase: q.phrase,
    aligned: r3(alignedCount / n),
    alignedCount,
    cohesion: r3(answered.length ? cohesion(sim, answered.map((_, k) => k)) : 0),
    answered: answered.length,
    blank: n - answered.length,
    camps,
    consensus: majority ? camps[0].label : '',
    split,
    noConsensus: !majority,
  };
  return { result, distance, camp, sim, answered, vecs };
}

/**
 * Run the full analysis.
 * @param {import('./parse.js').Survey} survey
 * @param {{synonyms?: Record<string, string[]>, version?: string}} [opts]
 * @returns {Report}
 */
export function analyse(survey, opts = {}) {
  const n = survey.responses.length;
  if (n < 2) throw new Error(`Alignment needs at least 2 respondents (got ${n}).`);
  const lex = opts.synonyms && Object.keys(opts.synonyms).length ? buildLexicon(opts.synonyms) : DEFAULT_LEXICON;
  const per = survey.questions.map((q) => analyseQuestion(survey, q, lex));
  const Q = per.length;

  /** @type {PersonResult[]} */
  const people = survey.responses.map((r, i) => {
    const distance = per.map((p) => p.distance[i]);
    const camp = per.map((p) => p.camp[i]);
    const withMajority = per.map((p) => !p.result.noConsensus && p.camp[i] === 0);
    const blank = per.map((p) => !p.answered.includes(i));
    const meanDistance = r3(distance.reduce((a, b) => a + b, 0) / Q);
    return { name: r.name, role: r.role, answers: { ...r.answers }, distance, withMajority, blank, camp, meanDistance, alignedCount: withMajority.filter(Boolean).length, outlier: false };
  });
  for (const p of people) p.outlier = p.alignedCount <= Math.floor(Q * 0.4) && p.meanDistance >= 0.55;

  // Pairwise: mean answer similarity across questions, and questions where both share a camp.
  const matrix = people.map(() => people.map(() => 0));
  const shared = people.map(() => people.map(() => 0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1;
        shared[i][j] = Q;
        continue;
      }
      let s = 0;
      let c = 0;
      for (const p of per) {
        const a = p.answered.indexOf(i);
        const b = p.answered.indexOf(j);
        if (a >= 0 && b >= 0) s += p.sim[a][b];
        if (p.camp[i] >= 0 && p.camp[i] === p.camp[j]) c++;
      }
      matrix[i][j] = r3(s / Q);
      shared[i][j] = c;
    }
  }
  /** @type {[number, number, number]|null} */
  let closest = null;
  /** @type {[number, number, number]|null} */
  let furthest = null;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const v = matrix[i][j];
      if (!closest || v > closest[2] + 1e-9) closest = [i, j, v];
      if (!furthest || v < furthest[2] - 1e-9) furthest = [i, j, v];
    }
  }

  const questions = per.map((p) => p.result);
  const overall = r3(questions.reduce((a, q) => a + q.aligned, 0) / Q);
  const byAligned = [...questions].sort((a, b) => a.aligned - b.aligned || a.cohesion - b.cohesion);
  const lowest = byAligned[0];
  const highest = [...questions].sort((a, b) => b.aligned - a.aligned || b.cohesion - a.cohesion)[0];

  /** @type {Report} */
  const report = {
    tool: 'alignment-radar',
    version: opts.version ?? '0.1.0',
    title: survey.title,
    date: survey.date,
    sources: survey.sources,
    warnings: survey.warnings,
    n,
    questions,
    people,
    overall,
    verdict: verdictFor(overall),
    headline: '',
    lede: '',
    lowest: lowest.id,
    highest: highest.id,
    splits: questions.filter((q) => q.split).length,
    outliers: people.filter((p) => p.outlier).length,
    pairs: { matrix, shared, closest, furthest },
    findings: [],
  };
  report.headline = headlineFor(report);
  report.lede = ledeFor(report);
  report.findings = FINDING_RULES.flatMap((rule) => rule(report));
  return report;
}

/**
 * The finding as a headline.
 * @param {Report} r
 */
export function headlineFor(r) {
  const low = /** @type {QuestionResult} */ (r.questions.find((q) => q.id === r.lowest));
  const p = pct(low.aligned);
  if (low.aligned < 0.5) return p === 0 ? `No two people agree on ${low.phrase}` : `Only ${p}% agree on ${low.phrase}`;
  if (r.overall >= 0.75) return `This team agrees: ${pct(r.overall)}% aligned`;
  return `Mostly aligned, except on ${low.phrase}`;
}

/**
 * One sentence of context under the headline.
 * @param {Report} r
 */
export function ledeFor(r) {
  const high = /** @type {QuestionResult} */ (r.questions.find((q) => q.id === r.highest));
  const low = /** @type {QuestionResult} */ (r.questions.find((q) => q.id === r.lowest));
  const who = `${r.n} people answered ${r.questions.length} questions${r.title ? ` for ${r.title}` : ''}.`;
  const good = high.noConsensus ? '' : ` ${high.alignedCount} of ${r.n} give the same answer on ${high.phrase} (${high.consensus}).`;
  let bad = '';
  if (low.id !== high.id) {
    if (low.split) bad = ` On ${low.phrase} the group splits into ${low.camps.filter((c) => c.size >= 2).length} camps.`;
    else if (low.noConsensus) bad = ` On ${low.phrase} there is no shared answer at all.`;
    else if (low.aligned < 0.5) bad = ` On ${low.phrase} answers scatter: ${low.camps.length} different answers${low.blank ? ` and ${low.blank} blank` : ''}.`;
  }
  return `${who}${good}${bad}`;
}
