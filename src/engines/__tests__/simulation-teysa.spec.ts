import { expect, it } from "vitest";
import { DEFAULT_ANALYSIS_SETTINGS } from "../../domain/constants";
import type { CardRecord, SimulationInput, SpellTarget } from "../../domain/types";
import { parseSimulationCost } from "../simulation-cost";
import { sampleManaAvailability } from "../simulation-sampling";
import { toTrialCard } from "../simulation-sources";
import { canPayByTurn } from "../simulation-trial";

const record = (name: string, typeLine: string, oracleText: string, quantity = 1): CardRecord =>
  ({ name, typeLine, oracleText, quantity, colourIdentity: [], cmc: 0 });
const clearing = record("Silent Clearing", "Land", "{T}, Pay 1 life: Add {W} or {B}.");
const caves = record("Caves of Koilos", "Land", "{T}: Add {C}.\n{T}: Add {W} or {B}. This land deals 1 damage to you.");
const shrine = record("Godless Shrine", "Land — Plains Swamp", "As this land enters, you may pay 2 life. If you don't, it enters tapped.");
const bog = record("Bojuka Bog", "Land", "This land enters tapped.\n{T}: Add {B}.");
const swamp = record("Swamp", "Basic Land — Swamp", "", 9);
const plains = record("Plains", "Basic Land — Plains", "", 2);
const tower = record("Command Tower", "Land", "");
const cases = [
  ["Esper Sentinel", "{W}", 1, [clearing]],
  ["Cruel Celebrant", "{W}{B}", 2, [caves, swamp]],
  ["Teysa Karlov", "{2}{W}{B}", 4, [clearing, shrine, bog, swamp]],
  ["Kaya's Wrath", "{W}{W}{B}{B}", 4, [clearing, shrine, bog, swamp]],
] as const;

it.each(cases)("%s can pay %s on its target turn with a legal visible line", (_name, text, turn, lands) => {
  const hand = lands.map((card) => toTrialCard(card, undefined, ["W", "B"], true));
  expect(canPayByTurn(hand, [], parseSimulationCost(text)!, turn)).toBe(true);
  expect(canPayByTurn(hand, [], parseSimulationCost(text)!, turn - 1)).toBe(false);
});

it("compares Teysa checkpoints with reproducible offline draws", () => {
  const input: SimulationInput = {
    deck: [clearing, caves, shrine, bog, swamp, plains, tower, record("Filler", "Instant", "", 82)],
    commander: { names: ["Teysa Karlov"], colourIdentity: ["W", "B"], count: 1, librarySize: 99 },
    settings: DEFAULT_ANALYSIS_SETTINGS, sourceProfiles: {}, iterations: 1_000,
    targets: cases.map(([cardName, manaCost, targetTurn]) => ({ id: cardName, cardName, manaCost, targetTurn }) as SpellTarget),
  };
  const random = () => {
    let seed = 1138;
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  };
  const run = (payLife: boolean) => sampleManaAvailability({ ...input,
    settings: { ...input.settings, simulationPayLife: payLife },
  }, undefined, random());
  const affordable = run(true);
  const disabled = run(false);
  expect(affordable.probabilities).toEqual(run(true).probabilities);
  expect(affordable.iterations).toBe(1_000);
  expect(Object.keys(affordable.probabilities)).toHaveLength(4);
  expect(affordable.probabilities["Esper Sentinel"]!).toBeGreaterThan(disabled.probabilities["Esper Sentinel"]!);
});
