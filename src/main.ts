import './ui/styles.css';
import {
  isCatCard,
  type CardInstance,
  type CardType,
  type ClientMessage,
  type GameAnimEvent,
  type RoomSnapshot,
  type ServerMessage,
  type ThemeType,
} from './shared/types';
import { DeckAndCards3D } from './scene/DeckAndCards3D';
import { TableScene3D } from './scene/TableScene3D';
import { VfxAndAudio } from './scene/VfxAndAudio';
import { LobbyAndHudUI, type LobbyPreferences } from './ui/LobbyAndHudUI';

function findPartnerForSingleCat(
  hand: CardInstance[],
  clicked: CardInstance
): CardInstance | null {
  const exact = hand.find(
    (c) => c.id !== clicked.id && c.type === clicked.type
  );
  if (exact) return exact;

  if (clicked.type === 'FeralCat') {
    return hand.find((c) => c.id !== clicked.id && isCatCard(c.type)) ?? null;
  }
  return hand.find((c) => c.id !== clicked.id && c.type === 'FeralCat') ?? null;
}

function isValidCatComboSelection(cards: CardInstance[]): boolean {
  if (cards.length < 2 || cards.length > 3) return false;
  if (!cards.every((c) => isCatCard(c.type))) return false;
  const nonFeral = cards.filter((c) => c.type !== 'FeralCat');
  if (nonFeral.length <= 1) return true;
  const baseType = nonFeral[0].type;
  return nonFeral.every((c) => c.type === baseType);
}

function areCatsCompatibleForCombo(
  existing: CardInstance[],
  candidate: CardInstance
): boolean {
  if (!isCatCard(candidate.type)) return false;
  if (existing.length === 0 || candidate.type === 'FeralCat') return true;
  for (const item of existing) {
    if (item.type !== 'FeralCat') {
      return item.type === candidate.type;
    }
  }
  return true;
}

class EK2WebClientApp {
  private readonly tableScene: TableScene3D;
  private readonly deckAndCards: DeckAndCards3D;
  private readonly vfxAudio: VfxAndAudio;
  private readonly ui: LobbyAndHudUI;

  private ws: WebSocket | null = null;
  private outboundQueue: ClientMessage[] = [];
  private reconnectTimer: number | null = null;
  private intentionalLeave = false;

  private activeRoomCode: string | null = null;
  private snapshot: RoomSnapshot | null = null;
  private selected2DComboIds = new Set<string>();
  private lastAppliedTheme: ThemeType = 'GameNight';
  private lastMusicMode: string = '';
  private lastShownSeeFutureKey = '';
  private audioUnlocked = false;

