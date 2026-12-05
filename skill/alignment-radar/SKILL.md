---
name: alignment-radar
description: Measure whether a team actually agrees on strategy with the alignment-radar CLI (five questions: goal, top priority, success metric, biggest risk, what we will not do; deterministic camps, per-question agreement, people who see it differently, a radar and heatmap report). Use when someone asks "are we aligned?", "do we agree on the goal?", wants to analyse an alignment or offsite survey, a leadership pulse, OKR kickoff answers, a CSV/Google Forms export of strategy answers, or wants to set up such a survey.
---

# alignment-radar: do we actually agree?

The numbers come from code, not from you. Run the CLI first so the same answers always give the same result, then add your judgement on top. Never invent percentages.

## 1. Collect or locate answers

- Existing answers: a CSV export (one row per person, one column per question) or JSON.
- No answers yet: run `npx -y alignment-radar web` and send people to `http://127.0.0.1:8787/web/#answer&title=Q1%20planning` (or host `web/` statically). Each person downloads one JSON file; pass all of them to the CLI.
- Blank templates: `npx -y alignment-radar template` (CSV) or `-f json`.

## 2. Run the deterministic analysis

```bash
npx -y alignment-radar answers.csv -f json > /tmp/alignment.json     # machine-readable
npx -y alignment-radar answers.csv                                     # terminal summary
npx -y alignment-radar answers/*.json -f html -o report.html --card card.svg
```

Add `--redact` when the output will be shared beyond the people who answered. Add `--synonyms team.json` if the team uses its own vocabulary (`{"concept": ["phrase", ...]}`). If `npx` cannot reach the registry but the repo is local, run `node <repo>/bin/alignment-radar.js`.

## 3. Read the JSON

`overall` (0-1), `verdict`, `headline`, `questions[]` (`aligned`, `alignedCount`, `camps[]` with `label`, `size`, `quote`, `split`, `blank`), `people[]` (`distance[]` per question, `alignedCount`, `outlier`), `findings[]` (`title`, `detail`, `fix`, `severity`).

## 4. Write your response

```
# <headline>  (<overall>% aligned overall, <verdict>)

## Where the team splits
- <question>: <camp sizes and labels>, quoting one answer per camp.

## Conversations to have this week
1. <the split or scatter with the biggest impact>: who should be in the room (by role) and the decision to make.

## What is already shared
- ...

## Commentary
One paragraph of your own judgement. Say if two camps might be compatible (for example retention and expansion), since the tool groups by meaning of words, not strategy.
```

Rules:
- Quote answers from the JSON; do not paraphrase them into something nobody said.
- Do not change the numbers. If you think two camps mean the same thing, say so and suggest a `--synonyms` entry.
- Talk about positions and answers, never about people's competence. Prefer roles over names when the audience is wider than the respondents.

## Fallback when the CLI cannot run

Group the answers to each question by meaning, by hand. Aligned = people in the largest group of two or more, divided by everyone who was asked (blanks included). Overall = the mean across questions. State clearly that this is a manual estimate, not the deterministic alignment-radar result.
