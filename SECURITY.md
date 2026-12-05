# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security > Report a vulnerability** on https://github.com/yashkkapilesh/alignment-radar (private vulnerability reporting). Do not open a public issue.

We aim to acknowledge reports within **3 business days**, give an initial assessment within **7 days**, and ship a fix for confirmed high-severity issues within **30 days**. We will credit you in the release notes unless you prefer otherwise.

## Scope

In scope: the CLI, the alignment engine, all renderers (HTML, SVG, Markdown, terminal), the web app in `web/`, the local server (`alignment-radar web`), and the optional LLM client.

Out of scope: vulnerabilities in third-party LLM providers, and issues that require an attacker to already control your machine .

## Threat model (local-first)

- **Input files are untrusted.** Files are size-capped (2 MB, 400 respondents, 1,000 characters per answer), parsed by a hand-written CSV/JSON reader, and never executed. No `eval`, no dynamic code, no shell.
- **Output is escaped.** All user-derived text is escaped in HTML and SVG; the HTML report ships with `default-src 'none'; style-src 'unsafe-inline'; img-src data:` and no scripts. Terminal output strips control characters so an answer cannot inject escape sequences. Markdown output escapes HTML and table syntax.
- **People data.** Answers are opinions of named colleagues. Reports say so in the footer; `--redact` replaces names with roles and scrubs e-mails and phone numbers. LLM requests send roles, never names.
- **Web app.** Static files only, strict CSP (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:`), no network requests, no third-party code, DOM built with `textContent` only. `alignment-radar web` binds to 127.0.0.1, serves only `web/` and `src/`, and rejects path traversal.
- **Network.** None by default. `--llm` is opt-in, prints exactly what is sent and where before sending, requires HTTPS for remote providers (plain HTTP only for localhost), and times out after 60 s. API keys are read from environment variables only and never written to disk or logs.
