// Trí tuệ nhân tạo (Bot AI) ghi nhớ vị trí bài & tính xác suất Mèo Nổ cho Mèo Nổ 2 (Web 3D)
import type { CardInstance, CardType } from '../src/shared/types';

export interface BotSeatView {
  seatIndex: number;
  isAlive: boolean;
  hand: CardInstance[];
}

export interface CatComboChoice {
  comboSize: 2 | 3;
  baseCatType: CardType;
  cards: CardInstance[];
}

export type BotTurnDecision =
  | { kind: 'draw' }
  | { kind: 'play_single'; card: CardInstance; targetSeat?: number }
  | { kind: 'play_combo'; combo: CatComboChoice; targetSeat: number; desiredCardType?: CardType };

const STANDARD_CATS: readonly CardType[] = [
  'Tacocat',
  'Cattermelon',
  'HairyPotatoCat',
  'BeardCat',
  'RainbowRalphingCat',
];

export function isCatOrFeral(type: CardType): boolean {
  return (
    type === 'Tacocat' ||
    type === 'Cattermelon' ||
    type === 'HairyPotatoCat' ||
    type === 'BeardCat' ||
    type === 'RainbowRalphingCat' ||
    type === 'FeralCat'
  );
}

export function isBombCard(type: CardType): boolean {
  return type === 'ExplodingKitten' || type === 'ImplodingKitten';
}

export function isValidCatCombo(cards: readonly CardInstance[]): {
  valid: boolean;
  comboSize: 2 | 3;
  resolvedCatType: CardType;
} {
  if (!cards || (cards.length !== 2 && cards.length !== 3)) {
    return { valid: false, comboSize: 2, resolvedCatType: 'Tacocat' };
  }

  let hasBaseCat = false;
  let baseType: CardType = 'FeralCat';

  for (const c of cards) {
    if (!c || !isCatOrFeral(c.type)) {
      return { valid: false, comboSize: 2, resolvedCatType: 'Tacocat' };
    }
    if (c.type !== 'FeralCat') {
      if (!hasBaseCat) {
        hasBaseCat = true;
        baseType = c.type;
      } else if (c.type !== baseType) {
        return { valid: false, comboSize: 2, resolvedCatType: 'Tacocat' };
      }
    }
  }

  return {
    valid: true,
    comboSize: cards.length as 2 | 3,
    resolvedCatType: hasBaseCat ? baseType : 'FeralCat',
  };
}

export function findPartnerForSingleCat(
  hand: readonly CardInstance[],
  primaryCat: CardInstance
): CardInstance | null {
  if (!primaryCat || !isCatOrFeral(primaryCat.type)) return null;

  if (primaryCat.type !== 'FeralCat') {
    for (const c of hand) {
      if (c.id !== primaryCat.id && c.type === primaryCat.type) return c;
    }
    for (const c of hand) {
      if (c.id !== primaryCat.id && c.type === 'FeralCat') return c;
    }
  } else {
    for (const c of hand) {
      if (c.id !== primaryCat.id && isCatOrFeral(c.type) && c.type !== 'FeralCat') return c;
    }
    for (const c of hand) {
      if (c.id !== primaryCat.id && c.type === 'FeralCat') return c;
    }
  }

  return null;
}

export function findCatCombosInHand(hand: readonly CardInstance[]): CatComboChoice[] {
  const results: CatComboChoice[] = [];
  const ferals: CardInstance[] = [];
  const byCat = new Map<CardType, CardInstance[]>();

  for (const catType of STANDARD_CATS) {
    byCat.set(catType, []);
  }

  for (const c of hand) {
    if (!c) continue;
    if (c.type === 'FeralCat') {
      ferals.push(c);
    } else if (byCat.has(c.type)) {
      byCat.get(c.type)!.push(c);
    }
  }

  // 1. 3-of-a-Kind combos
  for (const catType of STANDARD_CATS) {
    const list = byCat.get(catType)!;
    if (list.length >= 3) {
      results.push({ comboSize: 3, baseCatType: catType, cards: [list[0], list[1], list[2]] });
    } else if (list.length > 0 && list.length + ferals.length >= 3) {
      const cards = [...list, ...ferals.slice(0, 3 - list.length)];
      results.push({ comboSize: 3, baseCatType: catType, cards });
    }
  }
  if (ferals.length >= 3) {
    results.push({ comboSize: 3, baseCatType: 'FeralCat', cards: [ferals[0], ferals[1], ferals[2]] });
  }

  // 2. 2-of-a-Kind combos
  for (const catType of STANDARD_CATS) {
    const list = byCat.get(catType)!;
    if (list.length >= 2) {
      results.push({ comboSize: 2, baseCatType: catType, cards: [list[0], list[1]] });
    } else if (list.length === 1 && ferals.length >= 1) {
      results.push({ comboSize: 2, baseCatType: catType, cards: [list[0], ferals[0]] });
    }
  }
  if (ferals.length >= 2) {
    results.push({ comboSize: 2, baseCatType: 'FeralCat', cards: [ferals[0], ferals[1]] });
  }

  return results;
}

