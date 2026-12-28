# Proposal

## Why

Exact Simulation can report successful casts that the available mana cannot pay for. It can count one land toward multiple coloured pips, use an opening tapland on turn one, and pass a spell without enough total mana.

## What Changes

- Model land plays, source readiness, and payment of supported spell costs through the target turn.
- Include every completed trial after the existing mulligan policy, including low-land keeps.
- Show unavailable estimates for unsupported or incomplete costs and describe the model as a Monte Carlo estimate under stated assumptions.
- Cover the confirmed failures with deterministic engine fixtures and verify both simulation entry points.

## Capabilities

### New Capabilities

- `mana-availability-simulation` — turn-by-turn mana availability estimates for supported spell costs.

### Modified Capabilities

## Impact

The simulation worker, analysis store, target cost data, result displays, and methodology are affected. The estimate concerns mana availability and assumes the target is accessible. Strict Karsten, general target-editor redesign, and share snapshot freshness are outside this change. Existing shared reports retain their recorded results and are identified as using the earlier model.
