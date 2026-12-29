export type WeaponCategory = 'AR' | 'SMG' | 'Shotgun' | 'Sniper' | 'LMG' | 'Pistol';

export type OpticStyle = 'holo' | 'reflex' | 'scope' | 'iron';
export type MagStyle = 'curved' | 'straight' | 'drum' | 'box' | 'pan' | 'top' | 'none';
export type BodyStyle = 'ar' | 'bullpup' | 'smg' | 'shotgun' | 'sniper' | 'lmg' | 'pistol';

export interface WeaponVisualSpec {
  bodyStyle: BodyStyle;
  primaryColor: number;
  accentColor: number;
  barrelLength: number;
  optic: OpticStyle;
  magStyle: MagStyle;
  hasSuppressor?: boolean;
  isWood?: boolean;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  magSize: number;
  reserveStart: number;
  fireIntervalSec: number;
  reloadDurationSec: number;
  baseDamage: number;
  headshotMultiplier: number;
  pellets: number;
  maxRange: number;
  hipSpreadRad: number;
  adsSpreadRad: number;
  adsFov: number;
  moveSpreadBonus: number;
  moveSpeedMult: number;
  recoilPitchKick: number;
  recoilYawJitter: number;
  falloffStartDist: number;
  falloffEndDist: number;
  minFalloffFactor: number;
  visual: WeaponVisualSpec;
}

export const WEAPON_CATEGORIES: WeaponCategory[] = ['AR', 'SMG', 'Shotgun', 'Sniper', 'LMG', 'Pistol'];

