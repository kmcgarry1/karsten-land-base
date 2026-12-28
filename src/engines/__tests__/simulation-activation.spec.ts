import { expect, it } from "vitest";
import { payWithActivations } from "../simulation-activation";
import { parseSimulationCost } from "../simulation-cost";
import { readLandAbilities } from "../simulation-land";
import type { Production } from "../simulation-sources";

const heath = {
  production: [["C"]] as Production,
  abilities: readLandAbilities("{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}."),
};
const white = { production: [["W"]] as Production, abilities: [] };

it("spends an eligible creature once and removes its production", () => {
  const tower = { production: [["C"]] as Production, abilities: readLandAbilities("{T}, Sacrifice a creature: Add {B}{B}.") };
  const cost = parseSimulationCost("{B}{B}")!;
  expect(payWithActivations(cost, [tower, white])).toBeNull();
  expect(payWithActivations(cost, [tower, { ...white, creature: true }])).toMatchObject({
    sourceIndices: [0], sacrifices: [1],
  });
  expect(payWithActivations(parseSimulationCost("{B}{B}{W}")!, [tower, { ...white, creature: true }]))
    .toMatchObject({ sourceIndices: [0, 1], sacrifices: [1] });
  expect(payWithActivations(parseSimulationCost("{B}{B}{W}{W}")!, [tower, { ...white, creature: true }])).toBeNull();
  expect(payWithActivations(parseSimulationCost("{B}{B}{B}{B}")!, [tower, tower, { ...white, creature: true }])).toBeNull();
});

it("filters one independently paid pip into any legal pair", () => {
  for (const cost of ["{W}{W}", "{W}{B}", "{B}{B}"]) {
    const parsed = parseSimulationCost(cost)!;
    expect(payWithActivations(parsed, [heath])).toBeNull();
    expect(payWithActivations(parsed, [heath, white])).toMatchObject({ sourceIndices: [0, 1], remainingMana: [] });
  }
  expect(payWithActivations(parseSimulationCost("{1}")!, [heath])).toMatchObject({ sourceIndices: [0] });
  expect(payWithActivations(parseSimulationCost("{1}{W}{B}")!, [heath, white])).toBeNull();
  expect(payWithActivations(parseSimulationCost("{B}")!, [heath, white])?.remainingMana).toHaveLength(1);
});
