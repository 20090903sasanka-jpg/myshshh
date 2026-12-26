import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import { CharacterRig, createCharacter } from './character';
import { getText } from './i18n';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CameraMode,
  DensityLevel,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MinimapBuilding,
  MinimapCollectible,
  MinimapVehicle,
  STATS_STORAGE_KEY,
  TimeOfDay,
  TouchInputState,
  VehicleKind,
  WeatherMode,
} from './types';
import { createVehicle, VehicleEntity } from './vehicles';
import { BuiltWorld, buildWorld, ROAD_COORDS } from './world';

interface PedEntity {
  rig: CharacterRig;
  x: number;
  z: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  speed: number;
  active: boolean;
}

interface DustParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const SKY_PRESETS: Record<
  TimeOfDay,
  {
    bg: number;
    fogColor: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    windowEmissive: number;
    lampEmissive: number;
    headlightOpacity: number;
  }
> = {
  day: {
    bg: 0x7bc2f0,
    fogColor: 0x9dd1f5,
    fogDensity: 0.0028,
    sunColor: 0xfff5dc,
    sunIntensity: 2.3,
    sunPos: [110, 145, 75],
    hemiSky: 0x93c5fd,
    hemiGround: 0x64748b,
    hemiIntensity: 0.85,
    rimColor: 0xe0f2fe,
    rimIntensity: 0.45,
    windowEmissive: 0.08,
    lampEmissive: 0.1,
    headlightOpacity: 0.0,
  },
  sunset: {
    bg: 0xe89365,
    fogColor: 0xd9805b,
    fogDensity: 0.0036,
    sunColor: 0xffb36b,
    sunIntensity: 2.15,
    sunPos: [-135, 58, 95],
    hemiSky: 0xfdba74,
    hemiGround: 0x3b3355,
    hemiIntensity: 0.72,
    rimColor: 0x93c5fd,
    rimIntensity: 0.55,
    windowEmissive: 0.55,
    lampEmissive: 0.9,
    headlightOpacity: 0.13,
  },
  night: {
    bg: 0x0b1224,
    fogColor: 0x0d172e,
    fogDensity: 0.0048,
    sunColor: 0x93c5fd,
    sunIntensity: 0.65,
    sunPos: [-90, 120, -60],
    hemiSky: 0x1e3a8a,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.45,
    rimColor: 0x38bdf8,
    rimIntensity: 0.4,
    windowEmissive: 1.15,
    lampEmissive: 1.75,
    headlightOpacity: 0.24,
  },
};

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onSettingsCycleCamera?: (mode: CameraMode) => void;
}

