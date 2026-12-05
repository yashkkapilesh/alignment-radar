// Command-line interface. Node-only.
import { writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION, DEFAULT_QUESTIONS, parseInput, mergeSurveys, analyse, redactSurvey } from '../index.js';
import { renderTerminal } from '../render/terminal.js';
import { renderMarkdown } from '../render/markdown.js';
import { renderHtml } from '../render/html.js';
import { renderCard } from '../render/card.js';
import { badge, badgeEndpoint } from '../render/badge.js';
import { readText, readStdin, loadSynonyms } from './files.js';
import { detectProvider, describeTarget, chat, COMMENTARY_PROMPT, SYNONYM_PROMPT, buildCommentaryPrompt, answersText, parseSynonymReply } from './llm.js';
import { serve } from './serve.js';

export const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const HELP = `alignment-radar ${VERSION}: do we actually agree? A misalignment heatmap for strategy.

Usage
  alignment-radar <answers...> [options]   Analyse answers (JSON or CSV; several files merge; - for stdin)
  alignment-radar demo                     Keyless demo on the bundled offsite example
  alignment-radar questions [-f json]      Print the five standard questions
  alignment-radar template [-f csv|json]   Print a blank answers template
  alignment-radar web [--port 8787]        Serve the survey form and analyser on 127.0.0.1
  alignment-radar suggest-synonyms <answers...> --llm [provider] -o synonyms.json
                                           Ask a model for synonym groups to review (opt-in)

Options
  -f, --format <fmt>        text (default) | json | md | html
  -o, --out <file>          write the report to a file instead of stdout
      --card <file.svg>     write the 1200x630 share card (SVG)
      --badge               print a shields.io badge URL and Markdown
      --badge-json <file>   write shields.io endpoint JSON
      --fail-under <n>      exit 1 if overall alignment is below n percent
      --title <text>        survey title shown in the report
      --synonyms <file>     extra synonym groups, {"concept": ["phrase", ...]}
      --redact              replace names with roles, scrub e-mails and phone numbers
      --redact-names <a,b>  extra names to remove from answer text (implies --redact)
      --llm [provider]      add one paragraph of commentary: anthropic | openai | ollama
                            (sends the answers, with roles instead of names, to that provider)
      --llm-model <name>    override the provider's default model
      --no-color            disable colours (NO_COLOR is respected)
  -q, --quiet               print only "overall% verdict"
  -h, --help                show this help
  -v, --version             show version

Exit codes: 0 ok, 1 alignment under --fail-under, 2 usage or input error
Docs: https://github.com/yashkkapilesh/alignment-radar`;

const VALUE_FLAGS = new Map([
  ['-f', 'format'], ['--format', 'format'], ['-o', 'out'], ['--out', 'out'], ['--card', 'card'], ['--badge-json', 'badgeJson'],
  ['--fail-under', 'failUnder'], ['--title', 'title'], ['--synonyms', 'synonyms'], ['--redact-names', 'redactNames'],
  ['--llm-model', 'llmModel'], ['--port', 'port'],
]);
const BOOL_FLAGS = new Map([
  ['--badge', 'badge'], ['--redact', 'redact'], ['--no-color', 'noColor'], ['-q', 'quiet'], ['--quiet', 'quiet'],
  ['-h', 'help'], ['--help', 'help'], ['-v', 'version'], ['--version', 'version'],
]);

export class UsageError extends Error {}

