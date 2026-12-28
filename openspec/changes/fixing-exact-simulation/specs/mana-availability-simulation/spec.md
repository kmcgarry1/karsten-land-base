# Mana availability simulation

## Purpose

Estimate whether a Commander deck can produce the mana needed for a supported spell by a chosen turn under a documented play policy.

## ADDED Requirements

### Requirement: Turn-based source availability
The simulation SHALL allow at most one land play per turn, enforce source entry and readiness timing, and count only sources legally available under the documented model.

#### Scenario: An opening tapland is played on turn one
- **WHEN** a land that always enters tapped is played on turn one
- **THEN** it cannot pay a turn-one cost and can be used from turn two

#### Scenario: Two opening lands compete for one land play
- **WHEN** a trial needs two mana on turn one and its only mana sources are two ordinary untapped lands
- **THEN** the trial fails the turn-one target

#### Scenario: A mana creature needs deployment and time to untap
- **WHEN** a supported mana creature can first be paid for on turn two
- **THEN** its mana is unavailable until turn three

### Requirement: Full mana payment
The simulation SHALL require a feasible payment for all coloured pips and the generic portion of supported costs at the same time. It SHALL allocate each source only within its actual production capacity and count spent mana only once.

#### Scenario: A dual land offers one of two colours
- **WHEN** the only available source produces one blue or one green mana and the target costs `{U}{G}`
- **THEN** the trial fails

#### Scenario: A spell requires generic mana
- **WHEN** the available sources produce one blue and one colourless mana and the target costs `{2}{U}`
- **THEN** the trial fails
- **AND** one additional unrestricted generic payment unit makes the target payable

### Requirement: Completed trial denominator
The simulation SHALL include every completed trial after the documented Commander mulligan policy. It SHALL report the resulting frequency as a mana availability estimate that assumes access to the target spell.

#### Scenario: A final keep has one land
- **WHEN** a completed trial keeps one land after the last allowed mulligan
- **THEN** it contributes to the denominator and is evaluated using its actual hand and draws

### Requirement: Honest simulation results
The target report and per-card view SHALL distinguish unsupported costs and uncompleted simulations from a completed estimate of zero. New output SHALL describe the result as a Monte Carlo estimate under a documented model. Existing shared reports SHALL retain their saved values with an earlier-model label.

#### Scenario: A target uses an unsupported symbol
- **WHEN** a spell has a hybrid, Phyrexian, variable, explicit colourless, or unknown mana cost
- **THEN** its simulation estimate is unavailable with a reason and contributes no simulated pass

#### Scenario: A previously shared result is opened
- **WHEN** a valid shared snapshot predating the revised model is opened
- **THEN** its original values render with an earlier-model label
