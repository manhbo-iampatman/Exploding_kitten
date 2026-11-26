export type CardType =
  | 'ExplodingKitten' | 'Defuse' | 'Nope' | 'Attack' | 'Skip' | 'Favor' | 'Shuffle' | 'SeeTheFuture'
  | 'Tacocat' | 'Cattermelon' | 'HairyPotatoCat' | 'BeardCat' | 'RainbowRalphingCat' | 'FeralCat'
  | 'ImplodingKitten' | 'Reverse' | 'DrawFromTheBottom' | 'TargetedAttack' | 'AlterTheFuture'
  | 'StreakingKitten' | 'SuperSkip' | 'CatomicBomb' | 'SwapTopAndBottom';

export type ThemeType = 'GameNight' | 'BeachDay' | 'WinterHavoc' | 'KitchenChaos' | 'SeanceSession';
export type DeckMode = 'Classic' | 'Imploding' | 'Streaking' | 'FullChaos';
export type EmoteType = 'Laugh' | 'Sweat' | 'Rage' | 'Smug' | 'Cry' | 'Evil';

export type SfxType =
  | 'CardDraw' | 'CardPlay' | 'CardHover' | 'Shuffle' | 'Nope' | 'Yup' | 'BombTick' | 'BombExplode'
  | 'Defuse' | 'Attack' | 'Skip' | 'SeeFuture' | 'Steal' | 'TurnStart' | 'Victory' | 'Defeat' | 'ButtonClick'
  | 'ImplodingFaceDown' | 'ImplodingImplode' | 'Reverse' | 'AlterFuture' | 'StreakingShield' | 'CatomicBomb' | 'EmotePop';

export type VfxType =
  | 'CardPlayDust' | 'Shuffle' | 'SeeTheFuture' | 'Attack' | 'Skip' | 'Favor' | 'Nope' | 'Yup' | 'CatCombo'
  | 'BombSparks' | 'BombExplosion' | 'DefuseHeal' | 'Implosion' | 'Reverse' | 'AlterTheFuture' | 'TargetedAttack' | 'CatomicBomb' | 'SuperSkip';

export interface CardInstance { id: string; type: CardType; variant: number; isRevealedInDeck?: boolean; }

export interface PublicSeatInfo {
  seatIndex: number; playerId: string; name: string; isBot: boolean; isHost: boolean;
  isConnected: boolean; isAlive: boolean; avatarIndex: number; armIndex: number;
  cardCount: number; hasStreakingShieldActive?: boolean;
}

export interface PendingNopeInfo {
  actionId: string; actorSeat: number; actorName: string; description: string;
  primaryCardType: CardType; isCombo: boolean; comboSize: number;
  targetSeat?: number; namedCardType?: CardType; nopeCount: number;
  expiresAtMs: number; durationMs: number;
}

export interface BombCrisisInfo {
  victimSeat: number; victimName: string; isImplodingFaceUp: boolean;
  expiresAtMs: number; durationMs: number; canDefuse: boolean;
}

export type MatchPhase =
  | 'Lobby' | 'WaitingTurn' | 'NopeWindow' | 'FavorPickGive' | 'StealPickSlot'
  | 'AlterFutureOrder' | 'BombCrisis' | 'InsertBombSlot' | 'GameOver';

export interface RoomSnapshot {
  roomCode: string; phase: MatchPhase; hostPlayerId: string; fillWithBots: boolean;
  theme: ThemeType; deckMode: DeckMode; seats: PublicSeatInfo[];
  mySeatIndex: number; myHand: CardInstance[];
  drawPileCount: number; bombsRemaining: number; bombRisk01: number;
  topCardRevealedImploding: boolean; discardTopCards: CardInstance[];
  currentTurnSeat: number; turnsRemaining: number; turnDirection: 1 | -1;
  pendingNope: PendingNopeInfo | null; bombCrisis: BombCrisisInfo | null;
  insertBombIsImplodingFaceUp?: boolean; favorRequesterSeat?: number;
  stealTargetSeat?: number; seeFutureCards?: CardInstance[] | null;
  alterFutureCards?: CardInstance[] | null; winnerSeat?: number | null;
  statusMessage: string; serverNowMs: number;
}

