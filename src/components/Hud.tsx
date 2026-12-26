import { Camera, Car, Lightbulb, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import { getText } from '../game/i18n';
import { GameSettings, HudSnapshot, MinimapBuilding, TouchInputState } from '../game/types';
import { Minimap } from './Minimap';

interface HudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  buildings: MinimapBuilding[];
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onToggleLights: () => void;
  onEnterExit: () => void;
  onJump: () => void;
  onTouchChange: (partial: Partial<TouchInputState>) => void;
}

export function Hud({
  hud,
  settings,
  buildings,
  onOpenSettings,
  onToggleMute,
  onCycleCamera,
  onToggleLights,
  onEnterExit,
  onJump,
  onTouchChange,
}: HudProps) {
  const t = getText(settings.language);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Cash, Health, Stamina */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-[#0b0e14]/82 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="font-mono text-lg font-bold tabular-nums text-emerald-400">
              ${hud.cash.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="font-mono text-xs tabular-nums text-amber-300">
              {hud.collected}/{hud.totalCollectibles}
            </span>
            {settings.showFps && (
              <>
                <span className="text-xs text-slate-400">·</span>
                <span className="font-mono text-xs tabular-nums text-sky-300">{hud.fps} FPS</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/15" title={t.health}>
              <div className="h-full bg-emerald-400 transition-all duration-150" style={{ width: `${hud.health}%` }} />
            </div>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/15" title={t.stamina}>
              <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${hud.stamina}%` }} />
            </div>
          </div>
        </div>

        {/* Top-Right: Wanted Stars & Quick Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {hud.inVehicle && (
              <button
                onClick={onToggleLights}
                title={t.lights}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 transition-colors ${
                  hud.headlightsOn ? 'bg-amber-500/25 text-amber-300' : 'bg-[#0b0e14]/82 text-slate-400 hover:text-white'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={onCycleCamera}
              title={t.camera}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#0b0e14]/82 text-slate-200 transition-colors hover:bg-white/15"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              onClick={onToggleMute}
              title={t.muteAll}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#0b0e14]/82 text-slate-200 transition-colors hover:bg-white/15"
            >
              {settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={onOpenSettings}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b0e14]/82 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">{t.settings}</span>
            </button>
          </div>

          {hud.wantedLevel > 0 && (
            <div className="flex items-center gap-0.5 rounded-md border border-rose-500/40 bg-[#0b0e14]/85 px-2.5 py-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-3.5 w-3.5 ${n <= hud.wantedLevel ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center Toast Notification */}
      {hud.notification && (
        <div className="pointer-events-none fixed left-1/2 top-20 -translate-x-1/2 rounded-lg border border-amber-400/40 bg-[#0b0e14]/92 px-4 py-2 text-sm font-semibold text-amber-300 shadow-xl">
          {hud.notification}
        </div>
      )}

      {/* Contextual Enter Vehicle Prompt */}
      {!hud.inVehicle && hud.nearbyVehicle && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 sm:bottom-14">
          <button
            onClick={onEnterExit}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-400/60 bg-[#0b0e14]/92 px-4 py-2 text-sm font-semibold text-white shadow-xl transition-colors hover:bg-amber-500 hover:text-slate-950 whitespace-nowrap"
          >
            <Car className="h-4 w-4 text-amber-400" />
            <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">F</span>
            <span>
              {hud.nearbyVehicle.name} · {t.enterVehicle}
            </span>
          </button>
        </div>
      )}

      {/* Bottom Row */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: GTA Radar Minimap */}
        <Minimap
          buildings={buildings}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerHeading={hud.playerHeading}
          vehicles={hud.minimapVehicles}
          collectibles={hud.minimapCollectibles}
          districtName={hud.districtName}
          wantedLevel={hud.wantedLevel}
        />

        {/* Bottom-Center: Subtle desktop control hint */}
        <div className="hidden rounded-md bg-[#0b0e14]/70 px-3 py-1.5 text-[11px] font-medium text-slate-300 lg:block">
          {hud.inVehicle ? t.drivingHint : t.onFootHint}
        </div>

        {/* Bottom-Right: Vehicle Speedometer OR On-Foot Info */}
        {hud.inVehicle ? (
          <div className="min-w-[146px] rounded-lg border border-white/15 bg-[#0b0e14]/88 px-3.5 py-2.5 text-right shadow-xl">
            <div className="mb-0.5 flex items-center justify-between gap-3 text-[11px] text-slate-300">
              <span className="truncate font-semibold text-amber-400">{hud.vehicleName}</span>
              <span className="font-mono text-slate-400">
                G{hud.gear}
              </span>
            </div>
            <div className="flex items-baseline justify-end gap-1.5">
              <span className="font-display text-3xl font-bold leading-none tabular-nums text-white">
                {hud.speedKmh}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">{t.kmh}</span>
            </div>
            {/* RPM bar */}
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all duration-75 ${hud.isDrifting ? 'bg-rose-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.round(hud.rpmRatio * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="hidden rounded-lg border border-white/10 bg-[#0b0e14]/80 px-3 py-2 text-right text-xs text-slate-300 sm:block">
            <div className="font-medium text-white">{hud.districtName}</div>
            <div className="font-mono text-[10px] tabular-nums text-slate-400">
              {hud.distanceKm.toFixed(2)} km
            </div>
          </div>
        )}
      </div>

      {/* Touch Controls (shown on touch/mobile devices) */}
      {hud.isTouchDevice && (
        <div className="pointer-events-auto fixed bottom-36 left-3 right-3 flex items-end justify-between sm:hidden">
          {/* Left steering / move pad */}
          <div className="grid grid-cols-3 gap-1">
            <div />
            <TouchBtn label="▲" onStart={() => onTouchChange({ moveY: -1 })} onEnd={() => onTouchChange({ moveY: 0 })} />
            <div />
            <TouchBtn label="◀" onStart={() => onTouchChange({ moveX: -1 })} onEnd={() => onTouchChange({ moveX: 0 })} />
            <TouchBtn label="▼" onStart={() => onTouchChange({ moveY: 1 })} onEnd={() => onTouchChange({ moveY: 0 })} />
            <TouchBtn label="▶" onStart={() => onTouchChange({ moveX: 1 })} onEnd={() => onTouchChange({ moveX: 0 })} />
          </div>

          {/* Right action buttons */}
          <div className="flex flex-col items-end gap-1.5">
            <button
              onClick={onEnterExit}
              className="rounded-lg border border-amber-400/50 bg-[#0b0e14]/90 px-3 py-2 text-xs font-bold text-amber-300"
            >
              {hud.inVehicle ? t.touchExit : t.touchEnter}
            </button>
            <div className="flex gap-1.5">
              {hud.inVehicle ? (
                <>
                  <TouchBtn
                    label={t.touchDrift}
                    wide
                    onStart={() => onTouchChange({ handbrake: true })}
                    onEnd={() => onTouchChange({ handbrake: false })}
                  />
                  <TouchBtn
                    label={t.touchGas}
                    wide
                    accent
                    onStart={() => onTouchChange({ moveY: -1 })}
                    onEnd={() => onTouchChange({ moveY: 0 })}
                  />
                </>
              ) : (
                <>
                  <TouchBtn
                    label={t.touchSprint}
                    wide
                    onStart={() => onTouchChange({ sprint: true })}
                    onEnd={() => onTouchChange({ sprint: false })}
                  />
                  <button
                    onClick={onJump}
                    className="rounded-lg border border-white/20 bg-[#0b0e14]/90 px-3 py-2.5 text-xs font-bold text-white"
                  >
                    {t.touchJump}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TouchBtn({
  label,
  wide,
  accent,
  onStart,
  onEnd,
}: {
  label: string;
  wide?: boolean;
  accent?: boolean;
  onStart: () => void;
  onEnd: () => void;
}) {
  return (
    <button
      onPointerDown={(e) => {
        e.preventDefault();
        onStart();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onEnd();
      }}
      onPointerCancel={onEnd}
      onPointerLeave={onEnd}
      className={`flex items-center justify-center rounded-lg border text-xs font-bold active:scale-95 ${
        wide ? 'px-3.5 py-2.5' : 'h-11 w-11'
      } ${
        accent
          ? 'border-amber-400/60 bg-amber-500/85 text-slate-950'
          : 'border-white/20 bg-[#0b0e14]/88 text-white'
      }`}
    >
      {label}
    </button>
  );
}
