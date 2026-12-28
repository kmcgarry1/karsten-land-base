import { expect, it } from "vitest";
import { DEFAULT_ANALYSIS_SETTINGS } from "../../domain/constants";
import type { SimulationInput, SpellTarget } from "../../domain/types";
import { sampleManaAvailability } from "../simulation-sampling";

it("keeps and evaluates the last hand even when it contains only one land", () => {
  const target = (id: string, manaCost: string) => ({ id, manaCost, targetTurn: 1 }) as SpellTarget;
  const input: SimulationInput = {
    deck: [
      { name: "Island", typeLine: "Basic Land — Island", colourIdentity: ["U"], quantity: 1, cmc: 0 },
      { name: "Filler", typeLine: "Sorcery", colourIdentity: [], quantity: 8, cmc: 3 },
    ],
    commander: { names: ["Commander"], colourIdentity: ["U"], count: 1, librarySize: 99 },
    settings: DEFAULT_ANALYSIS_SETTINGS,
    sourceProfiles: {},
    targets: [target("one", "{U}"), target("two", "{1}{U}"), target("unknown", "{X}{U}")],
    iterations: 3,
  };
  const updates: number[] = [];
  const result = sampleManaAvailability(input, (fraction) => updates.push(fraction), () => 0.999);
  expect(result.iterations).toBe(3);
  expect(result.probabilities).toEqual({ one: 1, two: 0 });
  expect(result.unavailable).toEqual({ unknown: "unsupported-cost" });
  expect(updates).toEqual([0, 1]);
});

it("reports an unsupported opponent-land condition once and leaves the land tapped", () => {
  const result = sampleManaAvailability({
    deck: [{
      name: "Turbulent Moor", typeLine: "Land — Plains Swamp", colourIdentity: ["W", "B"],
      quantity: 8, cmc: 0, oracleText: "This land enters tapped unless your opponents control eight or more lands.",
    }],
    commander: { names: ["Commander"], colourIdentity: ["W", "B"], count: 1, librarySize: 99 },
    settings: DEFAULT_ANALYSIS_SETTINGS,
    sourceProfiles: {},
    targets: [{ id: "white", manaCost: "{W}", targetTurn: 1 }] as SpellTarget[],
    iterations: 3,
  });
  expect(result.probabilities.white).toBe(0);
  expect(result.landDiagnostics).toEqual([{ card: "Turbulent Moor", reason: "entry" }]);
});
