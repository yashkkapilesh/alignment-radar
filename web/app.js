// alignment-radar web app: the same engine modules as the CLI, running in the browser.
// Security: no network requests, no storage, no HTML-string sinks. Every piece of user text is
// set with textContent; SVG renders as an <img> from a Blob URL (scripts never run in it).
import { parseInput, mergeSurveys, analyse, redactSurvey, DEFAULT_QUESTIONS, VERSION } from '../src/index.js';
import { renderHtml, renderCard, renderRadarSvg, figures, heatStep, marker } from './engine.js';
import { EXAMPLES } from './examples.js';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_FILES = 400;
const HEAT_WORDS = ['Same view', 'Close', 'Partly different', 'Different', 'Far apart'];
const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * Create an element with text children only.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {...(Node|string|null|undefined|false)} kids
 */
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else n.setAttribute(k, v);
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) n.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return n;
}

/** @type {Record<string, string>} */
const urls = {};
/**
 * @param {string} slot
 * @param {HTMLImageElement} img
 * @param {string} svg
 */
function setSvg(slot, img, svg) {
  if (urls[slot]) URL.revokeObjectURL(urls[slot]);
  urls[slot] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.src = urls[slot];
}

/** @param {string} msg */
function toast(msg) {
  $('toast').textContent = msg;
}

/**
 * @param {Blob} blob
 * @param {string} name
 */
