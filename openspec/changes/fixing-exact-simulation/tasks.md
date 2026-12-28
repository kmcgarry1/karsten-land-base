# Tasks

## 1. Cost and source model

- [x] 1.1 Resolve simulation costs for selected card faces, manual mana expressions, and existing targets. Test supported generic and coloured costs, explicit zero, unknown names, and unsupported symbols.
- [x] 1.2 Map supported land and ramp profiles to explicit production options, timing, and deployment costs. Test dual and rainbow sources, colourless production for generic costs, and conservative handling of incomplete profiles.
- [x] 1.3 Implement and test payment allocation with competing colours, multi-unit production, generic mana shortfalls, and spent sources.

## 2. Turn sequence and sampling

- [x] 2.1 Extract deterministic trial evaluation and enforce one land play, readiness, and ramp deployment costs. Verify opening taplands, competing turn-one land drops, dork readiness, and paid-for rocks with fixed hands.
- [x] 2.2 Resolve supported fetches against cards still in the library. Test a valid tapland target, an exhausted target, and a card without an eligible target.
- [x] 2.3 Preserve the mulligan and draw policy, count every completed trial, and document sequencing and supported abilities in the methodology. Verify fixed random draws produce a known denominator including low-land keeps.
- [x] 2.4 Wire the trial runner to the worker and confirm valid result messages, workload rejection, progress, timeout, and cancellation in store and validation tests. Measure the sample deck and a larger card-view run against the existing runtime limit.

## 3. Report and sharing

- [x] 3.1 Render estimates, trial counts, and unavailable reasons in the target report and per-card view with English and Spanish copy. Test that unavailable and zero render differently and that heuristic advice is labelled.
- [x] 3.2 Extend share validation and rendering for model identity and unavailable estimates. Test round trips for new snapshots and opening a previously valid snapshot with the earlier-model label.

## 4. Integration verification

- [x] 4.1 Run `npm run verify` and exercise a sample import through both simulation views, a cancelled run, and a shared report. Confirm Strict Karsten output remains consistent for the same fixture.
