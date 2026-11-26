import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import type {
  BombCrisisInfo,
  CardInstance,
  CardType,
  ClientMessage,
  DeckMode,
  EmoteType,
  GameAnimEvent,
  MatchPhase,
  PendingNopeInfo,
  PublicSeatInfo,
  RoomSnapshot,
  ServerMessage,
  SfxType,
  ThemeType,
  VfxType,
} from '../src/shared/types';
import {
  BotBrain,
  type BotSeatView,
  chooseWeakestCardToGive,
  findPartnerForSingleCat,
  isBombCard,
  isCatOrFeral,
  isValidCatCombo,
} from './botBrain';

interface InternalSeat {
  seatIndex: number;
  playerId: string;
  playerToken: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  isConnected: boolean;
  isAlive: boolean;
  avatarIndex: number;
  armIndex: number;
  hand: CardInstance[];
  ws: WebSocket | null;
  lastEmoteAtMs: number;
}

interface ActivePendingAction {
  info: PendingNopeInfo;
  resolvedTargetSeat: number | undefined;
}

interface QueuedExposedBomb {
  seatIndex: number;
  bombCard: CardInstance;
}

const BOT_NAMES = ['Hoàng Thượng Cam', 'Quận Chúa Bom', 'Đại Tá Taco', 'Lãnh Chúa Meo'];

const DECK_MODE_LABELS: Record<DeckMode, string> = {
  Classic: 'Cổ Điển',
  Imploding: 'Mèo Sập Hầm',
  Streaking: 'Mèo Ôm Bom',
  FullChaos: 'Hỗn Loạn Đủ 23 Lá',
};

const CARD_TITLES: Record<CardType, string> = {
  ExplodingKitten: 'Mèo Nổ',
  Defuse: 'Gỡ Bom',
  Nope: 'Không! (Nope)',
  Attack: 'Tấn Công',
  Skip: 'Bỏ Lượt',
  Favor: 'Xin Xỏ',
  Shuffle: 'Xào Bài',
  SeeTheFuture: 'Xem Tương Lai',
  Tacocat: 'Mèo Taco',
  Cattermelon: 'Mèo Dưa Hấu',
  HairyPotatoCat: 'Mèo Khoai Tây',
  BeardCat: 'Mèo Râu Xồm',
  RainbowRalphingCat: 'Mèo Cầu Vồng',
  FeralCat: 'Mèo Hoang',
  ImplodingKitten: 'Mèo Sập Hầm',
  Reverse: 'Đảo Chiều',
  DrawFromTheBottom: 'Rút Đáy',
  TargetedAttack: 'Chỉ Mặt Tấn Công',
  AlterTheFuture: 'Sửa Tương Lai',
  StreakingKitten: 'Mèo Ôm Bom',
  SuperSkip: 'Siêu Bỏ Lượt',
  CatomicBomb: 'Bom Hạt Nhân Mèo',
  SwapTopAndBottom: 'Tráo Đầu Đuôi',
};

function makePublicId(token: string): string {
  return 'p_' + crypto.createHash('sha256').update(token).digest('hex').slice(0, 10);
}

function makeCard(type: CardType, variant = 0): CardInstance {
  return {
    id: crypto.randomUUID(),
    type,
    variant,
    isRevealedInDeck: false,
  };
}

function shuffleInPlace<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

function sanitizeName(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? '').trim().slice(0, 20);
  if (!trimmed || trimmed === 'You' || trimmed === 'Player') {
    return fallback;
  }
  return trimmed;
}

function getCardPlayPresentation(
  primaryType: CardType,
  isCombo: boolean,
  comboSize: number
): { vfx: VfxType; sfx: SfxType; banner: string } {
  if (isCombo) {
    return {
      vfx: 'CatCombo',
      sfx: 'CardPlay',
      banner: comboSize === 3 ? 'ĐỌC TÊN CHÔM BÀI!' : 'CHÔM BÀI!',
    };
  }

  switch (primaryType) {
    case 'Attack':
      return { vfx: 'Attack', sfx: 'Attack', banner: 'TẤN CÔNG!' };
    case 'TargetedAttack':
      return { vfx: 'TargetedAttack', sfx: 'Attack', banner: 'CHỈ MẶT TẤN CÔNG!' };
    case 'Skip':
      return { vfx: 'Skip', sfx: 'Skip', banner: 'BỎ LƯỢT!' };
    case 'SuperSkip':
      return { vfx: 'SuperSkip', sfx: 'Skip', banner: 'SIÊU BỎ LƯỢT!' };
    case 'Favor':
      return { vfx: 'Favor', sfx: 'CardPlay', banner: 'XIN XỎ!' };
    case 'Shuffle':
      return { vfx: 'Shuffle', sfx: 'Shuffle', banner: 'XÀO BÀI!' };
    case 'SeeTheFuture':
      return { vfx: 'SeeTheFuture', sfx: 'SeeFuture', banner: 'XEM TƯƠNG LAI!' };
    case 'AlterTheFuture':
      return { vfx: 'AlterTheFuture', sfx: 'AlterFuture', banner: 'SỬA TƯƠNG LAI!' };
    case 'Reverse':
      return { vfx: 'Reverse', sfx: 'Reverse', banner: 'ĐẢO CHIỀU!' };
    case 'CatomicBomb':
      return { vfx: 'CatomicBomb', sfx: 'CatomicBomb', banner: 'BOM HẠT NHÂN!' };
    case 'DrawFromTheBottom':
      return { vfx: 'CardPlayDust', sfx: 'CardPlay', banner: 'RÚT ĐÁY!' };
    case 'SwapTopAndBottom':
      return { vfx: 'CardPlayDust', sfx: 'CardPlay', banner: 'TRÁO ĐẦU ĐUÔI!' };
    default:
      return { vfx: 'CardPlayDust', sfx: 'CardPlay', banner: CARD_TITLES[primaryType].toUpperCase() };
  }
}

export class GameRoom {
  readonly roomCode: string;
  lastActivityMs: number = Date.now();

  private phase: MatchPhase = 'Lobby';
  private hostPlayerId = '';
  private fillWithBots = true;
  private theme: ThemeType = 'GameNight';
  private deckMode: DeckMode = 'FullChaos';

  private seats: InternalSeat[] = [];
  private botBrains = new Map<number, BotBrain>();

  private drawPile: CardInstance[] = []; // Index 0 = TOP of Draw Pile
  private discardPile: CardInstance[] = [];

  private currentTurnSeat = 0;
  private turnsRemaining = 1;
  private turnDirection: 1 | -1 = 1;
  private actionsPlayedCurrentTurn = 0;

  private activePendingNope: ActivePendingAction | null = null;
  private bombCrisis: BombCrisisInfo | null = null;
  private pendingBombCard: CardInstance | null = null;
  private bombInsertActorSeat = -1;
  private bombInsertIsImplodingFaceUp = false;
  private bombInsertAdvancesTurn = true;
  private queuedExposedBombs: QueuedExposedBomb[] = [];

  private favorRequesterSeat: number | undefined = undefined;
  private favorTargetSeat: number | undefined = undefined;
  private stealTargetSeat: number | undefined = undefined;

  private seeFutureViewerSeat: number | null = null;
  private seeFutureCards: CardInstance[] | null = null;
  private seeFutureExpiresAtMs = 0;

  private alterFutureCards: CardInstance[] | null = null;
  private winnerSeat: number | null = null;
  private statusMessage = 'Phòng chờ sẵn sàng — gửi mã phòng hoặc quét QR rủ hội bạn vào bàn!';

  // Managed Timers
  private nopeWindowTimer: ReturnType<typeof setTimeout> | null = null;
  private botNopeTimers: Array<ReturnType<typeof setTimeout>> = [];
  private bombCrisisTimer: ReturnType<typeof setTimeout> | null = null;
  private botCrisisDefuseTimer: ReturnType<typeof setTimeout> | null = null;
  private botTurnTimer: ReturnType<typeof setTimeout> | null = null;
  private subPhaseTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private seeFutureClearTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(roomCode: string) {
    this.roomCode = roomCode;
  }

  hasAnyConnectedSocket(): boolean {
    return this.seats.some((s) => !s.isBot && s.isConnected && s.ws !== null);
  }

  dispose(): void {
    this.clearAllTimers();
  }

  attachCreator(ws: WebSocket, msg: Extract<ClientMessage, { type: 'create_room' }>): void {
    this.lastActivityMs = Date.now();
    this.theme = msg.theme ?? 'GameNight';
    this.deckMode = msg.deckMode ?? 'FullChaos';
    this.fillWithBots = msg.fillWithBots ?? true;

    const playerId = makePublicId(msg.playerToken);
    this.hostPlayerId = playerId;

    this.seats = [
      {
        seatIndex: 0,
        playerId,
        playerToken: msg.playerToken,
        name: sanitizeName(msg.name, 'Người Chơi 1'),
        isBot: false,
        isHost: true,
        isConnected: true,
        isAlive: true,
        avatarIndex: Math.max(0, msg.avatarIndex || 0),
        armIndex: Math.max(0, msg.armIndex || 0),
        hand: [],
        ws,
        lastEmoteAtMs: 0,
      },
    ];

    this.syncBotSeatsInLobby();
    this.statusMessage = `Phòng chờ ${this.roomCode} sẵn sàng — gửi mã phòng hoặc quét QR rủ hội bạn vào bàn!`;

    if (msg.soloImmediate) {
      this.fillWithBots = true;
      this.syncBotSeatsInLobby();
      this.startMatchInternal();
    } else {
      this.broadcastSnapshots();
    }
  }

