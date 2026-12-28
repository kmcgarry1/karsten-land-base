# Proposal

## Why

The full-cost simulation exposed a real difference between colour coverage and casting on curve, but it also misses common land abilities. On the Teysa Karlov list, correcting just four land assumptions in a diagnostic run raised turn-one Esper Sentinel from about 47% to 68%.

## What Changes

- Add explicit simulation assumptions for affordable life payments and opponent count.
- Evaluate land entry and mana conditions against the visible game state, including basic status and land subtypes.
- Commit modal land faces when played and enforce mana and sacrifice activation costs.
- Sequence land plays using visible resources and the target deadline. Add deterministic Teysa regression fixtures.
- Surface skipped land abilities and preserve previously shared results with their original model identity.

## Capabilities

### New Capabilities

- `land-mana-model` — state-aware land entry, mana activation, and play sequencing within mana availability simulation.

### Modified Capabilities

## Impact

Builds on the implemented `fixing-exact-simulation` change. Affects simulation settings, worker inputs, source mapping, trial sequencing, payment, results, sharing, and methodology. Strict Karsten and the full-cost trial success criteria stay in place. Treasure, general spell-driven ramp, and a full combat or life-total simulation are outside scope.
