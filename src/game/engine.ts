import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ProceduralAudio } from './audio';
import {
  buildAirdropModel,
  buildArenaMap,
  buildArmoredJeepModel,
  buildSurvivorModel,
  buildZombieModel,
  BuiltArena,
  JeepRig,
  SurvivorRig,
  ZombieRig,
} from './models';
import {
  applyShieldedDamage,
  buildWavePlan,
  computeDamage,
  computeEffectiveFireRate,
  computePlayerMaxHp,
  computePlayerSpeedMultiplier,
  computeUpgradeCost,
  computeVehicleRamDamage,
  computeZombieReward,
  getRankForXp,
  mergePlayerProgress,
  resolveCircleWorldCollision,
  resolveMovementInput,
} from './rules';
import {
  ARENA_HALF_SIZE,
  BuffKind,
  FloatingDamagePopup,
  GameMode,
  GameSettings,
  GameState,
  GraphicsQuality,
  HudBanner,
  HudSnapshot,
  MapId,
  MAPS,
  PlayerProgress,
  RadarEntity,
  RunSummary,
  TIME_ATTACK_SECONDS,
  UpgradeLevels,
  WEAPON_ORDER,
  WeaponId,
  WeaponRuntimeState,
  WEAPONS,
  ZombieKind,
} from './types';

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();

const PROGRESS_KEY = 'ivanda_progress_v1';
const SETTINGS_KEY = 'ivanda_settings_v1';

interface ZombieEntity {
  id: number;
  kind: ZombieKind;
  rig: ZombieRig;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  attackCooldown: number;
  hitFlashTimer: number;
  walkPhase: number;
  flankSign: number;
  telegraphTimer: number;
  telegraphActive: boolean;
  dead: boolean;
  koTimer: number;
  knockVx: number;
  knockVz: number;
}

interface GrenadeEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
}

interface AirdropEntity {
  root: THREE.Group;
  parachute: THREE.Group;
  beacon: THREE.Mesh;
  pos: THREE.Vector3;
  landed: boolean;
  collected: boolean;
  life: number;
}

interface TracerEntity {
  line: THREE.Line;
  life: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

export type ShopAction =
  | { type: 'weapon'; weaponId: WeaponId }
  | { type: 'ammo'; weaponId: WeaponId }
  | { type: 'grenade' }
  | { type: 'medkit' }
  | { type: 'shield' }
  | { type: 'upgrade'; key: keyof UpgradeLevels };

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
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

export function loadSavedProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        totalXp: Number(p.totalXp) || 0,
        bestScore: Number(p.bestScore) || 0,
        totalKills: Number(p.totalKills) || 0,
        highestWave: Number(p.highestWave) || 0,
      };
    }
  } catch {
    // ignore storage failures
  }
  return { totalXp: 0, bestScore: 0, totalKills: 0, highestWave: 0 };
}

export function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return {
        quality: s.quality === 'low' || s.quality === 'medium' || s.quality === 'high' ? s.quality : 'high',
        sensitivity: typeof s.sensitivity === 'number' ? Math.max(0.4, Math.min(2.2, s.sensitivity)) : 1.0,
        muted: Boolean(s.muted),
        musicVolume: typeof s.musicVolume === 'number' ? s.musicVolume : 0.45,
        sfxVolume: typeof s.sfxVolume === 'number' ? s.sfxVolume : 0.78,
        touchControls:
          s.touchControls === 'auto' || s.touchControls === 'on' || s.touchControls === 'off'
            ? s.touchControls
            : 'auto',
      };
    }
  } catch {
    // ignore
  }
  return {
    quality: 'high',
    sensitivity: 1.0,
    muted: false,
    musicVolume: 0.45,
    sfxVolume: 0.78,
    touchControls: 'auto',
  };
}

