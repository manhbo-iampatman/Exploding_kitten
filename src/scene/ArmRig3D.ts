import * as THREE from 'three';
import type { ThemeType } from '../shared/types';
import { ModelCache, NOOP_RAYCAST } from './ModelCache';

export interface ArmRigConfig {
  objUrl?: string | null;
  texUrl?: string | null;
  defaultPaletteUrl?: string | null;
  isLocalSouth?: boolean;
  colorSeed?: number;
  theme?: ThemeType;
}

type ArmActionKind = 'reach' | 'slam';

interface ActiveArmAction {
  kind: ArmActionKind;
  elapsed: number;
  impactFired: boolean;
  startPos: THREE.Vector3;
  midPos: THREE.Vector3;
  impactPos: THREE.Vector3;
  retractMidPos: THREE.Vector3;
  startQuat: THREE.Quaternion;
  windupQuat: THREE.Quaternion;
  impactQuat: THREE.Quaternion;
  onImpact?: () => void;
}

const TARGET_ARM_LENGTH = 0.85;
const MATTE_ARM_ROUGHNESS = 0.94;

/**
 * 3D Cat Arm controller for Web3D seats (both Opponents and Local South player).
 * Strictly hidden (motionGroup.visible = false) behind/under the seat rim when idle,
 * shooting smoothly onto the Draw/Discard pile ONLY during reachAndTouch / slamCardAt
 * and retracting cleanly out of sight when done.
 */
export class ArmRig3D {
  public readonly root = new THREE.Group();

  private readonly motionGroup = new THREE.Group();
  private readonly pawPunchGroup = new THREE.Group();

  private isLocalSouth = false;
  private readonly parkedLocalPos = new THREE.Vector3(0, -0.24, -0.88);
  private readonly parkedLocalQuat = new THREE.Quaternion();
  private readonly parkedScale = new THREE.Vector3(0.86, 0.86, 0.86);

  private activeAction: ActiveArmAction | null = null;
  private punchElapsed = -1;
  private configToken = 0;

  // Scratch vectors to avoid per-frame allocations on mobile Safari
  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _tmpLookMat = new THREE.Matrix4();

  constructor() {
    this.root.name = 'ArmRig3D';
    this.motionGroup.name = 'ArmMotionRoot';
    this.pawPunchGroup.name = 'PawPunchPivot';

    this.motionGroup.add(this.pawPunchGroup);
    this.root.add(this.motionGroup);

    // 100% hidden when idle!
    this.motionGroup.visible = false;
  }

  public async configure(cfg: ArmRigConfig): Promise<void> {
    const token = ++this.configToken;
    this.isLocalSouth = Boolean(cfg.isLocalSouth);

    if (this.isLocalSouth) {
      // Remember in Three.js looking from z=-1.80 toward +Z, screen-right is -X!
      this.parkedLocalPos.set(-0.14, -0.28, -0.88);
      this.parkedLocalQuat.setFromEuler(new THREE.Euler(0.28, -0.18, 0.08));
      this.parkedScale.setScalar(0.82);
    } else {
      this.parkedLocalPos.set(0, -0.24, -0.88);
      this.parkedLocalQuat.setFromEuler(new THREE.Euler(0.19, -0.18, 0));
      this.parkedScale.setScalar(0.86);
    }

    // Build instant procedural furry cat arm right away so lunges work even while OBJ streams in
    this.clearPawChildren();
    this.buildProceduralFurryCatArm(cfg.colorSeed ?? 0, cfg.theme ?? 'GameNight');
    this.parkAndHide();

    if (!cfg.objUrl) {
      return;
    }

    const cache = ModelCache.instance;
    const [rawArm, armTex, paletteTex] = await Promise.all([
      cache.loadObjClone(cfg.objUrl),
      cache.loadTexture(cfg.texUrl),
      cache.loadTexture(cfg.defaultPaletteUrl ?? '/assets/textures/GE_ColourMap_Tex.png'),
    ]);

    if (token !== this.configToken || !rawArm) {
      return;
    }

    const normalized = this.normalizeImportedArm(
      rawArm,
      armTex ?? paletteTex ?? cache.getFallbackPaletteTexture()
    );
    if (normalized) {
      this.clearPawChildren();
      this.pawPunchGroup.add(normalized);
      if (!this.activeAction) {
        this.parkAndHide();
      }
    }
  }

  public reachAndTouch(targetWorldPos: THREE.Vector3, onImpact?: () => void): void {
    this.startLunge('reach', targetWorldPos, onImpact);
  }

