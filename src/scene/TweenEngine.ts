import * as THREE from 'three';

export type EaseName =
  | 'linear'
  | 'outQuad'
  | 'inOutCubic'
  | 'outBack'
  | 'outElastic'
  | 'spring';

export function evaluateEase(rawT: number, ease: EaseName = 'inOutCubic'): number {
  const t = Math.max(0, Math.min(1, rawT));
  switch (ease) {
    case 'linear':
      return t;
    case 'outQuad':
      return 1 - (1 - t) * (1 - t);
    case 'inOutCubic':
      return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) * 0.5;
    case 'outBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const m = t - 1;
      return 1 + c3 * m * m * m + c1 * m * m;
    }
    case 'outElastic': {
      if (t <= 0.0001) return 0;
      if (t >= 0.9999) return 1;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
    case 'spring': {
      if (t <= 0.0001) return 0;
      if (t >= 0.9999) return 1;
      return 1 - Math.cos(t * 4.5 * Math.PI) * Math.exp(-6 * t);
    }
    default:
      return t;
  }
}

type TweenChannel = 'position' | 'rotation' | 'scale' | 'generic';

interface ActiveTask {
  id: number;
  targetUuid?: string;
  channels: TweenChannel[];
  elapsed: number;
  duration: number;
  step: (t01: number, dt: number) => boolean | void;
  onComplete?: () => void;
  onCancel?: () => void;
}

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

function slerpQuatUnclamped(
  out: THREE.Quaternion,
  qa: THREE.Quaternion,
  qb: THREE.Quaternion,
  u: number
): THREE.Quaternion {
  let cosHalfTheta = qa.x * qb.x + qa.y * qb.y + qa.z * qb.z + qa.w * qb.w;
  let bx = qb.x;
  let by = qb.y;
  let bz = qb.z;
  let bw = qb.w;

  if (cosHalfTheta < 0) {
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
    cosHalfTheta = -cosHalfTheta;
  }

  if (cosHalfTheta >= 0.9995) {
    out.set(
      qa.x + (bx - qa.x) * u,
      qa.y + (by - qa.y) * u,
      qa.z + (bz - qa.z) * u,
      qa.w + (bw - qa.w) * u
    ).normalize();
    return out;
  }

  const halfTheta = Math.acos(Math.min(1, cosHalfTheta));
  const sinHalfTheta = Math.sqrt(1 - cosHalfTheta * cosHalfTheta);
  const ratioA = Math.sin((1 - u) * halfTheta) / sinHalfTheta;
  const ratioB = Math.sin(u * halfTheta) / sinHalfTheta;

  out.set(
    qa.x * ratioA + bx * ratioB,
    qa.y * ratioA + by * ratioB,
    qa.z * ratioA + bz * ratioB,
    qa.w * ratioA + bw * ratioB
  ).normalize();
  return out;
}

export class TweenEngine {
  private static _nextId = 1;
  private static _tasks: ActiveTask[] = [];
  private static _punchBaseScales = new Map<string, THREE.Vector3>();
  private static _punchObjects = new Map<string, THREE.Object3D>();
  private static _lastTickElapsed = -1;

  /**
   * Advances all active tweens. Safe to subscribe from multiple scene subsystems:
   * deduplicates automatically if called twice with the same elapsed timestamp.
   */
  public static update(dt: number, elapsed?: number): void {
    if (elapsed !== undefined) {
      if (Math.abs(elapsed - this._lastTickElapsed) < 1e-6) {
        return;
      }
      this._lastTickElapsed = elapsed;
    }

    const clampedDt = Math.min(Math.max(dt, 0), 0.08);
    if (this._tasks.length === 0) return;

    const snapshot = this._tasks.slice();
    for (let i = 0; i < snapshot.length; i++) {
      const task = snapshot[i];
      if (!this._tasks.includes(task)) continue;

      task.elapsed += clampedDt;
      const t01 = task.duration <= 0.0001 ? 1 : Math.min(1, task.elapsed / task.duration);
      const keepAlive = task.step(t01, clampedDt);

      if (keepAlive === false || t01 >= 1) {
        const idx = this._tasks.indexOf(task);
        if (idx >= 0) {
          this._tasks.splice(idx, 1);
        }
        if (keepAlive !== false && task.onComplete) {
          task.onComplete();
        }
      }
    }
  }

  public static killTarget(target: THREE.Object3D | null | undefined): void {
    if (!target) return;
    this._cancelChannels(target.uuid, ['position', 'rotation', 'scale'], true);
  }

