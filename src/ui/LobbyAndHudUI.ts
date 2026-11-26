import {
  ALL_CARD_TYPES,
  ALL_DECK_MODES,
  ALL_EMOTES,
  ALL_THEMES,
  isCatCard,
  type CardInstance,
  type CardType,
  type DeckMode,
  type EmoteType,
  type PublicSeatInfo,
  type RoomSnapshot,
  type ThemeType,
} from '../shared/types';
import {
  ARM_LIST,
  AVATAR_LIST,
  CARD_META,
  EMOTE_MAP,
  getArmByIndex,
  getAvatarByIndex,
  getCardSpriteUrl,
} from '../shared/assetManifest';

export interface LobbyPreferences {
  playerToken: string;
  name: string;
  avatarIndex: number;
  armIndex: number;
  theme: ThemeType;
  deckMode: DeckMode;
  fillWithBots: boolean;
}

export interface LobbyAndHudCallbacks {
  onCreateRoom: (prefs: LobbyPreferences, soloImmediate: boolean) => void;
  onJoinRoom: (roomCode: string, prefs: LobbyPreferences) => void;
  onUpdateLobby: (patch: Partial<Omit<LobbyPreferences, 'playerToken'>>) => void;
  onStartMatch: () => void;
  onReturnToLobby: () => void;
  onLeaveToHome: () => void;
  onToggleMusicMute: () => boolean;
  onPreviewThemeLocal: (theme: ThemeType) => void;
  onSlamNope: () => void;
  onPlayDefuse: () => void;
  onInsertBomb: (insertIndex: number) => void;
  onGiveFavorCard: (cardId: string) => void;
  onSubmitAlterFuture: (orderedCardIds: string[]) => void;
  onSendEmote: (emote: EmoteType) => void;
  onPlaySingleCardFrom2D: (card: CardInstance) => void;
  onToggle2DComboCard: (card: CardInstance) => void;
  onDrawCardClicked: () => void;
  onPlayComboClicked: () => void;
  onClearComboClicked: () => void;
  onPickStealRandomFallback: () => void;
  onHandModeChanged: (use2DHand: boolean) => void;
  onButtonSound: () => void;
}