function download(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = el('a', { href: u, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}

/** @type {{inputs: {text: string, name: string}[], report: any}} */
const state = { inputs: [], report: null };

function compute() {
  $('error').hidden = true;
  try {
    let survey = mergeSurveys(state.inputs.map((i) => parseInput(i.text, i.name)));
    if (/** @type {HTMLInputElement} */ ($('redact')).checked) survey = redactSurvey(survey);
    state.report = analyse(survey, { version: VERSION });
    render(state.report);
  } catch (e) {
    $('error').textContent = `Could not read the answers: ${/** @type {Error} */ (e).message}`;
    $('error').hidden = false;
  }
}

/** @param {any} r */
function render(r) {
  $('kicker').textContent = r.title ? `Alignment check, ${r.title}` : `Alignment check of ${r.n} people`;
  $('headline').textContent = r.headline;
  $('lede').textContent = r.lede;
  const figs = $('figures');
  figs.replaceChildren(...figures(r).map((f) => el('div', { class: 'fig' }, el('dt', {}, f.label.replace(/^(person|people) (?=see)/, '').replace('people answered', 'answered')), el('dd', {}, f.value))));
  const narrow = window.matchMedia('(max-width: 640px)').matches;
  const img = /** @type {HTMLImageElement} */ ($('radar'));
  img.height = narrow ? 520 : 540;
  img.alt = `Radar: ${r.questions.map((/** @type {any} */ q) => `${q.short} ${Math.round(q.aligned * 100)}% agree`).join(', ')}.`;
  setSvg('radar', img, renderRadarSvg(r, { narrow }));
  const legend = [['with', 'Shares the most common answer'], ['other', 'Gave a different answer'], ['blank', 'Left it blank']];
  const traced = r.people.reduce((/** @type {number} */ b, /** @type {any} */ p, /** @type {number} */ i) => (p.outlier && (b < 0 || p.meanDistance > r.people[b].meanDistance) ? i : b), -1);
  if (traced >= 0) legend.push(['trace', `${r.people[traced].name}, furthest from the group`]);
  $('legend').replaceChildren(
    ...legend.map(([k, t], i) => {
      const li = el('li', {});
      const m = /** @type {HTMLImageElement} */ (el('img', { alt: '', width: '24', height: '16' }));
      setSvg(`lg${i}`, m, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 16">${marker(/** @type {any} */ (k), 12, 8, { dot: 6 })}</svg>`);
      li.append(m, t);
      return li;
    })
  );
  $('source').textContent = `Loaded: ${r.sources.join(', ')}. ${r.n} people, ${r.questions.length} questions.`;

  // Heatmap.
  const head = el('tr', {}, el('th', { class: 'who' }, 'Person'), ...r.questions.map((/** @type {any} */ q) => el('th', {}, q.short, el('span', {}, `${Math.round(q.aligned * 100)}% agree`))), el('th', { class: 'n' }, 'With group'));
  const rows = r.people.map((/** @type {any} */ p) =>
    el(
      'tr',
      {},
      el('td', { class: 'who' }, p.name, p.role ? el('span', {}, p.role) : null),
      ...r.questions.map((/** @type {any} */ q, /** @type {number} */ k) => {
        if (p.blank[k]) return el('td', { class: 'bl', title: p.answers[q.id] || 'No answer' }, 'No answer');
        const step = heatStep(p.distance[k]);
        const words = String(p.answers[q.id]).split(/\s+/);
        return el('td', { class: `h${step}`, title: `${HEAT_WORDS[step]}: ${p.answers[q.id]}` }, el('span', { class: 'tag' }, q.camps[p.camp[k]]?.label ?? ''), words.length > 9 ? `${words.slice(0, 9).join(' ')}…` : words.join(' '));
      }),
      el('td', { class: 'n' }, `${p.alignedCount} of ${r.questions.length}`)
    )
  );
  $('heat').replaceChildren(el('thead', {}, head), el('tbody', {}, ...rows));
  $('ramp').replaceChildren(...HEAT_WORDS.map((w, i) => el('span', {}, el('i', { class: `h${i}` }), w)), el('span', {}, el('i', { class: 'bl', style: 'background:var(--blank)' }), 'No answer'));

  // Findings.
  const groups = [['Needs a conversation', ['high']], ['Worth a look', ['medium', 'low']], ['Already shared', ['good']]];
  $('findings').replaceChildren(
    ...groups.map(([title, sev]) => {
      const fs = r.findings.filter((/** @type {any} */ f) => sev.includes(f.severity));
      return el('div', {}, el('h3', {}, /** @type {string} */ (title)), el('ul', { class: 'finds' }, ...(fs.length ? fs.map((/** @type {any} */ f) => el('li', {}, el('b', {}, f.title), el('p', {}, f.detail), f.severity === 'good' ? null : el('p', {}, `Fix: ${f.fix}`))) : [el('li', {}, el('p', {}, 'Nothing here.'))])));
    })
  );
}

/** @param {string} key */
function loadExample(key) {
  const ex = EXAMPLES[key];
  if (!ex) return;
  state.inputs = [{ text: ex.text, name: `${ex.name} (example)` }];
  compute();
}

/** @param {FileList|File[]} list */
async function loadFiles(list) {
  const files = [...list].slice(0, MAX_FILES);
  const inputs = [];
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) {
      $('error').textContent = `${f.name} is larger than 2 MB.`;
      $('error').hidden = false;
      return;
    }
    inputs.push({ text: await f.text(), name: f.name });
  }
  if (inputs.length) {
    state.inputs = inputs;
    compute();
  }
}

// Survey form.
function buildForm() {
  const box = $('qFields');
  box.replaceChildren(
    ...DEFAULT_QUESTIONS.map((q) => {
      const ta = el('textarea', { id: `q_${q.id}`, maxlength: '1000', rows: '2' });
      return el('label', {}, q.label, el('span', { class: 'hint' }, q.hint ?? ''), ta);
    })
  );
}

function answersJson() {
  const params = new URLSearchParams(location.hash.replace(/^#answer&?/, ''));
  const answers = Object.fromEntries(DEFAULT_QUESTIONS.map((q) => [q.id, /** @type {HTMLTextAreaElement} */ ($(`q_${q.id}`)).value.trim()]));
  return {
    alignmentRadar: 1,
    survey: (params.get('title') ?? '').slice(0, 120),
    name: /** @type {HTMLInputElement} */ ($('fName')).value.trim(),
    role: /** @type {HTMLInputElement} */ ($('fRole')).value.trim(),
    answers,
  };
}

function route() {
  const answer = location.hash.startsWith('#answer');
  $('paneAnalyse').hidden = answer;
  $('paneAnswer').hidden = !answer;
  $('bandAnalyse').hidden = answer;
  $('bandAnswer').hidden = !answer;
  $('tabAnalyse').toggleAttribute('aria-current', !answer);
  $('tabAnswer').toggleAttribute('aria-current', answer);
  if (answer) {
    $('tabAnswer').setAttribute('aria-current', 'page');
    const t = new URLSearchParams(location.hash.replace(/^#answer&?/, '')).get('title');
    $('surveyTitle').textContent = t ? `${t.slice(0, 120)}: five questions` : 'Five questions, five minutes';
  } else $('tabAnalyse').setAttribute('aria-current', 'page');
}

document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => loadExample(/** @type {HTMLElement} */ (b).dataset.example ?? '')));
$('file').addEventListener('change', (e) => loadFiles(/** @type {HTMLInputElement} */ (e.target).files ?? []));
const drop = $('drop');
drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer?.files?.length) loadFiles(e.dataTransfer.files);
});
$('redact').addEventListener('change', () => state.inputs.length && compute());
$('dlHtml').addEventListener('click', () => state.report && (download(new Blob([renderHtml(state.report)], { type: 'text/html' }), 'alignment-report.html'), toast('Saved alignment-report.html.')));
$('dlCard').addEventListener('click', () => state.report && (download(new Blob([renderCard(state.report)], { type: 'image/svg+xml' }), 'alignment-card.svg'), toast('Saved alignment-card.svg.')));
$('dlJson').addEventListener('click', () => state.report && (download(new Blob([JSON.stringify(state.report, null, 2)], { type: 'application/json' }), 'alignment.json'), toast('Saved alignment.json.')));
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = answersJson();
  if (!Object.values(data.answers).some(Boolean)) {
    $('formMsg').textContent = 'Answer at least one question first. Blank answers are fine for the rest.';
    return;
  }
  const slug = (data.name || 'answers').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'answers';
  download(new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' }), `alignment-${slug}.json`);
  $('formMsg').textContent = `Saved alignment-${slug}.json. Send it to whoever runs the survey.`;
});
$('copyAnswers').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(answersJson(), null, 2));
    $('formMsg').textContent = 'Copied. Paste it into a message to the survey lead.';
  } catch {
    $('formMsg').textContent = 'Copy is blocked in this browser. Use Download instead.';
  }
});
window.addEventListener('hashchange', route);
buildForm();
route();
loadExample('offsite');
