# Design

## Context

The worker maps each card to a static tap flag and static production options before sampling. The trial uses a per-land score, and the payment solver handles already-available production vectors. The previous change's full-cost rules provide the baseline for this proposal.

## Goals / Non-Goals

**Goals**

- Represent the requested land families with inspectable predicates and costs.
- Keep land play deterministic for identical visible information and keep worker work bounded.
- Preserve reproducibility of fixed-hand fixtures and readability of existing share links.

**Non-goals**

- Full life totals, combat, opponent board simulation, token generation, death triggers, and general spell or ramp sequencing are out of scope.

## Decisions

1. **Keep simulation assumptions separate from Karsten settings.** Add a validated opponent count for one to five opponents and a life-payment toggle. Default to three opponents and affordable payments. Use the same life policy for existing life-cost fetches. Keep damage such as Caves of Koilos outside the life-total model and state that assumption in the report. An exact damage ledger would imply modelling combat and other life changes the simulator never sees. Conditions involving opponents' permanent counts, such as Turbulent Moor, use a conservative fallback and are reported as skipped.
2. **Compile a small vocabulary of land rules.** Extend the simulation mapper with typed entry predicates and explicit activation options, separate from the heuristic classifier. Use focused Oracle-text patterns and named cases where necessary. Check other land count, basic count, matching subtypes on the battlefield, and revealable types in hand at the appropriate time. Keep basic status, subtypes, and face identity separate. Reuse entry evaluation for fetched lands and enforce front-face eligibility while in the library. Unknown clauses get a conservative fallback and a diagnostic. Static colour flags cannot represent the difference between revealed, controlled, and basic lands.
3. **Apply activation transitions before payment.** Keep the existing payment fast path for simple sources. For costed choices, track the available pool, tapped sources, chosen land faces, and remaining eligible creatures. Prevent filter output from paying its own input. Apply the same costs when paying for a target or deploying a supported permanent. For Tower, the bounded policy may deploy a plain creature from hand at its supported printed cost when it can serve as fodder. It does not generate tokens or resolve triggered abilities. Remove the sacrificed permanent, including any mana ability it would have provided later. Counting a flat two black mana would miss both the setup and the resource cost.
4. **Compare land plays over a bounded horizon.** Rank plays using the visible hand, mana in play, and progress toward paying the target on its deadline. Project alternatives from currently known land cards with a small deterministic candidate budget and stable tie-breaking. Keep the actual draw pile outside the projection. A selected fetch may search the real library for legal targets when the action resolves. Keep one land play per turn. Full-deck lookahead would inflate the probability by granting the player information they cannot have.
5. **Version the model separately from the share format.** Store effective assumptions and model identity with the result, and include deduplicated diagnostics for unsupported land abilities. Keep the worker contract, cancellation, and limits explicit. The share decoder currently accepts one model literal, so add explicit support for earlier model versions and snapshots without a model field. Settings defaults apply to fresh runs, while snapshots display saved values and assumptions when present.

## Risks / Trade-offs

- **Land text and layout vary.** Test exact clauses, paired negative cases, and front-face eligibility using offline card fixtures.
- **Search grows with options and turn count.** Retain cancellation and timeout. Benchmark high-branching inputs and the full Teysa card view, keeping a bounded search and disclosing any approximation that affects a result.
- **Percentages are sensitive to sequencing and randomness.** Use fixed fixtures and identical seeded shuffles for comparisons. Treat the observed 47% to 68% diagnostic as context, not a pass threshold.

## Migration Plan

Validate defaults for older settings on load. Ship worker and frontend changes together. Store new runs under a new model ID and continue decoding and displaying earlier snapshots without recomputing them.
