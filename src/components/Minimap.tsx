import { useEffect, useRef } from 'react';
import { MinimapBuilding, MinimapCollectible, MinimapVehicle } from '../game/types';
import { ROAD_COORDS, ROAD_WIDTH } from '../game/world';

interface MinimapProps {
  buildings: MinimapBuilding[];
  playerX: number;
  playerZ: number;
  playerHeading: number;
  vehicles: MinimapVehicle[];
  collectibles: MinimapCollectible[];
  districtName: string;
  wantedLevel: number;
}

export function Minimap({
  buildings,
  playerX,
  playerZ,
  playerHeading,
  vehicles,
  collectibles,
  districtName,
  wantedLevel,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.72; // pixels per world meter

    ctx.clearRect(0, 0, w, h);

    // Dark map sea background
    ctx.fillStyle = '#0e293d';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    // Center map on player, keep North-up for instant spatial clarity
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-playerX, -playerZ);

    // Island land base
    ctx.fillStyle = '#2a333f';
    ctx.fillRect(-155, -155, 310, 310);

    // Beach strip
    ctx.fillStyle = '#8b7b56';
    ctx.fillRect(-155, 122, 310, 42);

    // Buildings, park, pier, ramps
    for (const b of buildings) {
      if (b.kind === 'park') {
        ctx.fillStyle = '#285233';
      } else if (b.kind === 'water') {
        continue;
      } else if (b.kind === 'pier') {
        ctx.fillStyle = '#6f4e37';
      } else if (b.kind === 'ramp') {
        ctx.fillStyle = '#d97706';
      } else {
        ctx.fillStyle = '#475569';
      }
      ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
    }

    // Road grid
    ctx.fillStyle = '#181c24';
    for (const rx of ROAD_COORDS) {
      ctx.fillRect(rx - ROAD_WIDTH / 2, -126, ROAD_WIDTH, 252);
    }
    for (const rz of ROAD_COORDS) {
      ctx.fillRect(-126, rz - ROAD_WIDTH / 2, 252, ROAD_WIDTH);
    }

    // Collectibles (golden diamonds)
    for (const c of collectibles) {
      ctx.save();
      ctx.translate(c.x, c.z);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.restore();
    }

    // Nearby vehicles
    for (const v of vehicles) {
      if (v.isPlayer) continue;
      if (v.isPoliceAlert) {
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(v.x, v.z, 4.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.kind === 'sports') {
        ctx.fillStyle = '#f87171';
        ctx.fillRect(v.x - 2.6, v.z - 2.6, 5.2, 5.2);
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(v.x - 2.1, v.z - 2.1, 4.2, 4.2);
      }
    }

    ctx.restore();

    // Player heading arrow at center (Three.js heading 0 => +Z down on canvas)
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-playerHeading + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp outer vignette border
    ctx.strokeStyle = wantedLevel > 0 ? 'rgba(239, 68, 68, 0.8)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = wantedLevel > 0 ? 4 : 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  }, [buildings, playerX, playerZ, playerHeading, vehicles, collectibles, wantedLevel]);

  return (
    <div className="pointer-events-none select-none overflow-hidden rounded-lg border border-white/15 bg-[#0b0e14]/90 shadow-2xl">
      <canvas ref={canvasRef} width={164} height={132} className="block h-[112px] w-[140px] sm:h-[132px] sm:w-[164px]" />
      <div className="flex items-center justify-between border-t border-white/10 bg-[#0b0e14] px-2.5 py-1 text-[11px] font-medium text-slate-200">
        <span className="truncate">{districtName}</span>
        <span className="font-mono text-[10px] text-slate-400">N↑</span>
      </div>
    </div>
  );
}
