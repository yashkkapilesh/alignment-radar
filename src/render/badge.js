// README badge helpers (shields.io static badge + endpoint JSON).

/**
 * Badge colour for an alignment share.
 * @param {number} overall 0..1
 */
export function badgeColor(overall) {
  if (overall >= 0.75) return 'brightgreen';
  if (overall >= 0.55) return 'yellow';
  if (overall >= 0.35) return 'orange';
  return 'red';
}

/** @param {string} s */
const shieldsEscape = (s) => encodeURIComponent(s.replace(/-/g, '--').replace(/_/g, '__'));

/**
 * Static badge URL and Markdown.
 * @param {{overall: number}} r
 * @param {{label?: string, link?: string}} [opts]
 */
export function badge(r, opts = {}) {
  const label = opts.label ?? 'team alignment';
  const message = `${Math.round(r.overall * 100)}%`;
  const color = badgeColor(r.overall);
  const url = `https://img.shields.io/badge/${shieldsEscape(label)}-${shieldsEscape(message)}-${color}`;
  const link = opts.link ?? 'https://github.com/yashkkapilesh/alignment-radar';
  return { label, message, color, url, markdown: `[![${label}: ${message}](${url})](${link})` };
}

/**
 * shields.io endpoint JSON.
 * @param {{overall: number}} r
 * @param {string} [label]
 */
export function badgeEndpoint(r, label = 'team alignment') {
  return { schemaVersion: 1, label, message: `${Math.round(r.overall * 100)}%`, color: badgeColor(r.overall) };
}