  attachJoiner(ws: WebSocket, msg: Extract<ClientMessage, { type: 'join_room' }>): boolean {
    this.lastActivityMs = Date.now();

    // 1. Check Reconnect by playerToken (works in ANY phase!)
    const existing = this.seats.find((s) => !s.isBot && s.playerToken === msg.playerToken);
    if (existing) {
      if (existing.ws && existing.ws !== ws) {
        try {
          existing.ws.close();
        } catch {
          // ignore stale socket close error
        }
      }
      existing.ws = ws;
      existing.isConnected = true;
      if (this.phase === 'Lobby') {
        existing.name = sanitizeName(msg.name, existing.name);
        existing.avatarIndex = Math.max(0, msg.avatarIndex ?? existing.avatarIndex);
        existing.armIndex = Math.max(0, msg.armIndex ?? existing.armIndex);
      }
      this.ensureActiveHost();
      this.broadcastSnapshots();
      return true;
    }

    // 2. New human player joining in Lobby
    if (this.phase !== 'Lobby') {
      this.sendDirect(ws, {
        type: 'error_toast',
        message: `Phòng ${this.roomCode} đang trong ván bài! Hãy chờ chủ phòng về Phòng chờ hoặc tạo phòng mới nhé.`,
      });
      return false;
    }

    const humanSeats = this.seats.filter((s) => !s.isBot);
    if (humanSeats.length >= 4) {
      this.sendDirect(ws, {
        type: 'error_toast',
        message: `Phòng ${this.roomCode} đã đủ 4/4 người chơi mất rồi!`,
      });
      return false;
    }

    const newSeat: InternalSeat = {
      seatIndex: humanSeats.length,
      playerId: makePublicId(msg.playerToken),
      playerToken: msg.playerToken,
      name: sanitizeName(msg.name, `Người Chơi ${humanSeats.length + 1}`),
      isBot: false,
      isHost: false,
      isConnected: true,
      isAlive: true,
      avatarIndex: Math.max(0, msg.avatarIndex || 0),
      armIndex: Math.max(0, msg.armIndex || 0),
      hand: [],
      ws,
      lastEmoteAtMs: 0,
    };

    // Place all humans in front, followed by bots if fillWithBots is enabled
    this.seats = [...humanSeats, newSeat];
    this.ensureActiveHost();
    this.syncBotSeatsInLobby();
    this.statusMessage = `${newSeat.name} vừa vào bàn phòng ${this.roomCode}!`;
    this.broadcastSnapshots();
    return true;
  }

  handleSocketClose(ws: WebSocket): void {
    const seat = this.seats.find((s) => s.ws === ws);
    if (!seat) return;

    seat.ws = null;
    seat.isConnected = false;
    this.lastActivityMs = Date.now();

    if (this.phase === 'Lobby') {
      this.ensureActiveHost();
    }
    this.broadcastSnapshots();
  }

  handleClientMessage(ws: WebSocket, msg: ClientMessage): void {
    const seat = this.seats.find((s) => s.ws === ws);
    if (!seat) return;
    this.lastActivityMs = Date.now();

    switch (msg.type) {
      case 'update_lobby':
        this.handleUpdateLobby(seat, msg);
        break;
      case 'start_match':
        this.handleStartMatch(seat);
        break;
      case 'return_to_lobby':
        this.handleReturnToLobby(seat);
        break;
      case 'play_card':
        this.handlePlayCard(seat, msg);
        break;
      case 'draw_card':
        this.handleDrawCard(seat);
        break;
      case 'slam_nope':
        this.handleSlamNope(seat);
        break;
      case 'play_defuse':
        this.handlePlayDefuse(seat);
        break;
      case 'insert_bomb':
        this.handleInsertBomb(seat, msg.insertIndex);
        break;
      case 'pick_steal_slot':
        this.handlePickStealSlot(seat, msg.slotIndex);
        break;
      case 'give_favor_card':
        this.handleGiveFavorCard(seat, msg.cardId);
        break;
      case 'submit_alter_future':
        this.handleSubmitAlterFuture(seat, msg.orderedCardIds);
        break;
      case 'send_emote':
        this.handleSendEmote(seat, msg.emote);
        break;
      default:
        break;
    }
  }

  // ===========================================================================
  // LOBBY & MATCH SETUP
  // ===========================================================================

  private syncBotSeatsInLobby(): void {
    const humans = this.seats.filter((s) => !s.isBot);
    const nextSeats: InternalSeat[] = [...humans];

    if (this.fillWithBots) {
      let botIdx = 0;
      while (nextSeats.length < 4) {
        const sIdx = nextSeats.length;
        const botName = BOT_NAMES[botIdx % BOT_NAMES.length];
        nextSeats.push({
          seatIndex: sIdx,
          playerId: `bot_${sIdx}`,
          playerToken: `bot_token_${sIdx}`,
          name: botName,
          isBot: true,
          isHost: false,
          isConnected: true,
          isAlive: true,
          avatarIndex: (sIdx + 1) % 8,
          armIndex: (sIdx + 1) % 8,
          hand: [],
          ws: null,
          lastEmoteAtMs: 0,
        });
        botIdx++;
      }
    }

    nextSeats.forEach((s, idx) => {
      s.seatIndex = idx;
    });
    this.seats = nextSeats;
  }

  private ensureActiveHost(): void {
    const connectedHumans = this.seats.filter((s) => !s.isBot && s.isConnected);
    const currentHost = this.seats.find((s) => !s.isBot && s.isHost);

    if (currentHost && currentHost.isConnected) {
      this.hostPlayerId = currentHost.playerId;
      return;
    }

    if (connectedHumans.length > 0) {
      for (const s of this.seats) s.isHost = false;
      connectedHumans[0].isHost = true;
      this.hostPlayerId = connectedHumans[0].playerId;
    } else if (currentHost) {
      this.hostPlayerId = currentHost.playerId;
    }
  }

  private canControlRoomSettings(seat: InternalSeat): boolean {
    if (seat.isHost) return true;
    const connectedHumans = this.seats.filter((s) => !s.isBot && s.isConnected);
    return connectedHumans.length === 1 && connectedHumans[0].seatIndex === seat.seatIndex;
  }

  private handleUpdateLobby(
    seat: InternalSeat,
    msg: Extract<ClientMessage, { type: 'update_lobby' }>
  ): void {
    if (msg.name !== undefined) {
      seat.name = sanitizeName(msg.name, seat.name);
    }
    if (msg.avatarIndex !== undefined) {
      seat.avatarIndex = Math.max(0, Math.floor(msg.avatarIndex));
    }
    if (msg.armIndex !== undefined) {
      seat.armIndex = Math.max(0, Math.floor(msg.armIndex));
    }

    const canControl = this.canControlRoomSettings(seat);
    if (canControl && msg.theme !== undefined) {
      this.theme = msg.theme;
    }

    if (this.phase === 'Lobby' && canControl) {
      if (msg.deckMode !== undefined) {
        this.deckMode = msg.deckMode;
      }
      if (msg.fillWithBots !== undefined && msg.fillWithBots !== this.fillWithBots) {
        this.fillWithBots = msg.fillWithBots;
        this.syncBotSeatsInLobby();
      }
    }

    this.broadcastSnapshots();
  }

  private handleStartMatch(seat: InternalSeat): void {
    if (this.phase !== 'Lobby' && this.phase !== 'GameOver') return;
    if (!this.canControlRoomSettings(seat)) {
      this.sendToast(seat, 'Chỉ Chủ phòng mới được bắt đầu ván bài!');
      return;
    }

    this.syncBotSeatsInLobby();
    if (this.seats.length < 2) {
      this.sendToast(
        seat,
        'Cần ít nhất 2 người chơi — hãy rủ thêm bạn hoặc bật Tự lấp ghế trống bằng Bot AI!'
      );
      return;
    }

    this.startMatchInternal();
  }

  private handleReturnToLobby(seat: InternalSeat): void {
    if (!this.canControlRoomSettings(seat)) {
      this.sendToast(seat, 'Chỉ Chủ phòng mới được đưa cả bàn về Phòng chờ!');
      return;
    }

    this.clearAllTimers();
    this.phase = 'Lobby';
    this.drawPile = [];
    this.discardPile = [];
    this.activePendingNope = null;
    this.bombCrisis = null;
    this.pendingBombCard = null;
    this.queuedExposedBombs = [];
    this.favorRequesterSeat = undefined;
    this.favorTargetSeat = undefined;
    this.stealTargetSeat = undefined;
    this.seeFutureCards = null;
    this.seeFutureViewerSeat = null;
    this.alterFutureCards = null;
    this.winnerSeat = null;
    this.turnDirection = 1;
    this.turnsRemaining = 1;

    for (const s of this.seats) {
      s.isAlive = true;
      s.hand = [];
    }

    this.syncBotSeatsInLobby();
    this.statusMessage = `Cả bàn đã quay về Phòng chờ ${this.roomCode}!`;
    this.broadcastSnapshots();
  }

