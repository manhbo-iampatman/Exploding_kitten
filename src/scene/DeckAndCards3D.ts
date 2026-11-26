import * as THREE from 'three';
import {
  isCatCard,
  type CardInstance,
  type CardType,
  type MatchPhase,
  type RoomSnapshot,
  type ThemeType
} from '../shared/types';
import * as AssetManifest from '../shared/assetManifest';
import { ModelCache, NOOP_RAYCAST } from './ModelCache';
import type { TableScene3D } from './TableScene3D';
import { TweenEngine } from './TweenEngine';

export interface DeckAndCardsCallbacks {
  onPlaySingleCard: (card: CardInstance) => void;
  onSelectionChanged: (selected: CardInstance[]) => void;
  onDrawPileClicked: () => void;
}

interface CardVisual3D {
  card: CardInstance;
  root: THREE.Group;
  flipPivot: THREE.Group;
  frontMesh: THREE.Mesh;
  frontMat: THREE.MeshBasicMaterial;
  backMesh: THREE.Mesh;
  backMat: THREE.MeshBasicMaterial;
  glowMesh: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  comboBadge: THREE.Sprite;
  hitMesh: THREE.Mesh;
  faceUp: boolean;
  playable: boolean;
  boundTheme: ThemeType;
}

const CARD_W = 0.24;
const CARD_H = 0.34;
const CARD_D = 0.005;
const MAX_DISCARD_VISUALS = 16;

const CARD_ACCENT_HEX: Record<CardType, string> = {
  ExplodingKitten: '#eb3324',
  ImplodingKitten: '#a82eff',
  Defuse: '#3dcc4d',
  StreakingKitten: '#ff7033',
  Nope: '#e02438',
  Attack: '#f5801f',
  TargetedAttack: '#ff3b2e',
  Skip: '#2e8ff2',
  SuperSkip: '#24c8ff',
  Favor: '#d4a838',
  Shuffle: '#d6a64c',
  SeeTheFuture: '#e038ad',
  AlterTheFuture: '#ff66e6',
  Reverse: '#26ebd9',
  DrawFromTheBottom: '#42b8e6',
  CatomicBomb: '#94f524',
  SwapTopAndBottom: '#f29e38',
  Tacocat: '#f2c22e',
  Cattermelon: '#59c247',
  HairyPotatoCat: '#b88047',
  BeardCat: '#8f85a3',
  RainbowRalphingCat: '#945ceb',
  FeralCat: '#f57047'
};

function pickManifestSpriteUrl(mapObj: unknown, key: string, variant = 0): string | null {
  if (!mapObj || typeof mapObj !== 'object') return null;
  const entry = (mapObj as Record<string, unknown>)[key];
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (Array.isArray(entry) && entry.length > 0) {
    const valid = entry.filter((s): s is string => typeof s === 'string' && s.length > 0);
    if (valid.length > 0) {
      return valid[Math.abs(variant) % valid.length];
    }
  }
  return null;
}

function resolveCardFrontUrl(type: CardType, variant: number): string | null {
  const m = AssetManifest as Record<string, unknown>;
  return pickManifestSpriteUrl(m.CARD_SPRITES, type, variant);
}

function resolveCardBackUrl(theme: ThemeType): string | null {
  const m = AssetManifest as Record<string, unknown>;
  return pickManifestSpriteUrl(m.CARDBACK_SPRITES, theme, 0);
}

