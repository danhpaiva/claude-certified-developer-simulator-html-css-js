<div align="center">

# Claude Certified Developer Simulator

**Practice exams for the Claude Certified Developer – Foundations (CCDV-F) and Professional (CCDV-P)**, in English and Portuguese.<br>
Plain HTML, CSS and JavaScript. No frameworks, no bundler, no server.

[![CI](https://github.com/danhpaiva/claude-certified-developer-simulator-html-css-js/actions/workflows/ci.yml/badge.svg)](https://github.com/danhpaiva/claude-certified-developer-simulator-html-css-js/actions/workflows/ci.yml)
[![Deploy](https://github.com/danhpaiva/claude-certified-developer-simulator-html-css-js/actions/workflows/deploy.yml/badge.svg)](https://github.com/danhpaiva/claude-certified-developer-simulator-html-css-js/actions/workflows/deploy.yml)
[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-c2410c?logo=github&logoColor=white)](https://danhpaiva.github.io/claude-certified-developer-simulator-html-css-js/)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
![Languages](https://img.shields.io/badge/languages-PT%20%7C%20EN-blue)

[**Open the simulator →**](https://danhpaiva.github.io/claude-certified-developer-simulator-html-css-js/)

[Português](README.md) · [English](README.en.md)

<img src="docs/screenshots/home-light.png" alt="Simulator home screen with the practice exams, PDF links and history" width="860">

</div>

> **Disclaimer:** unofficial study material with original questions. It does not reproduce real exam items (confidential under NDA) and is not affiliated with Anthropic. "Claude" is a trademark of Anthropic, PBC.

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [About the exams](#about-the-exams)
- [Multiple certifications](#multiple-certifications)
- [How the questions were made](#how-the-questions-were-made)
- [Run locally](#run-locally)
- [Tests and validation](#tests-and-validation)
- [CI/CD](#cicd)
- [Project structure](#project-structure)
- [Add a new practice exam](#add-a-new-practice-exam)
- [Roadmap](#roadmap)
- [Privacy](#privacy)
- [Contributing and reporting errors](#contributing-and-reporting-errors)
- [License](#license)

## Features

- **Two certifications, kept separate:** when you open the site you pick the exam (CCDV-F or CCDV-P). Practice exams, mistake training, statistics, history and export never mix, and a **Switch exam** button is on every screen.
- **Practice exams in each exam's format:** 70 items for CCDV-F (guide v1.1) and for CCDV-P (60 scored and 10 unscored, like the real exam). CCDV-F practice exams built for the previous guide (53 items) remain available, tagged "Guide v1.0". All in **English and Portuguese**. Switch language at any time, even mid-exam, without losing your answers.
- **Exam mode:** 120-minute timer and grading only at the end.
- **Study mode:** no time limit; check each answer and read the explanation, with the source link, right away.
- **Single-response and multiple-response** items ("Select N"). On multiple-response items you score only with the exact set, as in the real exam.
- **Question navigator**, flag for review, and keyboard shortcuts (`←` `→` navigate, `A`–`E` select, `F` flag).
- **Result by domain**, using the official blueprint weights, with a filterable review (all, wrong, flagged, unanswered) and JSON export.
- **Progress and history** saved in your browser. Close the tab and pick up later.
- **Export and import the history** (JSON, v3 format, per certification; v1 and v2 files are still imported) to take your progress to another browser. Import validates the type and range of every field, recomputes percentages, drops duplicates and reports how many items were accepted, repeated or rejected.
- **PDFs** of exam and answer key (PT and EN) for every practice exam, for offline study or printing.
- **Light and dark theme**, responsive layout and keyboard navigation.
- **Works offline:** after the first visit the site opens and the exams run without internet (service worker pre-caches the whole site). PDFs become available offline once opened.

## Screenshots

| Study mode: check and explanation | Result by domain and review |
| :---: | :---: |
| <img src="docs/screenshots/exam-study-dark.png" alt="Question with code in study mode, correct option highlighted and explanation with source" width="440"> | <img src="docs/screenshots/result-dark.png" alt="Exam result with percentage, pass reference and score by domain" width="440"> |

<div align="center">

**On mobile**

<img src="docs/screenshots/exam-mobile-dark.jpg" alt="Exam on a phone, with timer, progress and a multiple-response question" width="300">

</div>

## About the exams

> **Naming:** "**Day N · Exam M**" is the study order (plan day and exam number within the day). **D1 to D8** are the blueprint *domains*. They are different things.

### CCDV-F (Foundations)

The configuration follows the **CCDV-F Exam Guide v1.1** (effective December 7, 2026): **70 items, of which 60 are scored and 10 unscored** (the real exam does not identify them), single- and multiple-response ("Select N"), 120 minutes, scaled score from 100 to 1,000 with a cut score of **720**. New practice exams respect the domain weights:

| Domain | Weight (v1.1) | Items per exam (70) | Weight in guide v1.0 |
| --- | ---: | ---: | ---: |
| D1 · Agents & Workflows | 17% | 12 | 14.7% |
| D2 · Applications & Integration | 20% | 14 | 33.1% |
| D3 · Claude Code | 8% | 6 | 3.1% |
| D4 · Eval, Testing & Debugging | 10% | 7 | 2.6% |
| D5 · Model Selection & Optimization | 12% | 8 | 16.8% |
| D6 · Prompt & Context Engineering | 15% | 10 | 11.0% |
| D7 · Security & Safety | 8% | 6 | 8.1% |
| D8 · Tools & MCPs | 10% | 7 | 10.6% |

> The real exam score is scaled. The simulator shows a **72% correct** reference (≥ 44 of 60 scored items) only as a rough estimate, not as the official conversion.

**Practice exams for the previous guide (v1.0, July 2026):** the first 9 exams (Day 1 to Day 6) have 53 items and the old distribution (8 / 17 / 2 / 1 / 9 / 6 / 4 / 6). They remain valid for study, show a "Guide v1.0" tag, and are validated against the old format (`legacyGuides` in `data/certs.json`; `"guide": "1.0"` in the manifest). Statistics and "weak spots" use the current guide's weights. New CCDV-F exams must have 70 items, 10 of them marked `scored: false`, and the distribution 12 / 14 / 6 / 7 / 8 / 10 / 6 / 7.

### CCDV-P (Professional)

It follows the **CCDV-P Exam Guide v1.0** (November 2026): **70 items, of which 60 are scored and 10 unscored** (the real exam does not identify them), single- and multiple-response ("Select N"), **120 minutes**, scaled score with a cut score of **720** (100 to 1,000). The score report shows percent-correct per domain, but pass/fail comes from the total score.

| Domain | Weight | Items per exam |
| --- | ---: | ---: |
| D1 · Advanced Agent Architecture and Orchestration | 17% | 12 |
| D2 · Production Integration, Reliability, and Knowledge Grounding | 20% | 14 |
| D3 · Observability and Production Monitoring | 12% | 8 |
| D4 · Advanced Debugging and Incident Response | 10% | 7 |
| D5 · Evaluation Engineering and Quality Assurance | 12% | 8 |
| D6 · Cost and Latency Optimization at Scale | 8% | 6 |
| D7 · Runtime Guardrails and Production Security | 11% | 8 |
| D8 · Agent Fleet Operations for Software Delivery | 10% | 7 |

**Current state:** CCDV-P is published **with no practice exams yet** (it shows a "coming soon" badge with the blueprint, skills and exam format). Generating the questions is a separate step; the data contract it must meet is in [`docs/ccdv-p-data-contract.md`](docs/ccdv-p-data-contract.md) (Portuguese).

**Unscored items:** in the data, the generator flags them with `"scored": false`. They show up in the exam like any other question (the candidate cannot tell them apart), are graded and listed in the review, but **do not count toward the score, the percentage or the per-domain statistics**. Without the field every question counts (this is the CCDV-F case).

## Multiple certifications

- **Entry menu:** on the first visit the site shows one card per certification (name, code, items, duration, cut score, available practice exams and a summary of your history). Afterwards it opens straight on the last exam you chose; anyone who already had CCDV-F-only history lands there directly and is never stuck in the menu. **Switch exam** (header, on every screen) goes back to the menu.
- **Routes:** `#/` (menu), `#/ccdv-f/`, `#/ccdv-p/`, `#/<exam>/exam/<id>`, `#/<exam>/result/<id>`, `#/<exam>/train`, `#/<exam>/stats`. Old links (`#/exam/DIA1-SIM1`, `#/result/...`, `#/train`, `#/stats`) keep working and resolve to CCDV-F (or to the id's certification).
- **Ids:** `DIA{n}-SIM{m}` (CCDV-F, original format) and `P-DIA{n}-SIM{m}` (CCDV-P). They are globally unique, so storage and exported files need no extra namespace. The format rule lives in one module (`assets/js/ids.js`).
- **Saved data:** nothing is migrated or rewritten. Each attempt's certification is **derived from the id** (for a training session, from the questions it references); old history counts as CCDV-F.
- **Configuration:** `data/certs.json` defines, per certification, items, scored items, duration, cut score, percentage reference, domains (PT/EN name and weight), skills and where the manifest and exams live. Adding exams needs no code change.
- **Title and PWA:** the name is generic ("Claude Certified Developer Simulator"), since one install serves both exams; the tab title shows the code of the open exam.

## How the questions were made

The questions were written with the help of **Claude** and checked against the **official documentation**:

1. Every question cites the **source** (documentation page) that backs the answer, and the link appears in the explanation.
2. A second, independent review round compared the stem, the answer, **every wrong option** and the explanation with the cited page.
3. Model IDs, prices and fast-changing numbers were avoided.
4. An automated check prevents repeated stems across practice exams.

The platform changes often, so **there may be errors or items that became outdated**. When in doubt, the official documentation wins. See [how to report](#contributing-and-reporting-errors).

## Run locally

The site uses ES modules and `fetch`, so it needs a local server (opening the file straight from disk will not work):

```bash
npm run serve
# open http://localhost:8080
```

If the browser keeps showing an old version after you edit a `.js` file, do a hard reload (`Ctrl+Shift+R`). Running the site needs no install. Only the tests use a development dependency (`jsdom`); install it with `npm ci`.

## Tests and validation

```bash
npm test
```

It runs two checks (Node 20 or newer is the only requirement):

- **`check:js`:** syntax of every JavaScript module.
- **`validate`:** checks **each certification** against the rules in `data/certs.json` (8 domains with weights summing to 100; number of items and of scored items per exam; per-domain distribution; valid skills; ids in the certification's format); structure of each question; consistent number of answers; 4 options on single-response items and 5 on multiple-response; PT and EN with the same number of options; duplicate stems within each certification; answer-length bias; valid sources; existing PDFs; and `index.html` references. A certification may have zero exams.

## CI/CD

Two separate workflows:

| Workflow | When it runs | What it does |
| --- | --- | --- |
| [`ci.yml`](.github/workflows/ci.yml) | PRs and pushes on any branch | `check:js`, `validate`, unit tests, and `build` + `verify:build` |
| [`deploy.yml`](.github/workflows/deploy.yml) | push to `main` or manual | `npm test`, `build`, `verify:build` and publishing to GitHub Pages |

```mermaid
flowchart LR
  A["push to develop<br/>or PR"] --> B["ci.yml<br/>tests + build + verify"]
  B --> C{"PR approved"}
  C -->|"merge to main"| D["deploy.yml<br/>tests → build → verify"]
  D --> E[("GitHub Pages")]
```

One-time setup on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The published site includes only `index.html`, `assets/`, `data/`, `pdfs/`, the manifest, the service worker and the share image.

**What `npm run build` does** (produces `_site/` without touching the source): versions the CSS, the manifest and **every** import between JS modules with `?v=<commit hash>`; writes the cache version and the offline pre-cache list into `sw.js`; and copies the `og:image` file. `npm run verify:build` checks the result (every referenced file exists, every URL is versioned, the pre-cache covers every module).

**Testing offline locally:** the service worker is off on `localhost` so it does not hide your edits. To try it, run `npm run build`, serve the `_site/` folder and open `http://localhost:8080/index.html?sw=1`.

## Project structure

```
index.html               single page, hash routes
assets/style/main.css    styles (CSS tokens, dark theme, responsive)
assets/js/               ES modules: main (screen), router (routes and data loading), menu, home, exam, result, train, stats,
                         question, dialogs (accessible confirm/notice), exams (loading),
                         ids (id formats and each id's certification), certs, session, analysis and importer
                         (pure, tested logic), scoring, store, i18n, rich, dom
assets/icons/            PWA icons (PNG) and the SVG logo
data/certs.json          certification configuration (items, duration, cut score, domains, weights, skills)
data/exams.json          CCDV-F exam manifest (exams, PDFs)
data/exams/DIA1-SIM1.json    questions of each CCDV-F exam (PT + EN, answers, explanations)
data/ccdv-p/exams.json   CCDV-P manifest (no exams yet)
data/ccdv-p/exams/       CCDV-P exams (P-DIA1-SIM1.json, ...)
pdfs/dia1/sim1/              PDFs of each exam (exam and answer key, PT and EN)
scripts/                 validate-data, check-js, build, verify-build (CI and deploy);
                         generate-icons.py (builds the PNGs in assets/icons/, needs Pillow)
docs/screenshots/        images used in this README
.github/workflows/       ci.yml and deploy.yml
```

## Add a new practice exam

Practice exams are generated outside the site and exported in the repository format. **CCDV-F:** data goes to `data/exams/DIAn-SIMm.json` and the `data/exams.json` manifest is updated with the new entry. **CCDV-P:** data goes to `data/ccdv-p/exams/P-DIAn-SIMm.json` and the `data/ccdv-p/exams.json` manifest is updated (format in [`docs/ccdv-p-data-contract.md`](docs/ccdv-p-data-contract.md), Portuguese). PDFs are **optional**: if provided, they go to `pdfs/diaN/simM/` and the `pdfs` field in the manifest points to them; otherwise the `pdfs` field is omitted and the site does not display the links row.

After adding the files:

```bash
npm test
git add data pdfs   # or just data, if there are no PDFs
git commit -m "feat: practice exam DIAn-SIMm"
```

The site reads the manifest and shows the new exam with no code changes.

## Roadmap

| Status | Item |
| :---: | --- |
| ✅ | Day 1 practice exams (Exam 1, 2 and 3, 159 questions) in PT and EN |
| ✅ | Static site with exam mode, study mode, history and PDFs |
| ✅ | CI and deploy in separate workflows |
| ✅ | Menu with two certifications (CCDV-F and CCDV-P), data and history kept separate per exam |
| 🔜 | CCDV-P practice exams (currently published with no questions) |
| 🔜 | 14-day plan, up to 3 practice exams per day, with rising difficulty |
| 🔜 | Tune upcoming exams to the domains where performance was weakest |

## Privacy

Everything runs in your browser. History and progress live only in the browser's `localStorage`, and nothing is sent to a server. "Export result" downloads a local JSON file (with the certification), handy for deciding what to study next. "Export history" downloads only the open certification (`ccdv-history-<exam>.json`); "Clear history" also clears only the open one.

## Contributing and reporting errors

Found a doubtful answer, an outdated explanation or a translation mistake? Open an issue with the **exam and question number** (for example, "Day 1 · Exam 2, question 20") and, if possible, the documentation page that contradicts the item. Data fixes must pass `npm test` before the PR.

## License

[MIT](LICENSE) © 2026 Daniel Paiva.
