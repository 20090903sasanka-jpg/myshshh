import { useState } from 'react';
import { Car, Gamepad2, Monitor, RotateCcw, ShieldOff, Volume2, VolumeX, X } from 'lucide-react';
import { getText } from '../game/i18n';
import {
  CameraMode,
  DEFAULT_SETTINGS,
  DensityLevel,
  GameSettings,
  GraphicsQuality,
  TimeOfDay,
  VehicleKind,
  WeatherMode,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onResetPlayer: () => void;
  onClearWanted: () => void;
  inGame: boolean;
}

type SettingsTab = 'graphics' | 'controls' | 'audio' | 'gameplay';

export function SettingsModal({
  settings,
  onChange,
  onClose,
  onSpawnVehicle,
  onResetPlayer,
  onClearWanted,
  inGame,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('graphics');
  const t = getText(settings.language);

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  const segBtn = (active: boolean) =>
    `flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
      active ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pointer-events-auto">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0f131b] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-xl font-bold tracking-wide text-white">{t.settingsTitle}</h2>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#0b0e14] p-2">
          <button
            onClick={() => setTab('graphics')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'graphics' ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Monitor className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabGraphics}</span>
          </button>
          <button
            onClick={() => setTab('controls')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'controls' ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabControls}</span>
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'audio' ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Volume2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabAudio}</span>
          </button>
          <button
            onClick={() => setTab('gameplay')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'gameplay' ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Car className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabGameplay}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'graphics' && (
            <>
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.timeOfDay}</label>
                <div className="flex gap-2">
                  {(['day', 'sunset', 'night'] as TimeOfDay[]).map((val) => (
                    <button key={val} onClick={() => update('timeOfDay', val)} className={segBtn(settings.timeOfDay === val)}>
                      {t[val]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.weather}</label>
                <div className="flex gap-2">
                  {(['clear', 'rain'] as WeatherMode[]).map((val) => (
                    <button key={val} onClick={() => update('weather', val)} className={segBtn(settings.weather === val)}>
                      {t[val]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.quality}</label>
                <div className="flex gap-2">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((val) => (
                    <button key={val} onClick={() => update('quality', val)} className={segBtn(settings.quality === val)}>
                      {t[val]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex justify-between text-xs font-medium">
                  <span className="text-slate-300">{t.fov}</span>
                  <span className="font-mono tabular-nums text-amber-400">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={52}
                  max={88}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => update('fov', Number(e.target.value))}
                  className="sb-slider"
                />
              </div>

              <ToggleRow label={t.showFps} checked={settings.showFps} onChange={(v) => update('showFps', v)} />
            </>
          )}

          {tab === 'controls' && (
            <>
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.cameraMode}</label>
                <div className="flex gap-2">
                  {(
                    [
                      ['close', t.camClose],
                      ['chase', t.camChase],
                      ['far', t.camFar],
                    ] as [CameraMode, string][]
                  ).map(([val, label]) => (
                    <button key={val} onClick={() => update('cameraMode', val)} className={segBtn(settings.cameraMode === val)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex justify-between text-xs font-medium">
                  <span className="text-slate-300">{t.mouseSens}</span>
                  <span className="font-mono tabular-nums text-amber-400">{settings.mouseSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => update('mouseSensitivity', Number(e.target.value))}
                  className="sb-slider"
                />
              </div>

              <ToggleRow label={t.autoAlignCam} checked={settings.autoAlignCamera} onChange={(v) => update('autoAlignCamera', v)} />
              <ToggleRow label={t.invertY} checked={settings.invertY} onChange={(v) => update('invertY', v)} />

              <div className="border-t border-white/10 pt-4">
                <h3 className="mb-3 text-xs font-semibold text-slate-300">{t.keybindings}</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <KeyRow keys="WASD / ↑↓←→" label={t.kbMove} />
                  <KeyRow keys="F / E" label={t.kbEnterExit} />
                  <KeyRow keys="Shift" label={t.kbSprint} />
                  <KeyRow keys="Space" label={t.kbJumpDrift} />
                  <KeyRow keys="C" label={t.kbCamera} />
                  <KeyRow keys="L" label={t.kbLights} />
                  <KeyRow keys="H" label={t.kbHorn} />
                  <KeyRow keys="Mouse Drag" label={t.kbLook} />
                  <KeyRow keys="ESC" label={t.kbPause} />
                </div>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                  {settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
                  <span>{t.muteAll}</span>
                </div>
                <button
                  onClick={() => update('muted', !settings.muted)}
                  className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    settings.muted ? 'bg-rose-500 text-white' : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {settings.muted ? 'ON' : 'OFF'}
                </button>
              </div>

              <VolumeSlider label={t.masterVol} value={settings.masterVolume} onChange={(v) => update('masterVolume', v)} />
              <VolumeSlider label={t.engineVol} value={settings.engineVolume} onChange={(v) => update('engineVolume', v)} />
              <VolumeSlider label={t.sfxVol} value={settings.sfxVolume} onChange={(v) => update('sfxVolume', v)} />
            </>
          )}

          {tab === 'gameplay' && (
            <>
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.language}</label>
                <div className="flex gap-2">
                  <button onClick={() => update('language', 'si')} className={segBtn(settings.language === 'si')}>
                    සිංහල
                  </button>
                  <button onClick={() => update('language', 'en')} className={segBtn(settings.language === 'en')}>
                    English
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.trafficDensity}</label>
                <div className="flex gap-2">
                  {(['off', 'low', 'high'] as DensityLevel[]).map((val) => (
                    <button key={val} onClick={() => update('trafficDensity', val)} className={segBtn(settings.trafficDensity === val)}>
                      {t[val]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">{t.pedDensity}</label>
                <div className="flex gap-2">
                  {(['off', 'low', 'high'] as DensityLevel[]).map((val) => (
                    <button key={val} onClick={() => update('pedDensity', val)} className={segBtn(settings.pedDensity === val)}>
                      {t[val]}
                    </button>
                  ))}
                </div>
              </div>

              {inGame && (
                <div className="border-t border-white/10 pt-4">
                  <h3 className="mb-3 text-xs font-semibold text-slate-300">{t.quickActions}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        ['sports', t.spawnSports],
                        ['suv', t.spawnSuv],
                        ['police', t.spawnPolice],
                        ['taxi', t.spawnTaxi],
                        ['truck', t.spawnTruck],
                      ] as [VehicleKind, string][]
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        onClick={() => {
                          onSpawnVehicle(kind);
                          onClose();
                        }}
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-amber-400/50 hover:bg-amber-500/15"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        onResetPlayer();
                        onClose();
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.resetPlayer}</span>
                    </button>
                    <button
                      onClick={() => {
                        onClearWanted();
                        onClose();
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15"
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      <span>{t.clearWanted}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#0b0e14] px-5 py-3.5">
          <button
            onClick={() => onChange({ ...DEFAULT_SETTINGS, language: settings.language })}
            className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            {t.resetDefaults}
          </button>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {inGame ? t.resume : t.close}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-left transition-colors hover:bg-white/10"
    >
      <span className="text-xs font-medium text-slate-200">{label}</span>
      <span
        className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-amber-500' : 'bg-slate-600'}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

function VolumeSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-2 flex justify-between text-xs font-medium">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono tabular-nums text-amber-400">{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sb-slider"
      />
    </div>
  );
}

function KeyRow({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-white/[0.04] px-3 py-1.5 text-xs">
      <span className="text-slate-300">{label}</span>
      <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-400">{keys}</span>
    </div>
  );
}
