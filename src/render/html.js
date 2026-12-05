import { enhanceHtml } from './presentation.js';
// Self-contained HTML report. No scripts, no external resources, strict CSP, embedded fonts.
// All user-derived text is escaped.
import { esc } from './escape.js';
import { renderCard } from './card.js';
import { radar, marker, LEGEND, tracedPerson } from './radar.js';
import { TOOL, REPO, FAMILY, CORAL, HEAT_LIGHT, HEAT_DARK, HEAT_WORDS, heatStep, hero, figures, pct, fontFaceCss, SANS, MONO } from './theme.js';
import { badge } from './badge.js';

export const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

const heatVars = (/** @type {string[]} */ c) => c.map((v, i) => `--h${i}:${v}`).join(';');

export const STYLE = `
:root{--bg:#fff;--ink:#111;--ink2:#555;--rule:#e4e4e4;--field:${CORAL};--on:#111;--on-soft:rgba(17,17,17,.78);--on-rule:rgba(17,17,17,.3);${heatVars(HEAT_LIGHT)};--ht3:#111;--ht4:#fff;--ht:#111;--blank:#f1f1f1;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121212;--ink:#f2f2f2;--ink2:#a8a8a8;--rule:#2e2e2e;${heatVars(HEAT_DARK)};--ht:#f2f2f2;--ht3:#fff;--ht4:#111;--blank:#1e1e1e;color-scheme:dark}}
:root[data-theme=dark]{--bg:#121212;--ink:#f2f2f2;--ink2:#a8a8a8;--rule:#2e2e2e;${heatVars(HEAT_DARK)};--ht:#f2f2f2;--ht3:#fff;--ht4:#111;--blank:#1e1e1e;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ${SANS};font-kerning:normal}
.wrap{width:min(1120px,calc(100% - 2 * max(5vw,16px)));margin-inline:auto}
.wrap>*,.cols>*{min-width:0}
code,.mono{font-family:${MONO};font-size:13px}
svg text{font-family:${SANS}}
.band{background:var(--field);color:var(--on)}
.band .wrap{padding:32px 0 40px}
.cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px 48px;align-items:center}
.top{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:baseline;font-size:13px;color:var(--on-soft)}
.mark{font-weight:900;font-size:20px;letter-spacing:-.02em;color:var(--on)}
.src{font-family:${MONO};font-size:13px;overflow-wrap:anywhere}
h1{font-size:clamp(34px,4.4vw,52px);font-weight:800;line-height:1.05;letter-spacing:-.02em;margin:24px 0 16px;overflow-wrap:break-word}
.lede{margin:0;max-width:60ch;color:var(--on)}
.figures{display:flex;flex-wrap:wrap;gap:20px 0;margin:28px 0 0;padding:0}
.fig{margin:0;padding:0 22px;border-left:1px solid var(--on-rule);display:flex;flex-direction:column-reverse}
.fig:first-child{padding-left:0;border-left:0}
.fig dd{margin:0;font-size:40px;font-weight:800;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.fig dt{font-size:13px;margin-top:8px;color:var(--on-soft)}
.scope svg.narrow{display:none}
.scope svg{display:block;width:100%;height:auto;max-width:560px;margin-inline:auto}
.legend{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 20px;font-size:13px;margin:8px 0 0;padding:0;list-style:none}
.legend li{display:flex;align-items:center;gap:6px}
.legend svg{width:24px;height:16px;flex:none}
main{padding:48px 0 16px}
h2{font-size:24px;font-weight:700;line-height:1.2;letter-spacing:-.01em;margin:0 0 8px}
.intro{color:var(--ink2);margin:0 0 20px;max-width:70ch}
section{margin:0 0 64px}
.scroll{overflow-x:auto}
table.heat{border-collapse:separate;border-spacing:3px;width:100%;min-width:720px;table-layout:fixed}
table.heat th{font-size:13px;font-weight:700;text-align:left;vertical-align:bottom;padding:0 8px 6px;color:var(--ink)}
table.heat th span{display:block;font-weight:400;color:var(--ink2)}
table.heat th.who{width:21%;padding-left:0}
table.heat th.n,table.heat td.n{width:100px;text-align:right}
table.heat td{padding:10px 10px;font-size:13px;line-height:1.3;vertical-align:top;color:var(--ht);overflow-wrap:anywhere}
table.heat td.who{padding-left:0;color:var(--ink);font-size:16px;line-height:1.25;font-weight:700}
table.heat td.who span{display:block;font-weight:400;font-size:13px;color:var(--ink2)}
table.heat td.n{font-variant-numeric:tabular-nums;color:var(--ink);font-size:16px;font-weight:700;padding-right:0}
.h0{background:var(--h0)}.h1{background:var(--h1)}.h2{background:var(--h2)}.h3{background:var(--h3);color:var(--ht3)!important}.h4{background:var(--h4);color:var(--ht4)!important}
td.bl{background:var(--blank);color:var(--ink2)!important;font-style:italic}
td .tag{display:block;font-weight:700;margin-bottom:2px}
.ramp{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;font-size:13px;color:var(--ink2);margin:12px 0 0}
.ramp i{display:inline-block;width:20px;height:14px;vertical-align:-2px;margin-right:6px;border:1px solid var(--rule)}
.qs{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:40px 48px}
.q h3{font-size:16px;font-weight:700;margin:0 0 4px}
.q .ql{color:var(--ink2);font-size:13px;margin:0 0 12px}
.q .agree{font-size:44px;font-weight:800;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums}
.q .agree small{font-size:16px;font-weight:400;color:var(--ink2);letter-spacing:0;margin-left:8px}
.bar{display:flex;height:16px;margin:14px 0 12px;gap:2px}
.bar span{display:block;height:100%}
.bar .c0{background:var(--ink)}.bar .c1{background:${CORAL}}.bar .c2{background:var(--h2)}.bar .cx{background:var(--h1)}.bar .bk{background:repeating-linear-gradient(135deg,var(--ink2) 0 1px,transparent 1px 5px)}
ol.camps{list-style:none;margin:0;padding:0}
ol.camps li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:0 10px;padding:10px 0;border-top:1px solid var(--rule)}
ol.camps .sz{font-weight:800;font-variant-numeric:tabular-nums;text-align:right}
ol.camps .lb{font-weight:700}
ol.camps q{display:block;color:var(--ink);quotes:"\\201C" "\\201D"}
ol.camps .who{display:block;font-size:13px;color:var(--ink2)}
.groups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.groups h3{font-size:16px;font-weight:700;margin:0 0 4px;padding-bottom:8px;border-bottom:1px solid var(--ink)}
ul.finds{list-style:none;margin:0;padding:0}
ul.finds li{padding:14px 0;border-bottom:1px solid var(--rule)}
ul.finds b{display:block;line-height:1.3}
ul.finds p{margin:4px 0 0;color:var(--ink2)}
ul.finds .fix{color:var(--ink)}
ul.finds .none{color:var(--ink2)}
table.data{width:100%;border-collapse:collapse;min-width:560px}
table.data th{font-size:13px;font-weight:700;text-align:left;color:var(--ink2);padding:8px 12px 8px 0;border-bottom:1px solid var(--ink)}
table.data td{padding:10px 12px 10px 0;border-bottom:1px solid var(--rule);vertical-align:top}
table.data .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
details{border-top:1px solid var(--rule)}
details:last-of-type{border-bottom:1px solid var(--rule)}
summary{cursor:pointer;padding:14px 0;font-weight:700;display:flex;gap:16px;list-style:none}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";font-weight:400;color:var(--ink2)}
details[open] summary::after{content:"\\2212"}
summary span{font-weight:400;color:var(--ink2);margin-left:auto;font-variant-numeric:tabular-nums}
details .scroll{padding:0 0 16px}
.method{max-width:70ch}
.method li{margin:0 0 8px}
.card{border:1px solid var(--rule)}.card svg{display:block;width:100%;height:auto}
.badge{display:block;padding:12px 16px;border:1px solid var(--rule);overflow-x:auto;white-space:pre}
.warn{font-size:13px;color:var(--ink2)}
footer{border-top:1px solid var(--rule);margin-top:24px}
.lockup{display:flex;flex-wrap:wrap;gap:4px 16px;padding:20px 0 8px;font-size:13px;color:var(--ink2)}
.lockup b{color:var(--ink);font-weight:700}
.priv{font-size:13px;color:var(--ink2);margin:0;padding:0 0 32px;max-width:90ch}
@media (max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}.groups{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.scope svg.wide{display:none}.scope svg.narrow{display:block}.band .wrap{padding:24px 0 32px}.fig,.fig:first-child{padding:0 24px 0 0;border:0}.fig dd{font-size:34px}.fig:nth-child(4){display:none}.qs{grid-template-columns:minmax(0,1fr)}}
@media print{.band,td[class^=h]{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

/** Inline a card SVG without its own font block (the page already embeds the font). */
const inlineCard = (/** @type {string} */ svg) => svg.replace(/<style>[\s\S]*?<\/style>/, '');

/**
 * The radar scope as an inline SVG plus its legend.
 * @param {import('../analyze.js').Report} r
 * @param {{ink?: string, open?: string, soft?: string, ring?: string}} [colors]
 */
export function scopeHtml(r, colors = {}) {
  const W = 600;
  const H = 540;
  const traced = tracedPerson(r);
  const aria = `Radar: each dot is one person's answer, placed by distance from the most common answer. ${r.questions.map((q) => `${q.short} ${pct(q.aligned)} agree`).join(', ')}.`;
  const base = { open: colors.open ?? CORAL, ink: colors.ink, soft: colors.soft, ring: colors.ring };
  const svg = `<svg class="wide" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(aria)}">${radar(r, { ...base, cx: W / 2, cy: H / 2 + 14, R: 182, dot: 7.5, label: 17 })}</svg><svg class="narrow" viewBox="0 0 ${W} 520" width="${W}" height="520" aria-hidden="true">${radar(r, { ...base, cx: W / 2, cy: 268, R: 134, dot: 8.5, label: 22 })}</svg>`;
  const items = LEGEND.map((l) => `<li><svg viewBox="0 0 24 16" aria-hidden="true">${marker(/** @type {any} */ (l.kind), 12, 8, { dot: 6, open: CORAL })}</svg>${esc(l.text)}</li>`);
  if (traced >= 0) items.push(`<li><svg viewBox="0 0 24 16" aria-hidden="true">${marker('trace', 12, 8)}</svg>${esc(r.people[traced].name)}, furthest from the group</li>`);
  return `<div class="scope">${svg}<ul class="legend">${items.join('')}</ul></div>`;
}

