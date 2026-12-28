import type { MtgColourOrColourless } from "../domain/types";
import type { ManaCost } from "./simulation-cost";
import { payMana } from "./simulation-payment";
import type { TrialCard } from "./simulation-sources";

type Permanent = { card: TrialCard; readyTurn: number; spent: boolean };

function landScore(card: TrialCard, cost: ManaCost, lastTurn: boolean, tapped = card.tapped): number {
  if (!card.production.length || (lastTurn && tapped)) return 0;
  const coverage = new Set(cost.pips.filter((pip) => card.production.some((option) => option.includes(pip))));
  return 4 * coverage.size + (tapped ? 1 : 3);
}

export function canPayByTurn(
  openingHand: TrialCard[], library: TrialCard[], cost: ManaCost, targetTurn: number,
  random?: () => number,
): boolean {
  const hand = [...openingHand];
  const deck = [...library];
  const battlefield: Permanent[] = [];

  for (let turn = 1; turn <= targetTurn; turn++) {
    const drawn = deck.shift();
    if (drawn) hand.push(drawn);
    for (const permanent of battlefield) permanent.spent = false;
    const lastTurn = turn === targetTurn;
    let bestIndex = -1;
    let bestScore = -1;
    let bestFetchIndex = -1;
    for (let i = 0; i < hand.length; i++) {
      const card = hand[i]!;
      if (!card.land) continue;
      const fetchIndex = card.fetch ? findFetchTarget(card.fetch, deck, cost, lastTurn) : -1;
      const fetched = deck[fetchIndex];
      const score = fetched
        ? landScore(fetched, cost, lastTurn, card.fetch!.tapped || fetched.tapped)
        : landScore(card, cost, lastTurn);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
        bestFetchIndex = fetchIndex;
      }
    }
    if (bestIndex >= 0) {
      const played = hand.splice(bestIndex, 1)[0]!;
      if (played.fetch && bestFetchIndex >= 0) {
        const fetched = deck.splice(bestFetchIndex, 1)[0]!;
        battlefield.push({
          card: fetched, readyTurn: turn + Number(played.fetch.tapped || fetched.tapped), spent: false,
        });
        if (random) shuffleInPlace(deck, random);
      } else {
        battlefield.push({ card: played, readyTurn: turn + Number(played.tapped), spent: false });
      }
    }
    let floating: MtgColourOrColourless[] = [];
    for (;;) {
      const ready = battlefield.filter(({ readyTurn, spent }) => readyTurn <= turn && !spent);
      const sources = ready.map(({ card }) => card.production);
      if (payMana(cost, sources, floating)) return true;
      const rampIndex = hand.findIndex(({ deployment, production }) =>
        deployment && production.length && payMana(deployment, sources, floating),
      );
      if (rampIndex < 0) break;
      const ramp = hand.splice(rampIndex, 1)[0]!;
      const payment = payMana(ramp.deployment!, sources, floating)!;
      for (const index of payment.sourceIndices) ready[index]!.spent = true;
      floating = payment.remainingMana;
      battlefield.push({
        card: ramp, readyTurn: turn + Number(ramp.summoningDelay || ramp.tapped), spent: false,
      });
    }
  }
  return false;
}

function findFetchTarget(
  fetch: NonNullable<TrialCard["fetch"]>, deck: TrialCard[], cost: ManaCost, lastTurn: boolean,
): number {
  let best = -1;
  let bestScore = 0;
  for (let i = 0; i < deck.length; i++) {
    const card = deck[i]!;
    if (!card.land || card.fetchable === false || (fetch.basicOnly && !card.basic) ||
      !(fetch.basicOnly || card.subtypes.some((type) => fetch.subtypes.includes(type)))) continue;
    const score = landScore(card, cost, lastTurn, fetch.tapped || card.tapped);
    if (score > bestScore || (score === bestScore && best >= 0 && card.name < deck[best]!.name)) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

export function shuffleInPlace<T>(cards: T[], random: () => number): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
}
