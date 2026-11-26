import * as THREE from 'three';
import type { SfxType, ThemeType, VfxType } from '../shared/types';
import * as AssetManifest from '../shared/assetManifest';
import { ModelCache, NOOP_RAYCAST } from './ModelCache';
import type { TableScene3D } from './TableScene3D';
import { TweenEngine } from './TweenEngine';

interface LiveParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  gravity: number;
  age: number;
  lifetime: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface LiveFlipbook {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  frames: THREE.CanvasTexture[];
  fps: number;
  age: number;
  duration: number;
  baseScale: number;
}

interface LiveGhost {
  root: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  origin: THREE.Vector3;
  age: number;
  duration: number;
}

interface LiveShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

function extractUrlList(raw: unknown): string[] {
  if (!raw) return [];
  if (typeof raw === 'string') return [raw];
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === 'string' && v.length > 0);
  }
  if (typeof raw === 'object' && raw !== null && 'url' in raw) {
    const u = (raw as { url?: unknown }).url;
    if (typeof u === 'string') return [u];
  }
  return [];
}

function resolveMusicTrackUrl(key: 'menu' | ThemeType): string | null {
  const manifestAny = AssetManifest as Record<string, unknown>;
  const musicMap = (manifestAny.MUSIC_URLS ?? {}) as Record<string, unknown>;

  if (key === 'menu') {
    const direct =
      musicMap.menu ??
      musicMap.Menu ??
      musicMap.lobby ??
      musicMap.Lobby;
    const list = extractUrlList(direct);
    return list[0] ?? '/assets/audio/Music_FrontEnd_Loop.ogg';
  }

  const directTheme = musicMap[key];
  const nestedThemes =
    typeof musicMap.themes === 'object' && musicMap.themes !== null
      ? (musicMap.themes as Record<string, unknown>)[key]
      : undefined;

  const list = extractUrlList(directTheme ?? nestedThemes);
  if (list.length > 0) return list[0];

  const fallbackMap: Record<ThemeType, string> = {
    GameNight: '/assets/audio/Music_Gameplay_A.ogg',
    BeachDay: '/assets/audio/Music_Gameplay_B.ogg',
    WinterHavoc: '/assets/audio/Music_Gameplay_C.ogg',
    KitchenChaos: '/assets/audio/Music_Gameplay_D.ogg',
    SeanceSession: '/assets/audio/Music_Gameplay_E.ogg'
  };
  return fallbackMap[key];
}

function resolveSfxUrls(sfx: SfxType): string[] {
  const manifestAny = AssetManifest as Record<string, unknown>;
  const sfxMap = (manifestAny.SFX_URLS ?? {}) as Record<string, unknown>;
  return extractUrlList(sfxMap[sfx]);
}

function resolveVfxAtlasUrl(vfx: VfxType): string | null {
  const manifestAny = AssetManifest as Record<string, unknown>;
  const vfxMap = (manifestAny.VFX_ATLAS_MAP ?? {}) as Record<string, unknown>;
  const list = extractUrlList(vfxMap[vfx]);
  return list[0] ?? null;
}

const VI_POP_TEXT_MAP: Record<string, string> = {
  'NOPE!': 'KHÔNG!',
  'NOPE': 'KHÔNG!',
  'YUP!': 'ĐƯỢC ĐẤY!',
  'YUP': 'ĐƯỢC ĐẤY!',
  'DEFUSED!': 'ĐÃ GỠ BOM!',
  'BOOM!': 'BÙM!',
  'KABOOM!': 'BÙM!',
  'IMPLODED!': 'SẬP HẦM!',
  'IMPLOSION!': 'SẬP HẦM!',
  'REVERSE!': 'ĐẢO CHIỀU!',
  'ATTACK!': 'TẤN CÔNG!',
  'TARGETED ATTACK!': 'CHỈ MẶT TẤN CÔNG!',
  'SKIP!': 'BỎ LƯỢT!',
  'SUPER SKIP!': 'SIÊU BỎ LƯỢT!',
  'SHUFFLE!': 'XÀO BÀI!',
  'SEE THE FUTURE!': 'XEM TƯƠNG LAI!',
  'ALTER THE FUTURE!': 'SỬA TƯƠNG LAI!',
  'CATOMIC BOMB!': 'BOM HẠT NHÂN!',
  'FAVOR!': 'XIN XỎ!',
  '2-CAT STEAL!': 'CHÔM BÀI!',
  '3-CAT HEIST!': 'ĐỌC TÊN CHÔM BÀI!'
};

const VFX_DEFAULT_VI_BANNER: Partial<Record<VfxType, string>> = {
  Nope: 'KHÔNG!',
  Yup: 'ĐƯỢC ĐẤY!',
  DefuseHeal: 'ĐÃ GỠ BOM!',
  BombExplosion: 'BÙM!',
  Implosion: 'SẬP HẦM!',
  Reverse: 'ĐẢO CHIỀU!'
};

function localizePopBanner(rawText?: string, fallbackVfx?: VfxType): string | undefined {
  if (!rawText) {
    return fallbackVfx ? VFX_DEFAULT_VI_BANNER[fallbackVfx] : undefined;
  }
  const trimmed = rawText.trim();
  const mapped = VI_POP_TEXT_MAP[trimmed.toUpperCase()];
  return mapped ?? trimmed;
}

