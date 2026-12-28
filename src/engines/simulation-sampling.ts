import { SIMULATION_MODEL, type LandDiagnostic, type SimulationInput, type SimulationOutput } from "../domain/types";
import { parseSimulationCost, simulationCostText, type ManaCost } from "./simulation-cost";
import { toTrialCard, type TrialCard } from "./simulation-sources";
import { canPayByTurn, shuffleInPlace } from "./simulation-trial";
import { landAssumptions } from "./simulation-land";

function openingHand(deck: TrialCard[], random: () => number) {
  for (const [size, min, max] of [[7, 3, 5], [7, 2, 5], [6, 2, 4], [5, 2, 4], [4, 0, 7]] as const) {
    const shuffled = [...deck];
    shuffleInPlace(shuffled, random);
    const drawn = shuffled.slice(0, 7);
    const lands = drawn.filter((card) => card.land);
    if (lands.length < min || lands.length > max) continue;
    const ordered = size === 7 ? drawn : [...lands, ...drawn.filter((card) => !card.land)];
    return { hand: ordered.slice(0, size), library: [...shuffled.slice(7), ...ordered.slice(size)] };
  }
  throw new Error("No opening hand was kept.");
}

export function sampleManaAvailability(
  input: SimulationInput, progress: (fraction: number) => void = () => {}, random = Math.random,
): SimulationOutput {
  const start = performance.now();
  const assumptions = landAssumptions(input.settings);
  const landDiagnostics = new Map<string, LandDiagnostic>();
  const deck = input.deck.flatMap((card) => {
    const trialCard = toTrialCard(card, input.sourceProfiles[card.name], input.commander.colourIdentity, input.settings.countMDFCsAsLands);
    for (const face of trialCard.landFaces ?? [trialCard]) {
      for (const reason of face.diagnostics ?? []) landDiagnostics.set(`${face.name}:${reason}`, { card: face.name, reason });
    }
    return Array<TrialCard>(card.quantity).fill(trialCard);
  });
  const groups = new Map<string, { ids: string[]; cost: ManaCost; turn: number; hits: number }>();
  const unavailable: SimulationOutput["unavailable"] = Object.create(null);
  for (const target of input.targets) {
    const cost = parseSimulationCost(simulationCostText(target, input.deck));
    if (!cost) {
      unavailable[target.id] = "unsupported-cost";
      continue;
    }
    if (deck.length === 0) {
      unavailable[target.id] = "no-trials";
      continue;
    }
    cost.pips.sort();
    const key = `${target.targetTurn}:${cost.generic}:${cost.pips.join("")}`;
    const group = groups.get(key);
    if (group) group.ids.push(target.id);
    else groups.set(key, { ids: [target.id], cost, turn: target.targetTurn, hits: 0 });
  }

  const iterations = groups.size ? input.iterations : 0;
  for (let i = 0; i < iterations; i++) {
    if (i % 500 === 0) progress(i / iterations);
    const { hand, library } = openingHand(deck, random);
    for (const group of groups.values()) {
      if (canPayByTurn(hand, library, group.cost, group.turn, random, assumptions)) group.hits++;
    }
  }
  const probabilities: Record<string, number> = Object.create(null);
  for (const group of groups.values()) {
    for (const id of group.ids) probabilities[id] = group.hits / iterations;
  }
  progress(1);
  return {
    probabilities, unavailable, model: SIMULATION_MODEL, iterations,
    landAssumptions: assumptions, landDiagnostics: [...landDiagnostics.values()],
    durationMs: performance.now() - start,
  };
}
