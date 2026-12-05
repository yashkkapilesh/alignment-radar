import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terms, stem, fold, isNonAnswer, buildLexicon } from '../src/text.js';
import { tfidf, cosine, centroid } from '../src/vector.js';
import { cluster, cohesion } from '../src/cluster.js';

const toks = (/** @type {string} */ s, lex) => terms(s, lex).map((t) => t.token);

test('fold lowercases and strips punctuation, urls and emails', () => {
  assert.equal(fold('Grow NRR, see https://x.io or a@b.co — now!'), 'grow nrr see or now');
});

test('stem joins plural and gerund forms', () => {
  assert.equal(stem('integrations'), stem('integration'));
  assert.equal(stem('shipping'), 'ship');
  assert.equal(stem('boss'), 'boss');
  assert.equal(stem('q1'), 'q1');
});

test('synonym phrases map to one concept', () => {
  assert.deepEqual(toks('NRR'), ['#retention']);
  assert.deepEqual(toks('net revenue retention'), ['#retention']);
  assert.deepEqual(toks('reduce churn'), ['reduce', '#retention']);
});

test('multi-word phrases win over single words', () => {
  assert.deepEqual(toks('new markets'), ['#international']);
  assert.deepEqual(toks('mobile app'), ['#mobile']);
});

test('stopwords and numbers are dropped', () => {
  assert.deepEqual(toks('We will hit 115% by Q1'), ['hit']);
});

test('non-answers are detected', () => {
  for (const s of ['', '  ', '?', 'Not sure', "don't know", 'N/A', 'TBD.']) assert.ok(isNonAnswer(s), s);
  assert.ok(!isNonAnswer('Mobile app'));
});

test('user synonyms extend and override the lexicon', () => {
  const lex = buildLexicon({ 'north star': ['weekly invoices sent', 'wis'] });
  assert.deepEqual(toks('WIS', lex), ['#north-star']);
  assert.equal(lex.labels['north-star'], 'north star');
});

test('tfidf vectors are unit length and cosine is symmetric', () => {
  const v = tfidf([['a', 'b'], ['a', 'c'], ['d']]);
  const len = Math.sqrt([...v[0].values()].reduce((s, x) => s + x * x, 0));
  assert.ok(Math.abs(len - 1) < 1e-9);
  assert.equal(cosine(v[0], v[1]), cosine(v[1], v[0]));
  assert.equal(cosine(v[0], v[2]), 0);
  assert.equal(cosine(new Map(), v[0]), 0);
});

test('concept tokens weigh double', () => {
  const [v] = tfidf([['#retention', 'grow']]);
  assert.ok(/** @type {number} */ (v.get('#retention')) > /** @type {number} */ (v.get('grow')));
});

test('centroid of identical vectors is the vector', () => {
  const [a] = tfidf([['x', 'y']]);
  const c = centroid([a, a]);
  assert.ok(Math.abs(cosine(a, c) - 1) < 1e-9);
});

test('average-linkage clustering groups similar items deterministically', () => {
  const sim = [
    [1, 0.9, 0.1, 0],
    [0.9, 1, 0.2, 0],
    [0.1, 0.2, 1, 0.8],
    [0, 0, 0.8, 1],
  ];
  assert.deepEqual(cluster(sim, 0.25), [[0, 1], [2, 3]]);
  assert.deepEqual(cluster(sim, 0.95), [[0], [1], [2], [3]]);
  assert.ok(Math.abs(cohesion(sim, [0, 1]) - 0.9) < 1e-9);
});
