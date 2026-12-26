export type TimeOfDay = 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraMode = 'chase' | 'far' | 'close';
export type DensityLevel = 'off' | 'low' | 'high';
export type Language = 'si' | 'en';
export type GamePhase = 'title' | 'playing' | 'paused';
export type VehicleKind = 'sports' | 'suv' | 'taxi' | 'police' | 'truck';

export interface GameSettings {
  language: Language;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  quality: GraphicsQuality;
  fov: number;
  showFps: boolean;
  mouseSensitivity: number;
  invertY: boolean;
  cameraMode: CameraMode;
  autoAlignCamera: boolean;
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  muted: boolean;
  trafficDensity: DensityLevel;
  pedDensity: DensityLevel;
}

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'si',
  timeOfDay: 'sunset',
  weather: 'clear',
  quality: 'high',
  fov: 68,
  showFps: false,
  mouseSensitivity: 1.0,
  invertY: false,
  cameraMode: 'chase',
  autoAlignCamera: true,
  masterVolume: 0.75,
  engineVolume: 0.65,
  sfxVolume: 0.75,
  muted: false,
  trafficDensity: 'high',
  pedDensity: 'high',
};

export interface MinimapBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'building' | 'park' | 'water' | 'ramp' | 'pier';
}

export interface MinimapVehicle {
  x: number;
  z: number;
  heading: number;
  kind: VehicleKind;
  isPlayer: boolean;
  isPoliceAlert: boolean;
}

export interface MinimapCollectible {
  x: number;
  z: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  inVehicle: boolean;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  vehicleHp: number;
  speedKmh: number;
  gear: number;
  rpmRatio: number;
  isDrifting: boolean;
  headlightsOn: boolean;
  health: number;
  stamina: number;
  cash: number;
  collected: number;
  totalCollectibles: number;
  wantedLevel: number;
  districtName: string;
  nearbyVehicle: {
    name: string;
    kind: VehicleKind;
  } | null;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  fps: number;
  notification: string | null;
  minimapVehicles: MinimapVehicle[];
  minimapCollectibles: MinimapCollectible[];
  topSpeedKmh: number;
  distanceKm: number;
  isTouchDevice: boolean;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jump: boolean;
  handbrake: boolean;
  horn: boolean;
}

export const SETTINGS_STORAGE_KEY = 'sunset_bay_settings_v1';
export const STATS_STORAGE_KEY = 'sunset_bay_stats_v1';
