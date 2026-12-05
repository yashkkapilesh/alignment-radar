# Changelog

## Unreleased

- Improve report navigation, keyboard focus, mobile controls, and print behavior while retaining the tool-specific visual system.

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-05

### Added
- Deterministic alignment engine: synonym concepts, stopwords and stemming, TF-IDF cosine similarity, average-linkage camps, consensus and distance per person and question.
- Five standard questions (goal, top priority, success metric, biggest risk, what we will not do) and support for 3 to 8 custom questions.
- Inputs: survey JSON, one JSON file per respondent from the web form, CSV exports (Google Forms, Typeform, Microsoft Forms, spreadsheets).
- Findings: splits, scattered answers, blanks, people who see it differently, the pair furthest apart, and what is already shared, each with a plain-words fix.
- Outputs: terminal, JSON, Markdown, self-contained HTML report with a radar and a person-by-question heatmap, 1200x630 SVG share card, shields.io badge and endpoint JSON.
- Local web app with a survey form (downloads one JSON per person) and an analyser, served by `alignment-radar web`.
- `--redact`, `--redact-names`, `--synonyms`, `--fail-under`.
- Optional BYOK commentary and synonym suggestions (Anthropic, OpenAI-compatible, Ollama). Never changes a number.
- Agent Skill in `skill/alignment-radar/`.

[Unreleased]: https://github.com/yashkkapilesh/alignment-radar/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/yashkkapilesh/alignment-radar/releases/tag/v0.1.0
