// The five standard alignment questions, and how CSV headers map onto them.

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   short: string,
 *   phrase: string,
 *   hint?: string,
 *   match?: RegExp,
 * }} Question
 */

/** @type {Question[]} */
export const DEFAULT_QUESTIONS = [
  {
    id: 'goal',
    label: 'What is our goal for this period?',
    short: 'Goal',
    phrase: 'the goal',
    hint: 'The one outcome that would make this period a success.',
    match: /\b(goal|objective|aim|mission|north star|outcome we want)\b/i,
  },
  {
    id: 'priority',
    label: 'What is our single top priority?',
    short: 'Top priority',
    phrase: 'the top priority',
    hint: 'If you could only staff one thing, what is it?',
    match: /\b(priorit|most important|first thing|number one|#1)/i,
  },
  {
    id: 'metric',
    label: 'How will we measure success?',
    short: 'Success metric',
    phrase: 'the success metric',
    hint: 'The number you would check to know it worked.',
    match: /\b(metric|measure|kpi|success|succeed|know (it|we)|scorecard)/i,
  },
  {
    id: 'risk',
    label: 'What is the biggest risk?',
    short: 'Biggest risk',
    phrase: 'the biggest risk',
    hint: 'The thing most likely to stop us.',
    match: /\b(risk|threat|worr|could go wrong|stop us|blocker)/i,
  },
  {
    id: 'notdoing',
    label: 'What will we not do?',
    short: 'Not doing',
    phrase: 'what we will not do',
    hint: 'Something reasonable we are choosing to say no to.',
    match: /\b(not do|not doing|won'?t|will not|say no|saying no|out of scope|non-goal|deprioriti|stop doing|not build)/i,
  },
];

/** Header patterns for respondent metadata in CSV exports. */
export const NAME_HEADER = /^(name|full name|your name|respondent|person|who are you\??|participant)$/i;
export const ROLE_HEADER = /^(role|your role|title|job title|team|function|department|discipline|group)$/i;
export const IGNORED_HEADER = /^(timestamp|time|date|submitted|submitted at|start date|end date|email|email address|e-mail|id|response id|ip|ip address)$/i;

/** Most specific wording first: "the biggest risk to our goal" is a risk question. */
const PRECEDENCE = ['notdoing', 'risk', 'metric', 'priority', 'goal'];

/**
 * Map a CSV header to a question id. Patterns are tested from the most specific
 * question to the least, because "What will we NOT prioritise?" contains other questions' keywords.
 * @param {string} header
 * @param {Question[]} questions
 * @returns {string|null}
 */
export function questionForHeader(header, questions = DEFAULT_QUESTIONS) {
  const h = String(header).trim();
  if (!h) return null;
  const exact = questions.find((q) => q.id.toLowerCase() === h.toLowerCase() || q.short.toLowerCase() === h.toLowerCase() || q.label.toLowerCase() === h.toLowerCase());
  if (exact) return exact.id;
  if (h.toLowerCase() === 'not_doing' || h.toLowerCase() === 'not-doing') {
    const nd = questions.find((q) => q.id === 'notdoing');
    if (nd) return nd.id;
  }
  const rank = (/** @type {string} */ id) => {
    const i = PRECEDENCE.indexOf(id);
    return i < 0 ? PRECEDENCE.length : i;
  };
  const ordered = [...questions].sort((a, b) => rank(a.id) - rank(b.id));
  for (const q of ordered) if (q.match && q.match.test(h)) return q.id;
  return null;
}
