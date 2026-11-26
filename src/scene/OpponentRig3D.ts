import * as THREE from 'three';
import type { EmoteType, PublicSeatInfo, ThemeType } from '../shared/types';
import {
  CARDBACK_SPRITES,
  DEFAULT_PALETTE_URL,
  EMOTE_MAP,
  getArmByIndex,
  getAvatarByIndex,
} from '../shared/assetManifest';
import { ArmRig3D } from './ArmRig3D';
import { ModelCache, NOOP_RAYCAST } from './ModelCache';

interface StealSlotMesh extends THREE.Mesh {
  userData: {
    opponentSeatIndex: number;
    slotIndex: number;
  };
}

/**
 * 3D Opponent Cat Seat Rig (Left, Opposite, or Right relative to local player):
 * - Plush velvet stool + rotating golden active-turn halo ring + Streaking shield ring
 * - Crisp HD OutfitPickerOption* cat character portrait billboard
 * - High-DPI Retina CanvasTexture nameplate + card count pill
 * - 3D curved face-down card fan with direct touch/mouse StealPickSlot raycast support
 * - Hidden-when-idle 3D ArmRig3D + animated Emote popup bubble
 */
export class OpponentRig3D {
  public readonly root = new THREE.Group();
  public readonly armRig = new ArmRig3D();

  private seatInfo: PublicSeatInfo | null = null;
  private currentTheme: ThemeType = 'GameNight';
  private isCurrentTurn = false;
  private stealModeActive = false;
  private hoveredSlotIndex: number | null = null;

  private readonly billboardGroup = new THREE.Group();
  private readonly breathPivot = new THREE.Group();
  private readonly portraitMesh: THREE.Mesh;
  private readonly portraitMat: THREE.MeshBasicMaterial;
  private readonly frameRingMesh: THREE.Mesh;
  private readonly frameRingMat: THREE.MeshBasicMaterial;

  private readonly turnHaloMesh: THREE.Mesh;
  private readonly turnHaloMat: THREE.MeshBasicMaterial;
  private readonly shieldRingMesh: THREE.Mesh;
  private readonly shieldRingMat: THREE.MeshBasicMaterial;

  private readonly labelCanvas: HTMLCanvasElement;
  private readonly labelCtx: CanvasRenderingContext2D;
  private readonly labelTex: THREE.CanvasTexture;
  private readonly labelMesh: THREE.Mesh;
  private lastLabelSignature = '';

  private readonly handFanGroup = new THREE.Group();
  private readonly cardSlots: StealSlotMesh[] = [];
  private readonly cardGlowMeshes: THREE.Mesh[] = [];
  private cardBackTex: THREE.Texture | null = null;

  private readonly emoteGroup = new THREE.Group();
  private readonly emoteIconMat: THREE.MeshBasicMaterial;
  private readonly emoteBgCanvas: HTMLCanvasElement;
  private readonly emoteBgTex: THREE.CanvasTexture;
  private emoteTimer = 0;

  private loadedAvatarIndex = -999;
  private loadedArmKey = '';
  private phaseOffset = 0;

  private static sharedCardGeo: THREE.PlaneGeometry | null = null;
  private static sharedCardGlowGeo: THREE.PlaneGeometry | null = null;