/**
 * Person x question heatmap: cell colour = distance from consensus, text = which camp.
 * @param {import('../analyze.js').Report} r
 */
export function heatmapHtml(r) {
  const head = `<tr><th class="who">Person</th>${r.questions.map((q) => `<th>${esc(q.short)}<span>${pct(q.aligned)} agree</span></th>`).join('')}<th class="n">With group</th></tr>`;
  const rows = r.people
    .map((p) => {
      const cells = r.questions
        .map((q, k) => {
          if (p.blank[k]) return `<td class="bl" title="${esc(p.answers[q.id] || 'No answer')}">No answer</td>`;
          const camp = q.camps[p.camp[k]];
          const step = heatStep(p.distance[k]);
          return `<td class="h${step}" title="${esc(`${HEAT_WORDS[step]}: ${p.answers[q.id]}`)}"><span class="tag">${esc(camp ? camp.label : '')}</span>${esc(truncateWords(p.answers[q.id], 9))}</td>`;
        })
        .join('');
      return `<tr><td class="who">${esc(p.name)}${p.role ? `<span>${esc(p.role)}</span>` : ''}</td>${cells}<td class="n">${p.alignedCount} of ${r.questions.length}</td></tr>`;
    })
    .join('\n');
  const ramp = HEAT_WORDS.map((w, i) => `<span><i class="h${i}"></i>${esc(w)}</span>`).join('') + '<span><i style="background:var(--blank)"></i>No answer</span>';
  return `<div class="scroll"><table class="heat"><thead>${head}</thead><tbody>${rows}</tbody></table></div><div class="ramp" aria-label="Colour key">${ramp}</div>`;
}