  private startMatchInternal(): void {
    this.clearAllTimers();

    const playerCount = this.seats.length;
    this.botBrains.clear();

    for (let i = 0; i < playerCount; i++) {
      const s = this.seats[i];
      s.seatIndex = i;
      s.isAlive = true;
      s.hand = [];
      if (s.isBot) {
        this.botBrains.set(i, new BotBrain(i));
      }
    }

    // 1. Build Safe Deck for selected DeckMode
    const safeDeck: CardInstance[] = [];
    const pushCopies = (type: CardType, count: number) => {
      for (let i = 0; i < count; i++) {
        safeDeck.push(makeCard(type, i));
      }
    };

    pushCopies('Attack', 4);
    pushCopies('Skip', 4);
    pushCopies('Favor', 5);
    pushCopies('Shuffle', 4);
    pushCopies('SeeTheFuture', 5);
    pushCopies('Nope', 5);
    pushCopies('Tacocat', 4);
    pushCopies('Cattermelon', 4);
    pushCopies('HairyPotatoCat', 4);
    pushCopies('BeardCat', 4);
    pushCopies('RainbowRalphingCat', 4);
    pushCopies('FeralCat', 4);

    if (this.deckMode === 'Imploding' || this.deckMode === 'FullChaos') {
      pushCopies('Reverse', 4);
      pushCopies('DrawFromTheBottom', 4);
      pushCopies('TargetedAttack', 3);
      pushCopies('AlterTheFuture', 4);
    }

    if (this.deckMode === 'Streaking' || this.deckMode === 'FullChaos') {
      pushCopies('StreakingKitten', 1);
      pushCopies('SuperSkip', 3);
      pushCopies('CatomicBomb', 1);
      pushCopies('SwapTopAndBottom', 3);
    }

    shuffleInPlace(safeDeck);

    // 2. Deal 1 Defuse + 7 safe cards to each active seat (2..4 seats)
    for (let p = 0; p < playerCount; p++) {
      const hand: CardInstance[] = [makeCard('Defuse', p)];
      for (let c = 0; c < 7 && safeDeck.length > 0; c++) {
        hand.push(safeDeck.pop()!);
      }
      shuffleInPlace(hand);
      this.seats[p].hand = hand;
    }

    // 3. Insert exact scaled Bombs (activePlayers - 1, +1 extra ExplodingKitten when StreakingKitten is in deck!) + 2 extra Defuses
    const draw: CardInstance[] = [...safeDeck];
    const lethalSlots = Math.max(1, playerCount - 1);

    switch (this.deckMode) {
      case 'Classic': {
        for (let b = 0; b < lethalSlots; b++) draw.push(makeCard('ExplodingKitten', b));
        break;
      }
      case 'Imploding': {
        const explodingCount = Math.max(0, lethalSlots - 1);
        for (let b = 0; b < explodingCount; b++) draw.push(makeCard('ExplodingKitten', b));
        draw.push(makeCard('ImplodingKitten', 0));
        break;
      }
      case 'Streaking': {
        const explodingCount = lethalSlots + 1;
        for (let b = 0; b < explodingCount; b++) draw.push(makeCard('ExplodingKitten', b));
        break;
      }
      case 'FullChaos':
      default: {
        const explodingCount = lethalSlots;
        for (let b = 0; b < explodingCount; b++) draw.push(makeCard('ExplodingKitten', b));
        draw.push(makeCard('ImplodingKitten', 0));
        break;
      }
    }

    draw.push(makeCard('Defuse', 4));
    draw.push(makeCard('Defuse', 5));
    shuffleInPlace(draw);

    this.drawPile = draw;
    this.discardPile = [];
    this.currentTurnSeat = 0;
    this.turnsRemaining = 1;
    this.turnDirection = 1;
    this.actionsPlayedCurrentTurn = 0;
    this.activePendingNope = null;
    this.bombCrisis = null;
    this.pendingBombCard = null;
    this.queuedExposedBombs = [];
    this.favorRequesterSeat = undefined;
    this.favorTargetSeat = undefined;
    this.stealTargetSeat = undefined;
    this.seeFutureCards = null;
    this.seeFutureViewerSeat = null;
    this.alterFutureCards = null;
    this.winnerSeat = null;

    this.phase = 'WaitingTurn';
    this.statusMessage = `Ván mới bắt đầu (${DECK_MODE_LABELS[this.deckMode]})! Đến lượt của ${this.seats[0].name} — đánh bài hoặc bấm cọc bài để rút!`;

    this.broadcastAnim({ kind: 'shuffle' });
    this.broadcastSnapshots();
    this.scheduleBotTurnIfActive();
  }

  // ===========================================================================
  // PLAYING CARDS & 3.5s REAL-TIME NOPE! WINDOW
  // ===========================================================================

  private handlePlayCard(
    seat: InternalSeat,
    msg: Extract<ClientMessage, { type: 'play_card' }>
  ): void {
    if (this.phase !== 'WaitingTurn' || this.currentTurnSeat !== seat.seatIndex || !seat.isAlive) {
      return;
    }

    if (!msg.cardIds || msg.cardIds.length === 0) return;

    const uniqueIds = Array.from(new Set(msg.cardIds));
    const chosenCards: CardInstance[] = [];
    for (const id of uniqueIds) {
      const found = seat.hand.find((c) => c.id === id);
      if (!found) {
        this.sendToast(seat, 'Lá bài đã chọn không còn trên tay bạn!');
        return;
      }
      chosenCards.push(found);
    }

    // Helpful single-Cat auto-pair if player clicked/dragged 1 Cat card with a targetSeat
    if (chosenCards.length === 1 && isCatOrFeral(chosenCards[0].type)) {
      const partner = findPartnerForSingleCat(seat.hand, chosenCards[0]);
      if (!partner) {
        this.sendToast(seat, 'Bạn cần có ít nhất 2 lá Mèo giống nhau (hoặc Mèo Hoang) để chôm bài!');
        return;
      }
      if (msg.targetSeat === undefined) {
        this.sendToast(seat, 'Hãy chọn 2 lá Mèo giống nhau và chỉ định đối thủ muốn chôm bài!');
        return;
      }
      chosenCards.push(partner);
    }

    // Cat Combos (2 or 3 cards)
    if (chosenCards.length >= 2) {
      const check = isValidCatCombo(chosenCards);
      if (!check.valid) {
        this.sendToast(seat, 'Các lá Mèo trong Combo phải cùng loại (hoặc ghép cùng Mèo Hoang)!');
        return;
      }

      const target =
        msg.targetSeat !== undefined ? this.seats[msg.targetSeat] : undefined;
      if (!target || !target.isAlive || target.seatIndex === seat.seatIndex || target.hand.length === 0) {
        this.sendToast(seat, 'Hãy chọn một đối thủ còn sống và còn ít nhất 1 lá bài trên tay!');
        return;
      }

      const namedType: CardType =
        check.comboSize === 3 ? msg.namedCardType ?? 'Defuse' : 'Defuse';

      this.commitActionAndOpenNopeWindow(
        seat.seatIndex,
        chosenCards,
        check.resolvedCatType,
        true,
        check.comboSize,
        target.seatIndex,
        namedType
      );
      return;
    }

    // Single Card Play
    const card = chosenCards[0];
    switch (card.type) {
      case 'Defuse':
        this.sendToast(seat, 'Hãy giữ lá Gỡ Bom để cứu mạng khi rút trúng Mèo Nổ nhé!');
        return;
      case 'Nope':
        this.sendToast(seat, 'Lá Không! (Nope) chỉ dùng trong 3.5s khi có người vừa đánh bài!');
        return;
      case 'ExplodingKitten':
      case 'ImplodingKitten':
        this.sendToast(seat, 'Mèo Ôm Bom đang giấu quả bom này — hãy dụ người khác Xin Xỏ để đẩy bom đi!');
        return;
      case 'StreakingKitten':
        this.sendToast(seat, 'Mèo Ôm Bom tự động bảo vệ ngầm trên tay — đừng đánh xuống cọc bài bỏ!');
        return;

      case 'Favor': {
        const target =
          msg.targetSeat !== undefined ? this.seats[msg.targetSeat] : undefined;
        if (!target || !target.isAlive || target.seatIndex === seat.seatIndex || target.hand.length === 0) {
          this.sendToast(seat, 'Hãy chọn một đối thủ còn sống và đang cầm ít nhất 1 lá bài!');
          return;
        }
        this.commitActionAndOpenNopeWindow(
          seat.seatIndex,
          [card],
          'Favor',
          false,
          1,
          target.seatIndex,
          undefined
        );
        return;
      }

      case 'TargetedAttack': {
        const target =
          msg.targetSeat !== undefined ? this.seats[msg.targetSeat] : undefined;
        if (!target || !target.isAlive || target.seatIndex === seat.seatIndex) {
          this.sendToast(seat, 'Hãy chọn một đối thủ còn sống để Chỉ Mặt Tấn Công!');
          return;
        }
        this.commitActionAndOpenNopeWindow(
          seat.seatIndex,
          [card],
          'TargetedAttack',
          false,
          1,
          target.seatIndex,
          undefined
        );
        return;
      }

      default: {
        this.commitActionAndOpenNopeWindow(
          seat.seatIndex,
          [card],
          card.type,
          false,
          1,
          undefined,
          undefined
        );
      }
    }
  }

  private commitActionAndOpenNopeWindow(
    actorSeat: number,
    cards: CardInstance[],
    primaryType: CardType,
    isCombo: boolean,
    comboSize: number,
    explicitTargetSeat: number | undefined,
    namedCardType: CardType | undefined
  ): void {
    this.clearTurnAndSubPhaseTimers();
    this.clearSeeFuturePreview();

    const actor = this.seats[actorSeat];
    for (const c of cards) {
      const idx = actor.hand.findIndex((h) => h.id === c.id);
      if (idx >= 0) actor.hand.splice(idx, 1);
      this.discardPile.push(c);
    }

    this.actionsPlayedCurrentTurn++;

    let resolvedTarget = explicitTargetSeat;
    if (primaryType === 'Attack' || primaryType === 'CatomicBomb') {
      resolvedTarget = this.getNextAliveSeat(actorSeat);
    }

    const pres = getCardPlayPresentation(primaryType, isCombo, comboSize);
    this.broadcastAnim({
      kind: 'play',
      seatIndex: actorSeat,
      cards,
      vfx: pres.vfx,
      sfx: pres.sfx,
      banner: pres.banner,
    });

    const desc = this.describeAction(
      actor.name,
      primaryType,
      isCombo,
      comboSize,
      resolvedTarget,
      namedCardType
    );

    const now = Date.now();
    const durationMs = 3500;
    const pendingInfo: PendingNopeInfo = {
      actionId: crypto.randomUUID(),
      actorSeat,
      actorName: actor.name,
      description: desc,
      primaryCardType: primaryType,
      isCombo,
      comboSize,
      targetSeat: resolvedTarget,
      namedCardType,
      nopeCount: 0,
      expiresAtMs: now + durationMs,
      durationMs,
    };

    this.phase = 'NopeWindow';
    this.activePendingNope = { info: pendingInfo, resolvedTargetSeat: resolvedTarget };
    this.statusMessage = `${desc} Bấm KHÔNG! trong 3.5s để chặn!`;

    this.armNopeTimers(durationMs);
    this.broadcastSnapshots();
  }

