// Shared visual language for every rendered surface: colours, fonts, text fitting, the
// heatmap ramp, key figures and the footer lockup. Browser-safe, pure functions.
import { CHARS, WIDTHS } from './metrics.js';
import { SANS_WOFF2, MONO_WOFF2 } from './fonts.js';

export const TOOL = 'alignment-radar';
export const REPO = 'github.com/yashkkapilesh/alignment-radar';
export const FAMILY = 'Part of the PM tools family';

export const INK = '#111111';
export const INK2 = '#555555';
export const RULE = '#E4E4E4';
export const PAPER = '#FFFFFF';
export const NIGHT = '#121212';
/** Signature coral: the field colour of every surface. Ink on coral is 5.4:1. */
export const CORAL = '#E4572E';
/** Secondary text on the coral field (ink at 78%, still AA on coral for 13px+ bold/16px). */
export const ON_CORAL_SOFT = 'rgba(17,17,17,0.78)';

export const SANS = '"Schibsted Grotesk", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * Five flat steps of misalignment, light (close to consensus) to deep coral (far apart).
 * Index with heatStep(distance).
 */
export const HEAT_LIGHT = ['#FFF4F0', '#FCD9CC', '#F6A68C', '#E4572E', '#9E2F12'];
export const HEAT_DARK = ['#24201F', '#4A2A20', '#7A3621', '#C24A26', '#F07A55'];

/**
 * Heat step 0-4 for a distance from consensus (0 = same view, 1 = nothing in common).
 * @param {number} d
 */
export function heatStep(d) {
  if (d < 0.2) return 0;
  if (d < 0.4) return 1;
  if (d < 0.6) return 2;
  if (d < 0.8) return 3;
  return 4;
}

/** Words for the heat steps (used in legends and screen-reader labels). */
export const HEAT_WORDS = ['Same view', 'Close', 'Partly different', 'Different', 'Far apart'];

/** @param {number} x 0..1 */
export const pct = (x) => `${Math.round(x * 100)}%`;

/**
 * The hero number and the words after it, for cards and the report band.
 * @param {import('../analyze.js').Report} r
 * @returns {{value: string, text: string}}
 */
export function hero(r) {
  const low = /** @type {import('../analyze.js').QuestionResult} */ (r.questions.find((q) => q.id === r.lowest));
  if (low.aligned < 0.5) return { value: pct(low.aligned), text: `agree on ${low.phrase}` };
  if (r.overall >= 0.75) return { value: pct(r.overall), text: `aligned across ${r.questions.length} questions` };
  return { value: pct(low.aligned), text: `agree on ${low.phrase}, the weakest answer` };
}

/**
 * Key figures shown inline in the band and on the card.
 * @param {import('../analyze.js').Report} r
 * @returns {{value: string, label: string}[]}
 */
export function figures(r) {
  return [
    { value: pct(r.overall), label: 'aligned overall' },
    { value: String(r.splits), label: r.splits === 1 ? 'split question' : 'split questions' },
    { value: String(r.outliers), label: r.outliers === 1 ? 'person sees it differently' : 'people see it differently' },
    { value: String(r.n), label: 'people answered' },
  ];
}

const INDEX = new Map([...CHARS].map((ch, i) => [ch, i]));

/**
 * Approximate rendered width of a string in Schibsted Grotesk.
 * Uses the real advance widths for ASCII and common punctuation; other characters count as 0.6em.
 * @param {string} text
 * @param {number} size font size in px
 * @param {number} [weight] 400 | 700 | 800 | 900 (nearest is used)
 */
export function textWidth(text, size, weight = 400) {
  const w = [400, 700, 800, 900].reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));
  const table = WIDTHS[w];
  let units = 0;
  for (const ch of String(text)) {
    const i = INDEX.get(ch);
    units += i === undefined ? 600 : Number(table.slice(i * 4, i * 4 + 4));
  }
  return (units / 1000) * size;
}

/**
 * Cut text to fit a width, adding an ellipsis when anything was removed.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} size
 * @param {number} [weight]
 */
export function ellipsize(text, maxWidth, size, weight = 400) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (textWidth(t, size, weight) <= maxWidth) return t;
  const chars = [...t];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textWidth(`${chars.slice(0, mid).join('').trimEnd()}…`, size, weight) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return `${chars.slice(0, lo).join('').trimEnd()}…`;
}

/**
 * Greedy word wrap by measured width. Overlong words are ellipsized; overflow past
 * maxLines is folded into the last line and ellipsized.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} size
 * @param {number} weight
 * @param {number} maxLines
 * @returns {{lines: string[], overflow: boolean}}
 */
export function wrapMeasured(text, maxWidth, size, weight, maxLines) {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  /** @type {string[]} */
  const lines = [];
  let cur = '';
  for (const raw of words) {
    const word = textWidth(raw, size, weight) > maxWidth ? ellipsize(raw, maxWidth, size, weight) : raw;
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || textWidth(next, size, weight) <= maxWidth) cur = next;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return { lines, overflow: false };
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxWidth, size, weight);
  if (!kept[maxLines - 1].endsWith('…')) kept[maxLines - 1] = ellipsize(`${kept[maxLines - 1]}…`, maxWidth, size, weight);
  return { lines: kept, overflow: true };
}

/**
 * Fit a headline into a box: try sizes from max down to min, keep the first that fits
 * in maxLines without truncation; at min size, truncate with an ellipsis.
 * @param {string} text
 * @param {{maxWidth: number, maxSize: number, minSize: number, weight?: number, maxLines: number, step?: number}} o
 * @returns {{size: number, lines: string[], truncated: boolean}}
 */
export function fitText(text, o) {
  const weight = o.weight ?? 800;
  const step = o.step ?? 2;
  for (let size = o.maxSize; size >= o.minSize; size -= step) {
    const { lines, overflow } = wrapMeasured(text, o.maxWidth, size, weight, o.maxLines);
    if (!overflow) return { size, lines, truncated: false };
  }
  const { lines } = wrapMeasured(text, o.maxWidth, o.minSize, weight, o.maxLines);
  return { size: o.minSize, lines, truncated: true };
}


/**
 * @font-face rules with the bundled fonts as data URIs (for standalone HTML and SVG).
 * @param {{mono?: boolean}} [o]
 */
export function fontFaceCss(o = {}) {
  const sans = `@font-face{font-family:"Schibsted Grotesk";src:url(data:font/woff2;base64,${SANS_WOFF2}) format("woff2");font-weight:400 900;font-style:normal;font-display:block}`;
  if (!o.mono) return sans;
  return `${sans}@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${MONO_WOFF2}) format("woff2");font-weight:400 700;font-style:normal;font-display:block}`;
}
