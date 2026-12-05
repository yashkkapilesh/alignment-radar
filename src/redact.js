// Redaction for sharing: replace respondent names with roles, scrub contact details and
// listed names from answer text. Browser-safe.

/**
 * Remove e-mail addresses, phone numbers and listed names from free text.
 * @param {string} text
 * @param {string[]} names names to remove (whole words, case-insensitive)
 */
export function scrub(text, names = []) {
  let t = String(text ?? '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(?<!\w)(?:\+?\d[\d ().-]{7,}\d)(?!\w)/g, '[phone]');
  for (const n of names) {
    const s = String(n).trim();
    if (s.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu');
    t = t.replace(re, '[name]');
  }
  return t;
}

/**
 * Redact a survey: names become roles ("Head of Sales", "Engineer 2") or "Respondent N",
 * and every answer is scrubbed of contact details, respondent names and extra names.
 * @param {import('./parse.js').Survey} survey
 * @param {{names?: string[]}} [opts]
 * @returns {import('./parse.js').Survey}
 */
export function redactSurvey(survey, opts = {}) {
  const realNames = survey.responses.flatMap((r) => [r.name, ...r.name.split(/\s+/).filter((p) => p.length > 2)]);
  const all = [...new Set([...realNames, ...(opts.names ?? [])])].sort((a, b) => b.length - a.length);
  /** @type {Map<string, number>} */
  const roleCount = new Map();
  for (const r of survey.responses) if (r.role) roleCount.set(r.role, (roleCount.get(r.role) ?? 0) + 1);
  /** @type {Map<string, number>} */
  const roleSeen = new Map();
  const responses = survey.responses.map((r, i) => {
    let name = `Respondent ${i + 1}`;
    if (r.role) {
      const k = (roleSeen.get(r.role) ?? 0) + 1;
      roleSeen.set(r.role, k);
      name = (roleCount.get(r.role) ?? 0) > 1 ? `${r.role} ${k}` : r.role;
    }
    /** @type {Record<string, string>} */
    const answers = {};
    for (const [q, a] of Object.entries(r.answers)) answers[q] = scrub(a, all);
    return { name, role: r.role, answers };
  });
  return { ...survey, responses, title: scrub(survey.title, all) };
}
