import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main, parseArgs } from '../src/node/cli.js';
import { createWebServer } from '../src/node/serve.js';
import { chat, parseSynonymReply, checkEndpoint, detectProvider, buildCommentaryPrompt } from '../src/node/llm.js';
import { review } from '../src/index.js';
import { ROOT, read } from './helpers.js';

function io(env = {}) {
  const out = { stdout: '', stderr: '' };
  return { out, io: { stdout: (s) => (out.stdout += `${s}\n`), stderr: (s) => (out.stderr += `${s}\n`), env, isTTY: false } };
}
const ex = join(ROOT, 'examples', 'leadership-offsite.json');

test('arg parser handles values, inline values and the optional --llm provider', () => {
  const { opts, pos } = parseArgs(['a.json', '--format=json', '--llm', 'ollama', '-o', 'x']);
  assert.deepEqual(pos, ['a.json']);
  assert.equal(opts.format, 'json');
  assert.equal(opts.llm, 'ollama');
  assert.throws(() => parseArgs(['--nope']), /Unknown option/);
});

test('demo runs keyless and prints the finding', async () => {
  const { out, io: x } = io();
  assert.equal(await main(['demo', '--no-color'], x), 0);
  assert.match(out.stdout, /33%  agree on the success metric/);
});

test('--fail-under gates CI with exit 1', async () => {
  const { io: x } = io();
  assert.equal(await main([ex, '-q', '--fail-under', '60'], x), 1);
  assert.equal(await main([ex, '-q', '--fail-under', '40'], io().io), 0);
});

test('writes json, html, card and badge files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ar-'));
  const { io: x } = io();
  assert.equal(await main([ex, '-f', 'json', '-o', join(dir, 'r.json'), '--card', join(dir, 'c.svg'), '--badge-json', join(dir, 'b.json')], x), 0);
  assert.equal(JSON.parse(readFileSync(join(dir, 'r.json'), 'utf8')).n, 9);
  assert.ok(existsSync(join(dir, 'c.svg')));
  assert.equal(JSON.parse(readFileSync(join(dir, 'b.json'), 'utf8')).message, '51%');
});

test('usage errors exit 2', async () => {
  assert.equal(await main([ex, '-f', 'pdf'], io().io), 2);
  assert.equal(await main(['missing.json'], io().io), 2);
  assert.equal(await main([], io().io), 2);
});

test('--redact hides names in output', async () => {
  const { out, io: x } = io();
  await main([ex, '--redact', '-f', 'md'], x);
  assert.ok(!out.stdout.includes('Tom Becker'));
  assert.match(out.stdout, /Head of Sales/);
});

test('--llm without a key warns and still reports', async () => {
  const { out, io: x } = io();
  assert.equal(await main([ex, '--llm', '-q'], x), 0);
  assert.match(out.stderr, /needs ANTHROPIC_API_KEY/);
});

test('LLM commentary uses a recorded fixture and never changes numbers', async () => {
  /** @type {any[]} */
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Talk about the metric first.' }] }) };
  };
  const { out, io: x } = io({ ANTHROPIC_API_KEY: 'test-key' });
  x.fetchImpl = /** @type {any} */ (fetchImpl);
  assert.equal(await main([ex, '--llm', '-f', 'json'], x), 0);
  const r = JSON.parse(out.stdout);
  assert.equal(r.commentary, 'Talk about the metric first.');
  assert.equal(r.overall, 0.511);
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.ok(!calls[0].init.body.includes('Tom Becker'), 'names are not sent');
  assert.match(out.stderr, /sending \d+ characters/);
});

test('LLM helpers: provider detection, HTTPS only, reply parsing', async () => {
  assert.equal(detectProvider({ OPENAI_API_KEY: 'k' }, true), 'openai');
  assert.equal(detectProvider({}, true), null);
  assert.throws(() => checkEndpoint('http://example.com/v1'), /non-HTTPS/);
  assert.ok(checkEndpoint('http://localhost:11434'));
  assert.deepEqual(parseSynonymReply('Here: {"retention": ["NRR", "churn", "churn"], "x": ["one"]}'), { retention: ['nrr', 'churn'] });
  const r = review([{ text: read('examples/leadership-offsite.json') }]);
  assert.match(buildCommentaryPrompt(r), /<answers>/);
  const fetchImpl = async () => ({ ok: false, status: 500, json: async () => ({}) });
  await assert.rejects(chat('s', 'u', { provider: 'ollama', env: {}, fetchImpl: /** @type {any} */ (fetchImpl) }), /HTTP 500/);
});

test('web server serves web/ and src/ only, with CSP, and blocks traversal', async () => {
  const server = createWebServer(ROOT);
  await new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(undefined)));
  const addr = /** @type {any} */ (server.address());
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    const ok = await fetch(`${base}/web/index.html`);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    for (const bad of ['/package.json', '/web/../package.json', '/src/%2e%2e/package.json', '/examples/leadership-offsite.json']) {
      assert.equal((await fetch(base + bad)).status, 404, bad);
    }
    assert.equal((await fetch(`${base}/web/`, { method: 'POST' })).status, 405);
  } finally {
    server.close();
  }
});