export type ClientMessage =
  | { type: 'create_room'; playerToken: string; name: string; avatarIndex: number; armIndex: number; theme: ThemeType; deckMode: DeckMode; fillWithBots: boolean; soloImmediate?: boolean }
  | { type: 'join_room'; roomCode: string; playerToken: string; name: string; avatarIndex: number; armIndex: number }
  | { type: 'update_lobby'; avatarIndex?: number; armIndex?: number; name?: string; theme?: ThemeType; deckMode?: DeckMode; fillWithBots?: boolean }
  | { type: 'start_match' }
  | { type: 'return_to_lobby' }
  | { type: 'play_card'; cardIds: string[]; targetSeat?: number; namedCardType?: CardType }
  | { type: 'draw_card' }
  | { type: 'slam_nope' }
  | { type: 'play_defuse' }
  | { type: 'insert_bomb'; insertIndex: number } // -1 = random, 999 = bottom, 0..N = exact index from top
  | { type: 'pick_steal_slot'; slotIndex: number }
  | { type: 'give_favor_card'; cardId: string }
  | { type: 'submit_alter_future'; orderedCardIds: string[] }
  | { type: 'send_emote'; emote: EmoteType };

export type GameAnimEvent =
  | { kind: 'draw'; seatIndex: number; fromBottom?: boolean; card?: CardInstance }
  | { kind: 'play'; seatIndex: number; cards: CardInstance[]; vfx: VfxType; sfx: SfxType; banner?: string }
  | { kind: 'nope'; seatIndex: number; nopeCount: number; card: CardInstance }
  | { kind: 'steal'; fromSeat: number; toSeat: number; slotIndex?: number; stolenCard?: CardInstance; success: boolean }
  | { kind: 'shuffle' }
  | { kind: 'reverse'; direction: 1 | -1 }
  | { kind: 'bomb_drawn'; seatIndex: number; isImploding: boolean; isFaceUp: boolean; savedByStreaking?: boolean }
  | { kind: 'defused'; seatIndex: number; card: CardInstance }
  | { kind: 'explode'; seatIndex: number; isImplosion: boolean }
  | { kind: 'emote'; seatIndex: number; emote: EmoteType };

export type ServerMessage =
  | { type: 'room_snapshot'; snapshot: RoomSnapshot }
  | { type: 'anim_event'; event: GameAnimEvent }
  | { type: 'error_toast'; message: string };

export const ALL_CARD_TYPES: readonly CardType[] = [
  'ExplodingKitten', 'Defuse', 'Nope', 'Attack', 'Skip', 'Favor', 'Shuffle', 'SeeTheFuture',
  'Tacocat', 'Cattermelon', 'HairyPotatoCat', 'BeardCat', 'RainbowRalphingCat', 'FeralCat',
  'ImplodingKitten', 'Reverse', 'DrawFromTheBottom', 'TargetedAttack', 'AlterTheFuture',
  'StreakingKitten', 'SuperSkip', 'CatomicBomb', 'SwapTopAndBottom',
] as const;

export const CAT_CARD_TYPES: readonly CardType[] = [
  'Tacocat', 'Cattermelon', 'HairyPotatoCat', 'BeardCat', 'RainbowRalphingCat', 'FeralCat',
] as const;

export const ALL_THEMES: readonly ThemeType[] = [
  'GameNight', 'BeachDay', 'WinterHavoc', 'KitchenChaos', 'SeanceSession',
] as const;

export const ALL_DECK_MODES: readonly DeckMode[] = [
  'Classic', 'Imploding', 'Streaking', 'FullChaos',
] as const;

export const ALL_EMOTES: readonly EmoteType[] = [
  'Laugh', 'Sweat', 'Rage', 'Smug', 'Cry', 'Evil',
] as const;

export function isCatCard(type: CardType): boolean {
  return (CAT_CARD_TYPES as readonly string[]).includes(type);
}

export function canCardBeNoped(type: CardType): boolean {
  return type !== 'ExplodingKitten' && type !== 'ImplodingKitten' && type !== 'Defuse' && type !== 'StreakingKitten';
}
