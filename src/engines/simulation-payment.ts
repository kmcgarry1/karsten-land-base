import type { MtgColourOrColourless } from "../domain/types";
import type { ManaCost } from "./simulation-cost";
import type { Production } from "./simulation-sources";

type Mana = MtgColourOrColourless;
type Payment = { sourceIndices: number[]; remainingMana: Mana[] };

/** Search only sources that can satisfy outstanding pips, then pay the generic remainder. */
export function payMana(
  cost: ManaCost, sources: Production[], floating: Mana[] = [],
): Payment | null {
  const capacity = sources.map((options) =>
    options.reduce<Mana[]>((best, option) => option.length > best.length ? option : best, []),
  );
  if (capacity.reduce((sum, option) => sum + option.length, floating.length) < cost.generic + cost.pips.length) {
    return null;
  }
  const missing = [...cost.pips];
  const leftovers = [...floating];
  for (const pip of cost.pips) {
    const index = leftovers.indexOf(pip);
    if (index >= 0) {
      leftovers.splice(index, 1);
      missing.splice(missing.indexOf(pip), 1);
    }
  }
  const used = new Set<number>();
  const misses = new Set<string>();

  function search(pips: Mana[], pool: Mana[]): Payment | null {
    if (!pips.length) {
      const sourceIndices = [...used];
      const remainingMana = [...pool];
      for (let i = 0; i < capacity.length && remainingMana.length < cost.generic; i++) {
        const option = capacity[i]!;
        if (option.length && !used.has(i)) {
          sourceIndices.push(i);
          remainingMana.push(...option);
        }
      }
      return remainingMana.length >= cost.generic
        ? { sourceIndices, remainingMana: remainingMana.slice(cost.generic) }
        : null;
    }
    const key = `${[...used].sort((a, b) => a - b)}:${pips.join("")}:${pool.length}`;
    if (misses.has(key)) return null;
    const pip = pips[0]!;
    const tried = new Set<string>();
    for (let i = 0; i < sources.length; i++) {
      if (used.has(i)) continue;
      const options = sources[i]!;
      const signature = options.map((option) => option.join("")).join("/");
      if (tried.has(signature)) continue;
      tried.add(signature);
      for (const option of options) {
        if (!option.includes(pip)) continue;
        const remaining = [...pips];
        const extra = [...pool];
        for (const mana of option) {
          const index = remaining.indexOf(mana);
          if (index < 0) extra.push(mana);
          else remaining.splice(index, 1);
        }
        used.add(i);
        const payment = search(remaining, extra);
        used.delete(i);
        if (payment) return payment;
      }
    }
    misses.add(key);
    return null;
  }

  // Fail early when even independent counts cannot satisfy a colour.
  for (const pip of new Set(missing)) {
    const available = sources.reduce((sum, options) => sum + options.reduce(
      (most, option) => Math.max(most, option.filter((mana) => mana === pip).length), 0,
    ), 0);
    if (available < missing.filter((mana) => mana === pip).length) return null;
  }
  return search(missing, leftovers);
}