function countType(hand: readonly CardInstance[], type: CardType): number {
  let n = 0;
  for (const c of hand) {
    if (c.type === type) n++;
  }
  return n;
}

function hasType(hand: readonly CardInstance[], type: CardType): boolean {
  return hand.some((c) => c.type === type);
}

function findType(hand: readonly CardInstance[], type: CardType): CardInstance | undefined {
  return hand.find((c) => c.type === type);
}

function evaluateCardKeepPriority(hand: readonly CardInstance[], card: CardInstance): number {
  switch (card.type) {
    case 'ExplodingKitten':
      // Streaking Kittens pro move: hand a live Exploding Kitten directly to the Favor requester!
      return -100;
    case 'StreakingKitten':
      return hasType(hand, 'ExplodingKitten') ? 2000 : 95;
    case 'Defuse':
      return 1000;
    case 'TargetedAttack':
      return 90;
    case 'Attack':
      return 88;
    case 'CatomicBomb':
      return 86;
    case 'SuperSkip':
      return 84;
    case 'Nope':
      return 82;
    case 'Skip':
      return 75;
    case 'Reverse':
      return 74;
    case 'DrawFromTheBottom':
      return 72;
    case 'AlterTheFuture':
      return 62;
    case 'SwapTopAndBottom':
      return 58;
    case 'Shuffle':
      return 55;
    case 'Favor':
      return 52;
    case 'SeeTheFuture':
      return 48;
    case 'FeralCat':
      return 38;
    default: {
      if (isCatOrFeral(card.type)) {
        const copies = countType(hand, card.type);
        const ferals = countType(hand, 'FeralCat');
        return copies >= 2 || ferals >= 1 ? 26 : 10;
      }
      return 30;
    }
  }
}

export function chooseWeakestCardToGive(hand: readonly CardInstance[]): CardInstance | null {
  if (!hand || hand.length === 0) return null;
  let weakest = hand[0];
  let lowestScore = evaluateCardKeepPriority(hand, weakest);

  for (let i = 1; i < hand.length; i++) {
    const score = evaluateCardKeepPriority(hand, hand[i]);
    if (score < lowestScore) {
      lowestScore = score;
      weakest = hand[i];
    }
  }
  return weakest;
}

function isEscapeAction(type: CardType): boolean {
  return (
    type === 'Attack' ||
    type === 'TargetedAttack' ||
    type === 'Skip' ||
    type === 'SuperSkip' ||
    type === 'Reverse' ||
    type === 'DrawFromTheBottom' ||
    type === 'SwapTopAndBottom' ||
    type === 'AlterTheFuture' ||
    type === 'CatomicBomb' ||
    type === 'Shuffle'
  );
}

export class BotBrain {
  readonly botSeat: number;
  knownDrawPilePositions = new Map<number, CardType>();
  knownBottomCard: CardType | null = null;

  constructor(botSeat: number) {
    this.botSeat = botSeat;
  }

  resetMemory(): void {
    this.knownDrawPilePositions.clear();
    this.knownBottomCard = null;
  }

  onSeeTheFuture(topCards: readonly CardInstance[]): void {
    for (let i = 0; i < topCards.length && i < 3; i++) {
      if (topCards[i]) {
        this.knownDrawPilePositions.set(i, topCards[i].type);
      }
    }
  }

