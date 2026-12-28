# Design

## Context

The worker currently treats seen cards as mana sources after a draw-based delay. Both analysis views call through the same Pinia store and worker boundary. Share links serialise reports separately from the settings and targets used to rerun them. See the proposal and capability spec for the expected behaviour.

## Goals / Non-Goals

**Goals**

- Separate deterministic trial evaluation from random sampling and worker messaging.
- Reuse card classification where it describes production and timing reliably.
- Keep trial runtime bounded for the existing browser workflow.

**Non-goals**

- Full rules simulation, future-draw lookahead, and optimal play across all possible sequences are outside the model.
- Target draw odds, opponent interaction, commander tax, and unsupported card-specific abilities are outside the estimate.

## Decisions

1. **Simulate turns with a documented play policy.** Keep the existing free look, London mulligan, and multiplayer turn-one draw. Track hand, library, battlefield, and each source's earliest usable turn. Use a deterministic, target-aware policy based on visible information, prioritising target-colour coverage and readiness with a stable tie break. Attempt target payment before committing mana to optional development. An exhaustive search across all land and ramp sequences would estimate a different play policy and increase runtime substantially.
2. **Model explicit production options and costs.** Derive target cost from the selected card face or an explicit manual cost, with a compatibility adapter for existing targets. Old entries with insufficient cost information produce an unavailable result. Begin with generic and single-colour symbols and reliably classified lands, fixed-output rocks, and dorks with represented deployment costs. A bounded payment search chooses each source's production option at most once and allows any remaining unrestricted mana to pay generic costs. Treat unsupported source abilities conservatively. A supported fetch can find only a legal target still in the library, consume it, and respect its entry timing. Conditional sources without enough data use a documented conservative fallback. Edit no heuristic weights to make the simulation fit them.
3. **Carry result state across the worker boundary.** Return an estimate or a reason for unavailability per target, plus completed trial count and a model identifier. Validate the worker messages and keep timeout and cancellation behaviour. Keep heuristic and simulated statuses distinct, and label heuristic source advice in the simulated report. Surface limitations and trial count in both simulation views.
4. **Preserve shared results by version.** Carry model identity and unavailable results in new snapshots and retain a decoding path for existing links. Use the existing navigation and mode identifiers with updated visible copy in English and Spanish. Keeping older result values avoids silently changing a shared report.

## Risks / Trade-offs

- **Sequencing policy affects estimates.** Document it and exercise representative hands with injected deterministic draws.
- **Classifier data can be incomplete.** Test supported profiles and disclose approximations or ignored abilities near results instead of implying full card coverage.
- **Workload grows with target count and turns.** Retain worker validation and cancellation. Measure the sample deck and a larger card-view workload, then calibrate the workload guard against the current timeout.
- **Saved costs can be incomplete.** Preserve their readability and show an unavailable estimate until the user can resolve or supply a supported cost.

## Migration Plan

Ship the worker, result contract, and UI together. Keep the existing persisted mode key and accept earlier share payloads. Version the simulation model independently of the payload schema, with a deliberate compatibility check for both formats before release.
