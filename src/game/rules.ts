import {
  ARENA_HALF_SIZE,
  BoxCollider,
  BuffKind,
  GameMode,
  PlayerProgress,
  RANKS,
  RankInfo,
  UpgradeLevels,
  WEAPONS,
  WeaponId,
  ZombieKind,
} from './types';

export interface WavePlan {
  walkers: number;
  runners: number;
  bosses: number;
  hpMultiplier: number;
  speedMultiplier: number;
  spawnIntervalSec: number;
}

export interface MovementVector {
  forward: number; // +1 forward, -1 backward
  right: number; // +1 right, -1 left
}

export function getRankForXp(xp: number): RankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let matched = RANKS[0];
  for (const rank of RANKS) {
    if (safeXp >= rank.minXp) {
      matched = rank;
    }
  }
  return matched;
}

export function getRankProgressRatio(xp: number): number {
  const rank = getRankForXp(xp);
  if (rank.nextXp === null) return 1;
  const span = Math.max(1, rank.nextXp - rank.minXp);
  return Math.max(0, Math.min(1, (xp - rank.minXp) / span));
}

export function computeDamage(params: {
  weaponId: WeaponId;
  isHeadshot: boolean;
  damageUpgradeLevel: number;
  activeBuff: BuffKind | null;
}): number {
  const spec = WEAPONS[params.weaponId];
  const upgradeMult = 1 + Math.max(0, params.damageUpgradeLevel) * 0.16;
  const headMult = params.isHeadshot ? spec.headshotMult : 1;
  const buffMult = params.activeBuff === 'double_damage' ? 2 : 1;
  return Math.round(spec.damage * upgradeMult * headMult * buffMult);
}

export function computeEffectiveFireRate(
  weaponId: WeaponId,
  activeBuff: BuffKind | null,
): number {
  const base = WEAPONS[weaponId].fireRate;
  return activeBuff === 'rapid_fire' ? base * 1.65 : base;
}

export function computePlayerMaxHp(maxHpLevel: number): number {
  return 100 + Math.max(0, maxHpLevel) * 25;
}

export function computePlayerSpeedMultiplier(speedLevel: number): number {
  return 1 + Math.max(0, speedLevel) * 0.08;
}

export function computeUpgradeCost(
  kind: keyof UpgradeLevels,
  currentLevel: number,
): number {
  const base = kind === 'damage' ? 140 : kind === 'maxHp' ? 120 : 110;
  return Math.round(base * Math.pow(1.45, Math.max(0, currentLevel)));
}

export function buildWavePlan(mode: GameMode, wave: number): WavePlan {
  const w = Math.max(1, Math.floor(wave));
  if (mode === 'boss_rush') {
    return {
      walkers: Math.min(6, 2 + Math.floor(w * 0.8)),
      runners: Math.min(8, 2 + w),
      bosses: Math.min(3, 1 + Math.floor((w - 1) / 2)),
      hpMultiplier: 1 + (w - 1) * 0.22,
      speedMultiplier: 1 + Math.min(0.45, (w - 1) * 0.06),
      spawnIntervalSec: Math.max(0.55, 1.3 - w * 0.08),
    };
  }
  if (mode === 'time_attack') {
    return {
      walkers: 10 + w * 3,
      runners: 5 + w * 2,
      bosses: w >= 2 ? 1 : 0,
      hpMultiplier: 0.92 + (w - 1) * 0.12,
      speedMultiplier: 1.05 + Math.min(0.4, (w - 1) * 0.05),
      spawnIntervalSec: Math.max(0.45, 1.05 - w * 0.06),
    };
  }
  // Survival Waves
  const walkers = 5 + w * 3;
  const runners = w === 1 ? 2 : 2 + Math.floor(w * 1.8);
  const bosses = w >= 3 && w % 2 === 1 ? Math.min(2, Math.floor(w / 3)) : 0;
  return {
    walkers,
    runners,
    bosses,
    hpMultiplier: 1 + (w - 1) * 0.16,
    speedMultiplier: 1 + Math.min(0.42, (w - 1) * 0.05),
    spawnIntervalSec: Math.max(0.45, 1.35 - w * 0.08),
  };
}

export function computeZombieReward(
  kind: ZombieKind,
  isHeadshot: boolean,
  isVehicleRam: boolean,
  streak: number,
): { coins: number; score: number } {
  const baseCoins = kind === 'boss' ? 180 : kind === 'runner' ? 32 : 22;
  const baseScore = kind === 'boss' ? 650 : kind === 'runner' ? 140 : 100;
  const streakMult = 1 + Math.min(1.5, Math.floor(streak / 5) * 0.15);
  const headBonusCoins = isHeadshot ? 12 : 0;
  const headBonusScore = isHeadshot ? 50 : 0;
  const ramBonusCoins = isVehicleRam ? 15 : 0;
  const ramBonusScore = isVehicleRam ? 45 : 0;
  return {
    coins: Math.round((baseCoins + headBonusCoins + ramBonusCoins) * (kind === 'boss' ? 1 : 1)),
    score: Math.round((baseScore + headBonusScore + ramBonusScore) * streakMult),
  };
}

