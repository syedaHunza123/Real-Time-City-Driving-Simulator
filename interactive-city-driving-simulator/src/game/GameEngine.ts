import * as THREE from 'three';
import { CityBuilder } from './CityBuilder';
import { VehicleController } from './VehicleController';
import { TrafficSystem } from './TrafficSystem';
import { MissionSystem } from './MissionSystem';
import {
  type GameState, type VehicleInput, type GameNotification,
  CELL_SIZE, ROAD_HALF, CITY_SIZE,
  INITIAL_MONEY, INITIAL_FUEL, MAX_FUEL, FUEL_CONSUMPTION_RATE,
  MAX_DAMAGE, MAX_NITRO,
} from './types';

export class GameEngine {
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private clock!: THREE.Clock;

  private city!: CityBuilder;
  private playerVehicle!: VehicleController;
  private trafficSystem!: TrafficSystem;
  private missionSystem!: MissionSystem;

  private keys: Record<string, boolean> = {};
  private cameraMode: number = 0;
  private cameraTarget = new THREE.Vector3();
  private cameraPosition = new THREE.Vector3();

  private fuel: number = INITIAL_FUEL;
  private damage: number = 0;
  private money: number = INITIAL_MONEY;
  private score: number = 0;
  private reputation: number = 50;
  private wantedLevel: number = 0;

  private timeOfDay: number = 12;
  private weather: 'clear' | 'rain' | 'fog' = 'clear';
  private weatherTimer: number = 45;

  private sunLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private rainParticles: THREE.Points | null = null;
  private rainPositions!: Float32Array;

  private animationId: number = 0;
  private isRunning: boolean = false;
  private isStarted: boolean = false;
  private totalTime: number = 0;

  private notifications: GameNotification[] = [];
  private missionRefreshTimer: number = 30;

  private container: HTMLElement;

