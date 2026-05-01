import * as THREE from 'three';
import { CityBuilder } from './CityBuilder';
import { NPC_CAR_COLORS, GRID_SIZE, CELL_SIZE, ROAD_HALF, ROAD_WIDTH, TRAFFIC_SPEED_MIN, TRAFFIC_SPEED_MAX } from './types';

interface NPCVehicle {
  mesh: THREE.Group;
  speed: number;
  maxSpeed: number;
  roadAxis: 'x' | 'z';
  roadIndex: number;
  direction: number;
  position: number;
  laneOffset: number;
  waiting: boolean;
}

export class TrafficSystem {
  private scene: THREE.Scene;
  private city: CityBuilder;
  private vehicles: NPCVehicle[] = [];
  private pedestrianMeshes: THREE.Group[] = [];
  private pedestrianData: { x: number; z: number; targetX: number; targetZ: number; speed: number; mesh: THREE.Group }[] = [];

  constructor(scene: THREE.Scene, city: CityBuilder) {
    this.scene = scene;
    this.city = city;
  }

  spawnVehicles(count: number) {
    for (let i = 0; i < count; i++) {
      this.spawnVehicle();
    }
    this.spawnPedestrians(10);
  }

  private spawnVehicle() {
    const color = NPC_CAR_COLORS[Math.floor(Math.random() * NPC_CAR_COLORS.length)];
    const mesh = this.createNPCcarMesh(color);

    const isNS = Math.random() > 0.5;
    const roadAxis: 'x' | 'z' = isNS ? 'x' : 'z';
    const roadIndex = Math.floor(Math.random() * (GRID_SIZE + 1));
    const direction = Math.random() > 0.5 ? 1 : -1;
    const laneOffset = direction * 3;

    const maxRoads = GRID_SIZE + 1;
    const roadPos = roadIndex * CELL_SIZE + ROAD_HALF;
    const roadLimit = GRID_SIZE * CELL_SIZE + ROAD_WIDTH;

    const npc: NPCVehicle = {
      mesh,
      speed: TRAFFIC_SPEED_MIN + Math.random() * (TRAFFIC_SPEED_MAX - TRAFFIC_SPEED_MIN),
      maxSpeed: TRAFFIC_SPEED_MIN + Math.random() * (TRAFFIC_SPEED_MAX - TRAFFIC_SPEED_MIN),
      roadAxis,
      roadIndex,
      direction,
      position: ROAD_WIDTH + Math.random() * (roadLimit - ROAD_WIDTH * 2),
      laneOffset,
      waiting: false,
    };

    if (roadAxis === 'x') {
      mesh.position.set(roadPos + laneOffset, 0, npc.position);
    } else {
      mesh.position.set(npc.position, 0, roadPos + laneOffset);
    }

    const angle = roadAxis === 'x' ? (direction > 0 ? 0 : Math.PI) : (direction > 0 ? Math.PI / 2 : -Math.PI / 2);
    mesh.rotation.y = angle;

    this.scene.add(mesh);
    this.vehicles.push(npc);
  }

