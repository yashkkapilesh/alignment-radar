import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseInput, mergeSurveys, InputError, LIMITS } from '../src/parse.js';
import { questionForHeader } from '../src/questions.js';
import { read } from './helpers.js';

test('CSV parser handles quotes, escaped quotes, newlines, BOM and CRLF', () => {
  const rows = parseCsv('﻿a,b\r\n"x, y","he said ""hi""\nthen"\r\n');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'he said "hi"\nthen']]);
});

test('CSV parser detects semicolons', () => {
  assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
});

test('headers map to questions by wording, most specific first', () => {
  assert.equal(questionForHeader('What is the biggest risk to our goal?'), 'risk');
  assert.equal(questionForHeader('What are we explicitly not doing?'), 'notdoing');
  assert.equal(questionForHeader('How will we know we succeeded?'), 'metric');
  assert.equal(questionForHeader('What is our single top priority?'), 'priority');
  assert.equal(questionForHeader('not_doing'), 'notdoing');
  assert.equal(questionForHeader('Timestamp'), null);
});

test('Google Forms style CSV parses names, roles and answers', () => {
  const s = parseInput(read('examples/checkout-squad.csv'), 'squad.csv');
  assert.equal(s.responses.length, 6);
  assert.equal(s.responses[0].name, 'Ines Moreau');
  assert.equal(s.responses[0].role, 'Product Manager');
  assert.match(s.responses[0].answers.notdoing, /Apple Pay/);
});

test('CSV without question columns is rejected with a helpful message', () => {
  assert.throws(() => parseInput('name,colour\nA,blue\n'), (e) => e instanceof InputError && /matched 0/.test(e.message));
});

test('a single web-form response parses', () => {
  const s = parseInput(JSON.stringify({ alignmentRadar: 1, survey: 'Q1', name: 'A', role: 'PM', answers: { goal: 'x', not_doing: 'mobile' } }));
  assert.equal(s.title, 'Q1');
  assert.equal(s.responses[0].answers.notdoing, 'mobile');
  assert.equal(s.responses[0].answers.metric, '');
});

test('merging web-form files disambiguates repeated names', () => {
  const one = JSON.stringify({ name: 'Alex', answers: { goal: 'a' } });
  const m = mergeSurveys([parseInput(one, '1.json'), parseInput(one, '2.json')]);
  assert.deepEqual(m.responses.map((r) => r.name), ['Alex', 'Alex (2)']);
});

test('custom questions are validated', () => {
  assert.throws(() => parseInput(JSON.stringify({ questions: ['goal', 'risk'], responses: [] })), /3 to 8/);
  const s = parseInput(JSON.stringify({ questions: ['goal', 'risk', { id: 'who', label: 'Who is the customer?', short: 'Customer' }], responses: [{ name: 'a', answers: { who: 'SMB' } }] }));
  assert.equal(s.questions[2].short, 'Customer');
  assert.equal(s.responses[0].answers.who, 'SMB');
});

test('oversized and invalid input is refused', () => {
  assert.throws(() => parseInput('x'.repeat(LIMITS.chars + 1)), /limit/);
  assert.throws(() => parseInput('{nope'), /not valid JSON/);
});

test('answers are cleaned of control characters and capped', () => {
  const s = parseInput(JSON.stringify([{ name: 'a\u001b[31m', answers: { goal: `x\u0007${'y'.repeat(5000)}` } }]));
  assert.ok(!s.responses[0].answers.goal.includes('\u0007'));
  assert.equal(s.responses[0].answers.goal.length, LIMITS.answerChars);
});
