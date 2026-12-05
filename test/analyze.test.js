import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review, analyse, parseInput, verdictFor, redactSurvey, scrub } from '../src/index.js';
import { read, survey } from './helpers.js';

const offsite = () => review([{ text: read('examples/leadership-offsite.json'), name: 'offsite' }]);

test('the offsite example: headline names the weakest question', () => {
  const r = offsite();
  assert.equal(r.n, 9);
  assert.equal(r.lowest, 'metric');
  assert.equal(r.headline, 'Only 33% agree on the success metric');
  assert.equal(r.verdict, 'Split');
});

test('the offsite example: the goal is shared through synonyms', () => {
  const goal = offsite().questions.find((q) => q.id === 'goal');
  assert.equal(goal?.alignedCount, 7);
  assert.match(goal?.consensus ?? '', /retention/);
});

test('the offsite example: priority and risk are splits', () => {
  const r = offsite();
  assert.deepEqual(r.questions.filter((q) => q.split).map((q) => q.id), ['priority', 'risk']);
});

test('the person who disagrees most is flagged, with distances in range', () => {
  const r = offsite();
  const tom = r.people.find((p) => p.name === 'Tom Becker');
  assert.equal(tom?.alignedCount, 0);
  assert.ok(tom?.outlier);
  for (const p of r.people) for (const d of p.distance) assert.ok(d >= 0 && d <= 1);
});

test('blanks count against alignment and sit at distance 1', () => {
  const r = offsite();
  const nd = r.questions.find((q) => q.id === 'notdoing');
  assert.equal(nd?.blank, 2);
  const tom = r.people.find((p) => p.name === 'Tom Becker');
  assert.equal(tom?.distance[4], 1);
});

test('analysis is deterministic', () => {
  assert.deepEqual(offsite(), offsite());
});

test('respondent order does not change the numbers', () => {
  const data = JSON.parse(read('examples/leadership-offsite.json'));
  const a = analyse(parseInput(JSON.stringify(data)));
  data.responses.reverse();
  const b = analyse(parseInput(JSON.stringify(data)));
  assert.equal(a.overall, b.overall);
  assert.deepEqual(a.questions.map((q) => q.aligned), b.questions.map((q) => q.aligned));
});

test('identical answers give 100% alignment', () => {
  const row = (n) => [n, 'PM', 'Grow retention', 'AI matching', 'NRR', 'Competitors', 'Mobile app'];
  const r = review([{ text: survey([row('a'), row('b'), row('c')]) }]);
  assert.equal(r.overall, 1);
  assert.equal(r.verdict, 'Aligned');
  assert.match(r.headline, /agrees: 100%/);
});

test('completely different answers give no consensus', () => {
  const r = review([{ text: survey([
    ['a', '', 'retention', 'mobile', 'nps', 'security', 'pricing'],
    ['b', '', 'enterprise', 'reliability', 'revenue', 'hiring', 'partners'],
    ['c', '', 'activation', 'integrations', 'uptime', 'competitors', 'new markets'],
  ]) }]);
  assert.equal(r.overall, 0);
  assert.ok(r.questions.every((q) => q.noConsensus));
  assert.match(r.headline, /^No two people agree/);
});

test('fewer than two respondents is an error', () => {
  assert.throws(() => review([{ text: survey([['a', '', 'x', 'y', 'z', 'w', 'v']]) }]), /at least 2/);
});

test('verdict bands', () => {
  assert.equal(verdictFor(0.8), 'Aligned');
  assert.equal(verdictFor(0.6), 'Mostly aligned');
  assert.equal(verdictFor(0.4), 'Split');
  assert.equal(verdictFor(0.1), 'Not aligned');
});

test('custom synonyms can merge camps', () => {
  const rows = [['a', '', 'grow GMV', 'x', 'x', 'x', 'x'], ['b', '', 'gross merchandise value', 'x', 'x', 'x', 'x'], ['c', '', 'hiring', 'x', 'x', 'x', 'x']];
  const before = review([{ text: survey(rows) }]).questions[0].alignedCount;
  const after = review([{ text: survey(rows) }], { synonyms: { gmv: ['gross merchandise value'] } }).questions[0].alignedCount;
  assert.ok(after > before);
});

test('redaction replaces names with roles and scrubs answers', () => {
  const s = parseInput(survey([['Ana Lopez', 'PM', 'Ask Ana at ana@x.io or +44 20 7946 0958', 'x', 'x', 'x', 'x'], ['Bo', 'PM', 'Lopez says retention', 'x', 'x', 'x', 'x']]));
  const r = redactSurvey(s);
  assert.deepEqual(r.responses.map((p) => p.name), ['PM 1', 'PM 2']);
  assert.ok(!/Ana|Lopez|ana@x|7946/.test(JSON.stringify(r.responses)));
});

test('scrub removes extra listed names on word boundaries only', () => {
  assert.equal(scrub('Sam asked Samantha', ['Sam']), '[name] asked Samantha');
});
