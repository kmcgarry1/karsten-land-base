import { expect, it } from "vitest";
import { parseSimulationCost } from "../simulation-cost";
import { payMana } from "../simulation-payment";

it("allocates each source once and backtracks competing choices", () => {
  const cost = parseSimulationCost("{U}{G}")!;
  expect(payMana(cost, [[["U"], ["G"]]])).toBeNull();
  expect(payMana(cost, [[["U"], ["G"]], [["U"]]])?.sourceIndices).toEqual([1, 0]);
});

it("requires full generic payment and retains excess mana from a paid source", () => {
  expect(payMana(parseSimulationCost("{2}{U}")!, [[["U"]], [["C"]]])).toBeNull();
  expect(payMana(parseSimulationCost("{2}{U}")!, [[["U"]], [["C", "C"]]]))
    .toEqual({ sourceIndices: [0, 1], remainingMana: [] });
  const ramp = payMana(parseSimulationCost("{1}")!, [[["C", "C"]]]);
  expect(ramp).toEqual({ sourceIndices: [0], remainingMana: ["C"] });
  expect(payMana(parseSimulationCost("{2}")!, [], ramp?.remainingMana)).toBeNull();
});