export const WEAPONS: readonly WeaponDef[] = [
  // --- Assault Rifles (5) ---
  {
    id: 'm416',
    name: 'M416',
    category: 'AR',
    magSize: 30,
    reserveStart: 120,
    fireIntervalSec: 0.095,
    reloadDurationSec: 1.55,
    baseDamage: 24,
    headshotMultiplier: 1.9,
    pellets: 1,
    maxRange: 95,
    hipSpreadRad: 0.022,
    adsSpreadRad: 0.0055,
    adsFov: 48,
    moveSpreadBonus: 0.018,
    moveSpeedMult: 1.0,
    recoilPitchKick: 0.015,
    recoilYawJitter: 0.007,
    falloffStartDist: 28,
    falloffEndDist: 75,
    minFalloffFactor: 0.62,
    visual: { bodyStyle: 'ar', primaryColor: 0x262c34, accentColor: 0xb68b54, barrelLength: 0.24, optic: 'holo', magStyle: 'curved' },
  },
  {
    id: 'ak47',
    name: 'AK-47',
    category: 'AR',
    magSize: 30,
    reserveStart: 120,
    fireIntervalSec: 0.112,
    reloadDurationSec: 1.75,
    baseDamage: 32,
    headshotMultiplier: 2.0,
    pellets: 1,
    maxRange: 95,
    hipSpreadRad: 0.028,
    adsSpreadRad: 0.0072,
    adsFov: 50,
    moveSpreadBonus: 0.022,
    moveSpeedMult: 0.96,
    recoilPitchKick: 0.024,
    recoilYawJitter: 0.012,
    falloffStartDist: 30,
    falloffEndDist: 78,
    minFalloffFactor: 0.68,
    visual: { bodyStyle: 'ar', primaryColor: 0x22252a, accentColor: 0x7c4824, barrelLength: 0.28, optic: 'iron', magStyle: 'curved', isWood: true },
  },
  {
    id: 'scarl',
    name: 'SCAR-L',
    category: 'AR',
    magSize: 25,
    reserveStart: 100,
    fireIntervalSec: 0.102,
    reloadDurationSec: 1.5,
    baseDamage: 27,
    headshotMultiplier: 1.9,
    pellets: 1,
    maxRange: 98,
    hipSpreadRad: 0.02,
    adsSpreadRad: 0.0045,
    adsFov: 46,
    moveSpreadBonus: 0.016,
    moveSpeedMult: 0.99,
    recoilPitchKick: 0.013,
    recoilYawJitter: 0.006,
    falloffStartDist: 32,
    falloffEndDist: 80,
    minFalloffFactor: 0.66,
    visual: { bodyStyle: 'ar', primaryColor: 0xc2a26c, accentColor: 0x2f3338, barrelLength: 0.25, optic: 'holo', magStyle: 'straight' },
  },
  {
    id: 'famas',
    name: 'FAMAS',
    category: 'AR',
    magSize: 25,
    reserveStart: 125,
    fireIntervalSec: 0.072,
    reloadDurationSec: 1.6,
    baseDamage: 21,
    headshotMultiplier: 1.85,
    pellets: 1,
    maxRange: 85,
    hipSpreadRad: 0.024,
    adsSpreadRad: 0.0062,
    adsFov: 50,
    moveSpreadBonus: 0.018,
    moveSpeedMult: 1.02,
    recoilPitchKick: 0.014,
    recoilYawJitter: 0.009,
    falloffStartDist: 24,
    falloffEndDist: 65,
    minFalloffFactor: 0.56,
    visual: { bodyStyle: 'bullpup', primaryColor: 0x252a30, accentColor: 0x454e56, barrelLength: 0.18, optic: 'reflex', magStyle: 'straight' },
  },
  {
    id: 'auga3',
    name: 'AUG A3',
    category: 'AR',
    magSize: 30,
    reserveStart: 120,
    fireIntervalSec: 0.09,
    reloadDurationSec: 1.65,
    baseDamage: 25,
    headshotMultiplier: 1.9,
    pellets: 1,
    maxRange: 96,
    hipSpreadRad: 0.021,
    adsSpreadRad: 0.004,
    adsFov: 40,
    moveSpreadBonus: 0.015,
    moveSpeedMult: 0.99,
    recoilPitchKick: 0.012,
    recoilYawJitter: 0.0055,
    falloffStartDist: 32,
    falloffEndDist: 80,
    minFalloffFactor: 0.65,
    visual: { bodyStyle: 'bullpup', primaryColor: 0x4d5d44, accentColor: 0x1f2428, barrelLength: 0.24, optic: 'scope', magStyle: 'curved' },
  },

  // --- SMGs (4) ---
  {
    id: 'mp5',
    name: 'MP5',
    category: 'SMG',
    magSize: 30,
    reserveStart: 150,
    fireIntervalSec: 0.074,
    reloadDurationSec: 1.35,
    baseDamage: 19,
    headshotMultiplier: 1.75,
    pellets: 1,
    maxRange: 62,
    hipSpreadRad: 0.018,
    adsSpreadRad: 0.0068,
    adsFov: 54,
    moveSpreadBonus: 0.01,
    moveSpeedMult: 1.09,
    recoilPitchKick: 0.009,
    recoilYawJitter: 0.006,
    falloffStartDist: 16,
    falloffEndDist: 46,
    minFalloffFactor: 0.5,
    visual: { bodyStyle: 'smg', primaryColor: 0x20262c, accentColor: 0x3b444f, barrelLength: 0.14, optic: 'reflex', magStyle: 'curved', hasSuppressor: true },
  },
  {
    id: 'ump45',
    name: 'UMP45',
    category: 'SMG',
    magSize: 25,
    reserveStart: 125,
    fireIntervalSec: 0.094,
    reloadDurationSec: 1.4,
    baseDamage: 24,
    headshotMultiplier: 1.8,
    pellets: 1,
    maxRange: 66,
    hipSpreadRad: 0.02,
    adsSpreadRad: 0.0062,
    adsFov: 54,
    moveSpreadBonus: 0.012,
    moveSpeedMult: 1.07,
    recoilPitchKick: 0.012,
    recoilYawJitter: 0.0065,
    falloffStartDist: 18,
    falloffEndDist: 50,
    minFalloffFactor: 0.54,
    visual: { bodyStyle: 'smg', primaryColor: 0x2d3238, accentColor: 0x5c636b, barrelLength: 0.15, optic: 'holo', magStyle: 'straight' },
  },
  {
    id: 'vector',
    name: 'Vector',
    category: 'SMG',
    magSize: 25,
    reserveStart: 150,
    fireIntervalSec: 0.052,
    reloadDurationSec: 1.32,
    baseDamage: 16,
    headshotMultiplier: 1.7,
    pellets: 1,
    maxRange: 54,
    hipSpreadRad: 0.019,
    adsSpreadRad: 0.0085,
    adsFov: 55,
    moveSpreadBonus: 0.011,
    moveSpeedMult: 1.1,
    recoilPitchKick: 0.008,
    recoilYawJitter: 0.008,
    falloffStartDist: 13,
    falloffEndDist: 38,
    minFalloffFactor: 0.44,
    visual: { bodyStyle: 'smg', primaryColor: 0xd0c2a0, accentColor: 0x22262b, barrelLength: 0.11, optic: 'reflex', magStyle: 'straight' },
  },
  {
    id: 'p90',
    name: 'P90',
    category: 'SMG',
    magSize: 50,
    reserveStart: 150,
    fireIntervalSec: 0.066,
    reloadDurationSec: 1.85,
    baseDamage: 17,
    headshotMultiplier: 1.75,
    pellets: 1,
    maxRange: 64,
    hipSpreadRad: 0.017,
    adsSpreadRad: 0.0072,
    adsFov: 52,
    moveSpreadBonus: 0.009,
    moveSpeedMult: 1.08,
    recoilPitchKick: 0.008,
    recoilYawJitter: 0.007,
    falloffStartDist: 16,
    falloffEndDist: 45,
    minFalloffFactor: 0.5,
    visual: { bodyStyle: 'bullpup', primaryColor: 0x3b4046, accentColor: 0x8b6f3e, barrelLength: 0.12, optic: 'reflex', magStyle: 'top' },
  },

  // --- Shotguns (3) ---
  {
    id: 'm870',
    name: 'M870',
    category: 'Shotgun',
    magSize: 8,
    reserveStart: 32,
    fireIntervalSec: 0.68,
    reloadDurationSec: 2.0,
    baseDamage: 15,
    headshotMultiplier: 1.45,
    pellets: 8,
    maxRange: 32,
    hipSpreadRad: 0.068,
    adsSpreadRad: 0.044,
    adsFov: 58,
    moveSpreadBonus: 0.012,
    moveSpeedMult: 1.0,
    recoilPitchKick: 0.062,
    recoilYawJitter: 0.016,
    falloffStartDist: 7,
    falloffEndDist: 22,
    minFalloffFactor: 0.25,
    visual: { bodyStyle: 'shotgun', primaryColor: 0x262a2e, accentColor: 0x7a4a2a, barrelLength: 0.34, optic: 'iron', magStyle: 'none', isWood: true },
  },
  {
    id: 's12k',
    name: 'S12K',
    category: 'Shotgun',
    magSize: 8,
    reserveStart: 40,
    fireIntervalSec: 0.32,
    reloadDurationSec: 1.85,
    baseDamage: 13,
    headshotMultiplier: 1.4,
    pellets: 7,
    maxRange: 30,
    hipSpreadRad: 0.074,
    adsSpreadRad: 0.052,
    adsFov: 58,
    moveSpreadBonus: 0.014,
    moveSpeedMult: 0.96,
    recoilPitchKick: 0.046,
    recoilYawJitter: 0.018,
    falloffStartDist: 6,
    falloffEndDist: 20,
    minFalloffFactor: 0.24,
    visual: { bodyStyle: 'shotgun', primaryColor: 0x1e2226, accentColor: 0x454d56, barrelLength: 0.3, optic: 'holo', magStyle: 'straight' },
  },
  {
    id: 'aa12',
    name: 'AA-12',
    category: 'Shotgun',
    magSize: 12,
    reserveStart: 48,
    fireIntervalSec: 0.21,
    reloadDurationSec: 2.15,
    baseDamage: 11,
    headshotMultiplier: 1.35,
    pellets: 6,
    maxRange: 28,
    hipSpreadRad: 0.082,
    adsSpreadRad: 0.058,
    adsFov: 58,
    moveSpreadBonus: 0.016,
    moveSpeedMult: 0.93,
    recoilPitchKick: 0.036,
    recoilYawJitter: 0.016,
    falloffStartDist: 6,
    falloffEndDist: 19,
    minFalloffFactor: 0.22,
    visual: { bodyStyle: 'shotgun', primaryColor: 0x32373c, accentColor: 0x808790, barrelLength: 0.28, optic: 'reflex', magStyle: 'drum' },
  },

  // --- Snipers & DMRs (4) ---
  {
    id: 'awm',
    name: 'AWM',
    category: 'Sniper',
    magSize: 5,
    reserveStart: 25,
    fireIntervalSec: 1.15,
    reloadDurationSec: 2.25,
    baseDamage: 95,
    headshotMultiplier: 2.4,
    pellets: 1,
    maxRange: 130,
    hipSpreadRad: 0.08,
    adsSpreadRad: 0.0008,
    adsFov: 24,
    moveSpreadBonus: 0.04,
    moveSpeedMult: 0.9,
    recoilPitchKick: 0.068,
    recoilYawJitter: 0.008,
    falloffStartDist: 65,
    falloffEndDist: 120,
    minFalloffFactor: 0.85,
    visual: { bodyStyle: 'sniper', primaryColor: 0x45563c, accentColor: 0x1a1d20, barrelLength: 0.44, optic: 'scope', magStyle: 'straight', hasSuppressor: true },
  },
  {
    id: 'kar98k',
    name: 'Kar98k',
    category: 'Sniper',
    magSize: 5,
    reserveStart: 30,
    fireIntervalSec: 0.96,
    reloadDurationSec: 2.1,
    baseDamage: 82,
    headshotMultiplier: 2.4,
    pellets: 1,
    maxRange: 120,
    hipSpreadRad: 0.075,
    adsSpreadRad: 0.0012,
    adsFov: 28,
    moveSpreadBonus: 0.036,
    moveSpeedMult: 0.94,
    recoilPitchKick: 0.056,
    recoilYawJitter: 0.009,
    falloffStartDist: 55,
    falloffEndDist: 110,
    minFalloffFactor: 0.8,
    visual: { bodyStyle: 'sniper', primaryColor: 0x26292e, accentColor: 0x804f29, barrelLength: 0.4, optic: 'scope', magStyle: 'none', isWood: true },
  },
  {
    id: 'm24',
    name: 'M24',
    category: 'Sniper',
    magSize: 5,
    reserveStart: 25,
    fireIntervalSec: 1.02,
    reloadDurationSec: 2.0,
    baseDamage: 86,
    headshotMultiplier: 2.4,
    pellets: 1,
    maxRange: 125,
    hipSpreadRad: 0.076,
    adsSpreadRad: 0.001,
    adsFov: 26,
    moveSpreadBonus: 0.036,
    moveSpeedMult: 0.93,
    recoilPitchKick: 0.06,
    recoilYawJitter: 0.008,
    falloffStartDist: 60,
    falloffEndDist: 115,
    minFalloffFactor: 0.82,
    visual: { bodyStyle: 'sniper', primaryColor: 0x24282e, accentColor: 0x4b5563, barrelLength: 0.42, optic: 'scope', magStyle: 'straight' },
  },
  {
    id: 'mk14',
    name: 'MK14',
    category: 'Sniper',
    magSize: 12,
    reserveStart: 48,
    fireIntervalSec: 0.24,
    reloadDurationSec: 1.9,
    baseDamage: 48,
    headshotMultiplier: 2.1,
    pellets: 1,
    maxRange: 110,
    hipSpreadRad: 0.042,
    adsSpreadRad: 0.0022,
    adsFov: 34,
    moveSpreadBonus: 0.025,
    moveSpeedMult: 0.94,
    recoilPitchKick: 0.032,
    recoilYawJitter: 0.009,
    falloffStartDist: 45,
    falloffEndDist: 95,
    minFalloffFactor: 0.72,
    visual: { bodyStyle: 'sniper', primaryColor: 0x2d343b, accentColor: 0xa4885a, barrelLength: 0.34, optic: 'scope', magStyle: 'straight' },
  },

  // --- LMGs (2) ---
  {
    id: 'm249',
    name: 'M249',
    category: 'LMG',
    magSize: 100,
    reserveStart: 200,
    fireIntervalSec: 0.088,
    reloadDurationSec: 2.75,
    baseDamage: 24,
    headshotMultiplier: 1.85,
    pellets: 1,
    maxRange: 92,
    hipSpreadRad: 0.036,
    adsSpreadRad: 0.0095,
    adsFov: 52,
    moveSpreadBonus: 0.028,
    moveSpeedMult: 0.86,
    recoilPitchKick: 0.015,
    recoilYawJitter: 0.011,
    falloffStartDist: 28,
    falloffEndDist: 75,
    minFalloffFactor: 0.62,
    visual: { bodyStyle: 'lmg', primaryColor: 0x2c3238, accentColor: 0x5c6650, barrelLength: 0.3, optic: 'holo', magStyle: 'box' },
  },
  {
    id: 'dp28',
    name: 'DP-28',
    category: 'LMG',
    magSize: 47,
    reserveStart: 141,
    fireIntervalSec: 0.108,
    reloadDurationSec: 2.4,
    baseDamage: 30,
    headshotMultiplier: 1.9,
    pellets: 1,
    maxRange: 95,
    hipSpreadRad: 0.034,
    adsSpreadRad: 0.0085,
    adsFov: 50,
    moveSpreadBonus: 0.025,
    moveSpeedMult: 0.88,
    recoilPitchKick: 0.017,
    recoilYawJitter: 0.009,
    falloffStartDist: 30,
    falloffEndDist: 78,
    minFalloffFactor: 0.66,
    visual: { bodyStyle: 'lmg', primaryColor: 0x25282c, accentColor: 0x7b4c2a, barrelLength: 0.32, optic: 'iron', magStyle: 'pan', isWood: true },
  },

  // --- Pistols / Sidearms (2) ---
  {
    id: 'deagle',
    name: 'Desert Eagle',
    category: 'Pistol',
    magSize: 7,
    reserveStart: 42,
    fireIntervalSec: 0.34,
    reloadDurationSec: 1.35,
    baseDamage: 54,
    headshotMultiplier: 2.2,
    pellets: 1,
    maxRange: 72,
    hipSpreadRad: 0.026,
    adsSpreadRad: 0.005,
    adsFov: 58,
    moveSpreadBonus: 0.012,
    moveSpeedMult: 1.12,
    recoilPitchKick: 0.045,
    recoilYawJitter: 0.012,
    falloffStartDist: 18,
    falloffEndDist: 55,
    minFalloffFactor: 0.56,
    visual: { bodyStyle: 'pistol', primaryColor: 0xbac2cc, accentColor: 0x23272e, barrelLength: 0.14, optic: 'iron', magStyle: 'none' },
  },
  {
    id: 'g18',
    name: 'Glock 18',
    category: 'Pistol',
    magSize: 18,
    reserveStart: 90,
    fireIntervalSec: 0.068,
    reloadDurationSec: 1.15,
    baseDamage: 15,
    headshotMultiplier: 1.65,
    pellets: 1,
    maxRange: 48,
    hipSpreadRad: 0.025,
    adsSpreadRad: 0.011,
    adsFov: 60,
    moveSpreadBonus: 0.01,
    moveSpeedMult: 1.15,
    recoilPitchKick: 0.011,
    recoilYawJitter: 0.009,
    falloffStartDist: 12,
    falloffEndDist: 36,
    minFalloffFactor: 0.45,
    visual: { bodyStyle: 'pistol', primaryColor: 0x22262b, accentColor: 0x3b4149, barrelLength: 0.09, optic: 'iron', magStyle: 'straight' },
  },
];