  public static moveLocal(
    target: THREE.Object3D,
    endLocalPos: THREE.Vector3,
    duration: number,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    this._cancelChannels(target.uuid, ['position'], false);
    const dest = endLocalPos.clone();

    if (duration <= 0.0001) {
      target.position.copy(dest);
      onComplete?.();
      return 0;
    }

    const start = target.position.clone();
    return this._register({
      targetUuid: target.uuid,
      channels: ['position'],
      duration,
      onComplete,
      step: (t01) => {
        if (!target.parent && target !== (target as THREE.Object3D)) return false;
        const u = evaluateEase(t01, ease);
        target.position.set(
          start.x + (dest.x - start.x) * u,
          start.y + (dest.y - start.y) * u,
          start.z + (dest.z - start.z) * u
        );
      }
    });
  }

  public static moveWorld(
    target: THREE.Object3D,
    endWorldPos: THREE.Vector3,
    duration: number,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    this._cancelChannels(target.uuid, ['position'], false);
    const destWorld = endWorldPos.clone();

    if (duration <= 0.0001) {
      this._setObjectWorldPosition(target, destWorld);
      onComplete?.();
      return 0;
    }

    const startWorld = new THREE.Vector3();
    target.getWorldPosition(startWorld);

    return this._register({
      targetUuid: target.uuid,
      channels: ['position'],
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        _tmpVecA.set(
          startWorld.x + (destWorld.x - startWorld.x) * u,
          startWorld.y + (destWorld.y - startWorld.y) * u,
          startWorld.z + (destWorld.z - startWorld.z) * u
        );
        this._setObjectWorldPosition(target, _tmpVecA);
      }
    });
  }

  public static moveBezier(
    target: THREE.Object3D,
    startWorldPos: THREE.Vector3,
    controlWorldPos: THREE.Vector3,
    endWorldPos: THREE.Vector3,
    startQuat: THREE.Quaternion | null,
    endQuat: THREE.Quaternion | null,
    duration: number,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    const channels: TweenChannel[] = startQuat && endQuat ? ['position', 'rotation'] : ['position'];
    this._cancelChannels(target.uuid, channels, false);

    const p0 = startWorldPos.clone();
    const p1 = controlWorldPos.clone();
    const p2 = endWorldPos.clone();
    const q0 = startQuat ? startQuat.clone() : null;
    const q1 = endQuat ? endQuat.clone() : null;

    if (duration <= 0.0001) {
      this._setObjectWorldPosition(target, p2);
      if (q1) this._setObjectWorldQuaternion(target, q1);
      onComplete?.();
      return 0;
    }

    this._setObjectWorldPosition(target, p0);
    if (q0) this._setObjectWorldQuaternion(target, q0);

    return this._register({
      targetUuid: target.uuid,
      channels,
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        const bu = Math.max(-0.12, Math.min(1.12, u));
        const om = 1 - bu;
        const c0 = om * om;
        const c1 = 2 * om * bu;
        const c2 = bu * bu;

        _tmpVecA.set(
          c0 * p0.x + c1 * p1.x + c2 * p2.x,
          c0 * p0.y + c1 * p1.y + c2 * p2.y,
          c0 * p0.z + c1 * p1.z + c2 * p2.z
        );
        this._setObjectWorldPosition(target, _tmpVecA);

        if (q0 && q1) {
          slerpQuatUnclamped(_tmpQuat, q0, q1, u);
          this._setObjectWorldQuaternion(target, _tmpQuat);
        }
      }
    });
  }

  public static rotateLocal(
    target: THREE.Object3D,
    endLocalQuat: THREE.Quaternion,
    duration: number,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    this._cancelChannels(target.uuid, ['rotation'], false);
    const qEnd = endLocalQuat.clone();

    if (duration <= 0.0001) {
      target.quaternion.copy(qEnd);
      onComplete?.();
      return 0;
    }

    const qStart = target.quaternion.clone();
    return this._register({
      targetUuid: target.uuid,
      channels: ['rotation'],
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        slerpQuatUnclamped(target.quaternion, qStart, qEnd, u);
      }
    });
  }

  public static rotateWorld(
    target: THREE.Object3D,
    endWorldQuat: THREE.Quaternion,
    duration: number,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    this._cancelChannels(target.uuid, ['rotation'], false);
    const qEnd = endWorldQuat.clone();

    if (duration <= 0.0001) {
      this._setObjectWorldQuaternion(target, qEnd);
      onComplete?.();
      return 0;
    }

    const qStart = new THREE.Quaternion();
    target.getWorldQuaternion(qStart);

    return this._register({
      targetUuid: target.uuid,
      channels: ['rotation'],
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        slerpQuatUnclamped(_tmpQuat, qStart, qEnd, u);
        this._setObjectWorldQuaternion(target, _tmpQuat);
      }
    });
  }

  public static scaleTo(
    target: THREE.Object3D,
    endScale: THREE.Vector3 | number,
    duration: number,
    ease: EaseName = 'outBack',
    onComplete?: () => void
  ): number {
    this._punchBaseScales.delete(target.uuid);
    this._punchObjects.delete(target.uuid);
    this._cancelChannels(target.uuid, ['scale'], false);

    const dest = typeof endScale === 'number'
      ? new THREE.Vector3(endScale, endScale, endScale)
      : endScale.clone();

    if (duration <= 0.0001) {
      target.scale.copy(dest);
      onComplete?.();
      return 0;
    }

    const start = target.scale.clone();
    return this._register({
      targetUuid: target.uuid,
      channels: ['scale'],
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        target.scale.set(
          start.x + (dest.x - start.x) * u,
          start.y + (dest.y - start.y) * u,
          start.z + (dest.z - start.z) * u
        );
      }
    });
  }

  public static punchScale(
    target: THREE.Object3D,
    punch: THREE.Vector3 | number,
    duration = 0.28,
    onComplete?: () => void
  ): number {
    let baseScale = this._punchBaseScales.get(target.uuid);
    if (!baseScale) {
      baseScale = target.scale.clone();
      this._punchBaseScales.set(target.uuid, baseScale.clone());
      this._punchObjects.set(target.uuid, target);
    }

    this._cancelChannels(target.uuid, ['scale'], false);
    target.scale.copy(baseScale);

    const pVec = typeof punch === 'number'
      ? new THREE.Vector3(punch, punch, punch)
      : punch.clone();
    const capturedBase = baseScale.clone();

    return this._register({
      targetUuid: target.uuid,
      channels: ['scale'],
      duration: Math.max(0.05, duration),
      onComplete: () => {
        target.scale.copy(capturedBase);
        this._punchBaseScales.delete(target.uuid);
        this._punchObjects.delete(target.uuid);
        onComplete?.();
      },
      step: (t01) => {
        const damper = 1 - t01;
        const wave = Math.sin(t01 * Math.PI * 2.5) * damper * damper;
        target.scale.set(
          capturedBase.x + pVec.x * wave,
          capturedBase.y + pVec.y * wave,
          capturedBase.z + pVec.z * wave
        );
      }
    });
  }

  public static value(
    from: number,
    to: number,
    duration: number,
    onUpdate: (val: number) => void,
    ease: EaseName = 'inOutCubic',
    onComplete?: () => void
  ): number {
    if (duration <= 0.0001) {
      onUpdate(to);
      onComplete?.();
      return 0;
    }

    onUpdate(from);
    return this._register({
      channels: ['generic'],
      duration,
      onComplete,
      step: (t01) => {
        const u = evaluateEase(t01, ease);
        onUpdate(from + (to - from) * u);
      }
    });
  }

  public static delay(seconds: number, callback: () => void): number {
    if (seconds <= 0.0001) {
      callback();
      return 0;
    }
    return this._register({
      channels: ['generic'],
      duration: seconds,
      onComplete: callback,
      step: () => {}
    });
  }

  public static cancelById(id: number): void {
    const idx = this._tasks.findIndex((t) => t.id === id);
    if (idx >= 0) {
      const [removed] = this._tasks.splice(idx, 1);
      removed.onCancel?.();
    }
  }

  private static _register(opts: Omit<ActiveTask, 'id' | 'elapsed'>): number {
    const id = this._nextId++;
    this._tasks.push({
      id,
      elapsed: 0,
      ...opts
    });
    return id;
  }

  private static _cancelChannels(
    uuid: string,
    channels: TweenChannel[],
    restorePunch: boolean
  ): void {
    for (let i = this._tasks.length - 1; i >= 0; i--) {
      const t = this._tasks[i];
      if (t.targetUuid !== uuid) continue;
      if (t.channels.some((c) => channels.includes(c))) {
        this._tasks.splice(i, 1);
        t.onCancel?.();
      }
    }

    if (restorePunch && channels.includes('scale')) {
      const base = this._punchBaseScales.get(uuid);
      const obj = this._punchObjects.get(uuid);
      if (base && obj) {
        obj.scale.copy(base);
      }
      this._punchBaseScales.delete(uuid);
      this._punchObjects.delete(uuid);
    }
  }

  private static _setObjectWorldPosition(obj: THREE.Object3D, worldPos: THREE.Vector3): void {
    if (obj.parent && !(obj.parent instanceof THREE.Scene)) {
      _tmpVecB.copy(worldPos);
      obj.parent.worldToLocal(_tmpVecB);
      obj.position.copy(_tmpVecB);
    } else {
      obj.position.copy(worldPos);
    }
  }

  private static _setObjectWorldQuaternion(obj: THREE.Object3D, worldQuat: THREE.Quaternion): void {
    if (obj.parent && !(obj.parent instanceof THREE.Scene)) {
      const parentQuat = new THREE.Quaternion();
      obj.parent.getWorldQuaternion(parentQuat);
      parentQuat.invert();
      obj.quaternion.copy(parentQuat.multiply(worldQuat));
    } else {
      obj.quaternion.copy(worldQuat);
    }
  }
}
