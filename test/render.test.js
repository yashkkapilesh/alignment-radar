import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review } from '../src/index.js';
import { renderCard, renderHtml, renderMarkdown, renderTerminal, badge, badgeEndpoint, esc, escMd, fitText, ellipsize, textWidth, heatStep, layoutDots, hero, renderRadarSvg } from '../src/render/index.js';
import { read, survey } from './helpers.js';

const offsite = review([{ text: read('examples/leadership-offsite.json'), name: 'examples/leadership-offsite.json' }]);
const evil = '<script>alert(1)</script>"&\u001b[31m';
const hostile = review([{ text: survey([
  [evil, evil, `${evil} retention`, 'AI', 'NRR', 'hiring', 'mobile'],
  ['B', 'PM', 'retention', 'AI', 'NRR', 'hiring', 'mobile'],
  ['C', 'PM', 'retention', 'AI', 'NRR', 'hiring', 'mobile'],
], evil) }]);

test('card is a full-size 1200x630 SVG with a full-bleed background', () => {
  const svg = renderCard(offsite);
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630"/);
  assert.match(svg, /<rect width="1200" height="630" fill="#E4572E"\/>/);
  assert.match(svg, /@font-face/);
  assert.ok(!/<script|href=|xlink/.test(svg));
});

test('every renderer escapes hostile text', () => {
  for (const out of [renderCard(hostile), renderHtml(hostile), renderRadarSvg(hostile)]) {
    assert.ok(!out.includes('<script>alert'), 'raw script tag');
    assert.ok(!out.includes('\u001b'));
  }
  assert.ok(!renderMarkdown(hostile).includes('<script>'));
  assert.ok(!renderTerminal(hostile, { color: false }).includes('\u001b'));
});

test('HTML report has a strict CSP and no scripts', () => {
  const html = renderHtml(offsite);
  assert.match(html, /content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:"/);
  assert.ok(!/<script/i.test(html));
  assert.match(html, /data-theme=dark|prefers-color-scheme:dark/);
  assert.match(html, /Part of the PM tools family/);
});

test('HTML report shows the finding as the title and every person in the heatmap', () => {
  const html = renderHtml(offsite);
  assert.match(html, /<h1>Only 33% agree on the success metric<\/h1>/);
  for (const p of offsite.people) assert.ok(html.includes(esc(p.name)));
});

test('terminal output fits 80 columns and respects colour off', () => {
  const t = renderTerminal(offsite, { color: false });
  for (const l of t.split('\n')) assert.ok([...l].length <= 80, l);
  assert.ok(!t.includes('\u001b'));
  assert.ok(renderTerminal(offsite, { color: true }).includes('\u001b['));
});

test('escape helpers', () => {
  assert.equal(esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(escMd('a|b*c'), 'a\\|b\\*c');
});

test('text fitting shrinks then truncates with an ellipsis', () => {
  const short = fitText('Short', { maxWidth: 500, maxSize: 54, minSize: 38, maxLines: 2 });
  assert.equal(short.size, 54);
  const long = fitText('word '.repeat(80), { maxWidth: 500, maxSize: 54, minSize: 38, maxLines: 2 });
  assert.equal(long.size, 38);
  assert.ok(long.truncated && long.lines[1].endsWith('…'));
  for (const l of long.lines) assert.ok(textWidth(l, 38, 800) <= 500);
  assert.ok(textWidth(ellipsize('x'.repeat(200), 100, 20), 20) <= 100);
});

test('heat steps cover the range', () => {
  assert.deepEqual([0, 0.3, 0.5, 0.7, 1].map(heatStep), [0, 1, 2, 3, 4]);
});

test('radar dots never overlap and stay near the scope', () => {
  const dots = layoutDots(offsite, { cx: 300, cy: 300, R: 180, dot: 7 });
  assert.equal(dots.length, offsite.n * offsite.questions.length);
  for (let i = 0; i < dots.length; i++) {
    assert.ok(Math.hypot(dots[i].x - 300, dots[i].y - 300) <= 180 + 40);
    for (let j = i + 1; j < dots.length; j++) assert.ok(Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y) >= 14);
  }
});

test('hero picks the weakest question when it is under half', () => {
  assert.deepEqual(hero(offsite), { value: '33%', text: 'agree on the success metric' });
});

test('badge URL and endpoint JSON', () => {
  const b = badge(offsite);
  assert.equal(b.url, 'https://img.shields.io/badge/team%20alignment-51%25-yellow'.replace('yellow', b.color));
  assert.deepEqual(badgeEndpoint({ overall: 0.9 }), { schemaVersion: 1, label: 'team alignment', message: '90%', color: 'brightgreen' });
});

test('committed examples are up to date', () => {
  assert.equal(read('examples/output/leadership-offsite-card.svg'), renderCard(offsite));
});
