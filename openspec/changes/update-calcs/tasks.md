# Tasks

## 1. Simulation assumptions

- [x] 1.1 Add localized opponent-count and life-payment controls, validate and persist both settings, and pass them to both simulation entry points. Test legacy settings, invalid input, and that Karsten ignores the new controls.

## 2. State-aware land abilities

- [x] 2.1 Support multiplayer entry, optional life payments, and unconditional damage-producing options. Test Vault of Champions with one and three opponents, Godless Shrine with both life settings, Caves of Koilos, Silent Clearing, and life-cost fetches. Document the life approximation.
- [x] 2.2 Resolve land-count, basic-count, typed-land, and reveal conditions when playing or fetching a land. Test Concealed Courtyard, Shattered Sanctum, Eclipsed Steppe, Isolated Chapel, and Shineshadow Snarl in both qualifying and nonqualifying states.
- [x] 2.3 Evaluate conditional mana at activation and commit a modal land face on entry. Test Bleachbone Verge, Tainted Field, both faces of Brightclimb Pathway, and front-face eligibility when fetching.

## 3. Paid activations and play policy

- [x] 3.1 Account for filter activation input and output in spell and permanent payments. Test all Fetid Heath output choices, failure without another source, and retention of leftover mana without reusing spent sources.
- [x] 3.2 Support Phyrexian Tower's optional sacrifice using eligible modelled creatures, including paid deployment of supported fodder from hand. Test the colourless fallback, creature removal, and failure when only an ineligible or already sacrificed creature could pay.
- [x] 3.3 Add bounded visible-hand land sequencing and document its tie-breaking and assumptions. Test a turn-four line that prioritises an early tapland, identical first choices under different hidden draws, and the one-land-per-turn invariant.

## 4. Reporting and compatibility

- [x] 4.1 Show effective assumptions and deduplicated skipped land abilities in both views. Verify that Turbulent Moor's unsupported opponent-land condition produces a visible diagnostic and preserves its tapped fallback.
- [x] 4.2 Version the simulation output and persist the run assumptions and diagnostics in shared reports. Test round trips for the new model and preservation of old snapshots both with and without a model identifier.

## 5. Teysa regression and integration

- [x] 5.1 Exercise offline Teysa fixtures for turn-one Esper Sentinel, turn-two Cruel Celebrant, turn-four Teysa, and turn-four Kaya's Wrath using fixed hands and seeded run comparisons. Benchmark the complete card view at 50,000 trials and a high-branching fixture against the worker limit. Verify cancellation and run `npm run verify`.