  public slamCardAt(targetWorldPos: THREE.Vector3, onImpact?: () => void): void {
    this.startLunge('slam', targetWorldPos, onImpact);
  }

  public update(dt: number): void {
    // Update paw impact squash-punch if active
    if (this.punchElapsed >= 0) {
      this.punchElapsed += dt;
      const punchDur = 0.18;
      if (this.punchElapsed >= punchDur) {
        this.punchElapsed = -1;
        this.pawPunchGroup.scale.set(1, 1, 1);
      } else {
        const u = this.punchElapsed / punchDur;
        const damper = (1 - u) * (1 - u);
        const wave = Math.sin(u * Math.PI * 2.4) * damper;
        this.pawPunchGroup.scale.set(1 + 0.18 * wave, 1 - 0.15 * wave, 1 + 0.10 * wave);
      }
    }

    const act = this.activeAction;
    if (!act) {
      return;
    }

    act.elapsed += dt;

    const lungeDur = act.kind === 'slam' ? 0.25 : 0.24;
    const holdDur = act.kind === 'slam' ? 0.08 : 0.06;
    const retractDur = act.kind === 'slam' ? 0.23 : 0.21;
    const totalDur = lungeDur + holdDur + retractDur;

    if (act.elapsed < lungeDur) {
      const t = Math.min(1, act.elapsed / lungeDur);
      const eased = act.kind === 'slam' ? this.easeInOutCubic(t) : this.easeOutQuad(t);
      this.evalQuadraticBezier(act.startPos, act.midPos, act.impactPos, eased, this._tmpPos);
      this.setMotionWorldTransform(this._tmpPos, act.windupQuat, act.impactQuat, eased);

      const s = THREE.MathUtils.lerp(0.84, act.kind === 'slam' ? 1.04 : 1.0, Math.min(1, t * 1.6));
      this.motionGroup.scale.setScalar(s);
      return;
    }

    if (!act.impactFired) {
      act.impactFired = true;
      this.setMotionWorldTransform(act.impactPos, act.impactQuat, act.impactQuat, 1);
      this.punchElapsed = 0;
      act.onImpact?.();
    }

    if (act.elapsed < lungeDur + holdDur) {
      return;
    }

    if (act.elapsed < totalDur) {
      const rt = Math.min(1, (act.elapsed - lungeDur - holdDur) / retractDur);
      const eased = this.easeInOutCubic(rt);
      // Recompute home world position dynamically in case camera/seat adjusted
      const currentHomeWorld = this.root.localToWorld(this.parkedLocalPos.clone());
      this.evalQuadraticBezier(act.impactPos, act.retractMidPos, currentHomeWorld, eased, this._tmpPos);
      this.setMotionWorldTransform(this._tmpPos, act.impactQuat, act.startQuat, eased);

      const s = THREE.MathUtils.lerp(1.0, this.parkedScale.x, eased);
      this.motionGroup.scale.setScalar(s);
      return;
    }

    // Completed -> park behind rim and hide completely!
    this.activeAction = null;
    this.parkAndHide();
  }

  private startLunge(
    kind: ArmActionKind,
    targetWorldPos: THREE.Vector3,
    onImpact?: () => void
  ): void {
    this.root.updateMatrixWorld(true);

    const homeWorld = this.root.localToWorld(this.parkedLocalPos.clone());
    const rootWorldQuat = new THREE.Quaternion();
    this.root.getWorldQuaternion(rootWorldQuat);
    const startQuat = rootWorldQuat.clone().multiply(this.parkedLocalQuat);

    this._tmpDir.subVectors(targetWorldPos, homeWorld);
    if (this._tmpDir.lengthSq() < 0.0004) {
      this._tmpDir.set(0, 0, 1);
    }
    this._tmpDir.normalize();

    // Compute world rotation where +Z points from shoulder straight toward targetWorldPos
    // In Three.js Matrix4.lookAt(eye, target, up) points -Z toward target, so lookAt(target, eye) points +Z toward target!
    this._tmpLookMat.lookAt(targetWorldPos, homeWorld, THREE.Object3D.DEFAULT_UP);
    const aimQuat = new THREE.Quaternion().setFromRotationMatrix(this._tmpLookMat);

    const pitchAdjust = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(kind === 'slam' ? 0.14 : 0.08, 0, 0)
    );
    const impactQuat = aimQuat.clone().multiply(pitchAdjust);