/**
 * Parse argv into positionals and options.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @type {Record<string, any>} */
  const opts = {};
  /** @type {string[]} */
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline;
    if (a.startsWith('--') && a.includes('=')) {
      inline = a.slice(a.indexOf('=') + 1);
      a = a.slice(0, a.indexOf('='));
    }
    if (a === '--') {
      pos.push(...argv.slice(i + 1));
      break;
    }
    if (VALUE_FLAGS.has(a)) {
      const v = inline ?? argv[++i];
      if (v === undefined) throw new UsageError(`${a} needs a value`);
      opts[/** @type {string} */ (VALUE_FLAGS.get(a))] = v;
    } else if (BOOL_FLAGS.has(a)) opts[/** @type {string} */ (BOOL_FLAGS.get(a))] = true;
    else if (a === '--llm') {
      const next = inline ?? argv[i + 1];
      if (next !== undefined && ['anthropic', 'openai', 'ollama'].includes(next)) {
        opts.llm = next;
        if (inline === undefined) i++;
      } else opts.llm = true;
    } else if (a.startsWith('-') && a !== '-') throw new UsageError(`Unknown option ${a}. See alignment-radar --help.`);
    else pos.push(a);
  }
  return { opts, pos };
}

/**
 * @typedef {{stdout: (s: string) => void, stderr: (s: string) => void, env: Record<string, string|undefined>, isTTY: boolean, fetchImpl?: typeof fetch}} IO
 */

/**
 * @param {Record<string, any>} opts
 * @param {IO} io
 */
function useColor(opts, io) {
  if (opts.noColor || 'NO_COLOR' in io.env) return false;
  if (io.env.FORCE_COLOR && io.env.FORCE_COLOR !== '0') return true;
  return io.isTTY && !opts.out;
}

/**
 * @param {string} content
 * @param {string|undefined} out
 * @param {IO} io
 */
function emit(content, out, io) {
  if (out) {
    writeFileSync(out, content.endsWith('\n') ? content : `${content}\n`);
    io.stderr(`alignment-radar: wrote ${out}`);
  } else io.stdout(content);
}

/** Blank templates. @param {string} format */
export function template(format) {
  if (format === 'json') {
    return JSON.stringify({ survey: { title: 'Q1 planning', date: '', questions: DEFAULT_QUESTIONS.map((q) => q.id) }, responses: [{ name: '', role: '', answers: Object.fromEntries(DEFAULT_QUESTIONS.map((q) => [q.id, ''])) }] }, null, 2);
  }
  return `name,role,${DEFAULT_QUESTIONS.map((q) => `"${q.label}"`).join(',')}\n`;
}

/**
 * Run the CLI.
 * @param {string[]} argv
 * @param {IO} io
 * @returns {Promise<number>}
 */
