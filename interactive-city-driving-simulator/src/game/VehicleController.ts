import * as THREE from 'three';
import {
  BASE_MAX_SPEED, BASE_ACCELERATION, BASE_BRAKE_FORCE,
  BASE_STEERING_SPEED, FRICTION, DRIFT_FRICTION, MAX_REVERSE_SPEED,
  NITRO_BOOST, type VehicleInput,
} from './types';

export class VehicleController {
  public mesh: THREE.Group;
  private speed: number = 0;
  private rotation: number = 0;
  private steerAngle: number = 0;
  private wheelMeshes: THREE.Mesh[] = [];
  private headlights: THREE.Mesh[] = [];
  private taillights: THREE.Mesh[] = [];
  private smokeParticles: THREE.Points | null = null;
  private maxSpeed: number;
  private acceleration: number;
  private engineLevel: number = 1;
  private hasNitro: boolean = false;
  private nitroFuel: number = 0;
  private damage: number = 0;

  // Physics
  private velocityX: number = 0;
  private velocityZ: number = 0;
  private driftFactor: number = 0;

  constructor(scene: THREE.Scene, color: number = 0xcc2222, startX: number = 0, startZ: number = 0) {
    this.maxSpeed = BASE_MAX_SPEED;
    this.acceleration = BASE_ACCELERATION;
    this.mesh = this.createCarMesh(color);
    this.mesh.position.set(startX, 0, startZ);
    this.rotation = 0;
    scene.add(this.mesh);
    this.createSmokeSystem(scene);
  }

