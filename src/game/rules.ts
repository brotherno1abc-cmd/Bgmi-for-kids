import { AabbBox, BotRole, MatchOutcome, SpawnPoint, Team } from './types';

export const ARENA_HALF_W = 28; // X: -28..+28 (56m wide)
export const ARENA_HALF_L = 36; // Z: -36..+36 (72m long)
export const TARGET_KILLS = 40;
export const MATCH_DURATION_SEC = 600; // 10:00
export const RESPAWN_DELAY_SEC = 3;

export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT_STAND = 1.72;
export const PLAYER_HEIGHT_CROUCH = 1.15;
export const PLAYER_EYE_STAND = 1.56;
export const PLAYER_EYE_CROUCH = 1.02;

export const M416_CONFIG = {
  magSize: 30,
  reserveStart: 120,
  fireIntervalSec: 0.095, // ~630 RPM crisp readable cadence
  reloadDurationSec: 1.55,
  baseDamage: 24,
  headshotMultiplier: 1.9,
  maxRange: 95,
  hipSpreadRad: 0.022,
  adsSpreadRad: 0.0055,
  moveSpreadBonus: 0.018,
  recoilPitchKick: 0.016,
  recoilYawJitter: 0.007,
  falloffStartDist: 28,
  falloffEndDist: 75,
  minFalloffFactor: 0.62,
} as const;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface RayHitResult {
  distance: number;
  boxId: string;
  point: Vec3Like;
  normal: Vec3Like;
}

function makeBox(
  id: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  kind: AabbBox['kind'],
  baseY = 0,
  color?: string
): AabbBox {
  return {
    id,
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minY: baseY,
    maxY: baseY + h,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    kind,
    color,
    blocksSight: kind !== 'barrier' || h >= 1.5,
    isTopSolid: h <= 2.9,
  };
}

/**
 * Warehouse TDM arena layout (symmetric Blue at +Z, Red at -Z).
 * Center warehouse covers X: -18..+18, Z: -20..+20 with generous open bays &
 * wide side lanes out to the natural vegetation perimeter.
 */
