import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWarehouseArena, ArenaBuildResult } from './arena';
import { GameAudio } from './audio';
import {
  buildCustomCharacterRig,
  buildPriestessRig,
  buildSoldierRig,
  buildWeaponViewmodel,
  CharacterRig,
  CustomModelTemplate,
  loadCustomCharacterFile,
  WeaponViewmodel,
} from './characters';
import {
  ARENA_HALF_L,
  ARENA_HALF_W,
  ARENA_SPAWN_POINTS,
  buildArenaColliders,
  computeReloadTransfer,
  dampValue,
  evaluateMatchEnd,
  hasLineOfSight,
  MATCH_DURATION_SEC,
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_HEIGHT_CROUCH,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
  raycastAabbs,
  raycastActorHitbox,
  RESPAWN_DELAY_SEC,
  resolveActorCollisions,
  selectSafeSpawn,
  TACTICAL_WAYPOINTS,
  TARGET_KILLS,
} from './rules';
import {
  computeWeaponDamage,
  computeWeaponSpreadForDef,
  getNextWeaponId,
  getWeaponById,
  WeaponDef,
  WEAPONS,
} from './weapons';
import { ArenaTextures, createArenaTextures } from './textures';
import {
  AabbBox,
  BotRole,
  CharacterPresetMode,
  CustomTeamTarget,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  MatchOutcome,
  MinimapUnit,
  Team,
  WorldLabelData,
} from './types';

interface BotActor {
  id: string;
  name: string;
  team: Team;
  role: BotRole;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  koTimer: number;
  hitFlashTimer: number;
  gaitPhase: number;
  fireCooldown: number;
  telegraphTimer: number;
  burstRemaining: number;
  strafeDir: number;
  strafeSwitchTimer: number;
  waypointIndex: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  muzzleFlashSprite: THREE.Mesh;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface PooledTracer {
  line: THREE.Line;
  posAttr: THREE.BufferAttribute;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMinimapUpdate: (units: MinimapUnit[], playerYaw: number) => void;
  onWorldLabelsUpdate: (labels: WorldLabelData[]) => void;
}

const GRAVITY = 22.5;
const JUMP_VELOCITY = 7.4;
const PARTICLE_COUNT = 96;
const TRACER_COUNT = 20;

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WarehouseGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ArenaTextures;
  private arena: ArenaBuildResult;
  private boxes: AabbBox[];
  private audio = new GameAudio();
  private viewmodel: WeaponViewmodel;

  private phase: GamePhase = 'title';
  private blueScore = 0;
  private redScore = 0;
  private timeRemainingSec = MATCH_DURATION_SEC;
  private outcome: MatchOutcome = 'draw';
  private killFeed: KillFeedItem[] = [];
  private nextKillId = 1;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 30;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = 0;
  private pPitch = 0;
  private pGrounded = true;
  private pHp = 100;
  private pMaxHp = 100;
  private pGhostHp = 100;
  private pAlive = true;
  private pRespawnTimer = 0;
  private pKillerName = '';
  private pKills = 0;
  private pDeaths = 0;
  private pCrouching = false;
  private pAds = false;
  private pEyeY = PLAYER_EYE_STAND;
  private stepDistAccum = 0;
  private weaponBobPhase = 0;

  // Weapon state
  private currentWeapon: WeaponDef = WEAPONS[0];
  private mag: number = WEAPONS[0].magSize;
  private reserve: number = WEAPONS[0].reserveStart;
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadStagePlayed = 0;
  private switchWeaponAnim = 0;
  private spreadBloom = 0;
  private recoilKick = 0;
  private muzzleFlashTimer = 0;
  private hitmarkerTimer = 0;
  private hitmarkerKind: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private damageFlash = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private matchEndBeat = 0;

  // Character preset state
  private characterMode: CharacterPresetMode = 'priestess';
  private customTemplate: CustomModelTemplate | null = null;
  private customTeamTarget: CustomTeamTarget = 'both';
  private characterStatusMsg = 'Ready';
  private characterLoading = false;

  // Input state
  private keys = new Set<string>();
  private jumpQueued = false;
  private mouseFiring = false;
  private touchFiring = false;
  private mouseDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Bots & VFX pools
  private bots: BotActor[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private tracers: PooledTracer[] = [];
  private tracerCursor = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;
  private bounds = { width: 1280, height: 720 };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.boxes = buildArenaColliders();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc4dcf0);
    this.scene.fog = new THREE.FogExp2(0xc4dcf0, 0.0052);

