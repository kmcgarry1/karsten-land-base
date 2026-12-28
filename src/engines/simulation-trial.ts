import type { MtgColourOrColourless } from "../domain/types";
import type { ManaCost } from "./simulation-cost";
import { payWithActivations } from "./simulation-activation";
import { payMana } from "./simulation-payment";
import { BASIC_SUBTYPE_TO_COLOUR } from "../domain/constants";
import type { TrialCard, Production } from "./simulation-sources";
import { availableLandAbilities, DEFAULT_LAND_ASSUMPTIONS, entersTapped, type LandAssumptions } from "./simulation-land";

type Permanent = { card: TrialCard; readyTurn: number; spent: boolean };

function landScore(card: TrialCard, cost: ManaCost, lastTurn: boolean, tapped = card.tapped, production = card.production): number {
  if (!production.length || (lastTurn && tapped)) return 0;
  const coverage = new Set(cost.pips.filter((pip) => production.some((option) => option.includes(pip))));
  return 4 * coverage.size + (tapped ? 1 : 3);
}

type LandPlay = { index: number; face: TrialCard; tapped: boolean; production: Production; score: number };

export function chooseLand(
  hand: TrialCard[], lands: TrialCard[], cost: ManaCost, turn: number, targetTurn: number, assumptions: LandAssumptions,
): LandPlay | undefined {
  const remaining = targetTurn - turn;
  const picks: LandPlay[] = [];
  for (let index = 0; index < hand.length; index++) {
    const card = hand[index]!;
    if (!card.land) continue;
    for (const face of card.landFaces ?? [card]) {
      const tapped = face.entry?.kind === "reveal-type"
        ? entersTapped(face, lands, hand.filter((_, n) => n !== index), assumptions)
        : entersTapped(face, lands, hand, assumptions);
      const production = face.fetch && (!face.fetch.life || assumptions.payLife)
        ? face.fetch.subtypes.flatMap((type) => BASIC_SUBTYPE_TO_COLOUR[type] ? [[BASIC_SUBTYPE_TO_COLOUR[type]!]] : [])
        : [...face.production, ...availableLandAbilities(face, [...lands, face], assumptions)
          .filter(({ filter, sacrifice }) => !filter && !sacrifice).map(({ output }) => output)];
      const projectedTapped = tapped || Boolean(face.fetch?.tapped);
      const score = landScore(face, cost, remaining === 0, projectedTapped, production);
      picks.push({ index, face, tapped: projectedTapped, production, score });
    }
  }
  picks.sort((a, b) => b.score - a.score);
  const first = picks[0];
  if (!first || remaining < 1 || !picks.some(({ tapped, score }) => tapped && score > 0) ||
    !picks.some(({ tapped, score }) => !tapped && score > 0)) return first;

  // Compare a few possible first plays and fill future slots from the visible hand.
  const currentProduction = lands.map((card) => card.production);
  const rankedFuture = [...picks].sort((a, b) => Number(a.tapped) - Number(b.tapped) || b.score - a.score);
  const candidates = [first, ...picks.filter((pick) => pick !== first && pick.tapped !== first.tapped).slice(0, 3)];
  let best = first;
  let bestScore = -1;
  for (const pick of candidates) {
    const projected = [...currentProduction, pick.production];
    const chosen = new Set([pick.index]);
    let turnsLeft = remaining;
    for (const future of rankedFuture) {
      if (!turnsLeft) break;
      if (chosen.has(future.index) || future.tapped && turnsLeft === 1) continue;
      chosen.add(future.index);
      projected.push(future.production);
      turnsLeft--;
    }
    const pays = payMana(cost, projected) !== null;
    const score = Number(pays) * 100 + projected.length * 2 + pick.score + (pays && pick.tapped ? 3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = pick;
    }
  }
  return best;
}

export function canPayByTurn(
  openingHand: TrialCard[], library: TrialCard[], cost: ManaCost, targetTurn: number,
  random?: () => number,
  assumptions: LandAssumptions = DEFAULT_LAND_ASSUMPTIONS,
): boolean {
  const hand = [...openingHand];
  const deck = [...library];
  const battlefield: Permanent[] = [];

  for (let turn = 1; turn <= targetTurn; turn++) {
    const drawn = deck.shift();
    if (drawn) hand.push(drawn);
    for (const permanent of battlefield) permanent.spent = false;
    const lands = battlefield.map(({ card }) => card);
    const play = chooseLand(hand, lands, cost, turn, targetTurn, assumptions);
    if (play) {
      hand.splice(play.index, 1);
      const played = play.face;
      const fetchIndex = played.fetch && (!played.fetch.life || assumptions.payLife)
        ? findFetchTarget(played.fetch, deck, cost, turn === targetTurn, lands, hand, assumptions)
        : -1;
      if (played.fetch && fetchIndex >= 0) {
        const fetched = deck.splice(fetchIndex, 1)[0]!;
        battlefield.push({
          card: fetched, readyTurn: turn + Number(played.fetch.tapped || entersTapped(fetched, lands, hand, assumptions)), spent: false,
        });
        if (random) shuffleInPlace(deck, random);
      } else {
        battlefield.push({ card: played, readyTurn: turn + Number(entersTapped(played, lands, hand, assumptions)), spent: false });
      }
    }
    let floating: MtgColourOrColourless[] = [];
    for (;;) {
      const current = battlefield.map(({ card }) => card);
      const sources = battlefield.map(({ card, readyTurn, spent }) => {
        const ready = readyTurn <= turn && !spent;
        return {
          production: ready ? card.production : [],
          abilities: ready ? availableLandAbilities(card, current, assumptions) : [],
          creature: card.creature,
        };
      });
      if (payWithActivations(cost, sources, floating)) return true;
      const needsFodder = !current.some(({ creature }) => creature) &&
        (current.some(hasSacrificeAbility) || hand.some(hasSacrificeAbility));
      const candidate = hand.findIndex((card) =>
        Boolean(card.deployment && card.production.length || needsFodder && card.fodderCost) &&
        payWithActivations((card.deployment ?? card.fodderCost)!, sources, floating));
      if (candidate < 0) break;
      const ramp = hand.splice(candidate, 1)[0]!;
      const payment = payWithActivations((ramp.deployment ?? ramp.fodderCost)!, sources, floating)!;
      for (const index of payment.sourceIndices) battlefield[index]!.spent = true;
      for (const index of [...payment.sacrifices].sort((a, b) => b - a)) battlefield.splice(index, 1);
      floating = payment.remainingMana;
      battlefield.push({
        card: ramp, readyTurn: turn + Number(ramp.summoningDelay || ramp.tapped), spent: false,
      });
    }
  }
  return false;
}

function hasSacrificeAbility(card: TrialCard): boolean {
  return card.abilities?.some(({ sacrifice }) => sacrifice) ?? false;
}

function findFetchTarget(
  fetch: NonNullable<TrialCard["fetch"]>, deck: TrialCard[], cost: ManaCost, lastTurn: boolean,
  lands: TrialCard[], hand: TrialCard[], assumptions: LandAssumptions,
): number {
  let best = -1;
  let bestScore = 0;
  for (let i = 0; i < deck.length; i++) {
    const card = deck[i]!;
    if (!card.land || card.fetchable === false || (fetch.basicOnly && !card.basic) ||
      !(fetch.basicOnly || card.subtypes.some((type) => fetch.subtypes.includes(type)))) continue;
    const score = landScore(card, cost, lastTurn, fetch.tapped || entersTapped(card, lands, hand, assumptions));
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