  public constructor(appRoot: HTMLElement) {
    appRoot.innerHTML = '';

    const sceneContainer = document.createElement('div');
    sceneContainer.id = 'scene-container';
    const uiContainer = document.createElement('div');
    uiContainer.id = 'ui-root';
    appRoot.append(sceneContainer, uiContainer);

    this.tableScene = new TableScene3D(sceneContainer);
    this.deckAndCards = new DeckAndCards3D(this.tableScene);
    this.vfxAudio = new VfxAndAudio(this.tableScene);

    this.ui = new LobbyAndHudUI(uiContainer, {
      onCreateRoom: (prefs, soloImmediate) => this.handleCreateRoom(prefs, soloImmediate),
      onJoinRoom: (roomCode, prefs) => this.handleJoinRoom(roomCode, prefs),
      onUpdateLobby: (patch) => this.send({ type: 'update_lobby', ...patch }),
      onStartMatch: () => this.send({ type: 'start_match' }),
      onReturnToLobby: () => this.send({ type: 'return_to_lobby' }),
      onLeaveToHome: () => this.leaveRoomToHome(),
      onToggleMusicMute: () => this.vfxAudio.toggleMusicMute(),
      onPreviewThemeLocal: (theme) => {
        this.lastAppliedTheme = theme;
        this.tableScene.setTheme(theme);
      },
      onSlamNope: () => this.send({ type: 'slam_nope' }),
      onPlayDefuse: () => this.send({ type: 'play_defuse' }),
      onInsertBomb: (insertIndex) => this.send({ type: 'insert_bomb', insertIndex }),
      onGiveFavorCard: (cardId) => this.send({ type: 'give_favor_card', cardId }),
      onSubmitAlterFuture: (orderedCardIds) =>
        this.send({ type: 'submit_alter_future', orderedCardIds }),
      onSendEmote: (emote) => this.send({ type: 'send_emote', emote }),
      onPlaySingleCardFrom2D: (card) => this.handlePlaySingleCardFrom3D(card),
      onToggle2DComboCard: (card) => this.handleToggle2DComboCard(card),
      onDrawCardClicked: () => this.handleDrawPileClicked(),
      onPlayComboClicked: () => this.handlePlaySelectedCombo(),
      onClearComboClicked: () => {
        this.clearAllComboSelections();
        this.ui.updateComboSelection([]);
        this.syncInspectedCardPill();
      },
      onPickStealRandomFallback: () => this.send({ type: 'pick_steal_slot', slotIndex: 0 }),
      onHandModeChanged: (use2DHand) => {
        this.clearAllComboSelections();
        this.syncHybridHandAndCameraMode(use2DHand);
      },
      onButtonSound: () => {
        this.unlockAudioIfNeeded();
        this.vfxAudio.playSfx('ButtonClick');
      },
    });

    this.deckAndCards.setCallbacks({
      onPlaySingleCard: (card) => this.handlePlaySingleCardFrom3D(card),
      onSelectionChanged: (selected) => {
        if (!this.ui.isUsing2DHand()) {
          this.ui.updateComboSelection(selected);
          this.syncInspectedCardPill();
        }
      },
      onDrawPileClicked: () => this.handleDrawPileClicked(),
    });

    this.bindFirstGestureAudioUnlock();
    window.addEventListener('resize', () => {
      this.syncHybridHandAndCameraMode(this.ui.isUsing2DHand());
    });

    this.tableScene.onFrame(() => {
      this.ui.tickTimers();
      this.syncInspectedCardPill();
    });
  }

  public async boot(): Promise<void> {
    const initialPrefs = this.ui.getPreferences();
    this.lastAppliedTheme = initialPrefs.theme;
    await this.tableScene.init();
    this.tableScene.setTheme(initialPrefs.theme);
    this.syncHybridHandAndCameraMode(this.ui.isUsing2DHand());
    this.connectSocket();
  }

  private syncHybridHandAndCameraMode(use2DHand: boolean): void {
    this.deckAndCards.setHand3DVisible(!use2DHand);
    this.tableScene.setMobileHybridLayout(use2DHand);
  }

  private getActiveSelectedComboCards(): CardInstance[] {
    if (!this.ui.isUsing2DHand()) {
      return this.deckAndCards.getSelectedComboCards();
    }
    if (!this.snapshot) return [];
    return this.snapshot.myHand.filter((c) => this.selected2DComboIds.has(c.id));
  }

  private clearAllComboSelections(): void {
    this.selected2DComboIds.clear();
    this.deckAndCards.clearComboSelection();
    this.ui.clearInspected2DCard();
  }

  private handleToggle2DComboCard(card: CardInstance): void {
    if (!this.snapshot) return;
    if (this.selected2DComboIds.has(card.id)) {
      this.selected2DComboIds.delete(card.id);
    } else {
      const current = this.getActiveSelectedComboCards();
      if (current.length >= 3 || !areCatsCompatibleForCombo(current, card)) {
        this.selected2DComboIds.clear();
      }
      this.selected2DComboIds.add(card.id);
    }
    this.ui.updateComboSelection(this.getActiveSelectedComboCards());
    this.syncInspectedCardPill();
  }