  private createCarMesh(color: number): THREE.Group {
    const group = new THREE.Group();

    // Main body
    const bodyGeo = new THREE.BoxGeometry(2, 0.7, 4.2);
    const bodyMat = new THREE.MeshPhongMaterial({ color, shininess: 80, specular: 0x444444 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.55;
    body.castShadow = true;
    group.add(body);

    // Cabin/roof
    const roofGeo = new THREE.BoxGeometry(1.7, 0.55, 2.0);
    const darkerColor = new THREE.Color(color).multiplyScalar(0.85).getHex();
    const roofMat = new THREE.MeshPhongMaterial({ color: darkerColor, shininess: 80 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 1.15, -0.2);
    roof.castShadow = true;
    group.add(roof);

    // Windshield (front)
    const windshieldGeo = new THREE.BoxGeometry(1.6, 0.5, 0.08);
    const windshieldMat = new THREE.MeshPhongMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.6, shininess: 200 });
    const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
    windshield.position.set(0, 1.1, 0.8);
    windshield.rotation.x = -0.2;
    group.add(windshield);

    // Rear window
    const rearWindowGeo = new THREE.BoxGeometry(1.6, 0.45, 0.08);
    const rearWindow = new THREE.Mesh(rearWindowGeo, windshieldMat);
    rearWindow.position.set(0, 1.1, -1.2);
    rearWindow.rotation.x = 0.15;
    group.add(rearWindow);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.25, 12);
    const wheelMat = new THREE.MeshPhongMaterial({ color: 0x1a1a1a });
    const wheelPositions = [
      { x: -0.95, y: 0.32, z: 1.3 },
      { x: 0.95, y: 0.32, z: 1.3 },
      { x: -0.95, y: 0.32, z: -1.3 },
      { x: 0.95, y: 0.32, z: -1.3 },
    ];

    for (const wp of wheelPositions) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wp.x, wp.y, wp.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      group.add(wheel);
      this.wheelMeshes.push(wheel);

      // Wheel rim
      const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 6);
      const rimMat = new THREE.MeshPhongMaterial({ color: 0x888888, shininess: 100 });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(wp.x, wp.y, wp.z);
      rim.rotation.z = Math.PI / 2;
      group.add(rim);
    }

    // Headlights
    const hlGeo = new THREE.BoxGeometry(0.35, 0.2, 0.08);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
    for (const hx of [-0.65, 0.65]) {
      const hl = new THREE.Mesh(hlGeo, hlMat);
      hl.position.set(hx, 0.6, 2.12);
      group.add(hl);
      this.headlights.push(hl);
    }

    // Taillights
    const tlGeo = new THREE.BoxGeometry(0.35, 0.18, 0.08);
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    for (const tx of [-0.65, 0.65]) {
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.position.set(tx, 0.6, -2.12);
      group.add(tl);
      this.taillights.push(tl);
    }

    // Bumpers
    const bumperGeo = new THREE.BoxGeometry(2.1, 0.15, 0.15);
    const bumperMat = new THREE.MeshPhongMaterial({ color: 0x444444 });
    const frontBumper = new THREE.Mesh(bumperGeo, bumperMat);
    frontBumper.position.set(0, 0.3, 2.15);
    group.add(frontBumper);
    const rearBumper = new THREE.Mesh(bumperGeo, bumperMat);
    rearBumper.position.set(0, 0.3, -2.15);
    group.add(rearBumper);

    return group;
  }

  private createSmokeSystem(scene: THREE.Scene) {
    const smokeCount = 30;
    const positions = new Float32Array(smokeCount * 3);
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const smokeMat = new THREE.PointsMaterial({
      color: 0x888888,
      size: 0.5,
      transparent: true,
      opacity: 0,
    });

    this.smokeParticles = new THREE.Points(smokeGeo, smokeMat);
    scene.add(this.smokeParticles);
  }

  update(delta: number, input: VehicleInput) {
    const maxSpd = this.maxSpeed * (1 + (this.engineLevel - 1) * 0.2);
    const accel = this.acceleration * (1 + (this.engineLevel - 1) * 0.15);
    const damagePenalty = 1 - (this.damage / 200);

    // Apply acceleration
    if (input.accelerate) {
      let boost = 1;
      if (input.nitro && this.hasNitro && this.nitroFuel > 0) {
        boost = NITRO_BOOST;
        this.nitroFuel = Math.max(0, this.nitroFuel - 0.4);
      }
      this.speed += accel * boost * damagePenalty * delta;
    }

    // Apply braking
    if (input.brake) {
      if (this.speed > 0) {
        this.speed -= BASE_BRAKE_FORCE * delta;
        if (this.speed < 0) this.speed = 0;
      } else {
        this.speed -= accel * 0.5 * delta;
      }
    }

    // Handbrake
    if (input.handbrake && Math.abs(this.speed) > 2) {
      this.driftFactor = Math.min(1, this.driftFactor + 3 * delta);
      this.speed *= (1 - 0.5 * delta);
    } else {
      this.driftFactor = Math.max(0, this.driftFactor - 2 * delta);
    }

    // Apply friction
    const currentFriction = this.driftFactor > 0.3 ? DRIFT_FRICTION : FRICTION;
    this.speed *= Math.pow(currentFriction, delta * 60);

    // Clamp speed
    this.speed = Math.max(-MAX_REVERSE_SPEED, Math.min(maxSpd, this.speed));

    // Very slow → stop
    if (Math.abs(this.speed) < 0.05 && !input.accelerate && !input.brake) {
      this.speed = 0;
    }

    // Steering
    const steerSpeed = BASE_STEERING_SPEED * (0.5 + 0.5 * Math.min(1, Math.abs(this.speed) / 10));
    if (input.steerLeft) {
      this.steerAngle = Math.min(this.steerAngle + steerSpeed * delta, 0.7);
    } else if (input.steerRight) {
      this.steerAngle = Math.max(this.steerAngle - steerSpeed * delta, -0.7);
    } else {
      this.steerAngle *= 0.85;
    }

    // Apply steering to rotation
    if (Math.abs(this.speed) > 0.1) {
      const steerEffect = this.steerAngle * (this.speed > 0 ? 1 : -1);
      this.rotation += steerEffect * delta * 2;

      // Drift: add lateral velocity
      if (this.driftFactor > 0.3) {
        this.velocityX += Math.cos(this.rotation) * steerEffect * this.driftFactor * 5 * delta;
        this.velocityZ -= Math.sin(this.rotation) * steerEffect * this.driftFactor * 5 * delta;
      }
    }

    // Update velocity
    const forwardX = Math.sin(this.rotation);
    const forwardZ = Math.cos(this.rotation);
    this.velocityX = this.velocityX * 0.9 + forwardX * this.speed * 0.1;
    this.velocityZ = this.velocityZ * 0.9 + forwardZ * this.speed * 0.1;

    // Update position
    const newX = this.mesh.position.x + this.velocityX * delta;
    const newZ = this.mesh.position.z + this.velocityZ * delta;
    this.mesh.position.x = newX;
    this.mesh.position.z = newZ;

    // Slight body tilt
    this.mesh.rotation.y = this.rotation;
    this.mesh.rotation.z = -this.steerAngle * 0.08;
    this.mesh.rotation.x = (input.accelerate ? -0.02 : input.brake ? 0.03 : 0) * Math.min(1, Math.abs(this.speed) / 20);

    // Animate wheels
    const wheelRotation = this.speed * delta * 3;
    for (let i = 0; i < this.wheelMeshes.length; i++) {
      // Rotate wheels (they spin around local X)
      this.wheelMeshes[i].rotation.x += wheelRotation;
    }

    // Update smoke based on damage
    this.updateSmoke(delta);
  }

  private updateSmoke(delta: number) {
    if (!this.smokeParticles) return;
    const mat = this.smokeParticles.material as THREE.PointsMaterial;

    if (this.damage > 40) {
      mat.opacity = Math.min(0.5, (this.damage - 40) / 120);
      const positions = this.smokeParticles.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        let y = positions.getY(i);
        y += delta * (2 + Math.random() * 3);
        if (y > 8) {
          y = 0;
          positions.setX(i, this.mesh.position.x + (Math.random() - 0.5) * 0.5);
          positions.setZ(i, this.mesh.position.z + (Math.random() - 0.5) * 0.5);
        }
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
      this.smokeParticles.position.set(0, 0, 0);
    } else {
      mat.opacity = 0;
    }
  }

  handleCollision(nx: number, nz: number, penetration: number) {
    // Push vehicle out of collision
    this.mesh.position.x += nx * penetration * 1.1;
    this.mesh.position.z += nz * penetration * 1.1;

    // Bounce / reduce speed
    this.speed *= -0.3;
    this.velocityX *= 0.3;
    this.velocityZ *= 0.3;
  }

  applyCollisionForce(fromX: number, fromZ: number) {
    const dx = this.mesh.position.x - fromX;
    const dz = this.mesh.position.z - fromZ;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    this.velocityX += (dx / len) * 5;
    this.velocityZ += (dz / len) * 5;
    this.speed *= 0.5;
  }

  setPosition(x: number, z: number) {
    this.mesh.position.x = x;
    this.mesh.position.z = z;
  }

  getPosition(): { x: number; z: number } {
    return { x: this.mesh.position.x, z: this.mesh.position.z };
  }

  getRotation(): number {
    return this.rotation;
  }

  getSpeed(): number {
    return this.speed;
  }

  setDamage(d: number) {
    this.damage = Math.max(0, Math.min(100, d));
  }

  getDamage(): number {
    return this.damage;
  }

  setEngineLevel(level: number) {
    this.engineLevel = level;
    this.maxSpeed = BASE_MAX_SPEED * (1 + (level - 1) * 0.25);
    this.acceleration = BASE_ACCELERATION * (1 + (level - 1) * 0.2);
  }

  getEngineLevel(): number {
    return this.engineLevel;
  }

  setHasNitro(has: boolean) {
    this.hasNitro = has;
    if (has) this.nitroFuel = 100;
  }

  getHasNitro(): boolean {
    return this.hasNitro;
  }

  getNitroFuel(): number {
    return this.nitroFuel;
  }

  addNitro(amount: number) {
    this.nitroFuel = Math.min(100, this.nitroFuel + amount);
  }

  getMaxSpeed(): number {
    return this.maxSpeed;
  }

  getForward(): { x: number; z: number } {
    return { x: Math.sin(this.rotation), z: Math.cos(this.rotation) };
  }
}