const VFX_THEME_HEX: Record<VfxType, number> = {
  CardPlayDust: 0xfff0cc,
  Shuffle: 0xfac240,
  SeeTheFuture: 0xdc5cff,
  Attack: 0xff7024,
  Skip: 0x3dadff,
  Favor: 0xf5c84c,
  Nope: 0xff3338,
  Yup: 0x47f575,
  CatCombo: 0x52ebfa,
  BombSparks: 0xff6214,
  BombExplosion: 0xff5214,
  DefuseHeal: 0x4cf86b,
  Implosion: 0xb82eff,
  Reverse: 0x2ef5e0,
  AlterTheFuture: 0xff8ff2,
  TargetedAttack: 0xff3829,
  CatomicBomb: 0x9eff2e,
  SuperSkip: 0x38d6ff
};

/**
 * Unified 3D Visual Effects & iOS-Safari-Safe Audio Engine.
 * - Unlocks WebAudio on first pointerdown/touchstart
 * - Decodes real EK2 audio clips when browser supports them, with automatic zero-latency
 *   WebAudio procedural synthesizer fallback whenever Safari/WebKit rejects .ogg!
 * - Auto-slices *.fla._Atlas_.png spritesheets into 3D Three.js billboard flipbooks,
 *   particles, shockwaves, ascending 3D catghost.obj spirit, and Retina floating pop text.
 */
export class VfxAndAudio {
  public isMusicMuted = false;

  private readonly tableScene: TableScene3D;
  private readonly vfxRoot = new THREE.Group();

  private audioCtx: AudioContext | null = null;
  private audioUnlocked = false;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly decodedClipCache = new Map<string, AudioBuffer | 'unsupported'>();
  private readonly decodeInFlight = new Map<string, Promise<AudioBuffer | 'unsupported'>>();
  private lastHoverSfxMs = 0;

  // Music state (HTMLAudio + procedural WebAudio groove fallback for iOS Safari .ogg)
  private desiredMusicTrack: 'menu' | ThemeType | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private activeHtmlAudioUrl: string | null = null;
  private synthMusicTimer: number | null = null;
  private synthMusicStep = 0;

  // Accelerating Bomb Crisis Tick state
  private bombTickActive = false;
  private bombTickElapsed = 0;
  private bombTickNextAt = 0;

  // Live 3D VFX collections
  private readonly particles: LiveParticle[] = [];
  private readonly flipbooks: LiveFlipbook[] = [];
  private readonly ghosts: LiveGhost[] = [];
  private readonly shockwaves: LiveShockwave[] = [];
  private readonly slicedAtlasCache = new Map<string, Promise<THREE.CanvasTexture[]>>();

  private softGlowTex: THREE.CanvasTexture | null = null;
  private ringGlowTex: THREE.CanvasTexture | null = null;

