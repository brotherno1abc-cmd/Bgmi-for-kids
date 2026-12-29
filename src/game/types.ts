export type Team = 'blue' | 'red';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CharacterPresetMode = 'priestess' | 'soldier' | 'custom';

export type CustomTeamTarget = 'blue' | 'red' | 'both';

export type BotRole = 'rusher' | 'flanker' | 'marksman';

export type MatchOutcome = 'victory' | 'defeat' | 'draw';

export interface AabbBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'wall' | 'pillar' | 'container' | 'crate' | 'barrier' | 'barrel' | 'fence';
  color?: string;
  blocksSight?: boolean;
  isTopSolid?: boolean;
}

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  team: Team;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  killerTeam: Team;
  victim: string;
  victimTeam: Team;
  headshot: boolean;
  timestamp: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  blueScore: number;
  redScore: number;
  targetKills: number;
  timeRemainingSec: number;
  kills: number;
  deaths: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  ammoMag: number;
  ammoReserve: number;
  magSize: number;
  weaponId: string;
  weaponName: string;
  weaponCategory: string;
  reloading: boolean;
  reloadProgress: number;
  ads: boolean;
  crouching: boolean;
  alive: boolean;
  respawnTimer: number;
  killerName: string;
  spreadPx: number;
  hitmarkerKind: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number;
  muted: boolean;
  outcome: MatchOutcome;
  killFeed: KillFeedItem[];
  pointerLocked: boolean;
  characterMode: CharacterPresetMode;
  customModelName: string | null;
  customTeamTarget: CustomTeamTarget;
  characterStatusMsg: string;
  characterLoading: boolean;
}

export interface MinimapUnit {
  x: number;
  z: number;
  yaw: number;
  team: Team;
  isPlayer: boolean;
  alive: boolean;
}

export interface WorldLabelData {
  id: string;
  name: string;
  team: Team;
  x: number;
  y: number;
  hpRatio: number;
  distance: number;
  visible: boolean;
}