  onCardDrawnFromTop(): void {
    if (this.knownDrawPilePositions.size === 0) return;
    const shifted = new Map<number, CardType>();
    for (const [idx, cType] of this.knownDrawPilePositions.entries()) {
      const nextIdx = idx - 1;
      if (nextIdx >= 0) {
        shifted.set(nextIdx, cType);
      }
    }
    this.knownDrawPilePositions = shifted;
  }

  onCardDrawnFromBottom(): void {
    this.knownBottomCard = null;
  }

  onThisBotInsertedBomb(
    insertIndex: number,
    bombType: CardType,
    drawPileCountAfterInsert: number
  ): void {
    const clamped = Math.max(0, insertIndex);
    const updated = new Map<number, CardType>();
    for (const [idx, cType] of this.knownDrawPilePositions.entries()) {
      updated.set(idx >= clamped ? idx + 1 : idx, cType);
    }
    updated.set(clamped, bombType);
    this.knownDrawPilePositions = updated;

    if (drawPileCountAfterInsert > 0 && clamped === drawPileCountAfterInsert - 1) {
      this.knownBottomCard = bombType;
    }
  }

  onOtherPlayerInsertedSecretly(): void {
    this.knownDrawPilePositions.clear();
  }

  onPublicFaceUpImplodingAtTop(): void {
    this.knownDrawPilePositions.set(0, 'ImplodingKitten');
  }

  onDeckShuffled(): void {
    this.knownDrawPilePositions.clear();
    this.knownBottomCard = null;
  }

  onCatomicBombPlayed(bombCountAtTop: number): void {
    this.knownDrawPilePositions.clear();
    this.knownBottomCard = null;
    for (let i = 0; i < bombCountAtTop; i++) {
      this.knownDrawPilePositions.set(i, 'ExplodingKitten');
    }
  }

  onSwapTopAndBottom(drawPileCount: number): void {
    if (drawPileCount < 2) return;
    const hadTop = this.knownDrawPilePositions.has(0);
    const oldTop = this.knownDrawPilePositions.get(0) ?? null;
    const oldBottom = this.knownBottomCard;

    if (oldBottom !== null) {
      this.knownDrawPilePositions.set(0, oldBottom);
    } else {
      this.knownDrawPilePositions.delete(0);
    }
    this.knownBottomCard = hadTop ? oldTop : null;
  }

  chooseAlterTheFutureOrder(
    topCards: readonly CardInstance[],
    turnsRemaining: number
  ): CardInstance[] {
    if (!topCards || topCards.length === 0) return [];

    const safeCards: CardInstance[] = [];
    const bombCards: CardInstance[] = [];

    for (const c of topCards) {
      if (isBombCard(c.type)) bombCards.push(c);
      else safeCards.push(c);
    }

    const safeDrawsNeeded = Math.max(1, Math.min(turnsRemaining, safeCards.length));
    const reordered: CardInstance[] = [
      ...safeCards.slice(0, safeDrawsNeeded),
      ...bombCards,
      ...safeCards.slice(safeDrawsNeeded),
    ];

    for (let i = 0; i < reordered.length; i++) {
      this.knownDrawPilePositions.set(i, reordered[i].type);
    }
    return reordered;
  }

  chooseBombInsertIndex(
    drawPileCount: number,
    nextAliveSeat: number,
    nextPlayerTurns: number,
    bombType: CardType
  ): number {
    if (drawPileCount <= 0) {
      this.onThisBotInsertedBomb(0, bombType, 1);
      return 0;
    }

    const roll = Math.random();
    let chosenIdx = 0;

    if (nextAliveSeat >= 0 && nextPlayerTurns >= 2) {
      chosenIdx = roll < 0.65 || drawPileCount < 2 ? 0 : 1;
    } else if (roll < 0.52) {
      chosenIdx = 0;
    } else if (roll < 0.8) {
      chosenIdx = Math.min(1, drawPileCount);
    } else {
      const maxSlot = Math.min(2, drawPileCount);
      chosenIdx = Math.floor(Math.random() * (maxSlot + 1));
    }

    chosenIdx = Math.max(0, Math.min(drawPileCount, chosenIdx));
    this.onThisBotInsertedBomb(chosenIdx, bombType, drawPileCount + 1);
    return chosenIdx;
  }

