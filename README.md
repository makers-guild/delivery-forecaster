# When Will It Be Done?

A small web app that answers "When will it be done?" and "How much can we get done by then?" from your team's own weekly throughput. No estimates or story points, and answers come with a probability: "We're 85% confident of finishing by 12 March."

![A forecast for a demo team: the 85% date, a table of confidence levels and a histogram](docs/forecast.png)

**[Try it](https://makers-guild.github.io/delivery-forecaster/)**. No login, and your data stays in your browser.

This is a first pass, built to test [Agent Relay](https://github.com/makers-guild/agent-orchestrator). It works, and it could be expanded on.

## What you can do

- Enter history by importing a CSV, typing weekly counts, or loading a made-up demo team.
- Choose which weeks to learn from, and leave out odd ones such as holidays.
- Ask when a number of items will be done, or how many will be done by a date.
- Allow for scope growth, compare up to 3 scenarios, and share a link or copy a summary.

## How the forecast works

It uses a Monte Carlo simulation: replaying the future many times and counting what happens.

1. Your history is a list of how many items were finished each week.
2. One simulated week picks one of those weeks at random and assumes that many items get done.
3. For "when?", it keeps picking weeks until the work is finished. For "how many by a date?", it adds up the weeks that fit.
4. It does this 10,000 times and reads the results as percentiles.

"85% confident of 12 March" means 85% of the simulated futures finished by then. It assumes the coming weeks will look like the ones you chose. The exact rules are in [docs/METHOD.md](docs/METHOD.md).

## Preparing a CSV

- One row per **finished item**, with a header row.
- One column holding the completion date. You choose which column in the app.
- Dates as `DD/MM/YYYY` (the default), `MM/DD/YYYY` or `YYYY-MM-DD`. Dates with a time attached are not read, so remove the time first.
- Comma separated.

```csv
id,completed
101,05/01/2026
102,07/01/2026
```

In Jira, Linear, GitHub or similar, export your finished items to CSV (or copy them into a spreadsheet), format the completion date as above, and save as CSV. Rows with a missing or unreadable date are skipped and listed.

## No forecasting of individuals

This forecasts a team's work, never a person's. It has no per-person view, deliberately. Please remove names from your CSV; the app doesn't need them.

## Run it locally

```
npm install
npm run dev
```

`npm test`, `npm run lint` and `npm run build` check it.

## How this was built

[Agent Relay](https://github.com/makers-guild/agent-orchestrator), a team of AI agents, built it from [SPEC.md](SPEC.md) in 19 tasks: 56 minutes, an estimated $6.38 of equivalent API cost, and 11 rejections that the agents fixed. [Watch the recorded run](https://makers-guild.github.io/agent-orchestrator/).

What was done by people:

- The spec's criteria and [the method](docs/METHOD.md) were written with Claude and approved before the run, and the project was set up beforehand with no features.
- The agents' questions were answered ([docs/DECISIONS.md](docs/DECISIONS.md)).
- The plan was edited before approval, so that sharing, comparison and the explanation panel were mounted in the app.
- **One hand fix after the run:** new forecasts used a fixed past date instead of today ([commit 8f76c5f](https://github.com/makers-guild/delivery-forecaster/commit/8f76c5f)).
- This README was written afterwards.

Known limit: the comparison chart plots number of weeks, so scenarios with different start dates don't compare as completion dates.

## Licence

[MIT](LICENSE)
