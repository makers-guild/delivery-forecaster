# Project: "When Will It Be Done?" Delivery Forecaster

A web app that answers the two questions every engineering manager gets asked: *"When will it be done?"* and *"How much can we get done by then?"* It uses the team's own throughput history and a Monte Carlo simulation instead of estimates and story points, and the answers come out as probabilities: "85% chance by 12 March", not a single date that is bound to be wrong.

`docs/METHOD.md` defines the simulation exactly. Where this spec leaves a detail open, follow it.

## Problem

Teams spend hours estimating, then still miss dates, because a single-number estimate hides uncertainty. Throughput history (how many items the team actually finished each week) already holds the uncertainty. A Monte Carlo simulation replays that history thousands of times to give a range of outcomes with probabilities. Few managers know how to do this, and spreadsheets for it are fiddly.

## Who uses it

Engineering managers, delivery leads and product managers. No login. Data stays in the browser.

## Features (MVP)

1. **Throughput input**, in three ways:
   - Paste or upload a CSV of completed items with a completion date column. The app asks which column holds the date and lets you preview the parsed rows.
   - Type weekly counts directly into a small editable table.
   - Load one of the demo datasets.
   The data is shown as a weekly throughput run chart.
2. **History window:** choose which weeks to sample from (for example, the last 12 weeks), with handles on the run chart. Weeks can be excluded individually, for example a holiday week, and are shown greyed out.
3. **Question A, "When will N items be done?"** Enter the remaining items (a single number or a low–high range) and a start date. The output is a histogram of completion dates, a percentile table (50 / 70 / 85 / 95%) and one recommended sentence: "We're 85% confident of finishing by **12 March**."
4. **Question B, "How many by date D?"** Enter a target date. The output is a histogram of items completed and the matching percentile table, read the other way round (85% confident of **at least** N items).
5. **Scope change:** an optional low–high percentage for growth in work (items split or added). Each simulation run applies a random factor from that range.
6. **Health checks** shown as gentle warnings:
   - fewer than 8 weeks of history
   - a large difference between the first and second half of the window, which suggests the process has changed
   - many zero-throughput weeks
   - a backlog more than 3× larger than anything seen in the history window
7. **"Why this works" panel:** a short, friendly explanation with a 20-run animated example of the simulation that can be replayed. It also covers why the 85th percentile is a sensible default for commitments and why story points aren't needed.
8. **Share:** the full scenario is encoded in the URL (data compressed), plus "Copy summary" for Slack or email and a print-friendly view.
9. **Compare scenarios:** save up to 3 scenarios (for example, "current scope" and "cut feature X") and show their percentile lines on one chart.

## Simulation rules

- Default 10,000 runs, run in a Web Worker so the UI never freezes. Results for 10k runs should appear in under 1 second on a laptop.
- Sampling unit: one week. Each simulated week draws a random week from the selected history (with replacement).
- Seedable PRNG. The seed is shown in an "advanced" section so results can be reproduced.
- Percentiles are calculated from the run results. Completion dates are rounded up to the end of the week.

## Demo data

Entirely fictional teams:
- **Steady Squad:** 20 weeks of fairly stable throughput (3–7 items a week).
- **Rollercoaster Team:** volatile throughput with several zero weeks.
- **New Process Team:** throughput clearly increased after week 10, which triggers the process-change warning.

## Design direction

- Calm and trustworthy, like a good financial planning tool. Confident typography and clear numbers.
- Charts use a single colour family. The recommended percentile is highlighted, with others muted.
- Light and dark mode. Accessible: chart data is also available as a table, keyboard support and labelled inputs.

## Tech

- Vite + React + TypeScript, plain CSS modules.
- Charts are hand-built SVG. URL data is compressed with the browser's `CompressionStream`. No packages can be added.
- Vitest + React Testing Library. The engine is tested with fixed seeds.
- The simulation engine is pure TypeScript with a seedable random number generator, fully unit tested, with no UI dependencies.
- Deployed to GitHub Pages with GitHub Actions (the workflow is already in the repo).

## Acceptance criteria

### Simulation
- AC-1: Given constant throughput of exactly 5 items every week and 50 items remaining with no scope change, every percentile is exactly 10 weeks from the start date.
- AC-2: Given the same data and seed, two runs produce identical percentiles.
- AC-3: Given a scope-change range of 10–20%, the median completion date is never earlier than with 0%.

### Input and warnings
- AC-4: Given a CSV with 300 rows and a date column in DD/MM/YYYY format, I can map the column and see the correct weekly counts.
- AC-5: Given 6 weeks of history, I see the "not much history" warning and can still run the forecast.

### Sharing, speed and build
- AC-6: Given I copy the URL and open it in a private window, I see the same scenario and the same results.
- AC-7: 10,000 runs complete in under 1 second on a mid-range laptop, and the UI stays responsive.
- AC-8: `npm test` and `npm run build` pass.

### More input
- AC-9: Given a CSV pasted or uploaded, the app asks which column holds the date and shows a preview of the parsed rows.
- AC-10: Given the weekly table, I can type counts into it and the forecast uses them.
- AC-11: Given the three demo datasets (Steady Squad: 20 weeks of 3–7 items; Rollercoaster Team: volatile with several zero weeks; New Process Team: clearly higher after week 10), I can load any of them, all fictional.
- AC-12: Given throughput data from any input, it is shown as a weekly run chart.

### History window
- AC-13: Given the run chart, I can choose the weeks to sample from with handles, and only those weeks are sampled.
- AC-14: Given a week in the window, I can exclude it; it is shown greyed out and is not sampled.

### Questions and results
- AC-15: Given remaining items (a single number or a low–high range) and a start date, I see a histogram of completion dates, a 50 / 70 / 85 / 95% table and the sentence "We're 85% confident of finishing by <date>."
- AC-16: Given a target date, I see a histogram of items completed and a 50 / 70 / 85 / 95% table read as "at least N items".
- AC-17: Given an optional low–high scope-change percentage, each simulation run applies a random factor from that range.
- AC-18: Given default settings, 10,000 runs are made in a Web Worker, each simulated week drawing a week from the selected history with replacement.
- AC-19: Given the "advanced" section, I see the seed, and the same seed reproduces the results.

### Health checks
- AC-20: Given a large difference between the first and second half of the window (as in New Process Team), I see a warning that the process may have changed.
- AC-21: Given many zero-throughput weeks, I see a warning.
- AC-22: Given a backlog more than 3× larger than anything seen in the history window, I see a warning. Warnings are gentle and never block a forecast.

### Explanation, sharing and comparison
- AC-23: Given the "Why this works" panel, I see a short, friendly explanation, a 20-run animated example I can replay, why the 85th percentile suits commitments and why story points aren't needed.
- AC-24: Given a forecast, "Copy summary" copies text suitable for Slack or email.
- AC-25: Given a forecast, printing gives a print-friendly view.
- AC-26: Given up to 3 saved scenarios, their percentile lines are shown on one chart, and a fourth can't be saved.

### Look and access
- AC-27: Given light or dark mode, the app is readable in both.
- AC-28: Given any chart, its data is also available as a table.
- AC-29: Given a keyboard only, I can use every control, and every input is labelled.
- AC-30: Charts use a single colour family, with the recommended percentile highlighted and the others muted.

## Out of scope

Direct Jira, Linear or GitHub integrations (CSV only for now), accounts, a backend, per-person forecasts (deliberately never), and cycle-time (single-item) forecasting (a stretch goal).

## Not part of this build

The operator adds the README and its GIF afterwards, and checks the GitHub Pages deployment.