  constructor() {
    this.root.name = 'OpponentRig3D';

    // 1) Plush 3D velvet stool & wooden column beneath seat anchor
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0x6b2840,
      roughness: 0.75,
      metalness: 0.05,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x4d2e1a,
      roughness: 0.8,
      metalness: 0.04,
    });

    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.09, 20), cushionMat);
    cushion.position.set(0, -0.06, -0.04);
    cushion.raycast = NOOP_RAYCAST;
    this.root.add(cushion);

    const stoolCol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.68, 14), woodMat);
    stoolCol.position.set(0, -0.44, -0.04);
    stoolCol.raycast = NOOP_RAYCAST;
    this.root.add(stoolCol);

    // 2) Active-Turn Golden Halo Ring + Streaking Shield Ring
    this.turnHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffd638,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.turnHaloMesh = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.35, 36), this.turnHaloMat);
    this.turnHaloMesh.rotation.x = -Math.PI * 0.5;
    this.turnHaloMesh.position.set(0, 0.014, 0.14);
    this.turnHaloMesh.visible = false;
    this.turnHaloMesh.raycast = NOOP_RAYCAST;
    this.root.add(this.turnHaloMesh);

    this.shieldRingMat = new THREE.MeshBasicMaterial({
      color: 0xff8c24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shieldRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 32), this.shieldRingMat);
    this.shieldRingMesh.rotation.x = -Math.PI * 0.5;
    this.shieldRingMesh.position.set(0, 0.018, 0.14);
    this.shieldRingMesh.visible = false;
    this.shieldRingMesh.raycast = NOOP_RAYCAST;
    this.root.add(this.shieldRingMesh);

    // 3) Camera-Billboarded Cat Portrait + High-DPI Nameplate
    this.billboardGroup.position.set(0, 0.26, 0);
    this.root.add(this.billboardGroup);
    this.billboardGroup.add(this.breathPivot);

    this.frameRingMat = new THREE.MeshBasicMaterial({
      color: 0x2a2440,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.frameRingMesh = new THREE.Mesh(new THREE.CircleGeometry(0.235, 32), this.frameRingMat);
    this.frameRingMesh.position.set(0, -0.03, -0.008);
    this.frameRingMesh.raycast = NOOP_RAYCAST;
    this.breathPivot.add(this.frameRingMesh);

    this.portraitMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.createFallbackCatTexture(),
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
    });
    this.portraitMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.47), this.portraitMat);
    this.portraitMesh.position.set(0, -0.03, 0.004);
    this.portraitMesh.raycast = NOOP_RAYCAST;
    this.breathPivot.add(this.portraitMesh);

    // High-DPI Retina 512x168 Nameplate + Card Count Pill
    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 512;
    this.labelCanvas.height = 168;
    const ctx = this.labelCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for OpponentRig3D nameplate');
    }
    this.labelCtx = ctx;

    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelTex.minFilter = THREE.LinearFilter;
    this.labelTex.magFilter = THREE.LinearFilter;

    const labelMat = new THREE.MeshBasicMaterial({
      map: this.labelTex,
      transparent: true,
      depthWrite: false,
    });
    this.labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.25), labelMat);
    this.labelMesh.position.set(0, 0.34, 0.012);
    this.labelMesh.raycast = NOOP_RAYCAST;
    this.billboardGroup.add(this.labelMesh);

    // 4) Emote Popup Bubble (beside cat's head)
    this.emoteBgCanvas = document.createElement('canvas');
    this.emoteBgCanvas.width = 256;
    this.emoteBgCanvas.height = 256;
    this.emoteBgTex = new THREE.CanvasTexture(this.emoteBgCanvas);
    this.emoteBgTex.colorSpace = THREE.SRGBColorSpace;
    this.drawEmoteBubbleCard('');

    const emoteCardMat = new THREE.MeshBasicMaterial({
      map: this.emoteBgTex,
      transparent: true,
      depthWrite: false,
    });
    const emoteCardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), emoteCardMat);
    emoteCardMesh.raycast = NOOP_RAYCAST;
    this.emoteGroup.add(emoteCardMesh);

    this.emoteIconMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
    });
    const emoteIconMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20), this.emoteIconMat);
    emoteIconMesh.position.set(0, 0.032, 0.008);
    emoteIconMesh.raycast = NOOP_RAYCAST;
    this.emoteGroup.add(emoteIconMesh);

    this.emoteGroup.position.set(0.35, 0.08, 0.025);
    this.emoteGroup.visible = false;
    this.billboardGroup.add(this.emoteGroup);

    // 5) 3D Fanned Face-Down Hand in front of opponent seat
    this.handFanGroup.name = 'OpponentHandFan';
    this.handFanGroup.position.set(0, 0.11, 0.44);
    this.root.add(this.handFanGroup);

    // 6) Hidden-when-idle 3D Arm Rig anchored at opponent's right table edge
    this.armRig.root.position.set(0.22, 0.08, 0.22);
    this.root.add(this.armRig.root);

    // Re-render canvas badges once Google Fonts ('Baloo 2' & 'Be Vietnam Pro') finish loading
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(() => {
        this.lastLabelSignature = '';
        if (this.seatInfo) {
          this.redrawNameplateCanvas(this.seatInfo);
        }
      });
    }
  }

  public placeAtAnchor(
    worldPos: THREE.Vector3,
    lookAtCenter: THREE.Vector3,
    inboardSign: number
  ): void {
    this.root.position.copy(worldPos);
    // Orient root so +Z faces table center!
    const m = new THREE.Matrix4().lookAt(lookAtCenter, worldPos, THREE.Object3D.DEFAULT_UP);
    this.root.quaternion.setFromRotationMatrix(m);

    this.emoteGroup.position.set(inboardSign * 0.35, 0.08, 0.025);
  }

  public setCompactMode(compact: boolean): void {
    this.billboardGroup.position.set(0, compact ? 0.22 : 0.26, 0);
    this.billboardGroup.scale.setScalar(compact ? 0.88 : 1.0);
  }

  public syncState(
    seat: PublicSeatInfo,
    isCurrentTurn: boolean,
    theme: ThemeType
  ): void {
    this.seatInfo = seat;
    this.isCurrentTurn = isCurrentTurn && seat.isAlive;
    this.phaseOffset = seat.seatIndex * 1.87 + 0.4;

    const themeChanged = this.currentTheme !== theme;
    this.currentTheme = theme;

    this.turnHaloMesh.visible = this.isCurrentTurn;
    this.shieldRingMesh.visible = Boolean(seat.hasStreakingShieldActive && seat.isAlive);

    // Ghosted state when eliminated
    if (!seat.isAlive) {
      this.portraitMat.color.setHex(0x768094);
      this.portraitMat.opacity = 0.46;
      this.frameRingMat.color.setHex(0x1f2029);
      this.frameRingMat.opacity = 0.55;
    } else {
      this.portraitMat.color.setHex(0xffffff);
      this.portraitMat.opacity = 1.0;
      this.frameRingMat.color.setHex(this.isCurrentTurn ? 0xd99b16 : 0x26203b);
      this.frameRingMat.opacity = this.isCurrentTurn ? 0.92 : 0.78;
    }

    // Load HD cat portrait if avatarIndex changed
    if (this.loadedAvatarIndex !== seat.avatarIndex) {
      this.loadedAvatarIndex = seat.avatarIndex;
      const avatarItem = getAvatarByIndex(seat.avatarIndex);
      void ModelCache.instance.loadTexture(avatarItem.url).then((tex) => {
        if (tex && this.loadedAvatarIndex === seat.avatarIndex) {
          this.portraitMat.map = tex;
          this.portraitMat.needsUpdate = true;
        }
      });
    }

    // Configure 3D Arm if armIndex or theme changed
    const armKey = `${seat.armIndex}|${theme}`;
    if (this.loadedArmKey !== armKey) {
      this.loadedArmKey = armKey;
      const armItem = getArmByIndex(seat.armIndex);
      void this.armRig.configure({
        objUrl: armItem.objUrl,
        texUrl: armItem.texUrl,
        defaultPaletteUrl: DEFAULT_PALETTE_URL,
        isLocalSouth: false,
        colorSeed: seat.seatIndex,
        theme,
      });
    }

    // Refresh themed card-back texture on fanned cards if needed
    if (themeChanged || !this.cardBackTex) {
      const backUrl = CARDBACK_SPRITES[theme];
      void ModelCache.instance.loadTexture(backUrl).then((tex) => {
        if (tex && this.currentTheme === theme) {
          this.cardBackTex = tex;
          this.applyCardBackTextureToSlots();
        }
      });
    }

    // Rebuild 3D card fan count & layout
    this.syncHandCardCount(seat.isAlive ? seat.cardCount : 0, seat.seatIndex);

    // Redraw Retina canvas label only when visible data changed
    const sig = [
      seat.name,
      seat.cardCount,
      seat.isAlive ? '1' : '0',
      this.isCurrentTurn ? '1' : '0',
      seat.isBot ? '1' : '0',
      seat.isHost ? '1' : '0',
      seat.isConnected ? '1' : '0',
      seat.hasStreakingShieldActive ? '1' : '0',
      this.stealModeActive ? '1' : '0',
    ].join('|');

    if (sig !== this.lastLabelSignature) {
      this.lastLabelSignature = sig;
      this.redrawNameplateCanvas(seat);
    }
  }

  public setStealMode(active: boolean): void {
    if (this.stealModeActive === active) {
      return;
    }
    this.stealModeActive = active;
    if (!active) {
      this.hoveredSlotIndex = null;
    }
    this.layoutHandFan();
    if (this.seatInfo) {
      this.lastLabelSignature = '';
      this.redrawNameplateCanvas(this.seatInfo);
    }
  }

  public updateStealHover(raycaster: THREE.Raycaster): boolean {
    if (!this.stealModeActive || this.cardSlots.length === 0) {
      this.hoveredSlotIndex = null;
      return false;
    }

    const hits = raycaster.intersectObjects(this.cardSlots, false);
    const nextHover = hits.length > 0 ? (hits[0].object as StealSlotMesh).userData.slotIndex : null;
    if (nextHover !== this.hoveredSlotIndex) {
      this.hoveredSlotIndex = nextHover;
      this.layoutHandFan();
    }
    return nextHover !== null;
  }

  public pickStealCardSlot(raycaster: THREE.Raycaster): number | null {
    if (!this.stealModeActive || this.cardSlots.length === 0) {
      return null;
    }
    const hits = raycaster.intersectObjects(this.cardSlots, false);
    if (hits.length === 0) {
      return null;
    }
    return (hits[0].object as StealSlotMesh).userData.slotIndex;
  }

  public showEmote(emote: EmoteType): void {
    const spec = EMOTE_MAP[emote];
    if (!spec) {
      return;
    }

    this.drawEmoteBubbleCard(spec.label);
    this.emoteGroup.visible = true;
    this.emoteGroup.scale.setScalar(0.2);
    this.emoteTimer = 2.75;

    void ModelCache.instance.loadTexture(spec.url).then((tex) => {
      if (tex) {
        this.emoteIconMat.map = tex;
        this.emoteIconMat.needsUpdate = true;
      }
    });
  }

  public update(dt: number, elapsed: number, cameraWorldPos: THREE.Vector3): void {
    this.armRig.update(dt);

    // Orient cat portrait & nameplate billboard cleanly toward camera
    const worldBillboardPos = new THREE.Vector3();
    this.billboardGroup.getWorldPosition(worldBillboardPos);
    const lookTarget = new THREE.Vector3(
      cameraWorldPos.x,
      THREE.MathUtils.lerp(worldBillboardPos.y, cameraWorldPos.y, 0.32),
      cameraWorldPos.z
    );
    this.billboardGroup.lookAt(lookTarget);

    // Breathing & active turn halo animation
    const t = elapsed + this.phaseOffset;
    const alive = this.seatInfo?.isAlive ?? true;

    if (alive) {
      const speed = this.isCurrentTurn ? 2.9 : 1.85;
      const bobY = Math.sin(t * speed) * 0.012;
      const tiltZ = Math.sin(t * speed * 0.55) * 0.032;
      this.breathPivot.position.set(0, bobY, 0);
      this.breathPivot.rotation.set(0, 0, tiltZ);
    } else {
      this.breathPivot.position.set(0, Math.sin(t * 1.2) * 0.014, 0);
      this.breathPivot.rotation.set(0, 0, -0.16);
    }

    if (this.turnHaloMesh.visible) {
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.065;
      this.turnHaloMesh.scale.set(pulse, pulse, 1);
      this.turnHaloMesh.rotation.z += dt * 0.55;
      this.turnHaloMat.opacity = 0.68 + Math.sin(elapsed * 4.2) * 0.2;
    }

    if (this.shieldRingMesh.visible) {
      this.shieldRingMesh.rotation.z -= dt * 0.85;
      this.shieldRingMat.opacity = 0.55 + Math.sin(elapsed * 5.5) * 0.2;
    }

    // Pulse cyan-gold glow on stealable cards
    if (this.stealModeActive) {
      const glowAlpha = 0.68 + Math.sin(elapsed * 6.0) * 0.24;
      for (let i = 0; i < this.cardGlowMeshes.length; i++) {
        const gm = this.cardGlowMeshes[i];
        gm.visible = true;
        (gm.material as THREE.MeshBasicMaterial).opacity =
          this.hoveredSlotIndex === i ? 0.98 : glowAlpha;
      }
    }

    // Emote popup pop-in, wiggle, and fade-out
    if (this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      const age = 2.75 - this.emoteTimer;
      if (age < 0.22) {
        const u = age / 0.22;
        const back = 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
        this.emoteGroup.scale.setScalar(Math.max(0.05, back));
      } else if (this.emoteTimer < 0.2) {
        this.emoteGroup.scale.setScalar(Math.max(0.01, this.emoteTimer / 0.2));
      } else {
        this.emoteGroup.scale.setScalar(1);
      }
      this.emoteGroup.rotation.z = Math.sin(elapsed * 7.5) * 0.07;

      if (this.emoteTimer <= 0) {
        this.emoteTimer = 0;
        this.emoteGroup.visible = false;
      }
    }
  }

  private syncHandCardCount(cardCount: number, seatIndex: number): void {
    const visibleCount = Math.max(0, Math.min(16, cardCount));

    if (!OpponentRig3D.sharedCardGeo) {
      OpponentRig3D.sharedCardGeo = new THREE.PlaneGeometry(0.185, 0.265);
    }
    if (!OpponentRig3D.sharedCardGlowGeo) {
      OpponentRig3D.sharedCardGlowGeo = new THREE.PlaneGeometry(0.215, 0.295);
    }

    while (this.cardSlots.length > visibleCount) {
      const removed = this.cardSlots.pop()!;
      const glow = this.cardGlowMeshes.pop()!;
      this.handFanGroup.remove(removed);
      this.handFanGroup.remove(glow);
    }

    while (this.cardSlots.length < visibleCount) {
      const slotIdx = this.cardSlots.length;
      const cardMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.cardBackTex,
        roughness: 0.58,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(OpponentRig3D.sharedCardGeo, cardMat) as unknown as StealSlotMesh;
      mesh.userData = { opponentSeatIndex: seatIndex, slotIndex: slotIdx };
      this.handFanGroup.add(mesh);
      this.cardSlots.push(mesh);

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x38f2ff,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(OpponentRig3D.sharedCardGlowGeo, glowMat);
      glowMesh.visible = false;
      glowMesh.raycast = NOOP_RAYCAST;
      this.handFanGroup.add(glowMesh);
      this.cardGlowMeshes.push(glowMesh);
    }

    for (let i = 0; i < this.cardSlots.length; i++) {
      this.cardSlots[i].userData.opponentSeatIndex = seatIndex;
      this.cardSlots[i].userData.slotIndex = i;
    }

    this.layoutHandFan();
  }

  private layoutHandFan(): void {
    const n = this.cardSlots.length;
    if (n === 0) {
      return;
    }

    const spreadWidth = Math.min(0.68, (n - 1) * (this.stealModeActive ? 0.115 : 0.072));
    const maxAngle = Math.min(0.42, (n - 1) * 0.06);

    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1 .. +1
      const isHovered = this.stealModeActive && this.hoveredSlotIndex === i;

      const x = t * spreadWidth * 0.5;
      const arcY = (1 - t * t) * 0.028 + (this.stealModeActive ? 0.075 : 0) + (isHovered ? 0.065 : 0);
      const z = i * 0.003 + (isHovered ? 0.04 : 0);
      const tiltPitch = this.stealModeActive ? -0.32 : -0.62;
      const fanRoll = -t * maxAngle;

      const card = this.cardSlots[i];
      card.position.set(x, arcY, z);
      card.rotation.set(tiltPitch, 0, fanRoll);
      const scale = isHovered ? 1.22 : this.stealModeActive ? 1.08 : 1.0;
      card.scale.setScalar(scale);

      const glow = this.cardGlowMeshes[i];
      glow.visible = this.stealModeActive;
      glow.position.set(x, arcY, z - 0.002);
      glow.rotation.copy(card.rotation);
      glow.scale.setScalar(scale);
      (glow.material as THREE.MeshBasicMaterial).color.setHex(isHovered ? 0xffd93b : 0x38f2ff);
    }
  }

  private applyCardBackTextureToSlots(): void {
    for (let i = 0; i < this.cardSlots.length; i++) {
      const mat = this.cardSlots[i].material as THREE.MeshStandardMaterial;
      mat.map = this.cardBackTex;
      mat.needsUpdate = true;
    }
  }

  private redrawNameplateCanvas(seat: PublicSeatInfo): void {
    const ctx = this.labelCtx;
    const w = this.labelCanvas.width;
    const h = this.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Top nameplate pill
    const pillX = 16;
    const pillY = 10;
    const pillW = w - 32;
    const pillH = 86;

    ctx.save();
    this.roundRectPath(ctx, pillX, pillY, pillW, pillH, 24);
    if (!seat.isAlive) {
      ctx.fillStyle = 'rgba(26, 28, 38, 0.82)';
      ctx.strokeStyle = 'rgba(130, 138, 158, 0.6)';
    } else if (this.stealModeActive) {
      ctx.fillStyle = 'rgba(12, 62, 82, 0.94)';
      ctx.strokeStyle = '#38f2ff';
    } else if (this.isCurrentTurn) {
      ctx.fillStyle = 'rgba(84, 52, 8, 0.95)';
      ctx.strokeStyle = '#ffd43b';
    } else {
      ctx.fillStyle = 'rgba(18, 18, 32, 0.90)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    }
    ctx.lineWidth = this.isCurrentTurn || this.stealModeActive ? 5 : 3;
    ctx.fill();
    ctx.stroke();

    // Player Name + Host tag (Vietnamese-safe font stack)
    let displayName = seat.name || `Ghế ${seat.seatIndex + 1}`;
    if (displayName.length > 18) {
      displayName = displayName.slice(0, 17) + '…';
    }
    if (seat.isHost && !seat.isBot) {
      displayName = `★ ${displayName}`;
    }

    ctx.font = '800 32px "Baloo 2", "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = !seat.isAlive
      ? '#9aa2b4'
      : this.stealModeActive
      ? '#7ef9ff'
      : this.isCurrentTurn
      ? '#ffe266'
      : '#ffffff';
    ctx.fillText(displayName, w * 0.5, pillY + pillH * 0.53, pillW - 28);
    ctx.restore();

    // Bottom card-count / Vietnamese status badge pill
    const badgeW = 368;
    const badgeH = 54;
    const badgeX = (w - badgeW) * 0.5;
    const badgeY = 104;

    ctx.save();
    this.roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 20);
    ctx.fillStyle = !seat.isAlive
      ? 'rgba(104, 24, 32, 0.92)'
      : this.stealModeActive
      ? 'rgba(14, 118, 138, 0.96)'
      : !seat.isConnected && !seat.isBot
      ? 'rgba(112, 62, 14, 0.94)'
      : this.isCurrentTurn
      ? 'rgba(112, 72, 10, 0.95)'
      : 'rgba(54, 34, 82, 0.94)';
    ctx.strokeStyle = this.stealModeActive
      ? '#80faff'
      : this.isCurrentTurn
      ? '#ffd84d'
      : seat.hasStreakingShieldActive
      ? '#ff9838'
      : 'rgba(255, 226, 138, 0.45)';
    ctx.lineWidth = this.stealModeActive || this.isCurrentTurn ? 3 : 2.5;
    ctx.fill();
    ctx.stroke();

    let subText: string;
    if (!seat.isAlive) {
      subText = 'BAY MÀU';
    } else if (!seat.isConnected && !seat.isBot) {
      subText = `MẤT MẠNG • ${seat.cardCount} LÁ`;
    } else if (this.stealModeActive) {
      subText = 'CHẠM CHÔM BÀI!';
    } else {
      const parts: string[] = [];
      if (this.isCurrentTurn) {
        parts.push('ĐANG ĐI');
      } else if (seat.isBot) {
        parts.push('MÁY');
      }
      parts.push(`${seat.cardCount} LÁ`);
      if (seat.hasStreakingShieldActive) {
        parts.push('ÔM BOM');
      }
      subText = parts.join(' • ');
    }

    ctx.font = '800 22px "Baloo 2", "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = !seat.isAlive
      ? '#ffb3b3'
      : this.stealModeActive
      ? '#e0ffff'
      : this.isCurrentTurn
      ? '#ffeb85'
      : '#fff2c2';
    ctx.fillText(subText, w * 0.5, badgeY + badgeH * 0.53, badgeW - 24);
    ctx.restore();

    this.labelTex.needsUpdate = true;
  }

  private drawEmoteBubbleCard(label: string): void {
    const ctx = this.emoteBgCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 256);

    this.roundRectPath(ctx, 14, 14, 228, 228, 44);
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

    this.emoteBgTex.needsUpdate = true;
  }

  private createFallbackCatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f08c32';
      ctx.beginPath();
      ctx.arc(64, 72, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(28, 52);
      ctx.lineTo(22, 16);
      ctx.lineTo(52, 36);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(100, 52);
      ctx.lineTo(106, 16);
      ctx.lineTo(76, 36);
      ctx.fill();
      ctx.fillStyle = '#14121a';
      ctx.beginPath();
      ctx.arc(48, 68, 7, 0, Math.PI * 2);
      ctx.arc(80, 68, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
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
  }
}