    this.camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 220);
    this.scene.add(this.camera);

    // Zero-dependency procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Daylight sky gradient dome
    this.buildSkyDome();

    // Balanced warm/cool outdoor lighting rig (1 shadow-casting key light)
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b7152, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.05);
    sun.position.set(34, 48, 26);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 120;
      sun.shadow.camera.left = -42;
      sun.shadow.camera.right = 42;
      sun.shadow.camera.top = 46;
      sun.shadow.camera.bottom = -46;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.03;
    }
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x9bc4f0, 0.45);
    fill.position.set(-28, 18, -24);
    this.scene.add(fill);

    // Procedural textures & warehouse arena
    this.textures = createArenaTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.arena = buildWarehouseArena(this.boxes, this.textures);
    this.scene.add(this.arena.group);

    // First-person weapon viewmodel
    this.viewmodel = buildWeaponViewmodel(this.currentWeapon);
    this.viewmodel.root.position.set(0.24, -0.22, -0.34);
    this.viewmodel.root.visible = false;
    this.camera.add(this.viewmodel.root);

    // Initialize pooled VFX
    this.initParticlePool();
    this.initTracerPool();

    // Build 4v4 squad bots (3 Blue allies + 4 Red enemies)
    this.createBots();

    // Position player on opening lane facing center warehouse
    this.spawnPlayer(true);

    // Size & listeners
    this.updateSize();
    this.resizeObserver = new ResizeObserver(() => this.updateSize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Check ?autostart=1 URL param
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startMatch();
    } else {
      this.syncBodyState('title');
      this.emitHud();
    }

    this.lastFrameTime = performance.now();
    this.tick();
  }

  public getArenaColliders(): readonly AabbBox[] {
    return this.boxes;
  }

  private buildSkyDome(): void {
    const geo = new THREE.SphereGeometry(180, 20, 14);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x4d82ba) },
        horizonColor: { value: new THREE.Color(0xd2e4f2) },
        bottomColor: { value: new THREE.Color(0x889982) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.45));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(geo, mat);
    this.scene.add(dome);
  }

  private initParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particles = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.3,
        scale: 0,
        color: new THREE.Color(0xffd27a),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.scene.add(this.particleMesh);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    count: number,
    hexColor: number,
    speed = 4.5,
    size = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = nx * speed * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * speed * 0.9;
      p.vy = ny * speed * (0.4 + Math.random() * 0.8) + Math.random() * speed * 0.55;
      p.vz = nz * speed * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * speed * 0.9;
      p.maxLife = 0.18 + Math.random() * 0.24;
      p.life = p.maxLife;
      p.scale = (0.7 + Math.random() * 0.9) * size;
      p.color.setHex(hexColor);
      this.particleMesh.setColorAt(this.particleCursor === 0 ? PARTICLE_COUNT - 1 : this.particleCursor - 1, p.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private initTracerPool(): void {
    this.tracers = [];
    for (let i = 0; i < TRACER_COUNT; i++) {
      const arr = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(arr, 3);
      geo.setAttribute('position', posAttr);
      const mat = new THREE.LineBasicMaterial({
        color: 0xffde8a,
        transparent: true,
        opacity: 0,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.tracers.push({ line, posAttr, mat, life: 0, maxLife: 0.08 });
    }
  }

  private spawnTracer(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number
  ): void {
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % TRACER_COUNT;
    t.posAttr.setXYZ(0, x1, y1, z1);
    t.posAttr.setXYZ(1, x2, y2, z2);
    t.posAttr.needsUpdate = true;
    t.mat.color.setHex(colorHex);
    t.maxLife = 0.075;
    t.life = t.maxLife;
    t.mat.opacity = 0.9;
    t.line.visible = true;
  }

  private buildRigForTeam(team: Team): CharacterRig {
    const useCustom =
      this.characterMode === 'custom' &&
      this.customTemplate !== null &&
      (this.customTeamTarget === 'both' || this.customTeamTarget === team);
    if (useCustom && this.customTemplate) {
      return buildCustomCharacterRig(this.customTemplate, team, this.textures.contactShadow);
    }
    if (this.characterMode === 'soldier') {
      return buildSoldierRig(team, this.textures.contactShadow);
    }
    return buildPriestessRig(team, this.textures.contactShadow);
  }

  private createBots(): void {
    // Clear existing bot meshes cleanly
    for (const b of this.bots) {
      this.scene.remove(b.rig.root);
    }
    this.bots = [];

    const specs: Array<{ id: string; name: string; team: Team; role: BotRole }> = [
      { id: 'b1', name: 'BlueBot_1', team: 'blue', role: 'rusher' },
      { id: 'b2', name: 'BlueBot_2', team: 'blue', role: 'flanker' },
      { id: 'b3', name: 'BlueBot_3', team: 'blue', role: 'marksman' },
      { id: 'r1', name: 'RedBot_1', team: 'red', role: 'rusher' },
      { id: 'r2', name: 'RedBot_2', team: 'red', role: 'flanker' },
      { id: 'r3', name: 'RedBot_3', team: 'red', role: 'marksman' },
      { id: 'r4', name: 'RedBot_4', team: 'red', role: 'rusher' },
    ];

    const blueSpawns = ARENA_SPAWN_POINTS.filter((s) => s.team === 'blue');
    const redSpawns = ARENA_SPAWN_POINTS.filter((s) => s.team === 'red');
    let bi = 1;
    let ri = 0;

    for (const spec of specs) {
      const sp = spec.team === 'blue' ? blueSpawns[bi++ % blueSpawns.length] : redSpawns[ri++ % redSpawns.length];
      const rig = this.buildRigForTeam(spec.team);
      const muzzleFlashSprite = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd268, transparent: true, opacity: 0 })
      );
      muzzleFlashSprite.visible = false;
      rig.muzzlePoint.add(muzzleFlashSprite);

      rig.root.position.set(sp.x, sp.y, sp.z);
      rig.root.rotation.y = sp.yaw;
      this.scene.add(rig.root);

      this.bots.push({
        id: spec.id,
        name: spec.name,
        team: spec.team,
        role: spec.role,
        rig,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        vx: 0,
        vz: 0,
        yaw: sp.yaw,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        koTimer: 0,
        hitFlashTimer: 0,
        gaitPhase: Math.random() * Math.PI * 2,
        fireCooldown: 0.4 + Math.random() * 0.6,
        telegraphTimer: 0,
        burstRemaining: 0,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeSwitchTimer: 1.5 + Math.random() * 1.5,
        waypointIndex: Math.floor(Math.random() * TACTICAL_WAYPOINTS[spec.role].length),
        stuckTimer: 0,
        lastCheckX: sp.x,
        lastCheckZ: sp.z,
        muzzleFlashSprite,
      });
    }
  }

  private rebuildBotRigs(): void {
    for (const bot of this.bots) {
      this.scene.remove(bot.rig.root);
      const rig = this.buildRigForTeam(bot.team);
      const muzzleFlashSprite = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd268, transparent: true, opacity: 0 })
      );
      muzzleFlashSprite.visible = false;
      rig.muzzlePoint.add(muzzleFlashSprite);
      rig.root.position.set(bot.x, bot.y, bot.z);
      rig.root.rotation.y = bot.yaw;
      rig.root.visible = bot.alive || bot.koTimer > 0;
      this.scene.add(rig.root);
      bot.rig = rig;
      bot.muzzleFlashSprite = muzzleFlashSprite;
    }
  }

  public setCharacterMode(mode: CharacterPresetMode): void {
    this.characterMode = mode;
    if (mode === 'priestess') {
      this.characterStatusMsg = 'Priestess ready';
    } else if (mode === 'soldier') {
      this.characterStatusMsg = 'Soldier ready';
    } else if (this.customTemplate) {
      this.characterStatusMsg = this.customTemplate.name;
    } else {
      this.characterStatusMsg = 'Upload .GLB / .ZIP';
    }
    this.rebuildBotRigs();
    this.emitHud();
  }

  public setCustomTeamTarget(target: CustomTeamTarget): void {
    this.customTeamTarget = target;
    if (this.characterMode === 'custom' && this.customTemplate) {
      this.rebuildBotRigs();
    }
    this.emitHud();
  }

  public async loadCustomModel(file: File): Promise<void> {
    this.characterLoading = true;
    this.characterStatusMsg = 'Loading model...';
    this.emitHud();
    try {
      const template = await loadCustomCharacterFile(file);
      this.customTemplate = template;
      this.characterMode = 'custom';
      this.characterStatusMsg = template.name;
      this.rebuildBotRigs();
    } catch (err) {
      this.characterStatusMsg = err instanceof Error ? err.message : 'Load failed';
    } finally {
      this.characterLoading = false;
      this.emitHud();
    }
  }

  private syncBodyState(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
  }

  public startMatch(): void {
    this.audio.unlock();
    this.blueScore = 0;
    this.redScore = 0;
    this.timeRemainingSec = MATCH_DURATION_SEC;
    this.outcome = 'draw';
    this.killFeed = [];
    this.pKills = 0;
    this.pDeaths = 0;
    this.matchEndBeat = 0;
    this.keys.clear();
    this.mouseFiring = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.jumpQueued = false;

    this.spawnPlayer(true);
    this.createBots();
    this.viewmodel.root.visible = true;
    this.syncBodyState('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'title' || this.phase === 'gameover') return;
    if (paused) {
      this.keys.clear();
      this.mouseFiring = false;
      this.touchFiring = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.syncBodyState('paused');
    } else {
      this.audio.unlock();
      this.syncBodyState('playing');
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.mouseFiring = false;
    this.touchFiring = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.viewmodel.root.visible = false;
    this.syncBodyState('title');
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  private disposeViewmodel(vm: WeaponViewmodel): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    vm.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materials.add(m));
        } else if (obj.material) {
          materials.add(obj.material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }

  public getCurrentWeaponId(): string {
    return this.currentWeapon.id;
  }

  public setWeapon(weaponId: string): void {
    const next = getWeaponById(weaponId);
    const changed = next.id !== this.currentWeapon.id;
    this.currentWeapon = next;
    this.mag = next.magSize;
    this.reserve = next.reserveStart;
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadStagePlayed = 0;
    this.fireCooldown = 0.08;
    this.spreadBloom = 0;
    this.recoilKick = 0;
    this.pAds = false;
    this.switchWeaponAnim = changed ? 1.0 : this.switchWeaponAnim;

    if (changed) {
      const prev = this.viewmodel;
      this.camera.remove(prev.root);
      this.disposeViewmodel(prev);

      this.viewmodel = buildWeaponViewmodel(next);
      this.viewmodel.root.position.set(0.24, -0.34, -0.34);
      this.viewmodel.root.visible = this.phase === 'playing' && this.pAlive;
      this.camera.add(this.viewmodel.root);
      this.audio.playReloadClick('in');
    }
    this.emitHud();
  }

  public cycleWeapon(step: number): void {
    const nextId = getNextWeaponId(this.currentWeapon.id, step);
    this.setWeapon(nextId);
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || !this.pAlive || this.reloading) return;
    if (this.mag >= this.currentWeapon.magSize || this.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = this.currentWeapon.reloadDurationSec;
    this.reloadStagePlayed = 1;
    this.audio.playReloadClick('out');
    this.emitHud();
  }

  public toggleAds(): void {
    if (this.phase !== 'playing' || !this.pAlive) return;
    this.pAds = !this.pAds;
    this.emitHud();
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing' || !this.pAlive) return;
    this.pCrouching = !this.pCrouching;
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || !this.pAlive) return;
    this.jumpQueued = true;
  }

  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, nx));
    this.touchMoveY = Math.max(-1, Math.min(1, ny));
  }

  public setTouchFire(active: boolean): void {
    this.audio.unlock();
    this.touchFiring = active;
  }

  public addLookDelta(dx: number, dy: number, isTouch = false): void {
    if (this.phase !== 'playing' || !this.pAlive) return;
    const sens = (isTouch ? 0.0044 : 0.0024) * (this.pAds ? 0.56 : 1);
    this.pYaw -= dx * sens;
    this.pPitch = Math.max(-1.28, Math.min(1.28, this.pPitch - dy * sens));
  }

  private spawnPlayer(initial = false): void {
    const enemyPositions = this.bots
      .filter((b) => b.team === 'red' && b.alive)
      .map((b) => ({ x: b.x, y: b.y, z: b.z }));
    const sp = initial
      ? ARENA_SPAWN_POINTS[0]
      : selectSafeSpawn('blue', enemyPositions, ARENA_SPAWN_POINTS);

    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pYaw = sp.yaw;
    this.pPitch = 0;
    this.pGrounded = true;
    this.pHp = this.pMaxHp;
    this.pGhostHp = this.pMaxHp;
    this.pAlive = true;
    this.pRespawnTimer = 0;
    this.pCrouching = false;
    this.pAds = false;
    this.pEyeY = PLAYER_EYE_STAND;
    this.mag = this.currentWeapon.magSize;
    this.reserve = this.currentWeapon.reserveStart;
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadStagePlayed = 0;
    this.spreadBloom = 0;
    this.recoilKick = 0;
    this.damageFlash = 0;
    this.viewmodel.root.visible = this.phase === 'playing';
  }

  private spawnBot(bot: BotActor): void {
    const enemyPositions: Array<{ x: number; y: number; z: number }> = [];
    if (bot.team === 'red' && this.pAlive) {
      enemyPositions.push({ x: this.px, y: this.py, z: this.pz });
    }
    for (const other of this.bots) {
      if (other.team !== bot.team && other.alive) {
        enemyPositions.push({ x: other.x, y: other.y, z: other.z });
      }
    }
    const sp = selectSafeSpawn(bot.team, enemyPositions, ARENA_SPAWN_POINTS);
    const jitterX = (Math.random() - 0.5) * 1.4;
    const jitterZ = (Math.random() - 0.5) * 1.4;
    const resolved = resolveActorCollisions(
      sp.x + jitterX,
      sp.y,
      sp.z + jitterZ,
      PLAYER_RADIUS,
      PLAYER_HEIGHT_STAND,
      this.boxes
    );
    bot.x = resolved.x;
    bot.y = sp.y;
    bot.z = resolved.z;
    bot.vx = 0;
    bot.vz = 0;
    bot.yaw = sp.yaw;
    bot.hp = bot.maxHp;
    bot.alive = true;
    bot.respawnTimer = 0;
    bot.koTimer = 0;
    bot.hitFlashTimer = 0;
    bot.telegraphTimer = 0;
    bot.burstRemaining = 0;
    bot.fireCooldown = 0.5 + Math.random() * 0.6;
    bot.rig.bodyPivot.rotation.set(0, 0, 0);
    bot.rig.bodyPivot.position.set(0, 0, 0);
    bot.rig.root.position.set(bot.x, bot.y, bot.z);
    bot.rig.root.rotation.y = bot.yaw;
    bot.rig.root.visible = true;
  }

  private pushKillFeed(killer: string, killerTeam: Team, victim: string, victimTeam: Team, headshot: boolean): void {
    this.killFeed.unshift({
      id: this.nextKillId++,
      killer,
      killerTeam,
      victim,
      victimTeam,
      headshot,
      timestamp: this.elapsedTime,
    });
    if (this.killFeed.length > 5) {
      this.killFeed.pop();
    }
    if (killerTeam === 'blue') this.blueScore++;
    else this.redScore++;

    const endCheck = evaluateMatchEnd(this.blueScore, this.redScore, this.timeRemainingSec, TARGET_KILLS);
    if (endCheck.ended && this.phase === 'playing' && this.matchEndBeat <= 0) {
      this.outcome = endCheck.outcome;
      this.matchEndBeat = 0.55;
    }
  }

  private firePlayerWeapon(): void {
    if (!this.pAlive || this.reloading || this.fireCooldown > 0) return;
    if (this.mag <= 0) {
      this.triggerReload();
      return;
    }

    const w = this.currentWeapon;
    this.mag--;
    this.fireCooldown = w.fireIntervalSec;
    this.muzzleFlashTimer = w.category === 'Shotgun' ? 0.068 : 0.048;
    this.viewmodel.setFlash(1.0);
    this.audio.playGunshot(true, 0, w.category);

    const speed = Math.hypot(this.pvx, this.pvz);
    const spread = computeWeaponSpreadForDef(w, this.pAds, speed, this.spreadBloom);
    const bloomStep = w.category === 'Shotgun' ? 0.016 : w.category === 'Sniper' ? 0.022 : w.category === 'SMG' ? 0.006 : 0.0085;
    this.spreadBloom = Math.min(0.065, this.spreadBloom + bloomStep);
    this.recoilKick = Math.min(1, this.recoilKick + (w.category === 'Shotgun' || w.category === 'Sniper' ? 0.68 : 0.34));

    // Upward recoil + jitter scaled by ADS
    this.pPitch = Math.min(
      1.28,
      this.pPitch + w.recoilPitchKick * (this.pAds ? 0.62 : 1.0)
    );
    this.pYaw += (Math.random() - 0.5) * w.recoilYawJitter * (this.pAds ? 0.48 : 1.0);
    this.trauma = Math.min(1, this.trauma + (w.category === 'Shotgun' || w.category === 'Sniper' ? 0.32 : 0.16));

    const origin = { x: this.px, y: this.py + this.pEyeY, z: this.pz };
    this.viewmodel.muzzleFlash.getWorldPosition(_vecB);

    let bestOutcome: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
    const pelletHits = new Map<BotActor, { dmg: number; headshot: boolean; endX: number; endY: number; endZ: number; dirX: number; dirZ: number }>();

    for (let p = 0; p < w.pellets; p++) {
      _euler.set(this.pPitch, this.pYaw, 0, 'YXZ');
      _vecA.set(0, 0, -1).applyEuler(_euler);
      _vecA.x += (Math.random() - 0.5) * spread * 2;
      _vecA.y += (Math.random() - 0.5) * spread * 2;
      _vecA.z += (Math.random() - 0.5) * spread * 2;
      _vecA.normalize();

      const dir = { x: _vecA.x, y: _vecA.y, z: _vecA.z };
      const wallHit = raycastAabbs(origin, dir, w.maxRange, this.boxes, false);
      let maxDist = wallHit ? wallHit.distance : w.maxRange;

      let hitBot: BotActor | null = null;
      let hitHead = false;

      for (const bot of this.bots) {
        if (bot.team !== 'red' || !bot.alive) continue;
        const hit = raycastActorHitbox(
          origin,
          dir,
          maxDist,
          { x: bot.x, y: bot.y, z: bot.z },
          PLAYER_RADIUS + 0.08,
          PLAYER_HEIGHT_STAND
        );
        if (hit && hit.distance < maxDist) {
          maxDist = hit.distance;
          hitBot = bot;
          hitHead = hit.headshot;
        }
      }

      const endX = origin.x + dir.x * maxDist;
      const endY = origin.y + dir.y * maxDist;
      const endZ = origin.z + dir.z * maxDist;

      this.spawnTracer(_vecB.x, _vecB.y, _vecB.z, endX, endY, endZ, hitHead ? 0xff9b40 : 0xffe49e);

      if (hitBot) {
        const dmg = computeWeaponDamage(w, maxDist, hitHead);
        const existing = pelletHits.get(hitBot);
        if (existing) {
          existing.dmg += dmg;
          existing.headshot = existing.headshot || hitHead;
        } else {
          pelletHits.set(hitBot, { dmg, headshot: hitHead, endX, endY, endZ, dirX: dir.x, dirZ: dir.z });
        }
      } else if (wallHit && p < 4) {
        this.spawnParticles(
          wallHit.point.x,
          wallHit.point.y,
          wallHit.point.z,
          wallHit.normal.x,
          wallHit.normal.y,
          wallHit.normal.z,
          w.pellets > 1 ? 2 : 5,
          0xd6cfc2,
          3.2,
          0.75
        );
      }
    }

    for (const [bot, info] of pelletHits) {
      if (!bot.alive) continue;
      bot.hp = Math.max(0, bot.hp - info.dmg);
      bot.hitFlashTimer = 0.065;
      this.spawnParticles(
        info.endX,
        info.endY,
        info.endZ,
        -info.dirX,
        0.35,
        -info.dirZ,
        info.headshot ? 10 : 6,
        info.headshot ? 0xffd166 : 0xf43f5e,
        4.2,
        0.9
      );

      if (bot.hp <= 0) {
        this.eliminateBot(bot, 'You', 'blue', info.headshot);
        this.pKills++;
        bestOutcome = 'kill';
      } else if (bestOutcome !== 'kill') {
        if (info.headshot) bestOutcome = 'headshot';
        else if (bestOutcome === 'none') bestOutcome = 'hit';
      }
    }

    if (bestOutcome === 'kill') {
      this.hitmarkerKind = 'kill';
      this.hitmarkerTimer = 0.24;
      this.hitstopTimer = 0.032;
      this.audio.playKillChime();
    } else if (bestOutcome === 'headshot') {
      this.hitmarkerKind = 'headshot';
      this.hitmarkerTimer = 0.14;
      this.audio.playHitmarker(true);
    } else if (bestOutcome === 'hit') {
      this.hitmarkerKind = 'hit';
      this.hitmarkerTimer = 0.14;
      this.audio.playHitmarker(false);
    }

    if (this.mag === 0 && this.reserve > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private eliminateBot(bot: BotActor, killerName: string, killerTeam: Team, headshot: boolean): void {
    bot.alive = false;
    bot.koTimer = 0.42;
    bot.respawnTimer = RESPAWN_DELAY_SEC;
    bot.muzzleFlashSprite.visible = false;
    this.pushKillFeed(killerName, killerTeam, bot.name, bot.team, headshot);
    this.emitHud();
  }

  private damagePlayer(amount: number, killerName: string): void {
    if (!this.pAlive || this.phase !== 'playing') return;
    this.pHp = Math.max(0, this.pHp - amount);
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.trauma = Math.min(1, this.trauma + 0.28);
    this.audio.playDamageThud();

    if (this.pHp <= 0) {
      this.pAlive = false;
      this.pDeaths++;
      this.pKillerName = killerName;
      this.pRespawnTimer = RESPAWN_DELAY_SEC;
      this.pAds = false;
      this.viewmodel.root.visible = false;
      this.pushKillFeed(killerName, 'red', 'You', 'blue', false);
    }
    this.emitHud();
  }

  private updatePlayer(dt: number): void {
    if (!this.pAlive) {
      this.pRespawnTimer -= dt;
      if (this.pRespawnTimer <= 0) {
        this.spawnPlayer(false);
      }
      return;
    }

    // Gather movement intent (keyboard + virtual joystick)
    let moveRight = this.touchMoveX;
    let moveForward = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const mag = Math.hypot(moveRight, moveForward);
    if (mag > 1) {
      moveRight /= mag;
      moveForward /= mag;
    }

    const baseSpeed = (this.pCrouching ? 4.0 : this.pAds ? 5.1 : 7.1) * this.currentWeapon.moveSpeedMult;
    const sinY = Math.sin(this.pYaw);
    const cosY = Math.cos(this.pYaw);
    const targetVx = (-sinY * moveForward + cosY * moveRight) * baseSpeed;
    const targetVz = (-cosY * moveForward - sinY * moveRight) * baseSpeed;

    this.pvx = dampValue(this.pvx, targetVx, this.pGrounded ? 14 : 4.5, dt);
    this.pvz = dampValue(this.pvz, targetVz, this.pGrounded ? 14 : 4.5, dt);

    // Jump
    if (this.jumpQueued && this.pGrounded) {
      this.pvy = JUMP_VELOCITY;
      this.pGrounded = false;
      this.pCrouching = false;
    }
    this.jumpQueued = false;

    // Gravity
    this.pvy -= GRAVITY * dt;
    this.py += this.pvy * dt;

    // Horizontal move & collide
    const height = this.pCrouching ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
    const res = resolveActorCollisions(
      this.px + this.pvx * dt,
      this.py,
      this.pz + this.pvz * dt,
      PLAYER_RADIUS,
      height,
      this.boxes
    );
    this.px = res.x;
    this.pz = res.z;

    if (this.py <= res.floorY) {
      this.py = res.floorY;
      this.pvy = 0;
      this.pGrounded = true;
    } else if (this.py > res.floorY + 0.05) {
      this.pGrounded = false;
    }

    // Footsteps & gait weapon bob synced to distance traveled
    const stepSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.pGrounded && stepSpeed > 0.6) {
      this.stepDistAccum += stepSpeed * dt;
      this.weaponBobPhase += stepSpeed * dt * 2.15;
      if (this.stepDistAccum > 2.35) {
        this.stepDistAccum = 0;
        const onConcrete = Math.abs(this.px) < 19 && Math.abs(this.pz) < 21;
        this.audio.playFootstep(onConcrete);
      }
    }

    // Smooth crouch eye height
    const targetEye = this.pCrouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND;
    this.pEyeY = dampValue(this.pEyeY, targetEye, 13, dt);

    // Reload state machine
    if (this.reloading) {
      this.reloadTimer -= dt;
      const dur = this.currentWeapon.reloadDurationSec;
      const frac = 1 - this.reloadTimer / dur;
      if (this.reloadStagePlayed === 1 && frac > 0.36) {
        this.reloadStagePlayed = 2;
        this.audio.playReloadClick('in');
      } else if (this.reloadStagePlayed === 2 && frac > 0.74) {
        this.reloadStagePlayed = 3;
        this.audio.playReloadClick('rack');
      }
      if (this.reloadTimer <= 0) {
        const resReload = computeReloadTransfer(this.mag, this.reserve, this.currentWeapon.magSize);
        this.mag = resReload.mag;
        this.reserve = resReload.reserve;
        this.reloading = false;
        this.reloadTimer = 0;
        this.emitHud();
      }
    }

    // Continuous fire
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if ((this.mouseFiring || this.touchFiring) && !this.reloading) {
      this.firePlayerWeapon();
    }

    // Decay bloom, recoil, hitmarker, damage vignette & ghost HP bar
    this.spreadBloom = dampValue(this.spreadBloom, 0, 8.5, dt);
    this.recoilKick = dampValue(this.recoilKick, 0, 12, dt);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.viewmodel.setFlash(0);
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarkerKind = 'none';
    }
    this.damageFlash = dampValue(this.damageFlash, 0, 5.5, dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    if (this.pGhostHp > this.pHp) {
      this.pGhostHp = dampValue(this.pGhostHp, this.pHp, 3.8, dt);
    } else {
      this.pGhostHp = this.pHp;
    }

    // Sync camera with trauma shake & ADS FOV
    const shake = this.trauma * this.trauma;
    const shakePitch = (Math.random() - 0.5) * 0.028 * shake;
    const shakeYaw = (Math.random() - 0.5) * 0.028 * shake;
    this.camera.position.set(this.px, this.py + this.pEyeY, this.pz);
    _euler.set(this.pPitch + shakePitch, this.pYaw + shakeYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    const targetFov = this.pAds ? this.currentWeapon.adsFov : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = dampValue(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Sync weapon viewmodel ADS, bob, recoil, reload dip & switch animation
    this.switchWeaponAnim = Math.max(0, this.switchWeaponAnim - dt * 4.5);
    const bobX = this.pGrounded ? Math.cos(this.weaponBobPhase) * 0.008 * (this.pAds ? 0.25 : 1) : 0;
    const bobY = this.pGrounded ? Math.abs(Math.sin(this.weaponBobPhase)) * 0.009 * (this.pAds ? 0.25 : 1) : 0;
    const reloadDip = this.reloading
      ? Math.sin((1 - this.reloadTimer / this.currentWeapon.reloadDurationSec) * Math.PI)
      : 0;
    const switchDip = this.switchWeaponAnim * 0.16;
    const adsHide = this.pAds && this.currentWeapon.category === 'Sniper';
    this.viewmodel.root.visible = this.phase === 'playing' && this.pAlive && !adsHide;
    const targetWx = (this.pAds ? 0.0 : 0.23) + bobX;
    const targetWy = (this.pAds ? -0.105 : -0.22) - bobY - reloadDip * 0.16 - switchDip;
    const targetWz = (this.pAds ? -0.22 : -0.34) + this.recoilKick * 0.075;

    this.viewmodel.root.position.x = dampValue(this.viewmodel.root.position.x, targetWx, 16, dt);
    this.viewmodel.root.position.y = dampValue(this.viewmodel.root.position.y, targetWy, 16, dt);
    this.viewmodel.root.position.z = dampValue(this.viewmodel.root.position.z, targetWz, 18, dt);
    this.viewmodel.root.rotation.x = dampValue(
      this.viewmodel.root.rotation.x,
      this.recoilKick * 0.09 - reloadDip * 0.45 - switchDip * 1.4,
      16,
      dt
    );
    this.viewmodel.root.rotation.z = dampValue(this.viewmodel.root.rotation.z, reloadDip * 0.35, 14, dt);
  }

  private updateBots(dt: number, passiveTitlePatrol: boolean): void {
    for (const bot of this.bots) {
      // Hit flash recovery
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        const em = bot.hitFlashTimer > 0 ? 0xffffff : 0x000000;
        const ei = bot.hitFlashTimer > 0 ? 0.55 : 0;
        for (const m of bot.rig.flashMeshes) {
          m.emissive.setHex(em);
          m.emissiveIntensity = ei;
        }
      }

      if (!bot.alive) {
        if (bot.koTimer > 0) {
          bot.koTimer -= dt;
          const t = 1 - Math.max(0, bot.koTimer / 0.42);
          bot.rig.bodyPivot.rotation.x = -t * (Math.PI * 0.48);
          bot.rig.bodyPivot.position.y = -t * 0.25;
          if (bot.koTimer <= 0) {
            bot.rig.root.visible = false;
          }
        }
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          this.spawnBot(bot);
        }
        continue;
      }

      if (bot.rig.mixer) {
        bot.rig.mixer.update(dt);
      }

      // Fade bot muzzle flash
      const mMat = bot.muzzleFlashSprite.material as THREE.MeshBasicMaterial;
      if (mMat.opacity > 0.02) {
        mMat.opacity = Math.max(0, mMat.opacity - dt * 16);
        bot.muzzleFlashSprite.visible = mMat.opacity > 0.02;
      }

      // Find nearest visible enemy target
      let targetX = 0;
      let targetY = 0;
      let targetZ = 0;
      let targetDist = Infinity;
      let targetBot: BotActor | null = null;
      let targetIsPlayer = false;

      if (!passiveTitlePatrol) {
        const botEye = { x: bot.x, y: bot.y + 1.48, z: bot.z };
        if (bot.team === 'red' && this.pAlive) {
          const d = Math.hypot(this.px - bot.x, this.pz - bot.z);
          if (d < 46 && hasLineOfSight(botEye, { x: this.px, y: this.py + 1.25, z: this.pz }, this.boxes)) {
            targetDist = d;
            targetX = this.px;
            targetY = this.py + 1.15;
            targetZ = this.pz;
            targetIsPlayer = true;
          }
        }
        for (const other of this.bots) {
          if (other.team === bot.team || !other.alive) continue;
          const d = Math.hypot(other.x - bot.x, other.z - bot.z);
          if (d < targetDist && d < 46 && hasLineOfSight(botEye, { x: other.x, y: other.y + 1.25, z: other.z }, this.boxes)) {
            targetDist = d;
            targetX = other.x;
            targetY = other.y + 1.15;
            targetZ = other.z;
            targetBot = other;
            targetIsPlayer = false;
          }
        }
      }

      const roleSpeed = bot.role === 'rusher' ? 4.8 : bot.role === 'flanker' ? 5.2 : 3.9;
      let moveX = 0;
      let moveZ = 0;

      if (targetDist < Infinity) {
        // Face target smoothly
        const desiredYaw = Math.atan2(-(targetX - bot.x), -(targetZ - bot.z));
        let diff = desiredYaw - bot.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bot.yaw += diff * Math.min(1, dt * 8.5);

        // Tactical movement policy per role
        const dx = (targetX - bot.x) / Math.max(0.01, targetDist);
        const dz = (targetZ - bot.z) / Math.max(0.01, targetDist);
        const perpX = -dz * bot.strafeDir;
        const perpZ = dx * bot.strafeDir;

        bot.strafeSwitchTimer -= dt;
        if (bot.strafeSwitchTimer <= 0) {
          bot.strafeDir *= -1;
          bot.strafeSwitchTimer = 1.2 + Math.random() * 1.6;
        }

        if (bot.role === 'rusher') {
          const advance = targetDist > 8 ? 0.8 : targetDist < 4 ? -0.4 : 0;
          moveX = dx * advance + perpX * 0.65;
          moveZ = dz * advance + perpZ * 0.65;
        } else if (bot.role === 'flanker') {
          moveX = perpX * 0.95 + (targetDist > 16 ? dx * 0.45 : -dx * 0.25);
          moveZ = perpZ * 0.95 + (targetDist > 16 ? dz * 0.45 : -dz * 0.25);
        } else {
          // marksman keeps distance & strafes slightly
          const back = targetDist < 15 ? -0.6 : targetDist > 26 ? 0.35 : 0;
          moveX = dx * back + perpX * 0.45;
          moveZ = dz * back + perpZ * 0.45;
        }

        // Visible telegraph + fair firing cadence
        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0 && Math.abs(diff) < 0.35) {
          if (bot.burstRemaining <= 0) {
            bot.telegraphTimer = 0.28;
            bot.burstRemaining = bot.role === 'marksman' ? 2 : 3;
            mMat.opacity = 0.35;
            bot.muzzleFlashSprite.visible = true;
          }
          if (bot.telegraphTimer > 0) {
            bot.telegraphTimer -= dt;
          } else {
            bot.burstRemaining--;
            bot.fireCooldown = bot.burstRemaining > 0 ? 0.16 : 0.78 + Math.random() * 0.55;
            this.fireBotShot(bot, targetX, targetY, targetZ, targetDist, targetBot, targetIsPlayer);
          }
        }
      } else {
        // Patrol waypoints matching role lane
        const wps = TACTICAL_WAYPOINTS[bot.role];
        const wp = wps[bot.waypointIndex % wps.length];
        const dx = wp.x - bot.x;
        const dz = wp.z - bot.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2) {
          bot.waypointIndex = (bot.waypointIndex + 1 + Math.floor(Math.random() * 2)) % wps.length;
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
          const desiredYaw = Math.atan2(-moveX, -moveZ);
          let diff = desiredYaw - bot.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          bot.yaw += diff * Math.min(1, dt * 5.2);
        }
      }

      // Unstick detection
      bot.stuckTimer += dt;
      if (bot.stuckTimer > 1.2) {
        if (Math.hypot(bot.x - bot.lastCheckX, bot.z - bot.lastCheckZ) < 0.6 && targetDist === Infinity) {
          const wps = TACTICAL_WAYPOINTS[bot.role];
          bot.waypointIndex = (bot.waypointIndex + 1) % wps.length;
        }
        bot.lastCheckX = bot.x;
        bot.lastCheckZ = bot.z;
        bot.stuckTimer = 0;
      }

      const len = Math.hypot(moveX, moveZ);
      if (len > 0.01) {
        moveX = (moveX / len) * roleSpeed;
        moveZ = (moveZ / len) * roleSpeed;
      }
      bot.vx = dampValue(bot.vx, moveX, 9, dt);
      bot.vz = dampValue(bot.vz, moveZ, 9, dt);

      const col = resolveActorCollisions(
        bot.x + bot.vx * dt,
        bot.y,
        bot.z + bot.vz * dt,
        PLAYER_RADIUS,
        PLAYER_HEIGHT_STAND,
        this.boxes
      );
      bot.x = col.x;
      bot.z = col.z;
      bot.y = 0;

      // Update mesh transform & procedural gait / ponytail swing
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;

      const speed = Math.hypot(bot.vx, bot.vz);
      if (speed > 0.4) {
        bot.gaitPhase += speed * dt * 2.1;
        const swing = Math.sin(bot.gaitPhase) * 0.55;
        if (bot.rig.leftLeg) bot.rig.leftLeg.rotation.x = swing;
        if (bot.rig.rightLeg) bot.rig.rightLeg.rotation.x = -swing;
        if (bot.rig.leftArm) bot.rig.leftArm.rotation.x = -swing * 0.55;
        if (bot.rig.ponytail) {
          bot.rig.ponytail.rotation.x = 0.28 + Math.min(0.45, speed * 0.07) + Math.abs(Math.sin(bot.gaitPhase)) * 0.14;
          bot.rig.ponytail.rotation.z = Math.cos(bot.gaitPhase * 0.8) * 0.18;
        }
      } else {
        if (bot.rig.leftLeg) bot.rig.leftLeg.rotation.x = dampValue(bot.rig.leftLeg.rotation.x, 0, 10, dt);
        if (bot.rig.rightLeg) bot.rig.rightLeg.rotation.x = dampValue(bot.rig.rightLeg.rotation.x, 0, 10, dt);
        if (bot.rig.leftArm) bot.rig.leftArm.rotation.x = dampValue(bot.rig.leftArm.rotation.x, 0, 10, dt);
        if (bot.rig.ponytail) {
          bot.rig.ponytail.rotation.x = dampValue(bot.rig.ponytail.rotation.x, 0.1 + Math.sin(this.elapsedTime * 2.2) * 0.04, 6, dt);
          bot.rig.ponytail.rotation.z = Math.sin(this.elapsedTime * 1.4) * 0.05;
        }
      }
    }
  }

  private fireBotShot(
    bot: BotActor,
    tx: number,
    ty: number,
    tz: number,
    dist: number,
    targetBot: BotActor | null,
    targetIsPlayer: boolean
  ): void {
    bot.rig.muzzlePoint.getWorldPosition(_vecC);
    const mMat = bot.muzzleFlashSprite.material as THREE.MeshBasicMaterial;
    mMat.opacity = 0.95;
    bot.muzzleFlashSprite.visible = true;

    const pDist = Math.hypot(bot.x - this.px, bot.z - this.pz);
    this.audio.playGunshot(false, pDist);

    const inaccuracy = (bot.role === 'marksman' ? 0.055 : 0.085) * Math.min(1.6, 0.65 + dist / 35);
    const dx = tx - _vecC.x + (Math.random() - 0.5) * dist * inaccuracy;
    const dy = ty - _vecC.y + (Math.random() - 0.5) * dist * inaccuracy * 0.65;
    const dz = tz - _vecC.z + (Math.random() - 0.5) * dist * inaccuracy;
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const dir = { x: dx / dLen, y: dy / dLen, z: dz / dLen };

    this.spawnTracer(
      _vecC.x,
      _vecC.y,
      _vecC.z,
      _vecC.x + dir.x * Math.min(dist, 36),
      _vecC.y + dir.y * Math.min(dist, 36),
      _vecC.z + dir.z * Math.min(dist, 36),
      bot.team === 'blue' ? 0x7dd3fc : 0xfda4af
    );

    const hitChance = bot.role === 'marksman' ? 0.34 : bot.role === 'flanker' ? 0.25 : 0.28;
    const scaledChance = hitChance * Math.max(0.35, 1 - dist / 65);
    if (Math.random() > scaledChance) return;

    if (targetIsPlayer) {
      this.damagePlayer(9 + Math.floor(Math.random() * 6), bot.name);
    } else if (targetBot && targetBot.alive) {
      const dmg = 16 + Math.floor(Math.random() * 8);
      targetBot.hp = Math.max(0, targetBot.hp - dmg);
      targetBot.hitFlashTimer = 0.06;
      if (targetBot.hp <= 0) {
        this.eliminateBot(targetBot, bot.name, bot.team, Math.random() < 0.22);
      }
    }
  }

  private updateEffects(dt: number): void {
    // Particles
    let dirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (p.life / p.maxLife);
      _scale.set(s, s, s);
      _quat.identity();
      _vecA.set(p.x, p.y, p.z);
      _mat4.compose(_vecA, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Tracers
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.line.visible = false;
        t.mat.opacity = 0;
      } else {
        t.mat.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    // Gentle foliage sway in the breeze
    const sway = Math.sin(this.elapsedTime * 1.15) * 0.014;
    for (let i = 0; i < this.arena.swayFoliage.length; i++) {
      this.arena.swayFoliage[i].rotation.z = sway * (i % 2 === 0 ? 1 : -0.75);
    }
  }

  private updateTitleCamera(): void {
    const angle = 0.72 + this.elapsedTime * 0.14;
    const radius = 35;
    this.camera.position.set(
      Math.cos(angle) * radius,
      12.5 + Math.sin(angle * 0.65) * 1.4,
      Math.sin(angle) * radius
    );
    this.camera.lookAt(0, 2.0, 0);
    if (this.camera.fov !== 56) {
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
    }
  }

  private emitMinimapAndLabels(): void {
    const units: MinimapUnit[] = [
      { x: this.px, z: this.pz, yaw: this.pYaw, team: 'blue', isPlayer: true, alive: this.pAlive },
    ];
    for (const b of this.bots) {
      units.push({ x: b.x, z: b.z, yaw: b.yaw, team: b.team, isPlayer: false, alive: b.alive });
    }
    this.callbacks.onMinimapUpdate(units, this.pYaw);

    const labels: WorldLabelData[] = [];
    const camPos = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z };
    const halfW = this.bounds.width * 0.5;
    const halfH = this.bounds.height * 0.5;

    for (const b of this.bots) {
      if (!b.alive) {
        labels.push({ id: b.id, name: b.name, team: b.team, x: 0, y: 0, hpRatio: 0, distance: 999, visible: false });
        continue;
      }
      const dist = Math.hypot(b.x - camPos.x, b.z - camPos.z);
      if (dist > 44 || dist < 1.2) {
        labels.push({ id: b.id, name: b.name, team: b.team, x: 0, y: 0, hpRatio: b.hp / b.maxHp, distance: dist, visible: false });
        continue;
      }
      _vecA.set(b.x, b.y + 1.98, b.z).project(this.camera);
      const inFront = _vecA.z >= -1 && _vecA.z <= 1;
      const sx = (_vecA.x * 0.5 + 0.5) * this.bounds.width;
      const sy = (-_vecA.y * 0.5 + 0.5) * this.bounds.height;
      const onScreen = inFront && sx > -40 && sx < this.bounds.width + 40 && sy > -40 && sy < this.bounds.height + 40;
      const los = onScreen && (b.team === 'blue' || hasLineOfSight(camPos, { x: b.x, y: b.y + 1.5, z: b.z }, this.boxes));
      labels.push({
        id: b.id,
        name: b.name,
        team: b.team,
        x: Math.round(sx),
        y: Math.round(sy),
        hpRatio: b.hp / b.maxHp,
        distance: dist,
        visible: Boolean(los && Math.abs(sx - halfW) <= halfW + 40 && Math.abs(sy - halfH) <= halfH + 40),
      });
    }
    this.callbacks.onWorldLabelsUpdate(labels);
  }

  private emitHud(): void {
    const speed = Math.hypot(this.pvx, this.pvz);
    const spreadRad = computeWeaponSpreadForDef(this.currentWeapon, this.pAds, speed, this.spreadBloom);
    const spreadPx = Math.max(4, Math.min(42, Math.round(spreadRad * 460)));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetKills: TARGET_KILLS,
      timeRemainingSec: this.timeRemainingSec,
      kills: this.pKills,
      deaths: this.pDeaths,
      hp: Math.round(this.pHp),
      maxHp: this.pMaxHp,
      ghostHp: Math.round(this.pGhostHp),
      ammoMag: this.mag,
      ammoReserve: this.reserve,
      magSize: this.currentWeapon.magSize,
      weaponId: this.currentWeapon.id,
      weaponName: this.currentWeapon.name,
      weaponCategory: this.currentWeapon.category,
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / this.currentWeapon.reloadDurationSec))
        : 0,
      ads: this.pAds,
      crouching: this.pCrouching,
      alive: this.pAlive,
      respawnTimer: Math.max(0, Math.ceil(this.pRespawnTimer)),
      killerName: this.pKillerName,
      spreadPx,
      hitmarkerKind: this.hitmarkerKind,
      damageFlash: this.damageFlash,
      muted: this.audio.isMuted(),
      outcome: this.outcome,
      killFeed: [...this.killFeed],
      pointerLocked: this.pointerLocked,
      characterMode: this.characterMode,
      customModelName: this.customTemplate?.name || null,
      customTeamTarget: this.customTeamTarget,
      characterStatusMsg: this.characterStatusMsg,
      characterLoading: this.characterLoading,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    if (this.phase === 'title') {
      this.updateTitleCamera();
      this.updateBots(dt, true);
      this.updateEffects(dt);
    } else if (this.phase === 'playing') {
      if (this.matchEndBeat > 0) {
        this.matchEndBeat -= dt;
        this.updateEffects(dt);
        if (this.matchEndBeat <= 0) {
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.viewmodel.root.visible = false;
          this.audio.playMatchEnd(this.outcome === 'victory');
          this.syncBodyState('gameover');
          this.emitHud();
        }
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.updateEffects(dt * 0.25);
      } else {
        this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
        if (this.timeRemainingSec <= 0) {
          const endCheck = evaluateMatchEnd(this.blueScore, this.redScore, 0, TARGET_KILLS);
          this.outcome = endCheck.outcome;
          this.matchEndBeat = 0.4;
        }
        this.updatePlayer(dt);
        this.updateBots(dt, false);
        this.updateEffects(dt);
      }

      this.emitMinimapAndLabels();
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.09) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateSize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.bounds = { width: w, height: h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startMatch();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.setPaused(true);
      else if (this.phase === 'paused') this.setPaused(false);
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    this.keys.add(e.code);
    if (!e.repeat) {
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'KeyR') this.triggerReload();
      if (e.code === 'KeyC') this.toggleCrouch();
      if (e.code === 'KeyQ') this.cycleWeapon(-1);
      if (e.code === 'KeyE') this.cycleWeapon(1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseFiring = false;
    this.touchFiring = false;
    this.mouseDragging = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || !this.pAlive) return;
    if (this.pointerLocked) {
      // Ignore synthetic/browser pointer-lock transition spikes that snap camera straight up/down
      if (Math.abs(e.movementX) > 120 || Math.abs(e.movementY) > 120) return;
      const dx = Math.max(-48, Math.min(48, e.movementX));
      const dy = Math.max(-48, Math.min(48, e.movementY));
      this.addLookDelta(dx, dy, false);
    } else if (this.mouseDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (Math.abs(dx) > 140 || Math.abs(dy) > 140) return;
      this.addLookDelta(dx, dy, false);
    }
  };

  private handleCanvasMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.pAds = true;
      this.emitHud();
      return;
    }
    if (e.button === 0) {
      this.mouseFiring = true;
      this.mouseDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.firePlayerWeapon();
      // Gently attempt pointer lock only if supported & not already locked
      if (!this.pointerLocked && this.renderer.domElement.requestPointerLock) {
        try {
          const maybePromise = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // Safe fallback to click-drag look in iframes
        }
      }
    }
  };

  private handleWindowMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.pAds = false;
      this.emitHud();
      return;
    }
    if (e.button === 0) {
      this.mouseFiring = false;
      this.mouseDragging = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('visibilitychange', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mousedown', this.handleCanvasMouseDown);
    window.addEventListener('mouseup', this.handleWindowMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('visibilitychange', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMove);
    canvas.removeEventListener('mousedown', this.handleCanvasMouseDown);
    window.removeEventListener('mouseup', this.handleWindowMouseUp);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.disposeViewmodel(this.viewmodel);
    this.arena.dispose();
    this.textures.disposeAll();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

/** Draw real arena collider layout + player & bot markers onto the corner minimap canvas. */
export function drawArenaMinimap(
  canvas: HTMLCanvasElement,
  boxes: readonly AabbBox[],
  units: readonly MinimapUnit[]
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Outer grass perimeter base
  ctx.fillStyle = '#253328';
  ctx.fillRect(0, 0, w, h);

  const mapX = (wx: number) => ((wx + ARENA_HALF_W) / (ARENA_HALF_W * 2)) * (w - 8) + 4;
  const mapZ = (wz: number) => ((wz + ARENA_HALF_L) / (ARENA_HALF_L * 2)) * (h - 8) + 4;

  // Concrete pad
  ctx.fillStyle = '#333f48';
  ctx.fillRect(mapX(-ARENA_HALF_W), mapZ(-ARENA_HALF_L), w - 8, h - 8);

  // Arena structures
  for (const b of boxes) {
    if (b.kind === 'fence') continue;
    const x1 = mapX(b.minX);
    const z1 = mapZ(b.minZ);
    const bw = Math.max(2, mapX(b.maxX) - x1);
    const bh = Math.max(2, mapZ(b.maxZ) - z1);
    ctx.fillStyle =
      b.kind === 'wall'
        ? '#9aa5b1'
        : b.kind === 'container'
          ? b.color || '#3b82f6'
          : b.kind === 'crate'
            ? '#b08952'
            : '#64748b';
    ctx.fillRect(x1, z1, bw, bh);
  }

  // Bots
  for (const u of units) {
    if (u.isPlayer || !u.alive) continue;
    const ux = mapX(u.x);
    const uz = mapZ(u.z);
    ctx.fillStyle = u.team === 'blue' ? '#38bdf8' : '#fb7185';
    ctx.beginPath();
    ctx.arc(ux, uz, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player arrow & subtle FOV cone
  const player = units.find((u) => u.isPlayer);
  if (player && player.alive) {
    const px = mapX(player.x);
    const pz = mapZ(player.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-player.yaw);

    // FOV wedge facing up (-Z)
    ctx.fillStyle = 'rgba(252, 211, 77, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-9, -15);
    ctx.lineTo(9, -15);
    ctx.closePath();
    ctx.fill();

    // Directional marker
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 3.5);
    ctx.lineTo(0, 1.5);
    ctx.lineTo(-3.8, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
