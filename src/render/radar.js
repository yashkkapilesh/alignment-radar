// The signature object: a radar scope drawn in ink. One spoke per question, concentric rings
// for distance from the group consensus (centre = the shared answer, outer ring = nothing in
// common), one dot per person per question. Solid dots share the consensus camp, open dots
// hold another view, crosses are blank answers. The person furthest from the group is traced.
// Pure SVG markup, valid inside a standalone SVG and inline in HTML.
import { esc } from './escape.js';
import { ellipsize, pct } from './theme.js';

/**
 * @typedef {{
 *   cx: number, cy: number, R: number,
 *   ink?: string, open?: string, soft?: string, ring?: string,
 *   dot?: number, label?: number, names?: boolean, trace?: boolean, width?: number
 * }} RadarOptions
 */

/**
 * Angle of spoke k of Q, starting at twelve o'clock, clockwise.
 * @param {number} k
 * @param {number} Q
 */
export function spokeAngle(k, Q) {
  return -Math.PI / 2 + (2 * Math.PI * k) / Q;
}

/**
 * Lay out every dot: radius from distance, then nudge sideways (and if needed outward)
 * so no two dots overlap. Deterministic: people are placed in order of distance, then index.
 * @param {import('../analyze.js').Report} r
 * @param {{cx: number, cy: number, R: number, dot: number}} o
 * @returns {{x: number, y: number, q: number, p: number, kind: 'with'|'other'|'blank'}[]}
 */
export function layoutDots(r, o) {
  const Q = r.questions.length;
  const r0 = o.R * 0.16;
  /** @type {{x: number, y: number, q: number, p: number, kind: 'with'|'other'|'blank'}[]} */
  const placed = [];
  const minGap = o.dot * 2 + 1.5;
  const free = (/** @type {number} */ x, /** @type {number} */ y) => placed.every((d) => Math.hypot(d.x - x, d.y - y) >= minGap);
  for (let q = 0; q < Q; q++) {
    const a = spokeAngle(q, Q);
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const order = r.people.map((p, i) => ({ i, d: p.distance[q] })).sort((s, t) => s.d - t.d || s.i - t.i);
    for (const { i, d } of order) {
      const p = r.people[i];
      const kind = p.blank[q] ? 'blank' : p.withMajority[q] ? 'with' : 'other';
      let rho = r0 + Math.min(1, d) * (o.R - r0);
      let x = 0;
      let y = 0;
      let ok = false;
      for (let push = 0; push < 40 && !ok; push++) {
        for (const side of [0, 1, -1, 2, -2]) {
          const off = side * (o.dot * 2 + 1.5);
          x = o.cx + ux * rho - uy * off;
          y = o.cy + uy * rho + ux * off;
          if (free(x, y)) {
            ok = true;
            break;
          }
        }
        if (!ok) rho += kind === 'blank' ? o.dot : -o.dot * 0.9 + (rho < r0 ? o.dot * 2 : 0);
        if (rho < r0 * 0.6) rho = r0 * 0.6 + push * o.dot;
      }
      placed.push({ x, y, q, p: i, kind });
    }
  }
  return placed;
}

/**
 * Index of the person to trace: furthest from consensus on average, if flagged.
 * @param {import('../analyze.js').Report} r
 */
export function tracedPerson(r) {
  let best = -1;
  r.people.forEach((p, i) => {
    if (p.outlier && (best < 0 || p.meanDistance > r.people[best].meanDistance)) best = i;
  });
  return best;
}

/**
 * Radar markup.
 * @param {import('../analyze.js').Report} r
 * @param {RadarOptions} o
 * @returns {string}
 */
