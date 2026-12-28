import type { CardRecord, MtgColour, SpellTarget } from "../domain/types";

export interface ManaCost {
  generic: number;
  pips: MtgColour[];
}

export function parseSimulationCost(value: string | undefined): ManaCost | null {
  const cost = value?.trim().toUpperCase();
  if (!cost || !/^(?:\{(?:\d{1,4}|[WUBRG])\})+$/.test(cost)) return null;
  const parsed: ManaCost = { generic: 0, pips: [] };
  for (const [ , symbol ] of cost.matchAll(/\{([^}]+)\}/g)) {
    if (/^\d+$/.test(symbol!)) parsed.generic += Number(symbol);
    else parsed.pips.push(symbol as MtgColour);
  }
  return parsed;
}

/** Recover costs for targets saved before full mana costs were stored. */
export function simulationCostText(target: SpellTarget, cards: CardRecord[]): string | undefined {
  if (target.manaCost !== undefined) return target.manaCost;
  const name = target.cardName.trim().toLowerCase();
  if (name.startsWith("{")) return target.cardName;
  for (const card of cards) {
    const face = card.faces?.find((face) => face.name.toLowerCase() === name);
    if (face) return face.manaCost;
    if (card.name.toLowerCase() === name) {
      return card.manaCost || card.faces?.find((face) => !face.typeLine.includes("Land"))?.manaCost;
    }
  }
  return undefined;
}