  private armNopeTimers(durationMs: number): void {
    if (this.nopeWindowTimer) {
      clearTimeout(this.nopeWindowTimer);
      this.nopeWindowTimer = null;
    }
    for (const t of this.botNopeTimers) clearTimeout(t);
    this.botNopeTimers = [];

    this.nopeWindowTimer = setTimeout(() => {
      this.resolveNopeWindowExpired();
    }, durationMs);

    // Staggered Bot Nope / Yup reaction checks
    for (const seat of this.seats) {
      if (!seat.isBot || !seat.isAlive) continue;
      if (!seat.hand.some((c) => c.type === 'Nope')) continue;

      const delayMs = 680 + Math.floor(Math.random() * 1150);
      const timer = setTimeout(() => {
        this.evaluateBotNopeReaction(seat.seatIndex);
      }, delayMs);
      this.botNopeTimers.push(timer);
    }
  }

  private evaluateBotNopeReaction(botSeatIndex: number): void {
    if (this.phase !== 'NopeWindow' || !this.activePendingNope) return;
    const botSeat = this.seats[botSeatIndex];
    const brain = this.botBrains.get(botSeatIndex);
    if (!botSeat || !botSeat.isAlive || !brain) return;

    const info = this.activePendingNope.info;
    const wantsNope = brain.shouldPlayNope(
      this.toBotSeatView(botSeat),
      info.actorSeat,
      info.primaryCardType,
      info.isCombo,
      info.comboSize,
      info.namedCardType,
      this.activePendingNope.resolvedTargetSeat,
      info.nopeCount,
      this.countBombsInDeck(),
      this.drawPile.length,
      this.isTopCardRevealedImploding()
    );

    if (wantsNope) {
      this.executeSlamNope(botSeat);
    }
  }

  private handleSlamNope(seat: InternalSeat): void {
    if (this.phase !== 'NopeWindow' || !this.activePendingNope || !seat.isAlive) return;
    const info = this.activePendingNope.info;

    if (info.actorSeat === seat.seatIndex && info.nopeCount % 2 === 0) {
      this.sendToast(seat, 'Hãy đợi đối thủ chặn KHÔNG! trước rồi mới đập chồng ĐƯỢC ĐẤY! (YUP!) nhé!');
      return;
    }

    if (!seat.hand.some((c) => c.type === 'Nope')) {
      this.sendToast(seat, 'Trên tay bạn không có lá Không! (Nope) nào!');
      return;
    }

    this.executeSlamNope(seat);
  }

  private executeSlamNope(noper: InternalSeat): void {
    if (!this.activePendingNope) return;
    const nopeIdx = noper.hand.findIndex((c) => c.type === 'Nope');
    if (nopeIdx < 0) return;

    const [nopeCard] = noper.hand.splice(nopeIdx, 1);
    this.discardPile.push(nopeCard);

    const info = this.activePendingNope.info;
    info.nopeCount += 1;
    const resetMs = 2800;
    info.durationMs = resetMs;
    info.expiresAtMs = Date.now() + resetMs;

    const isOddNope = info.nopeCount % 2 === 1;
    this.statusMessage = isOddNope
      ? `${noper.name} đập KHÔNG! chặn đứng nước đi!`
      : `Lật kèo! ${noper.name} đập chồng thành ĐƯỢC ĐẤY! (YUP!)`;

    this.broadcastAnim({
      kind: 'nope',
      seatIndex: noper.seatIndex,
      nopeCount: info.nopeCount,
      card: nopeCard,
    });

    if (noper.isBot) {
      this.broadcastAnim({
        kind: 'emote',
        seatIndex: noper.seatIndex,
        emote: isOddNope ? 'Smug' : 'Evil',
      });
    }

    this.armNopeTimers(resetMs);
    this.broadcastSnapshots();
  }

  private resolveNopeWindowExpired(): void {
    if (this.phase !== 'NopeWindow' || !this.activePendingNope) return;

    for (const t of this.botNopeTimers) clearTimeout(t);
    this.botNopeTimers = [];
    this.nopeWindowTimer = null;

    const pending = this.activePendingNope;
    this.activePendingNope = null;

    if (pending.info.nopeCount % 2 === 1) {
      const actor = this.seats[pending.info.actorSeat];
      if (actor?.isBot) {
        this.broadcastAnim({ kind: 'emote', seatIndex: actor.seatIndex, emote: 'Rage' });
      }
      this.phase = 'WaitingTurn';
      this.statusMessage = `${pending.info.description} Đã bị chặn bởi KHÔNG! Vẫn là lượt của ${this.seats[this.currentTurnSeat].name}.`;
      this.broadcastSnapshots();
      this.scheduleBotTurnIfActive();
      return;
    }

    this.resolveActionEffect(pending);
  }

  // ===========================================================================
  // RESOLVING ALL 23 CARD EFFECTS
  // ===========================================================================

