<div align="center">

![SalesPulse logo](docs/logo.svg)

</div>

# ◉ SalesPulse

**AI sales-agent dashboard** — see what your AI agents sold, which leads are heating up, and what still needs a human: revenue and conversion charts, a lead pipeline funnel, a conversation inbox, transparent lead scoring, and per-agent performance.

![SalesPulse preview](docs/preview.svg)

> **Demo data:** every number comes from a seeded synthetic dataset generated in code (`src/engine.js`). There are no real customers behind it — swap the generator for your CRM/agent API and the dashboard stays the same.

## Features

- 📊 **KPI cards with sparklines** — revenue, conversion rate, conversations and new leads, each with change vs the prior period
- 📈 **Revenue & conversion chart** — daily revenue bars with a conversion-rate line, switchable 7 / 30 / 90-day ranges
- ◧ **Lead pipeline funnel** — New → Engaged → Qualified → Proposal → Won, with pipeline value per stage
- ✉ **Conversation inbox** — latest threads across WhatsApp, web chat, email and Instagram, with sentiment, unread state and the handling agent
- ◎ **Transparent lead scoring** — every score is explainable (40 engagement · 30 buying intent · 15 deal value · 15 recency) with Hot / Warm / Cool / Cold health badges and live filtering
- ⬢ **Agent performance** — attributed revenue, resolution rate, meetings booked, response time and satisfaction per AI agent
- ◉ **Animated pulse logo + accent themes** — teal / violet / amber, remembered between visits
- ∿ **Channel mix donut, activity heatmap & live feed** — where leads come from, when they talk, and what agents just did (simulated demo feed)
- ⇩ **Report export** — one-click Markdown summary of KPIs, pipeline, top leads and agents
- ⇩ **Leads CSV export** — download the currently filtered lead table as CSV
- ✨ **Motion with restraint** — count-up KPIs, growing chart bars, hover lift, `prefers-reduced-motion` respected
- ✅ **Tested engine** — pure analytics/scoring functions with a `node:test` suite and GitHub Actions CI

## Quick start

```bash
npm start   # http://localhost:5174
npm test    # analytics + scoring engine tests
```

Zero dependencies, no build step. Enable **GitHub Pages** on this repo for a live demo.

## Architecture

```
src/engine.js   Pure analytics & scoring engine — seeded demo data,
                KPIs, funnel, lead scoring. No DOM, fully testable.
app.js          Dashboard rendering (SVG charts, inbox, table, agents)
index.html      Dashboard structure with sidebar layout
styles.css      Dark glass theme, gradient charts, responsive grid
tests/          node:test suite for the engine
docs/           Preview artwork
```

The scoring model is deliberately transparent: a lead's score is a weighted
sum you can defend in a sales meeting, not a black box. The same engine
functions that render the dashboard are the ones under test.

## Roadmap

- [ ] Connect a real CRM / agent API instead of the seeded dataset
- [ ] Conversation thread view with suggested replies
- [ ] Weekly digest export (Markdown / PDF)
- [ ] Cohort view: conversion by channel and campaign

## Author

**Mohammad Rehan** — full-stack developer.
[GitHub](https://github.com/rehan474) · [LinkedIn](https://www.linkedin.com/in/mdrehan474)

MIT licensed.