export class IvandaGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onProgressUpdate: (p: PlayerProgress) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private resizeObserver: ResizeObserver | null = null;

  public audio: ProceduralAudio;
  private settings: GameSettings;
  private progress: PlayerProgress;

  private arena: BuiltArena | null = null;
  private survivor: SurvivorRig;
  private jeep: JeepRig;

  // Ambient floating dust/ash points
  private dustPoints: THREE.Points | null = null;

  // Pooled combat particle InstancedMesh
  private readonly MAX_PARTICLES = 240;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Game state
  private state: GameState = 'title';
  private mapId: MapId = 'city';
  private mode: GameMode = 'survival';
  private shopOpen = false;
  private pointerLocked = false;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 2);
  private playerVy = 0;
  private playerYaw = 0; // 0 looks toward -Z
  private cameraPitch = 0.14;
  private hp = 100;
  private maxHp = 100;
  private shield = 50;
  private readonly maxShield = 100;
  private coins = 120;
  private score = 0;
  private kills = 0;
  private headshots = 0;
  private streak = 0;
  private coinsEarnedRun = 0;
  private runElapsedSec = 0;
  private walkDistance = 0;
  private squashY = 1;
  private coyoteTimer = 0;

  // Dodge roll
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDir = new THREE.Vector3();

  // Weapons & inventory
  private activeWeapon: WeaponId = 'rifle';
  private weapons: Record<WeaponId, WeaponRuntimeState> = this.createInitialWeapons();
  private fireCooldown = 0;
  private reloadTimer = 0;
  private recoilOffset = 0;
  private muzzleFlashTimer = 0;
  private grenades = 3;
  private medkits = 2;
  private upgrades: UpgradeLevels = { damage: 0, maxHp: 0, speed: 0 };
  private activeBuff: { kind: BuffKind; label: string; remainingSec: number } | null = null;

  // Vehicle state
  private inVehicle = false;
  private jeepPos = new THREE.Vector3(-4.2, 0, -2.6);
  private jeepYaw = 0.58;
  private jeepSpeed = 0;
  private jeepSteerAngle = 0;
  private vehicleHp = 400;
  private readonly vehicleMaxHp = 400;

  // Waves / Entities
  private wave = 1;
  private waveQueue: ZombieKind[] = [];
  private spawnTimer = 0;
  private waveRestTimer = 0;
  private timeRemainingSec: number | null = null;
  private airdropTimer = 26;
  private nextEntityId = 1;
  private zombies: ZombieEntity[] = [];
  private grenadeEntities: GrenadeEntity[] = [];
  private airdrops: AirdropEntity[] = [];
  private tracers: TracerEntity[] = [];

  // Juice & Feedback
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private damageFlash = 0;
  private hitMarker: 'none' | 'body' | 'head' = 'none';
  private hitMarkerTimer = 0;
  private menuOrbitAngle = -0.38;
  private popups: Array<FloatingDamagePopup & { ttl: number }> = [];
  private nextPopupId = 1;
  private banner: (HudBanner & { ttl: number }) | null = null;
  private nextBannerId = 1;
  private summary: RunSummary | null = null;
  private defeatBeatTimer = 0;
  private pendingDefeatReason: string | null = null;

  // Input tracking
  private heldKeys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private isDragAiming = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Multi-touch mobile landscape inputs
  private touchMoveForward = 0;
  private touchMoveRight = 0;
  private touchSprinting = false;
  private touchFiring = false;
  private touchAds = false;
  private touchHandbrake = false;

  // Loop handles
  private destroyed = false;
  private frameId = 0;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    progress: PlayerProgress,
    onHudUpdate: (snap: HudSnapshot) => void,
    onProgressUpdate: (p: PlayerProgress) => void,
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.progress = { ...progress };
    this.onHudUpdate = onHudUpdate;
    this.onProgressUpdate = onProgressUpdate;
    this.audio = new ProceduralAudio();
    this.audio.setMuted(settings.muted);
    this.audio.setVolumes(settings.musicVolume, settings.sfxVolume);

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'ivanda-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory Studio Environment Reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.15, 240);
    this.renderer.setSize(width, height, false);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x4b6587, 0x1f242c, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffc88a, 1.9);
    this.keyLight.position.set(28, 42, 22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 120;
    const d = 38;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7ca7e8, 0.55);
    this.rimLight.position.set(-28, 18, -28);
    this.scene.add(this.rimLight);

    // Hero Survivor & Armored Military Jeep
    this.survivor = buildSurvivorModel();
    this.survivor.root.position.copy(this.playerPos);
    this.scene.add(this.survivor.root);

    this.jeep = buildArmoredJeepModel();
    this.jeep.root.position.copy(this.jeepPos);
    this.jeep.root.rotation.y = this.jeepYaw;
    this.scene.add(this.jeep.root);

    // Pooled combat particle InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.001,
        life: 0,
        maxLife: 1,
        gravity: 9.8,
        r: 1,
        g: 1,
        b: 1,
      });
      _mat4.makeTranslation(0, -100, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.applyGraphicsQuality(this.settings.quality);
    this.loadMap(this.mapId);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    document.body.dataset.state = 'title';
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  private createInitialWeapons(): Record<WeaponId, WeaponRuntimeState> {
    return {
      pistol: { id: 'pistol', unlocked: true, ammo: 15, reserve: 90 },
      rifle: { id: 'rifle', unlocked: true, ammo: 30, reserve: 150 },
      shotgun: { id: 'shotgun', unlocked: false, ammo: 8, reserve: 24 },
      sniper: { id: 'sniper', unlocked: false, ammo: 5, reserve: 15 },
    };
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.settings.quality = quality;
    const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr),
    );
    const shadowEnabled = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.enabled = shadowEnabled;
    this.keyLight.castShadow = shadowEnabled;
    const smSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
    if (this.keyLight.shadow.mapSize.width !== smSize) {
      this.keyLight.shadow.mapSize.set(smSize, smSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }
    this.rebuildDustParticles();
  }

  public updateSettings(next: GameSettings): void {
    const qualityChanged = next.quality !== this.settings.quality;
    this.settings = { ...next };
    this.audio.setMuted(next.muted);
    this.audio.setVolumes(next.musicVolume, next.sfxVolume);
    if (qualityChanged) {
      this.applyGraphicsQuality(next.quality);
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  private rebuildDustParticles(): void {
    if (this.dustPoints) {
      this.scene.remove(this.dustPoints);
      this.dustPoints.geometry.dispose();
      (this.dustPoints.material as THREE.Material).dispose();
      this.dustPoints = null;
    }
    const count =
      this.settings.quality === 'high'
        ? 220
        : this.settings.quality === 'medium'
          ? 120
          : 50;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = 0.5 + Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustColor =
      this.mapId === 'desert'
        ? 0xf0c98a
        : this.mapId === 'village'
          ? 0xcbd5e1
          : 0x94a3b8;
    const mat = new THREE.PointsMaterial({
      color: dustColor,
      size: 0.22,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  public loadMap(mapId: MapId): void {
    this.mapId = mapId;
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.disposables.forEach((d) => d.dispose());
      this.arena = null;
    }
    const meta = MAPS[mapId];
    this.scene.background = new THREE.Color(meta.skyHex);
    this.scene.fog = new THREE.FogExp2(meta.fogHex, meta.fogDensity);
    this.keyLight.color.setHex(meta.sunHex);
    this.keyLight.intensity = meta.sunIntensity;
    this.hemiLight.color.setHex(meta.hemiSkyHex);
    this.hemiLight.groundColor.setHex(meta.hemiGroundHex);
    this.hemiLight.intensity = meta.hemiIntensity;

    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.arena = buildArenaMap(mapId, aniso, this.isSoftwareGl);
    this.scene.add(this.arena.group);
    this.rebuildDustParticles();
    this.emitHud();
  }

  public selectMode(mode: GameMode): void {
    this.mode = mode;
    this.emitHud();
  }

  public startGame(mode?: GameMode, mapId?: MapId): void {
    if (mode) this.mode = mode;
    if (mapId && mapId !== this.mapId) {
      this.loadMap(mapId);
    } else if (this.arena) {
      // Reload map so exploded barrels reset cleanly
      this.loadMap(this.mapId);
    }

    this.audio.unlock();
    this.audio.stopMenuMusic();
    this.audio.playWaveVictory();

    this.clearDynamicEntities();

    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.shopOpen = false;
    this.summary = null;
    this.pendingDefeatReason = null;
    this.defeatBeatTimer = 0;

    // Reset player on open road facing -Z toward tall landmark
    this.playerPos.set(0, 0, 2.5);
    this.playerVy = 0;
    this.playerYaw = 0;
    this.cameraPitch = 0.14;
    this.upgrades = { damage: 0, maxHp: 0, speed: 0 };
    this.maxHp = computePlayerMaxHp(0);
    this.hp = this.maxHp;
    this.shield = 50;
    this.coins = this.mode === 'boss_rush' ? 280 : 120;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.streak = 0;
    this.coinsEarnedRun = 0;
    this.runElapsedSec = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.damageFlash = 0;
    this.hitMarker = 'none';
    this.activeBuff = null;
    this.popups = [];

    this.weapons = this.createInitialWeapons();
    if (this.mode === 'boss_rush') {
      this.weapons.shotgun.unlocked = true;
    }
    this.equipWeapon('rifle', false);
    this.grenades = 3;
    this.medkits = 2;
    this.reloadTimer = 0;
    this.fireCooldown = 0;

    // Reset Armored Jeep
    this.inVehicle = false;
    this.jeepPos.set(5.8, 0, -4.5);
    this.jeepYaw = -0.32;
    this.jeepSpeed = 0;
    this.jeepSteerAngle = 0;
    this.vehicleHp = this.vehicleMaxHp;
    this.jeep.root.position.copy(this.jeepPos);
    this.jeep.root.rotation.y = this.jeepYaw;
    this.survivor.root.visible = true;
    this.survivor.root.position.copy(this.playerPos);
    this.survivor.root.rotation.set(0, this.playerYaw, 0);

    // Clear stuck inputs
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveForward = 0;
    this.touchMoveRight = 0;
    this.touchSprinting = false;
    this.touchFiring = false;
    this.touchAds = false;
    this.touchHandbrake = false;

    // Mode initialization
    this.wave = 1;
    this.timeRemainingSec =
      this.mode === 'time_attack' ? TIME_ATTACK_SECONDS : null;
    this.airdropTimer = 24;
    this.startWave(1);

    // Snap camera immediately behind over-the-shoulder start
    this.camera.position.set(0.85, 2.35, 6.2);
    this.camera.lookAt(0, 1.5, -14);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.shopOpen = false;
    document.body.dataset.state = 'paused';
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveForward = 0;
    this.touchMoveRight = 0;
    this.touchSprinting = false;
    this.touchFiring = false;
    this.touchAds = false;
    this.touchHandbrake = false;
    this.audio.stopVehicleEngine();
    this.exitPointerLock();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.heldKeys.clear();
    this.lastFrameMs = performance.now();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.clearDynamicEntities();
    this.state = 'title';
    this.shopOpen = false;
    this.inVehicle = false;
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveForward = 0;
    this.touchMoveRight = 0;
    this.touchSprinting = false;
    this.touchFiring = false;
    this.touchAds = false;
    this.touchHandbrake = false;
    this.survivor.root.visible = true;
    this.playerPos.set(0, 0, 2.0);
    this.playerYaw = 0;
    this.survivor.root.position.copy(this.playerPos);
    this.survivor.root.rotation.set(0, 0, 0);
    this.jeepPos.set(-4.2, 0, -2.6);
    this.jeepYaw = 0.58;
    this.jeep.root.position.copy(this.jeepPos);
    this.jeep.root.rotation.y = this.jeepYaw;
    this.audio.stopVehicleEngine();
    this.exitPointerLock();
    document.body.dataset.state = 'title';
    this.emitHud();
  }

  public toggleShop(open?: boolean): void {
    if (this.state !== 'playing') return;
    this.shopOpen = typeof open === 'boolean' ? open : !this.shopOpen;
    if (this.shopOpen) {
      this.heldKeys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.touchMoveForward = 0;
      this.touchMoveRight = 0;
      this.touchSprinting = false;
      this.touchFiring = false;
      this.touchHandbrake = false;
      this.exitPointerLock();
      this.audio.playUiClick();
    }
    this.emitHud();
  }

  public buyShopItem(action: ShopAction): boolean {
    if (this.state !== 'playing') return false;
    let purchased = false;

    if (action.type === 'weapon') {
      const spec = WEAPONS[action.weaponId];
      const rt = this.weapons[action.weaponId];
      if (!rt.unlocked && this.coins >= spec.unlockCost) {
        this.coins -= spec.unlockCost;
        rt.unlocked = true;
        rt.ammo = spec.magSize;
        rt.reserve = Math.min(spec.maxReserve, spec.ammoPack * 2);
        this.equipWeapon(action.weaponId, true);
        purchased = true;
      }
    } else if (action.type === 'ammo') {
      const spec = WEAPONS[action.weaponId];
      const rt = this.weapons[action.weaponId];
      if (rt.unlocked && rt.reserve < spec.maxReserve && this.coins >= spec.ammoCost) {
        this.coins -= spec.ammoCost;
        rt.reserve = Math.min(spec.maxReserve, rt.reserve + spec.ammoPack);
        purchased = true;
      }
    } else if (action.type === 'grenade') {
      if (this.grenades < 8 && this.coins >= 65) {
        this.coins -= 65;
        this.grenades++;
        purchased = true;
      }
    } else if (action.type === 'medkit') {
      if (this.medkits < 6 && this.coins >= 75) {
        this.coins -= 75;
        this.medkits++;
        purchased = true;
      }
    } else if (action.type === 'shield') {
      if (this.shield < this.maxShield && this.coins >= 80) {
        this.coins -= 80;
        this.shield = Math.min(this.maxShield, this.shield + 50);
        purchased = true;
      }
    } else if (action.type === 'upgrade') {
      const lvl = this.upgrades[action.key];
      const cost = computeUpgradeCost(action.key, lvl);
      if (lvl < 5 && this.coins >= cost) {
        this.coins -= cost;
        this.upgrades[action.key] = lvl + 1;
        if (action.key === 'maxHp') {
          this.maxHp = computePlayerMaxHp(this.upgrades.maxHp);
          this.hp = Math.min(this.maxHp, this.hp + 25);
        }
        purchased = true;
      }
    }

    if (purchased) {
      this.audio.playHeal();
      this.emitHud();
    }
    return purchased;
  }

  public requestPointerLock(): void {
    if (this.state !== 'playing' || this.shopOpen) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // headless / iframe fallback
    }
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    const plan = buildWavePlan(this.mode, waveNum);
    this.waveQueue = [];
    for (let i = 0; i < plan.walkers; i++) this.waveQueue.push('walker');
    for (let i = 0; i < plan.runners; i++) this.waveQueue.push('runner');
    for (let i = 0; i < plan.bosses; i++) this.waveQueue.push('boss');
    // Interleave slightly for varied pacing (boss spawns mid-wave or first in boss_rush)
    for (let i = this.waveQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = this.waveQueue[i];
      this.waveQueue[i] = this.waveQueue[j];
      this.waveQueue[j] = tmp;
    }
    if (this.mode === 'boss_rush') {
      // Ensure a boss spawns near the start
      const bIdx = this.waveQueue.indexOf('boss');
      if (bIdx > 0) {
        const b = this.waveQueue.splice(bIdx, 1)[0];
        this.waveQueue.unshift(b);
      }
    }
    this.spawnTimer = 1.6; // opening breathing room so player survives initial seconds

    const title =
      this.mode === 'boss_rush'
        ? `موجة الزعماء ${waveNum}`
        : this.mode === 'time_attack'
          ? `التحدي الزمني — المرحلة ${waveNum}`
          : `الموجة ${waveNum}`;
    const subtitle =
      plan.bosses > 0
        ? 'تحذير: الزعيم العملاق يقترب!'
        : 'تجهّز للدفاع ضد هجوم الزومبي';
    this.showBanner(title, subtitle, plan.bosses > 0 ? 'crimson' : 'gold');
  }

  private showBanner(
    title: string,
    subtitle: string,
    tone: 'gold' | 'crimson' | 'emerald',
  ): void {
    this.banner = {
      id: this.nextBannerId++,
      title,
      subtitle,
      tone,
      ttl: 2.8,
    };
  }

  private clearDynamicEntities(): void {
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = [];

    for (const g of this.grenadeEntities) {
      this.scene.remove(g.mesh);
    }
    this.grenadeEntities = [];

    for (const a of this.airdrops) {
      this.scene.remove(a.root);
    }
    this.airdrops = [];

    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleCanvasMouseDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.isDragAiming = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const keyLower = e.key.toLowerCase();

    if (this.state === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.shopOpen) {
        this.toggleShop(false);
      } else if (this.state === 'playing') {
        this.pauseGame();
      } else if (this.state === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.state !== 'playing') return;

    if (code === 'KeyB') {
      e.preventDefault();
      this.toggleShop();
      return;
    }

    if (this.shopOpen) return;

    const firstPress = !this.heldKeys.has(code);
    this.heldKeys.add(code);
    if (keyLower.length === 1) this.heldKeys.add(keyLower);

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!firstPress) return;

    // Edge-triggered one-shot actions
    if (code === 'KeyF') {
      this.tryToggleVehicle();
    } else if (code === 'KeyR' && !this.inVehicle) {
      this.startReload();
    } else if (code === 'KeyC' && !this.inVehicle) {
      this.tryDodgeRoll();
    } else if (code === 'KeyG' && !this.inVehicle) {
      this.tryThrowGrenade();
    } else if (code === 'KeyH') {
      this.tryUseMedkit();
    } else if (code === 'Digit1') {
      this.equipWeapon('pistol', true);
    } else if (code === 'Digit2') {
      this.equipWeapon('rifle', true);
    } else if (code === 'Digit3') {
      this.equipWeapon('shotgun', true);
    } else if (code === 'Digit4') {
      this.equipWeapon('sniper', true);
    } else if (code === 'Space' && !this.inVehicle) {
      this.tryJump();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.key.length === 1) this.heldKeys.delete(e.key.toLowerCase());
  };

  private handleCanvasMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.state === 'title') {
      this.audio.startMenuMusic();
      return;
    }
    if (this.state !== 'playing' || this.shopOpen) return;

    if (!this.pointerLocked) {
      this.requestPointerLock();
    }

    if (e.button === 0) {
      this.mouseLeftDown = true;
      this.isDragAiming = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (!this.inVehicle) {
        this.tryShoot();
      }
    } else if (e.button === 2) {
      this.mouseRightDown = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseLeftDown = false;
      this.isDragAiming = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.state !== 'playing' || this.shopOpen) return;
    const sens = 0.0024 * this.settings.sensitivity;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * sens;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + e.movementY * sens,
        -0.38,
        0.72,
      );
    } else if (this.isDragAiming || this.mouseRightDown) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * sens * 1.4;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + dy * sens * 1.4,
        -0.38,
        0.72,
      );
    }
  };

  public equipWeapon(id: WeaponId, playClick = true): void {
    if (!this.weapons[id].unlocked) return;
    this.activeWeapon = id;
    this.reloadTimer = 0;
    WEAPON_ORDER.forEach((wId) => {
      this.survivor.weaponMeshes[wId].visible = wId === id;
    });
    if (playClick) this.audio.playUiClick();
    this.emitHud();
  }

  // Mobile landscape multi-touch control API
  public setTouchMove(forward: number, right: number, sprinting: boolean): void {
    this.touchMoveForward = Math.max(-1, Math.min(1, forward));
    this.touchMoveRight = Math.max(-1, Math.min(1, right));
    this.touchSprinting = sprinting;
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.state !== 'playing' || this.shopOpen) return;
    const sens = 0.0052 * this.settings.sensitivity;
    this.playerYaw -= dx * sens;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch + dy * sens,
      -0.38,
      0.72,
    );
  }

  public setTouchFire(firing: boolean): void {
    this.audio.unlock();
    this.touchFiring = firing;
    if (firing && this.state === 'playing' && !this.shopOpen && !this.inVehicle) {
      this.tryShoot();
    }
  }

  public toggleTouchAds(): void {
    if (this.state !== 'playing' || this.shopOpen || this.inVehicle) return;
    this.touchAds = !this.touchAds;
    this.audio.playUiClick();
    this.emitHud();
  }

  public setTouchHandbrake(active: boolean): void {
    this.touchHandbrake = active;
  }

  public triggerJump(): void {
    if (this.state === 'playing' && !this.shopOpen && !this.inVehicle) {
      this.tryJump();
    }
  }

  public triggerDodge(): void {
    if (this.state === 'playing' && !this.shopOpen && !this.inVehicle) {
      this.tryDodgeRoll();
    }
  }

  public triggerReload(): void {
    if (this.state === 'playing' && !this.shopOpen && !this.inVehicle) {
      this.startReload();
    }
  }

  public triggerGrenade(): void {
    if (this.state === 'playing' && !this.shopOpen && !this.inVehicle) {
      this.tryThrowGrenade();
    }
  }

  public triggerMedkit(): void {
    if (this.state === 'playing' && !this.shopOpen) {
      this.tryUseMedkit();
    }
  }

  public triggerVehicleToggle(): void {
    if (this.state === 'playing' && !this.shopOpen) {
      this.tryToggleVehicle();
    }
  }

  private getCombinedMovement(): { forward: number; right: number } {
    const kb = resolveMovementInput(this.heldKeys);
    let forward = kb.forward + this.touchMoveForward;
    let right = kb.right + this.touchMoveRight;
    const len = Math.hypot(forward, right);
    if (len > 1) {
      forward /= len;
      right /= len;
    }
    return { forward, right };
  }

  private isAimingAds(): boolean {
    return (this.mouseRightDown || this.touchAds) && !this.inVehicle;
  }

  private startReload(): void {
    if (this.reloadTimer > 0) return;
    const rt = this.weapons[this.activeWeapon];
    const spec = WEAPONS[this.activeWeapon];
    if (rt.ammo >= spec.magSize || rt.reserve <= 0) return;
    this.reloadTimer = spec.reloadTime;
    this.audio.playReload();
    this.emitHud();
  }

  private tryJump(): void {
    if (this.playerPos.y <= 0.05 || this.coyoteTimer > 0) {
      this.playerVy = 7.4;
      this.coyoteTimer = 0;
      this.squashY = 1.18;
    }
  }

  private tryDodgeRoll(): void {
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    const mv = this.getCombinedMovement();
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const rx = Math.cos(this.playerYaw);
    const rz = -Math.sin(this.playerYaw);

    let dx = fx * mv.forward + rx * mv.right;
    let dz = fz * mv.forward + rz * mv.right;
    if (Math.hypot(dx, dz) < 0.1) {
      dx = fx;
      dz = fz;
    } else {
      const l = Math.hypot(dx, dz);
      dx /= l;
      dz /= l;
    }
    this.dodgeDir.set(dx, 0, dz);
    this.dodgeTimer = 0.44;
    this.dodgeCooldown = 1.9;
    this.audio.playDodgeRoll();
  }

  private tryUseMedkit(): void {
    if (this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.medkits--;
    const heal = Math.min(this.maxHp - this.hp, 55);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.audio.playHeal();
    this.spawnFloatingPopup(
      this.playerPos.x,
      2.2,
      this.playerPos.z,
      `+${Math.round(heal)} صحة`,
      false,
      false,
      true,
    );
    this.emitHud();
  }

  private tryThrowGrenade(): void {
    if (this.grenades <= 0) return;
    this.grenades--;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0x3b4d34,
        roughness: 0.45,
        metalness: 0.65,
      }),
    );
    const origin = _vec3A.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const vel = dir.multiplyScalar(19);
    vel.y += 5.5;
    this.grenadeEntities.push({
      mesh,
      pos: origin.clone(),
      vel,
      fuse: 1.55,
    });
    this.audio.playDodgeRoll();
    this.emitHud();
  }

  private tryToggleVehicle(): void {
    if (this.inVehicle) {
      this.inVehicle = false;
      const exitX = this.jeepPos.x - Math.cos(this.jeepYaw) * 2.5;
      const exitZ = this.jeepPos.z + Math.sin(this.jeepYaw) * 2.5;
      const resolved = resolveCircleWorldCollision(
        exitX,
        exitZ,
        0.55,
        this.arena?.colliders ?? [],
      );
      this.playerPos.set(resolved.x, 0, resolved.z);
      this.playerYaw = this.jeepYaw;
      this.survivor.root.visible = true;
      this.audio.stopVehicleEngine();
      this.audio.playUiClick();
      this.emitHud();
      return;
    }
    const dist = Math.hypot(
      this.playerPos.x - this.jeepPos.x,
      this.playerPos.z - this.jeepPos.z,
    );
    if (dist <= 4.6) {
      this.inVehicle = true;
      this.survivor.root.visible = false;
      this.reloadTimer = 0;
      this.mouseRightDown = false;
      this.touchAds = false;
      this.touchFiring = false;
      this.audio.playUiClick();
      this.emitHud();
    }
  }

  private tryShoot(): void {
    if (this.inVehicle || this.reloadTimer > 0 || this.fireCooldown > 0) return;
    const spec = WEAPONS[this.activeWeapon];
    const rt = this.weapons[this.activeWeapon];
    if (rt.ammo <= 0) {
      this.startReload();
      return;
    }

    rt.ammo--;
    const effectiveRate = computeEffectiveFireRate(
      this.activeWeapon,
      this.activeBuff?.kind ?? null,
    );
    this.fireCooldown = 1 / effectiveRate;
    this.recoilOffset = Math.min(0.24, this.recoilOffset + spec.recoilKick);
    this.muzzleFlashTimer = 0.055;
    this.survivor.muzzleFlash.visible = true;
    this.survivor.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.survivor.muzzleLight.intensity = 10;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + spec.recoilKick * 2.4);
    this.audio.playWeaponShot(this.activeWeapon);

    // Build shootable target list (live zombie heads + bodies + intact barrels)
    const shootTargets: THREE.Object3D[] = [];
    for (const z of this.zombies) {
      if (!z.dead) {
        shootTargets.push(z.rig.headMesh, z.rig.bodyMesh);
      }
    }
    if (this.arena) {
      for (const b of this.arena.barrels) {
        if (!b.exploded) shootTargets.push(b.mesh);
      }
    }

    const spread = this.isAimingAds() ? spec.adsSpread : spec.spread;
    const muzzleWorld = new THREE.Vector3();
    this.survivor.muzzleFlash.getWorldPosition(muzzleWorld);

    for (let p = 0; p < spec.pellets; p++) {
      const ndcX = (Math.random() - 0.5) * spread * 2;
      const ndcY = (Math.random() - 0.5) * spread * 2;
      _raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      _raycaster.far = spec.range;

      const hits = _raycaster.intersectObjects(shootTargets, true);
      let endPt = _raycaster.ray.origin
        .clone()
        .add(_raycaster.ray.direction.clone().multiplyScalar(Math.min(48, spec.range)));

      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point.clone();

        // Check if zombie hit
        let matchedZombie: ZombieEntity | null = null;
        let isHeadshot = false;
        for (const z of this.zombies) {
          if (z.dead) continue;
          if (hit.object === z.rig.headMesh || z.rig.headMesh.children.includes(hit.object)) {
            matchedZombie = z;
            isHeadshot = true;
            break;
          }
          if (hit.object === z.rig.bodyMesh || z.rig.root.getObjectById(hit.object.id)) {
            matchedZombie = z;
            isHeadshot = hit.point.y >= (z.kind === 'boss' ? 3.1 : 1.48);
            break;
          }
        }

        if (matchedZombie) {
          const dmg = computeDamage({
            weaponId: this.activeWeapon,
            isHeadshot,
            damageUpgradeLevel: this.upgrades.damage,
            activeBuff: this.activeBuff?.kind ?? null,
          });
          this.damageZombie(
            matchedZombie,
            dmg,
            isHeadshot,
            false,
            hit.point,
            _raycaster.ray.direction,
          );
        } else if (this.arena) {
          // Check explosive barrel hit
          for (const b of this.arena.barrels) {
            if (!b.exploded && b.mesh.getObjectById(hit.object.id)) {
              b.hp -= spec.damage;
              this.spawnParticles(hit.point.x, hit.point.y, hit.point.z, 8, 1, 0.72, 0.2, 6);
              if (b.hp <= 0) {
                this.triggerExplosion(b.position.x, 0.7, b.position.z, 9.5, 220);
                b.exploded = true;
                b.mesh.visible = false;
              }
              break;
            }
          }
        }
      }

      this.spawnTracer(muzzleWorld, endPt);
    }

    if (rt.ammo === 0 && rt.reserve > 0) {
      this.startReload();
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.75,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.05 });
  }

  private damageZombie(
    z: ZombieEntity,
    dmg: number,
    isHeadshot: boolean,
    isVehicleRam: boolean,
    hitPoint: THREE.Vector3,
    impulseDir: THREE.Vector3,
  ): void {
    if (z.dead) return;
    z.hp -= dmg;
    z.hitFlashTimer = 0.08;
    for (const m of z.rig.flashMaterials) {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.9;
    }

    const knockForce = z.kind === 'boss' ? 1.5 : isVehicleRam ? 12 : 4.5;
    z.knockVx += impulseDir.x * knockForce;
    z.knockVz += impulseDir.z * knockForce;

    this.hitMarker = isHeadshot ? 'head' : 'body';
    this.hitMarkerTimer = 0.16;
    this.audio.playZombieHit(isHeadshot);

    // Blood + impact spark burst
    this.spawnParticles(
      hitPoint.x,
      hitPoint.y,
      hitPoint.z,
      isHeadshot ? 14 : 7,
      0.78,
      0.08,
      0.12,
      5.5,
    );
    if (isHeadshot) {
      this.spawnParticles(hitPoint.x, hitPoint.y, hitPoint.z, 6, 1.0, 0.78, 0.2, 6.5);
    }

    const popupLabel = isVehicleRam
      ? `دهس! -${dmg}`
      : isHeadshot
        ? `إصابة رأس! -${dmg}`
        : `-${dmg}`;
    this.spawnFloatingPopup(
      hitPoint.x,
      hitPoint.y + 0.35,
      hitPoint.z,
      popupLabel,
      isHeadshot,
      isVehicleRam,
    );

    if (z.hp <= 0) {
      z.dead = true;
      z.koTimer = 0.42;
      if (z.rig.telegraphRing) {
        (z.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      this.kills++;
      this.streak++;
      if (isHeadshot) this.headshots++;
      const reward = computeZombieReward(
        z.kind,
        isHeadshot,
        isVehicleRam,
        this.streak,
      );
      this.coins += reward.coins;
      this.coinsEarnedRun += reward.coins;
      this.score += reward.score;

      if (isHeadshot || z.kind === 'boss' || isVehicleRam) {
        this.hitstopTimer = Math.max(
          this.hitstopTimer,
          z.kind === 'boss' ? 0.075 : 0.035,
        );
      }
      if (z.kind === 'boss') {
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.75);
        this.audio.playExplosion();
        this.spawnParticles(
          z.rig.root.position.x,
          1.8,
          z.rig.root.position.z,
          28,
          1.0,
          0.35,
          0.1,
          9,
        );
      }
      this.emitHud();
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    maxDamage: number,
  ): void {
    this.audio.playExplosion();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.85);
    this.spawnParticles(x, y, z, 28, 1.0, 0.48, 0.1, 11);
    this.spawnParticles(x, y + 0.5, z, 14, 0.25, 0.25, 0.28, 6);

    const center = _vec3C.set(x, y, z);
    for (const zmb of this.zombies) {
      if (zmb.dead) continue;
      const dist = zmb.rig.root.position.distanceTo(center);
      if (dist <= radius) {
        const falloff = 1 - (dist / radius) * 0.65;
        const dmg = Math.round(maxDamage * falloff);
        const dir = zmb.rig.root.position.clone().sub(center).normalize();
        this.damageZombie(zmb, dmg, false, false, zmb.rig.root.position, dir);
      }
    }

    // Chain-react nearby barrels
    if (this.arena) {
      for (const b of this.arena.barrels) {
        if (!b.exploded && b.position.distanceTo(center) < radius * 0.85) {
          b.exploded = true;
          b.mesh.visible = false;
          this.triggerExplosion(b.position.x, 0.7, b.position.z, 8.5, 190);
        }
      }
    }
  }

  private spawnZombie(kind: ZombieKind): void {
    if (!this.arena) return;
    const pts = this.arena.spawnPoints;
    // Choose a spawn point at least 22m away from player
    let chosen = pts[Math.floor(Math.random() * pts.length)];
    for (let attempt = 0; attempt < 6; attempt++) {
      const cand = pts[Math.floor(Math.random() * pts.length)];
      if (
        Math.hypot(cand.x - this.playerPos.x, cand.z - this.playerPos.z) > 22
      ) {
        chosen = cand;
        break;
      }
    }

    const plan = buildWavePlan(this.mode, this.wave);
    const rig = buildZombieModel(kind);
    const sx = chosen.x + (Math.random() - 0.5) * 6;
    const sz = chosen.z + (Math.random() - 0.5) * 6;
    rig.root.position.set(sx, 0, sz);
    this.scene.add(rig.root);

    const baseHp = kind === 'boss' ? 880 : kind === 'runner' ? 68 : 105;
    const baseSpeed = kind === 'boss' ? 3.55 : kind === 'runner' ? 6.6 : 3.9;
    const baseDmg = kind === 'boss' ? 28 : kind === 'runner' ? 12 : 15;
    const maxHp = Math.round(baseHp * plan.hpMultiplier);

    this.zombies.push({
      id: this.nextEntityId++,
      kind,
      rig,
      hp: maxHp,
      maxHp,
      speed: baseSpeed * plan.speedMultiplier,
      damage: baseDmg,
      radius: kind === 'boss' ? 1.25 : 0.55,
      attackCooldown: 0.6,
      hitFlashTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      telegraphTimer: 0,
      telegraphActive: false,
      dead: false,
      koTimer: 0,
      knockVx: 0,
      knockVz: 0,
    });
  }

  private spawnAirdrop(): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 18;
    const x = THREE.MathUtils.clamp(Math.cos(angle) * dist, -32, 32);
    const z = THREE.MathUtils.clamp(Math.sin(angle) * dist, -32, 32);
    const resolved = resolveCircleWorldCollision(
      x,
      z,
      1.6,
      this.arena?.colliders ?? [],
      36,
    );
    const built = buildAirdropModel();
    built.root.position.set(resolved.x, 26, resolved.z);
    this.scene.add(built.root);
    this.airdrops.push({
      root: built.root,
      parachute: built.parachute,
      beacon: built.beacon,
      pos: built.root.position,
      landed: false,
      collected: false,
      life: 45,
    });
    this.audio.playAirdropSiren();
    this.showBanner(
      'إمدادات جوية في الطريق!',
      'التقط الصندوق المضيء للحصول على ذخيرة وتعزيز قتالي',
      'emerald',
    );
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed: number,
  ): void {
    const scaleCount =
      this.settings.quality === 'low' ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < scaleCount; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * speed * 1.6;
      slot.vy = Math.random() * speed * 0.9 + 1.2;
      slot.vz = (Math.random() - 0.5) * speed * 1.6;
      slot.size = 0.14 + Math.random() * 0.24;
      slot.maxLife = 0.35 + Math.random() * 0.45;
      slot.life = slot.maxLife;
      slot.gravity = 15;
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }
  }

  private spawnFloatingPopup(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    isHeadshot: boolean,
    isVehicle: boolean,
    isHeal = false,
  ): void {
    _projVec.set(wx, wy, wz).project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    const xPct = (_projVec.x * 0.5 + 0.5) * 100;
    const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
    if (xPct < 4 || xPct > 96 || yPct < 6 || yPct > 94) return;
    this.popups.push({
      id: this.nextPopupId++,
      text,
      x: xPct,
      y: yPct,
      isHeadshot,
      isVehicle,
      isHeal,
      ttl: 0.8,
    });
    if (this.popups.length > 10) this.popups.shift();
  }

  private triggerGameOver(victory: boolean, reasonTitle: string): void {
    if (this.state === 'gameover') return;
    this.state = 'gameover';
    this.shopOpen = false;
    document.body.dataset.state = 'gameover';
    this.audio.stopVehicleEngine();
    this.exitPointerLock();
    if (victory) this.audio.playWaveVictory();
    else this.audio.playGameOver();

    const rankBefore = getRankForXp(this.progress.totalXp);
    const { next, xpEarned } = mergePlayerProgress(
      this.progress,
      this.score,
      this.kills,
      this.wave,
    );
    this.progress = next;
    const rankAfter = getRankForXp(this.progress.totalXp);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
    } catch {
      // ignore
    }
    this.onProgressUpdate(this.progress);

    this.summary = {
      victory,
      reasonTitle,
      mode: this.mode,
      map: this.mapId,
      score: this.score,
      bestScore: this.progress.bestScore,
      kills: this.kills,
      headshots: this.headshots,
      waveReached: this.wave,
      coinsEarned: this.coinsEarnedRun,
      xpEarned,
      durationSec: Math.round(this.runElapsedSec),
      rankBefore,
      rankAfter,
    };
    this.emitHud();
  }

  private scheduleNextTick(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateAtmosphere(dt, now * 0.001);

    if (this.state === 'title') {
      this.updateTitleCamera(dt, now * 0.001);
    } else if (this.state === 'playing') {
      this.updatePlaying(dt);
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.095) {
      this.hudEmitAccum = 0;
      if (this.state === 'playing') {
        this.emitHud();
      }
    }

    this.scheduleNextTick();
  }

  private updateAtmosphere(dt: number, elapsedSec: number): void {
    if (this.arena) {
      for (const fl of this.arena.flickerLights) {
        const wave =
          Math.sin(elapsedSec * 7.5 + fl.phase) * 0.14 +
          Math.sin(elapsedSec * 19.3 + fl.phase * 2.1) * 0.08;
        fl.light.intensity = fl.baseIntensity * (1 + wave);
      }
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y += dt * 0.025;
    }
  }

  private updateTitleCamera(dt: number, elapsedSec: number): void {
    this.menuOrbitAngle += dt * 0.14;
    const radius = 10.4;
    const cx = -1.6;
    const cz = -0.4;
    // Frame Survivor (0, 0, 2) and Armored Jeep (-4.2, 0, -2.6) together in unobstructed left-center 62%
    const camX = cx + Math.sin(this.menuOrbitAngle) * radius;
    const camZ = cz + Math.cos(this.menuOrbitAngle) * radius;
    const camY = 3.25 + Math.sin(elapsedSec * 0.6) * 0.25;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(cx + 2.2, 1.35, cz - 0.5);

    // Subtle survivor idle breathing facing camera slightly
    this.survivor.root.rotation.y = 2.65;
    this.survivor.bodyPivot.position.y = Math.sin(elapsedSec * 2.4) * 0.035;
    this.survivor.rightArm.rotation.x = 0.06 + Math.sin(elapsedSec * 2.4) * 0.03;
  }

  private updatePlaying(dt: number): void {
    // Handle brief defeat beat before showing Game Over modal
    if (this.pendingDefeatReason) {
      this.defeatBeatTimer -= dt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
      if (this.defeatBeatTimer <= 0) {
        this.triggerGameOver(false, this.pendingDefeatReason);
      }
      return;
    }

    // Decay visual timers even during hitstop
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.2);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.survivor.muzzleFlash.visible = false;
        this.survivor.muzzleLight.intensity = 0;
      }
    }
    if (this.banner) {
      this.banner.ttl -= dt;
      if (this.banner.ttl <= 0) this.banner = null;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].ttl -= dt;
      if (this.popups[i].ttl <= 0) this.popups.splice(i, 1);
    }

    // Sim-level hitstop freeze on heavy hits/explosions
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraRig(dt);
      return;
    }

    if (this.shopOpen) {
      this.audio.stopVehicleEngine();
      this.updateCameraRig(dt);
      return;
    }

    this.runElapsedSec += dt;

    // Time Attack countdown
    if (this.mode === 'time_attack' && this.timeRemainingSec !== null) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.timeRemainingSec <= 0) {
        this.triggerGameOver(true, 'انتهى الوقت — نتيجة رائعة!');
        return;
      }
    }

    // Active buff countdown
    if (this.activeBuff) {
      this.activeBuff.remainingSec -= dt;
      if (this.activeBuff.remainingSec <= 0) {
        this.activeBuff = null;
      }
    }

    // Weapon cooldown & reload
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const rt = this.weapons[this.activeWeapon];
        const spec = WEAPONS[this.activeWeapon];
        const needed = spec.magSize - rt.ammo;
        const take = Math.min(needed, rt.reserve);
        rt.ammo += take;
        rt.reserve -= take;
        this.reloadTimer = 0;
      }
    }
    if (
      (this.mouseLeftDown || this.touchFiring) &&
      !this.inVehicle &&
      WEAPONS[this.activeWeapon].automatic
    ) {
      this.tryShoot();
    }

    // Player or Vehicle movement
    if (this.inVehicle) {
      this.updateVehiclePhysics(dt);
    } else {
      this.audio.stopVehicleEngine();
      this.updatePlayerMovement(dt);
    }

    // Wave spawning & progression
    this.updateWaves(dt);

    // Zombies AI & Combat
    this.updateZombies(dt);

    // Grenades, Airdrops, Tracers
    this.updateGrenades(dt);
    this.updateAirdrops(dt);
    this.updateTracers(dt);

    // Keep DirectionalLight shadow frustum centered near player
    this.keyLight.position.set(
      this.playerPos.x + 26,
      40,
      this.playerPos.z + 20,
    );
    this.keyLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);

    this.updateCameraRig(dt);
  }

  private updatePlayerMovement(dt: number): void {
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

    const speedMult = computePlayerSpeedMultiplier(this.upgrades.speed);
    const aiming = this.isAimingAds();
    const sprinting =
      (this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.touchSprinting) &&
      !aiming;
    let moveVx = 0;
    let moveVz = 0;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const rollSpeed = 13.5 * speedMult;
      moveVx = this.dodgeDir.x * rollSpeed;
      moveVz = this.dodgeDir.z * rollSpeed;
      this.survivor.bodyPivot.rotation.x =
        (1 - this.dodgeTimer / 0.44) * Math.PI * 2;
    } else {
      this.survivor.bodyPivot.rotation.x = THREE.MathUtils.damp(
        this.survivor.bodyPivot.rotation.x,
        0,
        16,
        dt,
      );
      const mv = this.getCombinedMovement();
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const rx = Math.cos(this.playerYaw);
      const rz = -Math.sin(this.playerYaw);

      const baseSpeed = aiming ? 4.3 : sprinting ? 9.6 : 6.6;
      moveVx = (fx * mv.forward + rx * mv.right) * baseSpeed * speedMult;
      moveVz = (fz * mv.forward + rz * mv.right) * baseSpeed * speedMult;
    }

    const nextX = this.playerPos.x + moveVx * dt;
    const nextZ = this.playerPos.z + moveVz * dt;
    const col = resolveCircleWorldCollision(
      nextX,
      nextZ,
      0.55,
      this.arena?.colliders ?? [],
    );
    const movedDist = Math.hypot(col.x - this.playerPos.x, col.z - this.playerPos.z);
    this.playerPos.x = col.x;
    this.playerPos.z = col.z;

    // Gravity & Jump + Coyote time
    if (this.playerPos.y <= 0.01 && this.playerVy <= 0) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    this.playerVy -= 20 * dt;
    this.playerPos.y += this.playerVy * dt;
    if (this.playerPos.y <= 0) {
      if (this.playerVy < -3.5) {
        this.squashY = 0.82;
      }
      this.playerPos.y = 0;
      this.playerVy = 0;
    }

    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.survivor.root.position.copy(this.playerPos);
    this.survivor.root.rotation.y = this.playerYaw;
    this.survivor.bodyPivot.scale.set(
      1 / Math.sqrt(this.squashY),
      this.squashY,
      1 / Math.sqrt(this.squashY),
    );

    // Distance-synced procedural leg & arm walk animation (zero skating!)
    this.walkDistance += movedDist;
    const isMoving = movedDist > 0.01 && this.playerPos.y <= 0.05 && this.dodgeTimer <= 0;
    const swing = isMoving ? Math.sin(this.walkDistance * 2.5) * 0.68 : 0;
    this.survivor.leftLeg.rotation.x = THREE.MathUtils.damp(
      this.survivor.leftLeg.rotation.x,
      swing,
      16,
      dt,
    );
    this.survivor.rightLeg.rotation.x = THREE.MathUtils.damp(
      this.survivor.rightLeg.rotation.x,
      -swing,
      16,
      dt,
    );
    this.survivor.leftArm.rotation.x = THREE.MathUtils.damp(
      this.survivor.leftArm.rotation.x,
      this.mouseRightDown ? 0.55 : -swing * 0.45 + 0.25,
      14,
      dt,
    );
    this.survivor.rightArm.rotation.x =
      -this.cameraPitch * 0.55 + this.recoilOffset * 1.4;
  }

  private updateVehiclePhysics(dt: number): void {
    const mv = this.getCombinedMovement();
    const handbrake = this.heldKeys.has('Space') || this.touchHandbrake;

    const accel = 22;
    const maxFwd = 22.5;
    const maxRev = -9.5;
    if (mv.forward > 0) {
      this.jeepSpeed = Math.min(maxFwd, this.jeepSpeed + accel * dt);
    } else if (mv.forward < 0) {
      this.jeepSpeed = Math.max(maxRev, this.jeepSpeed - accel * 1.15 * dt);
    } else {
      const drag = handbrake ? 18 : 7.5;
      if (Math.abs(this.jeepSpeed) < drag * dt) this.jeepSpeed = 0;
      else this.jeepSpeed -= Math.sign(this.jeepSpeed) * drag * dt;
    }
    if (handbrake) {
      this.jeepSpeed *= Math.exp(-3.5 * dt);
    }

    const steerTarget = -mv.right * 0.5;
    this.jeepSteerAngle = THREE.MathUtils.damp(this.jeepSteerAngle, steerTarget, 10, dt);

    const turnScale = handbrake ? 2.8 : 2.1;
    if (Math.abs(this.jeepSpeed) > 0.3) {
      this.jeepYaw +=
        this.jeepSteerAngle * turnScale * (this.jeepSpeed / 11) * dt;
    }

    const fx = -Math.sin(this.jeepYaw);
    const fz = -Math.cos(this.jeepYaw);
    const nx = this.jeepPos.x + fx * this.jeepSpeed * dt;
    const nz = this.jeepPos.z + fz * this.jeepSpeed * dt;
    const col = resolveCircleWorldCollision(
      nx,
      nz,
      2.15,
      this.arena?.colliders ?? [],
      ARENA_HALF_SIZE - 2.4,
    );
    if (col.collided) {
      this.jeepSpeed *= -0.25;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
    }
    this.jeepPos.set(col.x, 0, col.z);
    this.playerPos.copy(this.jeepPos);
    this.playerYaw = THREE.MathUtils.damp(this.playerYaw, this.jeepYaw, 4.5, dt);

    // Update Jeep transform & spinning wheels
    this.jeep.root.position.copy(this.jeepPos);
    this.jeep.root.rotation.y = this.jeepYaw;
    this.jeep.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.jeep.bodyGroup.rotation.z,
      -this.jeepSteerAngle * (this.jeepSpeed / 22) * 0.12,
      8,
      dt,
    );
    for (const pivot of this.jeep.frontSteerPivots) {
      pivot.rotation.y = this.jeepSteerAngle * 0.85;
    }
    for (const w of this.jeep.wheels) {
      w.rotation.x -= (this.jeepSpeed / 0.5) * dt;
    }

    // Engine rev synth audio
    this.audio.updateVehicleEngine(true, Math.abs(this.jeepSpeed) / maxFwd);

    // Dust kick when driving fast or drifting
    if (Math.abs(this.jeepSpeed) > 6 && Math.random() < 0.38) {
      this.spawnParticles(
        this.jeepPos.x - fx * 1.9,
        0.25,
        this.jeepPos.z - fz * 1.9,
        2,
        0.65,
        0.58,
        0.48,
        3,
      );
    }

    // Ramming zombies!
    const ramDmg = computeVehicleRamDamage(this.jeepSpeed);
    if (ramDmg > 0) {
      for (const z of this.zombies) {
        if (z.dead) continue;
        const dist = Math.hypot(
          z.rig.root.position.x - this.jeepPos.x,
          z.rig.root.position.z - this.jeepPos.z,
        );
        if (dist < z.radius + 2.15) {
          const hitPt = _vec3A.set(z.rig.root.position.x, 1.1, z.rig.root.position.z);
          const dir = _vec3B.set(fx, 0, fz);
          this.damageZombie(z, ramDmg, false, true, hitPt, dir);
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        }
      }
    }
  }

  private updateWaves(dt: number): void {
    // Periodic Airdrops
    this.airdropTimer -= dt;
    if (this.airdropTimer <= 0 && this.airdrops.length < 2) {
      this.airdropTimer = 34;
      this.spawnAirdrop();
    }

    const aliveCount = this.zombies.filter((z) => !z.dead).length;
    const plan = buildWavePlan(this.mode, this.wave);

    if (this.waveQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && aliveCount < 22) {
        const nextKind = this.waveQueue.shift()!;
        this.spawnZombie(nextKind);
        this.spawnTimer = plan.spawnIntervalSec;
      }
    } else if (aliveCount === 0) {
      if (this.waveRestTimer <= 0) {
        this.waveRestTimer = this.mode === 'time_attack' ? 1.2 : 4.2;
        const waveBonus = 90 + this.wave * 25;
        this.coins += waveBonus;
        this.coinsEarnedRun += waveBonus;
        this.score += 250;
        this.audio.playWaveVictory();
        this.showBanner(
          `اكتملت الموجة ${this.wave}!`,
          `مكافأة +${waveBonus} عملة — افتح المتجر [B] للتطوير`,
          'gold',
        );
        if (this.mode === 'survival') {
          this.spawnAirdrop();
        }
      } else {
        this.waveRestTimer -= dt;
        if (this.waveRestTimer <= 0) {
          this.startWave(this.wave + 1);
        }
      }
    }
  }

  private updateZombies(dt: number): void {
    let attackTokensUsed = 0;
    const MAX_CONCURRENT_ATTACKERS = 3;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        if (z.hitFlashTimer <= 0) {
          for (const m of z.rig.flashMaterials) {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        }
      }

      // KO topple & dissolve animation
      if (z.dead) {
        z.koTimer -= dt;
        const progress = 1 - Math.max(0, z.koTimer) / 0.42;
        z.rig.body.rotation.x = progress * (Math.PI / 2);
        z.rig.body.position.y = -progress * 0.4;
        z.rig.root.position.x += z.knockVx * dt;
        z.rig.root.position.z += z.knockVz * dt;
        z.knockVx *= Math.exp(-6 * dt);
        z.knockVz *= Math.exp(-6 * dt);
        if (z.koTimer <= 0) {
          this.scene.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      const pos = z.rig.root.position;
      const dx = this.playerPos.x - pos.x;
      const dz = this.playerPos.z - pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      // Apply knockback decay
      z.knockVx *= Math.exp(-9 * dt);
      z.knockVz *= Math.exp(-9 * dt);

      if (z.attackCooldown > 0) z.attackCooldown -= dt;

      // Distinct AI policy per Zombie Class
      let moveX = dirX;
      let moveZ = dirZ;

      if (z.kind === 'boss') {
        // Boss: heavy pursuer with visible 0.65s ground-slam windup telegraph!
        if (z.telegraphActive) {
          z.telegraphTimer -= dt;
          const pulse = 1 - Math.max(0, z.telegraphTimer) / 0.65;
          if (z.rig.telegraphRing) {
            (z.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity =
              0.25 + pulse * 0.55;
            z.rig.telegraphRing.scale.setScalar(0.5 + pulse * 0.55);
          }
          z.rig.body.position.y = -0.2 * Math.sin(pulse * Math.PI);
          if (z.telegraphTimer <= 0) {
            z.telegraphActive = false;
            z.attackCooldown = 2.1;
            if (z.rig.telegraphRing) {
              (z.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
            }
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
            this.audio.playExplosion();
            this.spawnParticles(pos.x, 0.35, pos.z, 18, 1.0, 0.32, 0.1, 8.5);
            if (dist <= 5.5 && this.dodgeTimer <= 0) {
              this.applyDamageToPlayer(z.damage);
            }
          }
          moveX = 0;
          moveZ = 0;
        } else if (dist <= 5.4 && z.attackCooldown <= 0) {
          z.telegraphActive = true;
          z.telegraphTimer = 0.65;
          moveX = 0;
          moveZ = 0;
        }
      } else if (z.kind === 'runner') {
        // Runner: fast aggressive flanker weaving at ±35° until close lunge range
        if (dist > 4.2) {
          const ang = z.flankSign * 0.52;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          moveX = dirX * ca - dirZ * sa;
          moveZ = dirX * sa + dirZ * ca;
        }
      } else {
        // Normal Walker: shambling weave
        const sway = Math.sin(z.walkPhase * 0.7) * 0.22;
        moveX = dirX - dirZ * sway;
        moveZ = dirZ + dirX * sway;
      }

      // Soft separation from neighboring zombies
      for (let j = 0; j < this.zombies.length; j++) {
        if (i === j || this.zombies[j].dead) continue;
        const other = this.zombies[j].rig.root.position;
        const ox = pos.x - other.x;
        const oz = pos.z - other.z;
        const od = Math.hypot(ox, oz);
        const minSep = z.radius + this.zombies[j].radius;
        if (od > 0.001 && od < minSep) {
          moveX += (ox / od) * 0.8;
          moveZ += (oz / od) * 0.8;
        }
      }

      const mLen = Math.hypot(moveX, moveZ);
      if (mLen > 0.01) {
        moveX /= mLen;
        moveZ /= mLen;
      }

      const stopDist = z.kind === 'boss' ? 2.2 : 1.45;
      const stepSpeed = dist > stopDist && !z.telegraphActive ? z.speed : 0;
      const nx = pos.x + (moveX * stepSpeed + z.knockVx) * dt;
      const nz = pos.z + (moveZ * stepSpeed + z.knockVz) * dt;
      const col = resolveCircleWorldCollision(
        nx,
        nz,
        z.radius,
        this.arena?.colliders ?? [],
      );
      pos.x = col.x;
      pos.z = col.z;

      // Face movement / player
      z.rig.root.rotation.y = Math.atan2(-dirX, -dirZ);

      // Procedural shambling/sprinting animation
      z.walkPhase += dt * (stepSpeed > 0 ? stepSpeed * 2.1 : 2.5);
      const limbAmp = z.kind === 'runner' ? 0.85 : 0.55;
      z.rig.leftLeg.rotation.x = Math.sin(z.walkPhase) * limbAmp;
      z.rig.rightLeg.rotation.x = -Math.sin(z.walkPhase) * limbAmp;
      z.rig.leftArm.rotation.x = -0.35 + Math.sin(z.walkPhase) * 0.25;
      z.rig.rightArm.rotation.x = -0.35 - Math.sin(z.walkPhase) * 0.25;

      // Melee attack for Walker & Runner with attack token pool
      if (
        z.kind !== 'boss' &&
        dist <= 2.05 &&
        z.attackCooldown <= 0 &&
        attackTokensUsed < MAX_CONCURRENT_ATTACKERS
      ) {
        attackTokensUsed++;
        z.attackCooldown = z.kind === 'runner' ? 0.95 : 1.25;
        if (this.dodgeTimer <= 0) {
          this.applyDamageToPlayer(z.damage);
        }
      }
    }
  }

  private applyDamageToPlayer(rawDamage: number): void {
    if (this.pendingDefeatReason || this.state !== 'playing') return;

    if (this.inVehicle) {
      // Vehicle armor absorbs 65% of damage
      this.vehicleHp = Math.max(0, this.vehicleHp - rawDamage * 0.7);
      const reduced = Math.round(rawDamage * 0.28);
      const res = applyShieldedDamage(this.hp, this.shield, reduced);
      this.hp = res.hp;
      this.shield = res.shield;
      if (this.vehicleHp <= 0) {
        this.tryToggleVehicle();
        this.vehicleHp = this.vehicleMaxHp * 0.5;
      }
    } else {
      const res = applyShieldedDamage(this.hp, this.shield, rawDamage);
      this.hp = res.hp;
      this.shield = res.shield;
    }

    this.streak = 0;
    this.damageFlash = 0.85;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
    this.audio.playPlayerHurt();

    if (this.hp <= 0) {
      this.hp = 0;
      this.pendingDefeatReason = 'سقط الناجي في ساحة المعركة';
      this.defeatBeatTimer = 0.52;
    }
    this.emitHud();
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenadeEntities.length - 1; i >= 0; i--) {
      const g = this.grenadeEntities[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      g.pos.addScaledVector(g.vel, dt);
      if (g.pos.y < 0.2) {
        g.pos.y = 0.2;
        g.vel.y *= -0.45;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      if (g.fuse <= 0) {
        this.triggerExplosion(g.pos.x, g.pos.y + 0.3, g.pos.z, 8.2, 240);
        this.scene.remove(g.mesh);
        this.grenadeEntities.splice(i, 1);
      }
    }
  }

  private updateAirdrops(dt: number): void {
    for (let i = this.airdrops.length - 1; i >= 0; i--) {
      const a = this.airdrops[i];
      a.life -= dt;
      if (!a.landed) {
        a.pos.y -= 5.8 * dt;
        a.root.rotation.y += dt * 0.7;
        if (a.pos.y <= 0) {
          a.pos.y = 0;
          a.landed = true;
          a.parachute.visible = false;
        }
      } else {
        a.beacon.rotation.y += dt * 2;
      }

      const dist = Math.hypot(
        this.playerPos.x - a.pos.x,
        this.playerPos.z - a.pos.z,
      );
      if (a.landed && dist < 3.0) {
        a.collected = true;
        // Grant ammo, health, coins, and temporary combat buff!
        const activeRt = this.weapons[this.activeWeapon];
        const spec = WEAPONS[this.activeWeapon];
        activeRt.reserve = Math.min(
          spec.maxReserve,
          activeRt.reserve + spec.ammoPack * 2,
        );
        this.hp = Math.min(this.maxHp, this.hp + 40);
        this.shield = Math.min(this.maxShield, this.shield + 35);
        this.coins += 90;
        this.coinsEarnedRun += 90;

        const buffKind: BuffKind =
          Math.random() < 0.5 ? 'double_damage' : 'rapid_fire';
        const buffLabel =
          buffKind === 'double_damage' ? 'ضرر مضاعف' : 'إطلاق سريع';
        this.activeBuff = {
          kind: buffKind,
          label: buffLabel,
          remainingSec: 15,
        };
        this.audio.playHeal();
        this.showBanner(
          `تم التقاط الإمداد الجوي!`,
          `تعزيز نشط: ${buffLabel} + ذخيرة ودرع`,
          'emerald',
        );
        this.scene.remove(a.root);
        this.airdrops.splice(i, 1);
        this.emitHud();
        continue;
      }

      if (a.life <= 0) {
        this.scene.remove(a.root);
        this.airdrops.splice(i, 1);
      }
    }
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeTranslation(0, -100, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const s = p.size * (p.life / p.maxLife);
      _vec3A.set(p.x, p.y, p.z);
      _scale.set(s, s, s);
      _quat.identity();
      _mat4.compose(_vec3A, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(p.r, p.g, p.b));
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateCameraRig(dt: number): void {
    const yaw = this.inVehicle ? this.jeepYaw : this.playerYaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    if (this.inVehicle) {
      // Wide Vehicle Chase Camera
      const speedKick = Math.min(1.6, Math.abs(this.jeepSpeed) * 0.06);
      const dist = 7.4 + speedKick;
      _camGoal.set(
        this.jeepPos.x - fx * dist,
        3.35,
        this.jeepPos.z - fz * dist,
      );
      _lookGoal.set(
        this.jeepPos.x + fx * 6.5,
        1.45,
        this.jeepPos.z + fz * 6.5,
      );
      this.camera.fov = THREE.MathUtils.damp(
        this.camera.fov,
        62 + speedKick * 6,
        7,
        dt,
      );
    } else {
      // Free-Fire style Over-the-Shoulder Third-Person Camera
      const isAds = this.isAimingAds();
      const dist = isAds ? 2.05 : 4.15;
      const shoulderRight = isAds ? 0.56 : 0.78;
      const height = isAds ? 1.72 : 2.15;

      const desiredX =
        this.playerPos.x - fx * dist * Math.cos(this.cameraPitch) + rx * shoulderRight;
      const desiredY = Math.max(
        0.65,
        this.playerPos.y + height + Math.sin(this.cameraPitch) * dist * 0.85,
      );
      const desiredZ =
        this.playerPos.z - fz * dist * Math.cos(this.cameraPitch) + rz * shoulderRight;

      // Keep camera inside arena walls (wall pull-in safeguard)
      const clampedCam = resolveCircleWorldCollision(
        desiredX,
        desiredZ,
        0.45,
        this.arena?.colliders ?? [],
        ARENA_HALF_SIZE - 0.8,
      );
      _camGoal.set(clampedCam.x, desiredY, clampedCam.z);

      const lookDist = 18;
      _lookGoal.set(
        this.playerPos.x + fx * lookDist + rx * (shoulderRight * 0.35),
        this.playerPos.y + 1.55 - Math.sin(this.cameraPitch) * lookDist * 0.72 + this.recoilOffset * 3.5,
        this.playerPos.z + fz * lookDist + rz * (shoulderRight * 0.35),
      );

      const targetFov = isAds ? WEAPONS[this.activeWeapon].adsFov : 60;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
    }

    this.camera.updateProjectionMatrix();

    // Exponential damping for silky camera follow
    const dampAlpha = 1 - Math.exp(-14 * dt);
    this.camera.position.lerp(_camGoal, dampAlpha);

    // Decaying trauma^2 camera shake
    if (this.cameraTrauma > 0.001) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.36;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }

    this.camera.lookAt(_lookGoal);
  }

  private buildRadarEntities(): RadarEntity[] {
    const range = 42;
    const out: RadarEntity[] = [];
    const yaw = this.inVehicle ? this.jeepYaw : this.playerYaw;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);

    const projectToRadar = (wx: number, wz: number, kind: RadarEntity['kind']) => {
      const dx = wx - this.playerPos.x;
      const dz = wz - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) return;
      // Rotate into player-facing frame (up = forward -Z)
      const rx = (dx * cy - dz * sy) / range;
      const rz = (dx * sy + dz * cy) / range;
      out.push({ dx: rx, dz: rz, kind });
    };

    for (const z of this.zombies) {
      if (!z.dead) projectToRadar(z.rig.root.position.x, z.rig.root.position.z, z.kind);
    }
    if (!this.inVehicle) {
      projectToRadar(this.jeepPos.x, this.jeepPos.z, 'vehicle');
    }
    for (const a of this.airdrops) {
      projectToRadar(a.pos.x, a.pos.z, 'airdrop');
    }
    return out;
  }

  private emitHud(): void {
    const activeBoss = this.zombies.find((z) => !z.dead && z.kind === 'boss') || null;
    const distJeep = Math.hypot(
      this.playerPos.x - this.jeepPos.x,
      this.playerPos.z - this.jeepPos.z,
    );
    const nearAirdrop = this.airdrops.some(
      (a) =>
        a.landed &&
        Math.hypot(this.playerPos.x - a.pos.x, this.playerPos.z - a.pos.z) < 6,
    );
    const activeSpec = WEAPONS[this.activeWeapon];
    const reloadProgress =
      this.reloadTimer > 0
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / activeSpec.reloadTime))
        : 0;

    const snap: HudSnapshot = {
      state: this.state,
      mode: this.mode,
      map: this.mapId,
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      coins: Math.round(this.coins),
      score: Math.round(this.score),
      kills: this.kills,
      headshots: this.headshots,
      streak: this.streak,
      wave: this.wave,
      zombiesRemaining:
        this.waveQueue.length + this.zombies.filter((z) => !z.dead).length,
      timeRemainingSec:
        this.timeRemainingSec !== null ? Math.ceil(this.timeRemainingSec) : null,
      activeWeapon: this.activeWeapon,
      weapons: {
        pistol: { ...this.weapons.pistol },
        rifle: { ...this.weapons.rifle },
        shotgun: { ...this.weapons.shotgun },
        sniper: { ...this.weapons.sniper },
      },
      isReloading: this.reloadTimer > 0,
      reloadProgress,
      isAds: this.isAimingAds(),
      grenades: this.grenades,
      medkits: this.medkits,
      inVehicle: this.inVehicle,
      nearVehicle: !this.inVehicle && distJeep <= 4.6,
      vehicleSpeedKmh: Math.round(Math.abs(this.jeepSpeed) * 3.6),
      vehicleHp: Math.round(this.vehicleHp),
      vehicleMaxHp: this.vehicleMaxHp,
      nearAirdrop,
      activeBuff: this.activeBuff
        ? {
            kind: this.activeBuff.kind,
            label: this.activeBuff.label,
            remainingSec: Math.ceil(this.activeBuff.remainingSec),
          }
        : null,
      bossBar: activeBoss
        ? {
            name: 'الزعيم العملاق',
            hp: Math.max(0, Math.round(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
          }
        : null,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      dodgeCooldownRatio: Math.max(0, Math.min(1, 1 - this.dodgeCooldown / 1.9)),
      upgrades: { ...this.upgrades },
      shopOpen: this.shopOpen,
      pointerLocked: this.pointerLocked,
      radar: this.buildRadarEntities(),
      playerYaw: this.playerYaw,
      popups: this.popups.map((p) => ({
        id: p.id,
        text: p.text,
        x: p.x,
        y: p.y,
        isHeadshot: p.isHeadshot,
        isVehicle: p.isVehicle,
        isHeal: p.isHeal,
      })),
      banner: this.banner
        ? {
            id: this.banner.id,
            title: this.banner.title,
            subtitle: this.banner.subtitle,
            tone: this.banner.tone,
          }
        : null,
      summary: this.summary,
    };
    this.onHudUpdate(snap);
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('resize', this.handleResize);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleCanvasMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.clearDynamicEntities();
    if (this.arena) {
      this.arena.disposables.forEach((d) => d.dispose());
    }
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