  private resolveActionEffect(pending: ActivePendingAction): void {
    const info = pending.info;
    const actor = this.seats[info.actorSeat];
    if (!actor || !actor.isAlive) {
      this.resumeWaitingTurn();
      return;
    }

    // 1. Cat Combos (2-Cat Slot Steal & 3-Cat Named Steal)
    if (info.isCombo) {
      const targetSeatIdx = pending.resolvedTargetSeat;
      const target = targetSeatIdx !== undefined ? this.seats[targetSeatIdx] : undefined;
      if (!target || !target.isAlive || target.hand.length === 0) {
        this.statusMessage = 'Chôm bài hụt — đối thủ không còn lá bài nào trên tay!';
        this.resumeWaitingTurn();
        return;
      }

      if (info.comboSize === 2) {
        if (!actor.isBot && actor.isConnected) {
          this.phase = 'StealPickSlot';
          this.stealTargetSeat = target.seatIndex;
          this.statusMessage = `${actor.name}: Chạm vào bất kỳ lá bài 3D nào trên tay ${target.name} để chôm!`;
          this.armSubPhaseFallbackTimer(22000, () => {
            if (this.phase === 'StealPickSlot') {
              this.executeStealBySlot(actor.seatIndex, target.seatIndex, 0);
            }
          });
          this.broadcastSnapshots();
        } else {
          const randSlot = Math.floor(Math.random() * target.hand.length);
          this.executeStealBySlot(actor.seatIndex, target.seatIndex, randSlot);
        }
        return;
      }

      if (info.comboSize === 3) {
        const wantedType = info.namedCardType ?? 'Defuse';
        const matchIdx = target.hand.findIndex((c) => c.type === wantedType);
        if (matchIdx >= 0) {
          const [stolen] = target.hand.splice(matchIdx, 1);
          actor.hand.push(stolen);
          this.statusMessage = `${actor.name} đọc tên chôm lá ${CARD_TITLES[wantedType]} từ ${target.name} — TRÚNG PHÓC!`;
          this.broadcastPrivateAwareSteal(target.seatIndex, actor.seatIndex, matchIdx, stolen, true);
          this.checkExposedBombsAfterTransfer(target.seatIndex, actor.seatIndex, stolen);
        } else {
          this.statusMessage = `HỤT RỒI! Trên tay ${target.name} không có lá ${CARD_TITLES[wantedType]} nào cả!`;
          this.broadcastPrivateAwareSteal(target.seatIndex, actor.seatIndex, undefined, undefined, false);
          this.resumeWaitingTurn();
        }
        return;
      }
    }

    // 2. Single Action Cards
    switch (info.primaryCardType) {
      case 'Attack':
      case 'TargetedAttack': {
        const isTargeted = info.primaryCardType === 'TargetedAttack';
        const victimSeat =
          isTargeted &&
          pending.resolvedTargetSeat !== undefined &&
          this.seats[pending.resolvedTargetSeat]?.isAlive
            ? pending.resolvedTargetSeat
            : this.getNextAliveSeat(actor.seatIndex);

        const stackedTurns = this.turnsRemaining >= 2 ? this.turnsRemaining + 2 : 2;
        this.currentTurnSeat = victimSeat;
        this.turnsRemaining = stackedTurns;
        this.actionsPlayedCurrentTurn = 0;

        if (actor.isBot) {
          this.broadcastAnim({ kind: 'emote', seatIndex: actor.seatIndex, emote: 'Evil' });
        }
        if (this.seats[victimSeat]?.isBot) {
          this.broadcastAnim({ kind: 'emote', seatIndex: victimSeat, emote: 'Rage' });
        }

        this.statusMessage = `${isTargeted ? 'CHỈ MẶT TẤN CÔNG!' : 'TẤN CÔNG!'} ${this.seats[victimSeat].name} phải đi ${stackedTurns} lượt liên tiếp!`;
        this.resumeWaitingTurn();
        return;
      }

      case 'Skip': {
        this.endOneTurnWithoutDrawing(actor.seatIndex, `${actor.name} đã Bỏ Lượt không cần rút bài!`);
        return;
      }

      case 'SuperSkip': {
        const cleared = this.turnsRemaining;
        this.turnsRemaining = 1;
        this.actionsPlayedCurrentTurn = 0;
        this.currentTurnSeat = this.getNextAliveSeat(actor.seatIndex);
        this.statusMessage = `${actor.name} tung Siêu Bỏ Lượt — thoát sạch cả ${cleared} lượt! Đến lượt của ${this.seats[this.currentTurnSeat].name}!`;
        this.resumeWaitingTurn();
        return;
      }

      case 'Reverse': {
        this.turnDirection = (this.turnDirection * -1) as 1 | -1;
        this.broadcastAnim({ kind: 'reverse', direction: this.turnDirection });
        const dirLabel =
          this.turnDirection === 1 ? 'Chiều kim đồng hồ' : 'Ngược chiều kim đồng hồ';
        this.endOneTurnWithoutDrawing(
          actor.seatIndex,
          `ĐẢO CHIỀU! Vòng đánh đổi sang ${dirLabel}!`
        );
        return;
      }

      case 'DrawFromTheBottom': {
        this.performDraw(actor.seatIndex, true);
        return;
      }

      case 'CatomicBomb': {
        const extracted: CardInstance[] = [];
        const remaining: CardInstance[] = [];
        for (const c of this.drawPile) {
          if (c.type === 'ExplodingKitten') extracted.push(c);
          else remaining.push(c);
        }
        shuffleInPlace(remaining);
        this.drawPile = [...extracted, ...remaining];

        for (const brain of this.botBrains.values()) {
          brain.onCatomicBombPlayed(extracted.length);
        }

        this.broadcastAnim({ kind: 'shuffle' });
        this.endOneTurnWithoutDrawing(
          actor.seatIndex,
          `BOM HẠT NHÂN MÈO! Toàn bộ ${extracted.length} lá Mèo Nổ đã bị gom thẳng lên đỉnh cọc bài!`
        );
        return;
      }

      case 'SwapTopAndBottom': {
        if (this.drawPile.length >= 2) {
          const last = this.drawPile.length - 1;
          const tmp = this.drawPile[0];
          this.drawPile[0] = this.drawPile[last];
          this.drawPile[last] = tmp;

          for (const brain of this.botBrains.values()) {
            brain.onSwapTopAndBottom(this.drawPile.length);
          }
        }
        this.statusMessage = `${actor.name} vừa tráo đổi lá trên đỉnh và lá dưới đáy cọc bài!`;
        this.resumeWaitingTurn();
        return;
      }

      case 'Shuffle': {
        shuffleInPlace(this.drawPile);
        for (const brain of this.botBrains.values()) {
          brain.onDeckShuffled();
        }
        this.broadcastAnim({ kind: 'shuffle' });
        this.statusMessage = `${actor.name} vừa xào tung cọc bài rút!`;
        this.resumeWaitingTurn();
        return;
      }

      case 'SeeTheFuture': {
        const top3 = this.drawPile.slice(0, Math.min(3, this.drawPile.length));
        if (actor.isBot) {
          this.botBrains.get(actor.seatIndex)?.onSeeTheFuture(top3);
          this.statusMessage = `${actor.name} vừa nhìn lén ${top3.length} lá đầu cọc bài...`;
        } else {
          this.seeFutureViewerSeat = actor.seatIndex;
          this.seeFutureCards = top3;
          this.seeFutureExpiresAtMs = Date.now() + 4500;
          if (this.seeFutureClearTimer) clearTimeout(this.seeFutureClearTimer);
          this.seeFutureClearTimer = setTimeout(() => {
            this.clearSeeFuturePreview();
            this.broadcastSnapshots();
          }, 4500);
          this.statusMessage = `${actor.name} đang soi trước 3 lá tương lai trên đỉnh cọc bài!`;
        }
        this.resumeWaitingTurn();
        return;
      }

      case 'AlterTheFuture': {
        const k = Math.min(3, this.drawPile.length);
        const topK = this.drawPile.slice(0, k);
        if (k <= 1) {
          this.statusMessage = `${actor.name} vừa đánh Sửa Tương Lai!`;
          this.resumeWaitingTurn();
          return;
        }

        if (!actor.isBot && actor.isConnected) {
          this.phase = 'AlterFutureOrder';
          this.alterFutureCards = topK;
          this.statusMessage = `${actor.name} đang tự tay sắp xếp lại thứ tự ${k} lá đầu cọc bài...`;
          this.armSubPhaseFallbackTimer(22000, () => {
            if (this.phase === 'AlterFutureOrder' && this.alterFutureCards) {
              this.applyAlterFutureOrder(
                actor.seatIndex,
                this.alterFutureCards.map((c) => c.id)
              );
            }
          });
          this.broadcastSnapshots();
        } else {
          const brain = this.botBrains.get(actor.seatIndex);
          const botOrder = brain
            ? brain.chooseAlterTheFutureOrder(topK, this.turnsRemaining)
            : topK;
          for (let i = 0; i < botOrder.length; i++) {
            this.drawPile[i] = botOrder[i];
          }
          for (const [bSeat, otherBrain] of this.botBrains.entries()) {
            if (bSeat !== actor.seatIndex) otherBrain.onOtherPlayerInsertedSecretly();
          }
          this.statusMessage = `${actor.name} vừa bí mật xếp lại thứ tự ${k} lá đầu cọc bài!`;
          this.resumeWaitingTurn();
        }
        return;
      }

      case 'Favor': {
        const targetIdx = pending.resolvedTargetSeat;
        const target = targetIdx !== undefined ? this.seats[targetIdx] : undefined;
        if (!target || !target.isAlive || target.hand.length === 0) {
          this.statusMessage = 'Xin Xỏ hụt — đối thủ không còn bài trên tay!';
          this.resumeWaitingTurn();
          return;
        }

        if (!target.isBot && target.isConnected) {
          this.phase = 'FavorPickGive';
          this.favorRequesterSeat = actor.seatIndex;
          this.favorTargetSeat = target.seatIndex;
          this.statusMessage = `${target.name} ơi, hãy chọn 1 lá bài trên tay để dâng cho ${actor.name}!`;
          this.armSubPhaseFallbackTimer(22000, () => {
            if (this.phase === 'FavorPickGive' && target.hand.length > 0) {
              const autoCard = chooseWeakestCardToGive(target.hand) ?? target.hand[0];
              this.executeFavorGive(target.seatIndex, actor.seatIndex, autoCard.id);
            }
          });
          this.broadcastSnapshots();
        } else {
          const chosen = chooseWeakestCardToGive(target.hand) ?? target.hand[0];
          this.executeFavorGive(target.seatIndex, actor.seatIndex, chosen.id);
        }
        return;
      }

      default:
        this.resumeWaitingTurn();
    }
  }

  private handlePickStealSlot(seat: InternalSeat, slotIndex: number): void {
    if (
      this.phase !== 'StealPickSlot' ||
      this.currentTurnSeat !== seat.seatIndex ||
      this.stealTargetSeat === undefined
    ) {
      return;
    }
    this.executeStealBySlot(seat.seatIndex, this.stealTargetSeat, slotIndex);
  }

  private executeStealBySlot(actorSeat: number, targetSeat: number, rawSlot: number): void {
    this.clearTurnAndSubPhaseTimers();
    this.stealTargetSeat = undefined;

    const actor = this.seats[actorSeat];
    const target = this.seats[targetSeat];
    if (!actor || !target || target.hand.length === 0) {
      this.resumeWaitingTurn();
      return;
    }

    const clamped = Math.max(0, Math.min(target.hand.length - 1, Math.floor(rawSlot || 0)));
    const [stolen] = target.hand.splice(clamped, 1);
    actor.hand.push(stolen);

    this.statusMessage = `${actor.name} vừa chôm gọn 1 lá bài từ tay ${target.name}!`;
    this.broadcastPrivateAwareSteal(targetSeat, actorSeat, clamped, stolen, true);
    this.checkExposedBombsAfterTransfer(targetSeat, actorSeat, stolen);
  }

  private handleGiveFavorCard(seat: InternalSeat, cardId: string): void {
    if (
      this.phase !== 'FavorPickGive' ||
      this.favorTargetSeat !== seat.seatIndex ||
      this.favorRequesterSeat === undefined
    ) {
      return;
    }
    this.executeFavorGive(seat.seatIndex, this.favorRequesterSeat, cardId);
  }

  private executeFavorGive(fromSeatIdx: number, toSeatIdx: number, cardId: string): void {
    this.clearTurnAndSubPhaseTimers();
    this.favorRequesterSeat = undefined;
    this.favorTargetSeat = undefined;

    const fromSeat = this.seats[fromSeatIdx];
    const toSeat = this.seats[toSeatIdx];
    if (!fromSeat || !toSeat || fromSeat.hand.length === 0) {
      this.resumeWaitingTurn();
      return;
    }

    let idx = fromSeat.hand.findIndex((c) => c.id === cardId);
    if (idx < 0) idx = 0;

    const [given] = fromSeat.hand.splice(idx, 1);
    toSeat.hand.push(given);

    this.statusMessage = `${fromSeat.name} đã dâng 1 lá bài cho ${toSeat.name}!`;
    this.broadcastPrivateAwareSteal(fromSeatIdx, toSeatIdx, idx, given, true);
    this.checkExposedBombsAfterTransfer(fromSeatIdx, toSeatIdx, given);
  }

  private handleSubmitAlterFuture(seat: InternalSeat, orderedCardIds: string[]): void {
    if (this.phase !== 'AlterFutureOrder' || this.currentTurnSeat !== seat.seatIndex) return;
    this.applyAlterFutureOrder(seat.seatIndex, orderedCardIds);
  }

  private applyAlterFutureOrder(actorSeat: number, orderedCardIds: string[]): void {
    this.clearTurnAndSubPhaseTimers();
    const topCards = this.alterFutureCards ?? [];
    this.alterFutureCards = null;

    if (topCards.length > 0 && Array.isArray(orderedCardIds)) {
      const pool = [...topCards];
      const finalOrder: CardInstance[] = [];

      for (const id of orderedCardIds) {
        const idx = pool.findIndex((c) => c.id === id);
        if (idx >= 0) {
          finalOrder.push(pool[idx]);
          pool.splice(idx, 1);
        }
      }
      finalOrder.push(...pool);

      for (let i = 0; i < finalOrder.length && i < this.drawPile.length; i++) {
        this.drawPile[i] = finalOrder[i];
      }
    }

    for (const brain of this.botBrains.values()) {
      brain.onOtherPlayerInsertedSecretly();
      if (this.isTopCardRevealedImploding()) {
        brain.onPublicFaceUpImplodingAtTop();
      }
    }

    this.statusMessage = `${this.seats[actorSeat].name} đã sắp xếp lại các lá đầu cọc bài!`;
    this.resumeWaitingTurn();
  }

  // ===========================================================================
  // STREAKING KITTEN TRANSFER EDGE-CASES A & B
  // ===========================================================================

