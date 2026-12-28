import { expect, it } from "vitest";
import type { CardRecord, ManaSourceProfile } from "../../domain/types";
import { toTrialCard } from "../simulation-sources";
import { canPayByTurn } from "../simulation-trial";
import { parseSimulationCost } from "../simulation-cost";
import { availableLandAbilities, DEFAULT_LAND_ASSUMPTIONS, entersTapped, readEntryRule } from "../simulation-land";

const card = (name: string, typeLine = "Land", oracleText = ""): CardRecord =>
  ({ name, typeLine, oracleText, colourIdentity: [], cmc: 0, quantity: 1 });
const source = (name: string, text = "", type = "Land") => toTrialCard(card(name, type, text), undefined, ["W", "B"], true);
const plains = source("Plains", "", "Basic Land — Plains");
const swamp = source("Swamp", "", "Basic Land — Swamp");
const shrine = source("Godless Shrine", "As this land enters, you may pay 2 life. If you don't, it enters tapped.", "Land — Plains Swamp");
const noLife = { opponents: 3, payLife: false };

it("pays to deploy fodder for Phyrexian Tower", () => {
  const tower = source("Phyrexian Tower", "{T}: Add {C}.\n{T}, Sacrifice a creature: Add {B}{B}.");
  const creature = toTrialCard({ ...card("Carrion Feeder", "Creature — Zombie"), manaCost: "{B}" }, undefined, ["W", "B"], true);
  const cost = parseSimulationCost("{B}{B}")!;
  expect(canPayByTurn([swamp, tower, creature], [], cost, 2)).toBe(true);
  expect(canPayByTurn([swamp, tower], [], cost, 2)).toBe(false);
  expect(canPayByTurn([plains, tower, creature], [], cost, 2)).toBe(false);
});

it("models life, opponent count, and damage as separate assumptions", () => {
  const vault = source("Vault of Champions", "This land enters tapped unless you have two or more opponents.\n{T}: Add {W} or {B}.");
  const clearing = source("Silent Clearing", "{T}, Pay 1 life: Add {W} or {B}.");
  const caves = source("Caves of Koilos", "{T}: Add {C}.\n{T}: Add {W} or {B}. This land deals 1 damage to you.");
  const white = parseSimulationCost("{W}")!;
  expect(canPayByTurn([vault], [], white, 1)).toBe(true);
  expect(canPayByTurn([vault], [], white, 1, undefined, { ...noLife, opponents: 1 })).toBe(false);
  expect(canPayByTurn([shrine], [], white, 1)).toBe(true);
  expect(canPayByTurn([shrine], [], white, 1, undefined, noLife)).toBe(false);
  expect(canPayByTurn([clearing], [], white, 1)).toBe(true);
  expect(canPayByTurn([clearing], [], white, 1, undefined, noLife)).toBe(false);
  expect(canPayByTurn([caves], [], white, 1, undefined, noLife)).toBe(true);
  const vista = toTrialCard(card("Prismatic Vista"), { isFetchland: true } as ManaSourceProfile, ["W"], true);
  expect(canPayByTurn([vista], [swamp, plains], white, 1)).toBe(true);
  expect(canPayByTurn([vista], [swamp, plains], white, 1, undefined, noLife)).toBe(false);
});

it("uses the correct count, land types and zone for entry conditions", () => {
  const cases = [
    ["Concealed Courtyard", "This land enters tapped unless you control two or fewer other lands.", [shrine, plains], [shrine, plains, swamp], [], []],
    ["Shattered Sanctum", "This land enters tapped unless you control two or more other lands.", [plains, shrine], [shrine], [], []],
    ["Eclipsed Steppe", "This land enters tapped unless you control two or more basic lands.", [plains, swamp], [plains, shrine], [], []],
    ["Isolated Chapel", "This land enters tapped unless you control a Plains or a Swamp.", [shrine], [], [], [plains]],
    ["Shineshadow Snarl", "As this land enters, you may reveal a Plains or Swamp card from your hand. If you don't, this land enters tapped.", [], [shrine], [plains], []],
  ] as const;
  for (const [name, text, yes, no, reveal, noReveal] of cases) {
    const land = source(name, text);
    expect(land.entry).toEqual(readEntryRule(text));
    const hand = [...reveal];
    expect(entersTapped(land, [...yes], hand, DEFAULT_LAND_ASSUMPTIONS)).toBe(false);
    expect(hand).toEqual(reveal);
    expect(entersTapped(land, [...no], [...noReveal], DEFAULT_LAND_ASSUMPTIONS)).toBe(true);
  }
  const flats = toTrialCard(card("Marsh Flats"), { isFetchland: true } as ManaSourceProfile, ["W"], true);
  expect(canPayByTurn([flats], [swamp, shrine], parseSimulationCost("{W}")!, 1)).toBe(true);
});

it("checks land types at activation and keeps modal faces distinct", () => {
  const verge = source("Bleachbone Verge", "{T}: Add {B}.\n{T}: Add {W}. Activate only if you control a Plains or a Swamp.");
  const field = source("Tainted Field", "{T}: Add {C}.\n{T}: Add {W} or {B}. Activate only if you control a Swamp.");
  expect(verge.production).toEqual([["B"]]);
  expect(field.production).toEqual([["C"]]);
  expect(availableLandAbilities(verge, [], noLife)).toEqual([]);
  expect(availableLandAbilities(verge, [shrine], noLife)).toMatchObject([{ output: ["W"] }]);
  expect(availableLandAbilities(field, [plains], noLife)).toEqual([]);
  expect(availableLandAbilities(field, [{ ...swamp, tapped: true }], noLife)).toHaveLength(2);
  const pathway = toTrialCard({
    ...card("Brightclimb Pathway // Grimclimb Pathway"), layout: "modal_dfc",
    faces: [
      { name: "Brightclimb Pathway", typeLine: "Land", oracleText: "{T}: Add {W}." },
      { name: "Grimclimb Pathway", typeLine: "Land", oracleText: "{T}: Add {B}." },
    ],
  }, undefined, ["W", "B"], true);
  expect(canPayByTurn([pathway], [], parseSimulationCost("{B}")!, 1)).toBe(true);
  const [front] = pathway.landFaces!;
  expect(canPayByTurn([front!], [], parseSimulationCost("{B}")!, 3)).toBe(false);
  const modalBack = toTrialCard({ ...card("Spell // Land", "Sorcery // Land"), layout: "modal_dfc",
    faces: [{ name: "Spell", typeLine: "Sorcery" }, { name: "Land", typeLine: "Land — Plains" }],
  }, undefined, ["W"], true);
  expect(modalBack.fetchable).toBe(false);
  const flats = toTrialCard(card("Marsh Flats"), { isFetchland: true } as ManaSourceProfile, ["W"], true);
  expect(canPayByTurn([flats], [swamp, modalBack], parseSimulationCost("{W}")!, 1)).toBe(false);
});
