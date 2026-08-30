# Reaction Test

Five-round or 20-round browser reaction-time activity in 12 languages.

## Contract

- `performance.now()` measures the local browser interval; device and display latency remain in the result.
- Results, round times, and averages stay on the device and are not analytics parameters.
- Analytics records only view, start, completion, and successful share stages.
- `?lang=ja&start=1&surface=...` supports allowlisted linked entry.
- One Auto Ads loader; no manual placeholders, fake ad gates, ratings, percentiles, grades, diagnoses, or AI analysis.

Run the root verifier before release: `npm run verify:ja-reaction-time`.