  private checkExposedBombsAfterTransfer(
    fromSeatIdx: number,
    toSeatIdx: number,
    transferred: CardInstance
  ): void {
    const toSeat = this.seats[toSeatIdx];
    if (
      transferred.type === 'ExplodingKitten' &&
      toSeat &&
      !this.hasExposedBombInHand(toSeat)
    ) {
      this.broadcastAnim({
        kind: 'bomb_drawn',
        seatIndex: toSeatIdx,
        isImploding: false,
        isFaceUp: false,
        savedByStreaking: true,
      });
      this.statusMessage = `Mèo Ôm Bom đã giúp ${toSeat.name} giấu kín quả bom vừa nhận trên tay!`;
    }

    for (const checkIdx of [toSeatIdx, fromSeatIdx]) {
      const s = this.seats[checkIdx];
      if (!s || !s.isAlive) continue;
      while (this.hasExposedBombInHand(s)) {
        const bIdx = s.hand.findIndex((c) => c.type === 'ExplodingKitten');
        if (bIdx < 0) break;
        const [exposed] = s.hand.splice(bIdx, 1);
        this.queuedExposedBombs.push({ seatIndex: checkIdx, bombCard: exposed });
      }
    }

    if (this.queuedExposedBombs.length > 0) {
      this.processNextQueuedExposedBomb();
    } else {
      this.resumeWaitingTurn();
    }
  }

  private processNextQueuedExposedBomb(): void {
    while (this.queuedExposedBombs.length > 0) {
      const next = this.queuedExposedBombs.shift()!;
      const victim = this.seats[next.seatIndex];
      if (!victim || !victim.isAlive) continue;

      this.startExplodingKittenCrisis(next.seatIndex, next.bombCard, false);
      return;
    }

    if (!this.checkAndHandleWinCondition()) {
      if (!this.seats[this.currentTurnSeat]?.isAlive) {
        this.turnsRemaining = 1;
        this.actionsPlayedCurrentTurn = 0;
        this.currentTurnSeat = this.getNextAliveSeat(this.currentTurnSeat);
      }
      this.resumeWaitingTurn();
    }
  }

  private hasExposedBombInHand(seat: InternalSeat): boolean {
    const bombs = seat.hand.filter((c) => c.type === 'ExplodingKitten').length;
    const shields = seat.hand.filter((c) => c.type === 'StreakingKitten').length;
    return bombs > shields;
  }

  private canSafelyHoldNewBomb(seat: InternalSeat): boolean {
    const shields = seat.hand.filter((c) => c.type === 'StreakingKitten').length;
    if (shields <= 0) return false;
    const bombs = seat.hand.filter((c) => c.type === 'ExplodingKitten').length;
    return bombs < shields;
  }

  // ===========================================================================
  // DRAWING CARDS, IMPLODING KITTEN & 5.0s BOMB CRISIS
  // ===========================================================================

  private handleDrawCard(seat: InternalSeat): void {
    if (this.phase !== 'WaitingTurn' || this.currentTurnSeat !== seat.seatIndex || !seat.isAlive) {
      return;
    }
    this.performDraw(seat.seatIndex, false);
  }

  private performDraw(seatIndex: number, fromBottom: boolean): void {
    this.clearTurnAndSubPhaseTimers();
    this.clearSeeFuturePreview();

    const seat = this.seats[seatIndex];
    if (!seat || !seat.isAlive) {
      this.resumeWaitingTurn();
      return;
    }

    if (this.drawPile.length === 0) {
      this.advanceTurnAfterSafeDraw(seatIndex);
      this.resumeWaitingTurn();
      return;
    }

    const drawn = fromBottom ? this.drawPile.pop()! : this.drawPile.shift()!;

    for (const brain of this.botBrains.values()) {
      if (fromBottom) brain.onCardDrawnFromBottom();
      else brain.onCardDrawnFromTop();
    }

    // 1. Safe Card Drawn
    if (!isBombCard(drawn.type)) {
      seat.hand.push(drawn);
      this.broadcastPrivateAwareDraw(seatIndex, fromBottom, drawn);
      this.advanceTurnAfterSafeDraw(seatIndex);
      const drawWhere = fromBottom ? 'dưới đáy cọc bài' : 'cọc bài';
      this.statusMessage = `${seat.name} rút 1 lá từ ${drawWhere}. Đến lượt của ${this.seats[this.currentTurnSeat].name} — đánh bài hoặc bấm cọc bài để rút!`;
      this.resumeWaitingTurn();
      return;
    }

    // 2. Imploding Kitten Drawn
    if (drawn.type === 'ImplodingKitten') {
      if (!drawn.isRevealedInDeck) {
        drawn.isRevealedInDeck = true;
        this.broadcastAnim({
          kind: 'bomb_drawn',
          seatIndex,
          isImploding: true,
          isFaceUp: false,
        });
        this.openBombInsertPhase(seatIndex, drawn, true, true);
      } else {
        this.broadcastAnim({
          kind: 'bomb_drawn',
          seatIndex,
          isImploding: true,
          isFaceUp: true,
        });

        const durationMs = 1500;
        this.phase = 'BombCrisis';
        this.bombCrisis = {
          victimSeat: seatIndex,
          victimName: seat.name,
          isImplodingFaceUp: true,
          expiresAtMs: Date.now() + durationMs,
          durationMs,
          canDefuse: false,
        };
        this.statusMessage = `MÈO SẬP HẦM LẬT NGỬA! ${seat.name} KHÔNG THỂ GỠ BOM!`;
        this.broadcastSnapshots();

        this.bombCrisisTimer = setTimeout(() => {
          this.bombCrisis = null;
          this.discardPile.push(drawn);
          this.eliminateSeat(seatIndex, true);
        }, durationMs);
      }
      return;
    }

    // 3. Exploding Kitten + Passive Streaking Kitten Shield!
    if (this.canSafelyHoldNewBomb(seat)) {
      seat.hand.push(drawn);
      this.broadcastPrivateAwareDraw(seatIndex, fromBottom, drawn);
      this.broadcastAnim({
        kind: 'bomb_drawn',
        seatIndex,
        isImploding: false,
        isFaceUp: false,
        savedByStreaking: true,
      });
      this.advanceTurnAfterSafeDraw(seatIndex);
      this.statusMessage = `Mèo Ôm Bom đã giúp ${seat.name} giấu kín quả bom trên tay! Đến lượt của ${this.seats[this.currentTurnSeat].name}.`;
      this.resumeWaitingTurn();
      return;
    }

    // 4. Standard 5.0s Exploding Kitten Crisis!
    this.startExplodingKittenCrisis(seatIndex, drawn, true);
  }

  private startExplodingKittenCrisis(
    victimSeatIdx: number,
    bombCard: CardInstance,
    advancesTurnOnSurvive: boolean
  ): void {
    this.clearTurnAndSubPhaseTimers();
    const victim = this.seats[victimSeatIdx];
    const hasDefuse = victim.hand.some((c) => c.type === 'Defuse');
    const durationMs = hasDefuse ? 5000 : 2400;

    this.pendingBombCard = bombCard;
    this.bombInsertAdvancesTurn = advancesTurnOnSurvive;
    this.phase = 'BombCrisis';
    this.bombCrisis = {
      victimSeat: victimSeatIdx,
      victimName: victim.name,
      isImplodingFaceUp: false,
      expiresAtMs: Date.now() + durationMs,
      durationMs,
      canDefuse: hasDefuse,
    };

    this.statusMessage = hasDefuse
      ? `NGUY HIỂM! ${victim.name} rút trúng Mèo Nổ! Còn 5.0s để tung Gỡ Bom!`
      : `NGUY HIỂM! ${victim.name} rút trúng Mèo Nổ mà KHÔNG CÓ Gỡ Bom!`;

    this.broadcastAnim({
      kind: 'bomb_drawn',
      seatIndex: victimSeatIdx,
      isImploding: false,
      isFaceUp: true,
      savedByStreaking: false,
    });

    if (victim.isBot) {
      this.broadcastAnim({
        kind: 'emote',
        seatIndex: victimSeatIdx,
        emote: hasDefuse ? 'Sweat' : 'Cry',
      });

      if (hasDefuse) {
        const defuseDelay = 1300 + Math.floor(Math.random() * 600);
        this.botCrisisDefuseTimer = setTimeout(() => {
          if (this.phase === 'BombCrisis' && this.bombCrisis?.victimSeat === victimSeatIdx) {
            this.executeDefuse(victim);
          }
        }, defuseDelay);
      }
    }

    this.bombCrisisTimer = setTimeout(() => {
      this.handleBombCrisisExpired();
    }, durationMs);

    this.broadcastSnapshots();
  }

  private handlePlayDefuse(seat: InternalSeat): void {
    if (
      this.phase !== 'BombCrisis' ||
      !this.bombCrisis ||
      this.bombCrisis.victimSeat !== seat.seatIndex ||
      this.bombCrisis.isImplodingFaceUp
    ) {
      return;
    }
    this.executeDefuse(seat);
  }

  private executeDefuse(victim: InternalSeat): void {
    const defuseIdx = victim.hand.findIndex((c) => c.type === 'Defuse');
    if (defuseIdx < 0 || !this.pendingBombCard) return;

    if (this.bombCrisisTimer) {
      clearTimeout(this.bombCrisisTimer);
      this.bombCrisisTimer = null;
    }
    if (this.botCrisisDefuseTimer) {
      clearTimeout(this.botCrisisDefuseTimer);
      this.botCrisisDefuseTimer = null;
    }

    const [defuseCard] = victim.hand.splice(defuseIdx, 1);
    this.discardPile.push(defuseCard);
    this.bombCrisis = null;

    this.broadcastAnim({
      kind: 'defused',
      seatIndex: victim.seatIndex,
      card: defuseCard,
    });

    const bomb = this.pendingBombCard;
    this.openBombInsertPhase(victim.seatIndex, bomb, false, this.bombInsertAdvancesTurn);
  }

