import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import type { GameState } from './game/types';
import HUD from './components/HUD';

const initialState: GameState = {
  speed: 0,
  maxSpeed: 45,
  fuel: 100,
  maxFuel: 100,
  damage: 0,
  money: 1500,
  score: 0,
  reputation: 50,
  wantedLevel: 0,
  currentMission: null,
  availableMissions: [],
  notifications: [],
  timeOfDay: 12,
  weather: 'clear',
  cameraMode: 0,
  playerPosition: { x: 0, z: 0 },
  playerRotation: 0,
  npcPositions: [],
  missionMarkers: [],
  isGameOver: false,
  vehicleName: 'Sport Sedan',
  engineLevel: 1,
  hasNitro: false,
  nitroFuel: 0,
  maxNitro: 100,
  isStarted: false,
  totalMissionsCompleted: 0,
};

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [gameState, setGameState] = useState<GameState>(initialState);

  const handleStateChange = useCallback((state: GameState) => {
    setGameState(state);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const engine = new GameEngine(containerRef.current);
    engineRef.current = engine;
    engine.onStateChange = handleStateChange;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleStateChange]);

  return (
    <div className="w-screen h-screen overflow-hidden bg-black relative">
      <div ref={containerRef} className="w-full h-full" />
      <HUD gameState={gameState} />
    </div>
  );
}

export default App;