export function radar(r, o) {
  const ink = o.ink ?? '#111111';
  const open = o.open ?? '#E4572E';
  const soft = o.soft ?? 'rgba(17,17,17,0.72)';
  const ringC = o.ring ?? 'rgba(17,17,17,0.38)';
  const dot = o.dot ?? 7;
  const ls = o.label ?? 18;
  const { cx, cy, R } = o;
  const Q = r.questions.length;
  const r0 = R * 0.16;
  const f = (/** @type {number} */ n) => n.toFixed(1);
  const out = [];

  // Rings: core, quarter steps, heavy outer rim.
  for (let k = 1; k <= 4; k++) {
    const rr = r0 + ((R - r0) * k) / 4;
    out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(rr)}" fill="none" stroke="${k === 4 ? ink : ringC}" stroke-width="${k === 4 ? 2 : 1}"/>`);
  }
  out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r0)}" fill="none" stroke="${ringC}" stroke-width="1" stroke-dasharray="3 3"/>`);
  // Spokes.
  for (let q = 0; q < Q; q++) {
    const a = spokeAngle(q, Q);
    out.push(`<line x1="${f(cx + Math.cos(a) * r0)}" y1="${f(cy + Math.sin(a) * r0)}" x2="${f(cx + Math.cos(a) * (R + 10))}" y2="${f(cy + Math.sin(a) * (R + 10))}" stroke="${ink}" stroke-width="1.25"/>`);
  }
  // Centre mark.
  out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="3" fill="${ink}"/>`);

  // Spoke labels: question and how many agree.
  for (let q = 0; q < Q; q++) {
    const qq = r.questions[q];
    const a = spokeAngle(q, Q);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const gap = R + 22;
    let x = cx + c * gap;
    let y = cy + s * gap;
    const anchor = Math.abs(c) < 0.3 ? 'middle' : c > 0 ? 'start' : 'end';
    if (s < -0.5) y -= ls * 1.25; // label above the top spoke
    else if (s > 0.5) y += ls * 0.6;
    else y -= ls * 0.35;
    const width = o.width ?? cx * 2;
    const maxW = Math.abs(c) < 0.3 ? width - 8 : Math.max(60, anchor === 'start' ? width - x - 4 : x - 4);
    const title = ellipsize(qq.short, maxW, ls, 700);
    const agree = `${pct(qq.aligned)} agree`;
    out.push(`<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" font-size="${ls}" font-weight="700" fill="${ink}">${esc(title)}</text>`);
    out.push(`<text x="${f(x)}" y="${f(y + ls * 1.15)}" text-anchor="${anchor}" font-size="${ls}" fill="${soft}">${esc(agree)}</text>`);
  }

  const dots = layoutDots(r, { cx, cy, R, dot });
  const traced = o.trace === false ? -1 : tracedPerson(r);
  if (traced >= 0) {
    const pts = r.questions.map((_, q) => /** @type {{x:number,y:number}} */ (dots.find((d) => d.p === traced && d.q === q)));
    out.push(`<polygon points="${pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="none" stroke="${ink}" stroke-width="1.75" stroke-dasharray="6 4" stroke-linejoin="round"/>`);
  }
  for (const d of dots) {
    if (d.kind === 'with') out.push(`<circle cx="${f(d.x)}" cy="${f(d.y)}" r="${dot}" fill="${ink}"/>`);
    else if (d.kind === 'other') out.push(`<circle cx="${f(d.x)}" cy="${f(d.y)}" r="${f(dot - 1)}" fill="${open}" stroke="${ink}" stroke-width="2"/>`);
    else {
      const k = dot * 0.75;
      out.push(`<path d="M${f(d.x - k)} ${f(d.y - k)}L${f(d.x + k)} ${f(d.y + k)}M${f(d.x + k)} ${f(d.y - k)}L${f(d.x - k)} ${f(d.y + k)}" stroke="${ink}" stroke-width="2.25" stroke-linecap="round"/>`);
    }
  }
  if (traced >= 0 && o.names === true) {
    // Name the traced person beside their furthest dot, on the side away from the centre.
    const p = r.people[traced];
    let qBest = 0;
    p.distance.forEach((d, q) => {
      if (d > p.distance[qBest] + 1e-9) qBest = q;
    });
    const qv = r.questions.length;
    // Prefer a spoke on the lower half so the label does not collide with spoke titles.
    const lower = p.distance.map((d, q) => ({ d, q })).filter(({ q }) => Math.sin(spokeAngle(q, qv)) > 0.2).sort((s, t) => t.d - s.d || s.q - t.q)[0];
    if (lower && lower.d >= 0.5) qBest = lower.q;
    const d = /** @type {{x:number,y:number}} */ (dots.find((t) => t.p === traced && t.q === qBest));
    const a = spokeAngle(qBest, qv);
    const right = Math.cos(a) >= 0;
    const nx = d.x + (right ? -1 : 1) * (dot + 8);
    const name = ellipsize(p.name.split(' ')[0], 160, ls * 0.9, 700);
    out.push(`<text x="${f(nx)}" y="${f(d.y + ls * 0.32)}" text-anchor="${right ? 'end' : 'start'}" font-size="${f(ls * 0.9)}" font-weight="700" fill="${ink}">${esc(name)}</text>`);
  }
  return out.join('\n');
}

/**
 * Legend entries (marker kind + words), shared by card, report and web app.
 */
export const LEGEND = [
  { kind: 'with', text: 'Shares the most common answer' },
  { kind: 'other', text: 'Gave a different answer' },
  { kind: 'blank', text: 'Left it blank' },
];

/**
 * One legend marker as SVG markup.
 * @param {'with'|'other'|'blank'|'trace'} kind
 * @param {number} x centre
 * @param {number} y centre
 * @param {{ink?: string, open?: string, dot?: number}} [o]
 */
export function marker(kind, x, y, o = {}) {
  const ink = o.ink ?? '#111111';
  const dot = o.dot ?? 7;
  if (kind === 'with') return `<circle cx="${x}" cy="${y}" r="${dot}" fill="${ink}"/>`;
  if (kind === 'other') return `<circle cx="${x}" cy="${y}" r="${dot - 1}" fill="${o.open ?? '#E4572E'}" stroke="${ink}" stroke-width="2"/>`;
  if (kind === 'trace') return `<line x1="${x - 12}" y1="${y}" x2="${x + 12}" y2="${y}" stroke="${ink}" stroke-width="1.75" stroke-dasharray="6 4"/>`;
  const k = dot * 0.75;
  return `<path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" stroke="${ink}" stroke-width="2.25" stroke-linecap="round"/>`;
}
