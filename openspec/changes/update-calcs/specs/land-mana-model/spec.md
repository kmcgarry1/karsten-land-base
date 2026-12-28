# Land mana model

## Purpose

Estimate land-based mana availability using visible game state and explicit Commander pod assumptions while preserving full spell payment.

## ADDED Requirements

### Requirement: Pod and life assumptions
Mana Simulation SHALL use a configurable opponent count and an explicit life-payment assumption. Defaults SHALL represent three opponents and affordable life payments. Both result views SHALL disclose the effective assumptions.

#### Scenario: Multiplayer entry
- **WHEN** Vault of Champions enters with at least two configured opponents
- **THEN** it enters untapped
- **AND** it enters tapped in a one-opponent run

#### Scenario: Life costs and damage
- **WHEN** life payments are affordable
- **THEN** Godless Shrine can enter untapped and Silent Clearing can produce white or black
- **AND** when optional life payments are disabled, the Shrine enters tapped and the Clearing cannot pay life for mana
- **AND** Caves of Koilos can produce white or black with its damage represented by the disclosed no-life-total approximation

### Requirement: State-dependent land entry
The simulator SHALL evaluate supported entry conditions at the time a land enters, using the current hand and battlefield. It SHALL distinguish basic lands from nonbasic lands with basic land types.

#### Scenario: Fast and slow lands
- **WHEN** Concealed Courtyard enters with at most two other lands or Shattered Sanctum enters with at least two other lands
- **THEN** that land enters untapped
- **AND** each enters tapped when its own condition fails

#### Scenario: Basic status, types, and reveal
- **WHEN** Eclipsed Steppe checks for two basic lands, Isolated Chapel checks for a Plains or Swamp in play, or Shineshadow Snarl checks for a revealable Plains or Swamp in hand
- **THEN** each uses its own zone and predicate
- **AND** revealing leaves the revealed card in hand

### Requirement: Conditional land production
The simulator SHALL evaluate supported conditional mana abilities when activating a source, using current battlefield state.

#### Scenario: Typed and fallback production
- **WHEN** Bleachbone Verge activates without a Plains or Swamp in play, or Tainted Field activates without a Swamp in play
- **THEN** each retains its unconditional option and cannot use its conditional option
- **AND** a qualifying land in play enables the corresponding conditional option even if that land is tapped

### Requirement: Modal faces and paid activations
The simulator SHALL lock a modal land's chosen face on entry and satisfy each supported mana ability's activation costs before crediting its output. It SHALL preserve tap state, remaining mana, and consumed permanents across the payment sequence.

#### Scenario: Pathway
- **WHEN** Brightclimb Pathway is played on its white face
- **THEN** it can produce white and cannot switch to black on a later turn
- **AND** the reverse face can be chosen when playing it from hand

#### Scenario: Filter land
- **WHEN** Fetid Heath has no independently available white or black mana
- **THEN** it can tap for colourless, but cannot activate its filter using its own output
- **AND** with another source paying for the filter, that payment is spent before crediting one of the legal output pairs

#### Scenario: Sacrifice land
- **WHEN** Phyrexian Tower activates with no eligible creature in play
- **THEN** only its colourless option is available
- **AND** its two-black option removes one eligible creature from the battlefield before crediting the mana

### Requirement: Visible-information land sequencing
The simulator SHALL compare legal land plays using only the visible hand, battlefield, configured assumptions, and target deadline. Choices SHALL be reproducible given identical visible state and SHALL observe the one-land-per-turn rule.

#### Scenario: Early tapland preserves deadline mana
- **WHEN** a fixed opening hand can pay a turn-four target by playing a tapped land early and preserving an untapped land for turn four
- **THEN** the policy can select that line
- **AND** permuting unrevealed draws does not change the initial land choice

### Requirement: Simulation limitations and snapshot identity
The simulator SHALL disclose skipped land abilities for the analysed deck and label estimates with the model used to generate them. Shared results SHALL retain their saved values and assumptions when reopened.

#### Scenario: Unsupported or historical results
- **WHEN** a run encounters a land ability requiring game state outside the model
- **THEN** the report identifies the skipped ability without crediting its mana
- **AND** opening an earlier shared report displays the saved estimate with an earlier-model label