export function buildArenaColliders(): AabbBox[] {
  const boxes: AabbBox[] = [
    // --- Warehouse side walls with wide open central bays (8m gap) ---
    makeBox('wall_w_north', -18, -12, 0.8, 16, 7.2, 'wall'),
    makeBox('wall_w_south', -18, 12, 0.8, 16, 7.2, 'wall'),
    makeBox('wall_e_north', 18, -12, 0.8, 16, 7.2, 'wall'),
    makeBox('wall_e_south', 18, 12, 0.8, 16, 7.2, 'wall'),

    // --- Warehouse end walls with triple open lanes (center 8m + flanks) ---
    makeBox('wall_n_left', -10.5, -20, 9.0, 0.8, 7.2, 'wall'),
    makeBox('wall_n_right', 10.5, -20, 9.0, 0.8, 7.2, 'wall'),
    makeBox('wall_s_left', -10.5, 20, 9.0, 0.8, 7.2, 'wall'),
    makeBox('wall_s_right', 10.5, 20, 9.0, 0.8, 7.2, 'wall'),

    // --- Structural warehouse steel pillars ---
    makeBox('pillar_nw', -9, -10, 0.9, 0.9, 7.6, 'pillar'),
    makeBox('pillar_ne', 9, -10, 0.9, 0.9, 7.6, 'pillar'),
    makeBox('pillar_sw', -9, 10, 0.9, 0.9, 7.6, 'pillar'),
    makeBox('pillar_se', 9, 10, 0.9, 0.9, 7.6, 'pillar'),

    // --- Center tactical shipping containers ---
    makeBox('cont_center_w', -5.4, 0, 2.6, 6.4, 2.75, 'container', 0, '#2c5d7c'),
    makeBox('cont_center_e', 5.4, 0, 2.6, 6.4, 2.75, 'container', 0, '#9c3f34'),

    // --- Interior stacked wooden crates (jumpable / cover height) ---
    makeBox('crate_nw_1', -13.2, -13.5, 2.2, 2.2, 1.45, 'crate'),
    makeBox('crate_nw_2', -13.2, -11.0, 1.6, 1.6, 1.05, 'crate'),
    makeBox('crate_ne_1', 13.2, -13.5, 2.2, 2.2, 1.45, 'crate'),
    makeBox('crate_ne_2', 13.2, -11.0, 1.6, 1.6, 1.05, 'crate'),
    makeBox('crate_sw_1', -13.2, 13.5, 2.2, 2.2, 1.45, 'crate'),
    makeBox('crate_sw_2', -13.2, 11.0, 1.6, 1.6, 1.05, 'crate'),
    makeBox('crate_se_1', 13.2, 13.5, 2.2, 2.2, 1.45, 'crate'),
    makeBox('crate_se_2', 13.2, 11.0, 1.6, 1.6, 1.05, 'crate'),

    // --- Center low cover pallets/crates creating clear mid sightline ---
    makeBox('crate_mid_n', 0, -9.2, 3.2, 1.5, 1.15, 'crate'),
    makeBox('crate_mid_s', 0, 9.2, 3.2, 1.5, 1.15, 'crate'),

    // --- Outdoor yard shipping containers (flank routes) ---
    makeBox('cont_out_w', -22.5, 0, 2.6, 6.8, 2.75, 'container', 0, '#4f6d4a'),
    makeBox('cont_out_e', 22.5, 0, 2.6, 6.8, 2.75, 'container', 0, '#b27b35'),

    // --- Base approach concrete jersey barriers ---
    makeBox('barrier_blue_l', -6.8, 25.5, 3.8, 0.9, 1.15, 'barrier'),
    makeBox('barrier_blue_r', 6.8, 25.5, 3.8, 0.9, 1.15, 'barrier'),
    makeBox('barrier_red_l', -6.8, -25.5, 3.8, 0.9, 1.15, 'barrier'),
    makeBox('barrier_red_r', 6.8, -25.5, 3.8, 0.9, 1.15, 'barrier'),

    // --- Oil barrel clusters near doors ---
    makeBox('barrel_w_1', -15.4, 3.8, 1.2, 1.2, 1.15, 'barrel'),
    makeBox('barrel_e_1', 15.4, -3.8, 1.2, 1.2, 1.15, 'barrel'),
    makeBox('barrel_s_out', 11.5, 23.2, 1.2, 1.2, 1.15, 'barrel'),
    makeBox('barrel_n_out', -11.5, -23.2, 1.2, 1.2, 1.15, 'barrel'),

    // --- Perimeter fence posts bounds (kept visually natural with trees beyond) ---
    makeBox('fence_north', 0, -ARENA_HALF_L, ARENA_HALF_W * 2, 0.6, 2.4, 'fence'),
    makeBox('fence_south', 0, ARENA_HALF_L, ARENA_HALF_W * 2, 0.6, 2.4, 'fence'),
    makeBox('fence_west', -ARENA_HALF_W, 0, 0.6, ARENA_HALF_L * 2, 2.4, 'fence'),
    makeBox('fence_east', ARENA_HALF_W, 0, 0.6, ARENA_HALF_L * 2, 2.4, 'fence'),
  ];

  return boxes;
}

export const ARENA_SPAWN_POINTS: SpawnPoint[] = [
  // Blue team spawns (+Z looking north toward warehouse center)
  { x: 0, y: 0, z: 30.0, yaw: 0, team: 'blue' },
  { x: -11.5, y: 0, z: 29.5, yaw: -0.18, team: 'blue' },
  { x: 11.5, y: 0, z: 29.5, yaw: 0.18, team: 'blue' },
  { x: -19.5, y: 0, z: 26.5, yaw: -0.32, team: 'blue' },
  { x: 19.5, y: 0, z: 26.5, yaw: 0.32, team: 'blue' },

  // Red team spawns (-Z looking south toward warehouse center)
  { x: 0, y: 0, z: -30.0, yaw: Math.PI, team: 'red' },
  { x: -11.5, y: 0, z: -29.5, yaw: Math.PI + 0.18, team: 'red' },
  { x: 11.5, y: 0, z: -29.5, yaw: Math.PI - 0.18, team: 'red' },
  { x: -19.5, y: 0, z: -26.5, yaw: Math.PI + 0.32, team: 'red' },
  { x: 19.5, y: 0, z: -26.5, yaw: Math.PI - 0.32, team: 'red' },
];

