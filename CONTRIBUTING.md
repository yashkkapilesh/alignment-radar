# Contributing to alignment-radar

Thanks for helping. The engine is small, deterministic and pluggable: most useful contributions are data (synonyms, stopwords) or one small finding rule with tests.

## Dev setup

```bash
git clone https://github.com/yashkkapilesh/alignment-radar && cd alignment-radar
node bin/alignment-radar.js demo      # Node >= 20, no npm install needed: zero dependencies
npm test                              # node --test
npm run lint                          # syntax, whitespace, no eval, browser-safe engine
node scripts/build-examples.js        # regenerate examples/output and web/examples.js
node bin/alignment-radar.js web       # web app on http://127.0.0.1:8787/web/
```

## Layout

| Path | What |
| --- | --- |
| `src/questions.js` | The five standard questions and CSV header matching |
| `src/parse.js` | CSV and JSON input, limits, merging |
| `src/text.js`, `src/lexicon/` | Normalisation, synonym concepts, stopwords, stemming |
| `src/vector.js`, `src/cluster.js` | TF-IDF, cosine, average-linkage clustering |
| `src/analyze.js` | Camps, consensus, distances, headline |
| `src/findings.js` | Finding rules (one function each) |
| `src/render/` | Terminal, Markdown, HTML, SVG card, radar, badge (browser-safe) |
| `src/node/` | CLI, file reading, optional LLM client, local web server |
| `web/` | The survey form and analyser (imports `src/` directly) |

## Add a synonym group

Edit `src/lexicon/synonyms.js`. Add phrases in lowercase; multi-word phrases match before single words, and the first group that claims a phrase wins. Add a test in `test/text.test.js` that the phrases map to one concept, and one that a similar-looking but different idea does not. Re-run `node scripts/build-examples.js` and check the example numbers still make sense.

## Add a finding rule

A rule is a pure function `(report) => Finding[]` in `src/findings.js`, appended to `FINDING_RULES`. Give every finding a plain-words `fix`. Add tests in `test/findings.test.js` for "flags" and "does not flag". Findings describe answers and positions, never judge people.

## Record the demo

Install [vhs](https://github.com/charmbracelet/vhs) and run `vhs docs/demo.tape`.

## Pull requests

Keep them small, keep `npm run lint && npm test` green, commit regenerated examples, and follow the [Code of Conduct](CODE_OF_CONDUCT.md).
