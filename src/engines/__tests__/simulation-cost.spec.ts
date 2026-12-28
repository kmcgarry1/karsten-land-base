import { describe, expect, it } from "vitest";
import type { CardRecord, SpellTarget } from "../../domain/types";
import { parseSimulationCost, simulationCostText } from "../simulation-cost";

describe("simulation cost", () => {
  it("parses generic and coloured mana, including explicit zero", () => {
    expect(parseSimulationCost("{2}{U}{G}")).toEqual({ generic: 2, pips: ["U", "G"] });
    expect(parseSimulationCost("{0}")).toEqual({ generic: 0, pips: [] });
  });

  it.each(["", "{U/B}", "{W/P}", "{X}{G}", "{C}", "{G} extra"])("rejects %s", (text) => {
    expect(parseSimulationCost(text)).toBeNull();
  });

  it("resolves selected faces, legacy names, and manual expressions", () => {
    const cards: CardRecord[] = [{
      name: "Front // Back", typeLine: "Creature // Creature", cmc: 2, quantity: 1,
      colourIdentity: ["U", "G"],
      faces: [
        { name: "Front", typeLine: "Creature", manaCost: "{1}{U}" },
        { name: "Back", typeLine: "Creature", manaCost: "{2}{G}" },
      ],
    }];
    const resolve = (cardName: string) => simulationCostText({ cardName } as SpellTarget, cards);
    expect(resolve("Back")).toBe("{2}{G}");
    expect(resolve("Front // Back")).toBe("{1}{U}");
    expect(resolve("{2}{U}")).toBe("{2}{U}");
    expect(resolve("Unknown")).toBeUndefined();
  });
});
