import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

/**
 * Shared no-op raycast override so decorative 3D room/table/arm meshes never
 * waste CPU on mobile touch raycasts or block pointer clicks onto 3D cards.
 */
export const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => {};

export interface NormalizeModelOptions {
  targetMaxSize: number;
  desiredPos?: THREE.Vector3;
  rotationY?: number;
  albedoTex?: THREE.Texture | null;
  fallbackTex?: THREE.Texture | null;
  tintColor?: number;
  roughness?: number;
  metalness?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  disableRaycast?: boolean;
}

/**
 * Singleton Three.js OBJ + Texture cache with sRGB color-space handling,
 * anisotropic filtering (8x), automatic bounds normalization, and safe fallbacks.
 */
export class ModelCache {
  private static _instance: ModelCache | null = null;

  public static get instance(): ModelCache {
    if (!ModelCache._instance) {
      ModelCache._instance = new ModelCache();
    }
    return ModelCache._instance;
  }

  private readonly texLoader = new THREE.TextureLoader();
  private readonly objLoader = new OBJLoader();

  private readonly texCache = new Map<string, THREE.Texture>();
  private readonly texInFlight = new Map<string, Promise<THREE.Texture | null>>();

  private readonly objMasterCache = new Map<string, THREE.Group>();
  private readonly objInFlight = new Map<string, Promise<THREE.Group | null>>();

  private maxAnisotropy = 8;
  private fallbackPaletteTex: THREE.DataTexture | null = null;

  public setMaxAnisotropy(aniso: number): void {
    this.maxAnisotropy = Math.max(1, Math.min(8, aniso));
    for (const tex of this.texCache.values()) {
      tex.anisotropy = this.maxAnisotropy;
      tex.needsUpdate = true;
    }
  }

  public getFallbackPaletteTexture(): THREE.DataTexture {
    if (this.fallbackPaletteTex) {
      return this.fallbackPaletteTex;
    }

    const size = 64;
    const data = new Uint8Array(size * size * 4);
    const palette: Array<[number, number, number]> = [
      [218, 58, 46],
      [242, 142, 42],
      [246, 204, 58],
      [76, 194, 88],
      [52, 148, 230],
      [148, 86, 218],
      [118, 76, 46],
      [236, 226, 206],
    ];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = ((Math.floor(y / 16) * 4 + Math.floor(x / 16)) % palette.length + palette.length) % palette.length;
        const [r, g, b] = palette[idx];
        const off = (y * size + x) * 4;
        data[off] = r;
        data[off + 1] = g;
        data[off + 2] = b;
        data[off + 3] = 255;
      }
    }

    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    this.fallbackPaletteTex = tex;
    return tex;
  }

  public loadTexture(
    url: string | null | undefined,
    options?: { srgb?: boolean; repeat?: number }
  ): Promise<THREE.Texture | null> {
    if (!url) {
      return Promise.resolve(null);
    }

    const safeUrl = this.encodeAssetUrl(url);
    const cacheKey = `${safeUrl}|srgb:${options?.srgb ?? true}|rep:${options?.repeat ?? 1}`;
    const cached = this.texCache.get(cacheKey);
    if (cached) {
      return Promise.resolve(cached);
    }

    const existingPromise = this.texInFlight.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = new Promise<THREE.Texture | null>((resolve) => {
      this.texLoader.load(
        safeUrl,
        (tex) => {
          tex.colorSpace = (options?.srgb ?? true) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = this.maxAnisotropy;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = true;
          if (options?.repeat && options.repeat > 1) {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(options.repeat, options.repeat);
          }
          tex.needsUpdate = true;
          this.texCache.set(cacheKey, tex);
          this.texInFlight.delete(cacheKey);
          resolve(tex);
        },
        undefined,
        () => {
          this.texInFlight.delete(cacheKey);
          resolve(null);
        }
      );
    });

    this.texInFlight.set(cacheKey, promise);
    return promise;
  }

  public async loadObjClone(url: string | null | undefined): Promise<THREE.Group | null> {
    if (!url) {
      return null;
    }

    const safeUrl = this.encodeAssetUrl(url);
    const cachedMaster = this.objMasterCache.get(safeUrl);
    if (cachedMaster) {
      return cachedMaster.clone(true);
    }

    let inFlight = this.objInFlight.get(safeUrl);
    if (!inFlight) {
      inFlight = new Promise<THREE.Group | null>((resolve) => {
        this.objLoader.load(
          safeUrl,
          (group) => {
            this.objMasterCache.set(safeUrl, group);
            this.objInFlight.delete(safeUrl);
            resolve(group);
          },
          undefined,
          () => {
            this.objInFlight.delete(safeUrl);
            resolve(null);
          }
        );
      });
      this.objInFlight.set(safeUrl, inFlight);
    }

    const master = await inFlight;
    return master ? master.clone(true) : null;
  }

  /**
   * Loads an OBJ model, applies a clean sRGB StandardMaterial, normalizes extreme bounds
   * so max dimension equals targetMaxSize, aligns bottom-center to desiredPos, and strips raycasting.
   */
  public async loadNormalizedProp(
    objUrl: string,
    opts: NormalizeModelOptions
  ): Promise<THREE.Group | null> {
    const rawClone = await this.loadObjClone(objUrl);
    if (!rawClone) {
      return null;
    }
    return this.normalizeAndMaterializeGroup(rawClone, opts);
  }

  public normalizeAndMaterializeGroup(
    rawGroup: THREE.Group,
    opts: NormalizeModelOptions
  ): THREE.Group {
    const wrapper = new THREE.Group();
    wrapper.name = `Normalized_${rawGroup.name || 'Model'}`;

    const chosenMap = opts.albedoTex ?? opts.fallbackTex ?? this.getFallbackPaletteTexture();
    const sharedMat = new THREE.MeshStandardMaterial({
      color: opts.tintColor ?? 0xffffff,
      map: chosenMap,
      roughness: opts.roughness ?? 0.78,
      metalness: opts.metalness ?? 0.04,
    });

    const disableRay = opts.disableRaycast ?? true;
    const castShadow = opts.castShadow ?? false;
    const receiveShadow = opts.receiveShadow ?? true;

    rawGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.material = sharedMat;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        if (disableRay) {
          mesh.raycast = NOOP_RAYCAST;
        }
      }
    });

    rawGroup.position.set(0, 0, 0);
    rawGroup.rotation.set(0, opts.rotationY ?? 0, 0);
    rawGroup.scale.set(1, 1, 1);
    rawGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rawGroup);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0.0001 && opts.targetMaxSize > 0.0001) {
        const scale = Math.min(400, Math.max(0.0005, opts.targetMaxSize / maxDim));
        rawGroup.scale.setScalar(scale);
        rawGroup.updateMatrixWorld(true);
      }

      const scaledBox = new THREE.Box3().setFromObject(rawGroup);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);

      // Shift rawGroup inside wrapper so bottom-center sits cleanly at wrapper's local (0, 0, 0)
      rawGroup.position.x -= scaledCenter.x;
      rawGroup.position.y -= scaledBox.min.y;
      rawGroup.position.z -= scaledCenter.z;
    }

    wrapper.add(rawGroup);
    if (opts.desiredPos) {
      wrapper.position.copy(opts.desiredPos);
    }

    return wrapper;
  }

  private encodeAssetUrl(url: string): string {
    try {
      // Avoid double-encoding already percent-encoded URLs
      if (url.includes('%20')) {
        return url;
      }
      return encodeURI(url);
    } catch {
      return url;
    }
  }
}