  private createNPCcarMesh(color: number): THREE.Group {
    const group = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(1.8, 0.65, 3.6);
    const bodyMat = new THREE.MeshPhongMaterial({ color, shininess: 60 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.5;
    body.castShadow = true;
    group.add(body);

    const roofGeo = new THREE.BoxGeometry(1.5, 0.5, 1.8);
    const roofColor = new THREE.Color(color).multiplyScalar(0.85).getHex();
    const roofMat = new THREE.MeshPhongMaterial({ color: roofColor });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 1.05, -0.15);
    roof.castShadow = true;
    group.add(roof);

    const windshieldGeo = new THREE.BoxGeometry(1.4, 0.45, 0.06);
    const windshieldMat = new THREE.MeshPhongMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.5 });
    const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
    windshield.position.set(0, 1.0, 0.75);
    windshield.rotation.x = -0.2;
    group.add(windshield);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8);
    const wheelMat = new THREE.MeshPhongMaterial({ color: 0x1a1a1a });
    for (const [wx, wz] of [[-0.85, 1.1], [0.85, 1.1], [-0.85, -1.1], [0.85, -1.1]]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wx, 0.28, wz);
      wheel.rotation.z = Math.PI / 2;
      group.add(wheel);
    }

    const hlGeo = new THREE.BoxGeometry(0.3, 0.15, 0.06);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
    for (const hx of [-0.55, 0.55]) {
      const hl = new THREE.Mesh(hlGeo, hlMat);
      hl.position.set(hx, 0.5, 1.82);
      group.add(hl);
    }

    const tlGeo = new THREE.BoxGeometry(0.3, 0.15, 0.06);
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    for (const tx of [-0.55, 0.55]) {
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.position.set(tx, 0.5, -1.82);
      group.add(tl);
    }

    return group;
  }

  private spawnPedestrians(count: number) {
    for (let i = 0; i < count; i++) {
      const mesh = this.createPedestrianMesh();
      const roadIdx = Math.floor(Math.random() * (GRID_SIZE + 1));
      const roadPos = roadIdx * CELL_SIZE + ROAD_HALF;
      const sidewalk = (Math.random() > 0.5 ? 1 : -1) * (ROAD_HALF + 1.5);
      const along = ROAD_WIDTH + Math.random() * (GRID_SIZE * CELL_SIZE - ROAD_WIDTH * 2);

      const isNS = Math.random() > 0.5;
      const startX = isNS ? roadPos + sidewalk : along;
      const startZ = isNS ? along : roadPos + sidewalk;

      const walkDir = Math.random() > 0.5 ? 1 : -1;
      const targetX = isNS ? startX : startX + walkDir * (20 + Math.random() * 40);
      const targetZ = isNS ? startZ + walkDir * (20 + Math.random() * 40) : startZ;

      mesh.position.set(startX, 0, startZ);
      this.scene.add(mesh);
      this.pedestrianMeshes.push(mesh);
      this.pedestrianData.push({
        x: startX, z: startZ,
        targetX, targetZ,
        speed: 1.5 + Math.random() * 2,
        mesh,
      });
    }
  }

  private createPedestrianMesh(): THREE.Group {
    const group = new THREE.Group();
    const skinColor = [0xf5c6a0, 0xd4a574, 0x8d6e4c, 0xf0d0b0][Math.floor(Math.random() * 4)];
    const clothColor = [0x3344aa, 0xaa3344, 0x33aa44, 0xaa8833, 0x8833aa, 0x33aaaa][Math.floor(Math.random() * 6)];

    // Body
    const bodyGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.9, 6);
    const bodyMat = new THREE.MeshPhongMaterial({ color: clothColor });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.75;
    group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const headMat = new THREE.MeshPhongMaterial({ color: skinColor });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.38;
    group.add(head);

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.5, 6);
    const legMat = new THREE.MeshPhongMaterial({ color: 0x333355 });
    for (const lx of [-0.1, 0.1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.25, 0);
      group.add(leg);
    }

    group.castShadow = true;
    return group;
  }

  update(delta: number) {
    const roadLimit = GRID_SIZE * CELL_SIZE + ROAD_WIDTH;

    for (const npc of this.vehicles) {
      // Check traffic lights ahead
      npc.waiting = false;
      const checkDist = 12;
      const currentPos = npc.position + npc.direction * checkDist;

      // Find nearest intersection ahead
      for (let i = 1; i < GRID_SIZE; i++) {
        const intersectionPos = i * CELL_SIZE + ROAD_HALF;
        if (npc.direction > 0 && currentPos > intersectionPos && npc.position < intersectionPos) {
          const isGreen = npc.roadAxis === 'x' ?
            this.city.isEWGreen(npc.roadIndex, i) :
            this.city.isNSGreen(npc.roadIndex, i);
          if (!isGreen) {
            npc.waiting = true;
            break;
          }
        } else if (npc.direction < 0 && currentPos < intersectionPos && npc.position > intersectionPos) {
          const isGreen = npc.roadAxis === 'x' ?
            this.city.isEWGreen(npc.roadIndex, i) :
            this.city.isNSGreen(npc.roadIndex, i);
          if (!isGreen) {
            npc.waiting = true;
            break;
          }
        }
      }

      // Check for vehicle ahead - simple distance check
      for (const other of this.vehicles) {
        if (other === npc) continue;
        if (other.roadAxis !== npc.roadAxis || other.roadIndex !== npc.roadIndex) continue;
        const dist = (other.position - npc.position) * npc.direction;
        if (dist > 0 && dist < 6) {
          npc.waiting = true;
          break;
        }
      }

      // Move vehicle
      const targetSpeed = npc.waiting ? 0 : npc.maxSpeed;
      npc.speed += (targetSpeed - npc.speed) * 2 * delta;

      npc.position += npc.speed * npc.direction * delta;

      // Respawn if out of bounds
      if (npc.position < -10 || npc.position > roadLimit + 10) {
        npc.position = npc.direction > 0 ? 5 : roadLimit - 5;
        npc.roadIndex = Math.floor(Math.random() * (GRID_SIZE + 1));
        npc.maxSpeed = TRAFFIC_SPEED_MIN + Math.random() * (TRAFFIC_SPEED_MAX - TRAFFIC_SPEED_MIN);
      }

      // Update mesh position
      const roadPos = npc.roadIndex * CELL_SIZE + ROAD_HALF;
      if (npc.roadAxis === 'x') {
        npc.mesh.position.set(roadPos + npc.laneOffset, 0, npc.position);
      } else {
        npc.mesh.position.set(npc.position, 0, roadPos + npc.laneOffset);
      }
    }

    // Update pedestrians
    for (const ped of this.pedestrianData) {
      const dx = ped.targetX - ped.x;
      const dz = ped.targetZ - ped.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < 2) {
        // Pick new target
        ped.targetX = ped.x + (Math.random() - 0.5) * 60;
        ped.targetZ = ped.z + (Math.random() - 0.5) * 60;
        ped.targetX = Math.max(5, Math.min(roadLimit - 5, ped.targetX));
        ped.targetZ = Math.max(5, Math.min(roadLimit - 5, ped.targetZ));
      } else {
        ped.x += (dx / dist) * ped.speed * delta;
        ped.z += (dz / dist) * ped.speed * delta;
      }

      ped.mesh.position.set(ped.x, 0, ped.z);
      if (dist > 0.1) {
        ped.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }
  }

  checkCollisions(px: number, pz: number, radius: number): { x: number; z: number }[] {
    const results: { x: number; z: number }[] = [];
    for (const npc of this.vehicles) {
      const dx = px - npc.mesh.position.x;
      const dz = pz - npc.mesh.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < radius + 2) {
        results.push({ x: npc.mesh.position.x, z: npc.mesh.position.z });
      }
    }
    return results;
  }

  getNPCPositions(): { x: number; z: number }[] {
    return this.vehicles.map(v => ({ x: v.mesh.position.x, z: v.mesh.position.z }));
  }

  destroy() {
    for (const npc of this.vehicles) {
      this.scene.remove(npc.mesh);
    }
    for (const ped of this.pedestrianData) {
      this.scene.remove(ped.mesh);
    }
  }
}
