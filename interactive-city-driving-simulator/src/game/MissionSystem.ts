import * as THREE from 'three';
import { CityBuilder } from './CityBuilder';
import {
  MissionType, type Mission, type Vector2D,
  GRID_SIZE, CELL_SIZE, ROAD_HALF,
} from './types';

let missionIdCounter = 0;

export class MissionSystem {
  private city: CityBuilder;
  public availableMissions: Mission[] = [];
  public activeMission: Mission | null = null;
  private completedCount: number = 0;
  private missionMarkers: THREE.Group[] = [];
  private scene: THREE.Scene | null = null;

  constructor(city: CityBuilder) {
    this.city = city;
  }

  setScene(scene: THREE.Scene) {
    this.scene = scene;
  }

  generateMissions() {
    // Generate a fresh set of available missions
    this.availableMissions = [];

    const types = [MissionType.DELIVERY, MissionType.TAXI, MissionType.RACE, MissionType.PARKING, MissionType.VIP, MissionType.EMERGENCY];

    for (let i = 0; i < 5; i++) {
      const type = types[i % types.length];
      const mission = this.createMission(type);
      if (mission) {
        this.availableMissions.push(mission);
        this.createMissionMarker(mission.startX, mission.startZ, 0x00ff88);
      }
    }
  }

  private createMission(type: MissionType): Mission | null {
    const start = this.city.getRandomIntersection();
    const target = this.city.getRandomIntersection();

    // Ensure start and target are sufficiently apart
    let attempts = 0;
    while (Math.abs(start.x - target.x) + Math.abs(start.z - target.z) < CELL_SIZE * 2 && attempts < 20) {
      target.x = this.city.getRandomIntersection().x;
      target.z = this.city.getRandomIntersection().z;
      attempts++;
    }

    const dist = Math.sqrt((start.x - target.x) ** 2 + (start.z - target.z) ** 2);

    let title = '';
    let description = '';
    let timeLimit = 0;
    let reward = 0;
    let scoreReward = 0;
    let damageLimit = 100;
    let checkpoints: Vector2D[] = [];

    switch (type) {
      case MissionType.DELIVERY:
        title = `Delivery #${++missionIdCounter}`;
        description = `Deliver a package across town.`;
        timeLimit = 40 + dist * 0.3;
        reward = Math.floor(150 + dist * 1.5);
        scoreReward = 50;
        checkpoints = [target];
        break;
      case MissionType.TAXI:
        title = `Taxi Ride #${++missionIdCounter}`;
        description = `Pick up a passenger and drive them safely.`;
        timeLimit = 50 + dist * 0.3;
        reward = Math.floor(200 + dist * 2);
        scoreReward = 75;
        damageLimit = 70;
        checkpoints = [target];
        break;
      case MissionType.RACE: {
        title = `Checkpoint Race #${++missionIdCounter}`;
        description = `Race through all checkpoints!`;
        const numCheckpoints = 3 + Math.floor(Math.random() * 3);
        checkpoints = [];
        for (let c = 0; c < numCheckpoints; c++) {
          checkpoints.push(this.city.getRandomIntersection());
        }
        const totalDist = dist + numCheckpoints * 80;
        timeLimit = 30 + totalDist * 0.2;
        reward = Math.floor(300 + numCheckpoints * 100);
        scoreReward = 100;
        break;
      }
      case MissionType.PARKING:
        title = `Parking Challenge #${++missionIdCounter}`;
        description = `Park precisely at the marked location.`;
        timeLimit = 30 + dist * 0.2;
        reward = Math.floor(100 + dist);
        scoreReward = 40;
        checkpoints = [target];
        break;
      case MissionType.VIP:
        title = `VIP Transport #${++missionIdCounter}`;
        description = `Transport VIP safely. Minimal damage allowed!`;
        timeLimit = 45 + dist * 0.25;
        reward = Math.floor(400 + dist * 2.5);
        scoreReward = 150;
        damageLimit = 25;
        checkpoints = [target];
        break;
      case MissionType.EMERGENCY:
        title = `Emergency Response #${++missionIdCounter}`;
        description = `Rush to the emergency location ASAP!`;
        timeLimit = 20 + dist * 0.15;
        reward = Math.floor(350 + dist * 2);
        scoreReward = 120;
        checkpoints = [target];
        break;
    }

    return {
      id: `mission_${missionIdCounter}_${Date.now()}`,
      type,
      title,
      description,
      startPos: start,
      targetPos: target,
      checkpoints,
      currentCheckpoint: 0,
      timeLimit,
      timeRemaining: timeLimit,
      reward,
      scoreReward,
      isActive: false,
      isCompleted: false,
      isFailed: false,
      damageLimit,
      startX: start.x,
      startZ: start.z,
      targetX: target.x,
      targetZ: target.z,
    };
  }