  private handleBombCrisisExpired(): void {
    if (this.phase !== 'BombCrisis' || !this.bombCrisis) return;
    this.bombCrisisTimer = null;
    if (this.botCrisisDefuseTimer) {
      clearTimeout(this.botCrisisDefuseTimer);
      this.botCrisisDefuseTimer = null;
    }

    const victimSeatIdx = this.bombCrisis.victimSeat;
    this.bombCrisis = null;

    if (this.pendingBombCard) {
      this.discardPile.push(this.pendingBombCard);
      this.pendingBombCard = null;
    }

    this.eliminateSeat(victimSeatIdx, false);
  }

  private openBombInsertPhase(
    actorSeatIdx: number,
    bombCard: CardInstance,
    isImplodingFaceUp: boolean,
    advancesTurn: boolean
  ): void {
    this.phase = 'InsertBombSlot';
    this.pendingBombCard = bombCard;
    this.bombInsertActorSeat = actorSeatIdx;
    this.bombInsertIsImplodingFaceUp = isImplodingFaceUp;
    this.bombInsertAdvancesTurn = advancesTurn;

    const actor = this.seats[actorSeatIdx];
    this.statusMessage = isImplodingFaceUp
      ? `${actor.name} vừa đánh thức Mèo Sập Hầm và đang gài ngửa lại vào cọc bài...`
      : `${actor.name} đã Gỡ Bom và lén giấu lại vào cọc bài...`;

    if (actor.isBot || !actor.isConnected) {
      const delay = actor.isBot ? 950 : 1200;
      this.armSubPhaseFallbackTimer(delay, () => {
        if (this.phase === 'InsertBombSlot' && this.bombInsertActorSeat === actorSeatIdx) {
          const nextSeat =
            this.turnsRemaining > 1 ? actorSeatIdx : this.getNextAliveSeat(actorSeatIdx);
          const nextTurns = this.turnsRemaining > 1 ? this.turnsRemaining - 1 : 1;
          const brain = this.botBrains.get(actorSeatIdx);
          const chosenIdx = brain
            ? brain.chooseBombInsertIndex(
                this.drawPile.length,
                nextSeat,
                nextTurns,
                bombCard.type
              )
            : Math.floor(Math.random() * (this.drawPile.length + 1));

          if (actor.isBot) {
            this.broadcastAnim({ kind: 'emote', seatIndex: actorSeatIdx, emote: 'Evil' });
          }
          this.completeBombInsertion(actorSeatIdx, chosenIdx);
        }
      });
    } else {
      this.armSubPhaseFallbackTimer(22000, () => {
        if (this.phase === 'InsertBombSlot' && this.bombInsertActorSeat === actorSeatIdx) {
          this.completeBombInsertion(actorSeatIdx, -1);
        }
      });
    }

    this.broadcastSnapshots();
  }

  private handleInsertBomb(seat: InternalSeat, rawInsertIndex: number): void {
    if (this.phase !== 'InsertBombSlot' || this.bombInsertActorSeat !== seat.seatIndex) return;
    this.completeBombInsertion(seat.seatIndex, rawInsertIndex);
  }

  private completeBombInsertion(actorSeatIdx: number, rawInsertIndex: number): void {
    this.clearTurnAndSubPhaseTimers();
    const bomb = this.pendingBombCard;
    this.pendingBombCard = null;
    this.bombInsertActorSeat = -1;

    if (bomb) {
      let resolvedIdx: number;
      if (rawInsertIndex < 0) {
        resolvedIdx = Math.floor(Math.random() * (this.drawPile.length + 1));
      } else if (rawInsertIndex >= this.drawPile.length) {
        resolvedIdx = this.drawPile.length;
      } else {
        resolvedIdx = Math.max(0, Math.floor(rawInsertIndex));
      }

      this.drawPile.splice(resolvedIdx, 0, bomb);

      for (const [bSeat, brain] of this.botBrains.entries()) {
        if (bSeat !== actorSeatIdx) {
          brain.onOtherPlayerInsertedSecretly();
        }
        if (bomb.type === 'ImplodingKitten' && bomb.isRevealedInDeck && resolvedIdx === 0) {
          brain.onPublicFaceUpImplodingAtTop();
        }
      }
    }

    if (this.bombInsertAdvancesTurn) {
      this.advanceTurnAfterSafeDraw(actorSeatIdx);
    }

    this.statusMessage = `${this.seats[actorSeatIdx].name} đã giấu lại bom vào cọc bài! Đến lượt của ${this.seats[this.currentTurnSeat].name}.`;

    if (this.queuedExposedBombs.length > 0) {
      this.processNextQueuedExposedBomb();
    } else {
      this.resumeWaitingTurn();
    }
  }

  private eliminateSeat(seatIndex: number, isImplosion: boolean): void {
    const victim = this.seats[seatIndex];
    if (!victim) return;

    victim.isAlive = false;
    while (victim.hand.length > 0) {
      this.discardPile.push(victim.hand.pop()!);
    }

    this.broadcastAnim({
      kind: 'explode',
      seatIndex,
      isImplosion,
    });

    const nextRival = this.getNextAliveSeat(seatIndex);
    if (nextRival !== seatIndex && this.seats[nextRival]?.isBot && this.seats[nextRival].isAlive) {
      this.broadcastAnim({ kind: 'emote', seatIndex: nextRival, emote: 'Laugh' });
    }

    this.statusMessage = isImplosion
      ? `SẬP HẦM! ${victim.name} đã bị hút bay màu vào hố đen!`
      : `BÙM! ${victim.name} đã bay màu khỏi bàn chơi!`;

    if (this.checkAndHandleWinCondition()) {
      return;
    }

    if (this.queuedExposedBombs.length > 0) {
      this.processNextQueuedExposedBomb();
      return;
    }

    if (this.currentTurnSeat === seatIndex) {
      this.turnsRemaining = 1;
      this.actionsPlayedCurrentTurn = 0;
      this.currentTurnSeat = this.getNextAliveSeat(seatIndex);
    }
    this.resumeWaitingTurn();
  }

  private checkAndHandleWinCondition(): boolean {
    const survivors = this.seats.filter((s) => s.isAlive);
    if (survivors.length > 1) return false;

    this.clearAllTimers();
    this.phase = 'GameOver';
    this.winnerSeat = survivors.length === 1 ? survivors[0].seatIndex : 0;
    const winnerName = survivors.length === 1 ? survivors[0].name : 'Không ai';
    this.statusMessage = `CHIẾN THẮNG! ${winnerName} là người sống sót cuối cùng trên bàn Mèo Nổ!`;
    this.broadcastSnapshots();
    return true;
  }

  // ===========================================================================
  // BOT TURN LOOP & EMOTES
  // ===========================================================================

  private resumeWaitingTurn(): void {
    if (this.checkAndHandleWinCondition()) return;

    if (!this.seats[this.currentTurnSeat]?.isAlive) {
      this.turnsRemaining = 1;
      this.actionsPlayedCurrentTurn = 0;
      this.currentTurnSeat = this.getNextAliveSeat(this.currentTurnSeat);
    }

    this.phase = 'WaitingTurn';
    this.broadcastSnapshots();
    this.scheduleBotTurnIfActive();
  }

  private scheduleBotTurnIfActive(): void {
    if (this.botTurnTimer) {
      clearTimeout(this.botTurnTimer);
      this.botTurnTimer = null;
    }

    if (this.phase !== 'WaitingTurn') return;
    const active = this.seats[this.currentTurnSeat];
    if (!active || !active.isBot || !active.isAlive) return;

    const anyAliveHuman = this.seats.some((s) => !s.isBot && s.isAlive && s.isConnected);
    const delayMs = anyAliveHuman ? 820 + Math.floor(Math.random() * 480) : 380;

    this.botTurnTimer = setTimeout(() => {
      this.executeBotTurnStep();
    }, delayMs);
  }

  private executeBotTurnStep(): void {
    this.botTurnTimer = null;
    if (this.phase !== 'WaitingTurn') return;

    const bot = this.seats[this.currentTurnSeat];
    if (!bot || !bot.isBot || !bot.isAlive) return;

    const brain = this.botBrains.get(bot.seatIndex);
    if (!brain) {
      this.performDraw(bot.seatIndex, false);
      return;
    }

    const decision = brain.decideTurnAction(
      this.toBotSeatView(bot),
      this.seats.map((s) => this.toBotSeatView(s)),
      this.countBombsInDeck(),
      this.drawPile.length,
      this.turnsRemaining,
      this.actionsPlayedCurrentTurn,
      this.isTopCardRevealedImploding()
    );

    if (decision.kind === 'play_single') {
      this.commitActionAndOpenNopeWindow(
        bot.seatIndex,
        [decision.card],
        decision.card.type,
        false,
        1,
        decision.targetSeat,
        undefined
      );
    } else if (decision.kind === 'play_combo') {
      this.commitActionAndOpenNopeWindow(
        bot.seatIndex,
        decision.combo.cards,
        decision.combo.baseCatType,
        true,
        decision.combo.comboSize,
        decision.targetSeat,
        decision.desiredCardType
      );
    } else {
      this.performDraw(bot.seatIndex, false);
    }
  }

  private handleSendEmote(seat: InternalSeat, emote: EmoteType): void {
    const now = Date.now();
    if (now - seat.lastEmoteAtMs < 500) return;
    seat.lastEmoteAtMs = now;

    this.broadcastAnim({
      kind: 'emote',
      seatIndex: seat.seatIndex,
      emote,
    });

    const aliveBots = this.seats.filter((s) => s.isBot && s.isAlive);
    if (aliveBots.length > 0 && Math.random() < 0.4) {
      const responder = aliveBots[Math.floor(Math.random() * aliveBots.length)];
      const replyEmote: EmoteType = emote === 'Evil' ? 'Sweat' : 'Smug';
      setTimeout(() => {
        if (responder.isAlive) {
          this.broadcastAnim({ kind: 'emote', seatIndex: responder.seatIndex, emote: replyEmote });
        }
      }, 480);
    }
  }

  // ===========================================================================
  // TURN HELPERS, SNAPSHOT SERIALIZATION & PRIVATE BROADCASTING
  // ===========================================================================

