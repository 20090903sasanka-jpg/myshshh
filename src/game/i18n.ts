import { Language } from './types';

export interface Translations {
  tagline: string;
  play: string;
  resume: string;
  settings: string;
  restart: string;
  enterVehicle: string;
  exitVehicle: string;
  cash: string;
  packages: string;
  health: string;
  stamina: string;
  wanted: string;
  kmh: string;
  gear: string;
  drift: string;
  camera: string;
  lights: string;
  horn: string;
  sprint: string;
  jump: string;
  pauseTitle: string;
  settingsTitle: string;
  close: string;
  resetDefaults: string;
  tabGraphics: string;
  tabControls: string;
  tabAudio: string;
  tabGameplay: string;
  timeOfDay: string;
  day: string;
  sunset: string;
  night: string;
  weather: string;
  clear: string;
  rain: string;
  quality: string;
  low: string;
  medium: string;
  high: string;
  fov: string;
  showFps: string;
  mouseSens: string;
  invertY: string;
  cameraMode: string;
  camChase: string;
  camFar: string;
  camClose: string;
  autoAlignCam: string;
  keybindings: string;
  kbMove: string;
  kbSprint: string;
  kbJumpDrift: string;
  kbEnterExit: string;
  kbCamera: string;
  kbLights: string;
  kbHorn: string;
  kbLook: string;
  kbPause: string;
  masterVol: string;
  engineVol: string;
  sfxVol: string;
  muteAll: string;
  language: string;
  trafficDensity: string;
  pedDensity: string;
  off: string;
  quickActions: string;
  spawnSports: string;
  spawnSuv: string;
  spawnPolice: string;
  spawnTaxi: string;
  spawnTruck: string;
  resetPlayer: string;
  clearWanted: string;
  onFootHint: string;
  drivingHint: string;
  collectedToast: string;
  wantedClearedToast: string;
  spawnedToast: string;
  districts: {
    downtown: string;
    beach: string;
    park: string;
    midtown: string;
    harbor: string;
    cargo: string;
  };
  vehicles: {
    sports: string;
    suv: string;
    taxi: string;
    police: string;
    truck: string;
  };
  touchGas: string;
  touchBrake: string;
  touchDrift: string;
  touchEnter: string;
  touchExit: string;
  touchJump: string;
  touchSprint: string;
}

const SI: Translations = {
  tagline: 'විවෘත ලෝකය · ඇවිදින්න · වාහන පදවන්න',
  play: 'ක්‍රීඩාව අරඹන්න',
  resume: 'දිගටම කරගෙන යන්න',
  settings: 'සැකසුම්',
  restart: 'නැවත අරඹන්න',
  enterVehicle: 'නගින්න',
  exitVehicle: 'බසින්න',
  cash: 'මුදල්',
  packages: 'පැකේජ',
  health: 'සෞඛ්‍යය',
  stamina: 'ශක්තිය',
  wanted: 'පොලිස්',
  kmh: 'KM/H',
  gear: 'ගියර්',
  drift: 'ඩ්‍රිෆ්ට්',
  camera: 'කැමරාව',
  lights: 'ලාම්පු',
  horn: 'හෝන්',
  sprint: 'දුවන්න',
  jump: 'පනින්න',
  pauseTitle: 'විරාමය',
  settingsTitle: 'සැකසුම්',
  close: 'වසන්න',
  resetDefaults: 'මුල් සැකසුම්',
  tabGraphics: 'ග්‍රැෆික්ස්',
  tabControls: 'පාලනය',
  tabAudio: 'ශබ්දය',
  tabGameplay: 'ක්‍රීඩාව',
  timeOfDay: 'වේලාව',
  day: 'දහවල්',
  sunset: 'සැන්දෑව',
  night: 'රාත්‍රිය',
  weather: 'කාලගුණය',
  clear: 'පැහැදිලි',
  rain: 'වැස්ස',
  quality: 'ගුණාත්මකභාවය',
  low: 'අඩු',
  medium: 'මධ්‍යම',
  high: 'ඉහළ',
  fov: 'දෘෂ්ටි පරාසය (FOV)',
  showFps: 'FPS පෙන්වන්න',
  mouseSens: 'මවුස් සංවේදීතාව',
  invertY: 'Y-අක්ෂය ආපසු හරවන්න',
  cameraMode: 'කැමරා කෝණය',
  camChase: 'සාමාන්‍ය',
  camFar: 'දුරින්',
  camClose: 'ළඟින්',
  autoAlignCam: 'වාහන කැමරාව ස්වයංක්‍රීයව සමපාත කරන්න',
  keybindings: 'යතුරු පුවරු පාලන',
  kbMove: 'ඇවිදින්න / පදවන්න',
  kbSprint: 'වේගයෙන් දුවන්න',
  kbJumpDrift: 'පනින්න / ඩ්‍රිෆ්ට්',
  kbEnterExit: 'වාහනයට නගින්න / බසින්න',
  kbCamera: 'කැමරා කෝණය වෙනස් කරන්න',
  kbLights: 'හෙඩ්ලයිට් ඔන් / ඕෆ්',
  kbHorn: 'හෝන් එක ගහන්න',
  kbLook: 'කැමරාව හරවන්න (Drag)',
  kbPause: 'විරාමය / සැකසුම්',
  masterVol: 'ප්‍රධාන ශබ්දය',
  engineVol: 'එන්ජින් ශබ්දය',
  sfxVol: 'ක්‍රීඩා ප්‍රයෝග ශබ්ද',
  muteAll: 'සියලු ශබ්ද නිහඬ කරන්න',
  language: 'භාෂාව',
  trafficDensity: 'මාර්ග තදබදය',
  pedDensity: 'මගීන්ගේ ගණන',
  off: 'නැත',
  quickActions: 'ක්ෂණික ක්‍රියා',
  spawnSports: 'ස්පෝර්ට්ස් කාර්',
  spawnSuv: 'SUV රථය',
  spawnPolice: 'පොලිස් රථය',
  spawnTaxi: 'ටැක්සි',
  spawnTruck: 'ට්‍රක් රථය',
  resetPlayer: 'මුල් ස්ථානයට යන්න',
  clearWanted: 'පොලිස් තරු ඉවත් කරන්න',
  onFootHint: 'WASD ඇවිදින්න · Shift දුවන්න · Space පනින්න · F වාහනයට',
  drivingHint: 'WASD පදවන්න · Space ඩ්‍රිෆ්ට් · F බසින්න · L ලයිට් · H හෝන් · C කැමරාව',
  collectedToast: '+$1,000 එකතු කළා!',
  wantedClearedToast: 'පොලිස් අවධානය ඉවත් වුණා',
  spawnedToast: 'රථය සූදානම්!',
  districts: {
    downtown: 'නගර මධ්‍යය',
    beach: 'වෙරළ තීරය',
    park: 'මධ්‍යම උද්‍යානය',
    midtown: 'මිඩ්ටවුන්',
    harbor: 'ජැටිය',
    cargo: 'භාණ්ඩ අංගණය',
  },
  vehicles: {
    sports: 'GT කූපේ',
    suv: 'නගර SUV',
    taxi: 'ටැක්සි',
    police: 'පොලිස් රථය',
    truck: 'පිකප් ට්‍රක්',
  },
  touchGas: 'වේගය',
  touchBrake: 'තිරිංග',
  touchDrift: 'ඩ්‍රිෆ්ට්',
  touchEnter: 'නගින්න',
  touchExit: 'බසින්න',
  touchJump: 'පනින්න',
  touchSprint: 'දුවන්න',
};