export class SunsetBayEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private world: BuiltWorld;
  private audio = new GameAudio();
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private envRT: THREE.WebGLRenderTarget;

  // Player state
  private playerRig: CharacterRig;
  private playerX = 0;
  private playerY = 0.18;
  private playerZ = 48;
  private playerVy = 0;
  private playerHeading = Math.PI; // Facing north toward Central Plaza!
  private playerGrounded = true;
  private playerHealth = 100;
  private playerStamina = 100;
  private cash = 2500;
  private collectedCount = 0;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private topSpeedKmh = 0;
  private distanceKm = 0;
  private activeVehicle: VehicleEntity | null = null;
  private headlightsOn = true;

  // Entities
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedEntity[] = [];
  private dustPool: DustParticle[] = [];
  private dustIndex = 0;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;

  // Camera state
  private camYaw = Math.PI;
  private camPitch = 0.34;
  private camPos = new THREE.Vector3(0, 12, 65);
  private camLook = new THREE.Vector3(0, 2, 40);
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private currentFov = 68;

  // Input
  private keys = new Set<string>();
  private touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    handbrake: false,
    horn: false,
  };
  private isTouchDevice = false;

  // Loop & State
  private settings: GameSettings;
  private callbacks: EngineCallbacks;
  private phase: GamePhase = 'title';
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private notification: string | null = null;
  private notificationTimer = 0;
  private crashSoundCooldown = 0;

  // Reusable math helpers (zero GC inside tick)
  private readonly _tmpVec1 = new THREE.Vector3();
  private readonly _tmpVec2 = new THREE.Vector3();
  private readonly _dustGeo: THREE.BoxGeometry;
  private readonly _dustMat: THREE.MeshBasicMaterial;

  // Bound listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, initialSettings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768);

    // Load saved stats from localStorage
    try {
      const saved = localStorage.getItem(STATS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { cash?: number; topSpeedKmh?: number; distanceKm?: number };
        if (typeof parsed.cash === 'number') this.cash = parsed.cash;
        if (typeof parsed.topSpeedKmh === 'number') this.topSpeedKmh = parsed.topSpeedKmh;
        if (typeof parsed.distanceKm === 'number') this.distanceKm = parsed.distanceKm;
      }
    } catch {
      // ignore storage errors
    }

    // Detect software WebGL via GPU renderer string only
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xd9805b, 0.0036);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.25,
      620
    );

    // Studio environment reflections (mandatory on every device)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xfdba74, 0x3b3355, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb36b, 2.15);
    this.sunLight.position.set(-135, 58, 95);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.quality !== 'low';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 360;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(120, 60, -110);
    this.scene.add(this.rimLight);

    // Build textures & 3D city world
    this.textures = createProceduralTextures(this.renderer);
    this.world = buildWorld(this.textures);
    this.scene.add(this.world.group);

    // Build Player Character
    this.playerRig = createCharacter(this.textures.contactShadow, 0xe11d48, 0x1e293b);
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerHeading;
    this.scene.add(this.playerRig.group);

    // Spawn Parked Hero Vehicles right around the starting avenue & map!
    this.spawnParkedVehicle('sports', 6, 38, Math.PI, 0xef4444); // Right ahead of player!
    this.spawnParkedVehicle('suv', -8, 38, Math.PI, 0x0f766e);
    this.spawnParkedVehicle('police', -38, 52, 0, 0x111827);
    this.spawnParkedVehicle('taxi', 38, 22, Math.PI / 2, 0xfacc15);
    this.spawnParkedVehicle('sports', -62, 62, Math.PI / 2, 0x3b82f6); // Near stunt yard!
    this.spawnParkedVehicle('truck', -88, 86, Math.PI / 2, 0xf97316);
    this.spawnParkedVehicle('sports', 8, 126, Math.PI / 2, 0xf59e0b); // Beach boulevard

    // Spawn Ambient Traffic Vehicles
    this.populateTraffic();

    // Spawn Sidewalk Pedestrians
    this.populatePedestrians();

    // Pre-allocate Drift Dust / Smoke Particle Pool
    this._dustGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    this._dustMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(this._dustGeo, this._dustMat);
      m.visible = false;
      this.scene.add(m);
      this.dustPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }

    // Rain particle system
    const rainCount = 900;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 140;
      const ry = Math.random() * 55;
      const rz = (Math.random() - 0.5) * 140;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.25;
      this.rainPositions[idx + 4] = ry - 2.6;
      this.rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42 });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = this.settings.weather === 'rain';
    this.scene.add(this.rainLines);

    // Apply initial visual & audio settings
    this.applySettings(this.settings);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onContextLostBound = (e: Event) => e.preventDefault();

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('webglcontextlost', this.onContextLostBound);

    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  public getMinimapBuildings(): MinimapBuilding[] {
    return this.world.minimapBuildings;
  }

  private spawnParkedVehicle(kind: VehicleKind, x: number, z: number, heading: number, color?: number) {
    const v = createVehicle(kind, x, z, heading, this.textures.contactShadow, color);
    this.scene.add(v.group);
    this.vehicles.push(v);
    return v;
  }

  private populateTraffic() {
    const trafficSpecs: { kind: VehicleKind; axis: 'x' | 'z'; road: number; pos: number; dir: 1 | -1; color: number }[] = [
      { kind: 'taxi', axis: 'x', road: 38, pos: -55, dir: 1, color: 0xfacc15 },
      { kind: 'suv', axis: 'x', road: 38, pos: 65, dir: -1, color: 0x334155 },
      { kind: 'sports', axis: 'x', road: -38, pos: -20, dir: 1, color: 0xf97316 },
      { kind: 'police', axis: 'x', road: -38, pos: 80, dir: -1, color: 0x111827 },
      { kind: 'truck', axis: 'z', road: -38, pos: -60, dir: 1, color: 0x2563eb },
      { kind: 'taxi', axis: 'z', road: 38, pos: 70, dir: -1, color: 0xfacc15 },
      { kind: 'suv', axis: 'z', road: 114, pos: -40, dir: 1, color: 0x991b1b },
      { kind: 'sports', axis: 'z', road: -114, pos: 20, dir: -1, color: 0x06b6d4 },
      { kind: 'police', axis: 'x', road: 114, pos: -80, dir: 1, color: 0x111827 },
      { kind: 'suv', axis: 'x', road: -114, pos: 40, dir: -1, color: 0xe2e8f0 },
    ];
    for (const ts of trafficSpecs) {
      const laneOff = 3.8 * ts.dir;
      const x = ts.axis === 'x' ? ts.pos : ts.road - laneOff;
      const z = ts.axis === 'z' ? ts.pos : ts.road + laneOff;
      const heading =
        ts.axis === 'x'
          ? ts.dir === 1
            ? Math.PI / 2
            : -Math.PI / 2
          : ts.dir === 1
            ? 0
            : Math.PI;
      const v = this.spawnParkedVehicle(ts.kind, x, z, heading, ts.color);
      v.isTraffic = true;
      v.trafficAxis = ts.axis;
      v.trafficDir = ts.dir;
    }
  }

  private populatePedestrians() {
    const jackets = [0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xf43f5e, 0xe2e8f0];
    const pants = [0x1e293b, 0x334155, 0x451a03, 0x172554];
    const coords: { x: number; z: number; axis: 'x' | 'z'; dir: 1 | -1 }[] = [
      { x: -16, z: 27, axis: 'x', dir: 1 },
      { x: 18, z: 27, axis: 'x', dir: -1 },
      { x: -27, z: 8, axis: 'z', dir: 1 },
      { x: 27, z: -12, axis: 'z', dir: -1 },
      { x: -14, z: -27, axis: 'x', dir: 1 },
      { x: 12, z: -27, axis: 'x', dir: -1 },
      { x: -49, z: 18, axis: 'z', dir: -1 },
      { x: 49, z: 6, axis: 'z', dir: 1 },
      { x: -22, z: 126, axis: 'x', dir: 1 },
      { x: 35, z: 126, axis: 'x', dir: -1 },
      { x: -4, z: 165, axis: 'z', dir: 1 },
      { x: 3, z: 192, axis: 'z', dir: -1 },
    ];
    coords.forEach((c, idx) => {
      const rig = createCharacter(
        this.textures.contactShadow,
        jackets[idx % jackets.length],
        pants[idx % pants.length]
      );
      rig.group.position.set(c.x, 0.18, c.z);
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        x: c.x,
        z: c.z,
        axis: c.axis,
        dir: c.dir,
        speed: 1.5 + (idx % 3) * 0.45,
        active: true,
      });
    });
  }

  public applySettings(next: GameSettings) {
    this.settings = { ...next };

    // Graphics quality
    const q = this.settings.quality;
    const dpr = this.isSoftwareGl ? 1 : q === 'high' ? Math.min(window.devicePixelRatio, 2) : q === 'medium' ? Math.min(window.devicePixelRatio, 1.4) : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.sunLight.castShadow = !this.isSoftwareGl && q !== 'low';

    // Time of Day lighting preset
    const preset = SKY_PRESETS[this.settings.timeOfDay];
    const isRain = this.settings.weather === 'rain';
    const bgColor = new THREE.Color(preset.bg);
    const fogColor = new THREE.Color(preset.fogColor);
    if (isRain) {
      bgColor.lerp(new THREE.Color(0x475569), this.settings.timeOfDay === 'night' ? 0.2 : 0.48);
      fogColor.lerp(new THREE.Color(0x475569), this.settings.timeOfDay === 'night' ? 0.2 : 0.5);
    }
    this.scene.background = bgColor;
    this.fog.color.copy(fogColor);
    this.fog.density = preset.fogDensity + (isRain ? 0.0022 : 0) + (q === 'low' ? 0.001 : 0);

    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity * (isRain ? 0.6 : 1);
    this.sunLight.position.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.rimLight.color.setHex(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;

    for (const bm of this.world.buildingMaterials) {
      bm.emissiveIntensity = preset.windowEmissive;
    }
    this.world.lampBulbMat.emissiveIntensity = preset.lampEmissive;
    this.rainLines.visible = isRain;

    // Density updates
    this.applyDensities(this.settings.trafficDensity, this.settings.pedDensity);

    // Audio volumes
    this.audio.setVolumes(this.settings.masterVolume, this.settings.engineVolume, this.settings.sfxVolume, this.settings.muted);
  }

  private applyDensities(traffic: DensityLevel, peds: DensityLevel) {
    let tIdx = 0;
    const maxTraffic = traffic === 'off' ? 0 : traffic === 'low' ? 5 : 99;
    for (const v of this.vehicles) {
      if (!v.isTraffic || v.isPlayer) continue;
      v.group.visible = tIdx < maxTraffic;
      tIdx++;
    }
    const maxPeds = peds === 'off' ? 0 : peds === 'low' ? 5 : 99;
    this.pedestrians.forEach((p, idx) => {
      p.active = idx < maxPeds;
      p.rig.group.visible = p.active;
    });
  }

  public startGame() {
    this.audio.unlock();
    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.emitHud();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase !== 'playing') {
      this.keys.clear();
      this.audio.setHorn(false);
      this.audio.updateEngine(false, 0, 0, false);
    }
    this.callbacks.onPhaseChange(phase);
    this.emitHud();
  }

  public setTouchInput(partial: Partial<TouchInputState>) {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public triggerEnterExit() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.activeVehicle) {
      this.exitVehicle();
    } else {
      const nearest = this.findNearestVehicle(5.6);
      if (nearest) {
        this.enterVehicle(nearest);
      }
    }
  }

  public triggerJump() {
    if (this.phase !== 'playing' || this.activeVehicle) return;
    if (this.playerGrounded) {
      this.audio.unlock();
      this.playerVy = 8.4;
      this.playerGrounded = false;
      this.audio.playJump();
    }
  }

  public toggleHeadlights() {
    this.headlightsOn = !this.headlightsOn;
    this.emitHud();
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'far', 'close'];
    const idx = order.indexOf(this.settings.cameraMode);
    const next = order[(idx + 1) % order.length];
    this.settings.cameraMode = next;
    this.callbacks.onSettingsCycleCamera?.(next);
    return next;
  }

  public spawnVehicleNearPlayer(kind: VehicleKind) {
    const fwdX = Math.sin(this.playerHeading);
    const fwdZ = Math.cos(this.playerHeading);
    const sx = this.playerX + fwdX * 5.2;
    const sz = this.playerZ + fwdZ * 5.2;
    const colors: Record<VehicleKind, number> = {
      sports: 0xf43f5e,
      suv: 0x10b981,
      police: 0x111827,
      taxi: 0xfacc15,
      truck: 0x2563eb,
    };
    const v = this.spawnParkedVehicle(kind, sx, sz, this.playerHeading, colors[kind]);
    v.y = this.world.getGroundHeight(sx, sz) + 0.25;
    this.showNotification(getText(this.settings.language).spawnedToast);
    this.emitHud();
  }

  public resetPlayer() {
    if (this.activeVehicle) {
      this.activeVehicle.isPlayer = false;
      this.activeVehicle = null;
    }
    this.playerX = 0;
    this.playerY = 0.18;
    this.playerZ = 48;
    this.playerVy = 0;
    this.playerHeading = Math.PI;
    this.camYaw = Math.PI;
    this.playerHealth = 100;
    this.playerStamina = 100;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.wantedLevel = 0;
    this.emitHud();
  }

  public clearWanted() {
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    for (const v of this.vehicles) {
      v.policeAlert = false;
    }
    this.showNotification(getText(this.settings.language).wantedClearedToast);
    this.emitHud();
  }

  private showNotification(msg: string) {
    this.notification = msg;
    this.notificationTimer = 2.6;
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (!v.group.visible) continue;
      const dist = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (dist < bestD) {
        bestD = dist;
        best = v;
      }
    }
    return best;
  }

  private enterVehicle(v: VehicleEntity) {
    this.activeVehicle = v;
    v.isPlayer = true;
    v.isTraffic = false;
    v.hp = Math.max(v.hp, 45);
    this.playerRig.group.visible = false;
    this.camYaw = v.heading;
    this.audio.playDoor();
    if (v.kind === 'police') {
      v.policeAlert = true;
    }
    this.emitHud();
  }

  private exitVehicle() {
    const v = this.activeVehicle;
    if (!v) return;
    v.isPlayer = false;
    v.policeAlert = false;
    this.audio.setHorn(false);
    this.audio.playDoor();

    // Place player safely to the driver's left side
    const leftX = -Math.cos(v.heading);
    const leftZ = Math.sin(v.heading);
    let ex = v.x + leftX * (v.spec.width * 0.8 + 1.0);
    let ez = v.z + leftZ * (v.spec.width * 0.8 + 1.0);
    if (this.hitsBuilding(ex, ez, 0.5)) {
      ex = v.x - leftX * (v.spec.width * 0.8 + 1.0);
      ez = v.z - leftZ * (v.spec.width * 0.8 + 1.0);
    }
    this.playerX = ex;
    this.playerZ = ez;
    this.playerY = this.world.getGroundHeight(ex, ez);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.playerHeading = v.heading;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.activeVehicle = null;
    this.emitHud();
  }

  private hitsBuilding(x: number, z: number, radius: number): boolean {
    for (const c of this.world.colliders) {
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private resolveBuildingCollision(x: number, z: number, radius: number): { x: number; z: number; hit: boolean } {
    let rx = x;
    let rz = z;
    let hit = false;
    for (const c of this.world.colliders) {
      const nearestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const nearestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - nearestX;
      const dz = rz - nearestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        hit = true;
        if (dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        } else {
          // Inside box center fallback
          const overlapL = Math.abs(rx - c.minX);
          const overlapR = Math.abs(c.maxX - rx);
          const overlapT = Math.abs(rz - c.minZ);
          const overlapB = Math.abs(c.maxZ - rz);
          const minO = Math.min(overlapL, overlapR, overlapT, overlapB);
          if (minO === overlapL) rx = c.minX - radius;
          else if (minO === overlapR) rx = c.maxX + radius;
          else if (minO === overlapT) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
    // Keep within coastal island perimeter (allowing pier excursion!)
    const onPier = Math.abs(rx) <= 6.2 && rz >= 145 && rz <= 215;
    if (!onPier) {
      rx = Math.max(-145, Math.min(145, rx));
      rz = Math.max(-145, Math.min(182, rz));
    }
    return { x: rx, z: rz, hit };
  }

  private emitDust(x: number, y: number, z: number, count = 1, vyBase = 1.1) {
    for (let i = 0; i < count; i++) {
      const p = this.dustPool[this.dustIndex];
      this.dustIndex = (this.dustIndex + 1) % this.dustPool.length;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.6, y + 0.15, z + (Math.random() - 0.5) * 0.6);
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.5);
      p.vx = (Math.random() - 0.5) * 2.2;
      p.vy = vyBase + Math.random() * 1.4;
      p.vz = (Math.random() - 0.5) * 2.2;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
    }
  }

  private updatePlayer(dt: number) {
    if (this.activeVehicle) return;

    let inX = this.touchInput.moveX;
    let inY = this.touchInput.moveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;

    const mag = Math.hypot(inX, inY);
    if (mag > 1) {
      inX /= mag;
      inY /= mag;
    }

    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchInput.sprint;
    const isMoving = mag > 0.08;
    const isSprinting = isMoving && wantsSprint && this.playerStamina > 4;

    if (isSprinting) {
      this.playerStamina = Math.max(0, this.playerStamina - dt * 22);
    } else {
      this.playerStamina = Math.min(100, this.playerStamina + dt * 15);
    }

    const moveSpeed = isSprinting ? 10.6 : 5.6;

    // Camera-relative movement direction
    const camFwdX = Math.sin(this.camYaw);
    const camFwdZ = Math.cos(this.camYaw);
    const camRightX = -Math.cos(this.camYaw);
    const camRightZ = Math.sin(this.camYaw);

    const worldMoveX = camFwdX * -inY + camRightX * inX;
    const worldMoveZ = camFwdZ * -inY + camRightZ * inX;

    if (isMoving) {
      const nextX = this.playerX + worldMoveX * moveSpeed * dt;
      const nextZ = this.playerZ + worldMoveZ * moveSpeed * dt;
      const res = this.resolveBuildingCollision(nextX, nextZ, 0.52);
      const stepDist = Math.hypot(res.x - this.playerX, res.z - this.playerZ);
      this.distanceKm += stepDist / 1000;
      this.playerX = res.x;
      this.playerZ = res.z;

      const targetHeading = Math.atan2(worldMoveX, worldMoveZ);
      let diff = targetHeading - this.playerHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerHeading += diff * Math.min(1, dt * 12);
    }

    // Jump & gravity
    if ((this.keys.has('Space') || this.touchInput.jump) && this.playerGrounded) {
      this.playerVy = 8.4;
      this.playerGrounded = false;
      this.audio.playJump();
    }

    const groundY = this.world.getGroundHeight(this.playerX, this.playerZ);
    this.playerVy -= 22 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY <= groundY) {
      this.playerY = groundY;
      this.playerVy = 0;
      this.playerGrounded = true;
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerHeading;
    this.playerRig.animate(dt, isMoving ? moveSpeed : 0, isSprinting, this.playerGrounded, this.elapsed);

    // Subtle dust while sprinting
    if (isSprinting && this.playerGrounded && Math.random() < 0.25) {
      this.emitDust(this.playerX, this.playerY, this.playerZ, 1, 0.5);
    }

    this.audio.updateEngine(false, 0, 0, false);
    this.audio.updateFootsteps(dt, isMoving && this.playerGrounded, isSprinting);
  }

  private updateVehicles(dt: number) {
    const headlightPreset = SKY_PRESETS[this.settings.timeOfDay].headlightOpacity;

    for (const v of this.vehicles) {
      if (!v.group.visible) continue;

      // Update headlight beam visibility
      const coneMat = v.headlightCone.material as THREE.MeshBasicMaterial;
      coneMat.opacity = (v.isPlayer ? this.headlightsOn : true) ? headlightPreset : 0;
      for (const hm of v.headlightMats) {
        hm.emissiveIntensity = (v.isPlayer ? this.headlightsOn : true) && headlightPreset > 0 ? 1.4 : 0.35;
      }

      // Flashing police siren
      if (v.kind === 'police' && v.sirenRed && v.sirenBlue) {
        const alert = v.policeAlert || this.wantedLevel > 0;
        const flash = Math.sin(this.elapsed * 14) > 0;
        v.sirenRed.emissiveIntensity = alert ? (flash ? 2.4 : 0.15) : 0.35;
        v.sirenBlue.emissiveIntensity = alert ? (!flash ? 2.4 : 0.15) : 0.35;
      }

      if (v.isPlayer) {
        this.updatePlayerVehicle(v, dt);
      } else if (v.isTraffic) {
        this.updateTrafficVehicle(v, dt);
      } else {
        // Parked car gently settles with gravity & damping
        v.vx *= Math.exp(-5 * dt);
        v.vz *= Math.exp(-5 * dt);
        v.x += v.vx * dt;
        v.z += v.vz * dt;
        const gy = this.world.getGroundHeight(v.x, v.z);
        v.y = THREE.MathUtils.damp(v.y, gy, 12, dt);
        v.group.position.set(v.x, v.y, v.z);
        v.group.rotation.y = v.heading;
      }
    }

    // Simple vehicle-to-vehicle bump resolution
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (!a.group.visible) continue;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (!b.group.visible) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 3.2;
        if (dist < minDist && dist > 0.01) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          if (a.isPlayer || b.isPlayer) {
            const relSpeed = Math.hypot(a.vx - b.vx, a.vz - b.vz);
            if (relSpeed > 3.5 && this.crashSoundCooldown <= 0) {
              this.crashSoundCooldown = 0.28;
              this.audio.playCrash(Math.min(1, relSpeed / 20));
              this.emitDust((a.x + b.x) * 0.5, a.y + 0.6, (a.z + b.z) * 0.5, 4, 1.8);
              const playerV = a.isPlayer ? a : b;
              playerV.hp = Math.max(10, playerV.hp - relSpeed * 0.5);
              if (relSpeed > 9 && this.wantedLevel < 3) {
                this.wantedLevel = Math.min(5, this.wantedLevel + 1);
                this.wantedCooldown = 26;
              }
            }
          }
          const avgVx = (a.vx + b.vx) * 0.5;
          const avgVz = (a.vz + b.vz) * 0.5;
          a.vx = avgVx * 0.72 - nx * 2.2;
          a.vz = avgVz * 0.72 - nz * 2.2;
          b.vx = avgVx * 0.72 + nx * 2.2;
          b.vz = avgVz * 0.72 + nz * 2.2;
        }
      }
    }
  }

  private updatePlayerVehicle(v: VehicleEntity, dt: number) {
    let throttle = -this.touchInput.moveY;
    let steer = -this.touchInput.moveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;

    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steer = THREE.MathUtils.clamp(steer, -1, 1);
    const handbrake = this.keys.has('Space') || this.touchInput.handbrake;
    const horn = this.keys.has('KeyH') || this.touchInput.horn;
    this.audio.setHorn(horn);

    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const rightX = Math.cos(v.heading);
    const rightZ = -Math.sin(v.heading);

    let forwardSpeed = v.vx * fwdX + v.vz * fwdZ;
    let lateralSpeed = v.vx * rightX + v.vz * rightZ;

    // Acceleration / Braking
    if (throttle > 0.05) {
      forwardSpeed += throttle * v.spec.accel * dt;
    } else if (throttle < -0.05) {
      if (forwardSpeed > 2) {
        forwardSpeed += throttle * v.spec.accel * 1.45 * dt; // strong brakes
      } else {
        forwardSpeed += throttle * v.spec.accel * 0.65 * dt; // reverse
      }
    } else {
      forwardSpeed *= Math.exp(-1.1 * dt);
    }

    if (handbrake) {
      forwardSpeed *= Math.exp(-2.8 * dt);
    }

    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -14, v.spec.maxSpeed);

    // Steering scaled smoothly with speed
    const steerStrength = Math.min(1, Math.abs(forwardSpeed) / 4.2);
    const reverseSign = forwardSpeed >= -0.2 ? 1 : -1;
    const driftTurnBoost = handbrake ? 1.45 : 1.0;
    if (v.grounded) {
      v.heading += steer * v.spec.turnRate * steerStrength * reverseSign * driftTurnBoost * dt;
    }

    // Lateral tire grip (lower when handbrake drifting!)
    const grip = handbrake ? 1.25 : v.spec.grip;
    lateralSpeed *= Math.exp(-grip * dt);

    // Recompose world velocity
    const newFwdX = Math.sin(v.heading);
    const newFwdZ = Math.cos(v.heading);
    const newRightX = Math.cos(v.heading);
    const newRightZ = -Math.sin(v.heading);
    v.vx = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    v.vz = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    const prevX = v.x;
    const prevZ = v.z;
    const res = this.resolveBuildingCollision(v.x + v.vx * dt, v.z + v.vz * dt, v.spec.width * 0.65);
    v.x = res.x;
    v.z = res.z;

    if (res.hit) {
      const impactSpeed = Math.hypot(v.vx, v.vz);
      if (impactSpeed > 4.5 && this.crashSoundCooldown <= 0) {
        this.crashSoundCooldown = 0.25;
        this.audio.playCrash(Math.min(1, impactSpeed / 24));
        this.emitDust(v.x, v.y + 0.6, v.z, 4, 1.5);
        v.hp = Math.max(15, v.hp - impactSpeed * 0.4);
      }
      v.vx *= 0.35;
      v.vz *= 0.35;
    }

    // Ramp launch & gravity
    const groundY = this.world.getGroundHeight(v.x, v.z);
    const prevGroundY = this.world.getGroundHeight(prevX, prevZ);
    const slopeVy = dt > 0.001 ? (groundY - prevGroundY) / dt : 0;

    if (v.grounded && slopeVy > 3.2 && Math.abs(forwardSpeed) > 8) {
      // Climbing ramp fast -> prepare launch velocity
      v.vy = Math.min(16, slopeVy * 0.92);
    }

    v.vy -= 21 * dt;
    v.y += v.vy * dt;
    if (v.y <= groundY) {
      if (!v.grounded && v.vy < -5) {
        this.emitDust(v.x, groundY, v.z, 5, 1.2);
      }
      v.y = groundY;
      v.vy = slopeVy > 0 ? Math.max(0, slopeVy) : 0;
      v.grounded = true;
    } else if (v.y > groundY + 0.18) {
      v.grounded = false;
    }

    // Keep player coords synced with driven vehicle
    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerHeading = v.heading;

    const stepDist = Math.hypot(v.x - prevX, v.z - prevZ);
    this.distanceKm += stepDist / 1000;
    const speedKmh = Math.abs(forwardSpeed) * 3.6;
    if (speedKmh > this.topSpeedKmh) {
      this.topSpeedKmh = Math.round(speedKmh);
    }

    // Visual body pitch/roll & wheel spin
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steer * 0.45, 12, dt);
    v.frontWheelPivots.forEach((p) => {
      p.rotation.y = v.steerAngle;
    });
    v.wheels.forEach((w) => {
      w.rotation.x += (forwardSpeed / v.spec.wheelRadius) * dt;
    });

    const targetRoll = THREE.MathUtils.clamp(-steer * (forwardSpeed / 30) * 0.09, -0.1, 0.1);
    const targetPitch = THREE.MathUtils.clamp(-throttle * 0.045, -0.055, 0.055);
    v.bodyGroup.rotation.z = THREE.MathUtils.damp(v.bodyGroup.rotation.z, targetRoll, 9, dt);
    v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, targetPitch, 9, dt);

    // Brake light brightening
    v.taillightMat.emissiveIntensity = throttle < -0.1 || handbrake ? 2.4 : 0.55;

    // Drift smoke particles
    const isDrifting = (handbrake || Math.abs(lateralSpeed) > 4.2) && Math.abs(forwardSpeed) > 6 && v.grounded;
    if (isDrifting && Math.random() < 0.7) {
      this.emitDust(v.x - newFwdX * 1.6, v.y + 0.12, v.z - newFwdZ * 1.6, 1, 0.75);
    }

    // Engine & drift audio
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / v.spec.maxSpeed);
    const rpmRatio = ((speedKmh % 36) / 36) * 0.65 + speedRatio * 0.35;
    this.audio.updateEngine(true, speedRatio, Math.min(1, rpmRatio), isDrifting);

    // Auto-align chase camera smoothly behind vehicle
    if (this.settings.autoAlignCamera && !this.draggingLook && Math.abs(forwardSpeed) > 2.2) {
      let yawDiff = v.heading - this.camYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.camYaw += yawDiff * Math.min(1, dt * 3.8);
    }

    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.heading;
  }

  private updateTrafficVehicle(v: VehicleEntity, dt: number) {
    // Simple lane cruising + gentle obstacle stop if player is right ahead
    const distToPlayer = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
    const targetSpeed = distToPlayer < 8 ? 0 : 10.5;
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const curSpd = Math.hypot(v.vx, v.vz);
    const nextSpd = THREE.MathUtils.damp(curSpd, targetSpeed, 3.2, dt);
    v.vx = fwdX * nextSpd;
    v.vz = fwdZ * nextSpd;
    v.x += v.vx * dt;
    v.z += v.vz * dt;

    // Wrap cleanly around city loop
    if (v.x > 134) v.x = -134;
    if (v.x < -134) v.x = 134;
    if (v.z > 134) v.z = -134;
    if (v.z < -134) v.z = 134;

    v.y = this.world.getGroundHeight(v.x, v.z);
    v.wheels.forEach((w) => {
      w.rotation.x += (nextSpd / v.spec.wheelRadius) * dt;
    });
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.heading;
  }

  private updatePedestrians(dt: number) {
    for (const p of this.pedestrians) {
      if (!p.active) continue;
      // Dodge away slightly if fast vehicle is close
      const dist = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      const speedMul = this.activeVehicle && dist < 8 ? 2.1 : 1;

      if (p.axis === 'x') {
        p.x += p.dir * p.speed * speedMul * dt;
        if (p.x > 110 || p.x < -110) p.dir = p.dir === 1 ? -1 : 1;
        p.rig.group.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        p.z += p.dir * p.speed * speedMul * dt;
        if (p.z > 110 || p.z < -110) p.dir = p.dir === 1 ? -1 : 1;
        p.rig.group.rotation.y = p.dir === 1 ? 0 : Math.PI;
      }
      p.rig.group.position.set(p.x, this.world.getGroundHeight(p.x, p.z), p.z);
      p.rig.animate(dt, p.speed * speedMul, speedMul > 1.5, true, this.elapsed);
    }
  }

  private updateCollectibles() {
    for (const item of this.world.collectibles) {
      if (item.collected) continue;
      const dist = Math.hypot(item.x - this.playerX, item.z - this.playerZ);
      const reach = this.activeVehicle ? 3.8 : 2.2;
      if (dist < reach) {
        item.collected = true;
        item.mesh.visible = false;
        this.collectedCount++;
        this.cash += 1000;
        this.audio.playPickup();
        this.showNotification(getText(this.settings.language).collectedToast);
        this.saveStats();
      }
    }
  }

  private updateParticlesAndRain(dt: number) {
    for (const p of this.dustPool) {
      if (!p.mesh.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(0.6 + t * 1.45);
    }

    if (this.rainLines.visible) {
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const fall = 38 * dt;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        this.rainPositions[i + 1] -= fall;
        this.rainPositions[i + 4] -= fall;
        if (this.rainPositions[i + 1] < -2) {
          const rx = this.playerX + (Math.random() - 0.5) * 120;
          const ry = 42 + Math.random() * 14;
          const rz = this.playerZ + (Math.random() - 0.5) * 120;
          this.rainPositions[i] = rx;
          this.rainPositions[i + 1] = ry;
          this.rainPositions[i + 2] = rz;
          this.rainPositions[i + 3] = rx - 0.25;
          this.rainPositions[i + 4] = ry - 2.6;
          this.rainPositions[i + 5] = rz;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  private updateCamera(dt: number) {
    if (this.phase === 'title') {
      // Iconic sweeping aerial orbit over Sunset Bay skyline & plaza
      const angle = this.elapsed * 0.14;
      const radius = 88;
      this.camera.position.set(Math.sin(angle) * radius, 34 + Math.sin(angle * 1.5) * 5, Math.cos(angle) * radius + 24);
      this.camera.lookAt(0, 12, -4);
      return;
    }

    const modeDist =
      this.settings.cameraMode === 'far' ? (this.activeVehicle ? 13.5 : 8.5) : this.settings.cameraMode === 'close' ? (this.activeVehicle ? 7.0 : 4.2) : this.activeVehicle ? 9.8 : 6.0;
    const targetHeight = this.activeVehicle ? 2.1 : 1.75;

    const pitchCos = Math.cos(this.camPitch);
    const desiredX = this.playerX - Math.sin(this.camYaw) * modeDist * pitchCos;
    const desiredY = Math.max(this.world.getGroundHeight(this.playerX, this.playerZ) + 1.2, this.playerY + targetHeight + Math.sin(this.camPitch) * modeDist);
    const desiredZ = this.playerZ - Math.cos(this.camYaw) * modeDist * pitchCos;

    this._tmpVec1.set(desiredX, desiredY, desiredZ);
    const dampLambda = this.activeVehicle ? 10.5 : 13;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this._tmpVec1.x, dampLambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, this._tmpVec1.y, dampLambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this._tmpVec1.z, dampLambda, dt);

    this._tmpVec2.set(this.playerX, this.playerY + targetHeight * 0.78, this.playerZ);
    this.camLook.lerp(this._tmpVec2, 1 - Math.exp(-16 * dt));

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Subtle speed FOV widening when driving fast
    const speedRatio = this.activeVehicle ? Math.min(1, Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz) / 40) : 0;
    const targetFov = this.settings.fov + speedRatio * 12;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Keep shadow frustum centered near player for crisp local shadows
    const preset = SKY_PRESETS[this.settings.timeOfDay];
    this.sunLight.position.set(this.playerX + preset.sunPos[0] * 0.65, preset.sunPos[1], this.playerZ + preset.sunPos[2] * 0.65);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);
  }

  private getDistrictName(): string {
    const d = getText(this.settings.language).districts;
    if (this.playerZ > 152) return d.harbor;
    if (this.playerZ > 118) return d.beach;
    if (this.playerX < -44 && this.playerZ > 44) return d.cargo;
    if (Math.abs(this.playerX) < 34 && Math.abs(this.playerZ) < 34) return d.park;
    if (this.playerZ < -40) return d.midtown;
    return d.downtown;
  }

  private saveStats() {
    try {
      localStorage.setItem(
        STATS_STORAGE_KEY,
        JSON.stringify({ cash: this.cash, topSpeedKmh: this.topSpeedKmh, distanceKm: this.distanceKm })
      );
    } catch {
      // ignore
    }
  }

  private emitHud() {
    const txt = getText(this.settings.language);
    const nearby = this.activeVehicle ? null : this.findNearestVehicle(5.6);
    const speedMps = this.activeVehicle ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz) : 0;
    const speedKmh = Math.round(speedMps * 3.6);
    const gear = speedKmh < 2 ? 1 : Math.min(6, Math.floor(speedKmh / 26) + 1);
    const rpmRatio = speedKmh < 2 ? 0.12 : Math.min(1, ((speedKmh % 26) / 26) * 0.72 + 0.28);

    const mmVehicles: MinimapVehicle[] = [];
    for (const v of this.vehicles) {
      if (!v.group.visible) continue;
      mmVehicles.push({
        x: v.x,
        z: v.z,
        heading: v.heading,
        kind: v.kind,
        isPlayer: v.isPlayer,
        isPoliceAlert: v.kind === 'police' && (v.policeAlert || this.wantedLevel > 0),
      });
    }

    const mmCollectibles: MinimapCollectible[] = [];
    for (const c of this.world.collectibles) {
      if (!c.collected) mmCollectibles.push({ x: c.x, z: c.z });
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle ? txt.vehicles[this.activeVehicle.kind] : '',
      vehicleKind: this.activeVehicle ? this.activeVehicle.kind : null,
      vehicleHp: this.activeVehicle ? Math.round(this.activeVehicle.hp) : 100,
      speedKmh,
      gear,
      rpmRatio,
      isDrifting: Boolean(this.activeVehicle && (this.keys.has('Space') || this.touchInput.handbrake) && speedKmh > 18),
      headlightsOn: this.headlightsOn,
      health: Math.round(this.playerHealth),
      stamina: Math.round(this.playerStamina),
      cash: this.cash,
      collected: this.collectedCount,
      totalCollectibles: this.world.collectibles.length,
      wantedLevel: this.wantedLevel,
      districtName: this.getDistrictName(),
      nearbyVehicle: nearby ? { name: txt.vehicles[nearby.kind], kind: nearby.kind } : null,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      fps: this.currentFps,
      notification: this.notification,
      minimapVehicles: mmVehicles,
      minimapCollectibles: mmCollectibles,
      topSpeedKmh: this.topSpeedKmh,
      distanceKm: this.distanceKm,
      isTouchDevice: this.isTouchDevice,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;

    // FPS tracking
    this.fpsFrames++;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (this.crashSoundCooldown > 0) this.crashSoundCooldown -= dt;
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notification = null;
    }

    if (this.phase === 'playing') {
      this.updatePlayer(dt);
      this.updateVehicles(dt);
      this.updatePedestrians(dt);
      this.updateCollectibles();
      this.updateParticlesAndRain(dt);
      if (this.wantedLevel > 0) {
        this.wantedCooldown -= dt;
        if (this.wantedCooldown <= 0) {
          this.wantedLevel = Math.max(0, this.wantedLevel - 1);
          this.wantedCooldown = 14;
        }
      }
    } else if (this.phase === 'title') {
      // Gentle living city background on title screen
      this.updatePedestrians(dt * 0.7);
      for (const v of this.vehicles) {
        if (v.isTraffic && v.group.visible) this.updateTrafficVehicle(v, dt * 0.7);
      }
    }

    this.world.update(this.elapsed, dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    // Throttled React HUD updates (~14 fps for silky speedometer & zero React overhead)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.07) {
      this.hudTimer = 0;
      if (this.phase === 'playing') {
        this.emitHud();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  // Event Handlers
  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
      return;
    }
    if (this.phase !== 'playing') return;

    this.audio.unlock();
    this.keys.add(e.code);

    if (e.code === 'KeyF' || e.code === 'KeyE') {
      this.triggerEnterExit();
    } else if (e.code === 'KeyC') {
      this.cycleCameraMode();
    } else if (e.code === 'KeyL') {
      this.toggleHeadlights();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.draggingLook || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = 0.0055 * this.settings.mouseSensitivity;
    this.camYaw -= dx * sens;
    const ySign = this.settings.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * ySign, 0.08, 1.05);
  }

  private handlePointerUp() {
    this.draggingLook = false;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.saveStats();

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.audio.dispose();
    this.playerRig.dispose();
    this.vehicles.forEach((v) => v.disposables.forEach((d) => d.dispose()));
    this.pedestrians.forEach((p) => p.rig.dispose());
    this.world.dispose();
    this.textures.dispose();
    this._dustGeo.dispose();
    this._dustMat.dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export { ROAD_COORDS };