export function computeVehicleRamDamage(speedMps: number): number {
  const absSpeed = Math.abs(speedMps);
  if (absSpeed < 4.5) return 0;
  return Math.round(55 + (absSpeed - 4.5) * 26);
}

/**
 * Maps held physical key codes and characters for BOTH AZERTY (Z,Q,S,D),
 * QWERTY (W,A,S,D), and Arrow keys seamlessly at the same time.
 */
export function resolveMovementInput(heldKeys: Set<string>): MovementVector {
  const up =
    heldKeys.has('KeyW') ||
    heldKeys.has('KeyZ') ||
    heldKeys.has('ArrowUp') ||
    heldKeys.has('w') ||
    heldKeys.has('z');
  const down =
    heldKeys.has('KeyS') ||
    heldKeys.has('ArrowDown') ||
    heldKeys.has('s');
  const left =
    heldKeys.has('KeyA') ||
    heldKeys.has('KeyQ') ||
    heldKeys.has('ArrowLeft') ||
    heldKeys.has('a') ||
    heldKeys.has('q');
  const right =
    heldKeys.has('KeyD') ||
    heldKeys.has('ArrowRight') ||
    heldKeys.has('d');

  let f = (up ? 1 : 0) - (down ? 1 : 0);
  let r = (right ? 1 : 0) - (left ? 1 : 0);
  const len = Math.hypot(f, r);
  if (len > 1) {
    f /= len;
    r /= len;
  }
  return { forward: f, right: r };
}

export interface JoystickOutput {
  forward: number; // -1..1
  right: number; // -1..1
  magnitude: number; // 0..1
  sprinting: boolean;
  clampedX: number; // -maxRadius..maxRadius
  clampedY: number; // -maxRadius..maxRadius
}

/**
 * Resolves a virtual analog thumbstick delta (screen X right, screen Y down)
 * into normalized forward/right movement with deadzone and PUBG/Free Fire auto-sprint.
 */
export function resolveJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12,
): JoystickOutput {
  const safeMax = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  const clampedDist = Math.min(rawDist, safeMax);
  const scale = rawDist > 1e-6 ? clampedDist / rawDist : 0;
  const clampedX = dx * scale;
  const clampedY = dy * scale;
  const normMag = clampedDist / safeMax;

  if (normMag < deadzone) {
    return {
      forward: 0,
      right: 0,
      magnitude: 0,
      sprinting: false,
      clampedX,
      clampedY,
    };
  }

  const adjustedMag = (normMag - deadzone) / (1 - deadzone);
  const dirX = rawDist > 1e-6 ? dx / rawDist : 0;
  const dirY = rawDist > 1e-6 ? dy / rawDist : 0;
  const right = dirX * adjustedMag;
  const forward = -dirY * adjustedMag; // Up on screen (-Y) is forward (+1)
  const sprinting = forward > 0.78 && adjustedMag > 0.82;

  return {
    forward,
    right,
    magnitude: adjustedMag,
    sprinting,
    clampedX,
    clampedY,
  };
}

export function resolveCircleWorldCollision(
  x: number,
  z: number,
  radius: number,
  colliders: BoxCollider[],
  halfBound: number = ARENA_HALF_SIZE - 1.5,
): { x: number; z: number; collided: boolean } {
  let rx = Math.max(-halfBound, Math.min(halfBound, x));
  let rz = Math.max(-halfBound, Math.min(halfBound, z));
  let collided = rx !== x || rz !== z;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Inside AABB fallback: push out along nearest edge
        const leftPen = Math.abs(rx - c.minX);
        const rightPen = Math.abs(c.maxX - rx);
        const topPen = Math.abs(rz - c.minZ);
        const botPen = Math.abs(c.maxZ - rz);
        const m = Math.min(leftPen, rightPen, topPen, botPen);
        if (m === leftPen) rx = c.minX - radius;
        else if (m === rightPen) rx = c.maxX + radius;
        else if (m === topPen) rz = c.minZ - radius;
        else rz = c.maxZ + radius;
      }
    }
  }

  rx = Math.max(-halfBound, Math.min(halfBound, rx));
  rz = Math.max(-halfBound, Math.min(halfBound, rz));
  return { x: rx, z: rz, collided };
}

export function applyShieldedDamage(
  hp: number,
  shield: number,
  incomingDamage: number,
): { hp: number; shield: number } {
  const dmg = Math.max(0, incomingDamage);
  const absorbed = Math.min(shield, dmg);
  const nextShield = Math.max(0, shield - absorbed);
  const remaining = dmg - absorbed;
  const nextHp = Math.max(0, hp - remaining);
  return { hp: nextHp, shield: nextShield };
}

export function mergePlayerProgress(
  current: PlayerProgress,
  runScore: number,
  runKills: number,
  waveReached: number,
): { next: PlayerProgress; xpEarned: number } {
  const xpEarned = Math.max(60, Math.round(runScore * 0.45 + runKills * 18));
  return {
    xpEarned,
    next: {
      totalXp: current.totalXp + xpEarned,
      bestScore: Math.max(current.bestScore, runScore),
      totalKills: current.totalKills + runKills,
      highestWave: Math.max(current.highestWave, waveReached),
    },
  };
}
