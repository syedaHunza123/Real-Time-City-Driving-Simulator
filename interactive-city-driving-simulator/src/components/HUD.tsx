import React, { useRef, useEffect } from 'react';
import type { GameState } from '../game/types';
import { GRID_SIZE, CELL_SIZE, ROAD_HALF, CITY_SIZE, ROAD_WIDTH } from '../game/types';

interface HUDProps {
  gameState: GameState;
}

const HUD: React.FC<HUDProps> = ({ gameState }) => {
  const minimapRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const MAP_RANGE = 120;

    ctx.fillStyle = '#1a3a1a';
    ctx.fillRect(0, 0, W, H);

    const scale = W / (MAP_RANGE * 2);
    const cx = W / 2;
    const cz = H / 2;
    const px = gameState.playerPosition.x;
    const pz = gameState.playerPosition.z;

    // Roads
    ctx.fillStyle = '#444';
    for (let i = 0; i <= GRID_SIZE; i++) {
      const roadPos = i * CELL_SIZE + ROAD_HALF;

      // NS road
      const rx = (roadPos - px) * scale + cx;
      ctx.fillRect(rx - ROAD_WIDTH / 2 * scale, 0, ROAD_WIDTH * scale, H);

      // EW road
      const rz = (roadPos - pz) * scale + cz;
      ctx.fillRect(0, rz - ROAD_WIDTH / 2 * scale, W, ROAD_WIDTH * scale);
    }

    // Buildings (approximate as blocks)
    ctx.fillStyle = '#2a2a2a';
    for (let gi = 0; gi < GRID_SIZE; gi++) {
      for (let gj = 0; gj < GRID_SIZE; gj++) {
        const bx = (gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - px) * scale + cx;
        const bz = (gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - pz) * scale + cz;
        const bs = (CELL_SIZE - ROAD_WIDTH - 6) * scale;
        ctx.fillRect(bx - bs / 2, bz - bs / 2, bs, bs);
      }
    }

    // Gas stations
    ctx.fillStyle = '#ff4444';
    const gasPositions = [[2, 2], [4, 4]];
    for (const [gi, gj] of gasPositions) {
      const gx = (gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - px) * scale + cx;
      const gz = (gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - pz) * scale + cz;
      ctx.beginPath();
      ctx.arc(gx, gz, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Repair shops
    ctx.fillStyle = '#4488ff';
    const repairPositions = [[1, 4], [4, 1]];
    for (const [gi, gj] of repairPositions) {
      const rx2 = (gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - px) * scale + cx;
      const rz2 = (gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF - pz) * scale + cz;
      ctx.beginPath();
      ctx.arc(rx2, rz2, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission markers
    for (const marker of gameState.missionMarkers) {
      const mx = (marker.x - px) * scale + cx;
      const mz = (marker.z - pz) * scale + cz;
      ctx.fillStyle = gameState.currentMission ? '#ffaa00' : '#00ff88';
      ctx.beginPath();
      ctx.arc(mx, mz, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // NPC vehicles
    ctx.fillStyle = '#ff6666';
    for (const npc of gameState.npcPositions) {
      const nx = (npc.x - px) * scale + cx;
      const nz = (npc.z - pz) * scale + cz;
      if (nx > -5 && nx < W + 5 && nz > -5 && nz < H + 5) {
        ctx.fillRect(nx - 2, nz - 2, 4, 4);
      }
    }

    // City boundary
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    const bx1 = (0 - px) * scale + cx;
    const bz1 = (0 - pz) * scale + cz;
    const bx2 = (CITY_SIZE - px) * scale + cx;
    const bz2 = (CITY_SIZE - pz) * scale + cz;
    ctx.strokeRect(bx1, bz1, bx2 - bx1, bz2 - bz1);

    // Player arrow
    ctx.save();
    ctx.translate(cx, cz);
    ctx.rotate(-gameState.playerRotation);
    ctx.fillStyle = '#44aaff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Border
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, W, H);

  }, [gameState]);

  if (!gameState.isStarted) {
    return <StartScreen />;
  }

  const speedKmh = Math.floor(gameState.speed * 3.6);
  const fuelPct = (gameState.fuel / gameState.maxFuel) * 100;
  const damagePct = gameState.damage;
  const nitroPct = gameState.nitroFuel;

  const timeStr = `${Math.floor(gameState.timeOfDay).toString().padStart(2, '0')}:${Math.floor((gameState.timeOfDay % 1) * 60).toString().padStart(2, '0')}`;

  const weatherIcon = gameState.weather === 'rain' ? '🌧️' : gameState.weather === 'fog' ? '🌫️' : '☀️';
  const camLabel = ['3rd Person', '1st Person', 'Top Down'][gameState.cameraMode] || '3rd Person';

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ fontFamily: "'Segoe UI', sans-serif" }}>
      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 flex justify-between items-start p-3 gap-2">
        {/* Money & Score */}
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-4 py-2 text-white space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-green-400 text-lg font-bold">💵 ${gameState.money.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-yellow-300">⭐ {gameState.score}</span>
            <span className="text-blue-300">🛡️ {Math.floor(gameState.reputation)}%</span>
          </div>
          <div className="text-xs text-gray-400">Missions: {gameState.totalMissionsCompleted}</div>
        </div>

        {/* Time & Weather */}
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-4 py-2 text-white text-center">
          <div className="text-lg font-mono">{timeStr}</div>
          <div className="text-sm">{weatherIcon} {gameState.weather.charAt(0).toUpperCase() + gameState.weather.slice(1)}</div>
        </div>

        {/* Wanted Level */}
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-4 py-2 text-white">
          <div className="text-xs text-gray-400 mb-1">Wanted Level</div>
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map(i => (
              <span key={i} className={`text-lg ${i <= Math.ceil(gameState.wantedLevel) ? 'opacity-100' : 'opacity-20'}`}>⭐</span>
            ))}
          </div>
          <div className="text-xs text-gray-400 mt-1">📷 {camLabel}</div>
        </div>
      </div>

      {/* Mission Tracker */}
      <div className="absolute top-20 left-1/2 -translate-x-1/2">
        {gameState.currentMission && (
          <div className="bg-black/70 backdrop-blur-sm rounded-lg px-5 py-3 text-white text-center min-w-64">
            <div className="text-sm font-bold text-yellow-400">
              {gameState.currentMission.type}: {gameState.currentMission.title}
            </div>
            <div className="text-xs text-gray-300 mt-1">{gameState.currentMission.description}</div>
            <div className="flex justify-center gap-4 mt-2 text-xs">
              <span className={gameState.currentMission.timeRemaining < 10 ? 'text-red-400' : 'text-green-400'}>
                ⏱ {Math.floor(gameState.currentMission.timeRemaining)}s
              </span>
              <span className="text-yellow-300">💰 ${gameState.currentMission.reward}</span>
              {gameState.currentMission.checkpoints.length > 1 && (
                <span className="text-blue-300">
                  📍 {gameState.currentMission.currentCheckpoint + 1}/{gameState.currentMission.checkpoints.length}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Available missions hint */}
      {!gameState.currentMission && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2">
          <div className="bg-black/50 backdrop-blur-sm rounded-lg px-4 py-2 text-white text-xs text-center">
            Drive to <span className="text-green-400">green markers</span> and press <span className="text-yellow-300 font-bold">E</span> to accept missions
          </div>
        </div>
      )}

      {/* Notifications */}
      <div className="absolute top-32 right-3 space-y-1 max-w-xs">
        {gameState.notifications.map((n, i) => (
          <div
            key={`${n.time}-${i}`}
            className={`text-sm px-3 py-1.5 rounded-md backdrop-blur-sm animate-fade-in ${
              n.type === 'success' ? 'bg-green-900/70 text-green-200' :
              n.type === 'warning' ? 'bg-yellow-900/70 text-yellow-200' :
              n.type === 'danger' ? 'bg-red-900/70 text-red-200' :
              'bg-blue-900/70 text-blue-200'
            }`}
          >
            {n.message}
          </div>
        ))}
      </div>

      {/* Bottom HUD */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-between items-end p-3">
        {/* Minimap */}
        <div className="bg-black/60 rounded-lg overflow-hidden border-2 border-gray-600">
          <canvas ref={minimapRef} width={180} height={180} className="block" />
          <div className="text-center text-[10px] text-gray-400 bg-black/40 py-0.5">MINIMAP</div>
        </div>

        {/* Speedometer & Gauges */}
        <div className="flex flex-col items-center gap-1">
          {/* Speed */}
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 text-white text-center">
            <div className="text-4xl font-bold font-mono tabular-nums">{speedKmh}</div>
            <div className="text-xs text-gray-400">KM/H</div>
          </div>

          {/* Bars */}
          <div className="flex gap-2 bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2">
            {/* Fuel */}
            <div className="flex flex-col items-center gap-0.5">
              <div className="text-[10px] text-gray-400">⛽ Fuel</div>
              <div className="w-20 h-2.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    fuelPct < 20 ? 'bg-red-500' : fuelPct < 50 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${fuelPct}%` }}
                />
              </div>
              <div className="text-[10px] text-gray-400">{Math.floor(fuelPct)}%</div>
            </div>

            {/* Damage */}
            <div className="flex flex-col items-center gap-0.5">
              <div className="text-[10px] text-gray-400">💥 Damage</div>
              <div className="w-20 h-2.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    damagePct > 70 ? 'bg-red-500' : damagePct > 40 ? 'bg-yellow-500' : 'bg-orange-500'
                  }`}
                  style={{ width: `${damagePct}%` }}
                />
              </div>
              <div className="text-[10px] text-gray-400">{Math.floor(damagePct)}%</div>
            </div>

            {/* Nitro */}
            {gameState.hasNitro && (
              <div className="flex flex-col items-center gap-0.5">
                <div className="text-[10px] text-gray-400">🔥 Nitro</div>
                <div className="w-20 h-2.5 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all duration-300"
                    style={{ width: `${nitroPct}%` }}
                  />
                </div>
                <div className="text-[10px] text-gray-400">{Math.floor(nitroPct)}%</div>
              </div>
            )}
          </div>
        </div>

        {/* Controls & Info */}
        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2 text-white text-xs space-y-0.5 max-w-44">
          <div className="text-gray-400 font-bold text-[10px] mb-1">CONTROLS</div>
          <div className="flex justify-between"><span className="text-gray-400">W/↑</span><span>Accelerate</span></div>
          <div className="flex justify-between"><span className="text-gray-400">S/↓</span><span>Brake/Reverse</span></div>
          <div className="flex justify-between"><span className="text-gray-400">A/D/←→</span><span>Steer</span></div>
          <div className="flex justify-between"><span className="text-gray-400">SPACE</span><span>Handbrake</span></div>
          <div className="flex justify-between"><span className="text-gray-400">SHIFT</span><span>Nitro</span></div>
          <div className="flex justify-between"><span className="text-gray-400">C</span><span>Camera</span></div>
          <div className="flex justify-between"><span className="text-gray-400">E</span><span>Mission</span></div>
          <div className="mt-1 text-[10px] text-gray-500">
            🔴 Gas Station &nbsp; 🔵 Repair Shop
          </div>
        </div>
      </div>
    </div>
  );
};

const StartScreen: React.FC = () => {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-auto"
      style={{ background: 'linear-gradient(135deg, rgba(0,0,0,0.85), rgba(10,20,40,0.9))' }}>
      <div className="text-center text-white max-w-lg px-6">
        <div className="text-6xl mb-4">🏎️</div>
        <h1 className="text-4xl font-black mb-2 bg-gradient-to-r from-red-400 via-yellow-400 to-green-400 bg-clip-text text-transparent">
          CITY DRIVE SIMULATOR
        </h1>
        <p className="text-gray-400 mb-6 text-sm">Open World Driving Experience</p>

        <div className="bg-white/5 backdrop-blur rounded-xl p-5 mb-6 text-left border border-white/10">
          <h3 className="text-sm font-bold text-yellow-400 mb-3 text-center">⌨️ Controls</h3>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-gray-400">W / ↑</span><span>Accelerate</span></div>
            <div className="flex justify-between"><span className="text-gray-400">S / ↓</span><span>Brake</span></div>
            <div className="flex justify-between"><span className="text-gray-400">A D / ← →</span><span>Steer</span></div>
            <div className="flex justify-between"><span className="text-gray-400">SPACE</span><span>Handbrake</span></div>
            <div className="flex justify-between"><span className="text-gray-400">SHIFT</span><span>Nitro</span></div>
            <div className="flex justify-between"><span className="text-gray-400">C</span><span>Camera</span></div>
            <div className="flex justify-between"><span className="text-gray-400">E</span><span>Accept Mission</span></div>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur rounded-xl p-4 mb-6 border border-white/10">
          <h3 className="text-sm font-bold text-green-400 mb-2">🎯 Missions</h3>
          <div className="grid grid-cols-3 gap-2 text-xs text-gray-300">
            <span>📦 Delivery</span>
            <span>🚕 Taxi</span>
            <span>🏁 Race</span>
            <span>🅿️ Parking</span>
            <span>👔 VIP</span>
            <span>🚨 Emergency</span>
          </div>
        </div>

        <div className="animate-pulse">
          <div className="bg-gradient-to-r from-red-600 to-orange-500 rounded-lg px-8 py-3 text-lg font-bold inline-block shadow-lg shadow-red-500/30">
            Press ENTER to Start
          </div>
        </div>

        <div className="mt-4 text-xs text-gray-500">
          Explore the city • Complete missions • Earn money • Drive fast!
        </div>
      </div>
    </div>
  );
};

export default HUD;