/**
 * First n words with an ellipsis.
 * @param {string} s
 * @param {number} n
 */
export function truncateWords(s, n) {
  const w = String(s ?? '').split(/\s+/).filter(Boolean);
  return w.length > n ? `${w.slice(0, n).join(' ')}…` : w.join(' ');
}

/**
 * Per-question camps: bar of people by camp, then each camp with its words and a quote.
 * @param {import('../analyze.js').Report} r
 */
function campsHtml(r) {
  return r.questions
    .map((q) => {
      const segs = q.camps.map((c, i) => `<span class="${q.noConsensus ? 'cx' : i === 0 ? 'c0' : i === 1 ? 'c1' : i === 2 ? 'c2' : 'cx'}" style="flex:${c.size}" title="${esc(`${c.size}: ${c.label}`)}"></span>`).join('') + (q.blank ? `<span class="bk" style="flex:${q.blank}" title="${q.blank} blank"></span>` : '');
      const list = q.camps
        .slice(0, 4)
        .map((c) => `<li><span class="sz">${c.size}</span><span><span class="lb">${esc(c.label)}</span><q>${esc(truncateWords(c.quote, 22))}</q><span class="who">${esc(c.members.map((m) => r.people[m].name).join(', '))}</span></span></li>`)
        .join('');
      const more = q.camps.length > 4 ? `<li><span class="sz">${q.camps.slice(4).reduce((a, c) => a + c.size, 0)}</span><span class="who">${q.camps.length - 4} more single answers</span></li>` : '';
      const blank = q.blank ? `<li><span class="sz">${q.blank}</span><span class="who">No answer: ${esc(r.people.filter((p, i) => p.blank[r.questions.indexOf(q)] && i >= 0).map((p) => p.name).join(', '))}</span></li>` : '';
      return `<div class="q"><h3>${esc(q.short)}</h3><p class="ql">${esc(q.label)}</p><div class="agree">${pct(q.aligned)}<small>${q.noConsensus ? 'no shared answer' : `${q.alignedCount} of ${r.n} agree${q.split ? ', split' : ''}`}</small></div><div class="bar" aria-hidden="true">${segs}</div><ol class="camps">${list}${more}${blank}</ol></div>`;
    })
    .join('\n');
}