const SVG_FULLSCREEN_EXPAND = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;
const SVG_FULLSCREEN_EXIT = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`;

const THEME_LABELS: Record<ThemeType, string> = {
  GameNight: 'Đêm Hội Game',
  BeachDay: 'Bãi Biển Nắng',
  WinterHavoc: 'Bão Tuyết',
  KitchenChaos: 'Căn Bếp Hỗn Loạn',
  SeanceSession: 'Bàn Cầu Cơ',
};

const WAITING_THEME_SHORT_LABELS: Record<ThemeType, string> = {
  GameNight: 'Đêm Game',
  BeachDay: 'Bãi Biển',
  WinterHavoc: 'Bão Tuyết',
  KitchenChaos: 'Căn Bếp',
  SeanceSession: 'Cầu Cơ',
};

const WAITING_MODE_COMPACT: Record<DeckMode, { title: string; sub: string }> = {
  Classic: { title: 'Cổ Điển', sub: '14 lá cơ bản đấu trí' },
  Imploding: { title: 'Mèo Sập Hầm', sub: '+Sập Hầm, Đảo Chiều' },
  Streaking: { title: 'Mèo Ôm Bom', sub: '+Ôm Bom, Siêu Bỏ' },
  FullChaos: { title: 'Hỗn Loạn 23 Lá', sub: 'Trọn bộ đủ 23 loại lá' },
};

const SHORT_CARD_CHIP_LABELS: Record<CardType, string> = {
  ExplodingKitten: 'Mèo Nổ',
  Defuse: 'Gỡ Bom',
  Nope: 'Không!',
  Attack: 'Tấn Công',
  Skip: 'Bỏ Lượt',
  Favor: 'Xin Xỏ',
  Shuffle: 'Xào Bài',
  SeeTheFuture: 'Xem T.Lai',
  Tacocat: 'Mèo Taco',
  Cattermelon: 'Mèo Dưa',
  HairyPotatoCat: 'Mèo Khoai',
  BeardCat: 'Mèo Râu',
  RainbowRalphingCat: 'Mèo Vồng',
  FeralCat: 'Mèo Hoang',
  ImplodingKitten: 'Sập Hầm',
  Reverse: 'Đảo Chiều',
  DrawFromTheBottom: 'Rút Đáy',
  TargetedAttack: 'Chỉ Mặt',
  AlterTheFuture: 'Sửa T.Lai',
  StreakingKitten: 'Ôm Bom',
  SuperSkip: 'Siêu Bỏ',
  CatomicBomb: 'Bom H.Nhân',
  SwapTopAndBottom: 'Tráo Đuôi',
};

const MODE_LABELS: Record<DeckMode, { title: string; summary: string }> = {
  Classic: {
    title: 'Cổ Điển',
    summary: '14 loại lá gốc — đấu trí căng não chuẩn bài bàn',
  },
  Imploding: {
    title: 'Mèo Sập Hầm',
    summary: 'Thêm Mèo Sập Hầm lật ngửa, Đảo Chiều & Sửa Tương Lai',
  },
  Streaking: {
    title: 'Mèo Ôm Bom',
    summary: 'Giữ ngầm 1 Mèo Nổ trên tay, Bom Hạt Nhân & Siêu Bỏ Lượt',
  },
  FullChaos: {
    title: 'Hỗn Loạn Đủ 23 Lá',
    summary: 'Gom sạch toàn bộ 23 loại lá mở rộng cực cháy',
  },
};

const STORAGE_KEYS = {
  token: 'ek2_player_token',
  name: 'ek2_player_name',
  avatar: 'ek2_avatar_idx',
  arm: 'ek2_arm_idx',
  theme: 'ek2_theme',
  mode: 'ek2_deck_mode',
  bots: 'ek2_fill_bots',
  handMode: 'ek2_hand_mode_pref',
  cardHints: 'ek2_show_card_hints',
};

type HandModePref = 'auto' | '2d' | '3d';

function detectMobileOrCompactScreen(): boolean {
  try {
    const coarse =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    return coarse || window.innerHeight <= 560 || window.innerWidth <= 920;
  } catch {
    return false;
  }
}

function readOrCreateToken(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.token);
    if (existing && existing.length >= 8) return existing;
    const created =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'ek2_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(STORAGE_KEYS.token, created);
    return created;
  } catch {
    return 'ek2_' + Math.random().toString(36).slice(2);
  }
}

function copyTextSafe(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopyExecCommand(text));
  }
  return Promise.resolve(fallbackCopyExecCommand(text));
}

function fallbackCopyExecCommand(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export class LobbyAndHudUI {
  private readonly root: HTMLElement;
  private readonly cbs: LobbyAndHudCallbacks;

  private prefs: LobbyPreferences;
  private handModePref: HandModePref = 'auto';
  private use2DHand = false;
  private showCardHints = true;
  private hintFadeTimer: number | null = null;

  private snapshot: RoomSnapshot | null = null;
  private selectedCombo: CardInstance[] = [];
  private canPlayFn: (card: CardInstance) => boolean = () => false;
  private canDrawNow = false;

  private serverClockOffsetMs = 0;
  private lastBombVictimSeat = -1;
  private lastFavorTargetSeat = -1;
  private isMusicMuted = false;
  private isConnected = false;

  private lanBaseUrl: string | null = null;
  private prefilledRoomCode = '';
  private waitingQrOpen = false;

  // Persistent Slim Top HUD DOM references
  private hudTopEl!: HTMLElement;
  private deckCompactTextEl!: HTMLElement;
  private riskChipEl!: HTMLElement;
  private turnBannerEl!: HTMLElement;
  private turnHeadlineTextEl!: HTMLElement;
  private turnsBadgeEl!: HTMLElement;
  private dirBadgeEl!: HTMLElement;
  private turnTimerChipEl!: HTMLElement;
  private turnProgressTrackEl!: HTMLElement;
  private turnProgressFillEl!: HTMLElement;
  private fullscreenBtnEl!: HTMLButtonElement;
  private quickMenuBtnEl!: HTMLButtonElement;
  private quickPopoverEl!: HTMLElement;

  // Urgent center bars & vignette (Nope moved to non-blocking bottom-right pill!)
  private crisisVignetteEl!: HTMLElement;
  private nopeFloatingBtnEl!: HTMLButtonElement;
  private nopeFloatingFillEl!: HTMLElement;
  private nopeFloatingLabelEl!: HTMLElement;

  private crisisCardEl!: HTMLElement;
  private crisisTitleEl!: HTMLElement;
  private crisisTimerEl!: HTMLElement;
  private crisisFillEl!: HTMLElement;
  private defuseBtnEl!: HTMLButtonElement;

  private stfRibbonEl!: HTMLElement;
  private stfCardsRowEl!: HTMLElement;
  private lastStfKey = '';

  // Whisper-light Vietnamese Micro Hint Pill above hand
  private cardInfoPillEl!: HTMLElement;
  private cardInfoTitleEl!: HTMLElement;
  private cardInfoDescEl!: HTMLElement;
  private lastInspectedCardKey = '';

  // Bottom docks + 2D Retina Hand Dock
  private hudBottomEl!: HTMLElement;
  private myAvatarImgEl!: HTMLImageElement;
  private myAvatarNameEl!: HTMLElement;
  private myShieldTagEl!: HTMLElement;
  private emoteTrayEl!: HTMLElement;

  private mobileHandDockEl!: HTMLElement;
  private hand2DScrollEl!: HTMLElement;
  private inspected2DCardId: string | null = null;
  private lastHand2DSignature = '';

  private comboDockEl!: HTMLElement;
  private lastComboSignature = '';

  // Modal layer
  private modalBackdropEl!: HTMLElement;
  private modalSheetEl!: HTMLElement;
  private activeModalKey = '';

  // Local pre-play modal state
  private customModalRender: (() => void) | null = null;
  private alterOrderedCards: CardInstance[] = [];
  private alterSelectedIdx: number | null = null;

  // Toast container
  private toastStackEl!: HTMLElement;

  public constructor(uiRoot: HTMLElement, callbacks: LobbyAndHudCallbacks) {
    this.root = uiRoot;
    this.cbs = callbacks;
    this.prefs = this.loadInitialPreferences();
    this.handModePref = this.loadHandModePref();
    this.showCardHints = this.loadShowCardHintsPref();
    this.use2DHand = this.computeEffective2DHand();
    this.prefilledRoomCode = this.extractUrlRoomCode();

    this.buildPersistentDom();
    this.bindViewportAndFullscreenListeners();
    void this.fetchLanInfo();
    this.renderHome();
  }

  public getPreferences(): LobbyPreferences {
    return { ...this.prefs };
  }

  public isUsing2DHand(): boolean {
    return this.use2DHand;
  }

  public getInspected2DCard(): CardInstance | null {
    if (!this.use2DHand || !this.inspected2DCardId || !this.snapshot) return null;
    return this.snapshot.myHand.find((c) => c.id === this.inspected2DCardId) ?? null;
  }

  public clearInspected2DCard(): void {
    if (this.inspected2DCardId !== null) {
      this.inspected2DCardId = null;
      this.refresh2DHandClasses();
    }
  }

  public setMusicMuted(muted: boolean): void {
    this.isMusicMuted = muted;
    this.rebuildQuickPopover();
  }

  public setConnectionStatus(connected: boolean): void {
    this.isConnected = connected;
  }

  public noteBombVictim(seatIndex: number): void {
    this.lastBombVictimSeat = seatIndex;
  }

  public setInspectedCard(card: CardInstance | null, _showQuickPlayBtn = false): void {
    if (!this.showCardHints || !this.snapshot || this.snapshot.phase === 'Lobby' || !card) {
      if (this.hintFadeTimer !== null) {
        window.clearTimeout(this.hintFadeTimer);
        this.hintFadeTimer = null;
      }
      if (this.lastInspectedCardKey !== '') {
        this.lastInspectedCardKey = '';
        this.cardInfoPillEl.classList.remove('is-faded');
        this.cardInfoPillEl.classList.add('ek-hidden');
      }
      return;
    }

    const key = `${card.id}:${card.type}:${this.use2DHand ? '2d' : '3d'}`;
    if (key === this.lastInspectedCardKey) return;
    this.lastInspectedCardKey = key;

    const meta = CARD_META[card.type];
    this.cardInfoTitleEl.textContent = meta ? meta.title : card.type;
    this.cardInfoDescEl.textContent = meta ? meta.subtitle : '';
    this.cardInfoPillEl.classList.toggle('has-2d-dock', this.use2DHand);
    this.cardInfoPillEl.classList.remove('is-faded', 'ek-hidden');

    if (this.hintFadeTimer !== null) {
      window.clearTimeout(this.hintFadeTimer);
    }
    this.hintFadeTimer = window.setTimeout(() => {
      this.cardInfoPillEl.classList.add('is-faded');
      this.hintFadeTimer = null;
    }, 2400);
  }

  public isLocalPlayerFavorVictim(snap: RoomSnapshot): boolean {
    if (
      snap.phase !== 'FavorPickGive' ||
      snap.favorRequesterSeat === undefined ||
      snap.favorRequesterSeat === snap.mySeatIndex
    ) {
      return false;
    }
    const mySeat = snap.seats[snap.mySeatIndex];
    if (!mySeat || !mySeat.isAlive) return false;

    if (this.lastFavorTargetSeat === snap.mySeatIndex) return true;

    const aliveNonRequesterCount = snap.seats.filter(
      (s) => s.isAlive && s.seatIndex !== snap.favorRequesterSeat
    ).length;
    if (aliveNonRequesterCount === 1) return true;

    return (
      snap.statusMessage.startsWith(mySeat.name + ':') ||
      snap.statusMessage.includes(mySeat.name)
    );
  }

  public renderHome(): void {
    this.snapshot = null;
    this.selectedCombo = [];
    this.waitingQrOpen = false;
    this.inspected2DCardId = null;
    this.lastHand2DSignature = '';
    this.lastBombVictimSeat = -1;
    this.lastFavorTargetSeat = -1;
    this.customModalRender = null;
    this.hudTopEl.classList.add('ek-hidden');
    this.hudBottomEl.classList.add('ek-hidden');
    this.quickPopoverEl.classList.add('ek-hidden');
    this.nopeFloatingBtnEl.classList.add('ek-hidden');
    this.crisisCardEl.classList.add('ek-hidden');
    this.crisisVignetteEl.classList.add('ek-hidden');
    this.stfRibbonEl.classList.add('ek-hidden');
    this.cardInfoPillEl.classList.add('ek-hidden');
    this.lastInspectedCardKey = '';
    this.activeModalKey = '';
    this.renderHomeSheet();
  }

  public syncSnapshot(
    snapshot: RoomSnapshot,
    selectedComboCards: CardInstance[],
    canPlayCard?: (card: CardInstance) => boolean,
    canDraw?: boolean
  ): void {
    this.snapshot = snapshot;
    this.selectedCombo = selectedComboCards;
    if (canPlayCard) this.canPlayFn = canPlayCard;
    if (typeof canDraw === 'boolean') this.canDrawNow = canDraw;
    this.serverClockOffsetMs = snapshot.serverNowMs - Date.now();

    if (snapshot.bombCrisis) {
      this.lastBombVictimSeat = snapshot.bombCrisis.victimSeat;
    } else if (snapshot.phase === 'WaitingTurn' || snapshot.phase === 'Lobby') {
      this.lastBombVictimSeat = -1;
    }

    if (
      snapshot.phase === 'NopeWindow' &&
      snapshot.pendingNope?.primaryCardType === 'Favor' &&
      snapshot.pendingNope.targetSeat !== undefined
    ) {
      this.lastFavorTargetSeat = snapshot.pendingNope.targetSeat;
    } else if (snapshot.phase !== 'FavorPickGive' && snapshot.phase !== 'NopeWindow') {
      this.lastFavorTargetSeat = -1;
    }

    if (
      this.inspected2DCardId &&
      !snapshot.myHand.some((c) => c.id === this.inspected2DCardId)
    ) {
      this.inspected2DCardId = null;
    }

    if (snapshot.phase === 'Lobby') {
      this.customModalRender = null;
      this.hudTopEl.classList.add('ek-hidden');
      this.hudBottomEl.classList.add('ek-hidden');
      this.quickPopoverEl.classList.add('ek-hidden');
      this.nopeFloatingBtnEl.classList.add('ek-hidden');
      this.crisisCardEl.classList.add('ek-hidden');
      this.crisisVignetteEl.classList.add('ek-hidden');
      this.stfRibbonEl.classList.add('ek-hidden');
      this.cardInfoPillEl.classList.add('ek-hidden');
      this.lastInspectedCardKey = '';
      this.renderWaitingRoomIfChanged(snapshot);
      return;
    }

    // Active match HUD
    this.waitingQrOpen = false;
    this.hudTopEl.classList.remove('ek-hidden');
    this.hudBottomEl.classList.remove('ek-hidden');
    this.updateTopAndBottomHud(snapshot);
    this.render2DHandDock(snapshot);
    this.updateInterruptAndPreviewPanels(snapshot);
    this.updateComboSelection(selectedComboCards);
    this.syncMatchPhaseModals(snapshot);
  }

  public updateComboSelection(selectedComboCards: CardInstance[]): void {
    this.selectedCombo = selectedComboCards;
    this.refresh2DHandClasses();

    const snap = this.snapshot;
    if (!snap || snap.phase === 'Lobby') {
      this.comboDockEl.innerHTML = '';
      this.lastComboSignature = '';
      return;
    }

    const isMyStealPick =
      snap.phase === 'StealPickSlot' && snap.currentTurnSeat === snap.mySeatIndex;
    const showQuickDraw = this.use2DHand && this.canDrawNow && !isMyStealPick;
    const liftedSinglePlayable =
      this.use2DHand && !isMyStealPick ? this.getInspected2DCard() : null;
    const showSinglePlayCta = Boolean(
      liftedSinglePlayable &&
        this.canPlayFn(liftedSinglePlayable) &&
        !(isCatCard(liftedSinglePlayable.type) && snap.phase !== 'FavorPickGive')
    );

    const sig = `${snap.phase}|${isMyStealPick}|${showQuickDraw}|${showSinglePlayCta ? liftedSinglePlayable?.id : ''}|${selectedComboCards.map((c) => c.id).join(',')}`;
    if (sig === this.lastComboSignature) return;
    this.lastComboSignature = sig;

    this.comboDockEl.innerHTML = '';

    if (isMyStealPick) {
      const randBtn = document.createElement('button');
      randBtn.type = 'button';
      randBtn.className = 'ek-btn ek-btn-amber ek-btn-sm';
      randBtn.textContent = '🎲 Bốc ngẫu nhiên';
      randBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onPickStealRandomFallback();
      });
      this.comboDockEl.appendChild(randBtn);
      return;
    }

    if (showSinglePlayCta && liftedSinglePlayable) {
      const targetCard = liftedSinglePlayable;
      const playSingleBtn = document.createElement('button');
      playSingleBtn.type = 'button';
      playSingleBtn.className = 'ek-btn ek-btn-amber ek-btn-sm';
      playSingleBtn.textContent = '⚡ Đánh bài';
      playSingleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cbs.onButtonSound();
        this.inspected2DCardId = null;
        this.refresh2DHandClasses();
        this.updateComboSelection(this.selectedCombo);
        this.cbs.onPlaySingleCardFrom2D(targetCard);
      });
      this.comboDockEl.appendChild(playSingleBtn);
    }

    if (
      snap.phase === 'WaitingTurn' &&
      snap.currentTurnSeat === snap.mySeatIndex &&
      selectedComboCards.length >= 2
    ) {
      const row = document.createElement('div');
      row.className = 'ek-combo-row';

      const count = selectedComboCards.length >= 3 ? 3 : 2;
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'ek-btn ek-btn-amber ek-btn-sm';
      playBtn.textContent =
        count === 3 ? '⚡ Đánh Combo 3' : '🐾 Đánh Combo 2';
      playBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onPlayComboClicked();
      });

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'ek-btn ek-btn-dark ek-btn-sm';
      clearBtn.textContent = '✕';
      clearBtn.title = 'Bỏ chọn Combo';
      clearBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onClearComboClicked();
      });

      row.append(playBtn, clearBtn);
      this.comboDockEl.appendChild(row);
    }

    if (showQuickDraw) {
      const drawBtn = document.createElement('button');
      drawBtn.type = 'button';
      drawBtn.className = 'ek-btn ek-btn-emerald ek-btn-sm';
      drawBtn.textContent = '🎴 Rút bài';
      drawBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onDrawCardClicked();
      });
      this.comboDockEl.appendChild(drawBtn);
    }
  }

  public promptTargetOpponent(
    title: string,
    requireCards: boolean,
    onPicked: (targetSeat: number) => void
  ): void {
    const snap = this.snapshot;
    if (!snap) return;

    const candidates = snap.seats.filter(
      (s) =>
        s.isAlive &&
        s.seatIndex !== snap.mySeatIndex &&
        (!requireCards || s.cardCount > 0)
    );

    if (candidates.length === 0) {
      this.showToast(
        requireCards
          ? 'Hiện không có đối thủ nào còn bài trên tay để nhắm tới!'
          : 'Không tìm thấy đối thủ hợp lệ.',
        true
      );
      return;
    }

    if (candidates.length === 1) {
      onPicked(candidates[0].seatIndex);
      return;
    }

    this.customModalRender = () => {
      this.activeModalKey = 'custom:target';
      this.modalBackdropEl.classList.remove('ek-hidden');
      this.modalSheetEl.className = 'ek-sheet ek-sheet-narrow';
      this.modalSheetEl.innerHTML = '';

      const header = this.createSheetHeader(
        title,
        'Chạm chọn 1 người chơi đang ngồi quanh bàn',
        () => {
          this.closeCustomModal();
        }
      );

      const grid = document.createElement('div');
      grid.className = 'ek-target-grid';

      for (const seat of candidates) {
        const avatar = getAvatarByIndex(seat.avatarIndex);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ek-target-btn';
        btn.innerHTML = `
          <img src="${avatar.url}" alt="${this.escapeHtml(seat.name)}" />
          <div class="ek-seat-name">${this.escapeHtml(seat.name)}</div>
          <div class="ek-seat-role">${seat.cardCount} lá trên tay</div>
        `;
        btn.addEventListener('click', () => {
          this.cbs.onButtonSound();
          this.closeCustomModal();
          onPicked(seat.seatIndex);
        });
        grid.appendChild(btn);
      }

      this.modalSheetEl.append(header, grid);
    };

    this.customModalRender();
  }

  public promptNamedCardType(onPicked: (cardType: CardType) => void): void {
    const stealableTypes = ALL_CARD_TYPES.filter(
      (t) => t !== 'ExplodingKitten' && t !== 'ImplodingKitten'
    );

    this.customModalRender = () => {
      this.activeModalKey = 'custom:named_card';
      this.modalBackdropEl.classList.remove('ek-hidden');
      this.modalSheetEl.className = 'ek-sheet';
      this.modalSheetEl.innerHTML = '';

      const header = this.createSheetHeader(
        'Đọc Tên Chôm Bài (Combo 3 Lá)',
        'Chỉ điểm đúng tên lá bài — nếu đối thủ có trên tay, họ buộc phải dâng ngay!',
        () => this.closeCustomModal()
      );

      const grid = document.createElement('div');
      grid.className = 'ek-card-picker-grid';

      for (const cType of stealableTypes) {
        const meta = CARD_META[cType];
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'ek-card-tile';
        tile.innerHTML = `
          <img src="${getCardSpriteUrl(cType, 0)}" alt="${this.escapeHtml(meta.title)}" loading="lazy" />
          <span>${this.escapeHtml(meta.title)}</span>
        `;
        tile.addEventListener('click', () => {
          this.cbs.onButtonSound();
          this.closeCustomModal();
          onPicked(cType);
        });
        grid.appendChild(tile);
      }

      this.modalSheetEl.append(header, grid);
    };

    this.customModalRender();
  }

  public showToast(message: string, isError = false): void {
    const item = document.createElement('div');
    item.className = isError ? 'ek-toast is-error' : 'ek-toast';
    item.textContent = message;
    this.toastStackEl.appendChild(item);

    window.setTimeout(() => {
      if (item.parentElement) {
        item.parentElement.removeChild(item);
      }
    }, 3400);
  }

  public tickTimers(): void {
    const snap = this.snapshot;
    if (!snap || snap.phase === 'Lobby') return;

    const estServerNow = Date.now() + this.serverClockOffsetMs;

    if (snap.phase === 'NopeWindow' && snap.pendingNope) {
      const p = snap.pendingNope;
      const remMs = Math.max(0, p.expiresAtMs - estServerNow);
      const totalMs = Math.max(500, p.durationMs);
      const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
      const secStr = `${(remMs / 1000).toFixed(1)}s`;

      this.turnTimerChipEl.textContent = secStr;
      this.turnProgressFillEl.style.width = `${pct.toFixed(1)}%`;

      if (!this.nopeFloatingBtnEl.classList.contains('ek-hidden')) {
        const isOddNope = p.nopeCount % 2 === 1;
        this.nopeFloatingFillEl.style.width = `${pct.toFixed(1)}%`;
        this.nopeFloatingLabelEl.textContent = isOddNope
          ? `⚡ ĐẬP ĐƯỢC ĐẤY! (${secStr})`
          : `🛑 ĐẬP KHÔNG! (${secStr})`;
      }
    }

    if (snap.phase === 'BombCrisis' && snap.bombCrisis) {
      const remMs = Math.max(0, snap.bombCrisis.expiresAtMs - estServerNow);
      const totalMs = Math.max(500, snap.bombCrisis.durationMs);
      const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
      this.crisisTimerEl.textContent = `${(remMs / 1000).toFixed(1)}s`;
      this.crisisFillEl.style.width = `${pct.toFixed(1)}%`;
    }
  }

  // ===========================================================================
  // VIEWPORT, FULLSCREEN & HAND MODE MANAGEMENT
  // ===========================================================================

  private bindViewportAndFullscreenListeners(): void {
    const syncFsState = () => {
      const docAny = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
      this.fullscreenBtnEl.classList.toggle('is-active', active);
      this.fullscreenBtnEl.innerHTML = active
        ? SVG_FULLSCREEN_EXIT
        : SVG_FULLSCREEN_EXPAND;
    };

    document.addEventListener('fullscreenchange', syncFsState);
    document.addEventListener('webkitfullscreenchange', syncFsState);

    window.addEventListener('resize', () => {
      if (this.handModePref === 'auto') {
        const next2D = this.computeEffective2DHand();
        if (next2D !== this.use2DHand) {
          this.applyHandMode(next2D);
        }
      }
    });
  }

  private toggleFullscreen(): void {
    const docAny = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootAny = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    const isFs = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
    if (isFs) {
      if (typeof document.exitFullscreen === 'function') {
        void document.exitFullscreen().catch(() => {});
      } else if (typeof docAny.webkitExitFullscreen === 'function') {
        docAny.webkitExitFullscreen();
      }
      return;
    }

    const req = rootAny.requestFullscreen ?? rootAny.webkitRequestFullscreen;
    if (typeof req !== 'function') {
      this.showToast(
        'Trên iPhone: bấm Chia sẻ -> Thêm vào MH chính để mở Full màn hình!'
      );
      return;
    }

    try {
      const res = req.call(rootAny);
      const tryLockLandscape = () => {
        try {
          const ori = screen.orientation as ScreenOrientation & {
            lock?: (mode: string) => Promise<void>;
          };
          if (ori && typeof ori.lock === 'function') {
            void ori.lock('landscape').catch(() => {});
          }
        } catch {
          // orientation lock is optional
        }
      };

      if (res && typeof (res as Promise<void>).then === 'function') {
        (res as Promise<void>)
          .then(tryLockLandscape)
          .catch(() => {
            this.showToast(
              'Trên iPhone: bấm Chia sẻ -> Thêm vào MH chính để mở Full màn hình!'
            );
          });
      } else {
        tryLockLandscape();
      }
    } catch {
      this.showToast(
        'Trên iPhone: bấm Chia sẻ -> Thêm vào MH chính để mở Full màn hình!'
      );
    }
  }

  private setHandModePreference(pref: HandModePref): void {
    this.handModePref = pref;
    try {
      localStorage.setItem(STORAGE_KEYS.handMode, pref);
    } catch {
      // ignore storage error
    }
    this.applyHandMode(this.computeEffective2DHand());
  }

  private applyHandMode(nextUse2D: boolean): void {
    this.use2DHand = nextUse2D;
    this.inspected2DCardId = null;
    this.lastHand2DSignature = '';
    this.lastComboSignature = '';
    this.lastInspectedCardKey = '';
    this.cbs.onHandModeChanged(this.use2DHand);
    this.rebuildQuickPopover();
    if (this.snapshot && this.snapshot.phase !== 'Lobby') {
      this.render2DHandDock(this.snapshot);
      this.updateComboSelection(this.selectedCombo);
    }
  }

  private computeEffective2DHand(): boolean {
    if (this.handModePref === '2d') return true;
    if (this.handModePref === '3d') return false;
    return detectMobileOrCompactScreen();
  }

  private loadHandModePref(): HandModePref {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.handMode);
      if (saved === '2d' || saved === '3d' || saved === 'auto') return saved;
    } catch {
      // ignore
    }
    return 'auto';
  }

  private loadShowCardHintsPref(): boolean {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.cardHints);
      if (saved === '0') return false;
    } catch {
      // ignore
    }
    return true;
  }

  // ===========================================================================
  // DOM CONSTRUCTION
  // ===========================================================================

  private buildPersistentDom(): void {
    this.root.innerHTML = '';

    // Pulsing crisis vignette
    this.crisisVignetteEl = document.createElement('div');
    this.crisisVignetteEl.className = 'ek-crisis-vignette ek-hidden';
    document.body.appendChild(this.crisisVignetteEl);

    // 1. Slim Non-Overlapping 3-Column Top HUD Bar
    this.hudTopEl = document.createElement('header');
    this.hudTopEl.className = 'ek-hud-top ek-hidden';

    const deckPill = document.createElement('div');
    deckPill.className = 'ek-hud-pill ek-deck-pill';
    deckPill.innerHTML = `
      <span class="ek-deck-compact-text" data-ref="deckCompact">🎴 28 • 💣 3</span>
      <span class="ek-risk-chip" data-ref="riskChip" data-level="safe">11%</span>
    `;
    this.deckCompactTextEl = deckPill.querySelector('[data-ref="deckCompact"]')!;
    this.riskChipEl = deckPill.querySelector('[data-ref="riskChip"]')!;

    this.turnBannerEl = document.createElement('div');
    this.turnBannerEl.className = 'ek-hud-pill ek-turn-banner';
    this.turnBannerEl.innerHTML = `
      <span class="ek-turn-text" data-ref="turnTitle">⏳ Đang chờ lượt</span>
      <span class="ek-turns-badge ek-hidden" data-ref="turnsBadge">2 lượt</span>
      <span class="ek-turn-timer-chip ek-hidden" data-ref="turnTimer">3.5s</span>
      <span class="ek-dir-badge" data-ref="dirBadge">↻</span>
      <div class="ek-turn-progress-track ek-hidden" data-ref="turnProgTrack">
        <div class="ek-turn-progress-fill" data-ref="turnProgFill"></div>
      </div>
    `;
    this.turnHeadlineTextEl = this.turnBannerEl.querySelector('[data-ref="turnTitle"]')!;
    this.turnsBadgeEl = this.turnBannerEl.querySelector('[data-ref="turnsBadge"]')!;
    this.turnTimerChipEl = this.turnBannerEl.querySelector('[data-ref="turnTimer"]')!;
    this.dirBadgeEl = this.turnBannerEl.querySelector('[data-ref="dirBadge"]')!;
    this.turnProgressTrackEl = this.turnBannerEl.querySelector('[data-ref="turnProgTrack"]')!;
    this.turnProgressFillEl = this.turnBannerEl.querySelector('[data-ref="turnProgFill"]')!;

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'ek-hud-actions ek-interactive';

    this.fullscreenBtnEl = document.createElement('button');
    this.fullscreenBtnEl.type = 'button';
    this.fullscreenBtnEl.className = 'ek-icon-btn';
    this.fullscreenBtnEl.title = 'Toàn màn hình';
    this.fullscreenBtnEl.setAttribute('aria-label', 'Toàn màn hình');
    this.fullscreenBtnEl.innerHTML = SVG_FULLSCREEN_EXPAND;
    this.fullscreenBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cbs.onButtonSound();
      this.toggleFullscreen();
    });

    this.quickMenuBtnEl = document.createElement('button');
    this.quickMenuBtnEl.type = 'button';
    this.quickMenuBtnEl.className = 'ek-icon-btn';
    this.quickMenuBtnEl.title = 'Menu nhanh';
    this.quickMenuBtnEl.setAttribute('aria-label', 'Menu nhanh');
    this.quickMenuBtnEl.textContent = '⚙️';
    this.quickMenuBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cbs.onButtonSound();
      this.rebuildQuickPopover();
      this.quickPopoverEl.classList.toggle('ek-hidden');
    });

    this.quickPopoverEl = document.createElement('div');
    this.quickPopoverEl.className = 'ek-quick-popover ek-hidden';
    this.rebuildQuickPopover();

    actionsWrap.append(
      this.fullscreenBtnEl,
      this.quickMenuBtnEl,
      this.quickPopoverEl
    );
    this.hudTopEl.append(deckPill, this.turnBannerEl, actionsWrap);

    // Close popovers & lower 2D inspected card when tapping outside
    window.addEventListener('pointerdown', (e) => {
      const target = e.target as Node | null;
      if (
        target &&
        !this.quickPopoverEl.contains(target) &&
        target !== this.quickMenuBtnEl
      ) {
        this.quickPopoverEl.classList.add('ek-hidden');
      }
      if (
        target &&
        !this.emoteTrayEl.contains(target) &&
        !this.emoteTrayEl.parentElement?.contains(target)
      ) {
        this.emoteTrayEl.classList.add('ek-hidden');
      }
      if (
        this.inspected2DCardId &&
        target &&
        !this.mobileHandDockEl.contains(target) &&
        !this.comboDockEl.contains(target)
      ) {
        this.inspected2DCardId = null;
        this.refresh2DHandClasses();
        this.updateComboSelection(this.selectedCombo);
      }
    });

    // 2. Center Urgent Stack (Bomb Crisis Bar & See The Future Ribbon ONLY — Nope is non-blocking!)
    const centerStack = document.createElement('div');
    centerStack.className = 'ek-center-stack';

    this.crisisCardEl = document.createElement('div');
    this.crisisCardEl.className = 'ek-interrupt-card is-crisis ek-hidden';
    this.crisisCardEl.innerHTML = `
      <div class="ek-interrupt-top">
        <div class="ek-interrupt-title" data-ref="crisisTitle">DÍNH MÈO NỔ! TUNG GỠ BOM NGAY!</div>
        <div class="ek-interrupt-timer" data-ref="crisisTimer">5.0s</div>
      </div>
      <div class="ek-progress-track">
        <div class="ek-progress-fill" data-ref="crisisFill"></div>
      </div>
      <button type="button" class="ek-btn ek-btn-emerald ek-btn-lg" data-ref="defuseBtn">🧨 TUNG GỠ BOM NGAY!</button>
    `;
    this.crisisTitleEl = this.crisisCardEl.querySelector('[data-ref="crisisTitle"]')!;
    this.crisisTimerEl = this.crisisCardEl.querySelector('[data-ref="crisisTimer"]')!;
    this.crisisFillEl = this.crisisCardEl.querySelector('[data-ref="crisisFill"]')!;
    this.defuseBtnEl = this.crisisCardEl.querySelector('[data-ref="defuseBtn"]')!;
    this.defuseBtnEl.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.cbs.onPlayDefuse();
    });

    this.stfRibbonEl = document.createElement('div');
    this.stfRibbonEl.className = 'ek-stf-ribbon ek-hidden';
    this.stfRibbonEl.innerHTML = `
      <div class="ek-stf-title">🔮 Xem Tương Lai — 3 lá đầu cọc bài</div>
      <div class="ek-stf-cards" data-ref="stfCards"></div>
    `;
    this.stfCardsRowEl = this.stfRibbonEl.querySelector('[data-ref="stfCards"]')!;

    centerStack.append(this.crisisCardEl, this.stfRibbonEl);

    // 2.5 Whisper-Light Vietnamese Micro Hint Pill (never blocks pointer, auto-fades after 2.4s)
    this.cardInfoPillEl = document.createElement('div');
    this.cardInfoPillEl.className = 'ek-card-info-pill ek-hidden';
    this.cardInfoPillEl.innerHTML = `
      <span class="ek-card-info-title" data-ref="cardInfoTitle"></span><span class="ek-card-info-sep">—</span><span class="ek-card-info-desc" data-ref="cardInfoDesc"></span>
    `;
    this.cardInfoTitleEl = this.cardInfoPillEl.querySelector('[data-ref="cardInfoTitle"]')!;
    this.cardInfoDescEl = this.cardInfoPillEl.querySelector('[data-ref="cardInfoDesc"]')!;

    // 3. Bottom HUD Row: [Left: Compact Emote] [Center: 2D Retina Hand Dock] [Right: Combo / Draw Dock]
    this.hudBottomEl = document.createElement('footer');
    this.hudBottomEl.className = 'ek-hud-bottom ek-hidden';

    const emoteDock = document.createElement('div');
    emoteDock.className = 'ek-emote-dock';

    const avatarPill = document.createElement('button');
    avatarPill.type = 'button';
    avatarPill.className = 'ek-avatar-pill';
    avatarPill.title = 'Thả biểu cảm';
    avatarPill.innerHTML = `
      <img data-ref="myAvatarImg" src="${getAvatarByIndex(0).url}" alt="Avatar" />
      <span class="ek-avatar-emote-badge">😺</span>
      <span class="ek-avatar-label" data-ref="myAvatarName">Cảm xúc</span>
    `;
    this.myAvatarImgEl = avatarPill.querySelector('[data-ref="myAvatarImg"]')!;
    this.myAvatarNameEl = avatarPill.querySelector('[data-ref="myAvatarName"]')!;

    this.myShieldTagEl = document.createElement('span');
    this.myShieldTagEl.className = 'ek-shield-tag ek-hidden';
    this.myShieldTagEl.textContent = '🛡️ Ôm Bom';

    this.emoteTrayEl = document.createElement('div');
    this.emoteTrayEl.className = 'ek-emote-tray ek-hidden';

    for (const emote of ALL_EMOTES) {
      const info = EMOTE_MAP[emote];
      const eBtn = document.createElement('button');
      eBtn.type = 'button';
      eBtn.className = 'ek-emote-btn';
      eBtn.innerHTML = `
        <img src="${info.url}" alt="${this.escapeHtml(info.label)}" />
        <span data-emote-label="${emote}">${this.escapeHtml(info.label)}</span>
      `;
      eBtn.addEventListener('click', () => {
        this.emoteTrayEl.classList.add('ek-hidden');
        this.cbs.onSendEmote(emote);
      });
      this.emoteTrayEl.appendChild(eBtn);
    }

    avatarPill.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cbs.onButtonSound();
      for (const emote of ALL_EMOTES) {
        const span = this.emoteTrayEl.querySelector(`[data-emote-label="${emote}"]`);
        if (span) span.textContent = EMOTE_MAP[emote].label;
      }
      this.emoteTrayEl.classList.toggle('ek-hidden');
    });

    emoteDock.append(avatarPill, this.myShieldTagEl, this.emoteTrayEl);

    // Center: 2D Retina Touch Hand Dock
    this.mobileHandDockEl = document.createElement('div');
    this.mobileHandDockEl.className = 'ek-mobile-hand-dock ek-hidden';
    this.hand2DScrollEl = document.createElement('div');
    this.hand2DScrollEl.className = 'ek-hand-2d-scroll';
    this.mobileHandDockEl.appendChild(this.hand2DScrollEl);

    // Right: Non-blocking Nope/Yup FAB + Combo & Quick Draw Dock
    const rightDockWrap = document.createElement('div');
    rightDockWrap.className = 'ek-combo-dock';

    this.nopeFloatingBtnEl = document.createElement('button');
    this.nopeFloatingBtnEl.type = 'button';
    this.nopeFloatingBtnEl.className = 'ek-nope-fab ek-hidden';
    this.nopeFloatingBtnEl.innerHTML = `
      <span class="ek-nope-fab-fill" data-ref="nopeFabFill"></span>
      <span class="ek-nope-fab-label" data-ref="nopeFabLabel">🛑 ĐẬP KHÔNG! (3.5s)</span>
    `;
    this.nopeFloatingFillEl = this.nopeFloatingBtnEl.querySelector('[data-ref="nopeFabFill"]')!;
    this.nopeFloatingLabelEl = this.nopeFloatingBtnEl.querySelector('[data-ref="nopeFabLabel"]')!;
    this.nopeFloatingBtnEl.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.cbs.onSlamNope();
    });

    this.comboDockEl = document.createElement('div');
    this.comboDockEl.className = 'ek-combo-dock';

    rightDockWrap.append(this.nopeFloatingBtnEl, this.comboDockEl);

    this.hudBottomEl.append(emoteDock, this.mobileHandDockEl, rightDockWrap);

    // 4. Modal Backdrop & Sheet
    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'ek-modal-backdrop ek-hidden';
    this.modalSheetEl = document.createElement('div');
    this.modalSheetEl.className = 'ek-sheet';
    this.modalBackdropEl.appendChild(this.modalSheetEl);

    // 5. Toast Stack
    this.toastStackEl = document.createElement('div');
    this.toastStackEl.className = 'ek-toast-stack';

    this.root.append(
      this.hudTopEl,
      centerStack,
      this.cardInfoPillEl,
      this.hudBottomEl,
      this.modalBackdropEl,
      this.toastStackEl
    );
  }

  private rebuildQuickPopover(): void {
    if (!this.quickPopoverEl) return;
    this.quickPopoverEl.innerHTML = '';

    const snap = this.snapshot;
    const isHost = Boolean(snap?.seats[snap.mySeatIndex]?.isHost);
    const activeTheme = snap?.theme ?? this.prefs.theme;

    // 1. Hand Style Toggle (2D Siêu Nét vs 3D Cong)
    const handLabel = document.createElement('div');
    handLabel.className = 'ek-popover-section-label';
    handLabel.textContent = snap
      ? `Kiểu tay bài • ${this.isConnected ? '🟢 Online' : '🟠 Đang nối lại'}`
      : 'Kiểu tay bài';

    const segRow = document.createElement('div');
    segRow.className = 'ek-seg-row';

    const btn2D = document.createElement('button');
    btn2D.type = 'button';
    btn2D.className = this.use2DHand ? 'ek-seg-btn is-active' : 'ek-seg-btn';
    btn2D.textContent = '📱 2D Siêu Nét';
    btn2D.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.setHandModePreference('2d');
    });

    const btn3D = document.createElement('button');
    btn3D.type = 'button';
    btn3D.className = !this.use2DHand ? 'ek-seg-btn is-active' : 'ek-seg-btn';
    btn3D.textContent = '🃏 3D Cong';
    btn3D.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.setHandModePreference('3d');
    });

    segRow.append(btn2D, btn3D);

    // 2. Music & Card Hint Toggles
    const musicBtn = document.createElement('button');
    musicBtn.type = 'button';
    musicBtn.className = 'ek-btn ek-btn-sm';
    musicBtn.style.width = '100%';
    musicBtn.textContent = this.isMusicMuted
      ? '🔇 Nhạc nền: Đã tắt'
      : '🔊 Nhạc nền: Đang bật';
    musicBtn.addEventListener('click', () => {
      const muted = this.cbs.onToggleMusicMute();
      this.isMusicMuted = muted;
      this.rebuildQuickPopover();
    });

    const hintsBtn = document.createElement('button');
    hintsBtn.type = 'button';
    hintsBtn.className = 'ek-btn ek-btn-sm';
    hintsBtn.style.width = '100%';
    hintsBtn.textContent = this.showCardHints
      ? '💡 Gợi ý công dụng bài: Bật'
      : '💡 Gợi ý công dụng bài: Tắt';
    hintsBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.showCardHints = !this.showCardHints;
      try {
        localStorage.setItem(STORAGE_KEYS.cardHints, this.showCardHints ? '1' : '0');
      } catch {
        // ignore
      }
      if (!this.showCardHints) {
        this.setInspectedCard(null, false);
      } else {
        this.lastInspectedCardKey = '';
        this.refresh2DHandClasses();
      }
      this.rebuildQuickPopover();
    });

    // 3. 5 3D Themes
    const themeLabel = document.createElement('div');
    themeLabel.className = 'ek-popover-section-label';
    themeLabel.textContent = 'Đổi Bàn 3D';

    const themeGrid = document.createElement('div');
    themeGrid.className = 'ek-theme-grid-compact';
    for (const theme of ALL_THEMES) {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className =
        theme === activeTheme ? 'ek-theme-option is-active' : 'ek-theme-option';
      opt.innerHTML = `<span>${THEME_LABELS[theme]}</span><span>${theme === activeTheme ? '✓' : ''}</span>`;
      opt.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.prefs.theme = theme;
        this.savePreferences();
        this.cbs.onPreviewThemeLocal(theme);
        if (this.snapshot) {
          this.cbs.onUpdateLobby({ theme });
        }
        this.rebuildQuickPopover();
      });
      themeGrid.appendChild(opt);
    }

    this.quickPopoverEl.append(
      handLabel,
      segRow,
      musicBtn,
      hintsBtn,
      themeLabel,
      themeGrid
    );

    // 4. Match & Room Controls
    if (snap) {
      const div = document.createElement('div');
      div.className = 'ek-popover-divider';
      this.quickPopoverEl.appendChild(div);

      const inviteUrl = this.buildInviteUrl(snap.roomCode);
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ek-btn ek-btn-amber ek-btn-sm';
      copyBtn.style.width = '100%';
      copyBtn.textContent = `📋 Chép link phòng (${snap.roomCode})`;
      copyBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.quickPopoverEl.classList.add('ek-hidden');
        void copyTextSafe(inviteUrl).then((ok) => {
          this.showToast(
            ok ? 'Đã chép link mời! Gửi qua Zalo/Messenger nhé!' : inviteUrl
          );
        });
      });
      this.quickPopoverEl.appendChild(copyBtn);

      if (isHost) {
        const newMatchBtn = document.createElement('button');
        newMatchBtn.type = 'button';
        newMatchBtn.className = 'ek-btn ek-btn-emerald ek-btn-sm';
        newMatchBtn.style.width = '100%';
        newMatchBtn.textContent = '🔄 Ván mới';
        newMatchBtn.addEventListener('click', () => {
          this.cbs.onButtonSound();
          this.quickPopoverEl.classList.add('ek-hidden');
          this.cbs.onStartMatch();
        });

        const lobbyBtn = document.createElement('button');
        lobbyBtn.type = 'button';
        lobbyBtn.className = 'ek-btn ek-btn-sm';
        lobbyBtn.style.width = '100%';
        lobbyBtn.textContent = '⚙️ Về Phòng Chờ';
        lobbyBtn.addEventListener('click', () => {
          this.cbs.onButtonSound();
          this.quickPopoverEl.classList.add('ek-hidden');
          this.cbs.onReturnToLobby();
        });

        this.quickPopoverEl.append(newMatchBtn, lobbyBtn);
      }

      const leaveBtn = document.createElement('button');
      leaveBtn.type = 'button';
      leaveBtn.className = 'ek-btn ek-btn-crimson ek-btn-sm';
      leaveBtn.style.width = '100%';
      leaveBtn.textContent = '🚪 Rời Phòng';
      leaveBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.quickPopoverEl.classList.add('ek-hidden');
        this.cbs.onLeaveToHome();
      });
      this.quickPopoverEl.appendChild(leaveBtn);
    }
  }

  // ===========================================================================
  // OPTION 2: 2D RETINA TOUCH HAND DOCK
  // ===========================================================================

  private render2DHandDock(snap: RoomSnapshot): void {
    const mySeat = snap.seats[snap.mySeatIndex];
    const shouldShow =
      this.use2DHand &&
      snap.phase !== 'Lobby' &&
      Boolean(mySeat?.isAlive) &&
      snap.myHand.length > 0;

    if (!shouldShow) {
      this.mobileHandDockEl.classList.add('ek-hidden');
      this.hand2DScrollEl.innerHTML = '';
      this.lastHand2DSignature = '';
      return;
    }

    this.mobileHandDockEl.classList.remove('ek-hidden');

    const playMask = snap.myHand.map((c) => (this.canPlayFn(c) ? '1' : '0')).join('');
    const handSig = `${snap.myHand.map((c) => `${c.id}:${c.type}:${c.variant}`).join('|')}#${playMask}`;
    if (handSig === this.lastHand2DSignature) {
      this.refresh2DHandClasses();
      return;
    }
    this.lastHand2DSignature = handSig;

    this.hand2DScrollEl.innerHTML = '';
    const count = snap.myHand.length;
    const overlapPx = count >= 10 ? -20 : count >= 7 ? -15 : -10;
    this.hand2DScrollEl.style.setProperty('--card-overlap', `${overlapPx}px`);

    snap.myHand.forEach((card, idx) => {
      const playable = this.canPlayFn(card);
      const meta = CARD_META[card.type];
      const chipTitle =
        SHORT_CARD_CHIP_LABELS[card.type] ?? meta?.title ?? card.type;
      const fanNorm = count <= 1 ? 0 : idx / (count - 1) - 0.5;
      const fanDeg = count <= 7 ? fanNorm * Math.min(10, count * 1.6) : 0;

      const cardEl = document.createElement('div');
      cardEl.className = playable
        ? 'ek-card-2d is-playable'
        : 'ek-card-2d is-unplayable';
      cardEl.dataset.cardId = card.id;
      cardEl.style.setProperty('--fan-deg', `${fanDeg.toFixed(1)}deg`);
      cardEl.style.zIndex = String(10 + idx);

      cardEl.innerHTML = `
        <img src="${getCardSpriteUrl(card.type, card.variant)}" alt="${this.escapeHtml(meta?.title ?? card.type)}" draggable="false" />
        <div class="ek-card-2d-combo-chip ek-hidden" data-ref="comboChip">✓</div>
        <div class="ek-card-2d-title">${this.escapeHtml(chipTitle)}</div>
      `;

      this.bind2DCardGestures(cardEl, card);
      this.hand2DScrollEl.appendChild(cardEl);
    });

    this.refresh2DHandClasses();
  }

  private bind2DCardGestures(cardEl: HTMLElement, card: CardInstance): void {
    let activePointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let lastDy = 0;
    let draggingUp = false;
    let canceledAsScroll = false;

    cardEl.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      activePointerId = ev.pointerId;
      startX = ev.clientX;
      startY = ev.clientY;
      lastDx = 0;
      lastDy = 0;
      draggingUp = false;
      canceledAsScroll = false;
    });

    cardEl.addEventListener('pointermove', (ev: PointerEvent) => {
      if (activePointerId !== ev.pointerId || canceledAsScroll) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      lastDx = dx;
      lastDy = dy;

      if (!draggingUp) {
        if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          canceledAsScroll = true;
          return;
        }
        if (dy < -12 && Math.abs(dy) > Math.abs(dx) && this.canPlayFn(card)) {
          draggingUp = true;
          try {
            cardEl.setPointerCapture(ev.pointerId);
          } catch {
            // ignore capture error
          }
          cardEl.classList.add('is-dragging-card');
          this.hand2DScrollEl.classList.add('is-dragging');
          this.inspected2DCardId = card.id;
          this.setInspectedCard(card, false);
        }
      }

      if (draggingUp) {
        const clampedDy = Math.min(18, dy);
        const rot = Math.max(-14, Math.min(14, dx * 0.08));
        cardEl.style.transform = `translate3d(${(dx * 0.55).toFixed(1)}px, ${clampedDy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(1.22)`;
      }
    });

    const finishGesture = (ev: PointerEvent, isCancel: boolean) => {
      if (activePointerId !== ev.pointerId) return;
      activePointerId = null;

      if (draggingUp) {
        cardEl.classList.remove('is-dragging-card');
        this.hand2DScrollEl.classList.remove('is-dragging');
        cardEl.style.transform = '';
        if (!isCancel && lastDy <= -42 && this.canPlayFn(card)) {
          this.cbs.onButtonSound();
          this.inspected2DCardId = null;
          this.refresh2DHandClasses();
          this.cbs.onPlaySingleCardFrom2D(card);
        } else {
          this.refresh2DHandClasses();
        }
        return;
      }

      if (isCancel || canceledAsScroll) return;
      if (Math.hypot(lastDx, lastDy) > 16) return;

      this.handle2DCardTap(card);
    };

    cardEl.addEventListener('pointerup', (ev) => finishGesture(ev, false));
    cardEl.addEventListener('pointercancel', (ev) => finishGesture(ev, true));
  }

  private handle2DCardTap(card: CardInstance): void {
    const snap = this.snapshot;
    if (!snap) return;

    this.cbs.onButtonSound();
    const playable = this.canPlayFn(card);
    const isFavorGive = snap.phase === 'FavorPickGive';

    if (isCatCard(card.type) && playable && !isFavorGive) {
      this.inspected2DCardId = card.id;
      this.cbs.onToggle2DComboCard(card);
      this.refresh2DHandClasses();
      return;
    }

    if (this.inspected2DCardId !== card.id) {
      this.inspected2DCardId = card.id;
      this.refresh2DHandClasses();
      this.updateComboSelection(this.selectedCombo);
      return;
    }

    if (playable) {
      this.inspected2DCardId = null;
      this.refresh2DHandClasses();
      this.updateComboSelection(this.selectedCombo);
      this.cbs.onPlaySingleCardFrom2D(card);
    } else {
      this.inspected2DCardId = null;
      this.refresh2DHandClasses();
      this.updateComboSelection(this.selectedCombo);
    }
  }

  private refresh2DHandClasses(): void {
    if (!this.use2DHand) return;
    const snap = this.snapshot;
    const canActionablyNope = Boolean(
      snap &&
        snap.phase === 'NopeWindow' &&
        snap.pendingNope &&
        snap.seats[snap.mySeatIndex]?.isAlive &&
        (snap.pendingNope.actorSeat !== snap.mySeatIndex ||
          snap.pendingNope.nopeCount % 2 === 1)
    );
    const nopeIds = new Set(
      canActionablyNope && snap
        ? snap.myHand.filter((c) => c.type === 'Nope').map((c) => c.id)
        : []
    );
    const comboIds = new Set(this.selectedCombo.map((c) => c.id));
    const children = Array.from(this.hand2DScrollEl.children) as HTMLElement[];

    children.forEach((el, idx) => {
      const cid = el.dataset.cardId ?? '';
      const isLifted = cid === this.inspected2DCardId;
      const isCombo = comboIds.has(cid);
      const isNopeUrgent = nopeIds.has(cid) && !isLifted;
      el.classList.toggle('is-lifted', isLifted);
      el.classList.toggle('is-combo-selected', isCombo);
      el.classList.toggle('is-nope-urgent', isNopeUrgent);
      el.style.zIndex = isLifted
        ? '42'
        : isNopeUrgent
          ? '36'
          : isCombo
            ? '34'
            : String(10 + idx);
      const chip = el.querySelector('[data-ref="comboChip"]');
      if (chip) chip.classList.toggle('ek-hidden', !isCombo);
    });

    const inspected = this.getInspected2DCard();
    if (inspected) {
      this.setInspectedCard(inspected, true);
    } else if (this.selectedCombo.length > 0) {
      this.setInspectedCard(this.selectedCombo[this.selectedCombo.length - 1], false);
    } else {
      this.setInspectedCard(null, false);
    }
  }

  // ===========================================================================
  // HOME SCREEN & WAITING ROOM SHEETS
  // ===========================================================================

  private renderHomeSheet(): void {
    this.activeModalKey = 'home';
    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet';
    this.modalSheetEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'ek-sheet-header';
    header.innerHTML = `
      <div class="ek-brand-lockup">
        <div class="ek-brand-badge">MÈO NỔ 3D</div>
        <div>
          <h1 class="ek-sheet-title">Mèo Nổ 2 — Đại Chiến 3D</h1>
          <p class="ek-sheet-subtitle">Boardgame tiệc tùng 3D trực tuyến trên Điện thoại &amp; Máy tính</p>
        </div>
      </div>
    `;

    const hdrActions = document.createElement('div');
    hdrActions.style.display = 'flex';
    hdrActions.style.gap = '6px';

    const fsQuickBtn = document.createElement('button');
    fsQuickBtn.type = 'button';
    fsQuickBtn.className = 'ek-btn ek-btn-dark ek-btn-sm';
    const docAny = document as Document & { webkitFullscreenElement?: Element | null };
    const isFsNow = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
    fsQuickBtn.innerHTML = `${isFsNow ? SVG_FULLSCREEN_EXIT : SVG_FULLSCREEN_EXPAND}<span>Full MH</span>`;
    fsQuickBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.toggleFullscreen();
    });

    const muteQuickBtn = document.createElement('button');
    muteQuickBtn.type = 'button';
    muteQuickBtn.className = 'ek-btn ek-btn-dark ek-btn-sm';
    muteQuickBtn.textContent = this.isMusicMuted ? '🔇 Tắt nhạc' : '🔊 Nhạc nền';
    muteQuickBtn.addEventListener('click', () => {
      const muted = this.cbs.onToggleMusicMute();
      this.setMusicMuted(muted);
      muteQuickBtn.textContent = muted ? '🔇 Tắt nhạc' : '🔊 Nhạc nền';
    });

    hdrActions.append(fsQuickBtn, muteQuickBtn);
    header.appendChild(hdrActions);

    const grid = document.createElement('div');
    grid.className = 'ek-lobby-grid';

    // Left column: Player identity, cat avatar & 3D paw
    const profileBox = document.createElement('div');
    profileBox.className = 'ek-card-box';

    const nameGroup = document.createElement('div');
    nameGroup.innerHTML = `<label class="ek-field-label" for="ek-player-name">Tên hiển thị của bạn</label>`;
    const nameInput = document.createElement('input');
    nameInput.id = 'ek-player-name';
    nameInput.className = 'ek-input';
    nameInput.maxLength = 18;
    nameInput.placeholder = 'Nhập tên hiển thị...';
    nameInput.value = this.prefs.name;
    nameInput.addEventListener('input', () => {
      this.prefs.name = nameInput.value.trim() || 'Người Chơi';
      this.savePreferences();
    });
    nameGroup.appendChild(nameInput);

    // Avatar carousel
    const avatarGroup = document.createElement('div');
    avatarGroup.innerHTML = `<span class="ek-field-label">Chọn Avatar Mèo</span>`;
    const avatarRow = this.buildAvatarPickerRow(() => {
      this.savePreferences();
    });
    avatarGroup.appendChild(avatarRow);

    // 3D Arm carousel
    const armGroup = document.createElement('div');
    armGroup.innerHTML = `<span class="ek-field-label">Chọn Cánh Tay 3D</span>`;
    const armRow = this.buildArmPickerRow(() => {
      this.savePreferences();
    });
    armGroup.appendChild(armRow);

    // Room Theme selector
    const themeGroup = document.createElement('div');
    themeGroup.innerHTML = `<span class="ek-field-label">Bàn Chơi 3D</span>`;
    const themeChips = document.createElement('div');
    themeChips.className = 'ek-chip-grid';
    for (const th of ALL_THEMES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        th === this.prefs.theme ? 'ek-choice-chip is-selected' : 'ek-choice-chip';
      b.textContent = THEME_LABELS[th];
      b.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.prefs.theme = th;
        this.savePreferences();
        this.cbs.onPreviewThemeLocal(th);
        this.renderHomeSheet();
      });
      themeChips.appendChild(b);
    }
    themeGroup.appendChild(themeChips);

    profileBox.append(nameGroup, avatarGroup, armGroup, themeGroup);

    // Right column: Deck Mode + Play Solo / Host Room / Join Code
    const playBox = document.createElement('div');
    playBox.className = 'ek-card-box';

    const modeGroup = document.createElement('div');
    modeGroup.innerHTML = `<span class="ek-field-label">Bộ Bài</span>`;
    const modeGrid = document.createElement('div');
    modeGrid.className = 'ek-mode-grid';
    for (const dm of ALL_DECK_MODES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className =
        dm === this.prefs.deckMode ? 'ek-mode-card is-selected' : 'ek-mode-card';
      card.innerHTML = `
        <span class="ek-mode-name">${MODE_LABELS[dm].title}</span>
        <span class="ek-mode-desc">${MODE_LABELS[dm].summary}</span>
      `;
      card.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.prefs.deckMode = dm;
        this.savePreferences();
        this.renderHomeSheet();
      });
      modeGrid.appendChild(card);
    }
    modeGroup.appendChild(modeGrid);

    const soloBtn = document.createElement('button');
    soloBtn.type = 'button';
    soloBtn.className = 'ek-btn ek-btn-crimson ek-btn-lg';
    soloBtn.textContent = '⚡ Chơi Đơn đấu 3 Bot AI';
    soloBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.prefs.name = nameInput.value.trim() || 'Người Chơi';
      this.savePreferences();
      this.cbs.onCreateRoom(this.getPreferences(), true);
    });

    const hostBtn = document.createElement('button');
    hostBtn.type = 'button';
    hostBtn.className = 'ek-btn ek-btn-amber ek-btn-lg';
    hostBtn.textContent = '🏠 Tạo Phòng Chơi Cùng Bạn';
    hostBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.prefs.name = nameInput.value.trim() || 'Chủ Phòng';
      this.savePreferences();
      this.cbs.onCreateRoom(this.getPreferences(), false);
    });

    const joinBlock = document.createElement('div');
    joinBlock.innerHTML = `<label class="ek-field-label" for="ek-join-code">Vào Phòng Bằng Mã</label>`;
    const joinRow = document.createElement('div');
    joinRow.className = 'ek-join-row';

    const codeInput = document.createElement('input');
    codeInput.id = 'ek-join-code';
    codeInput.className = 'ek-input ek-code-input';
    codeInput.maxLength = 4;
    codeInput.placeholder = 'Nhập mã 4 chữ';
    codeInput.style.fontSize = '1.08rem';
    codeInput.style.letterSpacing = '0.08em';
    codeInput.value = this.prefilledRoomCode;

    const joinBtn = document.createElement('button');
    joinBtn.type = 'button';
    joinBtn.className = this.prefilledRoomCode
      ? 'ek-btn ek-btn-emerald ek-btn-lg'
      : 'ek-btn ek-btn-emerald';
    joinBtn.style.flex = '1';
    joinBtn.textContent = 'Vào Phòng';

    const triggerJoin = () => {
      const code = codeInput.value.trim().toUpperCase();
      if (code.length < 4) {
        this.showToast('Nhập đủ mã 4 chữ hiển thị trên màn hình bạn bè nhé!', true);
        codeInput.focus();
        return;
      }
      this.cbs.onButtonSound();
      this.prefs.name = nameInput.value.trim() || 'Người Chơi';
      this.savePreferences();
      this.cbs.onJoinRoom(code, this.getPreferences());
    };

    joinBtn.addEventListener('click', triggerJoin);
    codeInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') triggerJoin();
    });
    codeInput.addEventListener('input', () => {
      codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      this.prefilledRoomCode = codeInput.value;
    });

    joinRow.append(codeInput, joinBtn);
    joinBlock.appendChild(joinRow);

    playBox.append(modeGroup, soloBtn, hostBtn, joinBlock);
    grid.append(profileBox, playBox);

    this.modalSheetEl.append(header, grid);
  }

  private renderWaitingRoomIfChanged(snap: RoomSnapshot): void {
    const seatsSig = snap.seats
      .map(
        (s) =>
          `${s.seatIndex}:${s.name}:${s.avatarIndex}:${s.armIndex}:${s.isBot}:${s.isHost}:${s.isConnected}`
      )
      .join('|');
    const key = `lobby:${snap.roomCode}:${snap.theme}:${snap.deckMode}:${snap.fillWithBots}:${snap.mySeatIndex}:${seatsSig}:${this.lanBaseUrl ?? ''}:${this.waitingQrOpen ? '1' : '0'}`;
    if (this.activeModalKey === key) return;
    this.activeModalKey = key;

    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet ek-waiting-sheet';
    this.modalSheetEl.innerHTML = '';

    const mySeat: PublicSeatInfo | undefined = snap.seats[snap.mySeatIndex];
    const isHost = Boolean(mySeat?.isHost);

    if (mySeat) {
      this.prefs.avatarIndex = mySeat.avatarIndex;
      this.prefs.armIndex = mySeat.armIndex;
    }

    const inviteUrl = this.buildInviteUrl(snap.roomCode);

    // 1. Unified Compact Top Header Bar (~36-40px tall)
    const topbar = document.createElement('div');
    topbar.className = 'ek-waiting-topbar';

    const leftBar = document.createElement('div');
    leftBar.className = 'ek-waiting-topbar-left';
    leftBar.innerHTML = `
      <span class="ek-waiting-title">Phòng</span>
      <span class="ek-waiting-code-pill">${this.escapeHtml(snap.roomCode)}</span>
    `;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'ek-btn ek-btn-amber ek-waiting-top-btn';
    copyBtn.textContent = '📋 Chép Link';
    copyBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      void copyTextSafe(inviteUrl).then((ok) => {
        this.showToast(
          ok
            ? 'Đã chép link mời! Gửi qua Zalo/Messenger cho bạn bè nhé!'
            : inviteUrl
        );
      });
    });

    const qrBtn = document.createElement('button');
    qrBtn.type = 'button';
    qrBtn.className = 'ek-btn ek-waiting-top-btn';
    qrBtn.textContent = '📱 Mã QR';
    qrBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.waitingQrOpen = true;
      this.activeModalKey = '';
      this.renderWaitingRoomIfChanged(snap);
    });

    leftBar.append(copyBtn, qrBtn);

    const rightBar = document.createElement('div');
    rightBar.className = 'ek-waiting-topbar-right';

    const docAny = document as Document & { webkitFullscreenElement?: Element | null };
    const isFsNow = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = isFsNow
      ? 'ek-icon-btn ek-waiting-fs-btn is-active'
      : 'ek-icon-btn ek-waiting-fs-btn';
    fsBtn.title = 'Toàn màn hình';
    fsBtn.innerHTML = isFsNow ? SVG_FULLSCREEN_EXIT : SVG_FULLSCREEN_EXPAND;
    fsBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.toggleFullscreen();
    });

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'ek-btn ek-btn-dark ek-waiting-top-btn';
    leaveBtn.textContent = 'Rời Phòng';
    leaveBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.waitingQrOpen = false;
      this.cbs.onLeaveToHome();
    });

    rightBar.append(fsBtn, leaveBtn);
    topbar.append(leftBar, rightBar);

    // 2. Zero-Scroll 2-Column Dashboard Body
    const grid = document.createElement('div');
    grid.className = 'ek-waiting-grid';

    // Left Column: 2x2 Seats + Side-by-Side Avatar & 3D Paw Pickers
    const seatsCol = document.createElement('div');
    seatsCol.className = 'ek-waiting-col';

    const seatsBlock = document.createElement('div');
    seatsBlock.className = 'ek-waiting-block';
    seatsBlock.innerHTML = `<span class="ek-waiting-label">Ghế quanh bàn (${snap.seats.length}/4)</span>`;

    const seatList = document.createElement('div');
    seatList.className = 'ek-waiting-seats';
    for (const s of snap.seats) {
      const av = getAvatarByIndex(s.avatarIndex);
      const arm = getArmByIndex(s.armIndex);
      const roleBadges: string[] = [];
      if (s.seatIndex === snap.mySeatIndex) roleBadges.push('Bạn');
      if (s.isHost) roleBadges.push('Chủ');
      if (s.isBot) roleBadges.push('Máy');
      else if (!s.isConnected) roleBadges.push('Mất mạng');

      const sc = document.createElement('div');
      sc.className = 'ek-waiting-seat';
      sc.innerHTML = `
        <img src="${av.url}" alt="${this.escapeHtml(s.name)}" />
        <div class="ek-waiting-seat-meta">
          <div class="ek-waiting-seat-name">${this.escapeHtml(s.name)}</div>
          <div class="ek-waiting-seat-sub">${roleBadges.join('·') || 'Sẵn sàng'} • ${this.escapeHtml(arm.name)}</div>
        </div>
      `;
      seatList.appendChild(sc);
    }
    seatsBlock.appendChild(seatList);

    const lookBlock = document.createElement('div');
    lookBlock.className = 'ek-waiting-block';
    lookBlock.innerHTML = `<span class="ek-waiting-label">Avatar Mèo &amp; Cánh Tay 3D</span>`;

    const pickersGrid = document.createElement('div');
    pickersGrid.className = 'ek-waiting-pickers';
    pickersGrid.append(
      this.buildCompactWaitingAvatarPicker(() => {
        this.savePreferences();
        this.cbs.onUpdateLobby({ avatarIndex: this.prefs.avatarIndex });
      }),
      this.buildCompactWaitingArmPicker(() => {
        this.savePreferences();
        this.cbs.onUpdateLobby({ armIndex: this.prefs.armIndex });
      })
    );
    lookBlock.appendChild(pickersGrid);

    seatsCol.append(seatsBlock, lookBlock);

    // Right Column: 5-Pill Theme Row + 2x2 Deck Modes + Single-Row [Bot Toggle + Start CTA]
    const rulesCol = document.createElement('div');
    rulesCol.className = 'ek-waiting-col';

    const themeBlock = document.createElement('div');
    themeBlock.className = 'ek-waiting-block';
    const themeLabel = document.createElement('span');
    themeLabel.className = 'ek-waiting-label';
    themeLabel.textContent = isHost
      ? 'Bàn Chơi 3D'
      : `Bàn 3D: ${THEME_LABELS[snap.theme]}`;
    themeBlock.appendChild(themeLabel);

    const themeRow = document.createElement('div');
    themeRow.className = 'ek-waiting-themes';
    for (const th of ALL_THEMES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.disabled = !isHost;
      chip.title = THEME_LABELS[th];
      chip.className =
        th === snap.theme
          ? 'ek-waiting-theme-pill is-selected'
          : 'ek-waiting-theme-pill';
      chip.textContent = WAITING_THEME_SHORT_LABELS[th];
      chip.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.prefs.theme = th;
        this.savePreferences();
        this.cbs.onUpdateLobby({ theme: th });
      });
      themeRow.appendChild(chip);
    }
    themeBlock.appendChild(themeRow);

    const modeBlock = document.createElement('div');
    modeBlock.className = 'ek-waiting-block';
    const modeLabel = document.createElement('span');
    modeLabel.className = 'ek-waiting-label';
    modeLabel.textContent = isHost
      ? 'Bộ Bài'
      : `Bộ Bài: ${MODE_LABELS[snap.deckMode].title}`;
    modeBlock.appendChild(modeLabel);

    const modeGrid = document.createElement('div');
    modeGrid.className = 'ek-waiting-modes';
    for (const dm of ALL_DECK_MODES) {
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.disabled = !isHost;
      mBtn.title = `${MODE_LABELS[dm].title} — ${MODE_LABELS[dm].summary}`;
      mBtn.className =
        dm === snap.deckMode
          ? 'ek-waiting-mode-card is-selected'
          : 'ek-waiting-mode-card';
      mBtn.innerHTML = `
        <span class="ek-waiting-mode-title">${WAITING_MODE_COMPACT[dm].title}</span>
        <span class="ek-waiting-mode-sub">${WAITING_MODE_COMPACT[dm].sub}</span>
      `;
      mBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.prefs.deckMode = dm;
        this.savePreferences();
        this.cbs.onUpdateLobby({ deckMode: dm });
      });
      modeGrid.appendChild(mBtn);
    }
    modeBlock.appendChild(modeGrid);

    const footerRow = document.createElement('div');
    footerRow.className = 'ek-waiting-footer-row';

    const botsToggle = document.createElement('label');
    botsToggle.className = 'ek-waiting-bot-toggle';
    botsToggle.style.cursor = isHost ? 'pointer' : 'default';

    const botsCheck = document.createElement('input');
    botsCheck.type = 'checkbox';
    botsCheck.checked = snap.fillWithBots;
    botsCheck.disabled = !isHost;
    botsCheck.addEventListener('change', () => {
      this.cbs.onButtonSound();
      this.prefs.fillWithBots = botsCheck.checked;
      this.savePreferences();
      this.cbs.onUpdateLobby({ fillWithBots: botsCheck.checked });
    });
    const botsSpan = document.createElement('span');
    botsSpan.textContent = 'Tự lấp Bot AI';
    botsToggle.append(botsCheck, botsSpan);
    footerRow.appendChild(botsToggle);

    if (isHost) {
      const dealBtn = document.createElement('button');
      dealBtn.type = 'button';
      dealBtn.className = 'ek-btn ek-btn-crimson ek-waiting-start-btn';
      dealBtn.disabled = snap.seats.length < 2;
      dealBtn.textContent =
        snap.seats.length < 2
          ? 'Cần ≥ 2 người'
          : `BẮT ĐẦU! (${snap.seats.length} người)`;
      dealBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onStartMatch();
      });
      footerRow.appendChild(dealBtn);
    } else {
      const waitInfo = document.createElement('div');
      waitInfo.className = 'ek-waiting-guest-pill';
      waitInfo.textContent = '⏳ Chờ chủ phòng bắt đầu...';
      footerRow.appendChild(waitInfo);
    }

    rulesCol.append(themeBlock, modeBlock, footerRow);
    grid.append(seatsCol, rulesCol);
    this.modalSheetEl.append(topbar, grid);

    // 3. On-Demand Centered QR Popup Overlay (when 📱 Mã QR is tapped)
    if (this.waitingQrOpen) {
      const closeQr = () => {
        this.waitingQrOpen = false;
        this.activeModalKey = '';
        this.renderWaitingRoomIfChanged(snap);
      };

      const qrOverlay = document.createElement('div');
      qrOverlay.className = 'ek-qr-overlay';
      qrOverlay.addEventListener('click', (e) => {
        if (e.target === qrOverlay) {
          this.cbs.onButtonSound();
          closeQr();
        }
      });

      const dialog = document.createElement('div');
      dialog.className = 'ek-qr-dialog';

      const qrFrame = document.createElement('div');
      qrFrame.className = 'ek-qr-dialog-frame';
      const qrImg = document.createElement('img');
      qrImg.alt = `Mã QR phòng ${snap.roomCode}`;
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(
        inviteUrl
      )}`;
      const qrCap = document.createElement('div');
      qrCap.className = 'ek-qr-caption';
      qrCap.textContent = 'Quét Camera vào bàn';
      qrFrame.append(qrImg, qrCap);

      const infoCol = document.createElement('div');
      infoCol.className = 'ek-qr-dialog-info';
      infoCol.innerHTML = `
        <div style="font-size:0.78rem;font-weight:800;color:var(--ek-ink-soft);">Mã Phòng (cùng mạng Wi-Fi / Internet)</div>
        <div class="ek-qr-dialog-code">${this.escapeHtml(snap.roomCode)}</div>
        <div class="ek-qr-dialog-url">${this.escapeHtml(inviteUrl)}</div>
      `;

      const qrBtnRow = document.createElement('div');
      qrBtnRow.style.display = 'flex';
      qrBtnRow.style.gap = '8px';
      qrBtnRow.style.flexWrap = 'wrap';

      const qrCopyBtn = document.createElement('button');
      qrCopyBtn.type = 'button';
      qrCopyBtn.className = 'ek-btn ek-btn-amber ek-btn-sm';
      qrCopyBtn.style.flex = '1';
      qrCopyBtn.textContent = '📋 Sao chép Link';
      qrCopyBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        void copyTextSafe(inviteUrl).then((ok) => {
          this.showToast(
            ok
              ? 'Đã chép link mời! Gửi qua Zalo/Messenger cho bạn bè nhé!'
              : inviteUrl
          );
        });
      });

      const qrCloseBtn = document.createElement('button');
      qrCloseBtn.type = 'button';
      qrCloseBtn.className = 'ek-btn ek-btn-dark ek-btn-sm';
      qrCloseBtn.textContent = 'Đóng';
      qrCloseBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        closeQr();
      });

      qrBtnRow.append(qrCopyBtn, qrCloseBtn);
      infoCol.appendChild(qrBtnRow);

      dialog.append(qrFrame, infoCol);
      qrOverlay.appendChild(dialog);
      this.modalSheetEl.appendChild(qrOverlay);
    }
  }

  private buildCompactWaitingAvatarPicker(onChange: () => void): HTMLElement {
    const row = document.createElement('div');
    row.className = 'ek-waiting-picker-compact';
    const av = getAvatarByIndex(this.prefs.avatarIndex);

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'ek-btn ek-btn-sm';
    prevBtn.textContent = '◀';

    const mid = document.createElement('div');
    mid.className = 'ek-waiting-picker-mid';
    const img = document.createElement('img');
    img.src = av.url;
    img.alt = av.name;
    const label = document.createElement('span');
    label.className = 'ek-waiting-picker-text';
    label.textContent = av.name;
    label.title = av.name;
    mid.append(img, label);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ek-btn ek-btn-sm';
    nextBtn.textContent = '▶';

    const step = (delta: number) => {
      this.cbs.onButtonSound();
      this.prefs.avatarIndex =
        (this.prefs.avatarIndex + delta + AVATAR_LIST.length) % AVATAR_LIST.length;
      const updated = getAvatarByIndex(this.prefs.avatarIndex);
      img.src = updated.url;
      img.alt = updated.name;
      label.textContent = updated.name;
      label.title = updated.name;
      onChange();
    };

    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));

    row.append(prevBtn, mid, nextBtn);
    return row;
  }

  private buildCompactWaitingArmPicker(onChange: () => void): HTMLElement {
    const row = document.createElement('div');
    row.className = 'ek-waiting-picker-compact';
    const arm = getArmByIndex(this.prefs.armIndex);

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'ek-btn ek-btn-sm';
    prevBtn.textContent = '◀';

    const mid = document.createElement('div');
    mid.className = 'ek-waiting-picker-mid';
    const label = document.createElement('span');
    label.className = 'ek-waiting-picker-text';
    label.textContent = `🐾 ${arm.name}`;
    label.title = arm.name;
    mid.appendChild(label);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ek-btn ek-btn-sm';
    nextBtn.textContent = '▶';

    const step = (delta: number) => {
      this.cbs.onButtonSound();
      this.prefs.armIndex =
        (this.prefs.armIndex + delta + ARM_LIST.length) % ARM_LIST.length;
      const updated = getArmByIndex(this.prefs.armIndex);
      label.textContent = `🐾 ${updated.name}`;
      label.title = updated.name;
      onChange();
    };

    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));

    row.append(prevBtn, mid, nextBtn);
    return row;
  }

  // ===========================================================================
  // IN-MATCH SLIM HUD & PHASE MODALS
  // ===========================================================================

  private updateTopAndBottomHud(snap: RoomSnapshot): void {
    this.deckCompactTextEl.textContent = snap.topCardRevealedImploding
      ? `🎴 ${snap.drawPileCount} • ⚠️ SẬP HẦM`
      : `🎴 ${snap.drawPileCount} • 💣 ${snap.bombsRemaining}`;

    const riskPct = Math.round(snap.bombRisk01 * 100);
    this.riskChipEl.textContent = `${riskPct}%`;
    this.riskChipEl.title = `Tỷ lệ nổ ${riskPct}%`;
    this.riskChipEl.dataset.level =
      riskPct >= 45 || snap.topCardRevealedImploding
        ? 'danger'
        : riskPct >= 22
          ? 'warn'
          : 'safe';

    const activeSeat = snap.seats[snap.currentTurnSeat];
    const mySeat = snap.seats[snap.mySeatIndex];
    const isMyTurn = snap.currentTurnSeat === snap.mySeatIndex;
    const isNopePhase = snap.phase === 'NopeWindow' && Boolean(snap.pendingNope);
    this.turnBannerEl.classList.toggle('is-my-turn', isMyTurn && !isNopePhase);
    this.turnBannerEl.classList.toggle('is-nope-window', isNopePhase);

    if (isNopePhase && snap.pendingNope) {
      const p = snap.pendingNope;
      const isOddNope = p.nopeCount % 2 === 1;
      const actionShort = p.isCombo
        ? p.comboSize === 3
          ? 'Combo 3 Lá'
          : 'Combo 2 Lá'
        : CARD_META[p.primaryCardType]?.title ?? p.primaryCardType;

      if (p.nopeCount === 0) {
        this.turnHeadlineTextEl.textContent = `⏳ ${p.actorName}: ${actionShort}`;
      } else if (isOddNope) {
        this.turnHeadlineTextEl.textContent = `🛑 Đã chặn: ${actionShort}`;
      } else {
        this.turnHeadlineTextEl.textContent = `⚡ Được đấy: ${actionShort}`;
      }

      this.turnsBadgeEl.classList.add('ek-hidden');
      this.turnTimerChipEl.classList.remove('ek-hidden');
      this.turnProgressTrackEl.classList.remove('ek-hidden');
      this.turnProgressFillEl.classList.toggle('is-yup', !isOddNope && p.nopeCount > 0);
    } else {
      this.turnTimerChipEl.classList.add('ek-hidden');
      this.turnProgressTrackEl.classList.add('ek-hidden');

      if (snap.phase === 'StealPickSlot' && isMyTurn) {
        const targetName =
          snap.stealTargetSeat !== undefined
            ? snap.seats[snap.stealTargetSeat]?.name ?? 'đối thủ'
            : 'đối thủ';
        this.turnHeadlineTextEl.textContent = `🐾 Chạm bài ${targetName} để chôm!`;
      } else if (mySeat && !mySeat.isAlive) {
        this.turnHeadlineTextEl.textContent = `👻 Lượt ${activeSeat?.name ?? 'Đối thủ'}`;
      } else if (isMyTurn) {
        this.turnHeadlineTextEl.textContent = '🔥 Lượt của bạn';
      } else {
        this.turnHeadlineTextEl.textContent = `⏳ ${activeSeat?.name ?? 'Đối thủ'}`;
      }

      if (snap.turnsRemaining > 1) {
        this.turnsBadgeEl.classList.remove('ek-hidden');
        this.turnsBadgeEl.textContent = `${snap.turnsRemaining} lượt`;
      } else {
        this.turnsBadgeEl.classList.add('ek-hidden');
      }
    }

    this.dirBadgeEl.textContent = snap.turnDirection === 1 ? '↻' : '↺';
    this.dirBadgeEl.title =
      snap.turnDirection === 1 ? 'Chiều kim đồng hồ' : 'Ngược kim đồng hồ';

    if (!this.quickPopoverEl.classList.contains('ek-hidden')) {
      this.rebuildQuickPopover();
    }

    if (mySeat) {
      const av = getAvatarByIndex(mySeat.avatarIndex);
      this.myAvatarImgEl.src = av.url;
      this.myAvatarNameEl.textContent = mySeat.isAlive ? 'Cảm xúc' : 'Hồn ma';
      this.myShieldTagEl.classList.toggle(
        'ek-hidden',
        !mySeat.hasStreakingShieldActive
      );
    }
  }

  private updateInterruptAndPreviewPanels(snap: RoomSnapshot): void {
    const mySeat = snap.seats[snap.mySeatIndex];
    const amIAlive = Boolean(mySeat?.isAlive);

    // 1. Non-blocking Bottom-Right Nope / Yup Pill ONLY when local player can usefully play Nope!
    if (snap.phase === 'NopeWindow' && snap.pendingNope) {
      const p = snap.pendingNope;
      const isOddNope = p.nopeCount % 2 === 1;
      const hasNope = snap.myHand.some((c) => c.type === 'Nope');
      const canUsefullyNope =
        amIAlive && hasNope && (p.actorSeat !== snap.mySeatIndex || isOddNope);

      if (canUsefullyNope) {
        this.nopeFloatingBtnEl.classList.remove('ek-hidden');
        this.nopeFloatingBtnEl.classList.toggle('is-yup', isOddNope);
      } else {
        this.nopeFloatingBtnEl.classList.add('ek-hidden');
      }
    } else {
      this.nopeFloatingBtnEl.classList.add('ek-hidden');
    }

    // 2. 5.0s Bomb Crisis Vignette & Bar (only shows big Defuse button when local player is the victim!)
    if (snap.phase === 'BombCrisis' && snap.bombCrisis) {
      const c = snap.bombCrisis;
      const isMe = c.victimSeat === snap.mySeatIndex;
      this.crisisVignetteEl.classList.remove('ek-hidden');
      this.crisisCardEl.classList.remove('ek-hidden');

      this.crisisTitleEl.textContent = c.isImplodingFaceUp
        ? isMe
          ? 'DÍNH MÈO SẬP HẦM LẬT NGỬA! Không thể gỡ!'
          : `${c.victimName} rút trúng Mèo Sập Hầm lật ngửa!`
        : isMe
          ? 'DÍNH MÈO NỔ! TUNG GỠ BOM NGAY!'
          : `${c.victimName} rút trúng Mèo Nổ!`;

      if (isMe && c.canDefuse) {
        this.defuseBtnEl.classList.remove('ek-hidden');
        this.defuseBtnEl.disabled = false;
        this.defuseBtnEl.textContent = '🧨 TUNG GỠ BOM NGAY!';
      } else if (isMe) {
        this.defuseBtnEl.classList.remove('ek-hidden');
        this.defuseBtnEl.disabled = true;
        this.defuseBtnEl.textContent = c.isImplodingFaceUp
          ? 'Sập hầm không thể cứu!'
          : 'Không có Gỡ Bom trên tay!';
      } else {
        this.defuseBtnEl.classList.add('ek-hidden');
      }
    } else {
      this.crisisVignetteEl.classList.add('ek-hidden');
      this.crisisCardEl.classList.add('ek-hidden');
    }

    // 3. See The Future 3-Card HUD Ribbon
    if (snap.seeFutureCards && snap.seeFutureCards.length > 0) {
      const key = snap.seeFutureCards.map((c) => c.id).join(',');
      this.stfRibbonEl.classList.remove('ek-hidden');
      if (key !== this.lastStfKey) {
        this.lastStfKey = key;
        this.stfCardsRowEl.innerHTML = '';
        snap.seeFutureCards.forEach((card, idx) => {
          const meta = CARD_META[card.type];
          const wrap = document.createElement('div');
          wrap.className = 'ek-mini-card';
          wrap.title = meta ? `${meta.title} — ${meta.subtitle}` : card.type;
          const tag =
            idx === 0 ? '#1 Trên đỉnh' : idx === 1 ? '#2 Kế tiếp' : '#3 Thứ ba';
          wrap.innerHTML = `
            <img src="${getCardSpriteUrl(card.type, card.variant)}" alt="${this.escapeHtml(meta?.title ?? card.type)}" />
            <div class="ek-mini-card-tag">${tag}</div>
          `;
          this.stfCardsRowEl.appendChild(wrap);
        });
      }
    } else {
      this.lastStfKey = '';
      this.stfRibbonEl.classList.add('ek-hidden');
    }

    this.tickTimers();
  }

  private syncMatchPhaseModals(snap: RoomSnapshot): void {
    if (this.customModalRender && snap.phase === 'WaitingTurn') {
      return;
    }
    if (snap.phase !== 'WaitingTurn') {
      this.customModalRender = null;
    }

    const mySeat = snap.seats[snap.mySeatIndex];

    // 1. Insert Bomb Position Modal
    const amIInsertingBomb =
      snap.phase === 'InsertBombSlot' &&
      (this.lastBombVictimSeat === snap.mySeatIndex ||
        (mySeat ? snap.statusMessage.startsWith(mySeat.name + ' ') : false) ||
        snap.currentTurnSeat === snap.mySeatIndex);

    if (amIInsertingBomb) {
      const key = `insert_bomb:${snap.drawPileCount}:${Boolean(snap.insertBombIsImplodingFaceUp)}`;
      if (this.activeModalKey !== key) {
        this.activeModalKey = key;
        this.renderInsertBombSheet(snap);
      }
      return;
    }

    // 2. Alter The Future Reorder Modal
    if (
      snap.phase === 'AlterFutureOrder' &&
      snap.currentTurnSeat === snap.mySeatIndex &&
      snap.alterFutureCards &&
      snap.alterFutureCards.length > 0
    ) {
      const key = `alter:${snap.alterFutureCards.map((c) => c.id).join(',')}`;
      if (this.activeModalKey !== key) {
        this.activeModalKey = key;
        this.alterOrderedCards = [...snap.alterFutureCards];
        this.alterSelectedIdx = null;
        this.renderAlterFutureSheet();
      }
      return;
    }

    // 3. Favor: Give 1 Card Modal
    if (this.isLocalPlayerFavorVictim(snap)) {
      const key = `favor_give:${snap.myHand.map((c) => c.id).join(',')}`;
      if (this.activeModalKey !== key) {
        this.activeModalKey = key;
        this.renderGiveFavorCardSheet(snap);
      }
      return;
    }

    // 4. Game Over Modal
    if (snap.phase === 'GameOver') {
      const key = `gameover:${snap.winnerSeat ?? -1}:${Boolean(mySeat?.isHost)}`;
      if (this.activeModalKey !== key) {
        this.activeModalKey = key;
        this.renderGameOverSheet(snap);
      }
      return;
    }

    this.activeModalKey = '';
    this.modalBackdropEl.classList.add('ek-hidden');
  }

  private renderInsertBombSheet(snap: RoomSnapshot): void {
    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet ek-sheet-narrow';
    this.modalSheetEl.innerHTML = '';

    const isImploding = Boolean(snap.insertBombIsImplodingFaceUp);
    const header = this.createSheetHeader(
      isImploding
        ? 'Giấu lại Mèo Sập Hầm (Lật ngửa)'
        : 'Lén giấu lại Mèo Nổ vào cọc bài',
      isImploding
        ? 'Cả bàn sẽ thấy khi lá này trồi lên đỉnh — chọn chỗ gài bẫy!'
        : 'Chọn vị trí hiểm trong cọc bài để gài bẫy người đi sau (chỉ mình bạn biết!)',
      undefined
    );

    const grid = document.createElement('div');
    grid.className = 'ek-slot-grid';

    const maxDepth = Math.min(5, snap.drawPileCount + 1);
    const options: Array<{ label: string; idx: number; accent: string }> = [];
    const ordinals = [
      'Trên đỉnh (Lá thứ 1)',
      'Vị trí thứ 2',
      'Vị trí thứ 3',
      'Vị trí thứ 4',
      'Vị trí thứ 5',
    ];
    for (let i = 0; i < maxDepth; i++) {
      options.push({
        label: ordinals[i],
        idx: i,
        accent: i === 0 ? 'ek-btn-crimson' : '',
      });
    }
    options.push({ label: 'Dưới đáy cùng', idx: 999, accent: 'ek-btn-amber' });
    options.push({ label: 'Nhét ngẫu nhiên', idx: -1, accent: 'ek-btn-violet' });

    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ek-btn ${opt.accent}`.trim();
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onInsertBomb(opt.idx);
      });
      grid.appendChild(btn);
    }

    this.modalSheetEl.append(header, grid);
  }

  private renderAlterFutureSheet(): void {
    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet ek-sheet-narrow';
    this.modalSheetEl.innerHTML = '';

    const header = this.createSheetHeader(
      'Sửa Tương Lai (Xếp thứ tự 3 lá đầu)',
      'Chạm 2 lá để đổi chỗ hoặc bấm mũi tên ◀ ▶ (#1 sẽ bị rút đầu tiên)',
      undefined
    );

    const row = document.createElement('div');
    row.className = 'ek-alter-row';

    this.alterOrderedCards.forEach((card, index) => {
      const meta = CARD_META[card.type];
      const slot = document.createElement('div');
      slot.className = 'ek-alter-slot';
      if (this.alterSelectedIdx === index) {
        slot.style.borderColor = 'var(--ek-crimson)';
        slot.style.background = '#ffe6c7';
      }

      const tag = document.createElement('div');
      tag.style.fontFamily = 'var(--font-display)';
      tag.style.fontWeight = '700';
      tag.style.fontSize = '0.84rem';
      tag.textContent = index === 0 ? '#1 Rút đầu tiên' : `#${index + 1}`;

      const img = document.createElement('img');
      img.src = getCardSpriteUrl(card.type, card.variant);
      img.alt = meta?.title ?? card.type;
      img.style.cursor = 'pointer';
      img.addEventListener('click', () => {
        this.cbs.onButtonSound();
        if (this.alterSelectedIdx === null) {
          this.alterSelectedIdx = index;
        } else if (this.alterSelectedIdx === index) {
          this.alterSelectedIdx = null;
        } else {
          const tmp = this.alterOrderedCards[this.alterSelectedIdx];
          this.alterOrderedCards[this.alterSelectedIdx] = this.alterOrderedCards[index];
          this.alterOrderedCards[index] = tmp;
          this.alterSelectedIdx = null;
        }
        this.renderAlterFutureSheet();
      });

      const nameCap = document.createElement('div');
      nameCap.style.fontFamily = 'var(--font-display)';
      nameCap.style.fontWeight = '700';
      nameCap.style.fontSize = '0.74rem';
      nameCap.style.textAlign = 'center';
      nameCap.textContent = meta?.title ?? card.type;

      const swapControls = document.createElement('div');
      swapControls.style.display = 'flex';
      swapControls.style.gap = '6px';

      const leftBtn = document.createElement('button');
      leftBtn.type = 'button';
      leftBtn.className = 'ek-btn ek-btn-sm';
      leftBtn.textContent = '◀';
      leftBtn.disabled = index === 0;
      leftBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        const tmp = this.alterOrderedCards[index - 1];
        this.alterOrderedCards[index - 1] = this.alterOrderedCards[index];
        this.alterOrderedCards[index] = tmp;
        this.alterSelectedIdx = null;
        this.renderAlterFutureSheet();
      });

      const rightBtn = document.createElement('button');
      rightBtn.type = 'button';
      rightBtn.className = 'ek-btn ek-btn-sm';
      rightBtn.textContent = '▶';
      rightBtn.disabled = index === this.alterOrderedCards.length - 1;
      rightBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        const tmp = this.alterOrderedCards[index + 1];
        this.alterOrderedCards[index + 1] = this.alterOrderedCards[index];
        this.alterOrderedCards[index] = tmp;
        this.alterSelectedIdx = null;
        this.renderAlterFutureSheet();
      });

      swapControls.append(leftBtn, rightBtn);
      slot.append(tag, img, nameCap, swapControls);
      row.appendChild(slot);
    });

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'ek-btn ek-btn-emerald ek-btn-lg';
    confirmBtn.style.width = '100%';
    confirmBtn.style.marginTop = '8px';
    confirmBtn.textContent = '✅ Chốt thứ tự cọc bài';
    confirmBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.cbs.onSubmitAlterFuture(this.alterOrderedCards.map((c) => c.id));
    });

    this.modalSheetEl.append(header, row, confirmBtn);
  }

  private renderGiveFavorCardSheet(snap: RoomSnapshot): void {
    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet';
    this.modalSheetEl.innerHTML = '';

    const requesterName =
      snap.favorRequesterSeat !== undefined
        ? snap.seats[snap.favorRequesterSeat]?.name ?? 'Đối thủ'
        : 'Đối thủ';

    const header = this.createSheetHeader(
      `Dâng 1 lá bài cho ${requesterName} (Xin Xỏ)`,
      `${requesterName} vừa dùng lá Xin Xỏ lên bạn — hãy tự chọn 1 lá trên tay để đưa`,
      undefined
    );

    const grid = document.createElement('div');
    grid.className = 'ek-card-picker-grid';

    for (const card of snap.myHand) {
      const meta = CARD_META[card.type];
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'ek-card-tile';
      tile.innerHTML = `
        <img src="${getCardSpriteUrl(card.type, card.variant)}" alt="${this.escapeHtml(meta.title)}" />
        <span>${this.escapeHtml(meta.title)}</span>
      `;
      tile.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onGiveFavorCard(card.id);
      });
      grid.appendChild(tile);
    }

    this.modalSheetEl.append(header, grid);
  }

  private renderGameOverSheet(snap: RoomSnapshot): void {
    this.modalBackdropEl.classList.remove('ek-hidden');
    this.modalSheetEl.className = 'ek-sheet ek-sheet-narrow';
    this.modalSheetEl.innerHTML = '';

    const winner =
      snap.winnerSeat !== null && snap.winnerSeat !== undefined
        ? snap.seats[snap.winnerSeat]
        : undefined;
    const didIWin = winner?.seatIndex === snap.mySeatIndex;
    const isHost = Boolean(snap.seats[snap.mySeatIndex]?.isHost);
    const av = getAvatarByIndex(winner?.avatarIndex ?? 0);

    const header = this.createSheetHeader(
      didIWin
        ? '🏆 Chiến Thắng! Bạn trụ lại cuối cùng!'
        : `💥 Bay Màu! ${winner?.name ?? 'Đối thủ'} thắng ván này!`,
      snap.statusMessage,
      undefined
    );

    const body = document.createElement('div');
    body.style.display = 'flex';
    body.style.flexDirection = 'column';
    body.style.alignItems = 'center';
    body.style.gap = '12px';

    const portrait = document.createElement('img');
    portrait.src = av.url;
    portrait.alt = winner?.name ?? 'Người chiến thắng';
    portrait.style.width = '96px';
    portrait.style.height = '96px';
    portrait.style.borderRadius = '50%';
    portrait.style.border = '3.5px solid var(--ek-plum-ink)';
    portrait.style.background = '#241a33';
    portrait.style.objectFit = 'cover';

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.flexWrap = 'wrap';
    btnRow.style.gap = '10px';
    btnRow.style.justifyContent = 'center';
    btnRow.style.width = '100%';

    if (isHost) {
      const rematchBtn = document.createElement('button');
      rematchBtn.type = 'button';
      rematchBtn.className = 'ek-btn ek-btn-crimson ek-btn-lg';
      rematchBtn.textContent = '🔄 Chơi Lại Ván Mới';
      rematchBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onStartMatch();
      });

      const setupBtn = document.createElement('button');
      setupBtn.type = 'button';
      setupBtn.className = 'ek-btn ek-btn-amber';
      setupBtn.textContent = '⚙️ Về Phòng Chờ';
      setupBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        this.cbs.onReturnToLobby();
      });

      btnRow.append(rematchBtn, setupBtn);
    }

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.className = 'ek-btn ek-btn-dark';
    homeBtn.textContent = '🏠 Trang Chủ';
    homeBtn.addEventListener('click', () => {
      this.cbs.onButtonSound();
      this.cbs.onLeaveToHome();
    });
    btnRow.appendChild(homeBtn);

    body.append(portrait, btnRow);
    this.modalSheetEl.append(header, body);
  }

  // ===========================================================================
  // HELPERS
  // ===========================================================================

  private buildAvatarPickerRow(onChange: () => void): HTMLElement {
    const row = document.createElement('div');
    row.className = 'ek-picker-row';
    const av = getAvatarByIndex(this.prefs.avatarIndex);

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'ek-btn ek-btn-sm';
    prevBtn.textContent = '◀';

    const preview = document.createElement('div');
    preview.className = 'ek-picker-preview';
    const img = document.createElement('img');
    img.src = av.url;
    img.alt = av.name;
    const label = document.createElement('div');
    label.className = 'ek-picker-name';
    label.textContent = av.name;
    preview.append(img, label);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ek-btn ek-btn-sm';
    nextBtn.textContent = '▶';

    const step = (delta: number) => {
      this.cbs.onButtonSound();
      this.prefs.avatarIndex =
        (this.prefs.avatarIndex + delta + AVATAR_LIST.length) % AVATAR_LIST.length;
      const updated = getAvatarByIndex(this.prefs.avatarIndex);
      img.src = updated.url;
      img.alt = updated.name;
      label.textContent = updated.name;
      onChange();
    };

    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));

    row.append(prevBtn, preview, nextBtn);
    return row;
  }

  private buildArmPickerRow(onChange: () => void): HTMLElement {
    const row = document.createElement('div');
    row.className = 'ek-picker-row';
    const arm = getArmByIndex(this.prefs.armIndex);

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'ek-btn ek-btn-sm';
    prevBtn.textContent = '◀';

    const label = document.createElement('div');
    label.className = 'ek-picker-name';
    label.textContent = `🐾 ${arm.name}`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ek-btn ek-btn-sm';
    nextBtn.textContent = '▶';

    const step = (delta: number) => {
      this.cbs.onButtonSound();
      this.prefs.armIndex =
        (this.prefs.armIndex + delta + ARM_LIST.length) % ARM_LIST.length;
      const updated = getArmByIndex(this.prefs.armIndex);
      label.textContent = `🐾 ${updated.name}`;
      onChange();
    };

    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));

    row.append(prevBtn, label, nextBtn);
    return row;
  }

  private createSheetHeader(
    title: string,
    subtitle: string,
    onClose?: () => void
  ): HTMLElement {
    const h = document.createElement('div');
    h.className = 'ek-sheet-header';
    const textWrap = document.createElement('div');
    textWrap.innerHTML = `
      <h2 class="ek-sheet-title">${this.escapeHtml(title)}</h2>
      <p class="ek-sheet-subtitle">${this.escapeHtml(subtitle)}</p>
    `;
    h.appendChild(textWrap);

    if (onClose) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'ek-btn ek-btn-dark ek-btn-sm';
      closeBtn.textContent = 'Đóng';
      closeBtn.addEventListener('click', () => {
        this.cbs.onButtonSound();
        onClose();
      });
      h.appendChild(closeBtn);
    }

    return h;
  }

  private closeCustomModal(): void {
    this.customModalRender = null;
    if (this.snapshot) {
      this.syncMatchPhaseModals(this.snapshot);
    } else {
      this.modalBackdropEl.classList.add('ek-hidden');
    }
  }

  private buildInviteUrl(roomCode: string): string {
    const host = window.location.hostname;
    const isLoopback = host === 'localhost' || host === '127.0.0.1';
    const base =
      isLoopback && this.lanBaseUrl ? this.lanBaseUrl : window.location.origin;
    return `${base.replace(/\/$/, '')}/?room=${encodeURIComponent(roomCode)}`;
  }

  private async fetchLanInfo(): Promise<void> {
    try {
      const res = await fetch('/api/lan-info');
      if (!res.ok) return;
      const data = (await res.json()) as { lanUrls?: string[] };
      if (Array.isArray(data.lanUrls) && data.lanUrls.length > 0) {
        this.lanBaseUrl = data.lanUrls[0];
        if (this.snapshot && this.snapshot.phase === 'Lobby') {
          this.renderWaitingRoomIfChanged(this.snapshot);
        }
      }
    } catch {
      // Safe fallback to window.location.origin
    }
  }

  private extractUrlRoomCode(): string {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = (params.get('room') ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      return raw.slice(0, 4);
    } catch {
      return '';
    }
  }

  private loadInitialPreferences(): LobbyPreferences {
    const token = readOrCreateToken();
    try {
      const rawSavedName = localStorage.getItem(STORAGE_KEYS.name);
      const savedName =
        !rawSavedName || rawSavedName === 'Cat Hero' ? 'Hoàng Thượng' : rawSavedName;
      const avatarIndex = Math.max(
        0,
        Number(localStorage.getItem(STORAGE_KEYS.avatar) ?? 0) || 0
      );
      const armIndex = Math.max(
        0,
        Number(localStorage.getItem(STORAGE_KEYS.arm) ?? 0) || 0
      );
      const rawTheme = localStorage.getItem(STORAGE_KEYS.theme) as ThemeType | null;
      const theme: ThemeType =
        rawTheme && (ALL_THEMES as readonly string[]).includes(rawTheme)
          ? rawTheme
          : 'GameNight';
      const rawMode = localStorage.getItem(STORAGE_KEYS.mode) as DeckMode | null;
      const deckMode: DeckMode =
        rawMode && (ALL_DECK_MODES as readonly string[]).includes(rawMode)
          ? rawMode
          : 'FullChaos';
      const rawBots = localStorage.getItem(STORAGE_KEYS.bots);
      const fillWithBots = rawBots === null ? true : rawBots === '1';

      return {
        playerToken: token,
        name: savedName,
        avatarIndex,
        armIndex,
        theme,
        deckMode,
        fillWithBots,
      };
    } catch {
      return {
        playerToken: token,
        name: 'Hoàng Thượng',
        avatarIndex: 0,
        armIndex: 0,
        theme: 'GameNight',
        deckMode: 'FullChaos',
        fillWithBots: true,
      };
    }
  }

  private savePreferences(): void {
    try {
      localStorage.setItem(STORAGE_KEYS.name, this.prefs.name);
      localStorage.setItem(STORAGE_KEYS.avatar, String(this.prefs.avatarIndex));
      localStorage.setItem(STORAGE_KEYS.arm, String(this.prefs.armIndex));
      localStorage.setItem(STORAGE_KEYS.theme, this.prefs.theme);
      localStorage.setItem(STORAGE_KEYS.mode, this.prefs.deckMode);
      localStorage.setItem(STORAGE_KEYS.bots, this.prefs.fillWithBots ? '1' : '0');
    } catch {
      // Ignore private-browsing storage quota errors
    }
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
