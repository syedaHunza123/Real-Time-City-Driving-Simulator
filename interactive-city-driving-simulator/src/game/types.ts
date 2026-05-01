export interface Vector2D {
  x: number;
  z: number;
}

export interface VehicleInput {
  accelerate: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
  nitro: boolean;
}

export enum MissionType {
  DELIVERY = 'Delivery',
  TAXI = 'Taxi',
  RACE = 'Race',
  PARKING = 'Parking',
  VIP = 'VIP Transport',
  EMERGENCY = 'Emergency',
}

export interface Mission {
  id: string;
  type: MissionType;
  title: string;
  description: string;
  startPos: Vector2D;
  targetPos: Vector2D;
  checkpoints: Vector2D[];
  currentCheckpoint: number;
  timeLimit: number;
  timeRemaining: number;
  reward: number;
  scoreReward: number;
  isActive: boolean;
  isCompleted: boolean;
  isFailed: boolean;
  damageLimit: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
}

export interface GameState {
  speed: number;
  maxSpeed: number;
  fuel: number;
  maxFuel: number;
  damage: number;
  money: number;
  score: number;
  reputation: number;
  wantedLevel: number;
  currentMission: Mission | null;
  availableMissions: Mission[];
  notifications: GameNotification[];
  timeOfDay: number;
  weather: 'clear' | 'rain' | 'fog';
  cameraMode: number;
  playerPosition: Vector2D;
  playerRotation: number;
  npcPositions: Vector2D[];
  missionMarkers: Vector2D[];
  isGameOver: boolean;
  vehicleName: string;
  engineLevel: number;
  hasNitro: boolean;
  nitroFuel: number;
  maxNitro: number;
  isStarted: boolean;
  totalMissionsCompleted: number;
}

export interface GameNotification {
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  time: number;
}

export interface CollisionResult {
  collided: boolean;
  normalX: number;
  normalZ: number;
  penetration: number;
}

export interface BuildingData {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface GasStationData {
  x: number;
  z: number;
  radius: number;
}

export interface RepairShopData {
  x: number;
  z: number;
  radius: number;
}

export interface TrafficLightState {
  gridI: number;
  gridJ: number;
  nsGreen: boolean;
  timer: number;
  worldX: number;
  worldZ: number;
}

// === CONSTANTS ===
export const GRID_SIZE = 6;
export const BLOCK_SIZE = 46;
export const ROAD_WIDTH = 14;
export const CELL_SIZE = BLOCK_SIZE + ROAD_WIDTH;
export const CITY_SIZE = GRID_SIZE * CELL_SIZE + ROAD_WIDTH;
export const ROAD_HALF = ROAD_WIDTH / 2;
export const SIDEWALK_WIDTH = 2.5;

export const BASE_MAX_SPEED = 45;
export const BASE_ACCELERATION = 18;
export const BASE_BRAKE_FORCE = 30;
export const BASE_STEERING_SPEED = 2.2;
export const FRICTION = 0.97;
export const DRIFT_FRICTION = 0.93;
export const MAX_REVERSE_SPEED = 15;

export const INITIAL_MONEY = 1500;
export const INITIAL_FUEL = 100;
export const MAX_FUEL = 100;
export const FUEL_CONSUMPTION_RATE = 0.002;
export const MAX_DAMAGE = 100;
export const MAX_NITRO = 100;
export const NITRO_CONSUMPTION_RATE = 0.4;
export const NITRO_BOOST = 1.6;

export const MAX_TRAFFIC_VEHICLES = 12;
export const TRAFFIC_SPEED_MIN = 10;
export const TRAFFIC_SPEED_MAX = 20;
export const TRAFFIC_LIGHT_CYCLE = 7;

export const ROAD_COLOR = 0x383838;
export const SIDEWALK_COLOR = 0x888888;
export const GRASS_COLOR = 0x3a7d44;
export const BUILDING_COLORS = [0x7a8a9a, 0x8a7a6a, 0x6a8a6a, 0x9a8a7a, 0x7a7a8a, 0x8a9a7a, 0x6a7a8a, 0x9a7a6a];
export const NPC_CAR_COLORS = [0x2255cc, 0x22cc55, 0xcccc22, 0xcc8822, 0x8822cc, 0x22cccc, 0xcc22aa, 0xeeeeee, 0x44aa44, 0xaa4444];
