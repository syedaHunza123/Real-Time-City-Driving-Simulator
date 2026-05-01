import * as THREE from 'three';
import {
  GRID_SIZE, BLOCK_SIZE, ROAD_WIDTH, CELL_SIZE, CITY_SIZE, ROAD_HALF,
  SIDEWALK_WIDTH,
  ROAD_COLOR, SIDEWALK_COLOR, GRASS_COLOR, BUILDING_COLORS,
  TRAFFIC_LIGHT_CYCLE,
  type BuildingData, type GasStationData, type RepairShopData, type TrafficLightState, type Vector2D,
} from './types';

export class CityBuilder {
  private scene: THREE.Scene;
  public buildings: BuildingData[] = [];
  public gasStations: GasStationData[] = [];
  public repairShops: RepairShopData[] = [];
  public trafficLights: TrafficLightState[] = [];
  private trafficLightMeshes: Map<string, { redNS: THREE.Mesh; greenNS: THREE.Mesh; yellowNS: THREE.Mesh; redEW: THREE.Mesh; greenEW: THREE.Mesh; yellowEW: THREE.Mesh }> = new Map();
  public roadSegments: { x1: number; z1: number; x2: number; z2: number }[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  build() {
    this.createGround();
    this.createRoads();
    this.createBuildings();
    this.createTrafficLights();
    this.createSpecialLocations();
    this.createTrees();
    this.createStreetLamps();
  }

  private createGround() {
    const groundGeo = new THREE.PlaneGeometry(CITY_SIZE + 200, CITY_SIZE + 200);
    const groundMat = new THREE.MeshLambertMaterial({ color: GRASS_COLOR });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(CITY_SIZE / 2, -0.1, CITY_SIZE / 2);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  private createRoads() {
    const roadMat = new THREE.MeshLambertMaterial({ color: ROAD_COLOR });
    const sidewalkMat = new THREE.MeshLambertMaterial({ color: SIDEWALK_COLOR });
    const markingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const yellowMarkingMat = new THREE.MeshBasicMaterial({ color: 0xdddd44 });

    for (let i = 0; i <= GRID_SIZE; i++) {
      const pos = i * CELL_SIZE + ROAD_HALF;

      // North-South roads
      const nsRoadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, CITY_SIZE);
      const nsRoad = new THREE.Mesh(nsRoadGeo, roadMat);
      nsRoad.rotation.x = -Math.PI / 2;
      nsRoad.position.set(pos, 0.01, CITY_SIZE / 2);
      nsRoad.receiveShadow = true;
      this.scene.add(nsRoad);

      // Sidewalks for NS roads
      for (const side of [-1, 1]) {
        const swGeo = new THREE.BoxGeometry(SIDEWALK_WIDTH, 0.15, CITY_SIZE);
        const sw = new THREE.Mesh(swGeo, sidewalkMat);
        sw.position.set(pos + side * (ROAD_HALF + SIDEWALK_WIDTH / 2), 0.075, CITY_SIZE / 2);
        sw.receiveShadow = true;
        this.scene.add(sw);
      }

      // NS center line markings
      for (let d = 0; d < CITY_SIZE; d += 6) {
        const mkGeo = new THREE.PlaneGeometry(0.25, 3);
        const mk = new THREE.Mesh(mkGeo, yellowMarkingMat);
        mk.rotation.x = -Math.PI / 2;
        mk.position.set(pos, 0.02, d);
        this.scene.add(mk);
      }

      // East-West roads
      const ewRoadGeo = new THREE.PlaneGeometry(CITY_SIZE, ROAD_WIDTH);
      const ewRoad = new THREE.Mesh(ewRoadGeo, roadMat);
      ewRoad.rotation.x = -Math.PI / 2;
      ewRoad.position.set(CITY_SIZE / 2, 0.01, pos);
      ewRoad.receiveShadow = true;
      this.scene.add(ewRoad);

      // Sidewalks for EW roads
      for (const side of [-1, 1]) {
        const swGeo = new THREE.BoxGeometry(CITY_SIZE, 0.15, SIDEWALK_WIDTH);
        const sw = new THREE.Mesh(swGeo, sidewalkMat);
        sw.position.set(CITY_SIZE / 2, 0.075, pos + side * (ROAD_HALF + SIDEWALK_WIDTH / 2));
        sw.receiveShadow = true;
        this.scene.add(sw);
      }

      // EW center line markings
      for (let d = 0; d < CITY_SIZE; d += 6) {
        const mkGeo = new THREE.PlaneGeometry(3, 0.25);
        const mk = new THREE.Mesh(mkGeo, yellowMarkingMat);
        mk.rotation.x = -Math.PI / 2;
        mk.position.set(d, 0.02, pos);
        this.scene.add(mk);
      }

      // Build road segments for AI navigation
      if (i < GRID_SIZE) {
        const roadCenter = i * CELL_SIZE + CELL_SIZE / 2;
        // Horizontal segment (EW road between i and i+1 blocks)
        // Vertical segment (NS road between i and i+1 blocks)
      }
    }

    // Build intersection road segments
    for (let i = 0; i <= GRID_SIZE; i++) {
      for (let j = 0; j < GRID_SIZE; j++) {
        // Horizontal road segments
        this.roadSegments.push({
          x1: i * CELL_SIZE + ROAD_HALF,
          z1: j * CELL_SIZE + CELL_SIZE / 2,
          x2: i * CELL_SIZE + ROAD_HALF,
          z2: (j + 1) * CELL_SIZE - CELL_SIZE / 2,
        });
      }
    }
  }

  private createBuildings() {
    const gasStationBlocks = new Set(['2,2', '4,4']);
    const repairShopBlocks = new Set(['1,4', '4,1']);
    const parkBlocks = new Set(['0,0', '3,3', '5,5']);

    for (let gi = 0; gi < GRID_SIZE; gi++) {
      for (let gj = 0; gj < GRID_SIZE; gj++) {
        const blockKey = `${gi},${gj}`;
        const blockCenterX = gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;
        const blockCenterZ = gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;

        if (gasStationBlocks.has(blockKey)) continue;
        if (repairShopBlocks.has(blockKey)) continue;
        if (parkBlocks.has(blockKey)) continue;

        const numBuildings = 2 + Math.floor(Math.random() * 3);
        const margin = 4;

        for (let b = 0; b < numBuildings; b++) {
          const bw = 6 + Math.random() * 14;
          const bd = 6 + Math.random() * 14;
          const bh = 8 + Math.random() * 50;

          const maxOffsetX = (BLOCK_SIZE - margin * 2 - bw) / 2;
          const maxOffsetZ = (BLOCK_SIZE - margin * 2 - bd) / 2;

          const bx = blockCenterX + (Math.random() - 0.5) * Math.max(0, maxOffsetX * 2);
          const bz = blockCenterZ + (Math.random() - 0.5) * Math.max(0, maxOffsetZ * 2);

          const colorIdx = Math.floor(Math.random() * BUILDING_COLORS.length);
          const baseColor = BUILDING_COLORS[colorIdx];

          const texture = this.createBuildingTexture(baseColor, bh);
          const buildGeo = new THREE.BoxGeometry(bw, bh, bd);
          const buildMat = new THREE.MeshPhongMaterial({ map: texture });
          const building = new THREE.Mesh(buildGeo, buildMat);
          building.position.set(bx, bh / 2, bz);
          building.castShadow = true;
          building.receiveShadow = true;
          this.scene.add(building);

          this.buildings.push({
            x: bx, z: bz, width: bw, depth: bd, height: bh,
          });

          // Rooftop details for tall buildings
          if (bh > 30 && Math.random() > 0.5) {
            const acGeo = new THREE.BoxGeometry(2, 1.5, 2);
            const acMat = new THREE.MeshPhongMaterial({ color: 0x666666 });
            const ac = new THREE.Mesh(acGeo, acMat);
            ac.position.set(bx + (Math.random() - 0.5) * bw * 0.5, bh + 0.75, bz + (Math.random() - 0.5) * bd * 0.5);
            ac.castShadow = true;
            this.scene.add(ac);
          }
        }
      }
    }
  }

  private createBuildingTexture(color: number, height: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = Math.max(64, Math.floor(height * 2));
    const ctx = canvas.getContext('2d')!;

    const r = (color >> 16) & 0xff;
    const g = (color >> 8) & 0xff;
    const b = color & 0xff;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const windowRows = Math.floor(canvas.height / 8);
    const windowCols = 4;
    const windowWidth = canvas.width / windowCols;

    for (let row = 0; row < windowRows; row++) {
      for (let col = 0; col < windowCols; col++) {
        const lit = Math.random() > 0.4;
        ctx.fillStyle = lit ? `rgba(255,255,${150 + Math.random() * 100},${0.6 + Math.random() * 0.4})` : `rgba(40,50,70,0.8)`;
        ctx.fillRect(col * windowWidth + 3, row * 8 + 2, windowWidth - 6, 4);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  private createTrafficLights() {
    for (let i = 1; i < GRID_SIZE; i++) {
      for (let j = 1; j < GRID_SIZE; j++) {
        const worldX = i * CELL_SIZE + ROAD_HALF;
        const worldZ = j * CELL_SIZE + ROAD_HALF;

        this.trafficLights.push({
          gridI: i,
          gridJ: j,
          nsGreen: (i + j) % 2 === 0,
          timer: Math.random() * TRAFFIC_LIGHT_CYCLE,
          worldX,
          worldZ,
        });

        this.createTrafficLightMesh(worldX, worldZ, `${i},${j}`);
      }
    }
  }

  private createTrafficLightMesh(x: number, z: number, key: string) {
    const group = new THREE.Group();

    const poleMat = new THREE.MeshPhongMaterial({ color: 0x444444 });
    const housingMat = new THREE.MeshPhongMaterial({ color: 0x222222 });

    // Create 4 traffic lights at corners of intersection
    const offsets = [
      { dx: ROAD_HALF + 1, dz: ROAD_HALF + 1, ry: Math.PI },
      { dx: -(ROAD_HALF + 1), dz: -(ROAD_HALF + 1), ry: 0 },
      { dx: ROAD_HALF + 1, dz: -(ROAD_HALF + 1), ry: Math.PI / 2 },
      { dx: -(ROAD_HALF + 1), dz: ROAD_HALF + 1, ry: -Math.PI / 2 },
    ];

    const redNSMeshes: THREE.Mesh[] = [];
    const greenNSMeshes: THREE.Mesh[] = [];
    const yellowNSMeshes: THREE.Mesh[] = [];
    const redEWMeshes: THREE.Mesh[] = [];
    const greenEWMeshes: THREE.Mesh[] = [];
    const yellowEWMeshes: THREE.Mesh[] = [];

    for (const off of offsets) {
      const tlGroup = new THREE.Group();

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), poleMat);
      pole.position.y = 1.6;
      tlGroup.add(pole);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 0.35), housingMat);
      housing.position.y = 3.5;
      tlGroup.add(housing);

      const sphereGeo = new THREE.SphereGeometry(0.1, 6, 6);

      const red = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0x330000 }));
      red.position.set(0, 3.75, 0.18);
      tlGroup.add(red);
      redNSMeshes.push(red);

      const yellow = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0x333300 }));
      yellow.position.set(0, 3.5, 0.18);
      tlGroup.add(yellow);
      yellowNSMeshes.push(yellow);

      const green = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0x003300 }));
      green.position.set(0, 3.25, 0.18);
      tlGroup.add(green);
      greenNSMeshes.push(green);

      tlGroup.position.set(off.dx, 0, off.dz);
      tlGroup.rotation.y = off.ry;
      group.add(tlGroup);
    }

    group.position.set(x, 0, z);
    this.scene.add(group);

    // Store reference meshes (use first set for state updates)
    this.trafficLightMeshes.set(key, {
      redNS: redNSMeshes[0],
      greenNS: greenNSMeshes[0],
      yellowNS: yellowNSMeshes[0],
      redEW: redEWMeshes.length > 0 ? redEWMeshes[0] : redNSMeshes[2],
      greenEW: greenEWMeshes.length > 0 ? greenEWMeshes[0] : greenNSMeshes[2],
      yellowEW: yellowEWMeshes.length > 0 ? yellowEWMeshes[0] : yellowNSMeshes[2],
    });
  }

  private createSpecialLocations() {
    // Gas stations
    const gasPositions = [
      { gi: 2, gj: 2 },
      { gi: 4, gj: 4 },
    ];

    for (const gp of gasPositions) {
      const cx = gp.gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;
      const cz = gp.gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;

      this.gasStations.push({ x: cx, z: cz, radius: 12 });

      // Canopy
      const canopyGeo = new THREE.BoxGeometry(14, 0.3, 10);
      const canopyMat = new THREE.MeshPhongMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.8 });
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(cx, 4, cz);
      canopy.castShadow = true;
      this.scene.add(canopy);

      // Canopy pillars
      for (const [dx, dz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 4, 6),
          new THREE.MeshPhongMaterial({ color: 0x888888 })
        );
        pillar.position.set(cx + dx, 2, cz + dz);
        this.scene.add(pillar);
      }

      // Gas pumps
      for (let p = -1; p <= 1; p++) {
        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 1.5, 0.8),
          new THREE.MeshPhongMaterial({ color: 0xcc3333 })
        );
        pump.position.set(cx + p * 3, 0.75, cz);
        pump.castShadow = true;
        this.scene.add(pump);

        // Pump top
        const pumpTop = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 0.3, 0.6),
          new THREE.MeshPhongMaterial({ color: 0x333333 })
        );
        pumpTop.position.set(cx + p * 3, 1.65, cz);
        this.scene.add(pumpTop);
      }

      // "GAS" sign
      const signGeo = new THREE.BoxGeometry(5, 2, 0.2);
      const signMat = new THREE.MeshPhongMaterial({ color: 0xff4444, emissive: 0x441111 });
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(cx, 6, cz - 6);
      this.scene.add(sign);
    }

    // Repair shops
    const repairPositions = [
      { gi: 1, gj: 4 },
      { gi: 4, gj: 1 },
    ];

    for (const rp of repairPositions) {
      const cx = rp.gi * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;
      const cz = rp.gj * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF;

      this.repairShops.push({ x: cx, z: cz, radius: 12 });

      // Garage building
      const garage = new THREE.Mesh(
        new THREE.BoxGeometry(20, 5, 15),
        new THREE.MeshPhongMaterial({ color: 0x4455aa })
      );
      garage.position.set(cx, 2.5, cz);
      garage.castShadow = true;
      this.scene.add(garage);

      // Wrench sign
      const wrenchSign = new THREE.Mesh(
        new THREE.BoxGeometry(4, 1.5, 0.2),
        new THREE.MeshPhongMaterial({ color: 0x4444ee, emissive: 0x111144 })
      );
      wrenchSign.position.set(cx, 6.5, cz - 8);
      this.scene.add(wrenchSign);
    }
  }

  private createTrees() {
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 3, 6);
    const trunkMat = new THREE.MeshPhongMaterial({ color: 0x664422 });
    const canopyGeo = new THREE.ConeGeometry(1.8, 4, 6);
    const canopyMat = new THREE.MeshPhongMaterial({ color: 0x228833 });

    // Trees along sidewalks
    for (let i = 0; i <= GRID_SIZE; i++) {
      const roadPos = i * CELL_SIZE + ROAD_HALF;
      for (let j = 0; j < GRID_SIZE; j++) {
        if (Math.random() > 0.6) continue;
        const treeZ = j * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF + (Math.random() - 0.5) * 10;

        for (const side of [-1, 1]) {
          if (Math.random() > 0.5) continue;
          const treeX = roadPos + side * (ROAD_HALF + SIDEWALK_WIDTH + 1);
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.set(treeX, 1.5, treeZ);
          trunk.castShadow = true;
          this.scene.add(trunk);

          const canopy = new THREE.Mesh(canopyGeo, canopyMat);
          canopy.position.set(treeX, 4.5, treeZ);
          canopy.castShadow = true;
          this.scene.add(canopy);
        }
      }
    }

    // Trees in park areas
    const parkCenter = { x: 3 * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF, z: 3 * CELL_SIZE + CELL_SIZE / 2 + ROAD_HALF };
    for (let t = 0; t < 12; t++) {
      const tx = parkCenter.x + (Math.random() - 0.5) * 30;
      const tz = parkCenter.z + (Math.random() - 0.5) * 30;
      const scale = 0.7 + Math.random() * 0.8;

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, 1.5 * scale, tz);
      trunk.scale.setScalar(scale);
      trunk.castShadow = true;
      this.scene.add(trunk);

      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(tx, 4.5 * scale, tz);
      canopy.scale.setScalar(scale);
      canopy.castShadow = true;
      this.scene.add(canopy);
    }
  }

  private createStreetLamps() {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 5, 6);
    const poleMat = new THREE.MeshPhongMaterial({ color: 0x666666 });
    const lampGeo = new THREE.SphereGeometry(0.25, 6, 6);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xFFFF88 });

    for (let i = 0; i <= GRID_SIZE; i++) {
      const roadPos = i * CELL_SIZE + ROAD_HALF;
      for (let d = CELL_SIZE; d < CITY_SIZE - CELL_SIZE; d += CELL_SIZE * 0.8) {
        for (const side of [-1, 1]) {
          if (Math.random() > 0.7) continue;
          const x = roadPos + side * (ROAD_HALF + 1);
          const z = d;

          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(x, 2.5, z);
          this.scene.add(pole);

          const lamp = new THREE.Mesh(lampGeo, lampMat);
          lamp.position.set(x, 5.2, z);
          this.scene.add(lamp);
        }
      }
    }
  }

  updateTrafficLights(delta: number) {
    for (const tl of this.trafficLights) {
      tl.timer += delta;
      if (tl.timer >= TRAFFIC_LIGHT_CYCLE) {
        tl.timer -= TRAFFIC_LIGHT_CYCLE;
        tl.nsGreen = !tl.nsGreen;
      }
    }
  }

  isNSGreen(gridI: number, gridJ: number): boolean {
    const tl = this.trafficLights.find(t => t.gridI === gridI && t.gridJ === gridJ);
    if (!tl) return true;
    return tl.nsGreen;
  }

  isEWGreen(gridI: number, gridJ: number): boolean {
    const tl = this.trafficLights.find(t => t.gridI === gridI && t.gridJ === gridJ);
    if (!tl) return true;
    return !tl.nsGreen;
  }

  isYellowPhase(gridI: number, gridJ: number): boolean {
    const tl = this.trafficLights.find(t => t.gridI === gridI && t.gridJ === gridJ);
    if (!tl) return false;
    return tl.timer > TRAFFIC_LIGHT_CYCLE - 1.5;
  }

  getIntersectionNear(x: number, z: number, maxDist: number): TrafficLightState | null {
    for (const tl of this.trafficLights) {
      const dx = x - tl.worldX;
      const dz = z - tl.worldZ;
      if (dx * dx + dz * dz < maxDist * maxDist) {
        return tl;
      }
    }
    return null;
  }

  checkCollision(px: number, pz: number, radius: number): { collided: boolean; nx: number; nz: number; pen: number } {
    for (const b of this.buildings) {
      const halfW = b.width / 2 + radius;
      const halfD = b.depth / 2 + radius;
      const dx = px - b.x;
      const dz = pz - b.z;

      if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
        const overlapX = halfW - Math.abs(dx);
        const overlapZ = halfD - Math.abs(dz);

        if (overlapX < overlapZ) {
          return { collided: true, nx: Math.sign(dx), nz: 0, pen: overlapX };
        } else {
          return { collided: true, nx: 0, nz: Math.sign(dz), pen: overlapZ };
        }
      }
    }

    // City boundaries
    const margin = radius + 1;
    if (px < margin) return { collided: true, nx: 1, nz: 0, pen: margin - px };
    if (px > CITY_SIZE - margin) return { collided: true, nx: -1, nz: 0, pen: px - (CITY_SIZE - margin) };
    if (pz < margin) return { collided: true, nx: 0, nz: 1, pen: margin - pz };
    if (pz > CITY_SIZE - margin) return { collided: true, nx: 0, nz: -1, pen: pz - (CITY_SIZE - margin) };

    return { collided: false, nx: 0, nz: 0, pen: 0 };
  }

  isNearGasStation(x: number, z: number, dist: number): boolean {
    for (const gs of this.gasStations) {
      const dx = x - gs.x;
      const dz = z - gs.z;
      if (dx * dx + dz * dz < dist * dist) return true;
    }
    return false;
  }

  isNearRepairShop(x: number, z: number, dist: number): boolean {
    for (const rs of this.repairShops) {
      const dx = x - rs.x;
      const dz = z - rs.z;
      if (dx * dx + dz * dz < dist * dist) return true;
    }
    return false;
  }

  isOnRoad(x: number, z: number): boolean {
    for (let i = 0; i <= GRID_SIZE; i++) {
      const roadCenter = i * CELL_SIZE + ROAD_HALF;
      if (Math.abs(x - roadCenter) < ROAD_HALF) return true;
      if (Math.abs(z - roadCenter) < ROAD_HALF) return true;
    }
    return false;
  }

  getRandomRoadPosition(): Vector2D {
    const isNS = Math.random() > 0.5;
    const roadIdx = Math.floor(Math.random() * (GRID_SIZE + 1));
    const roadCenter = roadIdx * CELL_SIZE + ROAD_HALF;
    const alongPos = ROAD_WIDTH + Math.random() * (CITY_SIZE - ROAD_WIDTH * 2);

    if (isNS) {
      return { x: roadCenter + (Math.random() > 0.5 ? 3 : -3), z: alongPos };
    } else {
      return { x: alongPos, z: roadCenter + (Math.random() > 0.5 ? 3 : -3) };
    }
  }

  getRandomIntersection(): Vector2D {
    const i = 1 + Math.floor(Math.random() * (GRID_SIZE - 1));
    const j = 1 + Math.floor(Math.random() * (GRID_SIZE - 1));
    return { x: i * CELL_SIZE + ROAD_HALF, z: j * CELL_SIZE + ROAD_HALF };
  }

  getNearestIntersection(x: number, z: number): Vector2D {
    let bestDist = Infinity;
    let best: Vector2D = { x: CELL_SIZE + ROAD_HALF, z: CELL_SIZE + ROAD_HALF };

    for (let i = 0; i <= GRID_SIZE; i++) {
      for (let j = 0; j <= GRID_SIZE; j++) {
        const ix = i * CELL_SIZE + ROAD_HALF;
        const iz = j * CELL_SIZE + ROAD_HALF;
        const d = (x - ix) * (x - ix) + (z - iz) * (z - iz);
        if (d < bestDist) {
          bestDist = d;
          best = { x: ix, z: iz };
        }
      }
    }
    return best;
  }
}
