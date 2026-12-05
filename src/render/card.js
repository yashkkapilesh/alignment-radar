// Shareable 1200x630 SVG card: coral field, the finding on the left, the radar on the right.
// Self-contained: embedded font, no external resources, no scripts. Every user-derived
// string is escaped and measured to fit.
import { esc } from './escape.js';
import { INK, CORAL, ON_CORAL_SOFT, SANS, TOOL, REPO, FAMILY, textWidth, ellipsize, fitText, fontFaceCss, hero, figures } from './theme.js';
import { radar, marker, LEGEND, tracedPerson } from './radar.js';

const W = 1200;
const H = 630;
const M = 64;

/**
 * Footer lockup, identical across the family.
 * @param {number} x
 * @param {number} y baseline
 */
export function lockup(x, y) {
  const gap = 18;
  const a = textWidth(TOOL, 20, 700);
  const b = textWidth(FAMILY, 20, 400);
  return `<text x="${x}" y="${y}" font-size="20" fill="${ON_CORAL_SOFT}"><tspan font-weight="700" fill="${INK}">${TOOL}</tspan><tspan x="${(x + a + gap).toFixed(1)}">${FAMILY}</tspan><tspan x="${(x + a + b + gap * 2).toFixed(1)}">${REPO}</tspan></text>`;
}

/**
 * Card subtitle: who answered.
 * @param {import('../analyze.js').Report} r
 */
export function cardKicker(r) {
  return r.title ? `Alignment check, ${r.title}` : `Alignment check of ${r.n} people`;
}

/**
 * Three figures for the card, skipping one that would repeat the hero number.
 * @param {import('../analyze.js').Report} r
 */
export function cardFigures(r) {
  const h = hero(r);
  const all = figures(r);
  return (h.text.startsWith('aligned') ? all.slice(1) : all).slice(0, 3);
}

/**
 * The share card.
 * @param {import('../analyze.js').Report} r
 * @returns {string} SVG markup
 */
export function renderCard(r) {
  const h = hero(r);
  const colW = 560;
  const kicker = ellipsize(cardKicker(r), colW, 22, 700);
  const heroSize = 150;
  const heroBase = 108 + heroSize * 0.72 + 30;
  const fit = fitText(h.text, { maxWidth: colW, maxSize: 54, minSize: 38, maxLines: 2, weight: 800 });
  const lh = Math.round(fit.size * 1.06);
  const headTop = heroBase + 28;
  const head = fit.lines
    .map((l, i) => `<text x="${M}" y="${(headTop + fit.size * 0.8 + i * lh).toFixed(1)}" font-size="${fit.size}" font-weight="800" letter-spacing="-0.01em" fill="${INK}">${esc(l)}</text>`)
    .join('\n');
  const figs = cardFigures(r).map((fg) => ({ ...fg, label: fg.label.replace(/^(person|people) (?=see)/, '') }));
  const figTop = 500;
  const figW = colW / 3;
  const figMarkup = figs
    .map((fg, i) => {
      const x = M + i * figW + (i ? 20 : 0);
      const label = ellipsize(fg.label, figW - (i ? 28 : 12), 18, 400);
      return `${i ? `<line x1="${x - 20}" y1="${figTop - 8}" x2="${x - 20}" y2="${figTop + 62}" stroke="rgba(17,17,17,0.35)" stroke-width="1"/>` : ''}<text x="${x}" y="${figTop + 34}" font-size="44" font-weight="800" letter-spacing="-0.02em" fill="${INK}">${esc(fg.value)}</text><text x="${x}" y="${figTop + 60}" font-size="18" fill="${ON_CORAL_SOFT}">${esc(label)}</text>`;
    })
    .join('\n');

  // Radar block on the right, legend below it.
  const cx = 858;
  const cy = 292;
  const R = 168;
  const legendY = 566;
  const traced = tracedPerson(r);
  const short = { with: 'Most common', other: 'Different', blank: 'Blank' };
  const legendItems = [...LEGEND.map((l) => ({ kind: l.kind, text: short[l.kind] })), ...(traced >= 0 ? [{ kind: 'trace', text: ellipsize(`${r.people[traced].name.split(' ')[0]}, furthest out`, 200, 17, 400) }] : [])];
  let lx = 640;
  const legend = legendItems
    .map((l) => {
      const mk = marker(/** @type {any} */ (l.kind), l.kind === 'trace' ? lx + 12 : lx + 7, legendY - 6, { dot: 7, open: CORAL });
      const tx = lx + (l.kind === 'trace' ? 30 : 20);
      const s = `${mk}<text x="${tx}" y="${legendY}" font-size="17" fill="${INK}">${esc(l.text)}</text>`;
      lx = tx + textWidth(l.text, 17, 400) + 22;
      return s;
    })
    .join('');

  const label = `${cardKicker(r)}. ${h.value} ${h.text}. ${figs.map((x) => `${x.value} ${x.label}`).join(', ')}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(`${TOOL}: ${r.headline}`)}</title>
<style>${fontFaceCss()}text{font-family:${SANS.replace(/"/g, "'")}}</style>
<rect width="${W}" height="${H}" fill="${CORAL}"/>
<text x="${M}" y="100" font-size="22" font-weight="700" fill="${INK}">${esc(kicker)}</text>
<text x="${M - 8}" y="${heroBase.toFixed(1)}" font-size="${heroSize}" font-weight="900" letter-spacing="-0.04em" fill="${INK}">${esc(h.value)}</text>
${head}
${figMarkup}
${radar(r, { cx, cy, R, dot: 7, label: 18, open: CORAL, names: false, width: W - 8 })}
${legend}
${lockup(M, H - 34)}
</svg>
`;
}

/**
 * The radar alone as a standalone SVG (used by the web app as an image).
 * @param {import('../analyze.js').Report} r
 * @param {{dark?: boolean, narrow?: boolean}} [o]
 * @returns {string}
 */
export function renderRadarSvg(r, o = {}) {
  const W = 600;
  const H = o.narrow ? 520 : 540;
  const ink = o.dark ? '#F2F2F2' : INK;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Radar of ${r.n} people across ${r.questions.length} questions`)}">
<style>${fontFaceCss()}text{font-family:${SANS.replace(/"/g, "'")}}</style>
${radar(r, o.narrow ? { cx: W / 2, cy: 268, R: 134, dot: 8.5, label: 22, open: CORAL, ink, soft: ON_CORAL_SOFT } : { cx: W / 2, cy: H / 2 + 14, R: 182, dot: 7.5, label: 17, open: CORAL, ink, soft: ON_CORAL_SOFT })}
</svg>
`;
}