  getTopCardBombRisk(
    bombsRemaining: number,
    drawPileCount: number,
    topCardRevealedImploding: boolean
  ): number {
    if (drawPileCount <= 0) return 0;
    if (topCardRevealedImploding) return 1.0;
    if (bombsRemaining <= 0) return 0;

    const knownTop = this.knownDrawPilePositions.get(0);
    if (knownTop !== undefined) {
      return isBombCard(knownTop) ? 1.0 : 0.0;
    }
    return Math.min(1, Math.max(0, bombsRemaining / Math.max(1, drawPileCount)));
  }

  decideTurnAction(
    self: BotSeatView,
    allSeats: readonly BotSeatView[],
    bombsRemaining: number,
    drawPileCount: number,
    turnsRemaining: number,
    actionsPlayedThisTurn: number,
    topCardRevealedImploding: boolean
  ): BotTurnDecision {
    if (!self.isAlive) return { kind: 'draw' };

    if (topCardRevealedImploding) {
      this.knownDrawPilePositions.set(0, 'ImplodingKitten');
    }

    if (actionsPlayedThisTurn >= 6) {
      return { kind: 'draw' };
    }

    const hand = self.hand;
    const risk = this.getTopCardBombRisk(bombsRemaining, drawPileCount, topCardRevealedImploding);
    const hasDefuse = hasType(hand, 'Defuse');
    const canStreakingHold =
      countType(hand, 'StreakingKitten') > countType(hand, 'ExplodingKitten');
    const hasSurvivalNet = !topCardRevealedImploding && (hasDefuse || canStreakingHold);

    const knownTop = this.knownDrawPilePositions.get(0);
    const knowsTop = knownTop !== undefined;
    const topKnownSafe = !topCardRevealedImploding && knowsTop && !isBombCard(knownTop!);
    const topKnownBomb = topCardRevealedImploding || (knowsTop && isBombCard(knownTop!));

    const stealTarget = this.chooseBestStealTarget(allSeats);
    const attackTarget = this.chooseBestAttackTarget(allSeats);
    const combos = findCatCombosInHand(hand);

    // 1. Top card is KNOWN SAFE (0% bomb risk):
    if (topKnownSafe || risk <= 0.0001) {
      if (actionsPlayedThisTurn === 0 && stealTarget >= 0) {
        if (!hasDefuse) {
          const threeCombo = combos.find((c) => c.comboSize === 3);
          if (threeCombo) {
            return {
              kind: 'play_combo',
              combo: threeCombo,
              targetSeat: stealTarget,
              desiredCardType: 'Defuse',
            };
          }
        }

        if (hand.length <= 4 && Math.random() < 0.52) {
          const favor = findType(hand, 'Favor');
          if (favor) {
            return { kind: 'play_single', card: favor, targetSeat: stealTarget };
          }
          const twoCombo = combos.find((c) => c.comboSize === 2);
          if (twoCombo) {
            return { kind: 'play_combo', combo: twoCombo, targetSeat: stealTarget };
          }
        }
      }
      return { kind: 'draw' };
    }

    // 2. High danger or KNOWN top bomb / face-up Imploding Kitten:
    const isHighDanger = topKnownBomb || risk >= 0.34 || (!hasSurvivalNet && risk >= 0.24);
    if (isHighDanger) {
      const targetedAtk = findType(hand, 'TargetedAttack');
      if (targetedAtk && attackTarget >= 0) {
        return { kind: 'play_single', card: targetedAtk, targetSeat: attackTarget };
      }

      const attack = findType(hand, 'Attack');
      if (attack) {
        return { kind: 'play_single', card: attack };
      }

      const superSkip = findType(hand, 'SuperSkip');
      if (superSkip) {
        return { kind: 'play_single', card: superSkip };
      }

      const catomic = findType(hand, 'CatomicBomb');
      if (catomic && turnsRemaining === 1) {
        return { kind: 'play_single', card: catomic };
      }

      const reverse = findType(hand, 'Reverse');
      if (
        reverse &&
        (!topKnownBomb ||
          turnsRemaining === 1 ||
          countType(hand, 'Skip') + countType(hand, 'Reverse') >= turnsRemaining)
      ) {
        return { kind: 'play_single', card: reverse };
      }

      const skip = findType(hand, 'Skip');
      if (
        skip &&
        (!topKnownBomb || countType(hand, 'Skip') >= turnsRemaining || !hasType(hand, 'Shuffle'))
      ) {
        return { kind: 'play_single', card: skip };
      }

      const bottomKnownBomb =
        this.knownBottomCard !== null && isBombCard(this.knownBottomCard);
      const drawBottom = findType(hand, 'DrawFromTheBottom');
      if (drawBottom && drawPileCount > 1 && !bottomKnownBomb && (topKnownBomb || risk >= 0.38)) {
        return { kind: 'play_single', card: drawBottom };
      }

      const swapCard = findType(hand, 'SwapTopAndBottom');
      if (topKnownBomb && swapCard && drawPileCount > 1 && !bottomKnownBomb) {
        return { kind: 'play_single', card: swapCard };
      }

      const alterFuture = findType(hand, 'AlterTheFuture');
      if (alterFuture && drawPileCount > 1 && (!knowsTop || topKnownBomb)) {
        return { kind: 'play_single', card: alterFuture };
      }

      const shuffle = findType(hand, 'Shuffle');
      if (topKnownBomb && shuffle && drawPileCount > 1) {
        return { kind: 'play_single', card: shuffle };
      }

      const stf = findType(hand, 'SeeTheFuture');
      if (!knowsTop && stf && drawPileCount > 1) {
        return { kind: 'play_single', card: stf };
      }

      if (stealTarget >= 0) {
        const threeCombo = combos.find((c) => c.comboSize === 3);
        if (threeCombo) {
          const wanted: CardType = topCardRevealedImploding
            ? 'Skip'
            : !hasDefuse
              ? 'Defuse'
              : 'Attack';
          return {
            kind: 'play_combo',
            combo: threeCombo,
            targetSeat: stealTarget,
            desiredCardType: wanted,
          };
        }

        if (!hasSurvivalNet || topKnownBomb) {
          const twoCombo = combos.find((c) => c.comboSize === 2);
          if (twoCombo) {
            return { kind: 'play_combo', combo: twoCombo, targetSeat: stealTarget };
          }
          const favor = findType(hand, 'Favor');
          if (favor) {
            return { kind: 'play_single', card: favor, targetSeat: stealTarget };
          }
        }
      }

      return { kind: 'draw' };
    }

    // 3. Moderate / low unknown risk:
    if (!knowsTop && drawPileCount > 1 && (!hasSurvivalNet || turnsRemaining >= 2 || risk >= 0.2)) {
      const alter = findType(hand, 'AlterTheFuture');
      if (alter && risk >= 0.22) {
        return { kind: 'play_single', card: alter };
      }
      const stf = findType(hand, 'SeeTheFuture');
      if (stf) {
        return { kind: 'play_single', card: stf };
      }
    }

    if (actionsPlayedThisTurn === 0 && stealTarget >= 0) {
      const threeCombo = combos.find((c) => c.comboSize === 3);
      if (threeCombo && !hasDefuse) {
        return {
          kind: 'play_combo',
          combo: threeCombo,
          targetSeat: stealTarget,
          desiredCardType: 'Defuse',
        };
      }

      if ((hand.length <= 5 || !hasDefuse) && Math.random() < 0.42) {
        const favor = findType(hand, 'Favor');
        if (favor) {
          return { kind: 'play_single', card: favor, targetSeat: stealTarget };
        }
        const twoCombo = combos.find((c) => c.comboSize === 2);
        if (twoCombo) {
          return { kind: 'play_combo', combo: twoCombo, targetSeat: stealTarget };
        }
      }
    }

    return { kind: 'draw' };
  }

