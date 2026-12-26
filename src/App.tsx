import { useCallback, useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { SunsetBayEngine } from './game/engine';
import {
  DEFAULT_SETTINGS,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MinimapBuilding,
  SETTINGS_STORAGE_KEY,
  TouchInputState,
  VehicleKind,
} from './game/types';

function loadInitialSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  inVehicle: false,
  vehicleName: '',
  vehicleKind: null,
  vehicleHp: 100,
  speedKmh: 0,
  gear: 1,
  rpmRatio: 0.1,
  isDrifting: false,
  headlightsOn: true,
  health: 100,
  stamina: 100,
  cash: 2500,
  collected: 0,
  totalCollectibles: 12,
  wantedLevel: 0,
  districtName: '',
  nearbyVehicle: null,
  playerX: 0,
  playerZ: 48,
  playerHeading: Math.PI,
  fps: 60,
  notification: null,
  minimapVehicles: [],
  minimapCollectibles: [],
  topSpeedKmh: 0,
  distanceKm: 0,
  isTouchDevice: false,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SunsetBayEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [buildings, setBuildings] = useState<MinimapBuilding[]>([]);

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new SunsetBayEngine(mount, loadInitialSettings(), {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
        if (nextPhase === 'paused') setSettingsOpen(true);
        if (nextPhase === 'playing') setSettingsOpen(false);
      },
      onSettingsCycleCamera: (mode) => {
        setSettings((prev) => {
          const next = { ...prev, cameraMode: mode };
          try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
    });
    engineRef.current = engine;
    setBuildings(engine.getMinimapBuildings());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const handlePlay = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.startGame();
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
    if (phase === 'playing') {
      engineRef.current?.setPhase('paused');
    }
  }, [phase]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (phase === 'paused') {
      engineRef.current?.setPhase('playing');
    }
  }, [phase]);

  const handleToggleMute = useCallback(() => {
    handleSettingsChange({ ...settings, muted: !settings.muted });
  }, [settings, handleSettingsChange]);

  const handleToggleLanguage = useCallback(() => {
    handleSettingsChange({ ...settings, language: settings.language === 'si' ? 'en' : 'si' });
  }, [settings, handleSettingsChange]);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraMode();
  }, []);

  const handleToggleLights = useCallback(() => {
    engineRef.current?.toggleHeadlights();
  }, []);

  const handleEnterExit = useCallback(() => {
    engineRef.current?.triggerEnterExit();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleTouchChange = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleSpawnVehicle = useCallback((kind: VehicleKind) => {
    engineRef.current?.spawnVehicleNearPlayer(kind);
  }, []);

  const handleResetPlayer = useCallback(() => {
    engineRef.current?.resetPlayer();
  }, []);

  const handleClearWanted = useCallback(() => {
    engineRef.current?.clearWanted();
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0e14]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Title Screen */}
      {phase === 'title' && !settingsOpen && (
        <TitleScreen
          language={settings.language}
          onPlay={handlePlay}
          onOpenSettings={handleOpenSettings}
          onToggleLanguage={handleToggleLanguage}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase === 'playing' && (
        <Hud
          hud={hud}
          settings={settings}
          buildings={buildings}
          onOpenSettings={handleOpenSettings}
          onToggleMute={handleToggleMute}
          onCycleCamera={handleCycleCamera}
          onToggleLights={handleToggleLights}
          onEnterExit={handleEnterExit}
          onJump={handleJump}
          onTouchChange={handleTouchChange}
        />
      )}

      {/* Full Tabbed Settings & Pause Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={handleCloseSettings}
          onSpawnVehicle={handleSpawnVehicle}
          onResetPlayer={handleResetPlayer}
          onClearWanted={handleClearWanted}
          inGame={phase === 'paused'}
        />
      )}
    </div>
  );
}

export default App;