export const BOT_ROLES: BotRole[] = ['rusher', 'flanker', 'marksman'];

export const TACTICAL_WAYPOINTS: Record<BotRole, Vec3Like[]> = {
  rusher: [
    { x: 0, y: 0, z: 14 },
    { x: 0, y: 0, z: 5 },
    { x: 0, y: 0, z: -5 },
    { x: 0, y: 0, z: -14 },
    { x: -2.2, y: 0, z: 0 },
    { x: 2.2, y: 0, z: 0 },
  ],
  flanker: [
    { x: -20, y: 0, z: 18 },
    { x: -20, y: 0, z: 8 },
    { x: -14, y: 0, z: 0 },
    { x: -20, y: 0, z: -10 },
    { x: 20, y: 0, z: 18 },
    { x: 20, y: 0, z: 8 },
    { x: 14, y: 0, z: 0 },
    { x: 20, y: 0, z: -10 },
  ],
  marksman: [
    { x: -11.5, y: 0, z: 16 },
    { x: 11.5, y: 0, z: 16 },
    { x: -11.5, y: 0, z: -16 },
    { x: 11.5, y: 0, z: -16 },
    { x: -5.5, y: 0, z: 22 },
    { x: 5.5, y: 0, z: -22 },
  ],
};

/** Resolve circle-vs-AABB collisions horizontally, plus determine supporting ground height. */
export function resolveActorCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  actorHeight: number,
  boxes: readonly AabbBox[]
): { x: number; y: number; z: number; floorY: number; hitWall: boolean } {
  let outX = x;
  let outZ = z;
  let floorY = 0;
  let hitWall = false;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];

    // Check if actor can stand on top of this box
    if (
      b.isTopSolid &&
      outX + radius * 0.72 > b.minX &&
      outX - radius * 0.72 < b.maxX &&
      outZ + radius * 0.72 > b.minZ &&
      outZ - radius * 0.72 < b.maxZ
    ) {
      if (y >= b.maxY - 0.42 && b.maxY > floorY) {
        floorY = b.maxY;
        continue;
      }
    }

    // Skip vertical overlap misses
    if (y >= b.maxY - 0.05 || y + actorHeight <= b.minY + 0.05) {
      continue;
    }

    // Closest point on box XZ to circle center
    const closestX = Math.max(b.minX, Math.min(outX, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(outZ, b.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hitWall = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        // Center is inside the box; push out along minimum penetration axis
        const penLeft = Math.abs(outX - b.minX);
        const penRight = Math.abs(b.maxX - outX);
        const penFront = Math.abs(outZ - b.minZ);
        const penBack = Math.abs(b.maxZ - outZ);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) outX = b.minX - radius;
        else if (minPen === penRight) outX = b.maxX + radius;
        else if (minPen === penFront) outZ = b.minZ - radius;
        else outZ = b.maxZ + radius;
      }
    }
  }

  // Clamp strictly inside perimeter fence inner face
  const maxX = ARENA_HALF_W - 0.35 - radius;
  const maxZ = ARENA_HALF_L - 0.35 - radius;
  if (outX < -maxX) {
    outX = -maxX;
    hitWall = true;
  } else if (outX > maxX) {
    outX = maxX;
    hitWall = true;
  }
  if (outZ < -maxZ) {
    outZ = -maxZ;
    hitWall = true;
  } else if (outZ > maxZ) {
    outZ = maxZ;
    hitWall = true;
  }

  return { x: outX, y, z: outZ, floorY, hitWall };
}

