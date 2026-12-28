import { expect, it } from "vitest";
import type { MtgColourOrColourless } from "../../domain/types";
import { parseSimulationCost } from "../simulation-cost";
import type { TrialCard } from "../simulation-sources";
import { canPayByTurn, chooseLand } from "../simulation-trial";
import { DEFAULT_LAND_ASSUMPTIONS } from "../simulation-land";

const land = (mana: MtgColourOrColourless, tapped = false): TrialCard => ({
  name: mana, land: true, tapped, production: [[mana]], deployment: null,
  summoningDelay: false, subtypes: [], basic: true,
});
const payable = (hand: TrialCard[], cost: string, turn: number, library: TrialCard[] = []) =>
  canPayByTurn(hand, library, parseSimulationCost(cost)!, turn);

it("plays one land a turn and untaps an opening tapland on turn two", () => {
  expect(payable([land("U", true)], "{U}", 1)).toBe(false);
  expect(payable([land("U", true)], "{U}", 2)).toBe(true);
  expect(payable([land("U"), land("G")], "{U}{G}", 1)).toBe(false);
});

it("plays an early tapland on a visible four-land line and ignores unrevealed order", () => {
  const hand = [land("W"), land("B"), land("C"), land("B", true)];
  const filler = { ...land("C"), land: false, production: [] };
  const cost = parseSimulationCost("{2}{W}{B}")!;
  const orderings = [[filler, land("G"), filler], [filler, filler, land("G")]];
  const firstChoices = orderings.map(([draw]) =>
    chooseLand([...hand, draw!], [], cost, 1, 4, DEFAULT_LAND_ASSUMPTIONS)?.index);
  expect(firstChoices).toEqual([3, 3]);
  for (const deck of orderings) expect(canPayByTurn(hand, deck, cost, 4)).toBe(true);
  expect(canPayByTurn(hand, [], cost, 3)).toBe(false);
});

it("pays deployment costs and waits a turn for a mana creature", () => {
  const dork = { ...land("G"), land: false, deployment: parseSimulationCost("{1}{U}"), summoningDelay: true };
  expect(payable([dork, land("U"), land("U")], "{G}", 2)).toBe(false);
  expect(payable([dork, land("U"), land("U")], "{G}", 3)).toBe(true);
  const rock = { ...dork, summoningDelay: false, production: [["C", "C"]] as TrialCard["production"] };
  expect(payable([rock, land("U"), land("U")], "{3}", 2)).toBe(false);
  expect(payable([rock, land("U"), land("U")], "{3}", 3)).toBe(true);
});

it("fetches a legal available target, observes its tap timing and consumes it", () => {
  const fetch: TrialCard = {
    ...land("C"), name: "Fetch", production: [],
    fetch: { subtypes: ["Island"], basicOnly: false, tapped: false },
  };
  const target = { ...land("U", true), subtypes: ["Island"] };
  const wrong = { ...land("G"), subtypes: ["Forest"] };
  expect(payable([fetch], "{U}", 1, [wrong, target])).toBe(false);
  expect(payable([fetch], "{U}", 2, [wrong, target])).toBe(true);
  expect(payable([fetch, fetch], "{U}{U}", 3, [wrong, target])).toBe(false);
  expect(payable([fetch], "{U}", 2, [wrong, wrong])).toBe(false);
});
