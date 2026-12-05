// Markdown report (for PRs, wikis and docs). All user text is escaped.
import { escMd } from './escape.js';
import { pct, hero } from './theme.js';
import { badge } from './badge.js';

/**
 * @param {import('../analyze.js').Report} r
 * @returns {string}
 */
export function renderMarkdown(r) {
  const h = hero(r);
  const out = [`# ${escMd(r.headline)}`, '', escMd(r.lede), '', `**${h.value}** ${escMd(h.text)} · **${pct(r.overall)}** aligned overall (${r.verdict}) · **${r.splits}** split · **${r.outliers}** see it differently`, ''];
  out.push('## By question', '', '| Question | Agree | Most common answer | Camps | Blank |', '| --- | ---: | --- | ---: | ---: |');
  for (const q of r.questions) out.push(`| ${escMd(q.short)}${q.split ? ' (split)' : ''} | ${pct(q.aligned)} | ${q.noConsensus ? 'no shared answer' : `${escMd(q.consensus)} (${q.alignedCount} of ${r.n})`} | ${q.camps.length} | ${q.blank} |`);
  out.push('', '## Who sees it how', '', `| Person | ${r.questions.map((q) => escMd(q.short)).join(' | ')} | With group |`, `| --- | ${r.questions.map(() => '---').join(' | ')} | ---: |`);
  for (const p of r.people) {
    const cells = r.questions.map((q, k) => (p.blank[k] ? '_no answer_' : `${p.withMajority[k] ? '**' : ''}${escMd(q.camps[p.camp[k]]?.label ?? '')}${p.withMajority[k] ? '**' : ''}`));
    out.push(`| ${escMd(p.name)}${p.role ? ` (${escMd(p.role)})` : ''} | ${cells.join(' | ')} | ${p.alignedCount} of ${r.questions.length} |`);
  }
  out.push('', 'Bold: the most common answer.', '', '## What to do', '');
  for (const f of r.findings) out.push(`- **${escMd(f.title)}.** ${escMd(f.detail)}${f.severity === 'good' ? '' : ` Fix: ${escMd(f.fix)}`}`);
  out.push('', '## Camps', '');
  for (const q of r.questions) {
    out.push(`### ${escMd(q.short)}: ${pct(q.aligned)} agree`, '');
    for (const c of q.camps) out.push(`- **${c.size}** ${escMd(c.label)}: “${escMd(c.quote)}”`);
    if (q.blank) out.push(`- **${q.blank}** no answer`);
    out.push('');
  }
  out.push(badge(r).markdown, '', '_Generated locally by [alignment-radar](https://github.com/yashkkapilesh/alignment-radar). Same answers, same numbers._', '');
  return out.join('\n');
}
