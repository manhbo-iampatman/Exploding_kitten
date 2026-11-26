import * as THREE from 'three';
import type { EmoteType, PublicSeatInfo, ThemeType } from '../shared/types';
import {
  DEFAULT_PALETTE_URL,
  EMOTE_MAP,
  SCENE_MODELS,
  getArmByIndex,
} from '../shared/assetManifest';
import { ArmRig3D } from './ArmRig3D';
import { ModelCache, NOOP_RAYCAST } from './ModelCache';
import { OpponentRig3D } from './OpponentRig3D';

interface ThemePaletteSpec {
  feltHex: number;
  woodHex: number;
  floorHex: number;
  backdropHex: number;
  bgHex: number;
  dirHex: number;
  dirIntensity: number;
  spotHex: number;
  spotIntensity: number;
  ambientHex: number;
  ambientIntensity: number;
  shaftHex: number;
  shaftAlpha: number;
}

const THEME_PALETTES: Record<ThemeType, ThemePaletteSpec> = {
  GameNight: {
    feltHex: 0x19523d,
    woodHex: 0x4f2d19,
    floorHex: 0x2e221b,
    backdropHex: 0x1e182e,
    bgHex: 0x110e1a,
    dirHex: 0xffe8c4,
    dirIntensity: 0.82,
    spotHex: 0xffdea6,
    spotIntensity: 7.8,
    ambientHex: 0x665b6e,
    ambientIntensity: 0.62,
    shaftHex: 0xffe8ad,
    shaftAlpha: 0.0,
  },
  BeachDay: {
    feltHex: 0x196e7d,
    woodHex: 0x87623c,
    floorHex: 0xb8a576,
    backdropHex: 0x387fa6,
    bgHex: 0x1e5678,
    dirHex: 0xfff2d6,
    dirIntensity: 1.02,
    spotHex: 0xffebc2,
    spotIntensity: 7.2,
    ambientHex: 0x7d95a6,
    ambientIntensity: 0.72,
    shaftHex: 0xfff7d1,
    shaftAlpha: 0.0,
  },
  WinterHavoc: {
    feltHex: 0x243a66,
    woodHex: 0x422420,
    floorHex: 0x363b4d,
    backdropHex: 0x1d2947,
    bgHex: 0x0f1628,
    dirHex: 0xcce0fa,
    dirIntensity: 0.80,
    spotHex: 0xffd9a6,
    spotIntensity: 8.0,
    ambientHex: 0x5d6a87,
    ambientIntensity: 0.62,
    shaftHex: 0xd6ebff,
    shaftAlpha: 0.0,
  },
  KitchenChaos: {
    feltHex: 0x782f24,
    woodHex: 0x916238,
    floorHex: 0x8f7660,
    backdropHex: 0x543024,
    bgHex: 0x24130f,
    dirHex: 0xffebd1,
    dirIntensity: 0.88,
    spotHex: 0xffe0b0,
    spotIntensity: 7.8,
    ambientHex: 0x78665c,
    ambientIntensity: 0.65,
    shaftHex: 0xffedc2,
    shaftAlpha: 0.0,
  },
  SeanceSession: {
    feltHex: 0x3d1a54,
    woodHex: 0x261930,
    floorHex: 0x1d1629,
    backdropHex: 0x18122b,
    bgHex: 0x0c0817,
    dirHex: 0x9e8fe8,
    dirIntensity: 0.68,
    spotHex: 0xc982f5,
    spotIntensity: 8.4,
    ambientHex: 0x523f6e,
    ambientIntensity: 0.58,
    shaftHex: 0x8fdcff,
    shaftAlpha: 0.0,
  },
};

const TABLE_SURFACE_Y = 0.80;

/**
 * Master Three.js 3D Tabletop Scene for Exploding Kittens 2 Web3D:
 * - Responsive camera automatically adapting FOV & seat framing across iOS/Android Portrait, Landscape, & Desktop
 * - Relative seat remapping so mySeatIndex is ALWAYS seated at South (0, 0.80, -1.55)
 * - 5 hot-swappable room themes + volumetric lightshafts + hidden-when-idle 3D Arms
 * - Unified touch/mouse StealPickSlot 3D opponent card raycasting
 */
export class TableScene3D {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  public readonly drawPilePos = new THREE.Vector3(-0.34, TABLE_SURFACE_Y + 0.01, 0.05);
  public readonly discardPilePos = new THREE.Vector3(0.34, TABLE_SURFACE_Y + 0.01, 0.05);

  private readonly container: HTMLElement;
  private currentTheme: ThemeType = 'GameNight';
  private initialized = false;

  // Materials & Lights updated on theme switch
  private readonly feltMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly backdropMat: THREE.MeshStandardMaterial;
  private readonly lightshaftMat: THREE.MeshBasicMaterial;
  private shaftBaseAlpha = 0.085;

  private readonly ambientLight: THREE.AmbientLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly overheadSpot: THREE.SpotLight;

  private readonly basePropsGroup = new THREE.Group();
  private readonly themeGroups: Record<ThemeType, THREE.Group> = {
    GameNight: new THREE.Group(),
    BeachDay: new THREE.Group(),
    WinterHavoc: new THREE.Group(),
    KitchenChaos: new THREE.Group(),
    SeanceSession: new THREE.Group(),
  };

  // Multiplayer seats & local South player rig
  private mySeatIndex = 0;
  private myArmKey = '';
  private latestSeats: PublicSeatInfo[] = [];
  private latestTurnSeat = 0;

  private readonly localSouthAnchor = new THREE.Vector3(0, TABLE_SURFACE_Y, -1.55);
  private readonly seatWorldAnchors = new Map<number, THREE.Vector3>();
  private readonly opponentRigs = new Map<number, OpponentRig3D>();
  private readonly localArmRig = new ArmRig3D();