const EN: Translations = {
  tagline: 'Open World · Walk · Drive · Explore',
  play: 'Play Now',
  resume: 'Resume Game',
  settings: 'Settings',
  restart: 'Restart',
  enterVehicle: 'Enter',
  exitVehicle: 'Exit',
  cash: 'Cash',
  packages: 'Packages',
  health: 'Health',
  stamina: 'Stamina',
  wanted: 'Wanted',
  kmh: 'KM/H',
  gear: 'Gear',
  drift: 'Drift',
  camera: 'Camera',
  lights: 'Lights',
  horn: 'Horn',
  sprint: 'Sprint',
  jump: 'Jump',
  pauseTitle: 'Paused',
  settingsTitle: 'Settings',
  close: 'Close',
  resetDefaults: 'Reset Defaults',
  tabGraphics: 'Graphics',
  tabControls: 'Controls',
  tabAudio: 'Audio',
  tabGameplay: 'Gameplay',
  timeOfDay: 'Time of Day',
  day: 'Day',
  sunset: 'Sunset',
  night: 'Night',
  weather: 'Weather',
  clear: 'Clear',
  rain: 'Rain',
  quality: 'Graphics Quality',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  fov: 'Field of View',
  showFps: 'Show FPS Counter',
  mouseSens: 'Mouse Sensitivity',
  invertY: 'Invert Vertical Look',
  cameraMode: 'Camera Distance',
  camChase: 'Chase',
  camFar: 'Wide',
  camClose: 'Close',
  autoAlignCam: 'Auto-Align Vehicle Camera',
  keybindings: 'Keyboard Controls',
  kbMove: 'Move / Drive',
  kbSprint: 'Sprint',
  kbJumpDrift: 'Jump / Handbrake Drift',
  kbEnterExit: 'Enter / Exit Vehicle',
  kbCamera: 'Switch Camera Angle',
  kbLights: 'Toggle Headlights',
  kbHorn: 'Vehicle Horn',
  kbLook: 'Orbit Camera (Drag)',
  kbPause: 'Pause / Settings',
  masterVol: 'Master Volume',
  engineVol: 'Engine Volume',
  sfxVol: 'Effects & Footsteps',
  muteAll: 'Mute All Audio',
  language: 'Language',
  trafficDensity: 'Traffic Density',
  pedDensity: 'Pedestrian Density',
  off: 'Off',
  quickActions: 'Quick Actions',
  spawnSports: 'Sports Car',
  spawnSuv: 'City SUV',
  spawnPolice: 'Police Cruiser',
  spawnTaxi: 'City Taxi',
  spawnTruck: 'Pickup Truck',
  resetPlayer: 'Reset to Spawn',
  clearWanted: 'Clear Wanted Stars',
  onFootHint: 'WASD Move · Shift Sprint · Space Jump · F Enter Car',
  drivingHint: 'WASD Drive · Space Drift · F Exit · L Lights · H Horn · C Camera',
  collectedToast: '+$1,000 Package Collected!',
  wantedClearedToast: 'Wanted level cleared',
  spawnedToast: 'Vehicle delivered!',
  districts: {
    downtown: 'Downtown Core',
    beach: 'Sunset Beach',
    park: 'Central Plaza',
    midtown: 'Midtown District',
    harbor: 'Ocean Pier',
    cargo: 'Cargo Yard',
  },
  vehicles: {
    sports: 'GT Coupe',
    suv: 'City SUV',
    taxi: 'Metro Taxi',
    police: 'Interceptor',
    truck: 'Utility Truck',
  },
  touchGas: 'Gas',
  touchBrake: 'Brake',
  touchDrift: 'Drift',
  touchEnter: 'Enter',
  touchExit: 'Exit',
  touchJump: 'Jump',
  touchSprint: 'Run',
};

export function getText(lang: Language): Translations {
  return lang === 'si' ? SI : EN;
}