  private syncInspectedCardPill(): void {
    const snap = this.snapshot;
    if (!snap || snap.phase === 'Lobby' || snap.myHand.length === 0) {
      this.ui.setInspectedCard(null, false);
      return;
    }

    if (this.ui.isUsing2DHand()) {
      const inspected2D = this.ui.getInspected2DCard();
      if (inspected2D) {
        this.ui.setInspectedCard(inspected2D, true);
        return;
      }
      const combo2D = this.getActiveSelectedComboCards();
      if (combo2D.length > 0) {
        this.ui.setInspectedCard(combo2D[combo2D.length - 1], false);
        return;
      }
      this.ui.setInspectedCard(null, false);
      return;
    }

    const deckState = this.deckAndCards as unknown as {
      touchInspectedCardId?: string | null;
      hoveredCardId?: string | null;
    };
    const activeId =
      deckState.touchInspectedCardId || deckState.hoveredCardId || null;

    if (activeId) {
      const matched = snap.myHand.find((c) => c.id === activeId) ?? null;
      this.ui.setInspectedCard(matched, false);
      return;
    }

    const combo = this.deckAndCards.getSelectedComboCards();
    if (combo.length > 0) {
      this.ui.setInspectedCard(combo[combo.length - 1], false);
      return;
    }

    this.ui.setInspectedCard(null, false);
  }

  // ===========================================================================
  // AUDIO UNLOCK (iOS SAFARI & ANDROID CHROME)
  // ===========================================================================

  private bindFirstGestureAudioUnlock(): void {
    const unlock = () => {
      this.unlockAudioIfNeeded();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private unlockAudioIfNeeded(): void {
    this.vfxAudio.unlockAudio();
    if (!this.audioUnlocked) {
      this.audioUnlocked = true;
      this.syncBackgroundMusic();
    }
  }

  private syncBackgroundMusic(): void {
    if (!this.audioUnlocked) return;
    if (!this.snapshot || this.snapshot.phase === 'Lobby') {
      if (this.lastMusicMode !== 'menu') {
        this.lastMusicMode = 'menu';
        this.vfxAudio.playMenuMusic();
      }
    } else {
      const targetKey = `theme:${this.snapshot.theme}`;
      if (this.lastMusicMode !== targetKey) {
        this.lastMusicMode = targetKey;
        this.vfxAudio.playThemeMusic(this.snapshot.theme);
      }
    }
  }

  // ===========================================================================
  // WEBSOCKET CONNECTION & AUTO-RECONNECT
  // ===========================================================================

  private connectSocket(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.addEventListener('open', () => {
      this.ui.setConnectionStatus(true);

      if (this.outboundQueue.length > 0) {
        const queued = [...this.outboundQueue];
        this.outboundQueue = [];
        for (const msg of queued) {
          socket.send(JSON.stringify(msg));
        }
      } else if (this.activeRoomCode && !this.intentionalLeave) {
        const prefs = this.ui.getPreferences();
        socket.send(
          JSON.stringify({
            type: 'join_room',
            roomCode: this.activeRoomCode,
            playerToken: prefs.playerToken,
            name: prefs.name,
            avatarIndex: prefs.avatarIndex,
            armIndex: prefs.armIndex,
          } satisfies ClientMessage)
        );
      }
    });

    socket.addEventListener('message', (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const parsed = JSON.parse(ev.data) as ServerMessage;
        this.handleServerMessage(parsed);
      } catch {
        // ignore malformed packet
      }
    });

    socket.addEventListener('close', () => {
      this.ui.setConnectionStatus(false);
      if (this.ws === socket) {
        this.ws = null;
      }
      if (!this.intentionalLeave) {
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.connectSocket();
        }, 1200);
      }
    });