/** Slab method ray-vs-AABB intersection returning nearest hit within maxDistance. */
export function raycastAabbs(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDistance: number,
  boxes: readonly AabbBox[],
  sightOnly = false
): RayHitResult | null {
  let closestT = maxDistance;
  let hitBox: AabbBox | null = null;
  let hitNormal: Vec3Like = { x: 0, y: 1, z: 0 };

  const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : 1e8;
  const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : 1e8;
  const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : 1e8;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (sightOnly && b.blocksSight === false) continue;

    let tmin = (b.minX - origin.x) * invX;
    let tmax = (b.maxX - origin.x) * invX;
    let nMin: Vec3Like = { x: -1, y: 0, z: 0 };
    let nMax: Vec3Like = { x: 1, y: 0, z: 0 };
    if (tmin > tmax) {
      const tmp = tmin;
      tmin = tmax;
      tmax = tmp;
      nMin = { x: 1, y: 0, z: 0 };
      nMax = { x: -1, y: 0, z: 0 };
    }

    let tymin = (b.minY - origin.y) * invY;
    let tymax = (b.maxY - origin.y) * invY;
    let nyMin: Vec3Like = { x: 0, y: -1, z: 0 };
    let nyMax: Vec3Like = { x: 0, y: 1, z: 0 };
    if (tymin > tymax) {
      const tmp = tymin;
      tymin = tymax;
      tymax = tmp;
      nyMin = { x: 0, y: 1, z: 0 };
      nyMax = { x: 0, y: -1, z: 0 };
    }

    if (tmin > tymax || tymin > tmax) continue;
    if (tymin > tmin) {
      tmin = tymin;
      nMin = nyMin;
    }
    if (tymax < tmax) {
      tmax = tymax;
      nMax = nyMax;
    }

    let tzmin = (b.minZ - origin.z) * invZ;
    let tzmax = (b.maxZ - origin.z) * invZ;
    let nzMin: Vec3Like = { x: 0, y: 0, z: -1 };
    let nzMax: Vec3Like = { x: 0, y: 0, z: 1 };
    if (tzmin > tzmax) {
      const tmp = tzmin;
      tzmin = tzmax;
      tzmax = tmp;
      nzMin = { x: 0, y: 0, z: 1 };
      nzMax = { x: 0, y: 0, z: -1 };
    }

    if (tmin > tzmax || tzmin > tmax) continue;
    if (tzmin > tmin) {
      tmin = tzmin;
      nMin = nzMin;
    }
    if (tzmax < tmax) {
      tmax = tzmax;
      nMax = nzMax;
    }

    const t = tmin >= 0 ? tmin : tmax;
    const n = tmin >= 0 ? nMin : nMax;
    if (t >= 0 && t < closestT) {
      closestT = t;
      hitBox = b;
      hitNormal = n;
    }
  }

  if (!hitBox) return null;
  return {
    distance: closestT,
    boxId: hitBox.id,
    point: {
      x: origin.x + dir.x * closestT,
      y: origin.y + dir.y * closestT,
      z: origin.z + dir.z * closestT,
    },
    normal: hitNormal,
  };
}

/** Test ray against a vertical cylinder capsule representing a character hitbox. */
export function raycastActorHitbox(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDistance: number,
  actorPos: Vec3Like,
  radius: number,
  height: number
): { distance: number; headshot: boolean } | null {
  // Check head sphere first for crisp headshot detection
  const headCenterY = actorPos.y + height - 0.22;
  const headRadius = 0.24;
  const ox = origin.x - actorPos.x;
  const oy = origin.y - headCenterY;
  const oz = origin.z - actorPos.z;
  const bHead = ox * dir.x + oy * dir.y + oz * dir.z;
  const cHead = ox * ox + oy * oy + oz * oz - headRadius * headRadius;
  const discHead = bHead * bHead - cHead;
  let headT = Infinity;
  if (discHead >= 0) {
    const t = -bHead - Math.sqrt(discHead);
    if (t >= 0 && t < maxDistance) headT = t;
  }

  // Body cylinder check (XZ plane)
  const a = dir.x * dir.x + dir.z * dir.z;
  let bodyT = Infinity;
  if (a > 1e-8) {
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t >= 0 && t < maxDistance) {
        const hitY = origin.y + dir.y * t;
        if (hitY >= actorPos.y && hitY <= actorPos.y + height) {
          bodyT = t;
        }
      }
    }
  }

  if (headT < Infinity && headT <= bodyT + Math.max(0.15, radius - headRadius + 0.12)) {
    return { distance: headT, headshot: true };
  }
  if (bodyT < Infinity) {
    return { distance: bodyT, headshot: false };
  }
  return null;
}

