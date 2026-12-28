import { BASIC_LAND_SUBTYPES } from "../domain/constants";
import type { AnalysisSettings, MtgColour, MtgColourOrColourless } from "../domain/types";
import type { Production, TrialCard } from "./simulation-sources";

export type EntryRule =
  | { kind: "life" | "opponents" | "maximum-lands" | "minimum-lands" | "minimum-basics"; count: number }
  | { kind: "control-type" | "reveal-type"; types: string[] };

export interface LandAbility {
  output: MtgColourOrColourless[];
  life?: number;
  types?: string[];
  filter?: MtgColour[];
  sacrifice?: boolean;
}

export interface LandAssumptions {
  opponents: number;
  payLife: boolean;
}

export function landAssumptions(settings: AnalysisSettings): LandAssumptions {
  return { opponents: settings.simulationOpponents ?? 3, payLife: settings.simulationPayLife ?? true };
}

export const DEFAULT_LAND_ASSUMPTIONS: LandAssumptions = { opponents: 3, payLife: true };

function landTypes(text: string): string[] {
  return BASIC_LAND_SUBTYPES.filter((type) => new RegExp(`\\b${type}\\b`, "i").test(text));
}

export function readEntryRule(oracle: string): EntryRule | undefined {
  const life = oracle.match(/you may pay (\d+) life\. If you don.t, (?:it|this land) enters(?: the battlefield)? tapped/i);
  if (life) return { kind: "life", count: Number(life[1]) };
  if (/enters(?: the battlefield)? tapped unless you have two or more opponents/i.test(oracle)) return { kind: "opponents", count: 2 };
  if (/enters(?: the battlefield)? tapped unless you control two or fewer other lands/i.test(oracle)) return { kind: "maximum-lands", count: 2 };
  if (/enters(?: the battlefield)? tapped unless you control two or more other lands/i.test(oracle)) return { kind: "minimum-lands", count: 2 };
  if (/enters(?: the battlefield)? tapped unless you control two or more basic lands/i.test(oracle)) return { kind: "minimum-basics", count: 2 };
  const reveal = oracle.match(/you may reveal ([^.]+) card from your hand\. If you don.t, (?:it|this land) enters(?: the battlefield)? tapped/i);
  if (reveal?.[1] && landTypes(reveal[1]).length) return { kind: "reveal-type", types: landTypes(reveal[1]) };
  const check = oracle.match(/enters(?: the battlefield)? tapped unless you control ([^.]+)/i);
  if (check?.[1] && /^an? \w+(?: or an? \w+)?$/i.test(check[1]) && landTypes(check[1]).length) {
    return { kind: "control-type", types: landTypes(check[1]) };
  }
}

export function entersTapped(
  card: TrialCard, battlefield: TrialCard[], hand: TrialCard[], assumptions: LandAssumptions,
): boolean {
  const rule = card.entry;
  if (!rule) return card.tapped;
  switch (rule.kind) {
    case "life": return !assumptions.payLife;
    case "opponents": return assumptions.opponents < rule.count;
    case "maximum-lands": return battlefield.filter((land) => land.land).length > rule.count;
    case "minimum-lands": return battlefield.filter((land) => land.land).length < rule.count;
    case "minimum-basics": return battlefield.filter((land) => land.basic).length < rule.count;
    case "control-type": return !battlefield.some((land) => rule.types.some((type) => land.subtypes.includes(type)));
    case "reveal-type": return !hand.some((land) => rule.types.some((type) =>
      (land.handSubtypes ?? land.subtypes).includes(type)));
  }
}

function literalOutput(text: string): Production {
  const alternatives = text.toUpperCase().split(/,?\s+OR\s+|,\s*/);
  if (!alternatives.every((option) => /^(?:\{[WUBRGC]\})+$/.test(option))) return [];
  return alternatives.map((option) =>
    Array.from(option.matchAll(/\{([WUBRGC])\}/g), (match) => match[1] as MtgColourOrColourless),
  );
}

export function readLandAbilities(oracle: string): LandAbility[] {
  return oracle.split("\n").flatMap((line): LandAbility[] => {
    const life = line.match(/^\{T\}, Pay (\d+) life: Add ([^.]+)\.$/i);
    if (life) return literalOutput(life[2]!).map((output) => ({ output, life: Number(life[1]) }));
    const damaged = line.match(/^\{T\}: Add ([^.]+)\. This land deals 1 damage to you\.$/i);
    if (damaged) return literalOutput(damaged[1]!).map((output) => ({ output }));
    const conditional = line.match(/^\{T\}: Add ([^.]+)\. Activate only if you control (an? \w+(?: or an? \w+)?)\.$/i);
    if (conditional && landTypes(conditional[2]!).length) {
      return literalOutput(conditional[1]!).map((output) => ({ output, types: landTypes(conditional[2]!) }));
    }
    const filter = line.match(/^\{([WUBRG])\/([WUBRG])\}, \{T\}: Add ([^.]+)\.$/i);
    if (filter) {
      const colours = [filter[1]!.toUpperCase(), filter[2]!.toUpperCase()] as MtgColour[];
      return literalOutput(filter[3]!).map((output) => ({ output, filter: colours }));
    }
    const sacrifice = line.match(/^\{T\}, Sacrifice a creature: Add ([^.]+)\.$/i);
    if (sacrifice) return literalOutput(sacrifice[1]!).map((output) => ({ output, sacrifice: true }));
    return [];
  });
}

export function availableLandAbilities(card: TrialCard, battlefield: TrialCard[], assumptions: LandAssumptions): LandAbility[] {
  return (card.abilities ?? []).filter(({ life, types }) =>
    (!life || assumptions.payLife) &&
    (!types || battlefield.some((land) => types.some((type) => land.subtypes.includes(type)))));
}