  private endOneTurnWithoutDrawing(actorSeatIdx: number, baseMsg: string): void {
    if (this.turnsRemaining > 1) {
      this.turnsRemaining -= 1;
      this.actionsPlayedCurrentTurn = 0;
      this.statusMessage = `${baseMsg} (${this.seats[actorSeatIdx].name} còn ${this.turnsRemaining} lượt phải đi)`;
    } else {
      this.turnsRemaining = 1;
      this.actionsPlayedCurrentTurn = 0;
      this.currentTurnSeat = this.getNextAliveSeat(actorSeatIdx);
      this.statusMessage = `${baseMsg} Đến lượt của ${this.seats[this.currentTurnSeat].name}!`;
    }
    this.resumeWaitingTurn();
  }

  private advanceTurnAfterSafeDraw(seatIdx: number): void {
    if (this.turnsRemaining > 1) {
      this.turnsRemaining -= 1;
      this.actionsPlayedCurrentTurn = 0;
    } else {
      this.turnsRemaining = 1;
      this.actionsPlayedCurrentTurn = 0;
      this.currentTurnSeat = this.getNextAliveSeat(seatIdx);
    }
  }

  private getNextAliveSeat(fromSeat: number): number {
    const n = this.seats.length;
    if (n === 0) return 0;
    const stepDir = this.turnDirection >= 0 ? 1 : -1;
    for (let step = 1; step <= n; step++) {
      const idx = (((fromSeat + step * stepDir) % n) + n) % n;
      if (this.seats[idx].isAlive) return idx;
    }
    return fromSeat;
  }

  private countBombsInDeck(): number {
    let n = 0;
    for (const c of this.drawPile) {
      if (isBombCard(c.type)) n++;
    }
    return n;
  }

  private isTopCardRevealedImploding(): boolean {
    return (
      this.drawPile.length > 0 &&
      this.drawPile[0].type === 'ImplodingKitten' &&
      Boolean(this.drawPile[0].isRevealedInDeck)
    );
  }

  private describeAction(
    actorName: string,
    primaryType: CardType,
    isCombo: boolean,
    comboSize: number,
    targetSeat: number | undefined,
    namedCardType: CardType | undefined
  ): string {
    const targetName =
      targetSeat !== undefined && this.seats[targetSeat] ? this.seats[targetSeat].name : '';

    if (isCombo) {
      if (comboSize === 3 && namedCardType) {
        return `${actorName} tung Combo 3 Mèo nhắm vào ${targetName} (đòi lá ${CARD_TITLES[namedCardType]})!`;
      }
      return `${actorName} tung Combo 2 Mèo đòi chôm bài của ${targetName}!`;
    }

    if (primaryType === 'Favor' && targetName) {
      return `${actorName} vừa đánh Xin Xỏ ép ${targetName} dâng 1 lá bài!`;
    }

    if ((primaryType === 'Attack' || primaryType === 'TargetedAttack') && targetName) {
      return `${actorName} vừa đánh ${CARD_TITLES[primaryType]} nhắm vào ${targetName}!`;
    }

    return `${actorName} vừa đánh ${CARD_TITLES[primaryType]}!`;
  }

  private toBotSeatView(seat: InternalSeat): BotSeatView {
    return {
      seatIndex: seat.seatIndex,
      isAlive: seat.isAlive,
      hand: seat.hand,
    };
  }

  private buildSnapshotForSeat(viewerSeatIndex: number): RoomSnapshot {
    const now = Date.now();
    const drawCount = this.drawPile.length;
    const bombsLeft = this.countBombsInDeck();
    const topImploding = this.isTopCardRevealedImploding();
    const bombRisk01 =
      drawCount > 0 && bombsLeft > 0
        ? topImploding
          ? 1.0
          : Math.min(1, bombsLeft / drawCount)
        : 0;

    const publicSeats: PublicSeatInfo[] = this.seats.map((s) => ({
      seatIndex: s.seatIndex,
      playerId: s.playerId,
      name: s.name,
      isBot: s.isBot,
      isHost: s.isHost,
      isConnected: s.isConnected,
      isAlive: s.isAlive,
      avatarIndex: s.avatarIndex,
      armIndex: s.armIndex,
      cardCount: s.hand.length,
      hasStreakingShieldActive:
        s.seatIndex === viewerSeatIndex
          ? s.hand.some((c) => c.type === 'StreakingKitten')
          : undefined,
    }));

    const viewer = this.seats[viewerSeatIndex];
    const showSeeFuture =
      this.seeFutureViewerSeat === viewerSeatIndex &&
      this.seeFutureCards !== null &&
      now < this.seeFutureExpiresAtMs;

    const showAlterFuture =
      this.phase === 'AlterFutureOrder' &&
      this.currentTurnSeat === viewerSeatIndex &&
      this.alterFutureCards !== null;

    return {
      roomCode: this.roomCode,
      phase: this.phase,
      hostPlayerId: this.hostPlayerId,
      fillWithBots: this.fillWithBots,
      theme: this.theme,
      deckMode: this.deckMode,
      seats: publicSeats,
      mySeatIndex: viewerSeatIndex,
      myHand: viewer ? [...viewer.hand] : [],
      drawPileCount: drawCount,
      bombsRemaining: bombsLeft,
      bombRisk01,
      topCardRevealedImploding: topImploding,
      discardTopCards: this.discardPile.slice(-8),
      currentTurnSeat: this.currentTurnSeat,
      turnsRemaining: this.turnsRemaining,
      turnDirection: this.turnDirection,
      pendingNope: this.activePendingNope ? { ...this.activePendingNope.info } : null,
      bombCrisis: this.bombCrisis ? { ...this.bombCrisis } : null,
      insertBombIsImplodingFaceUp:
        this.phase === 'InsertBombSlot' ? this.bombInsertIsImplodingFaceUp : undefined,
      favorRequesterSeat: this.phase === 'FavorPickGive' ? this.favorRequesterSeat : undefined,
      stealTargetSeat: this.phase === 'StealPickSlot' ? this.stealTargetSeat : undefined,
      seeFutureCards: showSeeFuture ? this.seeFutureCards : null,
      alterFutureCards: showAlterFuture ? this.alterFutureCards : null,
      winnerSeat: this.winnerSeat,
      statusMessage: this.statusMessage,
      serverNowMs: now,
    };
  }

  private broadcastSnapshots(): void {
    for (const seat of this.seats) {
      if (!seat.isBot && seat.isConnected && seat.ws) {
        this.sendDirect(seat.ws, {
          type: 'room_snapshot',
          snapshot: this.buildSnapshotForSeat(seat.seatIndex),
        });
      }
    }
  }

  private broadcastAnim(event: GameAnimEvent): void {
    for (const seat of this.seats) {
      if (!seat.isBot && seat.isConnected && seat.ws) {
        this.sendDirect(seat.ws, { type: 'anim_event', event });
      }
    }
  }

  private broadcastPrivateAwareDraw(
    drawerSeat: number,
    fromBottom: boolean,
    card: CardInstance
  ): void {
    for (const seat of this.seats) {
      if (!seat.isBot && seat.isConnected && seat.ws) {
        const event: GameAnimEvent =
          seat.seatIndex === drawerSeat
            ? { kind: 'draw', seatIndex: drawerSeat, fromBottom, card }
            : { kind: 'draw', seatIndex: drawerSeat, fromBottom };
        this.sendDirect(seat.ws, { type: 'anim_event', event });
      }
    }
  }

  private broadcastPrivateAwareSteal(
    fromSeat: number,
    toSeat: number,
    slotIndex: number | undefined,
    stolenCard: CardInstance | undefined,
    success: boolean
  ): void {
    for (const seat of this.seats) {
      if (!seat.isBot && seat.isConnected && seat.ws) {
        const canSeeCard =
          success && (seat.seatIndex === fromSeat || seat.seatIndex === toSeat);
        const event: GameAnimEvent = {
          kind: 'steal',
          fromSeat,
          toSeat,
          slotIndex,
          stolenCard: canSeeCard ? stolenCard : undefined,
          success,
        };
        this.sendDirect(seat.ws, { type: 'anim_event', event });
      }
    }
  }

  private sendToast(seat: InternalSeat, message: string): void {
    if (seat.ws && seat.isConnected) {
      this.sendDirect(seat.ws, { type: 'error_toast', message });
    }
  }

  private sendDirect(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
      } catch {
        // ignore broken socket write
      }
    }
  }

  private clearSeeFuturePreview(): void {
    this.seeFutureViewerSeat = null;
    this.seeFutureCards = null;
    this.seeFutureExpiresAtMs = 0;
    if (this.seeFutureClearTimer) {
      clearTimeout(this.seeFutureClearTimer);
      this.seeFutureClearTimer = null;
    }
  }

  private armSubPhaseFallbackTimer(ms: number, callback: () => void): void {
    if (this.subPhaseTimeoutTimer) {
      clearTimeout(this.subPhaseTimeoutTimer);
    }
    this.subPhaseTimeoutTimer = setTimeout(() => {
      this.subPhaseTimeoutTimer = null;
      callback();
    }, ms);
  }

  private clearTurnAndSubPhaseTimers(): void {
    if (this.botTurnTimer) {
      clearTimeout(this.botTurnTimer);
      this.botTurnTimer = null;
    }
    if (this.subPhaseTimeoutTimer) {
      clearTimeout(this.subPhaseTimeoutTimer);
      this.subPhaseTimeoutTimer = null;
    }
  }

  private clearAllTimers(): void {
    this.clearTurnAndSubPhaseTimers();
    this.clearSeeFuturePreview();

    if (this.nopeWindowTimer) {
      clearTimeout(this.nopeWindowTimer);
      this.nopeWindowTimer = null;
    }
    for (const t of this.botNopeTimers) clearTimeout(t);
    this.botNopeTimers = [];

    if (this.bombCrisisTimer) {
      clearTimeout(this.bombCrisisTimer);
      this.bombCrisisTimer = null;
    }
    if (this.botCrisisDefuseTimer) {
      clearTimeout(this.botCrisisDefuseTimer);
      this.botCrisisDefuseTimer = null;
    }
  }
}