export async function main(argv, io) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (e) {
    io.stderr(`alignment-radar: ${/** @type {Error} */ (e).message}`);
    return 2;
  }
  const { opts, pos } = parsed;
  if (opts.version) {
    io.stdout(VERSION);
    return 0;
  }
  if (opts.help || !pos.length) {
    io.stdout(HELP);
    return opts.help ? 0 : 2;
  }
  try {
    const format = opts.format ?? 'text';
    const cmd = pos[0];
    if (cmd === 'questions') {
      emit(format === 'json' ? JSON.stringify(DEFAULT_QUESTIONS.map(({ id, label, short, hint }) => ({ id, label, short, hint })), null, 2) : DEFAULT_QUESTIONS.map((q, i) => `${i + 1}. ${q.label}\n   ${q.hint}`).join('\n'), opts.out, io);
      return 0;
    }
    if (cmd === 'template') {
      emit(template(format === 'json' ? 'json' : 'csv'), opts.out, io);
      return 0;
    }
    if (cmd === 'web') {
      const port = opts.port !== undefined ? Number(opts.port) : 8787;
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError('--port must be 0-65535');
      const { url } = await serve(PKG_ROOT, port);
      io.stderr(`alignment-radar web app: ${url}  (local only, no network calls; Ctrl+C to stop)`);
      await new Promise(() => {});
      return 0;
    }
    if (!['text', 'json', 'md', 'markdown', 'html'].includes(format)) throw new UsageError(`--format must be text, json, md or html (got ${format})`);
    let failUnder;
    if (opts.failUnder !== undefined) {
      failUnder = Number(opts.failUnder);
      if (!Number.isFinite(failUnder) || failUnder < 0 || failUnder > 100) throw new UsageError('--fail-under must be a number from 0 to 100');
    }

    const suggest = cmd === 'suggest-synonyms';
    const demo = cmd === 'demo';
    const files = demo ? [join(PKG_ROOT, 'examples', 'leadership-offsite.json')] : suggest ? pos.slice(1) : pos;
    if (!files.length) throw new UsageError('No input files.');
    const inputs = [];
    for (const f of files) inputs.push(parseInput(f === '-' ? await readStdin() : readText(f), demo ? 'examples/leadership-offsite.json' : f === '-' ? 'stdin' : f));
    let survey = mergeSurveys(inputs);
    if (opts.title) survey.title = String(opts.title).slice(0, 120);
    if (opts.redact || opts.redactNames) survey = redactSurvey(survey, { names: opts.redactNames ? String(opts.redactNames).split(',') : [] });
    const synonyms = opts.synonyms ? loadSynonyms(opts.synonyms) : undefined;
    const report = analyse(survey, { synonyms, version: VERSION });
    const color = useColor(opts, io);

    if (opts.llm || suggest) {
      const provider = detectProvider(io.env, opts.llm);
      if (!provider) {
        io.stderr('alignment-radar: --llm needs ANTHROPIC_API_KEY, OPENAI_API_KEY (+ OPENAI_BASE_URL) or OLLAMA_HOST.');
        if (suggest) return 2;
      } else {
        const target = describeTarget(provider, io.env, opts.llmModel);
        const user = suggest ? answersText(report) : buildCommentaryPrompt(report);
        io.stderr(`alignment-radar: sending ${user.length} characters (answers with roles instead of names${suggest ? '' : ', plus the computed numbers'}) to ${provider} at ${target.host} (model ${target.model}). The numbers are not affected.`);
        try {
          const reply = await chat(suggest ? SYNONYM_PROMPT : COMMENTARY_PROMPT, user, { provider, model: opts.llmModel, env: io.env, fetchImpl: io.fetchImpl });
          if (suggest) {
            emit(JSON.stringify(parseSynonymReply(reply), null, 2), opts.out, io);
            io.stderr('alignment-radar: review the groups, then pass the file back with --synonyms.');
            return 0;
          }
          report.commentary = reply;
        } catch (e) {
          io.stderr(`alignment-radar: LLM request failed: ${/** @type {Error} */ (e).message}`);
          if (suggest) return 2;
        }
      }
    }

    if (opts.quiet) io.stdout(`${Math.round(report.overall * 100)}% ${report.verdict}`);
    else if (format === 'json') emit(JSON.stringify(report, null, 2), opts.out, io);
    else if (format === 'md' || format === 'markdown') emit(renderMarkdown(report), opts.out, io);
    else if (format === 'html') emit(renderHtml(report), opts.out, io);
    else emit(renderTerminal(report, { color }), opts.out, io);

    if (demo && !opts.quiet) io.stdout('  Try it on your own team:  npx alignment-radar web   (collect answers, then analyse)\n');
    if (opts.card) {
      writeFileSync(opts.card, renderCard(report));
      io.stderr(`alignment-radar: wrote share card ${opts.card}`);
    }
    if (opts.badge) {
      const b = badge(report);
      io.stderr(`  URL:      ${b.url}\n  Markdown: ${b.markdown}`);
    }
    if (opts.badgeJson) {
      writeFileSync(opts.badgeJson, `${JSON.stringify(badgeEndpoint(report), null, 2)}\n`);
      io.stderr(`alignment-radar: wrote badge endpoint JSON ${opts.badgeJson}`);
    }
    if (failUnder !== undefined && report.overall * 100 < failUnder) {
      io.stderr(`alignment-radar: overall alignment ${Math.round(report.overall * 100)}% is under ${failUnder}%.`);
      return 1;
    }
    return 0;
  } catch (e) {
    const err = /** @type {NodeJS.ErrnoException} */ (e);
    if (err.code === 'ENOENT') io.stderr(`alignment-radar: file not found: ${err.path ?? ''}`);
    else io.stderr(`alignment-radar: ${err.message}`);
    return 2;
  }
}
