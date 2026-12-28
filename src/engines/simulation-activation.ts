import type { MtgColourOrColourless } from "../domain/types";
import type { ManaCost } from "./simulation-cost";
import type { LandAbility } from "./simulation-land";
import { payMana } from "./simulation-payment";
import type { Production } from "./simulation-sources";

type Mana = MtgColourOrColourless;
type Source = { production: Production; abilities: LandAbility[]; creature?: boolean };
type Payment = NonNullable<ReturnType<typeof payMana>> & { sacrifices: number[] };

// Each branch represents a legal activation, with mana input spent before output.
export function payWithActivations(cost: ManaCost, sources: Source[], floating: Mana[] = []): Payment | null {
  const production = sources.map(({ production, abilities }) =>
    abilities.some(({ filter, sacrifice }) => !filter && !sacrifice)
      ? [...production, ...abilities.filter(({ filter, sacrifice }) => !filter && !sacrifice).map(({ output }) => output)]
      : production,
  );
  const simple = payMana(cost, production, floating);
  if (simple) return { ...simple, sacrifices: [] };
  const special = sources.flatMap(({ abilities }, index) =>
    abilities.filter(({ filter, sacrifice }) => filter || sacrifice).map((ability) => ({ index, ability })),
  );
  if (!special.length) return null;
  const used = new Set<number>();
  const sacrificed = new Set<number>();
  let visits = 0;

  function search(pool: Mana[]): Payment | null {
    if (++visits > 96) return null;
    if (used.size) {
      const payment = payMana(cost, production.map((options, i) => used.has(i) || sacrificed.has(i) ? [] : options), pool);
      if (payment) return { ...payment, sourceIndices: [...used, ...payment.sourceIndices], sacrifices: [...sacrificed] };
    }
    for (const { index, ability } of special) {
      if (visits > 96) return null;
      if (used.has(index) || sacrificed.has(index)) continue;
      used.add(index);
      if (ability.sacrifice) {
        for (let i = 0; i < sources.length; i++) {
          if (!sources[i]?.creature || sacrificed.has(i) || i === index) continue;
          sacrificed.add(i);
          const payment = search([...pool, ...ability.output]);
          if (payment) return payment;
          // A creature with an unused mana ability can tap before being sacrificed.
          for (const option of used.has(i) ? [] : production[i]!) {
            used.add(i);
            const withMana = search([...pool, ...option, ...ability.output]);
            used.delete(i);
            if (withMana) return withMana;
          }
          sacrificed.delete(i);
        }
      }
      for (const colour of ability.filter ?? []) {
        const floatingIndex = pool.indexOf(colour);
        if (floatingIndex >= 0) {
          const rest = pool.filter((_, i) => i !== floatingIndex);
          const payment = search([...rest, ...ability.output]);
          if (payment) return payment;
        }
        for (let payer = 0; payer < production.length; payer++) {
          if (used.has(payer) || sacrificed.has(payer)) continue;
          for (const option of production[payer]!) {
            const pip = option.indexOf(colour);
            if (pip < 0) continue;
            used.add(payer);
            const payment = search([...pool, ...option.filter((_, i) => i !== pip), ...ability.output]);
            used.delete(payer);
            if (payment) return payment;
          }
        }
      }
      used.delete(index);
    }
    return null;
  }
  return search(floating);
}
