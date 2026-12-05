// Terminal output: 80 columns, aligned columns, one bold line for the finding,
// coral for the headline number only, red/yellow only for problems. Colour is opt-in.
import { hero, pct } from './theme.js';

const WIDTH = 80;

/** @param {boolean} on */
export function palette(on) {
  const w = (/** @type {string|number} */ a, /** @type {number} */ b) => (/** @type {string} */ s) => (on ? `\u001b[${a}m${s}\u001b[${b}m` : String(s));
  return { bold: w(1, 22), dim: w(2, 22), red: w(31, 39), yellow: w(33, 39), green: w(32, 39), coral: w('38;5;203', 39) };
}

/**
 * Strip control characters so hostile answers cannot inject escape sequences.
 * @param {unknown} s
 */
export function clean(s) {
  // eslint-disable-next-line no-control-regex
  return String(s ?? '').replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ');
}

/** @param {string} s */
const len = (s) => [...s].length;
/**
 * @param {string} s
 * @param {number} n
 */
export function cut(s, n) {
  const c = [...clean(s)];
  return c.length > n ? `${c.slice(0, Math.max(0, n - 1)).join('').trimEnd()}…` : c.join('');
}
/**
 * @param {string} s
 * @param {number} n
 */
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - len(s)));
/**
 * @param {string} s
 * @param {number} n
 */
const lpad = (s, n) => ' '.repeat(Math.max(0, n - len(s))) + s;

/**
 * Word wrap.
 * @param {string} text
 * @param {number} width
 */
export function wrapText(text, width) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  /** @type {string[]} */
  const lines = [];
  let cur = '';
  for (const w0 of words) {
    const w = len(w0) > width ? cut(w0, width) : w0;
    if (!cur) cur = w;
    else if (len(cur) + 1 + len(w) <= width) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * A 20-cell bar.
 * @param {number} x 0..1
 */
function bar(x) {
  const n = Math.round(Math.max(0, Math.min(1, x)) * 20);
  return '█'.repeat(n) + '░'.repeat(20 - n);
}

/**
 * @param {import('../analyze.js').Report} r
 * @param {{color?: boolean}} [opts]
 * @returns {string}
 */
export function renderTerminal(r, opts = {}) {
  const c = palette(Boolean(opts.color));
  const h = hero(r);
  const out = [''];
  out.push(`  ${c.bold('alignment-radar')}  ${cut(r.title || r.sources.join(', '), WIDTH - 21)}`);
  out.push(`  ${r.n} people, ${r.questions.length} questions, ${pct(r.overall)} aligned overall (${r.verdict.toLowerCase()})`);
  out.push('');
  out.push(`  ${c.coral(c.bold(h.value))}  ${c.bold(cut(h.text, WIDTH - 6 - len(h.value)))}`);
  for (const l of wrapText(r.lede, WIDTH - 4)) out.push(`  ${l}`);
  out.push('');
  out.push(`  ${pad('Question', 16)}${pad('Agree', 27)}Most common answer`);
  for (const q of r.questions) {
    const tag = q.split ? c.yellow('split') : q.aligned < 0.5 ? c.red('low') : '';
    const agree = `${bar(q.aligned)} ${lpad(pct(q.aligned), 4)}`;
    const common = q.noConsensus ? 'no shared answer' : `${q.alignedCount}/${r.n} ${q.consensus}`;
    out.push(`  ${pad(cut(q.short, 15), 16)}${agree}  ${pad(cut(common, 28), 29)}${tag}`);
  }
  out.push('');
  out.push(`  ${pad('Person', 30)}${lpad('With group', 10)}  ${lpad('Distance', 8)}`);
  for (const p of r.people) {
    const who = p.role ? `${p.name}, ${p.role}` : p.name;
    out.push(`  ${pad(cut(who, 29), 30)}${lpad(`${p.alignedCount} of ${r.questions.length}`, 10)}  ${lpad(pct(p.meanDistance), 8)}${p.outlier ? `  ${c.yellow('sees it differently')}` : ''}`);
  }
  const todo = r.findings.filter((f) => f.severity !== 'good').slice(0, 5);
  if (todo.length) {
    out.push('');
    out.push(`  ${c.bold('What to do')}`);
    for (const f of todo) {
      out.push(`  ${f.severity === 'high' ? c.red('●') : c.yellow('●')} ${cut(f.title, WIDTH - 6)}`);
      for (const l of wrapText(f.fix, WIDTH - 6)) out.push(`    ${c.dim(l)}`);
    }
  }
  out.push('');
  out.push(`  Share it   --format html -o report.html   --card card.svg   --badge`);
  out.push('');
  return out.map((l) => l.trimEnd()).join('\n');
}
