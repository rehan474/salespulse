# Contributing to SalesPulse

Thanks for your interest! SalesPulse is a zero-dependency static dashboard —
no build step, no packages to install.

## Run it locally

```bash
npm start   # http://localhost:5174
npm test    # engine test suite (node:test)
```

## Ground rules

- **Engine stays pure.** Everything in `src/engine.js` must be DOM-free and
  covered by tests in `tests/`. New analytics or scoring logic goes there first.
- **Demo data stays labelled.** The dataset is seeded and synthetic; never
  present it as real customer data.
- **Dark, mature, graphical.** Match the existing theme (dark glass, gradient
  charts, accent themes) and respect `prefers-reduced-motion`.
- **Small PRs.** One concern per pull request, with a clear title
  (`feat:`, `fix:`, `docs:`, `test:`, `ci:`).

## Pull requests

1. Fork and branch from `main`.
2. Make your change and run `npm test` — CI runs the same suite.
3. Describe what changed and why; screenshots help for UI changes.