  // Local South player 3D emote popup
  private readonly localEmoteGroup = new THREE.Group();
  private readonly localEmoteIconMat: THREE.MeshBasicMaterial;
  private readonly localEmoteCardCanvas: HTMLCanvasElement;
  private readonly localEmoteCardTex: THREE.CanvasTexture;
  private localEmoteTimer = 0;

  // Steal mode raycasting
  private stealTargetSeat: number | null = null;
  private onOpponentCardPicked: ((slotIndex: number) => void) | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  // Responsive camera + trauma shake + crisis zoom
  private readonly responsiveBasePos = new THREE.Vector3(0, 1.58, -1.80);
  private readonly responsiveLookTarget = new THREE.Vector3(0, 0.84, 0.06);
  private responsiveBaseFov = 55;
  private isNarrowPortrait = false;
  private mobileHybridLayout = false;

  private readonly currentCamPos = new THREE.Vector3(0, 1.58, -1.80);
  private readonly currentLookTarget = new THREE.Vector3(0, 0.84, 0.06);
  private currentFov = 55;
  private crisisZoomActive = false;

  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeElapsed = 0;
  private shakeSeed = 0;

  // Frame loop
  private readonly frameCallbacks: Array<(dt: number, elapsed: number) => void> = [];
  private lastRafTimeMs = performance.now();
  private elapsedSec = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x14111f);
    this.scene.fog = new THREE.FogExp2(0x14111f, 0.042);

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.05, 65);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    ModelCache.instance.setMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    // Shared surface materials
    this.feltMat = new THREE.MeshStandardMaterial({
      color: 0x1c5c45,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      color: 0x59331c,
      roughness: 0.58,
      metalness: 0.08,
    });
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x382921,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.backdropMat = new THREE.MeshStandardMaterial({
      color: 0x261f38,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.lightshaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe8ad,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Cozy eye-friendly scene lighting (softened ceiling spot & directional fill, zero harsh glare)
    this.ambientLight = new THREE.AmbientLight(0x665b6e, 0.62);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8c4, 0.82);
    this.dirLight.position.set(2.4, 4.6, -2.2);
    this.scene.add(this.dirLight);

    this.overheadSpot = new THREE.SpotLight(0xffdea6, 7.8, 7.5, Math.PI * 0.36, 0.78, 1.45);
    this.overheadSpot.position.set(0, 3.45, -0.04);
    this.overheadSpot.target.position.set(0, TABLE_SURFACE_Y, 0.04);
    this.scene.add(this.overheadSpot);
    this.scene.add(this.overheadSpot.target);

    const handFillLight = new THREE.PointLight(0xffebd1, 1.05, 4.8, 1.5);
    handFillLight.position.set(0, 1.85, -1.55);
    this.scene.add(handFillLight);

    // Build instant procedural 3D gaming table, room shell, & theme groups
    this.buildCenterGamingTable();
    this.buildProceduralRoomShell();

    this.scene.add(this.basePropsGroup);
    for (const key of Object.keys(this.themeGroups) as ThemeType[]) {
      this.scene.add(this.themeGroups[key]);
    }
    this.buildProceduralThemeAccents();

    // Local South player hidden-when-idle 3D Arm (anchored at bottom-right of screen: x = -0.52 in right-handed +Z view)
    this.localArmRig.root.position.set(-0.52, 0.86, -1.42);
    const localAimMat = new THREE.Matrix4().lookAt(
      new THREE.Vector3(0, 0.82, 0.05),
      this.localArmRig.root.position,
      THREE.Object3D.DEFAULT_UP
    );
    this.localArmRig.root.quaternion.setFromRotationMatrix(localAimMat);
    this.scene.add(this.localArmRig.root);

    // Local South 3D emote bubble with Vietnamese reaction caption
    this.localEmoteCardCanvas = document.createElement('canvas');
    this.localEmoteCardCanvas.width = 256;
    this.localEmoteCardCanvas.height = 256;
    this.localEmoteCardTex = new THREE.CanvasTexture(this.localEmoteCardCanvas);
    this.localEmoteCardTex.colorSpace = THREE.SRGBColorSpace;
    this.drawLocalEmoteCard('');

    this.localEmoteIconMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
    });
    const localEmoteBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.32),
      new THREE.MeshBasicMaterial({ map: this.localEmoteCardTex, transparent: true, depthWrite: false })
    );
    localEmoteBg.raycast = NOOP_RAYCAST;
    const localEmoteIcon = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20), this.localEmoteIconMat);
    localEmoteIcon.position.set(0, 0.032, 0.006);
    localEmoteIcon.raycast = NOOP_RAYCAST;
    this.localEmoteGroup.add(localEmoteBg, localEmoteIcon);
    this.localEmoteGroup.position.set(0.46, 1.12, -1.04);
    this.localEmoteGroup.visible = false;
    this.scene.add(this.localEmoteGroup);

    // Initialize default 4 seat anchors
    for (let s = 0; s < 4; s++) {
      this.seatWorldAnchors.set(s, this.computeRelativeSlotAnchor(s, 4));
    }

    this.updateResponsiveCameraMetrics();
    this.currentCamPos.copy(this.responsiveBasePos);
    this.currentLookTarget.copy(this.responsiveLookTarget);
    this.currentFov = this.responsiveBaseFov;
    this.applyCameraImmediate();
    this.setTheme('GameNight');

    this.bindEvents();
    this.startRenderLoop();
  }

  public async init(): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    const cache = ModelCache.instance;
    const paletteTex =
      (await cache.loadTexture(DEFAULT_PALETTE_URL)) ?? cache.getFallbackPaletteTexture();

    // Stream imported base room & theme OBJ props asynchronously (glaring lightshaft cone intentionally omitted)
    void this.loadAsyncRoomAndThemeProps(paletteTex);
  }

  public setTheme(theme: ThemeType): void {
    this.currentTheme = theme;
    const spec = THEME_PALETTES[theme] ?? THEME_PALETTES.GameNight;

    for (const key of Object.keys(this.themeGroups) as ThemeType[]) {
      this.themeGroups[key].visible = key === theme;
    }

    this.feltMat.color.setHex(spec.feltHex);
    this.woodMat.color.setHex(spec.woodHex);
    this.floorMat.color.setHex(spec.floorHex);
    this.backdropMat.color.setHex(spec.backdropHex);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(spec.bgHex);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(spec.bgHex);
    }

    this.dirLight.color.setHex(spec.dirHex);
    this.dirLight.intensity = spec.dirIntensity;

    this.overheadSpot.color.setHex(spec.spotHex);
    this.overheadSpot.intensity = spec.spotIntensity;

    this.ambientLight.color.setHex(spec.ambientHex);
    this.ambientLight.intensity = spec.ambientIntensity;

    this.lightshaftMat.color.setHex(spec.shaftHex);
    this.shaftBaseAlpha = spec.shaftAlpha;
    this.lightshaftMat.opacity = spec.shaftAlpha;

    // Refresh existing opponent rigs & local arm with new theme
    if (this.latestSeats.length > 0) {
      this.syncSeats(
        this.latestSeats,
        this.mySeatIndex,
        this.latestTurnSeat,
        this.extractMyArmIndex()
      );
    }
  }

  public syncSeats(
    seats: PublicSeatInfo[],
    mySeatIndex: number,
    currentTurnSeat: number,
    myArmIndex: number
  ): void {
    this.latestSeats = seats;
    this.mySeatIndex = mySeatIndex >= 0 ? mySeatIndex : 0;
    this.latestTurnSeat = currentTurnSeat;

    const totalSeats = Math.max(2, seats.length);
    const activeOpponentIds = new Set<number>();

    // Configure local South player's hidden-when-idle 3D arm
    const nextArmKey = `${myArmIndex}|${this.currentTheme}`;
    if (this.myArmKey !== nextArmKey) {
      this.myArmKey = nextArmKey;
      const armSpec = getArmByIndex(myArmIndex);
      void this.localArmRig.configure({
        objUrl: armSpec.objUrl,
        texUrl: armSpec.texUrl,
        defaultPaletteUrl: DEFAULT_PALETTE_URL,
        isLocalSouth: true,
        colorSeed: myArmIndex,
        theme: this.currentTheme,
      });
    }

    const tableCenter = new THREE.Vector3(0, TABLE_SURFACE_Y, 0.05);

    for (let i = 0; i < seats.length; i++) {
      const seat = seats[i];
      const relSlot = ((seat.seatIndex - this.mySeatIndex) % totalSeats + totalSeats) % totalSeats;
      const anchor = this.computeRelativeSlotAnchor(relSlot, totalSeats);
      this.seatWorldAnchors.set(seat.seatIndex, anchor);

      if (relSlot === 0) {
        // Local player is always seated in first-person at South (0, 0.80, -1.55)
        continue;
      }

      activeOpponentIds.add(seat.seatIndex);
      let rig = this.opponentRigs.get(seat.seatIndex);
      if (!rig) {
        rig = new OpponentRig3D();
        this.opponentRigs.set(seat.seatIndex, rig);
        this.scene.add(rig.root);
      }

      // Inboard direction keeps side-seat emote popups strictly inside mobile/16:9 viewport edges
      const inboardSign = anchor.x < -0.25 ? -1 : 1;
      rig.placeAtAnchor(anchor, tableCenter, inboardSign);
      rig.setCompactMode(this.mobileHybridLayout);
      rig.syncState(seat, seat.seatIndex === currentTurnSeat, this.currentTheme);
      rig.setStealMode(this.stealTargetSeat === seat.seatIndex);
    }

    // Clean up rigs for seats that left in Lobby
    for (const [seatIdx, rig] of this.opponentRigs.entries()) {
      if (!activeOpponentIds.has(seatIdx)) {
        this.scene.remove(rig.root);
        this.opponentRigs.delete(seatIdx);
      }
    }
  }

  public setStealModeOnSeat(
    targetSeatIndex: number | null,
    onOpponentCardPicked: ((slotIndex: number) => void) | null
  ): void {
    this.stealTargetSeat = targetSeatIndex;
    this.onOpponentCardPicked = onOpponentCardPicked;

    for (const [seatIdx, rig] of this.opponentRigs.entries()) {
      rig.setStealMode(targetSeatIndex !== null && seatIdx === targetSeatIndex);
    }

    if (targetSeatIndex === null) {
      this.renderer.domElement.style.cursor = '';
    }
  }

  public playSeatArmReach(
    seatIndex: number,
    targetWorldPos: THREE.Vector3,
    onImpact?: () => void
  ): void {
    if (seatIndex === this.mySeatIndex) {
      this.localArmRig.reachAndTouch(targetWorldPos, onImpact);
      return;
    }
    const rig = this.opponentRigs.get(seatIndex);
    if (rig) {
      rig.armRig.reachAndTouch(targetWorldPos, onImpact);
    } else {
      onImpact?.();
    }
  }

  public playSeatArmSlam(
    seatIndex: number,
    targetWorldPos: THREE.Vector3,
    onImpact?: () => void
  ): void {
    if (seatIndex === this.mySeatIndex) {
      this.localArmRig.slamCardAt(targetWorldPos, () => {
        this.shakeCamera(0.18, 0.2);
        onImpact?.();
      });
      return;
    }
    const rig = this.opponentRigs.get(seatIndex);
    if (rig) {
      rig.armRig.slamCardAt(targetWorldPos, () => {
        this.shakeCamera(0.16, 0.18);
        onImpact?.();
      });
    } else {
      onImpact?.();
    }
  }

  public showSeatEmote(seatIndex: number, emote: EmoteType): void {
    if (seatIndex === this.mySeatIndex) {
      const spec = EMOTE_MAP[emote];
      if (!spec) return;
      this.drawLocalEmoteCard(spec.label);
      this.localEmoteGroup.visible = true;
      this.localEmoteGroup.scale.setScalar(0.2);
      this.localEmoteTimer = 2.6;
      void ModelCache.instance.loadTexture(spec.url).then((tex) => {
        if (tex) {
          this.localEmoteIconMat.map = tex;
          this.localEmoteIconMat.needsUpdate = true;
        }
      });
      return;
    }

    const rig = this.opponentRigs.get(seatIndex);
    rig?.showEmote(emote);
  }

  private drawLocalEmoteCard(label: string): void {
    const ctx = this.localEmoteCardCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 256);

    const x = 14;
    const y = 14;
    const w = 228;
    const h = 228;
    const r = 44;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(24, 20, 42, 0.94)';
    ctx.strokeStyle = '#ffd447';
    ctx.lineWidth = 6;
    ctx.fill();
    ctx.stroke();

    if (label) {
      ctx.font = '800 26px "Baloo 2", "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe566';
      ctx.fillText(label, 128, 208, 204);
    }

    this.localEmoteCardTex.needsUpdate = true;
  }

  public shakeCamera(intensity = 0.35, durationSec = 0.42): void {
    if (intensity <= 0.001 || durationSec <= 0.001) {
      return;
    }
    this.shakeIntensity = Math.min(1.5, Math.max(intensity, this.shakeIntensity * 0.6));
    this.shakeDuration = Math.max(durationSec, this.shakeDuration - this.shakeElapsed);
    this.shakeElapsed = 0;
    this.shakeSeed = Math.random() * 100;
  }

  public setCrisisCameraZoom(active: boolean): void {
    this.crisisZoomActive = active;
  }

  public setMobileHybridLayout(active: boolean): void {
    if (this.mobileHybridLayout === active) {
      return;
    }
    this.mobileHybridLayout = active;
    for (const rig of this.opponentRigs.values()) {
      rig.setCompactMode(active);
    }
    this.updateResponsiveCameraMetrics();
  }

  public getSeatWorldAnchor(seatIndex: number): THREE.Vector3 {
    const known = this.seatWorldAnchors.get(seatIndex);
    if (known) {
      return known.clone();
    }
    if (seatIndex === this.mySeatIndex) {
      return this.localSouthAnchor.clone();
    }
    return new THREE.Vector3(0, TABLE_SURFACE_Y, 1.44);
  }

  public onFrame(cb: (dt: number, elapsed: number) => void): void {
    this.frameCallbacks.push(cb);
  }

  /**
   * Maps relative seat offset (0 = Local South, 1..3 = clockwise opponents around the table)
   * in Three.js right-handed coordinates where Camera at (0, y, -z) looks toward +Z:
   * - Screen Left  = +X
   * - Screen Front = +Z
   * - Screen Right = -X
   */
  private computeRelativeSlotAnchor(relSlot: number, totalSeats: number): THREE.Vector3 {
    if (relSlot <= 0) {
      return this.localSouthAnchor.clone();
    }

    const sideX = this.isNarrowPortrait ? 0.92 : this.mobileHybridLayout ? 1.36 : 1.42;
    const sideZ = this.isNarrowPortrait ? 0.34 : this.mobileHybridLayout ? 0.30 : 0.12;
    const northZ = this.isNarrowPortrait ? 1.32 : this.mobileHybridLayout ? 1.38 : 1.46;

    if (totalSeats === 2) {
      // Head-to-head 2p match: opponent sits directly across at Opposite (+Z)
      return new THREE.Vector3(0, TABLE_SURFACE_Y, northZ);
    }

    if (totalSeats === 3) {
      // 3p match: symmetric Left-Front (+X) and Right-Front (-X)
      if (relSlot === 1) {
        return new THREE.Vector3(sideX * 0.84, TABLE_SURFACE_Y, 0.92);
      }
      return new THREE.Vector3(-sideX * 0.84, TABLE_SURFACE_Y, 0.92);
    }

    // 4p match: 1 = Left (+X), 2 = Opposite (+Z), 3 = Right (-X)
    if (relSlot === 1) {
      return new THREE.Vector3(sideX, TABLE_SURFACE_Y, sideZ);
    }
    if (relSlot === 2) {
      return new THREE.Vector3(0, TABLE_SURFACE_Y, northZ);
    }
    return new THREE.Vector3(-sideX, TABLE_SURFACE_Y, sideZ);
  }

  private updateResponsiveCameraMetrics(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;

    this.camera.aspect = aspect;

    if (aspect < 0.85) {
      // Mobile Portrait (iPhone / Android vertical one-hand play)
      this.isNarrowPortrait = true;
      const portraitFactor = THREE.MathUtils.clamp((0.85 - aspect) / 0.42, 0, 1);
      if (this.mobileHybridLayout) {
        // Frame 3D table & all 3 opponents cleanly in middle window (~20% top .. ~30% bottom above 2D dock)
        this.responsiveBaseFov = THREE.MathUtils.lerp(66, 75, portraitFactor);
        this.responsiveBasePos.set(
          0,
          THREE.MathUtils.lerp(2.38, 2.78, portraitFactor),
          THREE.MathUtils.lerp(-2.78, -3.32, portraitFactor)
        );
        this.responsiveLookTarget.set(0, 0.78, 0.02);
      } else {
        this.responsiveBaseFov = THREE.MathUtils.lerp(66, 78, portraitFactor);
        this.responsiveBasePos.set(
          0,
          THREE.MathUtils.lerp(1.92, 2.32, portraitFactor),
          THREE.MathUtils.lerp(-2.35, -2.92, portraitFactor)
        );
        this.responsiveLookTarget.set(0, 0.76, 0.08);
      }
    } else if (this.mobileHybridLayout && h <= 560) {
      // Mobile Landscape with 2D Retina Hand Dock (e.g. Android Chrome 800x330 / iPhone 844x390):
      // Elevate & pull back camera slightly + aim slightly higher so Opposite & Side nameplates
      // sit at ~16%..25% from top (never touching slim top bar!) and Draw/Discard/Explodometer
      // sit at ~44%..58% from top (cleanly above the ~30% bottom 2D hand dock!).
      this.isNarrowPortrait = false;
      const shortFactor = THREE.MathUtils.clamp((560 - h) / 240, 0, 1);
      this.responsiveBaseFov = THREE.MathUtils.lerp(52, 50, shortFactor);
      this.responsiveBasePos.set(
        0,
        THREE.MathUtils.lerp(2.08, 2.26, shortFactor),
        THREE.MathUtils.lerp(-2.36, -2.54, shortFactor)
      );
      this.responsiveLookTarget.set(0, THREE.MathUtils.lerp(0.84, 0.88, shortFactor), -0.02);
    } else if (this.mobileHybridLayout) {
      // Tablet / Desktop with 2D Hand Dock toggled ON via Settings
      this.isNarrowPortrait = false;
      const t = aspect < 1.35 ? (1.35 - aspect) / 0.5 : 0;
      this.responsiveBaseFov = THREE.MathUtils.lerp(53, 62, t);
      this.responsiveBasePos.set(
        0,
        THREE.MathUtils.lerp(2.02, 2.24, t),
        THREE.MathUtils.lerp(-2.28, -2.62, t)
      );
      this.responsiveLookTarget.set(0, 0.84, 0.0);
    } else if (aspect < 1.35) {
      // Tablet / Square-ish viewport (3D curved hand mode)
      this.isNarrowPortrait = false;
      const t = (1.35 - aspect) / 0.5;
      this.responsiveBaseFov = THREE.MathUtils.lerp(56, 65, t);
      this.responsiveBasePos.set(0, THREE.MathUtils.lerp(1.62, 1.88, t), THREE.MathUtils.lerp(-1.84, -2.28, t));
      this.responsiveLookTarget.set(0, 0.82, 0.06);
    } else if (h < 460 && aspect > 1.85) {
      // Compact Mobile Landscape (3D curved hand mode)
      this.isNarrowPortrait = false;
      this.responsiveBaseFov = 51;
      this.responsiveBasePos.set(0, 1.60, -1.86);
      this.responsiveLookTarget.set(0, 0.85, 0.08);
    } else {
      // Standard 16:9 / Ultrawide Desktop (3D curved hand mode)
      this.isNarrowPortrait = false;
      this.responsiveBaseFov = 55;
      this.responsiveBasePos.set(0, 1.58, -1.80);
      this.responsiveLookTarget.set(0, 0.84, 0.06);
    }

    this.camera.updateProjectionMatrix();

    // Refresh opponent anchors if viewport or hybrid mode changed
    if (this.latestSeats.length > 0) {
      const tableCenter = new THREE.Vector3(0, TABLE_SURFACE_Y, 0.05);
      const totalSeats = Math.max(2, this.latestSeats.length);
      for (const seat of this.latestSeats) {
        const relSlot = ((seat.seatIndex - this.mySeatIndex) % totalSeats + totalSeats) % totalSeats;
        const anchor = this.computeRelativeSlotAnchor(relSlot, totalSeats);
        this.seatWorldAnchors.set(seat.seatIndex, anchor);
        if (relSlot > 0) {
          const rig = this.opponentRigs.get(seat.seatIndex);
          if (rig) {
            rig.placeAtAnchor(anchor, tableCenter, anchor.x < -0.25 ? -1 : 1);
            rig.setCompactMode(this.mobileHybridLayout);
          }
        }
      }
    }
  }

  private bindEvents(): void {
    const handleResize = () => {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.updateResponsiveCameraMetrics();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 80));

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(handleResize);
      this.resizeObserver.observe(this.container);
    }

    // Unified pointermove + pointerdown for 3D opponent steal slot picking (touch + mouse)
    const dom = this.renderer.domElement;

    const updateRaycasterFromEvent = (ev: PointerEvent): boolean => {
      const rect = dom.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;
      this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      return true;
    };

    dom.addEventListener('pointermove', (ev: PointerEvent) => {
      if (this.stealTargetSeat === null || !this.onOpponentCardPicked) {
        return;
      }
      const rig = this.opponentRigs.get(this.stealTargetSeat);
      if (!rig || !updateRaycasterFromEvent(ev)) {
        return;
      }
      const hovering = rig.updateStealHover(this.raycaster);
      dom.style.cursor = hovering ? 'pointer' : '';
    });

    dom.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (this.stealTargetSeat === null || !this.onOpponentCardPicked) {
        return;
      }
      const rig = this.opponentRigs.get(this.stealTargetSeat);
      if (!rig || !updateRaycasterFromEvent(ev)) {
        return;
      }
      const pickedSlot = rig.pickStealCardSlot(this.raycaster);
      if (pickedSlot !== null) {
        ev.stopPropagation();
        const cb = this.onOpponentCardPicked;
        cb(pickedSlot);
      }
    });
  }

  private startRenderLoop(): void {
    const tick = (nowMs: number) => {
      requestAnimationFrame(tick);

      const rawDt = (nowMs - this.lastRafTimeMs) * 0.001;
      this.lastRafTimeMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.0001, rawDt));
      this.elapsedSec += dt;

      this.updateCameraRig(dt, this.elapsedSec);
      this.lightshaftMat.opacity = this.shaftBaseAlpha;

      // Update local arm & local emote popup
      this.localArmRig.update(dt);
      if (this.localEmoteTimer > 0) {
        this.localEmoteTimer -= dt;
        this.localEmoteGroup.lookAt(this.camera.position);
        const age = 2.6 - this.localEmoteTimer;
        if (age < 0.2) {
          this.localEmoteGroup.scale.setScalar(Math.min(1.12, 0.2 + (age / 0.2) * 0.92));
        } else if (this.localEmoteTimer < 0.2) {
          this.localEmoteGroup.scale.setScalar(Math.max(0.02, this.localEmoteTimer / 0.2));
        } else {
          this.localEmoteGroup.scale.setScalar(1);
        }
        if (this.localEmoteTimer <= 0) {
          this.localEmoteGroup.visible = false;
        }
      }

      // Update all opponent rigs
      for (const rig of this.opponentRigs.values()) {
        rig.update(dt, this.elapsedSec, this.camera.position);
      }

      // Run external frame subscribers (TweenEngine, DeckAndCards3D, VfxAndAudio)
      for (let i = 0; i < this.frameCallbacks.length; i++) {
        this.frameCallbacks[i](dt, this.elapsedSec);
      }

      this.renderer.render(this.scene, this.camera);
    };

    requestAnimationFrame(tick);
  }

  private updateCameraRig(dt: number, t: number): void {
    const desiredPos = this.responsiveBasePos.clone();
    const desiredLook = this.responsiveLookTarget.clone();
    let desiredFov = this.responsiveBaseFov;

    if (this.crisisZoomActive) {
      desiredPos.z += 0.14;
      desiredPos.y -= 0.04;
      desiredLook.lerp(new THREE.Vector3(0, 1.05, -0.22), 0.45);
      desiredFov = Math.max(42, this.responsiveBaseFov - 10.5);
    } else if (this.stealTargetSeat !== null) {
      const targetAnchor = this.seatWorldAnchors.get(this.stealTargetSeat);
      if (targetAnchor) {
        desiredLook.lerp(new THREE.Vector3(targetAnchor.x * 0.65, 0.92, targetAnchor.z * 0.65), 0.36);
        desiredFov = Math.max(46, this.responsiveBaseFov - 4.5);
      }
    }

    const smooth = 1 - Math.exp(-7.5 * dt);
    this.currentCamPos.lerp(desiredPos, smooth);
    this.currentLookTarget.lerp(desiredLook, smooth);
    if (Math.abs(this.currentFov - desiredFov) > 0.02) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, desiredFov, smooth);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle dual-frequency idle breathing sway
    const swayX = Math.sin(t * 0.82) * 0.006 + Math.sin(t * 1.71 + 1.2) * 0.0025;
    const swayY = Math.sin(t * 1.14 + 0.7) * 0.005 + Math.cos(t * 0.53) * 0.002;

    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    let shakeRollRad = 0;

    if (this.shakeIntensity > 0.0005 && this.shakeElapsed < this.shakeDuration && this.shakeDuration > 0.001) {
      this.shakeElapsed += dt;
      const norm = Math.min(1, this.shakeElapsed / this.shakeDuration);
      const damper = (1 - norm) * (1 - norm);
      const phase = t * 34 + this.shakeSeed;
      const amp = this.shakeIntensity * damper * 0.095;

      shakeX = (Math.sin(phase * 1.07) + 0.5 * Math.sin(phase * 2.31 + 1.7)) * amp;
      shakeY = (Math.cos(phase * 1.19 + 0.5) + 0.5 * Math.sin(phase * 2.63 + 2.9)) * amp;
      shakeZ = Math.sin(phase * 0.89 + 2.1) * amp * 0.45;
      shakeRollRad = Math.sin(phase * 1.41 + 0.8) * this.shakeIntensity * damper * 0.065;

      if (norm >= 1) {
        this.shakeIntensity = 0;
      }
    }

    this.camera.position.set(
      this.currentCamPos.x + swayX + shakeX,
      this.currentCamPos.y + swayY + shakeY,
      this.currentCamPos.z + shakeZ
    );
    this.camera.lookAt(this.currentLookTarget);
    if (Math.abs(shakeRollRad) > 0.0001) {
      this.camera.rotateZ(shakeRollRad);
    }
  }

  private applyCameraImmediate(): void {
    this.camera.position.copy(this.currentCamPos);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.currentLookTarget);
  }

  private buildCenterGamingTable(): void {
    const tableGroup = new THREE.Group();
    tableGroup.name = 'CenterGamingTable';

    // Plush felt surface strictly topping out at Y = 0.80f
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.06, 40), this.feltMat);
    felt.position.set(0, TABLE_SURFACE_Y - 0.03, 0.04);
    felt.raycast = NOOP_RAYCAST;
    tableGroup.add(felt);

    // Gold inlay zone frames under Draw & Discard piles
    const goldInlayMat = new THREE.MeshStandardMaterial({
      color: 0xe0bd5e,
      roughness: 0.38,
      metalness: 0.45,
    });
    for (const pos of [this.drawPilePos, this.discardPilePos]) {
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.004, 0.39), goldInlayMat);
      outer.position.set(pos.x, TABLE_SURFACE_Y - 0.0008, pos.z);
      outer.raycast = NOOP_RAYCAST;
      tableGroup.add(outer);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.0044, 0.36), this.feltMat);
      inner.position.set(pos.x, TABLE_SURFACE_Y - 0.0004, pos.z);
      inner.raycast = NOOP_RAYCAST;
      tableGroup.add(inner);
    }

    // Wooden apron + 8-segment octagonal rim with brass corner studs
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.24, 0.08, 32), this.woodMat);
    apron.position.set(0, TABLE_SURFACE_Y - 0.062, 0.04);
    apron.raycast = NOOP_RAYCAST;
    tableGroup.add(apron);

    const rimSegments = 8;
    const rimRadius = 1.24;
    const segLen = 2 * rimRadius * Math.tan(Math.PI / rimSegments) + 0.09;

    for (let i = 0; i < rimSegments; i++) {
      const angle = (i + 0.5) * ((Math.PI * 2) / rimSegments);
      const rx = Math.sin(angle) * rimRadius;
      const rz = 0.04 + Math.cos(angle) * rimRadius;

      const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.062, 0.11), this.woodMat);
      rail.position.set(rx, TABLE_SURFACE_Y - 0.01, rz);
      rail.rotation.y = angle;
      rail.raycast = NOOP_RAYCAST;
      tableGroup.add(rail);

      const cornerAngle = i * ((Math.PI * 2) / rimSegments);
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), goldInlayMat);
      stud.position.set(
        Math.sin(cornerAngle) * (rimRadius + 0.01),
        TABLE_SURFACE_Y + 0.022,
        0.04 + Math.cos(cornerAngle) * (rimRadius + 0.01)
      );
      stud.raycast = NOOP_RAYCAST;
      tableGroup.add(stud);
    }

    // Central pedestal & 4 splayed legs
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.70, 20), this.woodMat);
    pedestal.position.set(0, 0.37, 0.04);
    pedestal.raycast = NOOP_RAYCAST;
    tableGroup.add(pedestal);

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.07, 24), this.woodMat);
    pedBase.position.set(0, 0.035, 0.04);
    pedBase.raycast = NOOP_RAYCAST;
    tableGroup.add(pedBase);

    this.scene.add(tableGroup);
  }

  private buildProceduralRoomShell(): void {
    const shell = new THREE.Group();
    shell.name = 'ProceduralRoomShell';

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.04, 36), this.floorMat);
    floor.position.set(0, -0.02, 0.5);
    floor.raycast = NOOP_RAYCAST;
    shell.add(floor);

    const rugMat = new THREE.MeshStandardMaterial({ color: 0x732d2d, roughness: 0.92 });
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.008, 36), rugMat);
    rug.position.set(0, 0.004, 0.05);
    rug.raycast = NOOP_RAYCAST;
    shell.add(rug);

    // Curved cozy backdrop panels far behind the Opposite/Left/Right seats
    const panelCount = 9;
    const wallR = 6.6;
    for (let i = 0; i < panelCount; i++) {
      const t = i / (panelCount - 1);
      const deg = THREE.MathUtils.lerp(-108, 108, t);
      const rad = (deg * Math.PI) / 180;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.15, 4.8, 0.16), this.backdropMat);
      panel.position.set(Math.sin(rad) * wallR, 2.3, 0.4 + Math.cos(rad) * wallR);
      panel.rotation.y = rad;
      panel.raycast = NOOP_RAYCAST;
      shell.add(panel);
    }

    this.scene.add(shell);
  }

  private buildProceduralThemeAccents(): void {
    // 1) Game Night warm cozy floor lamps (muted amber shade so no background glare)
    const gn = this.themeGroups.GameNight;
    const lampShadeMat = new THREE.MeshStandardMaterial({
      color: 0xb88642,
      emissive: 0x3b250a,
      roughness: 0.85,
      metalness: 0.02,
    });
    const standMat = new THREE.MeshStandardMaterial({ color: 0x33241c, roughness: 0.78 });
    for (const sx of [-2.7, 2.7]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.85, 10), standMat);
      pole.position.set(sx, 0.92, 2.2);
      pole.raycast = NOOP_RAYCAST;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 16), lampShadeMat);
      shade.position.set(sx, 1.92, 2.2);
      shade.raycast = NOOP_RAYCAST;
      gn.add(pole, shade);
    }

    // 2) Beach Day sand island & umbrella
    const bd = this.themeGroups.BeachDay;
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2ab78, roughness: 0.92 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xd95b48, roughness: 0.72 });
    const sandDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.9, 0.016, 32), sandMat);
    sandDisc.position.set(0, 0.008, 0.3);
    sandDisc.raycast = NOOP_RAYCAST;
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 10), sandMat);
    uPole.position.set(-2.55, 1.12, 2.35);
    uPole.raycast = NOOP_RAYCAST;
    const uTop = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.36, 16), coralMat);
    uTop.position.set(-2.55, 2.32, 2.35);
    uTop.raycast = NOOP_RAYCAST;
    bd.add(sandDisc, uPole, uTop);

    // 3) Winter Havoc snow pines
    const wh = this.themeGroups.WinterHavoc;
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xaabdd1, roughness: 0.85 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e5238, roughness: 0.88 });
    for (const tx of [-2.75, 2.75]) {
      const drift = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.12, 16), snowMat);
      drift.position.set(tx, 0.06, 2.45);
      drift.raycast = NOOP_RAYCAST;
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.1, 14), pineMat);
      tier1.position.set(tx, 0.68, 2.45);
      tier1.raycast = NOOP_RAYCAST;
      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 14), pineMat);
      tier2.position.set(tx, 1.32, 2.45);
      tier2.raycast = NOOP_RAYCAST;
      wh.add(drift, tier1, tier2);
    }

    // 4) Kitchen Chaos checkered tile border & copper stockpots
    const kc = this.themeGroups.KitchenChaos;
    const terraMat = new THREE.MeshStandardMaterial({ color: 0xb34c2e, roughness: 0.72 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xc2b8a3, roughness: 0.75 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb86632, roughness: 0.45, metalness: 0.45 });
    for (let i = 0; i < 16; i++) {
      const rad = (i / 16) * Math.PI * 2;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.012, 0.52), i % 2 === 0 ? terraMat : creamMat);
      tile.position.set(Math.sin(rad) * 2.42, 0.009, 0.08 + Math.cos(rad) * 2.42);
      tile.rotation.y = rad;
      tile.raycast = NOOP_RAYCAST;
      kc.add(tile);
    }
    for (const px of [-2.6, 2.6]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.38, 0.72, 18), copperMat);
      pot.position.set(px, 0.36, 2.35);
      pot.raycast = NOOP_RAYCAST;
      kc.add(pot);
    }

    // 5) Seance Session arcane floor circle, pedestals & floating spirit candles
    const ss = this.themeGroups.SeanceSession;
    const arcaneMat = new THREE.MeshBasicMaterial({
      color: 0x9c52e0,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arcaneRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.02, 40), arcaneMat);
    arcaneRing.rotation.x = -Math.PI * 0.5;
    arcaneRing.position.set(0, 0.01, 0.05);
    arcaneRing.raycast = NOOP_RAYCAST;
    ss.add(arcaneRing);

    const pedMat = new THREE.MeshStandardMaterial({ color: 0x241836, roughness: 0.72 });
    const orbMat = new THREE.MeshBasicMaterial({
      color: 0x5ec8db,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
    });
    for (const sx of [-2.55, 2.55]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.98, 14), pedMat);
      ped.position.set(sx, 0.49, 2.3);
      ped.raycast = NOOP_RAYCAST;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), orbMat);
      orb.position.set(sx, 1.18, 2.3);
      orb.raycast = NOOP_RAYCAST;
      ss.add(ped, orb);
    }
  }

  private async loadAsyncRoomAndThemeProps(paletteTex: THREE.Texture): Promise<void> {
    const cache = ModelCache.instance;
    // Warm ~0.58 diffuse tint so white background furniture behind Opponents never glares brighter than the table
    const mutedRoomTint = 0x968c82;

    void cache
      .loadNormalizedProp(SCENE_MODELS.roomShell, {
        targetMaxSize: 6.4,
        desiredPos: new THREE.Vector3(0, 0, 4.45),
        rotationY: Math.PI,
        albedoTex: paletteTex,
        tintColor: mutedRoomTint,
        roughness: 0.88,
      })
      .then((g) => {
        if (g) this.basePropsGroup.add(g);
      });

    void cache
      .loadNormalizedProp(SCENE_MODELS.bed, {
        targetMaxSize: 1.3,
        desiredPos: new THREE.Vector3(2.55, 0, 2.45),
        rotationY: -2.5,
        albedoTex: paletteTex,
        tintColor: mutedRoomTint,
        roughness: 0.88,
      })
      .then((g) => {
        if (g) this.basePropsGroup.add(g);
      });

    void cache
      .loadNormalizedProp(SCENE_MODELS.smartCombine, {
        targetMaxSize: 0.98,
        desiredPos: new THREE.Vector3(-2.85, 0, 2.75),
        rotationY: 2.3,
        albedoTex: paletteTex,
        tintColor: mutedRoomTint,
        roughness: 0.88,
      })
      .then((g) => {
        if (g) this.basePropsGroup.add(g);
      });

    void cache
      .loadNormalizedProp(SCENE_MODELS.radio, {
        targetMaxSize: 0.72,
        desiredPos: new THREE.Vector3(-2.5, 0, 2.4),
        rotationY: 2.4,
        albedoTex: paletteTex,
        tintColor: mutedRoomTint,
        roughness: 0.88,
      })
      .then((g) => {
        if (g) this.basePropsGroup.add(g);
      });

    // Per-theme OBJ props
    const perimeterAngles = [-0.95, 0.95, -0.55, 0.55, -1.25];
    for (const themeKey of Object.keys(SCENE_MODELS.themes) as ThemeType[]) {
      const urls = SCENE_MODELS.themes[themeKey];
      const group = this.themeGroups[themeKey];
      urls.forEach((url, idx) => {
        const lower = url.toLowerCase();
        if (lower.includes('ocean')) {
          void cache
            .loadNormalizedProp(url, {
              targetMaxSize: 13.5,
              desiredPos: new THREE.Vector3(0, 0.005, 1.2),
              albedoTex: paletteTex,
              tintColor: 0x339ec2,
              roughness: 0.55,
            })
            .then((g) => {
              if (g) group.add(g);
            });
          return;
        }

        const ang = perimeterAngles[idx % perimeterAngles.length];
        const radius = 2.85 + Math.floor(idx / perimeterAngles.length) * 0.55;
        const pos = new THREE.Vector3(Math.sin(ang) * radius, 0, 0.35 + Math.cos(ang) * radius);

        void cache
          .loadNormalizedProp(url, {
            targetMaxSize: lower.includes('train') || lower.includes('furby') ? 0.92 : 0.85,
            desiredPos: pos,
            rotationY: Math.atan2(-pos.x, -pos.z),
            albedoTex: paletteTex,
            tintColor: mutedRoomTint,
            roughness: 0.86,
          })
          .then((g) => {
            if (g) group.add(g);
          });
      });
    }
  }

  private extractMyArmIndex(): number {
    const me = this.latestSeats.find((s) => s.seatIndex === this.mySeatIndex);
    return me ? me.armIndex : 0;
  }
}