export function getWeaponById(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export function getNextWeaponId(currentId: string, step: number): string {
  const idx = WEAPONS.findIndex((w) => w.id === currentId);
  const safeIdx = idx >= 0 ? idx : 0;
  const next = (safeIdx + step + WEAPONS.length) % WEAPONS.length;
  return WEAPONS[next].id;
}

export function computeWeaponDamage(weapon: WeaponDef, distance: number, headshot: boolean): number {
  let factor = 1;
  if (distance > weapon.falloffStartDist) {
    const t = Math.min(
      1,
      (distance - weapon.falloffStartDist) /
        Math.max(1, weapon.falloffEndDist - weapon.falloffStartDist)
    );
    factor = 1 - t * (1 - weapon.minFalloffFactor);
  }
  const raw = weapon.baseDamage * factor;
  return Math.max(1, Math.round(headshot ? raw * weapon.headshotMultiplier : raw));
}

export function computeWeaponSpreadForDef(
  weapon: WeaponDef,
  ads: boolean,
  speed: number,
  bloom: number
): number {
  const base = ads ? weapon.adsSpreadRad : weapon.hipSpreadRad;
  const moveFactor = Math.min(1, speed / 6.5) * weapon.moveSpreadBonus * (ads ? 0.45 : 1);
  return base + moveFactor + bloom;
}

/** Normalized 0-100 display ratings for armory stat bars. */
export function getWeaponRatings(weapon: WeaponDef): {
  damage: number;
  fireRate: number;
  range: number;
  control: number;
} {
  const burstDmg = weapon.baseDamage * weapon.pellets;
  return {
    damage: Math.min(100, Math.round((burstDmg / 110) * 100)),
    fireRate: Math.min(100, Math.round(((1 / weapon.fireIntervalSec) / 20) * 100)),
    range: Math.min(100, Math.round((weapon.maxRange / 130) * 100)),
    control: Math.min(100, Math.max(12, Math.round((1 - weapon.recoilPitchKick / 0.08) * 100))),
  };
}