  private createMissionMarker(x: number, z: number, color: number) {
    if (!this.scene) return;

    const group = new THREE.Group();

    // Floating diamond marker
    const diamondGeo = new THREE.OctahedronGeometry(1, 0);
    const diamondMat = new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.3, transparent: true, opacity: 0.8 });
    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.position.y = 5;
    diamond.castShadow = true;
    group.add(diamond);

    // Vertical beam
    const beamGeo = new THREE.CylinderGeometry(0.1, 0.1, 5, 6);
    const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 2.5;
    group.add(beam);

    // Ring on ground
    const ringGeo = new THREE.RingGeometry(2, 2.3, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.5 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.missionMarkers.push(group);
  }

  clearMissionMarkers() {
    if (!this.scene) return;
    for (const marker of this.missionMarkers) {
      this.scene.remove(marker);
    }
    this.missionMarkers = [];
  }

  acceptNearbyMission(playerX: number, playerZ: number): Mission | null {
    const acceptRadius = 12;

    for (let i = 0; i < this.availableMissions.length; i++) {
      const m = this.availableMissions[i];
      const dx = playerX - m.startX;
      const dz = playerZ - m.startZ;
      if (dx * dx + dz * dz < acceptRadius * acceptRadius) {
        // Accept this mission
        m.isActive = true;
        this.activeMission = m;
        this.availableMissions.splice(i, 1);
        this.clearMissionMarkers();

        // Create target markers
        if (m.checkpoints.length > m.currentCheckpoint) {
          const cp = m.checkpoints[m.currentCheckpoint];
          this.createMissionMarker(cp.x, cp.z, 0xffaa00);
        }

        // Re-create remaining available mission markers
        for (const am of this.availableMissions) {
          this.createMissionMarker(am.startX, am.startZ, 0x00ff88);
        }

        return m;
      }
    }
    return null;
  }

  update(playerPos: Vector2D, delta: number): { completed: boolean; failed: boolean; reward: number; scoreReward: number; message: string } | null {
    if (!this.activeMission) return null;

    const mission = this.activeMission;
    mission.timeRemaining -= delta;

    // Check time out
    if (mission.timeRemaining <= 0) {
      mission.isFailed = true;
      mission.isActive = false;
      const result = { completed: false, failed: true, reward: 0, scoreReward: 0, message: `Mission "${mission.title}" failed! Time ran out.` };
      this.activeMission = null;
      this.clearMissionMarkers();
      for (const am of this.availableMissions) {
        this.createMissionMarker(am.startX, am.startZ, 0x00ff88);
      }
      return result;
    }

    // Check if reached current checkpoint
    const cp = mission.checkpoints[mission.currentCheckpoint];
    const dx = playerPos.x - cp.x;
    const dz = playerPos.z - cp.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    const reachDist = mission.type === MissionType.PARKING ? 3 : 6;

    if (dist < reachDist) {
      mission.currentCheckpoint++;

      if (mission.currentCheckpoint >= mission.checkpoints.length) {
        // Mission completed!
        mission.isCompleted = true;
        mission.isActive = false;
        const timeBonus = Math.floor(mission.timeRemaining * 5);
        const totalReward = mission.reward + timeBonus;
        const totalScore = mission.scoreReward + Math.floor(mission.timeRemaining * 2);
        const result = {
          completed: true,
          failed: false,
          reward: totalReward,
          scoreReward: totalScore,
          message: `Mission "${mission.title}" completed! +$${totalReward}`,
        };
        this.activeMission = null;
        this.completedCount++;
        this.clearMissionMarkers();
        for (const am of this.availableMissions) {
          this.createMissionMarker(am.startX, am.startZ, 0x00ff88);
        }
        return result;
      } else {
        // Next checkpoint
        this.clearMissionMarkers();
        const nextCp = mission.checkpoints[mission.currentCheckpoint];
        this.createMissionMarker(nextCp.x, nextCp.z, 0xffaa00);
        for (const am of this.availableMissions) {
          this.createMissionMarker(am.startX, am.startZ, 0x00ff88);
        }
      }
    }

    return null;
  }

  checkDamageFail(damage: number): boolean {
    if (!this.activeMission) return false;
    if (damage >= this.activeMission.damageLimit) {
      this.activeMission.isFailed = true;
      this.activeMission.isActive = false;
      this.activeMission = null;
      this.clearMissionMarkers();
      for (const am of this.availableMissions) {
        this.createMissionMarker(am.startX, am.startZ, 0x00ff88);
      }
      return true;
    }
    return false;
  }

  getActiveMission(): Mission | null {
    return this.activeMission;
  }

  getAvailableMissions(): Mission[] {
    return this.availableMissions;
  }

  getMissionMarkerPositions(): Vector2D[] {
    const positions: Vector2D[] = [];
    for (const m of this.availableMissions) {
      positions.push({ x: m.startX, z: m.startZ });
    }
    if (this.activeMission && this.activeMission.checkpoints.length > this.activeMission.currentCheckpoint) {
      const cp = this.activeMission.checkpoints[this.activeMission.currentCheckpoint];
      positions.push({ x: cp.x, z: cp.z });
    }
    return positions;
  }

  getCompletedCount(): number {
    return this.completedCount;
  }

  animateMarkers(time: number) {
    for (const marker of this.missionMarkers) {
      // Float and rotate markers
      if (marker.children[0]) {
        marker.children[0].position.y = 5 + Math.sin(time * 2) * 0.5;
        marker.children[0].rotation.y = time * 1.5;
      }
      if (marker.children[2]) {
        marker.children[2].rotation.z = time * 0.5;
      }
    }
  }

  refreshMissions() {
    if (this.availableMissions.length < 3) {
      while (this.availableMissions.length < 5) {
        const type = [MissionType.DELIVERY, MissionType.TAXI, MissionType.RACE, MissionType.PARKING, MissionType.VIP, MissionType.EMERGENCY][Math.floor(Math.random() * 6)];
        const mission = this.createMission(type);
        if (mission) {
          this.availableMissions.push(mission);
          this.createMissionMarker(mission.startX, mission.startZ, 0x00ff88);
        }
      }
    }
  }
}