    socket.addEventListener('error', () => {
      // Close handler manages reconnect cleanly
    });
  }

  private send(msg: ClientMessage): void {
    this.intentionalLeave = false;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    this.outboundQueue.push(msg);
    this.connectSocket();
  }

  private handleCreateRoom(prefs: LobbyPreferences, soloImmediate: boolean): void {
    this.unlockAudioIfNeeded();
    this.send({
      type: 'create_room',
      playerToken: prefs.playerToken,
      name: prefs.name,
      avatarIndex: prefs.avatarIndex,
      armIndex: prefs.armIndex,
      theme: prefs.theme,
      deckMode: prefs.deckMode,
      fillWithBots: soloImmediate ? true : prefs.fillWithBots,
      soloImmediate,
    });
  }

  private handleJoinRoom(roomCode: string, prefs: LobbyPreferences): void {
    this.unlockAudioIfNeeded();
    this.send({
      type: 'join_room',
      roomCode: roomCode.trim().toUpperCase(),
      playerToken: prefs.playerToken,
      name: prefs.name,
      avatarIndex: prefs.avatarIndex,
      armIndex: prefs.armIndex,
    });
  }

  private leaveRoomToHome(): void {
    this.intentionalLeave = true;
    this.activeRoomCode = null;
    this.snapshot = null;
    this.vfxAudio.stopBombTick();
    this.tableScene.setCrisisCameraZoom(false);
    this.tableScene.setStealModeOnSeat(null, null);
    this.clearAllComboSelections();

    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    this.ui.renderHome();
    this.syncBackgroundMusic();

    window.setTimeout(() => {
      this.intentionalLeave = false;
      this.connectSocket();
    }, 150);
  }

  // ===========================================================================
  // SERVER SNAPSHOT & ANIMATION EVENT HANDLING
  // ===========================================================================

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'room_snapshot':
        this.applySnapshot(msg.snapshot);
        break;
      case 'anim_event':
        this.playAnimEvent(msg.event);
        break;
      case 'error_toast':
        this.vfxAudio.playSfx('Nope');
        this.ui.showToast(msg.message, true);
        break;
    }
  }

  private applySnapshot(snap: RoomSnapshot): void {
    const prevTurnSeat = this.snapshot?.currentTurnSeat;
    const prevPhase = this.snapshot?.phase;
    this.snapshot = snap;
    this.activeRoomCode = snap.roomCode;

    // Prune 2D combo selection against latest server hand
    const handIds = new Set(snap.myHand.map((c) => c.id));
    for (const cid of Array.from(this.selected2DComboIds)) {
      const card = snap.myHand.find((c) => c.id === cid);
      if (!handIds.has(cid) || !card || !this.canPlayCardNow(snap, card)) {
        this.selected2DComboIds.delete(cid);
      }
    }

    if (snap.phase === 'Lobby') {
      const targetUrl = `${window.location.pathname}?room=${snap.roomCode}`;
      if (window.location.search !== `?room=${snap.roomCode}`) {
        window.history.replaceState({}, '', targetUrl);
      }
    }

    if (snap.theme !== this.lastAppliedTheme) {
      this.lastAppliedTheme = snap.theme;
      this.tableScene.setTheme(snap.theme);
    }
    this.syncBackgroundMusic();

    if (snap.phase !== 'BombCrisis') {
      this.vfxAudio.stopBombTick();
      this.tableScene.setCrisisCameraZoom(false);
    }

    if (
      snap.phase === 'WaitingTurn' &&
      snap.currentTurnSeat === snap.mySeatIndex &&
      (prevTurnSeat !== snap.mySeatIndex || prevPhase === 'Lobby')
    ) {
      this.vfxAudio.playSfx('TurnStart');
    }

    if (snap.phase === 'GameOver' && prevPhase !== 'GameOver') {
      const didWin = snap.winnerSeat === snap.mySeatIndex;
      this.vfxAudio.playSfx(didWin ? 'Victory' : 'Defeat');
    }

    // Ensure hybrid 2D/3D mode stays applied on every snapshot
    this.syncHybridHandAndCameraMode(this.ui.isUsing2DHand());

    // Sync 3D Seats & Arms
    const mySeat = snap.seats[snap.mySeatIndex];
    const myArmIdx = mySeat?.armIndex ?? this.ui.getPreferences().armIndex;
    this.tableScene.syncSeats(
      snap.seats,
      snap.mySeatIndex,
      snap.phase === 'Lobby' ? -1 : snap.currentTurnSeat,
      myArmIdx
    );

    // Sync 3D Opponent Direct Card Steal Mode (2-Cat Combo)
    const isMyStealPick =
      snap.phase === 'StealPickSlot' &&
      snap.currentTurnSeat === snap.mySeatIndex &&
      snap.stealTargetSeat !== undefined;
    this.tableScene.setStealModeOnSeat(
      isMyStealPick ? (snap.stealTargetSeat ?? null) : null,
      isMyStealPick
        ? (slotIndex) => this.send({ type: 'pick_steal_slot', slotIndex })
        : null
    );

    const canDraw =
      snap.phase === 'WaitingTurn' &&
      snap.currentTurnSeat === snap.mySeatIndex &&
      Boolean(mySeat?.isAlive);

    // Sync 2D Lobby / Slim HUD / 2D Retina Hand Dock / Modals
    this.ui.syncSnapshot(
      snap,
      this.getActiveSelectedComboCards(),
      (card) => this.canPlayCardNow(snap, card),
      canDraw
    );

    this.deckAndCards.syncSnapshot(
      snap,
      (card) => this.canPlayCardNow(snap, card),
      canDraw
    );

    if (snap.seeFutureCards && snap.seeFutureCards.length > 0) {
      const stfKey = snap.seeFutureCards.map((c) => c.id).join(',');
      if (stfKey !== this.lastShownSeeFutureKey) {
        this.lastShownSeeFutureKey = stfKey;
        this.deckAndCards.showSeeTheFuture3D(snap.seeFutureCards, 4.2);
      }
    } else {
      this.lastShownSeeFutureKey = '';
    }

    this.syncInspectedCardPill();
  }

  private playAnimEvent(ev: GameAnimEvent): void {
    const mySeatIdx = this.snapshot?.mySeatIndex ?? 0;

    switch (ev.kind) {
      case 'draw': {
        this.tableScene.playSeatArmReach(
          ev.seatIndex,
          this.tableScene.drawPilePos,
          () => {
            this.vfxAudio.playSfx('CardDraw');
            this.deckAndCards.animateCardDraw(ev.seatIndex, mySeatIdx, ev.card);
          }
        );
        break;
      }

      case 'play': {
        this.tableScene.playSeatArmSlam(
          ev.seatIndex,
          this.tableScene.discardPilePos,
          () => {
            this.vfxAudio.playSfx(ev.sfx);
            for (const c of ev.cards) {
              this.deckAndCards.animateCardPlay(ev.seatIndex, mySeatIdx, c);
            }
            this.vfxAudio.playVfx(ev.vfx, this.tableScene.discardPilePos, ev.banner);
          }
        );
        break;
      }

      case 'nope': {
        const isOddNope = ev.nopeCount % 2 === 1;
        this.tableScene.playSeatArmSlam(
          ev.seatIndex,
          this.tableScene.discardPilePos,
          () => {
            this.vfxAudio.playSfx(isOddNope ? 'Nope' : 'Yup');
            this.deckAndCards.animateCardPlay(ev.seatIndex, mySeatIdx, ev.card);
            this.vfxAudio.playVfx(
              isOddNope ? 'Nope' : 'Yup',
              this.tableScene.discardPilePos,
              isOddNope ? 'KHÔNG!' : 'ĐƯỢC ĐẤY!'
            );
            this.tableScene.shakeCamera(0.34, 0.36);
          }
        );
        break;
      }

      case 'steal': {
        this.vfxAudio.playSfx(ev.success ? 'Steal' : 'Nope');
        if (ev.success) {
          this.vfxAudio.playVfx(
            'CatCombo',
            this.tableScene.discardPilePos,
            'CHÔM BÀI!'
          );
        } else {
          this.vfxAudio.spawnFloatingText(
            'HỤT RỒI!',
            this.tableScene.discardPilePos,
            '#ff9f43'
          );
        }
        break;
      }

      case 'shuffle': {
        this.vfxAudio.playSfx('Shuffle');
        this.deckAndCards.animateShuffle();
        this.vfxAudio.playVfx('Shuffle', this.tableScene.drawPilePos, 'XÀO BÀI!');
        break;
      }

      case 'reverse': {
        this.vfxAudio.playSfx('Reverse');
        this.deckAndCards.setTurnDirection(ev.direction, true);
        this.vfxAudio.playVfx('Reverse', this.tableScene.discardPilePos, 'ĐẢO CHIỀU!');
        break;
      }

      case 'bomb_drawn': {
        this.ui.noteBombVictim(ev.seatIndex);
        if (ev.savedByStreaking) {
          this.vfxAudio.playSfx('StreakingShield');
          this.vfxAudio.spawnFloatingText(
            'MÈO ÔM BOM CỨU MẠNG!',
            this.tableScene.getSeatWorldAnchor(ev.seatIndex),
            '#fa9e24'
          );
          break;
        }

        if (ev.isImploding && !ev.isFaceUp) {
          this.vfxAudio.playSfx('ImplodingFaceDown');
          this.tableScene.shakeCamera(0.42, 0.48);
          this.vfxAudio.spawnFloatingText(
            'MÈO SẬP HẦM LẬT NGỬA!',
            this.tableScene.drawPilePos,
            '#b82eff'
          );
          break;
        }

        this.vfxAudio.playSfx(ev.isImploding ? 'ImplodingFaceDown' : 'BombTick');
        this.vfxAudio.startBombTick();
        this.vfxAudio.playVfx('BombSparks', this.tableScene.drawPilePos);
        this.tableScene.shakeCamera(0.58, 0.65);
        this.tableScene.setCrisisCameraZoom(true);
        break;
      }

      case 'defused': {
        this.ui.noteBombVictim(ev.seatIndex);
        this.vfxAudio.stopBombTick();
        this.tableScene.setCrisisCameraZoom(false);
        this.tableScene.playSeatArmSlam(
          ev.seatIndex,
          this.tableScene.discardPilePos,
          () => {
            this.vfxAudio.playSfx('Defuse');
            this.deckAndCards.animateCardPlay(ev.seatIndex, mySeatIdx, ev.card);
            this.vfxAudio.playVfx(
              'DefuseHeal',
              this.tableScene.discardPilePos,
              'ĐÃ GỠ BOM!'
            );
          }
        );
        break;
      }

      case 'explode': {
        this.vfxAudio.stopBombTick();
        this.tableScene.setCrisisCameraZoom(false);
        this.vfxAudio.playSfx(ev.isImplosion ? 'ImplodingImplode' : 'BombExplode');
        const seatPos = this.tableScene.getSeatWorldAnchor(ev.seatIndex);
        this.vfxAudio.playExplosionAndGhost(seatPos, ev.isImplosion);
        this.tableScene.shakeCamera(0.78, 0.85);
        break;
      }

      case 'emote': {
        this.vfxAudio.playSfx('EmotePop');
        this.tableScene.showSeatEmote(ev.seatIndex, ev.emote);
        break;
      }
    }
  }

  // ===========================================================================
  // CARD PLAYABILITY & INTERACTIVE ROUTING
  // ===========================================================================

  private canPlayCardNow(snap: RoomSnapshot, card: CardInstance): boolean {
    const mySeat = snap.seats[snap.mySeatIndex];
    if (!mySeat || !mySeat.isAlive) return false;

    if (snap.phase === 'NopeWindow' && snap.pendingNope) {
      if (card.type !== 'Nope') return false;
      const isOdd = snap.pendingNope.nopeCount % 2 === 1;
      if (snap.pendingNope.actorSeat === snap.mySeatIndex && !isOdd) return false;
      return true;
    }

    if (snap.phase === 'BombCrisis' && snap.bombCrisis) {
      return (
        card.type === 'Defuse' &&
        snap.bombCrisis.victimSeat === snap.mySeatIndex &&
        snap.bombCrisis.canDefuse
      );
    }

    if (snap.phase === 'FavorPickGive' && snap.favorRequesterSeat !== snap.mySeatIndex) {
      return this.ui.isLocalPlayerFavorVictim(snap);
    }

    if (snap.phase !== 'WaitingTurn' || snap.currentTurnSeat !== snap.mySeatIndex) {
      return false;
    }

    switch (card.type) {
      case 'Defuse':
      case 'Nope':
      case 'ExplodingKitten':
      case 'ImplodingKitten':
      case 'StreakingKitten':
        return false;

      case 'Favor':
        return snap.seats.some(
          (s) => s.isAlive && s.seatIndex !== snap.mySeatIndex && s.cardCount > 0
        );

      case 'TargetedAttack':
        return snap.seats.some(
          (s) => s.isAlive && s.seatIndex !== snap.mySeatIndex
        );

      default: {
        if (isCatCard(card.type)) {
          const hasTargetWithCards = snap.seats.some(
            (s) => s.isAlive && s.seatIndex !== snap.mySeatIndex && s.cardCount > 0
          );
          if (!hasTargetWithCards) return false;
          return findPartnerForSingleCat(snap.myHand, card) !== null;
        }
        return true;
      }
    }
  }

  private handleDrawPileClicked(): void {
    this.unlockAudioIfNeeded();
    const snap = this.snapshot;
    if (!snap || snap.phase !== 'WaitingTurn') return;
    if (snap.currentTurnSeat !== snap.mySeatIndex) return;
    this.send({ type: 'draw_card' });
  }

  private handlePlaySingleCardFrom3D(card: CardInstance): void {
    this.unlockAudioIfNeeded();
    const snap = this.snapshot;
    if (!snap) return;

    if (snap.phase === 'NopeWindow') {
      if (card.type === 'Nope') {
        this.send({ type: 'slam_nope' });
      }
      return;
    }

    if (snap.phase === 'BombCrisis') {
      if (card.type === 'Defuse') {
        this.send({ type: 'play_defuse' });
      }
      return;
    }

    if (snap.phase === 'FavorPickGive') {
      this.send({ type: 'give_favor_card', cardId: card.id });
      return;
    }

    if (snap.phase !== 'WaitingTurn' || snap.currentTurnSeat !== snap.mySeatIndex) {
      return;
    }

    // If multiple Cat cards are currently combo-selected and user dragged/played one of them, play the combo!
    const selectedCombo = this.getActiveSelectedComboCards();
    if (
      selectedCombo.length >= 2 &&
      selectedCombo.some((c) => c.id === card.id) &&
      isValidCatComboSelection(selectedCombo)
    ) {
      this.handlePlaySelectedCombo();
      return;
    }

    if (isCatCard(card.type)) {
      const partner = findPartnerForSingleCat(snap.myHand, card);
      if (!partner) {
        this.ui.showToast(
          'Cần 2 lá Mèo giống nhau (hoặc ghép với Mèo Hoang) mới chôm bài được nhé!',
          true
        );
        return;
      }
      this.ui.promptTargetOpponent('Chọn đối thủ để chôm 1 lá bài', true, (targetSeat) => {
        this.clearAllComboSelections();
        this.send({
          type: 'play_card',
          cardIds: [card.id, partner.id],
          targetSeat,
        });
      });
      return;
    }

    if (card.type === 'Favor') {
      this.ui.promptTargetOpponent('Chọn đối thủ để Xin Xỏ 1 lá bài', true, (targetSeat) => {
        this.send({
          type: 'play_card',
          cardIds: [card.id],
          targetSeat,
        });
      });
      return;
    }

    if (card.type === 'TargetedAttack') {
      this.ui.promptTargetOpponent(
        'Chỉ Mặt Tấn Công (+2 lượt) vào ai?',
        false,
        (targetSeat) => {
          this.send({
            type: 'play_card',
            cardIds: [card.id],
            targetSeat,
          });
        }
      );
      return;
    }

    this.send({
      type: 'play_card',
      cardIds: [card.id],
    });
  }

  private handlePlaySelectedCombo(): void {
    this.unlockAudioIfNeeded();
    const snap = this.snapshot;
    if (!snap || snap.phase !== 'WaitingTurn' || snap.currentTurnSeat !== snap.mySeatIndex) {
      return;
    }

    const selected = this.getActiveSelectedComboCards();
    if (!isValidCatComboSelection(selected)) {
      this.ui.showToast(
        'Hãy chọn 2 hoặc 3 lá Mèo giống nhau (Mèo Hoang ghép được với mọi Mèo)!',
        true
      );
      return;
    }

    const comboIds = selected.map((c) => c.id);
    if (selected.length === 2) {
      this.ui.promptTargetOpponent('Chọn đối thủ để chôm bài 3D', true, (targetSeat) => {
        this.clearAllComboSelections();
        this.ui.updateComboSelection([]);
        this.send({
          type: 'play_card',
          cardIds: comboIds,
          targetSeat,
        });
      });
      return;
    }

    this.ui.promptTargetOpponent('Chọn đối thủ để đọc tên đòi bài', true, (targetSeat) => {
      this.ui.promptNamedCardType((namedCardType: CardType) => {
        this.clearAllComboSelections();
        this.ui.updateComboSelection([]);
        this.send({
          type: 'play_card',
          cardIds: comboIds,
          targetSeat,
          namedCardType,
        });
      });
    });
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  const app = new EK2WebClientApp(appRoot);
  void app.boot();
}
