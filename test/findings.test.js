import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review } from '../src/index.js';
import { read, survey } from './helpers.js';

const kinds = (r) => r.findings.map((f) => f.kind);

test('split rule flags priority and risk on the offsite', () => {
  const r = review([{ text: read('examples/leadership-offsite.json') }]);
  assert.deepEqual(r.findings.filter((f) => f.kind === 'split').map((f) => f.question), ['priority', 'risk']);
  assert.ok(r.findings.every((f) => f.fix.length > 10));
});

test('blank rule needs at least two blanks and 20%', () => {
  const rows = [
    ['a', '', 'retention', 'ai', 'nrr', 'hiring', ''],
    ['b', '', 'retention', 'ai', 'nrr', 'hiring', '?'],
    ['c', '', 'retention', 'ai', 'nrr', 'hiring', 'mobile'],
  ];
  assert.ok(kinds(review([{ text: survey(rows) }])).includes('blank'));
  rows[1][6] = 'mobile';
  assert.ok(!kinds(review([{ text: survey(rows) }])).includes('blank'));
});

test('a well aligned team gets shared findings and no different-view', () => {
  const r = review([{ text: read('examples/checkout-squad.csv') }]);
  assert.ok(!kinds(r).includes('different-view'));
  assert.ok(kinds(r).filter((k) => k === 'shared').length >= 4);
});

test('findings never contain judgemental words about people', () => {
  const r = review([{ text: read('examples/leadership-offsite.json') }]);
  assert.ok(!/wrong|bad|blame|fault|confused/i.test(JSON.stringify(r.findings)));
});
