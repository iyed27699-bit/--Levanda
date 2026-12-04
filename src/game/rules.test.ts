import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShieldedDamage,
  buildWavePlan,
  computeDamage,
  computeEffectiveFireRate,
  computeUpgradeCost,
  computeVehicleRamDamage,
  computeZombieReward,
  getRankForXp,
  getRankProgressRatio,
  mergePlayerProgress,
  resolveCircleWorldCollision,
  resolveJoystickVector,
  resolveMovementInput,
} from './rules';

test('rank progression maps XP to Arabic ranks accurately', () => {
  assert.equal(getRankForXp(0).name, 'برونزي');
  assert.equal(getRankForXp(1500).name, 'فضي');
  assert.equal(getRankForXp(4200).name, 'ذهبي');
  assert.equal(getRankForXp(9500).name, 'بلاتيني');
  assert.equal(getRankForXp(20000).name, 'بطولي');
  assert.equal(getRankProgressRatio(20000), 1);
  assert.ok(getRankProgressRatio(750) > 0.49 && getRankProgressRatio(750) < 0.51);
});

test('damage scales with headshots, upgrades, and double_damage buff', () => {
  const base = computeDamage({
    weaponId: 'rifle',
    isHeadshot: false,
    damageUpgradeLevel: 0,
    activeBuff: null,
  });
  const head = computeDamage({
    weaponId: 'rifle',
    isHeadshot: true,
    damageUpgradeLevel: 0,
    activeBuff: null,
  });
  const buffed = computeDamage({
    weaponId: 'rifle',
    isHeadshot: true,
    damageUpgradeLevel: 2,
    activeBuff: 'double_damage',
  });
  assert.equal(base, 34);
  assert.equal(head, 68);
  assert.ok(buffed > head * 2);
  assert.ok(
    computeEffectiveFireRate('rifle', 'rapid_fire') >
      computeEffectiveFireRate('rifle', null),
  );
});

test('dual AZERTY, QWERTY, and Arrow keys resolve normalized movement vectors', () => {
  assert.deepEqual(resolveMovementInput(new Set(['KeyZ'])), { forward: 1, right: 0 });
  assert.deepEqual(resolveMovementInput(new Set(['KeyW'])), { forward: 1, right: 0 });
  assert.deepEqual(resolveMovementInput(new Set(['KeyQ'])), { forward: 0, right: -1 });
  assert.deepEqual(resolveMovementInput(new Set(['KeyA'])), { forward: 0, right: -1 });
  const diag = resolveMovementInput(new Set(['ArrowDown', 'ArrowRight']));
  assert.ok(Math.abs(diag.forward + Math.SQRT1_2) < 1e-12);
  assert.ok(Math.abs(diag.right - Math.SQRT1_2) < 1e-12);
});

test('wave planner scales across survival, boss_rush, and time_attack modes', () => {
  const surv1 = buildWavePlan('survival', 1);
  const surv5 = buildWavePlan('survival', 5);
  assert.ok(surv5.walkers > surv1.walkers);
  assert.ok(surv5.bosses >= 1);

  const boss1 = buildWavePlan('boss_rush', 1);
  assert.equal(boss1.bosses, 1);

  const time1 = buildWavePlan('time_attack', 1);
  assert.ok(time1.walkers + time1.runners >= 15);
});

test('shield absorbs damage first and HP reaches zero cleanly without clamping at 1', () => {
  const hit1 = applyShieldedDamage(100, 40, 30);
  assert.deepEqual(hit1, { hp: 100, shield: 10 });

  const hit2 = applyShieldedDamage(100, 10, 45);
  assert.deepEqual(hit2, { hp: 65, shield: 0 });

  const lethal = applyShieldedDamage(20, 0, 50);
  assert.deepEqual(lethal, { hp: 0, shield: 0 });
});

test('vehicle ramming rewards high speed and ignores crawling speed', () => {
  assert.equal(computeVehicleRamDamage(2.0), 0);
  assert.ok(computeVehicleRamDamage(14.0) >= 250);
  const reward = computeZombieReward('runner', false, true, 10);
  assert.ok(reward.coins > 32);
  assert.ok(reward.score > 180);
});

test('circle-vs-AABB collision prevents walking through cover crates', () => {
  const crates = [{ minX: 4, maxX: 8, minZ: 4, maxZ: 8, height: 2 }];
  const res = resolveCircleWorldCollision(3.6, 6, 0.7, crates, 50);
  assert.equal(res.collided, true);
  assert.ok(res.x <= 3.31);
});

test('upgrade cost and persistent progress update deterministically', () => {
  assert.ok(computeUpgradeCost('damage', 2) > computeUpgradeCost('damage', 1));
  const merged = mergePlayerProgress(
    { totalXp: 1400, bestScore: 500, totalKills: 10, highestWave: 2 },
    1200,
    25,
    4,
  );
  assert.equal(merged.next.bestScore, 1200);
  assert.equal(merged.next.highestWave, 4);
  assert.equal(getRankForXp(merged.next.totalXp).name, 'فضي');
});

test('virtual touch joystick applies deadzone, clamps radius, and triggers auto-sprint', () => {
  const dead = resolveJoystickVector(3, -2, 48, 0.12);
  assert.equal(dead.forward, 0);
  assert.equal(dead.right, 0);
  assert.equal(dead.sprinting, false);

  const sprintUp = resolveJoystickVector(0, -80, 48, 0.12);
  assert.ok(sprintUp.forward > 0.99);
  assert.equal(sprintUp.sprinting, true);
  assert.equal(sprintUp.clampedY, -48);

  const strafeRight = resolveJoystickVector(48, 0, 48, 0.12);
  assert.ok(strafeRight.right > 0.99);
  assert.equal(strafeRight.sprinting, false);
});