/**
 * Findings grouped by meaning.
 * @param {import('../analyze.js').Report} r
 */
function findingsHtml(r) {
  const groups = [
    { title: 'Needs a conversation', test: (/** @type {string} */ s) => s === 'high' },
    { title: 'Worth a look', test: (/** @type {string} */ s) => s === 'medium' || s === 'low' },
    { title: 'Already shared', test: (/** @type {string} */ s) => s === 'good' },
  ];
  return `<div class="groups">${groups
    .map((g) => {
      const fs = r.findings.filter((f) => g.test(f.severity));
      const items = fs.length ? fs.map((f) => `<li><b>${esc(f.title)}</b><p>${esc(f.detail)}</p><p class="fix">${f.severity === 'good' ? '' : '<b style="display:inline">Fix:</b> '}${esc(f.fix)}</p></li>`).join('') : '<li class="none">Nothing here.</li>';
      return `<div><h3>${g.title}</h3><ul class="finds">${items}</ul></div>`;
    })
    .join('')}</div>`;
}

/**
 * Every answer, per question.
 * @param {import('../analyze.js').Report} r
 */
function answersHtml(r) {
  return r.questions
    .map((q, k) => `<details><summary>${esc(q.short)}<span>${pct(q.aligned)} agree</span></summary><div class="scroll"><table class="data"><thead><tr><th>Person</th><th>Answer</th><th>Camp</th><th class="num">Distance</th></tr></thead><tbody>${r.people
      .map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.answers[q.id] || '(blank)')}</td><td>${p.blank[k] ? 'No answer' : esc(q.camps[p.camp[k]]?.label ?? '')}</td><td class="num">${pct(p.distance[k])}</td></tr>`)
      .join('')}</tbody></table></div></details>`)
    .join('\n');
}

/**
 * Render the full HTML report.
 * @param {import('../analyze.js').Report} r
 * @returns {string}
 */
function raw_renderHtml(r) {
  const h = hero(r);
  const figs = figures(r).map((f) => ({ ...f, label: f.label.replace(/^(person|people) (?=see)/, '').replace('people answered', 'answered') }));
  const band = `<header class="band"><div class="wrap cols">
