import { ALL_COLOURS, type CardRecord, type LandDiagnostic, type ManaSourceProfile, type MtgColour, type MtgColourOrColourless } from "../domain/types";
import { parseSimulationCost, type ManaCost } from "./simulation-cost";
import { BASIC_SUBTYPE_TO_COLOUR, FETCHLAND_TARGETS } from "../domain/constants";
import { readEntryRule, readLandAbilities, type EntryRule, type LandAbility } from "./simulation-land";

export type Production = MtgColourOrColourless[][];

export interface TrialCard {
  name: string;
  land: boolean;
  tapped: boolean;
  production: Production;
  deployment: ManaCost | null;
  summoningDelay: boolean;
  subtypes: string[];
  basic: boolean;
  fetchable?: boolean;
  fetch?: { subtypes: string[]; basicOnly: boolean; tapped: boolean; life?: boolean };
  entry?: EntryRule;
  abilities?: LandAbility[];
  handSubtypes?: string[];
  landFaces?: TrialCard[];
  creature?: boolean;
  fodderCost?: ManaCost | null;
  diagnostics?: LandDiagnostic["reason"][];
}

const typedFetches = new Set([
  "Polluted Delta", "Flooded Strand", "Bloodstained Mire", "Wooded Foothills", "Windswept Heath",
  "Misty Rainforest", "Verdant Catacombs", "Scalding Tarn", "Arid Mesa", "Marsh Flats",
]);
const basicFetches = new Set(["Evolving Wilds", "Terramorphic Expanse", "Prismatic Vista", "Fabled Passage"]);

function productionFromText(oracleText: string | undefined, identity: MtgColour[]): Production {
  const options: Production = [];
  for (const line of (oracleText ?? "").split(/\n/)) {
    const ability = line.match(/^\{T\}: Add ([^.]+)\.$/i)?.[1];
    if (!ability) continue;
    if (/^one mana of any color$/i.test(ability)) {
      options.push(...ALL_COLOURS.map((colour) => [colour]));
    } else if (/^one mana of any color in your commander's color identity$/i.test(ability)) {
      options.push(...identity.map((colour) => [colour]));
    } else {
      const alternatives = ability.toUpperCase().split(/,?\s+OR\s+|,\s*/);
      if (alternatives.every((option) => /^(?:\{[WUBRGC]\})+$/.test(option))) {
        options.push(...alternatives.map((option) =>
          Array.from(option.matchAll(/\{([WUBRGC])\}/g), (match) => match[1] as MtgColourOrColourless),
        ));
      }
    }
  }
  return options;
}

export function toTrialCard(
  card: CardRecord,
  profile: ManaSourceProfile | undefined,
  identity: MtgColour[],
  countMdfcs: boolean,
): TrialCard {
  const frontType = (card.faces?.[0]?.typeLine ?? card.typeLine).split(" // ")[0]!;
  const modalLands = card.layout === "modal_dfc" && card.faces?.every((face) => /\bLand\b/i.test(face.typeLine.split("—")[0]!))
    ? card.faces : undefined;
  if (modalLands && modalLands.length > 1) {
    const options = modalLands.map((face) =>
      toTrialCard({ ...card, layout: undefined, faces: undefined, name: face.name,
        typeLine: face.typeLine, oracleText: face.oracleText, producedMana: face.producedMana },
      undefined, identity, countMdfcs));
    return { ...options[0]!, name: card.name, landFaces: options };
  }
  const landFace = countMdfcs && card.layout === "modal_dfc"
    ? card.faces?.find((face) => /\bLand\b/i.test(face.typeLine.split("—")[0]!))
    : undefined;
  const type = (landFace?.typeLine ?? frontType).split("—");
  const land = /\bLand\b/i.test(type[0] ?? "");
  const frontIsLand = /\bLand\b/i.test(frontType.split("—")[0] ?? "");
  const oracle = landFace?.oracleText ?? card.faces?.[0]?.oracleText ?? card.oracleText;
  const creature = /\bCreature\b/i.test(type[0] ?? "");
  const deployment = !land && profile && (profile.sourceType === "manaDork" || profile.sourceType === "manaRock" || profile.sourceType === "twoManaRock")
    ? parseSimulationCost(card.manaCost) : null;
  const subtypes = type[1]?.trim().split(/\s+/) ?? [];
  const basic = land && /\bBasic\b/i.test(type[0] ?? "");
  let production = land || deployment ? productionFromText(oracle, identity) : [];
  if (land) {
    for (const subtype of subtypes) {
      const colour = BASIC_SUBTYPE_TO_COLOUR[subtype];
      if (colour && !production.some((option) => option.length === 1 && option[0] === colour)) {
        production.push([colour]);
      }
    }
  }
  if (basic && production.length === 0) {
    production = (card.producedMana ?? profile?.producedColours ?? []).map((colour) => [colour]);
  }
  if (land && card.name === "Command Tower") production = identity.map((colour) => [colour]);
  if (profile?.untapCondition === "bounce") production = [];
  const fetch = land && profile?.isFetchland && (typedFetches.has(card.name) || basicFetches.has(card.name))
    ? {
        subtypes: FETCHLAND_TARGETS[card.name]!,
        basicOnly: basicFetches.has(card.name),
        tapped: basicFetches.has(card.name) && card.name !== "Prismatic Vista",
        life: typedFetches.has(card.name) || card.name === "Prismatic Vista",
      }
    : undefined;
  const entry = land ? readEntryRule(oracle ?? "") : undefined;
  const diagnostics: LandDiagnostic["reason"][] = [];
  if (land && !entry && (/enters(?: the battlefield)? tapped unless/i.test(oracle ?? "") ||
    /if you don.t, (?:it|this land) enters(?: the battlefield)? tapped/i.test(oracle ?? "") ||
    profile?.untapCondition === "bounce")) diagnostics.push("entry");
  if (land && oracle?.split("\n").some((line) => /create a treasure token/i.test(line) ||
    (/: Add /i.test(line) && !line.startsWith("(") &&
      !productionFromText(line, identity).length && !readLandAbilities(line).length))) {
    diagnostics.push("mana");
  }
  if (land && profile?.isFetchland && (!fetch || card.name === "Fabled Passage")) diagnostics.push("fetch");
  return {
    name: card.name, land,
    tapped: Boolean(profile?.isTappedOnEntry || profile?.untapCondition && profile.untapCondition !== "none" ||
      /\benters (?:the battlefield )?tapped\b/i.test(oracle ?? "")),
    production, deployment, summoningDelay: creature,
    subtypes: subtypes.length ? subtypes : profile?.typedLandSubtypes ?? [],
    basic,
    fetchable: frontIsLand,
    fetch,
    handSubtypes: frontIsLand ? frontType.split("—")[1]?.trim().split(/\s+/) ?? [] : [],
    entry,
    abilities: land ? readLandAbilities(oracle ?? "") : undefined,
    creature,
    fodderCost: creature ? parseSimulationCost(card.faces?.[0]?.manaCost ?? card.manaCost) : null,
    diagnostics,
  };
}