  shouldPlayNope(
    self: BotSeatView,
    actorSeat: number,
    primaryCardType: CardType,
    isCombo: boolean,
    comboSize: number,
    namedCardType: CardType | undefined,
    targetSeat: number | undefined,
    currentNopeCount: number,
    bombsRemaining: number,
    drawPileCount: number,
    topCardRevealedImploding: boolean
  ): boolean {
    if (!self.isAlive || !hasType(self.hand, 'Nope')) return false;

    const actionCurrentlyActive = currentNopeCount % 2 === 0;
    const risk = this.getTopCardBombRisk(bombsRemaining, drawPileCount, topCardRevealedImploding);
    const knownTop = this.knownDrawPilePositions.get(0);
    const topKnownBomb =
      topCardRevealedImploding || (knownTop !== undefined && isBombCard(knownTop));
    const hasDefuse = hasType(self.hand, 'Defuse');
    const nopeCopies = countType(self.hand, 'Nope');

    if (actionCurrentlyActive) {
      if (actorSeat === this.botSeat) return false;

      if (
        (primaryCardType === 'Attack' ||
          primaryCardType === 'TargetedAttack' ||
          primaryCardType === 'CatomicBomb') &&
        targetSeat === this.botSeat
      ) {
        if (
          topKnownBomb ||
          primaryCardType === 'CatomicBomb' ||
          !hasDefuse ||
          risk >= 0.25 ||
          nopeCopies >= 2
        ) {
          return Math.random() < 0.92;
        }
        return Math.random() < 0.74;
      }

      if (targetSeat === this.botSeat) {
        if (isCombo && comboSize === 3 && namedCardType) {
          if (
            (namedCardType === 'Defuse' && hasDefuse) ||
            (namedCardType === 'StreakingKitten' && hasType(self.hand, 'StreakingKitten'))
          ) {
            return Math.random() < 0.95;
          }
          if (hasType(self.hand, namedCardType)) {
            return Math.random() < 0.65;
          }
          return false;
        }

        if (isCombo && comboSize === 2) {
          const fragileStreaking =
            hasType(self.hand, 'StreakingKitten') && hasType(self.hand, 'ExplodingKitten');
          if (fragileStreaking || (hasDefuse && self.hand.length <= 3)) {
            return Math.random() < 0.9;
          }
          return (self.hand.length <= 2 || nopeCopies >= 2) && Math.random() < 0.52;
        }

        if (primaryCardType === 'Favor') {
          if (hasType(self.hand, 'ExplodingKitten')) return false;
          const onlyDefuses = hasDefuse && countType(self.hand, 'Defuse') === self.hand.length;
          if (onlyDefuses) return true;
          if (self.hand.length <= 2 && hasDefuse) return Math.random() < 0.75;
          return nopeCopies >= 2 && Math.random() < 0.28;
        }
      }

      if (topKnownBomb && isEscapeAction(primaryCardType)) {
        return Math.random() < 0.86;
      }

      return false;
    } else {
      // Counter-Nope (YUP!) when our own crucial action was Noped!
      if (actorSeat !== this.botSeat) return false;

      if (isEscapeAction(primaryCardType)) {
        if (topKnownBomb) return true;
        if (!hasDefuse && risk >= 0.25) return Math.random() < 0.88;
        if (risk >= 0.34) return Math.random() < 0.72;
      }

      if (isCombo && comboSize === 3 && namedCardType === 'Defuse' && !hasDefuse) {
        return Math.random() < 0.8;
      }

      return false;
    }
  }

  private chooseBestStealTarget(allSeats: readonly BotSeatView[]): number {
    let bestSeat = -1;
    let bestScore = -1;
    for (const s of allSeats) {
      if (!s.isAlive || s.seatIndex === this.botSeat || s.hand.length === 0) continue;
      const score = s.hand.length * 10 + Math.floor(Math.random() * 8);
      if (score > bestScore) {
        bestScore = score;
        bestSeat = s.seatIndex;
      }
    }
    return bestSeat;
  }

  private chooseBestAttackTarget(allSeats: readonly BotSeatView[]): number {
    let bestSeat = -1;
    let bestScore = -999;
    for (const s of allSeats) {
      if (!s.isAlive || s.seatIndex === this.botSeat) continue;
      const score = 100 - s.hand.length * 8 + Math.floor(Math.random() * 12);
      if (score > bestScore) {
        bestScore = score;
        bestSeat = s.seatIndex;
      }
    }
    return bestSeat;
  }
}
