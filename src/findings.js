// Finding rules. Each rule is a pure function (report) => Finding[]. They run in order, and
// the report lists findings in that order. To add a rule, append a function here and add a test
// in test/findings.test.js for "flags" and "does not flag". Findings describe answers and
// alignment, never judge people.

/** Plain-words fix per standard question; custom questions get the generic one. */
export const FIXES = {
  goal: 'Write the goal as one sentence with a number and a date, and open every planning meeting by reading it out.',
  priority: 'Rank the candidates in one meeting, staff only the first, and say out loud what moves down.',
  metric: 'Choose one success metric with a baseline and a target, and put it at the top of every update.',
  risk: 'Run a 30-minute pre-mortem and agree which single risk gets an owner this period.',
  notdoing: 'Publish a short not-doing list and point to it when new requests arrive.',
  generic: 'Discuss this question together and write down one shared answer.',
};

/** @param {number} x */
const pct = (x) => Math.round(x * 100);

/**
 * @param {import('./analyze.js').QuestionResult} q
 */
const fixFor = (q) => /** @type {Record<string, string>} */ (FIXES)[q.id] ?? FIXES.generic;

/**
 * @param {import('./analyze.js').Report} r
 * @param {number} i
 */
export function personLabel(r, i) {
  const p = r.people[i];
  return p.role && !p.name.startsWith(p.role) ? `${p.name} (${p.role})` : p.name;
}

/**
 * "4 say retention, 3 say AI".
 * @param {import('./analyze.js').Camp[]} camps
 */
function campsSentence(camps) {
  const shown = camps.filter((c) => c.size >= 2).slice(0, 3);
  return shown.map((c) => `${c.size} say ${c.label}`).join(', ');
}

/** @typedef {(r: import('./analyze.js').Report) => import('./analyze.js').Finding[]} Rule */

/** Two or more sizeable camps on one question. @type {Rule} */
export const splitRule = (r) =>
  r.questions
    .filter((q) => q.split)
    .map((q) => ({
      kind: 'split',
      severity: 'high',
      question: q.id,
      title: `Split on ${q.phrase}`,
      detail: `${campsSentence(q.camps)}.${q.blank ? ` ${q.blank} left it blank.` : ''}`,
      fix: `Get the camps in one room and choose. ${fixFor(q)}`,
    }));

/** Answers scatter with no real camp. @type {Rule} */
export const scatterRule = (r) =>
  r.questions
    .filter((q) => !q.split && q.aligned < 0.5)
    .map((q) => ({
      kind: 'scatter',
      severity: 'high',
      question: q.id,
      title: q.noConsensus ? `No shared answer on ${q.phrase}` : `Only ${q.alignedCount} of ${r.n} agree on ${q.phrase}`,
      detail: `${q.camps.length} different answers from ${q.answered} people${q.blank ? `, ${q.blank} blank` : ''}.${q.noConsensus ? '' : ` The most common: ${q.consensus}.`}`,
      fix: fixFor(q),
    }));

/** Many people could not answer. @type {Rule} */
export const blankRule = (r) =>
  r.questions
    .filter((q) => q.blank >= 2 && q.blank / r.n >= 0.2)
    .map((q) => ({
      kind: 'blank',
      severity: 'medium',
      question: q.id,
      title: `${q.blank} of ${r.n} could not answer ${q.phrase}`,
      detail: `Blank or "not sure" answers count against alignment: if people cannot say it, they cannot act on it.`,
      fix: fixFor(q),
    }));

/** People whose answers sit far from the consensus on most questions. @type {Rule} */
export const differentViewRule = (r) =>
  r.people
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.outlier)
    .sort((a, b) => b.p.meanDistance - a.p.meanDistance || a.i - b.i)
    .map(({ p, i }) => ({
      kind: 'different-view',
      severity: 'medium',
      people: [i],
      title: `${personLabel(r, i)} sees it differently`,
      detail: `With the group on ${p.alignedCount} of ${r.questions.length} questions; average distance from consensus ${pct(p.meanDistance)}%.`,
      fix: 'Talk before the plan is locked. A view this far from the rest is a blind spot for someone, and it is worth finding out whose.',
    }));

/** The two people furthest apart. @type {Rule} */
export const pairRule = (r) => {
  const f = r.pairs.furthest;
  if (!f || r.n < 3) return [];
  const [i, j] = f;
  const sharedQ = r.pairs.shared[i][j];
  if (sharedQ > Math.floor(r.questions.length / 3)) return [];
  return [
    {
      kind: 'pair',
      severity: 'low',
      people: [i, j],
      title: `Furthest apart: ${r.people[i].name} and ${r.people[j].name}`,
      detail: `They give the same answer on ${sharedQ} of ${r.questions.length} questions.`,
      fix: 'Pair them on the next planning doc; a shared draft surfaces the disagreement faster than a meeting.',
    },
  ];
};

/** Questions the group already agrees on. @type {Rule} */
export const sharedRule = (r) =>
  r.questions
    .filter((q) => q.aligned >= 0.75)
    .map((q) => ({
      kind: 'shared',
      severity: 'good',
      question: q.id,
      title: `Shared: ${q.phrase}`,
      detail: `${q.alignedCount} of ${r.n} give the same answer: ${q.consensus}.`,
      fix: 'Keep repeating it. Agreement fades when nobody says it out loud.',
    }));

/** @type {Rule[]} */
export const FINDING_RULES = [splitRule, scatterRule, blankRule, differentViewRule, pairRule, sharedRule];