const VI_CARD_FALLBACK_META: Record<CardType, { title: string; subtitle: string }> = {
  ExplodingKitten: { title: 'Mèo Nổ', subtitle: 'Dính là bay màu ngay nếu không có Gỡ Bom!' },
  Defuse: { title: 'Gỡ Bom', subtitle: 'Hóa giải Mèo Nổ và lén gài lại vào cọc bài' },
  Nope: { title: 'Không! (Nope)', subtitle: 'Chặn đứng mọi lá hành động hoặc Combo vừa đánh' },
  Attack: { title: 'Tấn Công', subtitle: 'Kết thúc lượt không cần rút, ép người kế đi +2 lượt' },
  Skip: { title: 'Bỏ Lượt', subtitle: 'Kết thúc ngay 1 lượt mà không cần rút bài' },
  Favor: { title: 'Xin Xỏ', subtitle: 'Ép 1 người chơi khác phải tự chọn dâng 1 lá bài' },
  Shuffle: { title: 'Xào Bài', subtitle: 'Xào trộn tung cọc bài rút ngẫu nhiên' },
  SeeTheFuture: { title: 'Xem Tương Lai', subtitle: 'Nhìn lén 3 lá đầu tiên trên đỉnh cọc bài' },
  Tacocat: { title: 'Mèo Taco', subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ' },
  Cattermelon: { title: 'Mèo Dưa Hấu', subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ' },
  HairyPotatoCat: { title: 'Mèo Khoai Tây', subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ' },
  BeardCat: { title: 'Mèo Râu Xồm', subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ' },
  RainbowRalphingCat: { title: 'Mèo Cầu Vồng', subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ' },
  FeralCat: { title: 'Mèo Hoang', subtitle: 'Lá đa năng ghép được với bất kỳ loài Mèo nào' },
  ImplodingKitten: { title: 'Mèo Sập Hầm', subtitle: 'Lần 1 lật ngửa nhét lại; lần 2 rút trúng nổ không thể gỡ!' },
  Reverse: { title: 'Đảo Chiều', subtitle: 'Đổi ngược chiều vòng đánh và kết thúc 1 lượt' },
  DrawFromTheBottom: { title: 'Rút Đáy', subtitle: 'Rút lá dưới đáy cọc bài thay vì trên đỉnh' },
  TargetedAttack: { title: 'Chỉ Mặt Tấn Công', subtitle: 'Chỉ định thẳng bất kỳ ai trên bàn chịu +2 lượt' },
  AlterTheFuture: { title: 'Sửa Tương Lai', subtitle: 'Xem 3 lá đầu và tự tay xếp lại thứ tự' },
  StreakingKitten: { title: 'Mèo Ôm Bom', subtitle: 'Cầm trên tay giúp giữ ngầm 1 Mèo Nổ không bị nổ!' },
  SuperSkip: { title: 'Siêu Bỏ Lượt', subtitle: 'Thoát sạch toàn bộ số lượt đang bị Tấn Công cộng dồn' },
  CatomicBomb: { title: 'Bom Hạt Nhân Mèo', subtitle: 'Gom sạch Mèo Nổ trong cọc bài dồn hết lên đỉnh!' },
  SwapTopAndBottom: { title: 'Tráo Đầu Đuôi', subtitle: 'Đổi chỗ lá trên đỉnh và lá dưới đáy cọc bài' }
};

function resolveCardTitle(type: CardType): string {
  const m = AssetManifest as Record<string, unknown>;
  const metaMap = m.CARD_META as Record<string, { title?: string }> | undefined;
  const fromMeta = metaMap?.[type]?.title;
  if (fromMeta && /[^\u0000-\u007f]/.test(fromMeta)) return fromMeta;
  return VI_CARD_FALLBACK_META[type]?.title ?? fromMeta ?? type;
}

function resolveCardSubtitle(type: CardType): string {
  const m = AssetManifest as Record<string, unknown>;
  const metaMap = m.CARD_META as Record<string, { subtitle?: string }> | undefined;
  const fromMeta = metaMap?.[type]?.subtitle;
  if (fromMeta && /[^\u0000-\u007f]/.test(fromMeta)) return fromMeta;
  return VI_CARD_FALLBACK_META[type]?.subtitle ?? fromMeta ?? '';
}

/**
 * 3D Draw Pile, 3D Explodometer Danger Gauge, Discard Pile, CW/CCW Turn Ring,
 * and Unified Mobile-Touch + Desktop-Mouse 3D Curved Hand Fan for Three.js.
 */
export class DeckAndCards3D {
  private readonly tableScene: TableScene3D;
  private readonly root = new THREE.Group();

  private callbacks: DeckAndCardsCallbacks = {
    onPlaySingleCard: () => {},
    onSelectionChanged: () => {},
    onDrawPileClicked: () => {}
  };

  // Shared geometries & procedural textures
  private readonly cardFaceGeom = new THREE.PlaneGeometry(CARD_W * 0.99, CARD_H * 0.99);
  private readonly cardCoreGeom = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D);
  private readonly cardGlowGeom = new THREE.PlaneGeometry(CARD_W + 0.052, CARD_H + 0.054);
  private readonly cardHitGeom = new THREE.PlaneGeometry(CARD_W + 0.025, CARD_H + 0.03);
  private readonly cardCoreMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe2,
    roughness: 0.72,
    metalness: 0.02
  });
  private readonly invisibleHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  private readonly glowRimTex: THREE.CanvasTexture;
  private readonly comboBadgeTex: THREE.CanvasTexture;
  private readonly fallbackFrontCache = new Map<string, THREE.CanvasTexture>();
  private readonly fallbackBackCache = new Map<ThemeType, THREE.CanvasTexture>();

  // Draw Pile + Explodometer + Turn Direction Ring + Discard Pile
  private readonly drawPileGroup = new THREE.Group();
  private drawStackMesh!: THREE.Mesh;
  private drawTopFaceMesh!: THREE.Mesh;
  private drawTopFaceMat!: THREE.MeshBasicMaterial;
  private drawHitMesh!: THREE.Mesh;
  private drawCountSprite!: THREE.Sprite;
  private drawCountCanvas!: HTMLCanvasElement;
  private drawCountTex!: THREE.CanvasTexture;
  private drawHighlightRing!: THREE.Mesh;
  private drawHighlightMat!: THREE.MeshBasicMaterial;
  private drawPromptSprite!: THREE.Sprite;
  private implodingAuraMesh!: THREE.Mesh;
  private implodingAuraMat!: THREE.MeshBasicMaterial;
  private implodingWarnSprite!: THREE.Sprite;

  private readonly explodometerGroup = new THREE.Group();
  private explodometerNeedlePivot!: THREE.Group;
  private explodometerLabelSprite!: THREE.Sprite;
  private explodometerCanvas!: HTMLCanvasElement;
  private explodometerTex!: THREE.CanvasTexture;
  private targetBombRisk01 = 0;
  private smoothedBombRisk01 = 0;
  private lastRiskLabelPct = -1;

  private readonly turnRingGroup = new THREE.Group();
  private turnRingMesh!: THREE.Mesh;
  private turnRingMat!: THREE.MeshBasicMaterial;
  private turnDirection: 1 | -1 = 1;
  private turnRingAngle = 0;
  private turnFlipBoostTimer = 0;

  private readonly discardGroup = new THREE.Group();
  private readonly discardVisuals: CardVisual3D[] = [];
  private lastDiscardSignature = '';

  // Local Player 3D Curved Hand Fan + Pointer/Touch Interaction
  private readonly handGroup = new THREE.Group();
  private readonly handCards: CardVisual3D[] = [];
  private readonly selectedComboIds = new Set<string>();
  private readonly flyingGroup = new THREE.Group();
  private stfPreviewGroup: THREE.Group | null = null;
  private stfHoldTimer = 0;
  private stfCards: CardVisual3D[] = [];

  private touchActionHintSprite!: THREE.Sprite;
  private hoveredViRibbonSprite!: THREE.Sprite;
  private hoveredViRibbonMat!: THREE.SpriteMaterial;
  private readonly hoveredViRibbonCache = new Map<CardType, THREE.CanvasTexture>();

  private currentTheme: ThemeType = 'GameNight';
  private currentPhase: MatchPhase = 'Lobby';
  private hand3DVisible = true;
  private drawCount = 0;
  private lastDrawnCountLabel = -999;
  private canDrawNow = false;
  private topRevealedImploding = false;
  private canPlayPredicate: (card: CardInstance) => boolean = () => false;

  // Unified PointerEvent state (Touch + Mouse)
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private hoveredCardId: string | null = null;
  private touchInspectedCardId: string | null = null;
  private activePointerId: number | null = null;
  private activePointerType: string = 'mouse';
  private pressedCard: CardVisual3D | null = null;
  private pressedDrawPile = false;
  private dragStarted = false;
  private pointerDownClient = new THREE.Vector2();
  private pointerCurrClient = new THREE.Vector2();
  private dragWorldPos = new THREE.Vector3();

  // Reusable scratch math objects
  private readonly _camRight = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _camForward = new THREE.Vector3();
  private readonly _basisMat = new THREE.Matrix4();

  constructor(tableScene: TableScene3D) {
    this.tableScene = tableScene;
    this.root.name = 'EK2_DeckAndCards3D';
    this.tableScene.scene.add(this.root);

    this.glowRimTex = this.createGlowBorderTexture();
    this.comboBadgeTex = this.createPillBadgeTexture('ĐÃ CHỌN COMBO', '#1ee8ff', '#071b29');

    this.root.add(this.turnRingGroup);
    this.root.add(this.drawPileGroup);
    this.root.add(this.explodometerGroup);
    this.root.add(this.discardGroup);
    this.root.add(this.handGroup);
    this.root.add(this.flyingGroup);

    this.buildDrawPileVisuals();
    this.buildExplodometerVisuals();
    this.buildTurnDirectionRing();
    this.buildTouchActionHintSprite();
    this.buildHoveredViRibbonSprite();
    this.bindPointerEvents();

    this.tableScene.onFrame((dt, elapsed) => {
      TweenEngine.update(dt, elapsed);
      this.updateFrame(dt, elapsed);
    });

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          this.refreshAllVietnameseCanvasesAfterFontLoad();
        })
        .catch(() => {});
    }
  }

  private refreshAllVietnameseCanvasesAfterFontLoad(): void {
    this.repaintExistingPillTex(this.comboBadgeTex, 'ĐÃ CHỌN COMBO', '#1ee8ff', '#071b29');
    const promptMat = this.drawPromptSprite.material as THREE.SpriteMaterial;
    if (promptMat.map) {
      this.repaintExistingPillTex(promptMat.map as THREE.CanvasTexture, 'RÚT BÀI', '#12b866', '#ffffff', {
        fontPx: 46,
        textStrokeHex: '#041f12',
        borderHex: '#9effcf'
      });
    }
    const warnMat = this.implodingWarnSprite.material as THREE.SpriteMaterial;
    if (warnMat.map) {
      this.repaintExistingPillTex(warnMat.map as THREE.CanvasTexture, 'SẬP HẦM NGAY ĐỈNH!', '#e066ff', '#210733');
    }
    const hintMat = this.touchActionHintSprite.material as THREE.SpriteMaterial;
    if (hintMat.map) {
      this.repaintExistingPillTex(hintMat.map as THREE.CanvasTexture, 'CHẠM LẦN NỮA ĐỂ ĐÁNH', '#ffe359', '#1c1204');
    }

    this.lastDrawnCountLabel = -999;
    this.lastRiskLabelPct = -1;
    this.refreshDrawPileGeometry(false);
    this.updateExplodometer(this.targetBombRisk01, 0);

    for (const tex of this.hoveredViRibbonCache.values()) tex.dispose();
    this.hoveredViRibbonCache.clear();
  }

  private repaintExistingPillTex(
    tex: THREE.CanvasTexture,
    label: string,
    bgHex: string,
    fgHex: string,
    options?: { fontPx?: number; textStrokeHex?: string; borderHex?: string }
  ): void {
    const canvas = tex.image as HTMLCanvasElement | undefined;
    if (!canvas || typeof canvas.getContext !== 'function') return;
    this.paintPillBadgeCanvas(canvas, label, bgHex, fgHex, options);
    tex.needsUpdate = true;
  }

  public setCallbacks(cbs: DeckAndCardsCallbacks): void {
    this.callbacks = cbs;
  }

  public setHand3DVisible(visible: boolean): void {
    this.hand3DVisible = Boolean(visible);
    const show3DHand = this.hand3DVisible && this.currentPhase !== 'Lobby';
    this.handGroup.visible = show3DHand;

    if (!show3DHand) {
      this.hoveredCardId = null;
      this.touchInspectedCardId = null;
      this.pressedCard = null;
      this.dragStarted = false;
      if (this.drawPromptSprite) this.drawPromptSprite.visible = false;
      if (this.touchActionHintSprite) this.touchActionHintSprite.visible = false;
      if (this.hoveredViRibbonSprite) this.hoveredViRibbonSprite.visible = false;
    }
  }

  public isHand3DVisible(): boolean {
    return this.hand3DVisible;
  }

  public syncSnapshot(
    snapshot: RoomSnapshot,
    canPlayCard: (card: CardInstance) => boolean,
    canDraw: boolean
  ): void {
    const themeChanged = this.currentTheme !== snapshot.theme;
    this.currentTheme = snapshot.theme;
    this.currentPhase = snapshot.phase;
    this.canPlayPredicate = canPlayCard;
    this.canDrawNow = canDraw && snapshot.drawPileCount > 0 && snapshot.phase !== 'Lobby';

    const inLobby = snapshot.phase === 'Lobby';
    this.drawPileGroup.visible = !inLobby;
    this.explodometerGroup.visible = !inLobby;
    this.turnRingGroup.visible = !inLobby;
    this.discardGroup.visible = !inLobby;
    this.handGroup.visible = !inLobby && this.hand3DVisible;

    // 1. Sync Draw Pile count, theme back, & Face-Up Imploding Kitten top alert
    this.drawCount = Math.max(0, snapshot.drawPileCount);
    this.topRevealedImploding = Boolean(snapshot.topCardRevealedImploding) && this.drawCount > 0;
    this.refreshDrawPileGeometry(themeChanged);

    // 2. Sync 3D Explodometer Danger Gauge
    this.updateExplodometer(snapshot.bombRisk01, snapshot.bombsRemaining);

    // 3. Sync Turn Direction Ring
    if (snapshot.turnDirection !== this.turnDirection) {
      this.setTurnDirection(snapshot.turnDirection, true);
    } else {
      this.setTurnDirection(snapshot.turnDirection, false);
    }

    // 4. Sync Discard Pile top cards
    this.syncDiscardPile(snapshot.discardTopCards ?? [], themeChanged);

    // 5. Sync Local Player 3D Curved Hand Fan
    this.syncLocalHand(snapshot.myHand ?? [], themeChanged);
  }

  public getSelectedComboCards(): CardInstance[] {
    const result: CardInstance[] = [];
    for (const cv of this.handCards) {
      if (this.selectedComboIds.has(cv.card.id)) {
        result.push(cv.card);
      }
    }
    return result;
  }

  public clearComboSelection(): void {
    if (this.selectedComboIds.size === 0) return;
    this.selectedComboIds.clear();
    for (const cv of this.handCards) {
      cv.comboBadge.visible = false;
    }
    this.callbacks.onSelectionChanged([]);
  }

  public animateCardDraw(seatIndex: number, mySeatIndex: number, card?: CardInstance): void {
    const startPos = this.getDrawTopWorldPos();
    const startQuat = this.getTableFlatQuaternion(0);

    const visualCard: CardInstance = card ?? {
      id: `anim_draw_${Date.now()}`,
      type: 'Tacocat',
      variant: 0
    };
    const revealFace = seatIndex === mySeatIndex && Boolean(card);
    const cv = this.createCardVisual(visualCard, false);
    cv.hitMesh.raycast = NOOP_RAYCAST;
    cv.root.position.copy(startPos);
    cv.root.quaternion.copy(startQuat);
    this.flyingGroup.add(cv.root);

    let endPos: THREE.Vector3;
    let endQuat: THREE.Quaternion;

    if (seatIndex === mySeatIndex) {
      if (this.hand3DVisible) {
        const slot = this.computeHandSlotPose(
          Math.max(0, this.handCards.length - 1),
          Math.max(1, this.handCards.length)
        );
        endPos = slot.pos;
        endQuat = slot.quat;
      } else {
        const portal = this.computeDockPortalWorldPose();
        endPos = portal.pos;
        endQuat = portal.quat;
      }
      if (revealFace) {
        this.setCardFaceUp(cv, true, true);
      }
    } else {
      endPos = this.tableScene.getSeatWorldAnchor(seatIndex).clone().add(new THREE.Vector3(0, 0.16, 0));
      endQuat = startQuat.clone();
    }

    const ctrl = startPos.clone().lerp(endPos, 0.5).add(new THREE.Vector3(0, 0.30, 0));
    TweenEngine.moveBezier(cv.root, startPos, ctrl, endPos, startQuat, endQuat, 0.42, 'outQuad', () => {
      this.disposeCardVisual(cv);
    });
  }

  public animateCardPlay(seatIndex: number, mySeatIndex: number, card: CardInstance): void {
    let startPos: THREE.Vector3;
    if (seatIndex === mySeatIndex) {
      if (this.hand3DVisible) {
        const centerSlot = this.computeHandSlotPose(0, 1);
        startPos = centerSlot.pos;
      } else {
        startPos = this.computeDockPortalWorldPose().pos;
      }
    } else {
      startPos = this.tableScene.getSeatWorldAnchor(seatIndex).clone().add(new THREE.Vector3(0, 0.22, 0));
    }

    const startQuat = this.tableScene.camera.quaternion.clone();
    const yawRad = ((Math.random() * 36 - 18) * Math.PI) / 180;
    const endQuat = this.getTableFlatQuaternion(yawRad);
    const endPos = this.getDiscardTopWorldPos().add(new THREE.Vector3(0, 0.005, 0));
    const ctrl = startPos.clone().lerp(endPos, 0.5).add(new THREE.Vector3(0, 0.34, 0));

    const cv = this.createCardVisual(card, true);
    cv.hitMesh.raycast = NOOP_RAYCAST;
    cv.root.position.copy(startPos);
    cv.root.quaternion.copy(startQuat);
    this.flyingGroup.add(cv.root);

    TweenEngine.moveBezier(cv.root, startPos, ctrl, endPos, startQuat, endQuat, 0.34, 'outQuad', () => {
      this.disposeCardVisual(cv);
    });
  }

  public animateShuffle(): void {
    const origin = this.getDrawTopWorldPos();
    const flatQuat = this.getTableFlatQuaternion(0);

    for (let i = 0; i < 6; i++) {
      const dummy = this.createCardVisual({ id: `shuf_${i}`, type: 'Shuffle', variant: 0 }, false);
      dummy.hitMesh.raycast = NOOP_RAYCAST;
      dummy.root.position.copy(origin).add(new THREE.Vector3(0, i * 0.004, 0));
      dummy.root.quaternion.copy(flatQuat);
      this.flyingGroup.add(dummy.root);

      const side = i % 2 === 0 ? -1 : 1;
      const splitPos = origin.clone().add(new THREE.Vector3(side * 0.18, 0.14 + (i >> 1) * 0.015, 0));
      TweenEngine.moveWorld(dummy.root, splitPos, 0.19, 'outQuad', () => {
        TweenEngine.delay(i * 0.038, () => {
          const ctrl = origin.clone().add(new THREE.Vector3(0, 0.28, side * 0.07));
          TweenEngine.moveBezier(
            dummy.root,
            splitPos,
            ctrl,
            origin,
            dummy.root.quaternion.clone(),
            flatQuat,
            0.23,
            'inOutCubic',
            () => this.disposeCardVisual(dummy)
          );
        });
      });
    }

    TweenEngine.punchScale(this.drawPileGroup, new THREE.Vector3(0.08, 0.14, 0.08), 0.32);
  }

  public setTurnDirection(direction: 1 | -1, animateFlip = false): void {
    this.turnDirection = direction < 0 ? -1 : 1;
    if (this.turnRingMesh) {
      this.turnRingMesh.scale.x = this.turnDirection < 0 ? -1.16 : 1.16;
      this.turnRingMesh.scale.y = 1.16;
    }
    if (animateFlip) {
      this.turnFlipBoostTimer = 0.65;
      TweenEngine.punchScale(this.turnRingGroup, new THREE.Vector3(0.14, 0, 0.14), 0.3);
    }
  }

  public showSeeTheFuture3D(cards: CardInstance[], durationSec = 4.0): void {
    this.clearSeeTheFuture3D();
    if (!cards || cards.length === 0) return;

    const group = new THREE.Group();
    group.name = 'STF_3D_Preview';
    this.root.add(group);
    this.stfPreviewGroup = group;
    this.stfHoldTimer = Math.max(1.2, durationSec);

    const count = Math.min(3, cards.length);
    const deckOrigin = this.getDrawTopWorldPos();
    const flatQuat = this.getTableFlatQuaternion(0);

    for (let i = 0; i < count; i++) {
      const cv = this.createCardVisual(cards[i], false);
      cv.hitMesh.raycast = NOOP_RAYCAST;
      cv.glowMesh.visible = true;
      cv.glowMat.color.setHex(i === 0 ? 0xff4dd2 : 0x9d6bff);
      cv.glowMat.opacity = 0.92;

      const stfLabels = ['#1 TRÊN ĐỈNH', '#2 KẾ TIẾP', '#3 THỨ BA'];
      const orderBadge = this.createOrderTagSprite(
        stfLabels[i] ?? `#${i + 1}`,
        i === 0 ? '#ffe04d' : '#dec4ff'
      );
      orderBadge.position.set(0, CARD_H * 0.59, 0.008);
      cv.flipPivot.add(orderBadge);

      cv.root.position.copy(deckOrigin).add(new THREE.Vector3(0, (count - i) * 0.004, 0));
      cv.root.quaternion.copy(flatQuat);
      group.add(cv.root);
      this.stfCards.push(cv);

      const targetPose = this.computeStfCardPose(i, count, 0);
      cv.root.scale.setScalar(targetPose.scale);
      const ctrl = deckOrigin.clone().lerp(targetPose.pos, 0.5).add(new THREE.Vector3(0, 0.25, 0));

      TweenEngine.delay(i * 0.07, () => {
        TweenEngine.moveBezier(
          cv.root,
          cv.root.position.clone(),
          ctrl,
          targetPose.pos,
          flatQuat,
          targetPose.quat,
          0.35,
          'outBack'
        );
        this.setCardFaceUp(cv, true, true);
      });
    }
  }

  // ============================================================================
  // PER-FRAME ANIMATION, HOVER TILT, DRAG FOLLOW, & GAUGE NEEDLE
  // ============================================================================

  private updateFrame(dt: number, elapsed: number): void {
    const drawPos = this.tableScene.drawPilePos;
    const discPos = this.tableScene.discardPilePos;
    this.drawPileGroup.position.copy(drawPos);
    this.discardGroup.position.copy(discPos);

    // Position Explodometer beside Draw Pile toward Screen-Left (camera basis safe!)
    this.extractCameraBasis();
    const horizRight = this._camRight.clone().setY(0).normalize();
    const horizAway = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), horizRight).normalize();
    this.explodometerGroup.position
      .copy(drawPos)
      .addScaledVector(horizRight, -0.34)
      .addScaledVector(horizAway, 0.14);
    this.explodometerGroup.lookAt(
      this.tableScene.camera.position.x,
      this.explodometerGroup.position.y + 0.12,
      this.tableScene.camera.position.z
    );

    // Center Turn Direction Ring between Draw & Discard piles
    this.turnRingGroup.position.set(
      (drawPos.x + discPos.x) * 0.5,
      drawPos.y - 0.005,
      (drawPos.z + discPos.z) * 0.5
    );

    // 1. Draw Pile Turn Highlight Pulse
    // In Mobile 2D Dock mode (!this.hand3DVisible), keep only the clean "X LÁ" badge + glowing emerald ring
    // so two pills never stack above the deck alongside the dedicated 2D "🎴 Rút bài" thumb button.
    const showDrawPrompt3D = this.canDrawNow && this.hand3DVisible;
    this.drawHighlightRing.visible = this.canDrawNow;
    this.drawPromptSprite.visible = showDrawPrompt3D;
    if (this.canDrawNow) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.6);
      const rs = 1.0 + pulse * 0.08;
      this.drawHighlightRing.scale.set(rs, rs, 1);
      this.drawHighlightMat.opacity = 0.55 + pulse * 0.38;
      if (showDrawPrompt3D) {
        const sh = this.getDrawStackHeight(this.drawCount);
        this.drawPromptSprite.position.set(0, sh + 0.25 + pulse * 0.02, 0);
      }
    }

    // 2. Imploding Kitten Top Warning Pulse
    this.implodingAuraMesh.visible = this.topRevealedImploding;
    this.implodingWarnSprite.visible = this.topRevealedImploding;
    if (this.topRevealedImploding) {
      const p = 0.5 + 0.5 * Math.sin(elapsed * 6.8);
      const sc = 1.0 + p * 0.11;
      this.implodingAuraMesh.scale.set(sc, sc, 1);
      this.implodingAuraMat.opacity = 0.62 + p * 0.36;
    }

    // 3. 3D Explodometer Needle Sweep & High-Risk Tremble
    const smoothK = 1 - Math.exp(-10 * dt);
    this.smoothedBombRisk01 += (this.targetBombRisk01 - this.smoothedBombRisk01) * smoothK;
    const trembleRad =
      this.targetBombRisk01 >= 0.5
        ? Math.sin(elapsed * 42) * 0.072 * this.targetBombRisk01
        : 0;
    // +68 deg (left = green safe) -> -68 deg (right = red danger)
    const zRad = THREE.MathUtils.degToRad(68 - 136 * this.smoothedBombRisk01) + trembleRad;
    this.explodometerNeedlePivot.rotation.z = zRad;

    // 4. Turn Direction Ring Spin
    let speedMult = 1;
    if (this.turnFlipBoostTimer > 0) {
      this.turnFlipBoostTimer = Math.max(0, this.turnFlipBoostTimer - dt);
      speedMult = 1 + (this.turnFlipBoostTimer / 0.65) * 8.5;
    }
    this.turnRingAngle = (this.turnRingAngle - this.turnDirection * 0.42 * speedMult * dt) % (Math.PI * 2);
    this.turnRingMesh.rotation.z = this.turnRingAngle;
    const boost = this.turnFlipBoostTimer > 0 ? this.turnFlipBoostTimer / 0.65 : 0;
    this.turnRingMat.color.setHex(this.turnDirection > 0 ? 0x4de0ff : 0xff9438);
    this.turnRingMat.opacity = 0.22 + boost * 0.68;

    // 5. See The Future 3D Preview Hold & Return
    if (this.stfPreviewGroup && this.stfCards.length > 0) {
      this.stfHoldTimer -= dt;
      if (this.stfHoldTimer <= 0) {
        const returning = this.stfCards.slice();
        const groupToRemove = this.stfPreviewGroup;
        this.stfCards = [];
        this.stfPreviewGroup = null;

        const dest = this.getDrawTopWorldPos();
        const flatQuat = this.getTableFlatQuaternion(0);
        returning.forEach((cv, idx) => {
          this.setCardFaceUp(cv, false, true);
          const ctrl = cv.root.position.clone().lerp(dest, 0.5).add(new THREE.Vector3(0, 0.2, 0));
          TweenEngine.moveBezier(
            cv.root,
            cv.root.position.clone(),
            ctrl,
            dest,
            cv.root.quaternion.clone(),
            flatQuat,
            0.28,
            'inOutCubic',
            () => {
              this.disposeCardVisual(cv);
              if (idx === returning.length - 1 && groupToRemove.parent) {
                this.root.remove(groupToRemove);
              }
            }
          );
        });
      } else if (this.stfHoldTimer > 0.32) {
        for (let i = 0; i < this.stfCards.length; i++) {
          const cv = this.stfCards[i];
          const bob = Math.sin(elapsed * 3.2 + i * 0.9) * 0.012;
          const pose = this.computeStfCardPose(i, this.stfCards.length, bob);
          cv.root.position.lerp(pose.pos, 1 - Math.exp(-14 * dt));
          cv.root.quaternion.slerp(pose.quat, 1 - Math.exp(-14 * dt));
          cv.root.scale.setScalar(pose.scale);
        }
      }
    }

    // 6. Smooth 60fps Local Hand Layout, Hover/Touch Lift, Cursor Tilt, & Drag Follow
    this.updateLocalHandPoses(dt, elapsed);
  }

  private updateLocalHandPoses(dt: number, elapsed: number): void {
    const n = this.handCards.length;
    if (n === 0 || !this.handGroup.visible) {
      this.touchActionHintSprite.visible = false;
      this.hoveredViRibbonSprite.visible = false;
      return;
    }

    const smooth = 1 - Math.exp(-18 * dt);
    let hintAnchorCard: CardVisual3D | null = null;
    let hoveredBannerCard: CardVisual3D | null = null;

    for (let i = 0; i < n; i++) {
      const cv = this.handCards[i];
      const isDraggingThis = this.dragStarted && this.pressedCard === cv;
      const isHovered =
        !this.dragStarted &&
        (this.hoveredCardId === cv.card.id || this.touchInspectedCardId === cv.card.id);
      const isSelectedCombo = this.selectedComboIds.has(cv.card.id);

      // Update playable / combo border glow
      const showGlow = cv.playable || isSelectedCombo;
      cv.glowMesh.visible = showGlow;
      if (showGlow) {
        const pulse = 0.82 + 0.18 * Math.sin(elapsed * 5.2 + i * 0.6);
        if (isSelectedCombo) {
          cv.glowMat.color.setHex(0x2ef2ff);
          cv.glowMat.opacity = 0.96;
        } else {
          cv.glowMat.color.set(CARD_ACCENT_HEX[cv.card.type] ?? '#ffe066').lerp(new THREE.Color(0xfff2a6), 0.45);
          cv.glowMat.opacity = isHovered ? 0.98 : 0.78 * pulse;
        }
      }

      if (isDraggingThis) {
        cv.root.position.lerp(this.dragWorldPos, 1 - Math.exp(-26 * dt));
        const dragQuat = this.tableScene.camera.quaternion
          .clone()
          .slerp(this.getTableFlatQuaternion(0), 0.42);
        cv.root.quaternion.slerp(dragQuat, 1 - Math.exp(-22 * dt));
        cv.root.scale.lerp(new THREE.Vector3(1.12, 1.12, 1.12), smooth);
        hoveredBannerCard = cv;
        continue;
      }

      const slot = this.computeHandSlotPose(i, n);
      const targetPos = slot.pos.clone();
      let targetQuat = slot.quat.clone();
      let targetScale = slot.baseScale;

      if (isHovered) {
        targetPos.addScaledVector(this._camUp, 0.075 * slot.baseScale);
        targetPos.addScaledVector(this._camForward, -0.075);
        targetScale = slot.baseScale * 1.24;

        // Subtle 3D perspective cursor tilt when hovered with mouse
        let tiltQuat = new THREE.Quaternion();
        if (this.activePointerType === 'mouse') {
          const cardScreen = cv.root.position.clone().project(this.tableScene.camera);
          const dx = THREE.MathUtils.clamp(this.pointerNdc.x - cardScreen.x, -0.25, 0.25) * 4;
          const dy = THREE.MathUtils.clamp(this.pointerNdc.y - cardScreen.y, -0.25, 0.25) * 4;
          tiltQuat.setFromEuler(new THREE.Euler(-dy * 0.16, dx * 0.22, 0));
        }
        targetQuat = this.tableScene.camera.quaternion.clone().multiply(tiltQuat);

        hoveredBannerCard = cv;
        if (this.touchInspectedCardId === cv.card.id && cv.playable && !isCatCard(cv.card.type)) {
          hintAnchorCard = cv;
        }
      } else if (isSelectedCombo) {
        targetPos.addScaledVector(this._camUp, 0.045 * slot.baseScale);
        targetPos.addScaledVector(this._camForward, -0.032);
      }

      cv.root.position.lerp(targetPos, smooth);
      cv.root.quaternion.slerp(targetQuat, smooth);
      const sv = THREE.MathUtils.lerp(cv.root.scale.x, targetScale, smooth);
      cv.root.scale.setScalar(sv);
    }

    if (hintAnchorCard) {
      this.touchActionHintSprite.visible = true;
      this.touchActionHintSprite.position
        .copy(hintAnchorCard.root.position)
        .addScaledVector(this._camUp, 0.235 * hintAnchorCard.root.scale.x)
        .addScaledVector(this._camForward, -0.02);
    } else {
      this.touchActionHintSprite.visible = false;
    }

    // Sleek high-DPI Vietnamese Card Title & Effect Ribbon right on the hovered/inspected 3D card
    if (hoveredBannerCard) {
      const ribbonTex = this.getOrCreateHoveredViRibbonTex(hoveredBannerCard.card.type);
      if (this.hoveredViRibbonMat.map !== ribbonTex) {
        this.hoveredViRibbonMat.map = ribbonTex;
        this.hoveredViRibbonMat.needsUpdate = true;
      }
      const s = hoveredBannerCard.root.scale.x;
      this.hoveredViRibbonSprite.scale.set(0.32 * s, 0.082 * s, 1);
      this.hoveredViRibbonSprite.position
        .copy(hoveredBannerCard.root.position)
        .addScaledVector(this._camUp, -0.142 * s)
        .addScaledVector(this._camForward, -0.024);
      this.hoveredViRibbonSprite.visible = true;
    } else {
      this.hoveredViRibbonSprite.visible = false;
    }
  }

  // ============================================================================
  // CAMERA-ALIGNED RESPONSIVE HAND FAN & TABLE ORIENTATION MATH
  // ============================================================================

  private extractCameraBasis(): void {
    const cam = this.tableScene.camera;
    this._camRight.set(1, 0, 0).applyQuaternion(cam.quaternion).normalize();
    this._camUp.set(0, 1, 0).applyQuaternion(cam.quaternion).normalize();
    // Three.js camera looks down local -Z -> camForward points into the scene!
    this._camForward.set(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
  }

  private computeHandSlotPose(
    index: number,
    totalCount: number
  ): { pos: THREE.Vector3; quat: THREE.Quaternion; baseScale: number } {
    this.extractCameraBasis();
    const cam = this.tableScene.camera;

    const dist = 0.86;
    const vFovRad = THREE.MathUtils.degToRad(cam.fov);
    const halfH = dist * Math.tan(vFovRad * 0.5);
    const halfW = halfH * cam.aspect;

    // Adapt card scale & horizontal fan span seamlessly for Mobile Portrait, Mobile Landscape, & Desktop
    const isNarrowPortrait = cam.aspect < 0.82;
    const baseScale = isNarrowPortrait
      ? THREE.MathUtils.clamp(cam.aspect * 1.18, 0.66, 0.88)
      : 0.96;

    const usableHalfSpan = Math.max(0.12, halfW - CARD_W * baseScale * 0.58);
    const maxTotalSpan = Math.min(1.06, usableHalfSpan * 1.92);

    const n = Math.max(1, totalCount);
    const idx = Math.max(0, Math.min(n - 1, index));
    const norm = n <= 1 ? 0 : (idx / (n - 1)) * 2 - 1;

    const stepX = n <= 1 ? 0 : Math.min(0.142 * baseScale, maxTotalSpan / (n - 1));
    const offsetX = (idx - (n - 1) * 0.5) * stepX;
    const archY = -(norm * norm) * 0.042 * baseScale;
    const centerVerticalOffset = -halfH + CARD_H * baseScale * (isNarrowPortrait ? 0.62 : 0.52);
    // Step rightward cards slightly closer to camera along -camForward so overlapping cards never Z-fight
    const depthStep = -idx * 0.0038;

    const pos = cam.position
      .clone()
      .addScaledVector(this._camForward, dist + depthStep)
      .addScaledVector(this._camRight, offsetX)
      .addScaledVector(this._camUp, centerVerticalOffset + archY);

    // Fan roll around local +Z (negative roll tilts rightmost card clockwise = outward!)
    const fanEuler = new THREE.Euler(0.08, -norm * 0.07, -norm * 0.18);
    const quat = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(fanEuler));

    return { pos, quat, baseScale };
  }

  private computeStfCardPose(
    index: number,
    count: number,
    bobY: number
  ): { pos: THREE.Vector3; quat: THREE.Quaternion; scale: number } {
    this.extractCameraBasis();
    const cam = this.tableScene.camera;
    const dist = 0.84;
    const vFovRad = THREE.MathUtils.degToRad(cam.fov);
    const halfH = dist * Math.tan(vFovRad * 0.5);
    const halfW = halfH * cam.aspect;

    const scale = cam.aspect < 0.8 ? 0.76 : 0.98;
    const spacing = Math.min(0.28 * scale, (halfW * 1.55) / Math.max(1, count));
    const offsetX = (index - (count - 1) * 0.5) * spacing;

    const pos = cam.position
      .clone()
      .addScaledVector(this._camForward, dist)
      .addScaledVector(this._camRight, offsetX)
      .addScaledVector(this._camUp, 0.03 + bobY);

    return { pos, quat: cam.quaternion.clone(), scale };
  }

  private getTableFlatQuaternion(yawRad: number): THREE.Quaternion {
    this.extractCameraBasis();
    const horizRight = this._camRight.clone().setY(0);
    if (horizRight.lengthSq() < 1e-5) horizRight.set(-1, 0, 0);
    horizRight.normalize();

    const up = new THREE.Vector3(0, 1, 0);
    const horizAway = new THREE.Vector3().crossVectors(up, horizRight).normalize();

    if (Math.abs(yawRad) > 1e-5) {
      horizRight.applyAxisAngle(up, yawRad);
      horizAway.applyAxisAngle(up, yawRad);
    }

    // Orthonormal right-handed basis: card +X -> Screen Right, card +Y -> Away across table, card +Z (FrontFace) -> World +Y UP!
    this._basisMat.makeBasis(horizRight, horizAway, up);
    return new THREE.Quaternion().setFromRotationMatrix(this._basisMat);
  }

  private getDrawStackHeight(count: number): number {
    if (count <= 0) return 0;
    return Math.min(0.16, Math.max(0.008, 0.006 + count * 0.0033));
  }

  private getDrawTopWorldPos(): THREE.Vector3 {
    return this.tableScene.drawPilePos
      .clone()
      .add(new THREE.Vector3(0, this.getDrawStackHeight(this.drawCount) + 0.005, 0));
  }

  private getDiscardTopWorldPos(): THREE.Vector3 {
    return this.tableScene.discardPilePos
      .clone()
      .add(new THREE.Vector3(0, 0.005 + this.discardVisuals.length * 0.0032, 0));
  }

  // ============================================================================
  // POINTER / TOUCH INTERACTION (UNIFIED DESKTOP MOUSE + MOBILE TOUCH)
  // ============================================================================

  private bindPointerEvents(): void {
    const dom = this.tableScene.renderer.domElement;

    dom.addEventListener('pointermove', (ev: PointerEvent) => {
      this.activePointerType = ev.pointerType || 'mouse';
      this.updatePointerNdc(ev);
      this.pointerCurrClient.set(ev.clientX, ev.clientY);

      if (this.activePointerId === ev.pointerId && this.pressedCard) {
        const distPx = this.pointerCurrClient.distanceTo(this.pointerDownClient);
        if (!this.dragStarted && distPx >= 14 && this.pressedCard.playable) {
          this.dragStarted = true;
          this.touchInspectedCardId = null;
        }
        if (this.dragStarted) {
          this.projectDragOntoTablePlane();
        }
        return;
      }

      if (ev.pointerType === 'mouse') {
        const hitCard = this.raycastHandCard();
        this.hoveredCardId = hitCard ? hitCard.card.id : null;
      }
    });

    dom.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (this.currentPhase === 'Lobby') return;

      this.activePointerId = ev.pointerId;
      this.activePointerType = ev.pointerType || 'mouse';
      this.pointerDownClient.set(ev.clientX, ev.clientY);
      this.pointerCurrClient.set(ev.clientX, ev.clientY);
      this.updatePointerNdc(ev);
      this.dragStarted = false;

      const hitCard = this.raycastHandCard();
      if (hitCard) {
        this.pressedCard = hitCard;
        this.pressedDrawPile = false;
        return;
      }

      this.pressedCard = null;
      this.pressedDrawPile = this.raycastDrawPile();
      if (!this.pressedDrawPile) {
        this.touchInspectedCardId = null;
      }
    });

    const finishPointer = (ev: PointerEvent) => {
      if (this.activePointerId !== null && ev.pointerId !== this.activePointerId) return;
      this.updatePointerNdc(ev);
      this.pointerCurrClient.set(ev.clientX, ev.clientY);

      const card = this.pressedCard;
      const wasDragging = this.dragStarted;
      const wasDraw = this.pressedDrawPile;

      this.activePointerId = null;
      this.pressedCard = null;
      this.pressedDrawPile = false;
      this.dragStarted = false;

      if (card) {
        if (wasDragging) {
          const dyPx = this.pointerDownClient.y - this.pointerCurrClient.y;
          if (dyPx > window.innerHeight * 0.11 && card.playable) {
            this.triggerDragOrSinglePlay(card);
          }
          return;
        }

        this.handleHandCardTapOrClick(card, ev.pointerType || 'mouse');
        return;
      }

      if (wasDraw && this.raycastDrawPile()) {
        TweenEngine.punchScale(this.drawPileGroup, new THREE.Vector3(0.07, -0.05, 0.07), 0.2);
        this.callbacks.onDrawPileClicked();
      }
    };

    dom.addEventListener('pointerup', finishPointer);
    dom.addEventListener('pointercancel', () => {
      this.activePointerId = null;
      this.pressedCard = null;
      this.pressedDrawPile = false;
      this.dragStarted = false;
    });
  }

  private handleHandCardTapOrClick(cv: CardVisual3D, pointerType: string): void {
    if (!cv.playable) {
      if (pointerType !== 'mouse') {
        this.touchInspectedCardId = this.touchInspectedCardId === cv.card.id ? null : cv.card.id;
      }
      TweenEngine.punchScale(cv.root, new THREE.Vector3(0.05, -0.04, 0), 0.18);
      return;
    }

    const isFavorGive = this.currentPhase === 'FavorPickGive';

    if (isCatCard(cv.card.type) && !isFavorGive) {
      this.touchInspectedCardId = null;
      this.toggleComboCardSelection(cv);
      return;
    }

    // On touch devices, first tap lifts & zooms card with "TAP AGAIN OR DRAG UP TO PLAY" prompt; second tap plays!
    if (pointerType !== 'mouse' && this.touchInspectedCardId !== cv.card.id) {
      this.touchInspectedCardId = cv.card.id;
      TweenEngine.punchScale(cv.root, 0.08, 0.2);
      return;
    }

    this.touchInspectedCardId = null;
    this.clearComboSelection();
    this.callbacks.onPlaySingleCard(cv.card);
  }

  private toggleComboCardSelection(cv: CardVisual3D): void {
    if (this.selectedComboIds.has(cv.card.id)) {
      this.selectedComboIds.delete(cv.card.id);
      cv.comboBadge.visible = false;
    } else {
      const currentSelected = this.getSelectedComboCards();
      if (currentSelected.length >= 3 || !this.areCatsCompatible(currentSelected, cv.card)) {
        this.selectedComboIds.clear();
        for (const other of this.handCards) other.comboBadge.visible = false;
      }
      this.selectedComboIds.add(cv.card.id);
      cv.comboBadge.visible = true;
      TweenEngine.punchScale(cv.root, 0.10, 0.22);
    }

    this.callbacks.onSelectionChanged(this.getSelectedComboCards());
  }

  private areCatsCompatible(existing: CardInstance[], candidate: CardInstance): boolean {
    if (!isCatCard(candidate.type)) return false;
    if (existing.length === 0 || candidate.type === 'FeralCat') return true;
    for (const item of existing) {
      if (item.type !== 'FeralCat') {
        return item.type === candidate.type;
      }
    }
    return true;
  }

  private triggerDragOrSinglePlay(cv: CardVisual3D): void {
    this.touchInspectedCardId = null;
    if (isCatCard(cv.card.type) && this.currentPhase !== 'FavorPickGive') {
      if (!this.selectedComboIds.has(cv.card.id)) {
        const cur = this.getSelectedComboCards();
        if (cur.length > 0 && cur.length < 3 && this.areCatsCompatible(cur, cv.card)) {
          this.selectedComboIds.add(cv.card.id);
          cv.comboBadge.visible = true;
          this.callbacks.onSelectionChanged(this.getSelectedComboCards());
        }
      }
    }
    this.callbacks.onPlaySingleCard(cv.card);
  }

  private projectDragOntoTablePlane(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.tableScene.camera);
    const tableY = this.tableScene.drawPilePos.y + 0.22;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -tableY);
    if (this.raycaster.ray.intersectPlane(plane, this.dragWorldPos)) {
      this.dragWorldPos.x = THREE.MathUtils.clamp(this.dragWorldPos.x, -0.95, 0.95);
      this.dragWorldPos.z = THREE.MathUtils.clamp(this.dragWorldPos.z, -1.25, 0.55);
    }
  }

  private updatePointerNdc(ev: PointerEvent): void {
    const rect = this.tableScene.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return;
    this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private computeDockPortalWorldPose(): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    this.extractCameraBasis();
    const cam = this.tableScene.camera;
    const dist = 0.88;
    const vFovRad = THREE.MathUtils.degToRad(cam.fov);
    const halfH = dist * Math.tan(vFovRad * 0.5);

    // Position neatly just below bottom-center of camera view so 3D cards leap out of / dive into the 2D Retina Hand Dock
    const pos = cam.position
      .clone()
      .addScaledVector(this._camForward, dist)
      .addScaledVector(this._camUp, -halfH * 0.94);

    return { pos, quat: cam.quaternion.clone() };
  }

  private raycastHandCard(): CardVisual3D | null {
    if (!this.hand3DVisible || !this.handGroup.visible || this.handCards.length === 0) {
      return null;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.tableScene.camera);
    const hitTargets = this.handCards.map((c) => c.hitMesh);
    const hits = this.raycaster.intersectObjects(hitTargets, false);
    if (hits.length === 0) return null;
    const hitObj = hits[0].object;
    return this.handCards.find((c) => c.hitMesh === hitObj) ?? null;
  }

  private raycastDrawPile(): boolean {
    if (this.drawCount <= 0 || !this.drawPileGroup.visible) return false;
    this.raycaster.setFromCamera(this.pointerNdc, this.tableScene.camera);
    const hits = this.raycaster.intersectObject(this.drawHitMesh, false);
    return hits.length > 0;
  }

  // ============================================================================
  // SNAPSHOT DIFFING & 3D PILE / CARD MESH BUILDERS
  // ============================================================================

  private syncLocalHand(nextHand: CardInstance[], themeChanged: boolean): void {
    const nextIds = new Set(nextHand.map((c) => c.id));

    // Remove departed cards
    for (let i = this.handCards.length - 1; i >= 0; i--) {
      const existing = this.handCards[i];
      if (!nextIds.has(existing.card.id)) {
        this.selectedComboIds.delete(existing.card.id);
        if (this.hoveredCardId === existing.card.id) this.hoveredCardId = null;
        if (this.touchInspectedCardId === existing.card.id) this.touchInspectedCardId = null;
        if (this.pressedCard === existing) this.pressedCard = null;
        this.handGroup.remove(existing.root);
        this.disposeCardVisual(existing);
        this.handCards.splice(i, 1);
      }
    }

    // Reorder / insert incoming cards
    const byId = new Map<string, CardVisual3D>();
    for (const cv of this.handCards) byId.set(cv.card.id, cv);

    this.handCards.length = 0;
    for (let i = 0; i < nextHand.length; i++) {
      const data = nextHand[i];
      let cv = byId.get(data.id);
      if (!cv) {
        cv = this.createCardVisual(data, true);
        const slot = this.computeHandSlotPose(i, nextHand.length);
        cv.root.position.copy(slot.pos).addScaledVector(this._camUp, -0.14);
        cv.root.quaternion.copy(slot.quat);
        cv.root.scale.setScalar(slot.baseScale * 0.85);
        this.handGroup.add(cv.root);
      } else {
        cv.card = data;
        if (themeChanged) {
          this.applyCardBackTexture(cv, this.currentTheme);
        }
      }

      cv.playable = this.canPlayPredicate(data);
      if (!cv.playable && this.selectedComboIds.has(data.id)) {
        this.selectedComboIds.delete(data.id);
        cv.comboBadge.visible = false;
      }
      this.handCards.push(cv);
    }
  }

  private syncDiscardPile(topCards: CardInstance[], themeChanged: boolean): void {
    const slice = topCards.slice(-MAX_DISCARD_VISUALS);
    const sig = slice.map((c) => `${c.id}:${c.type}:${c.variant}`).join('|');

    if (sig === this.lastDiscardSignature) {
      if (themeChanged) {
        for (const dv of this.discardVisuals) this.applyCardBackTexture(dv, this.currentTheme);
      }
      return;
    }
    this.lastDiscardSignature = sig;

    while (this.discardVisuals.length > 0) {
      const old = this.discardVisuals.pop()!;
      this.discardGroup.remove(old.root);
      this.disposeCardVisual(old);
    }

    for (let i = 0; i < slice.length; i++) {
      const card = slice[i];
      const cv = this.createCardVisual(card, true);
      cv.hitMesh.raycast = NOOP_RAYCAST;

      // Deterministic pseudo-random yaw & table offset seeded from card.id so snapshots never jitter!
      const hash = this.hashString(card.id);
      const yawRad = (((hash % 37) - 18) * Math.PI) / 180;
      const jx = (((hash >> 5) % 29) - 14) * 0.001;
      const jz = (((hash >> 10) % 29) - 14) * 0.001;

      cv.root.position.set(jx, 0.004 + i * 0.0032, jz);
      cv.root.quaternion.copy(this.getTableFlatQuaternion(yawRad));
      this.discardGroup.add(cv.root);
      this.discardVisuals.push(cv);
    }
  }

  private refreshDrawPileGeometry(themeChanged: boolean): void {
    const hasCards = this.drawCount > 0;
    this.drawStackMesh.visible = hasCards;
    this.drawTopFaceMesh.visible = hasCards;

    const stackH = this.getDrawStackHeight(this.drawCount);
    if (hasCards) {
      this.drawStackMesh.scale.set(1, stackH, 1);
      this.drawStackMesh.position.set(0, stackH * 0.5, 0);

      this.drawTopFaceMesh.position.set(0, stackH + 0.0015, 0);
      this.drawTopFaceMesh.quaternion.copy(this.getTableFlatQuaternion(0));

      this.drawHitMesh.scale.set(1, Math.max(0.06, stackH + 0.04), 1);
      this.drawHitMesh.position.set(0, Math.max(0.03, stackH * 0.5), 0);

      if (this.topRevealedImploding) {
        this.applySurfaceTexture(
          this.drawTopFaceMat,
          resolveCardFrontUrl('ImplodingKitten', 0),
          () => this.getOrCreateFallbackCardFront('ImplodingKitten', 0)
        );
        this.implodingAuraMesh.position.set(0, stackH + 0.003, 0);
        this.implodingWarnSprite.position.set(0, stackH + 0.28, 0);
      } else if (themeChanged || !this.drawTopFaceMat.map || this.drawTopFaceMat.userData.wasImploding) {
        this.applySurfaceTexture(
          this.drawTopFaceMat,
          resolveCardBackUrl(this.currentTheme),
          () => this.getOrCreateFallbackCardBack(this.currentTheme)
        );
      }
      this.drawTopFaceMat.userData.wasImploding = this.topRevealedImploding;
    }

    this.drawCountSprite.position.set(0, stackH + 0.14, 0);
    if (this.lastDrawnCountLabel !== this.drawCount) {
      this.lastDrawnCountLabel = this.drawCount;
      this.paintBadgeCanvas(this.drawCountCanvas, `${this.drawCount} LÁ`, '#fff0b3', '#150f24');
      this.drawCountTex.needsUpdate = true;
    }
  }

  private updateExplodometer(risk01: number, _bombsRemaining: number): void {
    this.targetBombRisk01 = THREE.MathUtils.clamp(risk01, 0, 1);
    const pct = Math.round(this.targetBombRisk01 * 100);
    if (pct !== this.lastRiskLabelPct) {
      this.lastRiskLabelPct = pct;
      const color =
        pct < 25 ? '#52f584' : pct < 50 ? '#ffdb47' : pct < 80 ? '#ff8029' : '#ff3833';
      this.paintBadgeCanvas(this.explodometerCanvas, `TỶ LỆ NỔ ${pct}%`, color, '#140e22');
      this.explodometerTex.needsUpdate = true;
    }
  }

  private createCardVisual(card: CardInstance, faceUp: boolean): CardVisual3D {
    const root = new THREE.Group();
    const flipPivot = new THREE.Group();
    flipPivot.rotation.y = faceUp ? 0 : Math.PI;
    root.add(flipPivot);

    // Glow silhouette rim behind card
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.glowRimTex,
      color: 0xffe066,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const glowMesh = new THREE.Mesh(this.cardGlowGeom, glowMat);
    glowMesh.position.set(0, 0, -0.005);
    glowMesh.raycast = NOOP_RAYCAST;
    glowMesh.visible = false;
    root.add(glowMesh);

    // Card stock 3D core
    const coreMesh = new THREE.Mesh(this.cardCoreGeom, this.cardCoreMat);
    coreMesh.raycast = NOOP_RAYCAST;
    flipPivot.add(coreMesh);

    // Front Face (+Z)
    const fallbackFront = this.getOrCreateFallbackCardFront(card.type, card.variant);
    const frontMat = new THREE.MeshBasicMaterial({ map: fallbackFront });
    const frontMesh = new THREE.Mesh(this.cardFaceGeom, frontMat);
    frontMesh.position.set(0, 0, CARD_D * 0.5 + 0.0006);
    frontMesh.raycast = NOOP_RAYCAST;
    flipPivot.add(frontMesh);

    // Back Face (-Z, rotated 180 deg around Y so flipping never mirrors art!)
    const fallbackBack = this.getOrCreateFallbackCardBack(this.currentTheme);
    const backMat = new THREE.MeshBasicMaterial({ map: fallbackBack });
    const backMesh = new THREE.Mesh(this.cardFaceGeom, backMat);
    backMesh.position.set(0, 0, -(CARD_D * 0.5 + 0.0006));
    backMesh.rotation.y = Math.PI;
    backMesh.raycast = NOOP_RAYCAST;
    flipPivot.add(backMesh);

    // Combo selected badge
    const comboMat = new THREE.SpriteMaterial({
      map: this.comboBadgeTex,
      transparent: true,
      depthTest: false
    });
    const comboBadge = new THREE.Sprite(comboMat);
    comboBadge.scale.set(0.155, 0.042, 1);
    comboBadge.position.set(0, CARD_H * 0.41, 0.008);
    comboBadge.visible = false;
    comboBadge.raycast = NOOP_RAYCAST;
    comboBadge.renderOrder = 500;
    flipPivot.add(comboBadge);

    // Invisible pointer hit mesh on root
    const hitMesh = new THREE.Mesh(this.cardHitGeom, this.invisibleHitMat);
    root.add(hitMesh);

    const cv: CardVisual3D = {
      card,
      root,
      flipPivot,
      frontMesh,
      frontMat,
      backMesh,
      backMat,
      glowMesh,
      glowMat,
      comboBadge,
      hitMesh,
      faceUp,
      playable: false,
      boundTheme: this.currentTheme
    };

    // Stream HD card front & back textures from ModelCache
    const frontUrl = resolveCardFrontUrl(card.type, card.variant);
    if (frontUrl) {
      ModelCache.instance.loadTexture(frontUrl).then((tex) => {
        if (tex) {
          frontMat.map = tex;
          frontMat.needsUpdate = true;
        }
      });
    }
    this.applyCardBackTexture(cv, this.currentTheme);

    return cv;
  }

  private applyCardBackTexture(cv: CardVisual3D, theme: ThemeType): void {
    cv.boundTheme = theme;
    this.applySurfaceTexture(cv.backMat, resolveCardBackUrl(theme), () =>
      this.getOrCreateFallbackCardBack(theme)
    );
  }

  private applySurfaceTexture(
    mat: THREE.MeshBasicMaterial,
    url: string | null,
    getFallback: () => THREE.Texture
  ): void {
    if (!mat.map) {
      mat.map = getFallback();
      mat.needsUpdate = true;
    }
    if (!url) {
      mat.map = getFallback();
      mat.needsUpdate = true;
      return;
    }
    ModelCache.instance.loadTexture(url).then((tex) => {
      mat.map = tex ?? getFallback();
      mat.needsUpdate = true;
    });
  }

  private setCardFaceUp(cv: CardVisual3D, faceUp: boolean, animate: boolean): void {
    cv.faceUp = faceUp;
    const endQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, faceUp ? 0 : Math.PI, 0));
    if (animate) {
      TweenEngine.rotateLocal(cv.flipPivot, endQuat, 0.30, 'outBack');
    } else {
      cv.flipPivot.quaternion.copy(endQuat);
    }
  }

  private disposeCardVisual(cv: CardVisual3D): void {
    TweenEngine.killTarget(cv.root);
    TweenEngine.killTarget(cv.flipPivot);
    if (cv.root.parent) {
      cv.root.parent.remove(cv.root);
    }
    cv.frontMat.dispose();
    cv.backMat.dispose();
    cv.glowMat.dispose();
    (cv.comboBadge.material as THREE.SpriteMaterial).dispose();
  }

  private clearSeeTheFuture3D(): void {
    if (this.stfPreviewGroup) {
      for (const cv of this.stfCards) this.disposeCardVisual(cv);
      this.stfCards = [];
      if (this.stfPreviewGroup.parent) this.root.remove(this.stfPreviewGroup);
      this.stfPreviewGroup = null;
    }
  }

  // ============================================================================
  // STATIC 3D DECK, EXPLODOMETER, & PROCEDURAL CANVAS TEXTURE BUILDERS
  // ============================================================================

  private buildDrawPileVisuals(): void {
    const stockMat = new THREE.MeshStandardMaterial({
      color: 0xeee7d7,
      roughness: 0.76,
      metalness: 0.02
    });
    this.drawStackMesh = new THREE.Mesh(new THREE.BoxGeometry(CARD_W * 0.98, 1, CARD_H * 0.98), stockMat);
    this.drawStackMesh.castShadow = true;
    this.drawStackMesh.receiveShadow = true;
    this.drawStackMesh.raycast = NOOP_RAYCAST;
    this.drawPileGroup.add(this.drawStackMesh);

    this.drawTopFaceMat = new THREE.MeshBasicMaterial({
      map: this.getOrCreateFallbackCardBack('GameNight')
    });
    this.drawTopFaceMesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), this.drawTopFaceMat);
    this.drawTopFaceMesh.raycast = NOOP_RAYCAST;
    this.drawPileGroup.add(this.drawTopFaceMesh);

    // Clickable / tappable bounding box around Draw Pile
    this.drawHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(CARD_W + 0.08, 1, CARD_H + 0.08),
      this.invisibleHitMat
    );
    this.drawPileGroup.add(this.drawHitMesh);

    // Floating Draw Count Badge
    this.drawCountCanvas = document.createElement('canvas');
    this.drawCountCanvas.width = 320;
    this.drawCountCanvas.height = 116;
    this.paintBadgeCanvas(this.drawCountCanvas, '28 LÁ', '#fff0b3', '#150f24');
    this.drawCountTex = new THREE.CanvasTexture(this.drawCountCanvas);
    this.drawCountTex.colorSpace = THREE.SRGBColorSpace;
    const countMat = new THREE.SpriteMaterial({
      map: this.drawCountTex,
      transparent: true,
      depthTest: false
    });
    this.drawCountSprite = new THREE.Sprite(countMat);
    this.drawCountSprite.scale.set(0.28, 0.102, 1);
    this.drawCountSprite.renderOrder = 600;
    this.drawCountSprite.raycast = NOOP_RAYCAST;
    this.drawPileGroup.add(this.drawCountSprite);

    // Glowing Green/Gold Turn-to-Draw Ring
    this.drawHighlightMat = new THREE.MeshBasicMaterial({
      map: this.glowRimTex,
      color: 0x4dff9e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.drawHighlightRing = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.54), this.drawHighlightMat);
    this.drawHighlightRing.rotation.x = -Math.PI * 0.5;
    this.drawHighlightRing.position.set(0, 0.004, 0);
    this.drawHighlightRing.raycast = NOOP_RAYCAST;
    this.drawHighlightRing.visible = false;
    this.drawPileGroup.add(this.drawHighlightRing);

    const promptTex = this.createPillBadgeTexture('RÚT BÀI', '#12b866', '#ffffff', {
      fontPx: 46,
      textStrokeHex: '#041f12',
      borderHex: '#9effcf'
    });
    this.drawPromptSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: promptTex, transparent: true, depthTest: false })
    );
    this.drawPromptSprite.scale.set(0.34, 0.098, 1);
    this.drawPromptSprite.renderOrder = 610;
    this.drawPromptSprite.raycast = NOOP_RAYCAST;
    this.drawPromptSprite.visible = false;
    this.drawPileGroup.add(this.drawPromptSprite);

    // Face-Up Imploding Kitten Warning Aura
    this.implodingAuraMat = new THREE.MeshBasicMaterial({
      map: this.glowRimTex,
      color: 0xc438ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.implodingAuraMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.54), this.implodingAuraMat);
    this.implodingAuraMesh.rotation.x = -Math.PI * 0.5;
    this.implodingAuraMesh.raycast = NOOP_RAYCAST;
    this.implodingAuraMesh.visible = false;
    this.drawPileGroup.add(this.implodingAuraMesh);

    const warnTex = this.createPillBadgeTexture('SẬP HẦM NGAY ĐỈNH!', '#e066ff', '#210733');
    this.implodingWarnSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthTest: false })
    );
    this.implodingWarnSprite.scale.set(0.44, 0.10, 1);
    this.implodingWarnSprite.renderOrder = 615;
    this.implodingWarnSprite.raycast = NOOP_RAYCAST;
    this.implodingWarnSprite.visible = false;
    this.drawPileGroup.add(this.implodingWarnSprite);
  }

  private buildExplodometerVisuals(): void {
    // Dial face oriented toward +Z (since group.lookAt(camera) points +Z toward camera in Three.js Object3D!)
    const dialGroup = new THREE.Group();
    dialGroup.position.set(0, 0.095, 0.015);
    dialGroup.rotation.x = -0.22;
    this.explodometerGroup.add(dialGroup);

    const backing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.115, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e1929, roughness: 0.55, metalness: 0.25 })
    );
    backing.rotation.x = Math.PI * 0.5;
    backing.position.set(0, 0, -0.008);
    backing.raycast = NOOP_RAYCAST;
    dialGroup.add(backing);

    const zoneHex = [0x33e060, 0xadde38, 0xfad12e, 0xfc7524, 0xf72b2b];
    for (let z = 0; z < zoneHex.length; z++) {
      const u = z / (zoneHex.length - 1);
      const rad = THREE.MathUtils.degToRad(68 - 136 * u);
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.022, 0.007),
        new THREE.MeshBasicMaterial({ color: zoneHex[z] })
      );
      seg.rotation.z = rad;
      seg.position.set(-Math.sin(rad) * 0.076, Math.cos(rad) * 0.076 - 0.012, 0.004);
      seg.raycast = NOOP_RAYCAST;
      dialGroup.add(seg);
    }

    this.explodometerNeedlePivot = new THREE.Group();
    this.explodometerNeedlePivot.position.set(0, -0.012, 0.009);
    dialGroup.add(this.explodometerNeedlePivot);

    const needleArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.011, 0.088, 0.006),
      new THREE.MeshBasicMaterial({ color: 0xfff7e6 })
    );
    needleArm.position.set(0, 0.042, 0);
    needleArm.raycast = NOOP_RAYCAST;
    this.explodometerNeedlePivot.add(needleArm);

    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf5c442, roughness: 0.35, metalness: 0.6 })
    );
    hub.raycast = NOOP_RAYCAST;
    this.explodometerNeedlePivot.add(hub);

    // Load GE_Explodometer.obj housing asynchronously
    Promise.all([
      ModelCache.instance.loadObjClone('/assets/models/GE_Explodometer.obj'),
      ModelCache.instance.loadTexture('/assets/textures/ImgExplodometerBase.png'),
      ModelCache.instance.loadTexture('/assets/textures/GE_ColourMap_Tex.png')
    ]).then(([rawObj, expTex, paletteTex]) => {
      if (!rawObj) return;
      const prop = ModelCache.instance.normalizeAndMaterializeGroup(rawObj, {
        targetMaxSize: 0.24,
        albedoTex: expTex ?? paletteTex,
        roughness: 0.68,
        disableRaycast: true
      });
      prop.position.set(0, 0, -0.03);
      this.explodometerGroup.add(prop);
    });

    // Crisp 3D Risk % Badge
    this.explodometerCanvas = document.createElement('canvas');
    this.explodometerCanvas.width = 440;
    this.explodometerCanvas.height = 112;
    this.paintBadgeCanvas(this.explodometerCanvas, 'TỶ LỆ NỔ 11%', '#52f584', '#140e22');
    this.explodometerTex = new THREE.CanvasTexture(this.explodometerCanvas);
    this.explodometerTex.colorSpace = THREE.SRGBColorSpace;
    this.explodometerLabelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.explodometerTex, transparent: true, depthTest: false })
    );
    this.explodometerLabelSprite.scale.set(0.34, 0.086, 1);
    this.explodometerLabelSprite.position.set(0, 0.23, 0);
    this.explodometerLabelSprite.renderOrder = 605;
    this.explodometerLabelSprite.raycast = NOOP_RAYCAST;
    this.explodometerGroup.add(this.explodometerLabelSprite);
  }

  private buildTurnDirectionRing(): void {
    const tex = this.createTurnRingTexture();
    this.turnRingMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0x4de0ff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.turnRingMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.turnRingMat);
    this.turnRingMesh.rotation.x = -Math.PI * 0.5;
    this.turnRingMesh.scale.set(1.16, 1.16, 1);
    this.turnRingMesh.raycast = NOOP_RAYCAST;
    this.turnRingGroup.add(this.turnRingMesh);
  }

  private buildTouchActionHintSprite(): void {
    const tex = this.createPillBadgeTexture('CHẠM LẦN NỮA ĐỂ ĐÁNH', '#ffe359', '#1c1204');
    this.touchActionHintSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    );
    this.touchActionHintSprite.scale.set(0.38, 0.084, 1);
    this.touchActionHintSprite.renderOrder = 910;
    this.touchActionHintSprite.raycast = NOOP_RAYCAST;
    this.touchActionHintSprite.visible = false;
    this.root.add(this.touchActionHintSprite);
  }

  private buildHoveredViRibbonSprite(): void {
    this.hoveredViRibbonMat = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    this.hoveredViRibbonSprite = new THREE.Sprite(this.hoveredViRibbonMat);
    this.hoveredViRibbonSprite.renderOrder = 908;
    this.hoveredViRibbonSprite.raycast = NOOP_RAYCAST;
    this.hoveredViRibbonSprite.visible = false;
    this.root.add(this.hoveredViRibbonSprite);
  }

  private getOrCreateHoveredViRibbonTex(type: CardType): THREE.CanvasTexture {
    const cached = this.hoveredViRibbonCache.get(type);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const accent = CARD_ACCENT_HEX[type] ?? '#ffcf4d';
      const title = resolveCardTitle(type).toUpperCase();
      const subtitle = resolveCardSubtitle(type);

      ctx.clearRect(0, 0, 560, 144);
      ctx.fillStyle = 'rgba(18, 12, 30, 0.96)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 544, 128, 28);
      ctx.fill();

      ctx.lineWidth = 6;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.fillStyle = '#fff5d6';
      ctx.font = "800 36px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 280, subtitle ? 52 : 72, 512);

      if (subtitle) {
        ctx.fillStyle = '#e0d4f5';
        ctx.font = "600 22px 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
        const shortSub = subtitle.length > 46 ? `${subtitle.slice(0, 44)}…` : subtitle;
        ctx.fillText(shortSub, 280, 100, 516);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.hoveredViRibbonCache.set(type, tex);
    return tex;
  }

  private createOrderTagSprite(label: string, fgHex: string): THREE.Sprite {
    const tex = this.createPillBadgeTexture(label, fgHex, '#140b24');
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    );
    sp.scale.set(0.22, 0.060, 1);
    sp.renderOrder = 720;
    sp.raycast = NOOP_RAYCAST;
    return sp;
  }

  private getOrCreateFallbackCardFront(type: CardType, variant: number): THREE.CanvasTexture {
    const key = `${type}_${variant}`;
    const cached = this.fallbackFrontCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const accent = CARD_ACCENT_HEX[type] ?? '#f5801f';
      const isDark = type === 'ExplodingKitten' || type === 'ImplodingKitten';

      ctx.fillStyle = isDark ? '#1a141c' : '#fcf8ef';
      ctx.fillRect(0, 0, 256, 360);

      ctx.lineWidth = 10;
      ctx.strokeStyle = accent;
      ctx.strokeRect(10, 10, 236, 340);

      ctx.fillStyle = accent;
      ctx.fillRect(18, 20, 220, 58);

      ctx.fillStyle = '#ffffff';
      ctx.font = "800 21px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(resolveCardTitle(type).toUpperCase(), 128, 49, 208);

      ctx.fillStyle = isDark ? '#2c1e33' : '#f2eadb';
      ctx.fillRect(24, 90, 208, 195);

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(128, 188, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDark ? '#ffd466' : '#332b38';
      ctx.font = "700 15px 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
      const tag = isDark ? 'HIỂM HỌA BOM!' : isCatCard(type) ? 'LÁ MÈO GHÉP CẶP' : 'LÁ HÀNH ĐỘNG';
      ctx.fillText(tag, 128, 318, 212);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.fallbackFrontCache.set(key, tex);
    return tex;
  }

  private getOrCreateFallbackCardBack(theme: ThemeType): THREE.CanvasTexture {
    const cached = this.fallbackBackCache.get(theme);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const bgMap: Record<ThemeType, string> = {
        GameNight: '#9e1c22',
        BeachDay: '#17829e',
        WinterHavoc: '#24408f',
        KitchenChaos: '#b84a1e',
        SeanceSession: '#4e1f88'
      };
      ctx.fillStyle = bgMap[theme] ?? '#9e1c22';
      ctx.fillRect(0, 0, 256, 360);

      ctx.strokeStyle = '#f5c84c';
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 228, 332);
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, 204, 308);

      ctx.fillStyle = '#ffe999';
      ctx.font = "800 32px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MÈO NỔ 2', 128, 164, 200);
      ctx.font = "700 20px 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif";
      ctx.fillText('BẢN 3D ONLINE', 128, 202, 200);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.fallbackBackCache.set(theme, tex);
    return tex;
  }

  private createGlowBorderTexture(): THREE.CanvasTexture {
    const w = 96;
    const h = 132;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ex = Math.min(x, w - 1 - x) / 16;
          const ey = Math.min(y, h - 1 - y) / 16;
          const edge = Math.min(ex, ey);
          const outer = Math.min(1, edge * 1.45);
          const inner = edge > 1.15 ? Math.max(0.28, 1 - (edge - 1.15) * 1.6) : 1;
          const a = outer * outer * inner;
          const i = (y * w + x) * 4;
          img.data[i] = 255;
          img.data[i + 1] = 255;
          img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(a * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createTurnRingTexture(): THREE.CanvasTexture {
    const s = 128;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = s * 0.5;
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = (x + 0.5 - half) / half;
          const dy = (y + 0.5 - half) / half;
          const r = Math.sqrt(dx * dx + dy * dy);
          const ang = (Math.atan2(dy, dx) / (Math.PI * 0.5) + 4) % 1;
          const halfBand = ang > 0.7 ? Math.max(0, 0.068 * (1 - (ang - 0.7) / 0.22)) : 0.028;
          const inArc = ang >= 0.12 && ang <= 0.92;
          const a = inArc && halfBand > 0.001 ? Math.max(0, 1 - Math.abs(r - 0.86) / halfBand) : 0;
          const idx = (y * s + x) * 4;
          img.data[idx] = 255;
          img.data[idx + 1] = 255;
          img.data[idx + 2] = 255;
          img.data[idx + 3] = Math.round(a * a * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createPillBadgeTexture(
    label: string,
    bgHex: string,
    fgHex: string,
    options?: { fontPx?: number; textStrokeHex?: string; borderHex?: string }
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 136;
    this.paintPillBadgeCanvas(canvas, label, bgHex, fgHex, options);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  private paintPillBadgeCanvas(
    canvas: HTMLCanvasElement,
    label: string,
    bgHex: string,
    fgHex: string,
    options?: { fontPx?: number; textStrokeHex?: string; borderHex?: string }
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const padX = 12;
    const padY = 14;
    const pillW = w - padX * 2;
    const pillH = h - padY * 2;
    const radius = pillH * 0.5;

    ctx.clearRect(0, 0, w, h);

    // Outer dark contrast rim + subtle shadow backing
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(padX, padY, pillW, pillH, radius);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.92)';
    ctx.stroke();

    if (options?.borderHex) {
      ctx.beginPath();
      ctx.roundRect(padX + 4, padY + 4, pillW - 8, pillH - 8, Math.max(8, radius - 4));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = options.borderHex;
      ctx.stroke();
    }

    const fontPx = options?.fontPx ?? 36;
    ctx.font = `800 ${fontPx}px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (options?.textStrokeHex) {
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = 9;
      ctx.strokeStyle = options.textStrokeHex;
      ctx.strokeText(label, w * 0.5, h * 0.53, w - 52);
    }

    ctx.fillStyle = fgHex;
    ctx.fillText(label, w * 0.5, h * 0.53, w - 52);
  }

  private paintBadgeCanvas(
    canvas: HTMLCanvasElement,
    label: string,
    fgHex: string,
    bgHex: string
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(8, 10, w - 16, h - 20, (h - 20) * 0.48);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = fgHex;
    ctx.stroke();

    ctx.fillStyle = fgHex;
    ctx.font = `800 ${Math.round(h * 0.40)}px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, h * 0.53, w - 36);
  }

  private hashString(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }
}