  public onStateChange: ((state: GameState) => void) | null = null;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundResize = this.onResize.bind(this);
    this.init();
  }

  private init() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);
    this.scene.fog = new THREE.Fog(0x87CEEB, 80, 300);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      65,
      this.container.clientWidth / this.container.clientHeight,
      0.5,
      500
    );

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.container.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock(false);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(0x606080, 0.7);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    this.sunLight.position.set(100, 150, 80);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 400;
    const shadowSize = 80;
    this.sunLight.shadow.camera.left = -shadowSize;
    this.sunLight.shadow.camera.right = shadowSize;
    this.sunLight.shadow.camera.top = shadowSize;
    this.sunLight.shadow.camera.bottom = -shadowSize;
    this.sunLight.shadow.bias = -0.001;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Hemisphere light for nicer ambient
    const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x3a7d44, 0.3);
    this.scene.add(hemiLight);

    // Build City
    this.city = new CityBuilder(this.scene);
    this.city.build();

    // Player Vehicle - start at a road intersection
    const startX = 2 * CELL_SIZE + ROAD_HALF;
    const startZ = 2 * CELL_SIZE + ROAD_HALF;
    this.playerVehicle = new VehicleController(this.scene, 0xcc2222, startX, startZ);

    // Traffic System
    this.trafficSystem = new TrafficSystem(this.scene, this.city);
    this.trafficSystem.spawnVehicles(12);

    // Mission System
    this.missionSystem = new MissionSystem(this.city);
    this.missionSystem.setScene(this.scene);
    this.missionSystem.generateMissions();

    // Rain particles (initially hidden)
    this.createRainSystem();

    // Initial camera position
    this.cameraPosition.set(startX, 8, startZ - 14);
    this.cameraTarget.set(startX, 0, startZ);
    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraTarget);

    // Input
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
  }

  private createRainSystem() {
    const rainCount = 3000;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 200;
      this.rainPositions[i * 3 + 1] = Math.random() * 80;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 200;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0xaaaacc, size: 0.15, transparent: true, opacity: 0 });
    this.rainParticles = new THREE.Points(rainGeo, rainMat);
    this.scene.add(this.rainParticles);
  }

  private onKeyDown(e: KeyboardEvent) {
    this.keys[e.key.toLowerCase()] = true;

    if (e.key.toLowerCase() === 'c') {
      this.cameraMode = (this.cameraMode + 1) % 3;
    }

    if (e.key.toLowerCase() === 'e' && this.isStarted) {
      if (!this.missionSystem.getActiveMission()) {
        const pos = this.playerVehicle.getPosition();
        const accepted = this.missionSystem.acceptNearbyMission(pos.x, pos.z);
        if (accepted) {
          this.addNotification(`Mission accepted: ${accepted.title}`, 'info');
        }
      }
    }

    if (e.key === 'Enter' && !this.isStarted) {
      this.isStarted = true;
      this.addNotification('Welcome to the city! Drive to green markers for missions.', 'info');
      this.addNotification('WASD/Arrows: Drive | C: Camera | E: Accept Mission', 'info');
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys[e.key.toLowerCase()] = false;
  }

  private onResize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  start() {
    this.isRunning = true;
    this.clock.start();
    this.gameLoop();
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.stop();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.renderer.dispose();
    if (this.container.contains(this.renderer.domElement)) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private gameLoop() {
    if (!this.isRunning) return;
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.totalTime += delta;

    if (this.isStarted) {
      this.update(delta);
    }

    // Animate mission markers even when not started
    this.missionSystem.animateMarkers(this.totalTime);

    this.render();
    this.emitState();

    this.animationId = requestAnimationFrame(() => this.gameLoop());
  }

  private update(delta: number) {
    // Vehicle input
    const input: VehicleInput = {
      accelerate: !!(this.keys['w'] || this.keys['arrowup']),
      brake: !!(this.keys['s'] || this.keys['arrowdown']),
      steerLeft: !!(this.keys['a'] || this.keys['arrowleft']),
      steerRight: !!(this.keys['d'] || this.keys['arrowright']),
      handbrake: !!this.keys[' '],
      nitro: !!(this.keys['shift'] && this.playerVehicle.getHasNitro()),
    };

    // Update player vehicle
    if (this.fuel > 0) {
      this.playerVehicle.update(delta, input);
    } else {
      this.playerVehicle.update(delta, { ...input, accelerate: false, nitro: false });
    }

    // Fuel consumption
    const speed = Math.abs(this.playerVehicle.getSpeed());
    this.fuel -= speed * FUEL_CONSUMPTION_RATE * delta;
    if (this.fuel < 0) {
      this.fuel = 0;
      if (speed > 0.5) {
        this.addNotification('Out of fuel! Find a gas station!', 'danger');
      }
    }

    const pos = this.playerVehicle.getPosition();

    // Building collisions
    const collision = this.city.checkCollision(pos.x, pos.z, 1.3);
    if (collision.collided) {
      this.playerVehicle.handleCollision(collision.nx, collision.nz, collision.pen);
      const dmg = Math.min(5, speed * 0.3);
      this.damage = Math.min(MAX_DAMAGE, this.damage + dmg);
      this.playerVehicle.setDamage(this.damage);
      if (dmg > 2) this.addNotification('Crash! Vehicle damaged!', 'warning');
    }

    // Traffic collisions
    const trafficHits = this.trafficSystem.checkCollisions(pos.x, pos.z, 2.5);
    if (trafficHits.length > 0) {
      for (const hit of trafficHits) {
        this.playerVehicle.applyCollisionForce(hit.x, hit.z);
      }
      const dmg = Math.min(4, speed * 0.25);
      this.damage = Math.min(MAX_DAMAGE, this.damage + dmg);
      this.playerVehicle.setDamage(this.damage);
      this.wantedLevel = Math.min(5, this.wantedLevel + 0.3);
      if (dmg > 1.5) this.addNotification('Collision with traffic!', 'warning');
    }

    // Gas station refueling
    if (this.city.isNearGasStation(pos.x, pos.z, 8) && speed < 3) {
      if (this.fuel < MAX_FUEL) {
        this.fuel = Math.min(MAX_FUEL, this.fuel + 15 * delta);
      }
    }

    // Repair shop
    if (this.city.isNearRepairShop(pos.x, pos.z, 8) && speed < 3) {
      if (this.damage > 0) {
        const repairRate = 10 * delta;
        this.damage = Math.max(0, this.damage - repairRate);
        this.playerVehicle.setDamage(this.damage);
        this.money -= 15 * delta;
      }
    }

    // Update systems
    this.trafficSystem.update(delta);
    this.city.updateTrafficLights(delta);

    // Mission update
    const missionResult = this.missionSystem.update(pos, delta);
    if (missionResult) {
      if (missionResult.completed) {
        this.money += missionResult.reward;
        this.score += missionResult.scoreReward;
        this.reputation = Math.min(100, this.reputation + 3);
        this.addNotification(missionResult.message, 'success');
      } else if (missionResult.failed) {
        this.reputation = Math.max(0, this.reputation - 5);
        this.addNotification(missionResult.message, 'danger');
      }
    }

    // Check mission damage fail
    if (this.missionSystem.checkDamageFail(this.damage)) {
      this.addNotification('Mission failed! Vehicle too damaged!', 'danger');
      this.reputation = Math.max(0, this.reputation - 5);
    }

    // Refresh missions periodically
    this.missionRefreshTimer -= delta;
    if (this.missionRefreshTimer <= 0) {
      this.missionRefreshTimer = 20 + Math.random() * 15;
      this.missionSystem.refreshMissions();
    }

    // Traffic violations
    this.checkViolations(pos, speed);

    // Wanted level decay
    if (this.wantedLevel > 0) {
      this.wantedLevel = Math.max(0, this.wantedLevel - 0.03 * delta);
    }

    // Day/night cycle
    this.timeOfDay += delta * 0.015;
    if (this.timeOfDay >= 24) this.timeOfDay -= 24;
    this.updateLighting();

    // Weather
    this.weatherTimer -= delta;
    if (this.weatherTimer <= 0) {
      this.updateWeather();
      this.weatherTimer = 40 + Math.random() * 80;
    }

    // Camera
    this.updateCamera(delta);

    // Shadow follow
    this.sunLight.position.set(pos.x + 60, 120, pos.z + 40);
    this.sunLight.target.position.set(pos.x, 0, pos.z);

    // Rain follow player
    if (this.rainParticles) {
      this.rainParticles.position.set(pos.x, 0, pos.z);
    }

    // Clean old notifications
    const now = Date.now();
    this.notifications = this.notifications.filter(n => now - n.time < 5000);
  }

  private checkViolations(pos: { x: number; z: number }, speed: number) {
    // Speed check near intersections
    if (speed > 30) {
      const intersection = this.city.getIntersectionNear(pos.x, pos.z, 15);
      if (intersection) {
        this.wantedLevel = Math.min(5, this.wantedLevel + 0.01);
      }
    }

    // Red light check
    const intersection = this.city.getIntersectionNear(pos.x, pos.z, 8);
    if (intersection && speed > 5) {
      const isOnNS = this.isOnNSRoad(pos.x, pos.z);
      const hasGreen = isOnNS ? intersection.nsGreen : !intersection.nsGreen;
      if (!hasGreen && !this.city.isYellowPhase(intersection.gridI, intersection.gridJ)) {
        // Running a red light
        this.wantedLevel = Math.min(5, this.wantedLevel + 0.02);
      }
    }
  }

  private isOnNSRoad(x: number, _z: number): boolean {
    for (let i = 0; i <= 6; i++) {
      const roadCenter = i * CELL_SIZE + ROAD_HALF;
      if (Math.abs(x - roadCenter) < ROAD_HALF) return true;
    }
    return false;
  }

  private updateLighting() {
    const t = this.timeOfDay;
    let sunIntensity: number;
    let ambientIntensity: number;
    let skyColor: THREE.Color;
    let fogColor: THREE.Color;

    if (t >= 6 && t < 8) {
      // Sunrise
      const f = (t - 6) / 2;
      sunIntensity = f * 1.2;
      ambientIntensity = 0.2 + f * 0.5;
      skyColor = new THREE.Color(0x87CEEB).lerp(new THREE.Color(0xff8844), 1 - f);
      fogColor = skyColor.clone();
    } else if (t >= 8 && t < 17) {
      // Day
      sunIntensity = 1.2;
      ambientIntensity = 0.7;
      skyColor = new THREE.Color(0x87CEEB);
      fogColor = new THREE.Color(0x87CEEB);
    } else if (t >= 17 && t < 20) {
      // Sunset
      const f = (t - 17) / 3;
      sunIntensity = 1.2 * (1 - f);
      ambientIntensity = 0.7 - f * 0.5;
      skyColor = new THREE.Color(0x87CEEB).lerp(new THREE.Color(0xff6633), f);
      fogColor = skyColor.clone();
    } else {
      // Night
      sunIntensity = 0.08;
      ambientIntensity = 0.15;
      skyColor = new THREE.Color(0x0a0a2a);
      fogColor = new THREE.Color(0x0a0a1a);
    }

    this.sunLight.intensity = sunIntensity;
    this.ambientLight.intensity = ambientIntensity;
    this.scene.background = skyColor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color = fogColor;
    }

    // Adjust fog for weather
    if (this.scene.fog instanceof THREE.Fog) {
      if (this.weather === 'fog') {
        this.scene.fog.near = 30;
        this.scene.fog.far = 120;
      } else if (this.weather === 'rain') {
        this.scene.fog.near = 50;
        this.scene.fog.far = 200;
      } else {
        this.scene.fog.near = 80;
        this.scene.fog.far = 300;
      }
    }
  }

  private updateWeather() {
    const roll = Math.random();
    if (roll < 0.5) {
      this.weather = 'clear';
    } else if (roll < 0.8) {
      this.weather = 'rain';
    } else {
      this.weather = 'fog';
    }

    if (this.rainParticles) {
      const mat = this.rainParticles.material as THREE.PointsMaterial;
      mat.opacity = this.weather === 'rain' ? 0.6 : 0;
    }
  }

  private updateCamera(delta: number) {
    const pos = this.playerVehicle.getPosition();
    const rotation = this.playerVehicle.getRotation();
    const speed = this.playerVehicle.getSpeed();

    const forward = { x: Math.sin(rotation), z: Math.cos(rotation) };

    let targetPos: THREE.Vector3;
    let targetLookAt: THREE.Vector3;

    switch (this.cameraMode) {
      case 0: {
        // Third person
        const dist = 12 + Math.abs(speed) * 0.05;
        const height = 5 + Math.abs(speed) * 0.03;
        targetPos = new THREE.Vector3(
          pos.x - forward.x * dist,
          height,
          pos.z - forward.z * dist
        );
        targetLookAt = new THREE.Vector3(
          pos.x + forward.x * 5,
          1,
          pos.z + forward.z * 5
        );
        break;
      }
      case 1: {
        // First person
        targetPos = new THREE.Vector3(
          pos.x + forward.x * 0.8,
          1.6,
          pos.z + forward.z * 0.8
        );
        targetLookAt = new THREE.Vector3(
          pos.x + forward.x * 50,
          1.5,
          pos.z + forward.z * 50
        );
        break;
      }
      case 2: {
        // Top-down
        targetPos = new THREE.Vector3(pos.x, 60, pos.z + 5);
        targetLookAt = new THREE.Vector3(pos.x, 0, pos.z);
        break;
      }
      default: {
        targetPos = new THREE.Vector3(pos.x, 8, pos.z - 14);
        targetLookAt = new THREE.Vector3(pos.x, 0, pos.z);
      }
    }

    const lerpSpeed = this.cameraMode === 1 ? 0.15 : 0.06;
    this.cameraPosition.lerp(targetPos, lerpSpeed);
    this.cameraTarget.lerp(targetLookAt, lerpSpeed);
    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraTarget);
  }

  private addNotification(message: string, type: 'info' | 'success' | 'warning' | 'danger') {
    this.notifications.push({ message, type, time: Date.now() });
    if (this.notifications.length > 8) {
      this.notifications.shift();
    }
  }

  private emitState() {
    if (!this.onStateChange) return;

    const pos = this.playerVehicle.getPosition();
    const mission = this.missionSystem.getActiveMission();
    const markers = this.missionSystem.getMissionMarkerPositions();

    const state: GameState = {
      speed: Math.abs(this.playerVehicle.getSpeed()),
      maxSpeed: this.playerVehicle.getMaxSpeed(),
      fuel: this.fuel,
      maxFuel: MAX_FUEL,
      damage: this.damage,
      money: Math.floor(this.money),
      score: this.score,
      reputation: this.reputation,
      wantedLevel: this.wantedLevel,
      currentMission: mission,
      availableMissions: this.missionSystem.getAvailableMissions(),
      notifications: [...this.notifications],
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      cameraMode: this.cameraMode,
      playerPosition: pos,
      playerRotation: this.playerVehicle.getRotation(),
      npcPositions: this.trafficSystem.getNPCPositions(),
      missionMarkers: markers,
      isGameOver: this.damage >= MAX_DAMAGE,
      vehicleName: 'Sport Sedan',
      engineLevel: this.playerVehicle.getEngineLevel(),
      hasNitro: this.playerVehicle.getHasNitro(),
      nitroFuel: this.playerVehicle.getNitroFuel(),
      maxNitro: MAX_NITRO,
      isStarted: this.isStarted,
      totalMissionsCompleted: this.missionSystem.getCompletedCount(),
    };

    this.onStateChange(state);
  }

  private render() {
    // Update rain particles
    if (this.rainParticles && this.weather === 'rain') {
      const positions = this.rainParticles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i++) {
        let y = positions.getY(i);
        y -= 60 * (1 / 60);
        if (y < 0) y = 60 + Math.random() * 20;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }

  getIsStarted(): boolean {
    return this.isStarted;
  }
}
