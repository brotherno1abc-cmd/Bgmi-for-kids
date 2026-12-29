import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_HALF_L,
  ARENA_HALF_W,
  ARENA_SPAWN_POINTS,
  M416_CONFIG,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
  TARGET_KILLS,
  buildArenaColliders,
  computeReloadTransfer,
  computeShotDamage,
  computeWeaponSpread,
  evaluateMatchEnd,
  formatMatchTimer,
  hasLineOfSight,
  raycastAabbs,
  raycastActorHitbox,
  resolveActorCollisions,
  selectSafeSpawn,
} from './rules';

test('all spawn points are clear of obstacles and have open sightline forward', () => {
  const boxes = buildArenaColliders();
  for (const s of ARENA_SPAWN_POINTS) {
    const resolved = resolveActorCollisions(
      s.x,
      s.y,
      s.z,
      PLAYER_RADIUS,
      PLAYER_HEIGHT_STAND,
      boxes
    );
    assert.equal(resolved.hitWall, false, `Spawn (${s.x}, ${s.z}) overlaps obstacle`);
    const forward = { x: -Math.sin(s.yaw), y: 0, z: -Math.cos(s.yaw) };
    const hit = raycastAabbs({ x: s.x, y: 1.5, z: s.z }, forward, 5, boxes);
    assert.equal(hit, null, `Spawn (${s.x}, ${s.z}) faces wall within 5m`);
  }
});

test('collision solver pushes player outside solid wall and clamps arena bounds', () => {
  const boxes = buildArenaColliders();
  const out = resolveActorCollisions(
    ARENA_HALF_W + 10,
    0,
    0,
    PLAYER_RADIUS,
    PLAYER_HEIGHT_STAND,
    boxes
  );
  assert.ok(out.x < ARENA_HALF_W);
  assert.equal(out.hitWall, true);

  const south = resolveActorCollisions(0, 0, ARENA_HALF_L + 5, PLAYER_RADIUS, PLAYER_HEIGHT_STAND, boxes);
  assert.ok(south.z < ARENA_HALF_L);
  assert.equal(south.hitWall, true);
});

test('collision solver allows standing on top of low crates', () => {
  const boxes = buildArenaColliders();
  const crate = boxes.find((b) => b.id === 'crate_mid_s');
  assert.ok(crate);
  const cx = (crate.minX + crate.maxX) / 2;
  const cz = (crate.minZ + crate.maxZ) / 2;
  const res = resolveActorCollisions(cx, crate.maxY + 0.1, cz, PLAYER_RADIUS, PLAYER_HEIGHT_STAND, boxes);
  assert.equal(res.floorY, crate.maxY);
  assert.equal(res.hitWall, false);
});

test('line-of-sight detects container blocking between center lanes', () => {
  const boxes = buildArenaColliders();
  // Blocked through cont_center_w at X=-5.4, Z=0
  const blocked = hasLineOfSight({ x: -5.4, y: 1.5, z: 6 }, { x: -5.4, y: 1.5, z: -6 }, boxes);
  assert.equal(blocked, false);
  // Open through central corridor X=0
  const open = hasLineOfSight({ x: 0, y: 1.5, z: 6 }, { x: 0, y: 1.5, z: -6 }, boxes);
  assert.equal(open, true);
});

test('actor hitbox raycast distinguishes headshots from body shots', () => {
  const actor = { x: 0, y: 0, z: -10 };
  const headHit = raycastActorHitbox({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 40, actor, 0.45, 1.72);
  assert.ok(headHit);
  assert.equal(headHit.headshot, true);

  const bodyHit = raycastActorHitbox({ x: 0, y: 1.0, z: 0 }, { x: 0, y: 0, z: -1 }, 40, actor, 0.45, 1.72);
  assert.ok(bodyHit);
  assert.equal(bodyHit.headshot, false);

  const miss = raycastActorHitbox({ x: 2, y: 1.0, z: 0 }, { x: 0, y: 0, z: -1 }, 40, actor, 0.45, 1.72);
  assert.equal(miss, null);
});

test('damage falloff and headshot multipliers compute accurately', () => {
  assert.equal(computeShotDamage(10, false), M416_CONFIG.baseDamage);
  assert.equal(computeShotDamage(10, true), Math.round(M416_CONFIG.baseDamage * M416_CONFIG.headshotMultiplier));
  const far = computeShotDamage(90, false);
  assert.ok(far < M416_CONFIG.baseDamage && far >= 12);
});

test('reload transfers exact missing rounds from reserve', () => {
  assert.deepEqual(computeReloadTransfer(12, 120, 30), { mag: 30, reserve: 102 });
  assert.deepEqual(computeReloadTransfer(25, 3, 30), { mag: 28, reserve: 0 });
  assert.deepEqual(computeReloadTransfer(30, 60, 30), { mag: 30, reserve: 60 });
});

test('ADS tightens spread relative to hipfire', () => {
  const hip = computeWeaponSpread(false, 4, 0.01);
  const ads = computeWeaponSpread(true, 4, 0.01);
  assert.ok(ads < hip);
});

test('match end triggers at target kills or timer expiration', () => {
  assert.deepEqual(evaluateMatchEnd(TARGET_KILLS, 18, 300), { ended: true, outcome: 'victory' });
  assert.deepEqual(evaluateMatchEnd(21, TARGET_KILLS, 300), { ended: true, outcome: 'defeat' });
  assert.deepEqual(evaluateMatchEnd(25, 25, 0), { ended: true, outcome: 'draw' });
  assert.deepEqual(evaluateMatchEnd(10, 9, 45), { ended: false, outcome: 'draw' });
});

test('formatMatchTimer formats mm:ss cleanly', () => {
  assert.equal(formatMatchTimer(600), '10:00');
  assert.equal(formatMatchTimer(65.9), '01:05');
  assert.equal(formatMatchTimer(-3), '00:00');
});

test('selectSafeSpawn picks furthest spawn from enemy cluster', () => {
  const enemies = [{ x: -19, y: 0, z: 24 }, { x: -12, y: 0, z: 26 }];
  const chosen = selectSafeSpawn('blue', enemies);
  assert.equal(chosen.team, 'blue');
  assert.ok(chosen.x > 5, 'Should prefer eastern blue spawn away from western enemies');
});