  constructor(tableScene: TableScene3D) {
    this.tableScene = tableScene;
    this.vfxRoot.name = 'EK2_VfxRoot';
    this.tableScene.scene.add(this.vfxRoot);

    this.softGlowTex = this.createRadialTexture(64, false);
    this.ringGlowTex = this.createRadialTexture(96, true);

    // Register frame loop for both TweenEngine and live particles/flipbooks/ghosts
    this.tableScene.onFrame((dt, elapsed) => {
      TweenEngine.update(dt, elapsed);
      this.updateFrame(dt);
    });

    // Auto-unlock audio on first touch/click anywhere (critical for iPhone Safari & Android Chrome)
    if (typeof window !== 'undefined') {
      const unlockHandler = () => this.unlockAudio();
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('touchstart', unlockHandler, { passive: true });
      window.addEventListener('touchend', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  }

  public unlockAudio(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!this.audioUnlocked) {
      this.audioUnlocked = true;
      try {
        // Play a 1-frame silent buffer to unlock iOS Safari hardware output
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore
      }
    }

    if (this.desiredMusicTrack && !this.isMusicMuted) {
      this.startDesiredMusicPlayback(this.desiredMusicTrack);
    }
  }

  public playMenuMusic(): void {
    this.desiredMusicTrack = 'menu';
    this.startDesiredMusicPlayback('menu');
  }

  public playThemeMusic(theme: ThemeType): void {
    this.desiredMusicTrack = theme;
    this.startDesiredMusicPlayback(theme);
  }

  public toggleMusicMute(): boolean {
    this.isMusicMuted = !this.isMusicMuted;
    if (this.isMusicMuted) {
      if (this.activeHtmlAudio) {
        this.activeHtmlAudio.muted = true;
        this.activeHtmlAudio.pause();
      }
      this.stopSynthMusicLoop();
    } else if (this.desiredMusicTrack) {
      this.startDesiredMusicPlayback(this.desiredMusicTrack);
    }
    return this.isMusicMuted;
  }

  public playSfx(sfx: SfxType): void {
    if (sfx === 'CardHover') {
      const now = performance.now();
      if (now - this.lastHoverSfxMs < 40) return;
      this.lastHoverSfxMs = now;
    }

    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const urls = resolveSfxUrls(sfx);
    if (urls.length > 0 && ctx) {
      const chosenUrl = urls[Math.floor(Math.random() * urls.length)];
      const cached = this.decodedClipCache.get(chosenUrl);

      if (cached && cached !== 'unsupported') {
        this.playDecodedBuffer(ctx, cached, sfx);
        return;
      }

      if (cached !== 'unsupported') {
        // Kick off background fetch+decode for subsequent plays while playing crisp synth immediately!
        this.fetchAndDecodeClip(ctx, chosenUrl).catch(() => {});
      }
    }

    if (ctx) {
      this.playSynthSfx(ctx, sfx);
    }
  }

  public startBombTick(): void {
    this.bombTickActive = true;
    this.bombTickElapsed = 0;
    this.bombTickNextAt = 0;
  }

  public stopBombTick(): void {
    this.bombTickActive = false;
    this.bombTickElapsed = 0;
  }

  public playVfx(vfx: VfxType, worldPos: THREE.Vector3, bannerText?: string): void {
    const hex = VFX_THEME_HEX[vfx] ?? 0xffffff;
    const isDust = vfx === 'CardPlayDust';

    this.spawnParticleBurst(
      worldPos,
      hex,
      isDust ? 16 : 30,
      isDust ? 0.95 : 2.1,
      isDust ? -0.35 : 2.4,
      isDust ? 0.11 : 0.16,
      !isDust
    );

    if (vfx === 'Implosion') {
      this.spawnShockwave(worldPos, 0xb82eff, 2.25, 0.08, 0.45, 0.92);
      this.spawnImplosionVortex(worldPos);
    } else if (vfx === 'CatomicBomb') {
      this.spawnShockwave(worldPos, 0x9eff2e, 0.12, 2.35, 0.52, 0.92);
    } else if (vfx === 'Reverse') {
      this.spawnShockwave(worldPos, 0x2ef5e0, 0.12, 1.45, 0.38, 0.88);
    } else if (vfx === 'Nope' || vfx === 'Yup' || vfx === 'Attack' || vfx === 'TargetedAttack') {
      this.spawnShockwave(worldPos, hex, 0.12, 1.28, 0.32, 0.82);
    } else if (vfx === 'BombSparks') {
      this.spawnParticleBurst(worldPos, 0xffaa22, 36, 2.6, 5.2, 0.09, true);
    }

    if (vfx !== 'CardPlayDust' && vfx !== 'BombSparks') {
      const atlasUrl = resolveVfxAtlasUrl(vfx);
      if (atlasUrl) {
        this.spawnAtlasFlipbook(atlasUrl, worldPos, hex, vfx === 'BombExplosion' ? 0.92 : 0.62);
      }
    }

    const localizedBanner = localizePopBanner(bannerText);
    if (localizedBanner) {
      const upPos = worldPos.clone().add(new THREE.Vector3(0, 0.34, 0));
      const colorCss = `#${new THREE.Color(hex).getHexString()}`;
      this.spawnFloatingText(localizedBanner, upPos, colorCss);
    }
  }

  public playExplosionAndGhost(seatWorldPos: THREE.Vector3, isImplosion = false): void {
    this.stopBombTick();

    const blastOrigin = seatWorldPos.clone().add(new THREE.Vector3(0, 0.18, 0));

    if (isImplosion) {
      this.spawnShockwave(blastOrigin, 0xc038ff, 2.45, 0.06, 0.48, 0.96);
      this.spawnImplosionVortex(blastOrigin);
      this.spawnParticleBurst(blastOrigin, 0xd45cff, 65, 3.2, 1.2, 0.24, true);
      this.spawnFlashPointLight(blastOrigin, 0xb82eff, 5.5, 0.65);
      this.spawnFloatingText('SẬP HẦM!', blastOrigin.clone().add(new THREE.Vector3(0, 0.46, 0)), '#d96bff');
    } else {
      // Multi-layered fireball + shockwave ring + dark smoke + orange flash
      this.spawnShockwave(blastOrigin, 0xff8826, 0.14, 2.55, 0.48, 0.95);
      this.spawnParticleBurst(blastOrigin, 0xff6a14, 72, 3.6, 2.6, 0.28, true);
      this.spawnParticleBurst(blastOrigin, 0xffe478, 34, 2.4, 1.2, 0.22, true);
      this.spawnParticleBurst(blastOrigin, 0x2b2528, 28, 1.35, -0.85, 0.38, false);
      this.spawnFlashPointLight(blastOrigin, 0xff7722, 6.2, 0.65);

      const expUrl = resolveVfxAtlasUrl('BombExplosion');
      if (expUrl) {
        this.spawnAtlasFlipbook(expUrl, blastOrigin, 0xff6214, 0.96);
      }
      this.spawnFloatingText('BÙM!', blastOrigin.clone().add(new THREE.Vector3(0, 0.46, 0)), '#ff592b');
    }

    // Spawn ascending ghostly cyan cat spirit from seatWorldPos
    this.spawnAscendingCatGhost(seatWorldPos, isImplosion);
  }

  public spawnFloatingText(text: string, worldPos: THREE.Vector3, colorHex = '#ffe066'): void {
    const display = localizePopBanner(text) ?? text;
    if (!display) return;

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 196;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const fontPx = display.length > 16 ? 50 : display.length > 11 ? 62 : 74;
    ctx.font = `800 ${fontPx}px 'Baloo 2', 'Be Vietnam Pro', 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const maxW = 596;

    // Crisp comic drop shadow + thick dark outline with generous vertical padding for Vietnamese diacritics
    ctx.save();
    ctx.translate(0, 6);
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(12, 8, 22, 0.92)';
    ctx.strokeText(display, 320, 102, maxW);
    ctx.restore();

    ctx.lineWidth = 13;
    ctx.strokeStyle = '#140d21';
    ctx.strokeText(display, 320, 100, maxW);

    const grad = ctx.createLinearGradient(0, 44, 0, 152);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, colorHex);
    grad.addColorStop(1, colorHex);
    ctx.fillStyle = grad;
    ctx.fillText(display, 320, 100, maxW);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });

    const sprite = new THREE.Sprite(mat);
    sprite.raycast = NOOP_RAYCAST;
    sprite.renderOrder = 920;
    sprite.position.copy(worldPos);
    sprite.scale.set(0.02, 0.006, 1);
    this.vfxRoot.add(sprite);

    const targetW = 1.18;
    const targetH = targetW * (196 / 640);

    TweenEngine.scaleTo(sprite, new THREE.Vector3(targetW, targetH, 1), 0.25, 'outBack');
    const destPos = worldPos.clone().add(new THREE.Vector3(0, 0.36, 0));
    TweenEngine.moveWorld(sprite, destPos, 1.15, 'outQuad', () => {
      TweenEngine.scaleTo(sprite, new THREE.Vector3(0.01, 0.01, 1), 0.18, 'inOutCubic', () => {
        this.vfxRoot.remove(sprite);
        mat.dispose();
        tex.dispose();
      });
    });
  }

  // ============================================================================
  // FRAME LOOP UPDATES
  // ============================================================================

  private updateFrame(dt: number): void {
    // 1. Accelerating Bomb Crisis Tick
    if (this.bombTickActive) {
      this.bombTickElapsed += dt;
      if (this.bombTickElapsed >= this.bombTickNextAt) {
        const u = Math.min(1, this.bombTickElapsed / 5.0);
        this.playBombCrisisPulse(u);
        const interval = 0.44 - 0.31 * (u * u);
        this.bombTickNextAt = this.bombTickElapsed + Math.max(0.11, interval);
      }
    }

    // 2. Live Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.lifetime) {
        this.vfxRoot.remove(p.sprite);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      const u = p.age / p.lifetime;
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);

      const s = p.startScale + (p.endScale - p.startScale) * u;
      p.sprite.scale.set(s, s, 1);
      p.mat.opacity = p.baseOpacity * (1 - u * u);
    }

    // 3. Live Atlas Flipbooks
    for (let i = this.flipbooks.length - 1; i >= 0; i--) {
      const fb = this.flipbooks[i];
      fb.age += dt;
      if (fb.age >= fb.duration) {
        this.vfxRoot.remove(fb.sprite);
        fb.mat.dispose();
        this.flipbooks.splice(i, 1);
        continue;
      }

      if (fb.frames.length > 1) {
        const frameIdx = Math.min(fb.frames.length - 1, Math.floor(fb.age * fb.fps));
        if (fb.mat.map !== fb.frames[frameIdx]) {
          fb.mat.map = fb.frames[frameIdx];
          fb.mat.needsUpdate = true;
        }
      } else {
        fb.sprite.position.y += dt * 0.14;
      }

      const fadeStart = fb.duration * 0.7;
      if (fb.age > fadeStart) {
        fb.mat.opacity = Math.max(0, 1 - (fb.age - fadeStart) / (fb.duration - fadeStart));
      }
    }

    // 4. Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.duration) {
        this.vfxRoot.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }

      const u = sw.age / sw.duration;
      const eased = 1 - (1 - u) * (1 - u);
      const s = sw.startScale + (sw.endScale - sw.startScale) * eased;
      sw.mesh.scale.set(s, s, 1);
      sw.mat.opacity = sw.baseOpacity * (1 - u);
    }

    // 5. Spiraling Cat Ghosts
    const camPos = this.tableScene.camera.position;
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.age += dt;
      if (g.age >= g.duration) {
        this.vfxRoot.remove(g.root);
        for (const m of g.materials) m.dispose();
        this.ghosts.splice(i, 1);
        continue;
      }

      const u = g.age / g.duration;
      const angle = u * Math.PI * 3.6;
      const radius = Math.sin(u * Math.PI) * 0.24;
      g.root.position.set(
        g.origin.x + Math.cos(angle) * radius,
        g.origin.y + 0.22 + (1 - (1 - u) * (1 - u)) * 1.85,
        g.origin.z + Math.sin(angle) * radius
      );

      g.root.lookAt(camPos.x, g.root.position.y, camPos.z);

      if (u > 0.72) {
        const fade = Math.max(0, 1 - (u - 0.72) / 0.28);
        for (const m of g.materials) {
          m.opacity = 0.82 * fade;
        }
      }
    }
  }

  // ============================================================================
  // 3D VFX BUILDERS (PARTICLES, ATLAS SLICER, SHOCKWAVE, CAT GHOST)
  // ============================================================================

  private spawnParticleBurst(
    origin: THREE.Vector3,
    colorHex: number,
    count: number,
    speedMax: number,
    gravity: number,
    scaleMax: number,
    additive: boolean
  ): void {
    const tex = this.softGlowTex;
    if (!tex) return;

    const baseColor = new THREE.Color(colorHex);
    const white = new THREE.Color(0xffffff);

    for (let i = 0; i < count; i++) {
      const c = baseColor.clone().lerp(white, Math.random() * 0.42);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: c,
        transparent: true,
        opacity: additive ? 0.95 : 0.78,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false
      });

      const sp = new THREE.Sprite(mat);
      sp.raycast = NOOP_RAYCAST;
      sp.renderOrder = 840;
      sp.position.set(
        origin.x + (Math.random() - 0.5) * 0.14,
        origin.y + 0.03 + Math.random() * 0.06,
        origin.z + (Math.random() - 0.5) * 0.14
      );

      const theta = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speedMax;
      const upVel = (0.35 + Math.random() * 0.85) * speedMax * 0.7;
      const startScale = (0.45 + Math.random() * 0.55) * scaleMax;
      sp.scale.set(startScale, startScale, 1);

      this.vfxRoot.add(sp);
      this.particles.push({
        sprite: sp,
        mat,
        vel: new THREE.Vector3(Math.cos(theta) * spd, upVel, Math.sin(theta) * spd),
        gravity,
        age: 0,
        lifetime: 0.34 + Math.random() * 0.44,
        startScale,
        endScale: additive ? startScale * 0.18 : startScale * 1.65,
        baseOpacity: mat.opacity
      });
    }
  }

  private spawnImplosionVortex(origin: THREE.Vector3): void {
    const tex = this.softGlowTex;
    if (!tex) return;

    for (let i = 0; i < 42; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.3) * Math.PI * 0.6;
      const dist = 0.75 + Math.random() * 0.45;
      const offset = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * dist,
        0.18 + Math.sin(phi) * dist * 0.5,
        Math.sin(theta) * Math.cos(phi) * dist
      );

      const startPos = origin.clone().add(offset);
      const lifetime = 0.38 + Math.random() * 0.18;
      const vel = origin.clone().add(new THREE.Vector3(0, 0.15, 0)).sub(startPos).divideScalar(lifetime);

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: i % 2 === 0 ? 0xd966ff : 0x7a1fff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const sp = new THREE.Sprite(mat);
      sp.raycast = NOOP_RAYCAST;
      sp.renderOrder = 850;
      sp.position.copy(startPos);
      sp.scale.set(0.18, 0.18, 1);
      this.vfxRoot.add(sp);

      this.particles.push({
        sprite: sp,
        mat,
        vel,
        gravity: 0,
        age: 0,
        lifetime,
        startScale: 0.19,
        endScale: 0.03,
        baseOpacity: 0.95
      });
    }
  }

  private spawnShockwave(
    origin: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    opacity: number
  ): void {
    if (!this.ringGlowTex) return;
    const geom = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: this.ringGlowTex,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.raycast = NOOP_RAYCAST;
    mesh.renderOrder = 830;
    mesh.position.set(origin.x, origin.y + 0.025, origin.z);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.scale.set(startScale, startScale, 1);

    this.vfxRoot.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      age: 0,
      duration,
      startScale,
      endScale,
      baseOpacity: opacity
    });
  }

  private spawnFlashPointLight(
    origin: THREE.Vector3,
    colorHex: number,
    peakIntensity: number,
    duration: number
  ): void {
    const light = new THREE.PointLight(colorHex, peakIntensity, 5.5, 1.5);
    light.position.copy(origin).add(new THREE.Vector3(0, 0.35, 0));
    this.vfxRoot.add(light);

    TweenEngine.value(peakIntensity, 0, duration, (val) => {
      light.intensity = val;
    }, 'outQuad', () => {
      this.vfxRoot.remove(light);
      light.dispose();
    });
  }

  private async spawnAtlasFlipbook(
    atlasUrl: string,
    worldPos: THREE.Vector3,
    tintHex: number,
    targetSize: number
  ): Promise<void> {
    const frames = await this.getOrSliceAtlasFrames(atlasUrl);
    if (!frames || frames.length === 0) return;

    const mat = new THREE.SpriteMaterial({
      map: frames[0],
      color: frames.length === 1 ? new THREE.Color(0xffffff).lerp(new THREE.Color(tintHex), 0.15) : 0xffffff,
      transparent: true,
      opacity: 1,
      depthWrite: false
    });

    const sp = new THREE.Sprite(mat);
    sp.raycast = NOOP_RAYCAST;
    sp.renderOrder = 860;
    sp.position.copy(worldPos).add(new THREE.Vector3(0, 0.28, 0));
    sp.scale.setScalar(targetSize * 0.12);

    this.vfxRoot.add(sp);
    TweenEngine.scaleTo(sp, targetSize, 0.22, 'outBack');

    const fps = 20;
    const duration = frames.length > 1 ? Math.max(0.65, frames.length / fps + 0.15) : 0.95;
    this.flipbooks.push({
      sprite: sp,
      mat,
      frames,
      fps,
      age: 0,
      duration,
      baseScale: targetSize
    });
  }

  private getOrSliceAtlasFrames(url: string): Promise<THREE.CanvasTexture[]> {
    const existing = this.slicedAtlasCache.get(url);
    if (existing) return existing;

    const promise = new Promise<THREE.CanvasTexture[]>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (w < 32 || h < 32) {
            resolve([]);
            return;
          }

          const srcCanvas = document.createElement('canvas');
          srcCanvas.width = w;
          srcCanvas.height = h;
          const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            resolve([]);
            return;
          }
          ctx.drawImage(img, 0, 0);
          const imgData = ctx.getImageData(0, 0, w, h).data;

          // Slice 4x4 (or 4x2 wide) non-empty cells cleanly
          const cols = 4;
          const rows = w >= h * 1.8 ? 2 : 4;
          const cw = Math.floor(w / cols);
          const ch = Math.floor(h / rows);
          const textures: THREE.CanvasTexture[] = [];

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x0 = c * cw;
              const y0 = r * ch;
              if (this.cellHasOpaquePixels(imgData, w, x0, y0, cw, ch)) {
                const cellCanvas = document.createElement('canvas');
                cellCanvas.width = 256;
                cellCanvas.height = 256;
                const cellCtx = cellCanvas.getContext('2d');
                if (cellCtx) {
                  cellCtx.drawImage(srcCanvas, x0, y0, cw, ch, 12, 12, 232, 232);
                  const tex = new THREE.CanvasTexture(cellCanvas);
                  tex.colorSpace = THREE.SRGBColorSpace;
                  tex.needsUpdate = true;
                  textures.push(tex);
                }
              }
            }
          }

          resolve(textures);
        } catch {
          resolve([]);
        }
      };
      img.onerror = () => resolve([]);
      img.src = encodeURI(url);
    });

    this.slicedAtlasCache.set(url, promise);
    return promise;
  }

  private cellHasOpaquePixels(
    data: Uint8ClampedArray,
    texW: number,
    x0: number,
    y0: number,
    cw: number,
    ch: number
  ): boolean {
    const stepX = Math.max(2, Math.floor(cw / 14));
    const stepY = Math.max(2, Math.floor(ch / 14));
    let hits = 0;
    for (let y = y0 + 4; y < y0 + ch - 4; y += stepY) {
      for (let x = x0 + 4; x < x0 + cw - 4; x += stepX) {
        const a = data[(y * texW + x) * 4 + 3];
        if (a > 28) {
          hits++;
          if (hits >= 4) return true;
        }
      }
    }
    return false;
  }

  private async spawnAscendingCatGhost(seatWorldPos: THREE.Vector3, isImplosion: boolean): Promise<void> {
    const ghostRoot = new THREE.Group();
    ghostRoot.position.copy(seatWorldPos).add(new THREE.Vector3(0, 0.22, 0));
    ghostRoot.scale.setScalar(0.05);

    const ghostColor = isImplosion ? 0xd98aff : 0x7ef6ff;
    const ghostMat = new THREE.MeshBasicMaterial({
      color: ghostColor,
      transparent: true,
      opacity: 0.82,
      depthWrite: false
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0x0b2230,
      transparent: true,
      opacity: 0.92
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe46b,
      transparent: true,
      opacity: 0.88
    });

    const materials = [ghostMat, eyeMat, haloMat];

    // Build cute procedural ghost immediately, then swap to catghost.obj if loaded
    const fallbackVisual = this.buildProceduralCatGhost(ghostMat, eyeMat, haloMat);
    ghostRoot.add(fallbackVisual);

    this.vfxRoot.add(ghostRoot);
    TweenEngine.scaleTo(ghostRoot, 1.0, 0.34, 'outBack');

    this.ghosts.push({
      root: ghostRoot,
      materials,
      origin: seatWorldPos.clone(),
      age: 0,
      duration: 2.7
    });

    const objClone = await ModelCache.instance.loadObjClone('/assets/models/catghost.obj');
    if (objClone && ghostRoot.parent) {
      let hasMesh = false;
      objClone.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          const m = ch as THREE.Mesh;
          m.material = ghostMat;
          m.raycast = NOOP_RAYCAST;
          hasMesh = true;
        }
      });

      if (hasMesh) {
        const box = new THREE.Box3().setFromObject(objClone);
        if (!box.isEmpty()) {
          const sz = new THREE.Vector3();
          box.getSize(sz);
          const maxDim = Math.max(0.001, sz.x, sz.y, sz.z);
          const sf = 0.52 / maxDim;
          objClone.scale.setScalar(sf);
          objClone.updateMatrixWorld(true);
          const sb = new THREE.Box3().setFromObject(objClone);
          const center = new THREE.Vector3();
          sb.getCenter(center);
          objClone.position.sub(center);

          ghostRoot.remove(fallbackVisual);
          ghostRoot.add(objClone);
        }
      }
    }
  }

  private buildProceduralCatGhost(
    ghostMat: THREE.MeshBasicMaterial,
    eyeMat: THREE.MeshBasicMaterial,
    haloMat: THREE.MeshBasicMaterial
  ): THREE.Group {
    const g = new THREE.Group();

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 8, 14), ghostMat);
    body.raycast = NOOP_RAYCAST;
    g.add(body);

    const earGeom = new THREE.ConeGeometry(0.055, 0.13, 6);
    const leftEar = new THREE.Mesh(earGeom, ghostMat);
    leftEar.position.set(-0.085, 0.24, 0);
    leftEar.rotation.z = 0.35;
    leftEar.raycast = NOOP_RAYCAST;
    g.add(leftEar);

    const rightEar = new THREE.Mesh(earGeom, ghostMat);
    rightEar.position.set(0.085, 0.24, 0);
    rightEar.rotation.z = -0.35;
    rightEar.raycast = NOOP_RAYCAST;
    g.add(rightEar);

    const eyeGeom = new THREE.SphereGeometry(0.022, 10, 8);
    const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
    leftEye.position.set(-0.052, 0.08, 0.13);
    leftEye.raycast = NOOP_RAYCAST;
    g.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeom, eyeMat);
    rightEye.position.set(0.052, 0.08, 0.13);
    rightEye.raycast = NOOP_RAYCAST;
    g.add(rightEye);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 24), haloMat);
    halo.position.set(0, 0.35, 0);
    halo.rotation.x = Math.PI * 0.5;
    halo.raycast = NOOP_RAYCAST;
    g.add(halo);

    return g;
  }

  private createRadialTexture(size: number, ring: boolean): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size * 0.5;
      const img = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x + 0.5 - half) / half;
          const dy = (y + 0.5 - half) / half;
          const r = Math.sqrt(dx * dx + dy * dy);
          let alpha = 0;
          if (ring) {
            const band = Math.max(0, 1 - Math.abs(r - 0.74) / 0.20);
            alpha = r <= 1 ? band * band : 0;
          } else {
            const falloff = Math.max(0, 1 - r);
            alpha = falloff * falloff;
          }
          const idx = (y * size + x) * 4;
          img.data[idx] = 255;
          img.data[idx + 1] = 255;
          img.data[idx + 2] = 255;
          img.data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // ============================================================================
  // iOS SAFARI SAFE WEBAUDIO ENGINE + FULL PROCEDURAL SYNTHESIZER FALLBACK
  // ============================================================================

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    if (typeof window === 'undefined') return null;

    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    try {
      this.audioCtx = new Ctor();
    } catch {
      this.audioCtx = null;
    }
    return this.audioCtx;
  }

  private fetchAndDecodeClip(
    ctx: AudioContext,
    url: string
  ): Promise<AudioBuffer | 'unsupported'> {
    const inFlight = this.decodeInFlight.get(url);
    if (inFlight) return inFlight;

    const promise = (async (): Promise<AudioBuffer | 'unsupported'> => {
      try {
        const res = await fetch(encodeURI(url));
        if (!res.ok) {
          this.decodedClipCache.set(url, 'unsupported');
          return 'unsupported';
        }
        const buf = await res.arrayBuffer();
        const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
          ctx.decodeAudioData(buf.slice(0), resolve, reject);
        });
        this.decodedClipCache.set(url, decoded);
        return decoded;
      } catch {
        this.decodedClipCache.set(url, 'unsupported');
        return 'unsupported';
      } finally {
        this.decodeInFlight.delete(url);
      }
    })();

    this.decodeInFlight.set(url, promise);
    return promise;
  }

  private playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer, sfx: SfxType): void {
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const jitter = sfx === 'CardHover' ? 0.04 : 0.05;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;

      const gain = ctx.createGain();
      gain.gain.value = sfx === 'CardHover' ? 0.34 : sfx === 'ButtonClick' ? 0.5 : 0.78;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
    } catch {
      this.playSynthSfx(ctx, sfx);
    }
  }

  private startDesiredMusicPlayback(track: 'menu' | ThemeType): void {
    if (this.isMusicMuted || typeof window === 'undefined') return;

    const url = resolveMusicTrackUrl(track);
    if (url && this.activeHtmlAudio && this.activeHtmlAudioUrl === url && !this.activeHtmlAudio.paused) {
      this.activeHtmlAudio.muted = false;
      this.activeHtmlAudio.volume = 0.24;
      return;
    }

    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.pause();
      this.activeHtmlAudio = null;
      this.activeHtmlAudioUrl = null;
    }
    this.stopSynthMusicLoop();

    if (!url) {
      this.startSynthMusicLoop(track);
      return;
    }

    const audio = new Audio();
    audio.src = encodeURI(url);
    audio.loop = true;
    audio.volume = 0.24;
    audio.preload = 'auto';

    // Check if Safari/WebKit explicitly reports zero Ogg Vorbis support
    if (url.toLowerCase().endsWith('.ogg') && audio.canPlayType('audio/ogg; codecs="vorbis"') === '') {
      this.startSynthMusicLoop(track);
      return;
    }

    this.activeHtmlAudio = audio;
    this.activeHtmlAudioUrl = url;

    audio.play().catch((err: unknown) => {
      const errName = (err as { name?: string })?.name ?? '';
      if (errName === 'NotSupportedError' || errName === 'AbortError') {
        // Codec unsupported on this mobile browser -> run cozy procedural WebAudio music loop!
        if (this.activeHtmlAudio === audio) {
          this.activeHtmlAudio = null;
          this.activeHtmlAudioUrl = null;
          this.startSynthMusicLoop(track);
        }
      }
      // If NotAllowedError, unlockAudio() on first touch will automatically retry!
    });
  }

  private startSynthMusicLoop(track: 'menu' | ThemeType): void {
    this.stopSynthMusicLoop();
    this.synthMusicStep = 0;

    const scales: Record<string, number[]> = {
      menu: [261.63, 329.63, 392.0, 493.88, 523.25, 392.0, 329.63, 293.66],
      GameNight: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 196.0],
      BeachDay: [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63],
      WinterHavoc: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 329.63],
      KitchenChaos: [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 311.13],
      SeanceSession: [220.0, 261.63, 311.13, 415.3, 392.0, 311.13, 261.63, 207.65]
    };

    const notes = scales[track] ?? scales.GameNight;

    this.synthMusicTimer = window.setInterval(() => {
      if (this.isMusicMuted) return;
      const ctx = this.ensureAudioContext();
      if (!ctx || ctx.state !== 'running') return;

      const freq = notes[this.synthMusicStep % notes.length];
      this.synthMusicStep++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track === 'SeanceSession' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }, 380);
  }

  private stopSynthMusicLoop(): void {
    if (this.synthMusicTimer !== null) {
      clearInterval(this.synthMusicTimer);
      this.synthMusicTimer = null;
    }
  }

  private playBombCrisisPulse(progress01: number): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 680 + progress01 * 560;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.065);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    duration: number,
    peakGain: number,
    delay = 0
  ): void {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, fStart), t0);
    if (Math.abs(fEnd - fStart) > 1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), t0 + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private playFilteredNoise(
    ctx: AudioContext,
    filterFreqStart: number,
    filterFreqEnd: number,
    duration: number,
    peakGain: number,
    delay = 0
  ): void {
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(filterFreqStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreqEnd), t0 + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  private playSynthSfx(ctx: AudioContext, sfx: SfxType): void {
    if (ctx.state !== 'running') return;

    switch (sfx) {
      case 'CardHover':
        this.playTone(ctx, 'sine', 820, 1080, 0.045, 0.08);
        break;
      case 'ButtonClick':
        this.playTone(ctx, 'triangle', 640, 920, 0.06, 0.14);
        break;
      case 'EmotePop':
        this.playTone(ctx, 'sine', 420, 980, 0.11, 0.18);
        break;
      case 'CardDraw':
        this.playFilteredNoise(ctx, 1800, 720, 0.13, 0.18);
        this.playTone(ctx, 'triangle', 340, 560, 0.11, 0.10);
        break;
      case 'CardPlay':
        this.playFilteredNoise(ctx, 950, 260, 0.10, 0.24);
        this.playTone(ctx, 'sine', 190, 82, 0.10, 0.22);
        break;
      case 'Shuffle':
        for (let i = 0; i < 6; i++) {
          this.playFilteredNoise(ctx, 1600 + i * 140, 900, 0.055, 0.15, i * 0.055);
        }
        break;
      case 'Nope':
        this.playTone(ctx, 'sawtooth', 440, 145, 0.28, 0.24);
        this.playTone(ctx, 'square', 220, 98, 0.28, 0.16);
        break;
      case 'Yup':
        this.playTone(ctx, 'triangle', 330, 660, 0.14, 0.22, 0);
        this.playTone(ctx, 'triangle', 495, 990, 0.18, 0.22, 0.09);
        break;
      case 'Attack':
        this.playTone(ctx, 'sawtooth', 580, 180, 0.16, 0.22, 0);
        this.playTone(ctx, 'sawtooth', 720, 210, 0.20, 0.24, 0.11);
        this.playFilteredNoise(ctx, 2200, 420, 0.22, 0.20, 0.05);
        break;
      case 'Skip':
        this.playTone(ctx, 'sine', 380, 1180, 0.19, 0.20);
        break;
      case 'Reverse':
        this.playTone(ctx, 'triangle', 780, 320, 0.13, 0.20, 0);
        this.playTone(ctx, 'triangle', 320, 860, 0.15, 0.20, 0.12);
        break;
      case 'SeeFuture':
      case 'AlterFuture': {
        const notes = sfx === 'AlterFuture' ? [440, 554, 659, 880, 1046] : [523, 659, 784, 1046];
        notes.forEach((n, idx) => this.playTone(ctx, 'sine', n, n * 1.02, 0.22, 0.14, idx * 0.065));
        break;
      }
      case 'Steal':
        this.playTone(ctx, 'triangle', 310, 620, 0.09, 0.18, 0);
        this.playTone(ctx, 'sine', 620, 930, 0.12, 0.16, 0.08);
        break;
      case 'Defuse':
      case 'StreakingShield':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.playTone(ctx, 'triangle', f, f, 0.32, 0.16, i * 0.055)
        );
        break;
      case 'BombTick':
        this.playBombCrisisPulse(0.4);
        break;
      case 'ImplodingFaceDown':
        this.playTone(ctx, 'sawtooth', 260, 72, 0.55, 0.22);
        this.playTone(ctx, 'sine', 390, 108, 0.55, 0.16);
        break;
      case 'ImplodingImplode':
        this.playTone(ctx, 'sawtooth', 90, 680, 0.32, 0.25, 0);
        this.playTone(ctx, 'sawtooth', 680, 38, 0.45, 0.32, 0.30);
        this.playFilteredNoise(ctx, 2400, 90, 0.65, 0.32, 0.26);
        break;
      case 'CatomicBomb':
      case 'BombExplode':
        this.playTone(ctx, 'sawtooth', 145, 32, 0.68, 0.36);
        this.playFilteredNoise(ctx, 1200, 85, 0.78, 0.38);
        break;
      case 'TurnStart':
        this.playTone(ctx, 'sine', 523.25, 523.25, 0.12, 0.15, 0);
        this.playTone(ctx, 'sine', 659.25, 659.25, 0.18, 0.16, 0.09);
        break;
      case 'Victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.playTone(ctx, 'triangle', f, f, 0.36, 0.20, i * 0.11)
        );
        break;
      case 'Defeat':
        [392, 369.99, 349.23, 311.13].forEach((f, i) =>
          this.playTone(ctx, 'sawtooth', f, f * 0.94, 0.32, 0.16, i * 0.18)
        );
        break;
      default:
        this.playTone(ctx, 'triangle', 480, 620, 0.08, 0.14);
        break;
    }
  }
}
