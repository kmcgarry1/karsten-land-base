import { expect, it } from "vitest";
import type { CardRecord, ManaSourceProfile } from "../../domain/types";
import { toTrialCard } from "../simulation-sources";

const card = (name: string, typeLine: string, oracleText?: string, manaCost?: string): CardRecord =>
  ({ name, typeLine, oracleText, manaCost, colourIdentity: [], cmc: 0, quantity: 1 });

it("keeps different colours as alternatives and models colourless output capacity", () => {
  expect(toTrialCard(card("Dual", "Land", "{T}: Add {U} or {G}."), undefined, [], true).production)
    .toEqual([["U"], ["G"]]);
  expect(toTrialCard(card("Command Tower", "Land"), undefined, ["U", "G"], true).production)
    .toEqual([["U"], ["G"]]);
  const ring = toTrialCard(card("Sol Ring", "Artifact", "{T}: Add {C}{C}.", "{1}"),
    { sourceType: "manaRock" } as ManaSourceProfile, [], true);
  expect(ring.production).toEqual([["C", "C"]]);
  expect(ring.deployment).toEqual({ generic: 1, pips: [] });
});

it("does not invent output for unknown, restricted or activation-cost sources", () => {
  for (const oracle of [undefined, "{T}: Add {U}. Spend this mana only to cast creature spells.", "{1}, {T}: Add {G}."]) {
    const source = toTrialCard(card("Unknown", "Land", oracle), undefined, [], false);
    expect(source.production).toEqual([]);
  }
});

it("plays modal land backs from hand without treating them as fetchable lands or allowing transformed backs", () => {
  const record = {
    ...card("Spell // Land", "Sorcery // Land"), layout: "modal_dfc",
    faces: [
      { name: "Spell", typeLine: "Sorcery", manaCost: "{U}" },
      { name: "Land", typeLine: "Land — Island", oracleText: "This land enters tapped." },
    ],
  };
  expect(toTrialCard(record, undefined, [], true)).toMatchObject({
    land: true, tapped: true, fetchable: false, production: [["U"]],
  });
  expect(toTrialCard(record, undefined, [], false).land).toBe(false);
  expect(toTrialCard({ ...record, layout: "transform" }, undefined, [], true).land).toBe(false);
});