<div>
<div class="top"><span class="mark">${TOOL}</span><span class="src">${esc(r.sources.join(', '))}</span></div>
<h1>${esc(r.headline)}</h1>
<p class="lede">${esc(r.lede)}</p>
<dl class="figures">${figs.map((f) => `<div class="fig"><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>
</div>
${scopeHtml(r)}
</div></header>`;
  const tr = r.pairs.closest;
  const body = `${band}
<main class="wrap">
<section><h2>Who sees it how</h2>
<p class="intro">One row per person. The deeper the colour, the further their answer is from the most common one. Each cell names the camp the answer falls into.</p>
${heatmapHtml(r)}</section>
<section><h2>The camps, question by question</h2>
<p class="intro">Answers that mean the same thing are grouped after synonyms are merged (NRR and churn both count as retention). The biggest group with two or more people is the consensus.</p>
<div class="qs">${campsHtml(r)}</div></section>
<section><h2>What to do about it</h2>
<p class="intro">Findings describe the answers, not the people. Every fix is something to do in the next planning meeting.</p>
${findingsHtml(r)}
${tr ? `<p class="intro" style="margin-top:20px">Closest pair: ${esc(r.people[tr[0]].name)} and ${esc(r.people[tr[1]].name)}, with the same answer on ${r.pairs.shared[tr[0]][tr[1]]} of ${r.questions.length} questions.</p>` : ''}</section>
<section><h2>Every answer</h2>
${answersHtml(r)}</section>
<section class="method"><h2>How it was measured</h2>
<ol>
<li>Each answer is lowercased, synonyms are merged into one concept (a bundled product-strategy list plus any <code>--synonyms</code> file), stopwords are dropped and words are stemmed.</li>
<li>Answers to the same question become TF-IDF vectors and are compared with cosine similarity.</li>
<li>Answers with an average similarity of at least 0.25 form a camp (average-linkage clustering). The biggest camp with two or more people is the consensus.</li>
<li>Aligned = share of everyone, blanks included, in the consensus camp. A person's distance = 1 minus the similarity of their answer to the consensus. Overall = the mean across questions.</li>
</ol>
<p class="intro">Same answers, same numbers: no model is involved unless you pass <code>--llm</code>, and then only for commentary.</p>
${r.warnings.length ? `<p class="warn">${r.warnings.map(esc).join(' ')}</p>` : ''}</section>
${r.commentary ? `<section><h2>Commentary</h2><p class="intro">Written by a language model from the numbers above. It does not change them.</p><p style="max-width:70ch">${esc(r.commentary).replace(/\n/g, '<br>')}</p></section>` : ''}
<section><h2>Share card</h2><div class="card">${inlineCard(renderCard(r))}</div></section>
<section><h2>README badge</h2><code class="badge">${esc(badgeMarkdown(r))}</code></section>
</main>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>${esc(`${TOOL}: ${r.headline}`)}</title>
<style>${fontFaceCss({ mono: true })}${STYLE}</style>
</head>
<body>
${body}
<footer class="wrap"><div class="lockup"><b>${TOOL}</b><span>${FAMILY}</span><span>${REPO}</span></div>
<p class="priv">Generated locally and deterministically: the same answers always give the same numbers. Nothing in this report was sent anywhere.${r.people.some((p) => /^Respondent \d/.test(p.name)) ? '' : ' It contains names and answers: share it with the people who took part.'}</p></footer>
</body>
</html>
`;
}

/** @param {import('../analyze.js').Report} r */
const badgeMarkdown = (r) => badge(r).markdown;

export function renderHtml(...args) { return enhanceHtml(raw_renderHtml(...args)); }