    const windupPitch = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(kind === 'slam' ? -0.46 : -0.22, 0, 0)
    );
    const windupQuat = aimQuat.clone().multiply(windupPitch);

    // Place shoulder so the +0.85m paw tip (+Z) lands right on targetWorldPos
    const forwardPlusZ = new THREE.Vector3(0, 0, 1).applyQuaternion(impactQuat);
    const impactShoulderWorld = targetWorldPos
      .clone()
      .addScaledVector(forwardPlusZ, -TARGET_ARM_LENGTH * 0.94);

    // In Three.js looking from -Z toward +Z, screen-right is -X -> sweep local human arm slightly right (-X)
    const sideOffset = this.isLocalSouth ? -0.14 : 0;
    const arcHeight = kind === 'slam' ? 0.44 : 0.18;

    const midPos = homeWorld
      .clone()
      .lerp(impactShoulderWorld, kind === 'slam' ? 0.46 : 0.5)
      .add(new THREE.Vector3(sideOffset, arcHeight, 0));

    const retractMidPos = impactShoulderWorld
      .clone()
      .lerp(homeWorld, 0.5)
      .add(new THREE.Vector3(sideOffset, 0.14, 0));

    this.motionGroup.position.copy(this.parkedLocalPos);
    this.motionGroup.quaternion.copy(this.parkedLocalQuat);
    this.motionGroup.scale.copy(this.parkedScale);
    this.pawPunchGroup.scale.set(1, 1, 1);
    this.motionGroup.visible = true;

    this.activeAction = {
      kind,
      elapsed: 0,
      impactFired: false,
      startPos: homeWorld,
      midPos,
      impactPos: impactShoulderWorld,
      retractMidPos,
      startQuat,
      windupQuat,
      impactQuat,
      onImpact,
    };
  }

  private setMotionWorldTransform(
    worldPos: THREE.Vector3,
    qFrom: THREE.Quaternion,
    qTo: THREE.Quaternion,
    t: number
  ): void {
    const parentInv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    this.motionGroup.position.copy(worldPos).applyMatrix4(parentInv);

    const worldQuat = qFrom.clone().slerp(qTo, t);
    const parentWorldQuat = new THREE.Quaternion();
    this.root.getWorldQuaternion(parentWorldQuat);
    this.motionGroup.quaternion.copy(parentWorldQuat.invert().multiply(worldQuat));
  }

  private parkAndHide(): void {
    this.motionGroup.position.copy(this.parkedLocalPos);
    this.motionGroup.quaternion.copy(this.parkedLocalQuat);
    this.motionGroup.scale.copy(this.parkedScale);
    this.pawPunchGroup.scale.set(1, 1, 1);
    this.motionGroup.visible = false;
  }

  private normalizeImportedArm(rawGroup: THREE.Group, mapTex: THREE.Texture): THREE.Group | null {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mapTex,
      roughness: MATTE_ARM_ROUGHNESS,
      metalness: 0.02,
    });

    let meshCount = 0;
    rawGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.material = mat;
        m.castShadow = false;
        m.receiveShadow = false;
        m.raycast = NOOP_RAYCAST;
        meshCount++;
      }
    });

    if (meshCount === 0) {
      return null;
    }

    rawGroup.position.set(0, 0, 0);
    rawGroup.rotation.set(0, 0, 0);
    rawGroup.scale.set(1, 1, 1);
    rawGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rawGroup);
    if (box.isEmpty()) {
      return null;
    }

    // Align longest principal axis of the arm along +Z (shoulder at z=0 -> paw tip at z=+0.85)
    const size = new THREE.Vector3();
    box.getSize(size);

    let reachDir: THREE.Vector3;
    if (size.z >= size.x && size.z >= size.y) {
      reachDir = Math.abs(box.max.z) >= Math.abs(box.min.z)
        ? new THREE.Vector3(0, 0, 1)
        : new THREE.Vector3(0, 0, -1);
    } else if (size.y >= size.x && size.y >= size.z) {
      reachDir = Math.abs(box.max.y) >= Math.abs(box.min.y)
        ? new THREE.Vector3(0, 1, 0)
        : new THREE.Vector3(0, -1, 0);
    } else {
      reachDir = Math.abs(box.max.x) >= Math.abs(box.min.x)
        ? new THREE.Vector3(1, 0, 0)
        : new THREE.Vector3(-1, 0, 0);
    }

    const alignQuat = new THREE.Quaternion().setFromUnitVectors(reachDir, new THREE.Vector3(0, 0, 1));
    rawGroup.quaternion.copy(alignQuat);
    rawGroup.updateMatrixWorld(true);

    const alignedBox = new THREE.Box3().setFromObject(rawGroup);
    const alignedSize = new THREE.Vector3();
    alignedBox.getSize(alignedSize);
    const lenZ = Math.max(0.001, alignedSize.z);
    const scale = Math.min(250, Math.max(0.001, TARGET_ARM_LENGTH / lenZ));
    rawGroup.scale.setScalar(scale);
    rawGroup.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(rawGroup);
    const finalCenter = new THREE.Vector3();
    finalBox.getCenter(finalCenter);

    rawGroup.position.set(-finalCenter.x, -finalCenter.y, -finalBox.min.z);

    const holder = new THREE.Group();
    holder.add(rawGroup);
    return holder;
  }

  private buildProceduralFurryCatArm(seedIndex: number, theme: ThemeType): void {
    const furColors = [0xdc7a47, 0xf0943d, 0x48435c, 0xe5d6b8];
    const furHex = furColors[Math.abs(seedIndex) % furColors.length];

    let cuffHex = 0x8c47d1;
    if (theme === 'BeachDay') cuffHex = 0x29bfd1;
    else if (theme === 'WinterHavoc') cuffHex = 0xd62e38;
    else if (theme === 'KitchenChaos') cuffHex = 0xeb8a2e;
    else if (theme === 'SeanceSession') cuffHex = 0x7a33db;

    const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: MATTE_ARM_ROUGHNESS, metalness: 0.01 });
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xfaf5f0, roughness: MATTE_ARM_ROUGHNESS, metalness: 0.01 });
    const beanMat = new THREE.MeshStandardMaterial({ color: 0xff8fad, roughness: 0.85, metalness: 0.02 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: cuffHex, roughness: MATTE_ARM_ROUGHNESS, metalness: 0.02 });

    const group = new THREE.Group();
    group.name = 'ProceduralFurryCatArm';

    // Cuff + forearm along +Z (0 .. 0.85m)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.14, 14), cuffMat);
    cuff.rotation.x = Math.PI * 0.5;
    cuff.position.set(0, 0, 0.11);
    cuff.raycast = NOOP_RAYCAST;
    group.add(cuff);

    const armShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.58, 14), furMat);
    armShaft.rotation.x = Math.PI * 0.5;
    armShaft.position.set(0, 0, 0.44);
    armShaft.raycast = NOOP_RAYCAST;
    group.add(armShaft);

    const pawMain = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), sockMat);
    pawMain.scale.set(1.0, 0.58, 1.05);
    pawMain.position.set(0, -0.004, 0.745);
    pawMain.raycast = NOOP_RAYCAST;
    group.add(pawMain);

    const toeAnglesDeg = [-27, -9, 9, 27];
    for (let i = 0; i < toeAnglesDeg.length; i++) {
      const rad = (toeAnglesDeg[i] * Math.PI) / 180;
      const tx = Math.sin(rad) * 0.066;
      const tz = 0.755 + Math.cos(rad) * 0.076;

      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), sockMat);
      toe.scale.set(0.88, 0.85, 1.1);
      toe.position.set(tx, -0.004, tz);
      toe.raycast = NOOP_RAYCAST;
      group.add(toe);

      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), beanMat);
      bean.scale.set(1.0, 0.55, 1.1);
      bean.position.set(tx, -0.042, tz - 0.004);
      bean.raycast = NOOP_RAYCAST;
      group.add(bean);
    }

    const palmBean = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), beanMat);
    palmBean.scale.set(1.05, 0.42, 0.92);
    palmBean.position.set(0, -0.046, 0.735);
    palmBean.raycast = NOOP_RAYCAST;
    group.add(palmBean);

    this.pawPunchGroup.add(group);
  }

  private clearPawChildren(): void {
    while (this.pawPunchGroup.children.length > 0) {
      const child = this.pawPunchGroup.children[this.pawPunchGroup.children.length - 1];
      this.pawPunchGroup.remove(child);
    }
  }

  private evalQuadraticBezier(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    t: number,
    out: THREE.Vector3
  ): void {
    const u = 1 - t;
    const uu = u * u;
    const twoUt = 2 * u * t;
    const tt = t * t;
    out.set(
      uu * p0.x + twoUt * p1.x + tt * p2.x,
      uu * p0.y + twoUt * p1.y + tt * p2.y,
      uu * p0.z + twoUt * p1.z + tt * p2.z
    );
  }

  private easeOutQuad(t: number): number {
    return 1 - (1 - t) * (1 - t);
  }

  private easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}