export function computeShotDamage(distance: number, headshot: boolean): number {
  let factor = 1;
  if (distance > M416_CONFIG.falloffStartDist) {
    const t = Math.min(
      1,
      (distance - M416_CONFIG.falloffStartDist) /
        (M416_CONFIG.falloffEndDist - M416_CONFIG.falloffStartDist)
    );
    factor = 1 - t * (1 - M416_CONFIG.minFalloffFactor);
  }
  const base = M416_CONFIG.baseDamage * factor;
  return Math.round(headshot ? base * M416_CONFIG.headshotMultiplier : base);
}

export function computeReloadTransfer(
  mag: number,
  reserve: number,
  magSize: number = M416_CONFIG.magSize
): { mag: number; reserve: number } {
  const needed = Math.max(0, magSize - mag);
  const transfer = Math.min(needed, Math.max(0, reserve));
  return { mag: mag + transfer, reserve: reserve - transfer };
}

export function computeWeaponSpread(ads: boolean, speed: number, bloom: number): number {
  const base = ads ? M416_CONFIG.adsSpreadRad : M416_CONFIG.hipSpreadRad;
  const moveFactor = Math.min(1, speed / 6.5) * M416_CONFIG.moveSpreadBonus * (ads ? 0.45 : 1);
  return base + moveFactor + bloom;
}

export function evaluateMatchEnd(
  blueScore: number,
  redScore: number,
  timeRemainingSec: number,
  targetKills: number = TARGET_KILLS
): { ended: boolean; outcome: MatchOutcome } {
  if (blueScore >= targetKills) return { ended: true, outcome: 'victory' };
  if (redScore >= targetKills) return { ended: true, outcome: 'defeat' };
  if (timeRemainingSec <= 0) {
    if (blueScore > redScore) return { ended: true, outcome: 'victory' };
    if (redScore > blueScore) return { ended: true, outcome: 'defeat' };
    return { ended: true, outcome: 'draw' };
  }
  return { ended: false, outcome: 'draw' };
}

export function formatMatchTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Pick the safest spawn point for a team maximizing minimum distance to living enemies. */
export function selectSafeSpawn(
  team: Team,
  enemyPositions: readonly Vec3Like[],
  spawns: readonly SpawnPoint[] = ARENA_SPAWN_POINTS
): SpawnPoint {
  const candidates = spawns.filter((s) => s.team === team);
  if (candidates.length === 0) return spawns[0];
  if (enemyPositions.length === 0) return candidates[0];

  let best = candidates[0];
  let bestScore = -1;
  for (let i = 0; i < candidates.length; i++) {
    const s = candidates[i];
    let minDistSq = Infinity;
    for (let j = 0; j < enemyPositions.length; j++) {
      const e = enemyPositions[j];
      const dx = s.x - e.x;
      const dz = s.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDistSq) minDistSq = d2;
    }
    if (minDistSq > bestScore) {
      bestScore = minDistSq;
      best = s;
    }
  }
  return best;
}

export function hasLineOfSight(
  from: Vec3Like,
  to: Vec3Like,
  boxes: readonly AabbBox[]
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.05) return true;
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const hit = raycastAabbs(from, dir, dist - 0.15, boxes, true);
  return hit === null;
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}
