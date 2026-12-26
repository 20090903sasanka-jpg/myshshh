import * as THREE from 'three';
import { VehicleKind } from './types';

export interface VehicleSpec {
  kind: VehicleKind;
  length: number;
  width: number;
  bodyHeight: number;
  cabinHeight: number;
  cabinOffsetZ: number;
  cabinLen: number;
  wheelRadius: number;
  maxSpeed: number; // m/s
  accel: number;
  turnRate: number;
  grip: number;
  defaultColor: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  sports: {
    kind: 'sports',
    length: 4.5,
    width: 2.08,
    bodyHeight: 0.62,
    cabinHeight: 0.56,
    cabinOffsetZ: -0.22,
    cabinLen: 1.95,
    wheelRadius: 0.36,
    maxSpeed: 42, // ~151 km/h arcade feel
    accel: 26,
    turnRate: 2.55,
    grip: 6.2,
    defaultColor: 0xef4444,
  },
  suv: {
    kind: 'suv',
    length: 4.7,
    width: 2.15,
    bodyHeight: 0.92,
    cabinHeight: 0.78,
    cabinOffsetZ: -0.35,
    cabinLen: 2.75,
    wheelRadius: 0.44,
    maxSpeed: 31,
    accel: 17,
    turnRate: 2.05,
    grip: 5.5,
    defaultColor: 0x0f766e,
  },
  taxi: {
    kind: 'taxi',
    length: 4.55,
    width: 1.98,
    bodyHeight: 0.74,
    cabinHeight: 0.64,
    cabinOffsetZ: -0.15,
    cabinLen: 2.25,
    wheelRadius: 0.37,
    maxSpeed: 33,
    accel: 19,
    turnRate: 2.25,
    grip: 5.8,
    defaultColor: 0xfacc15,
  },
  police: {
    kind: 'police',
    length: 4.68,
    width: 2.04,
    bodyHeight: 0.74,
    cabinHeight: 0.64,
    cabinOffsetZ: -0.12,
    cabinLen: 2.28,
    wheelRadius: 0.38,
    maxSpeed: 38,
    accel: 23,
    turnRate: 2.45,
    grip: 6.0,
    defaultColor: 0x111827,
  },
  truck: {
    kind: 'truck',
    length: 5.15,
    width: 2.2,
    bodyHeight: 0.88,
    cabinHeight: 0.76,
    cabinOffsetZ: 0.65,
    cabinLen: 1.75,
    wheelRadius: 0.46,
    maxSpeed: 29,
    accel: 16,
    turnRate: 1.9,
    grip: 5.0,
    defaultColor: 0x2563eb,
  },
};

export interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  spec: VehicleSpec;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMat: THREE.MeshStandardMaterial;
  headlightCone: THREE.Mesh;
  sirenRed?: THREE.MeshStandardMaterial;
  sirenBlue?: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  // Physics state
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number; // radians, 0 => +Z forward
  steerAngle: number;
  hp: number;
  grounded: boolean;
  isPlayer: boolean;
  isTraffic: boolean;
  trafficAxis?: 'x' | 'z';
  trafficDir?: 1 | -1;
  policeAlert: boolean;
  disposables: { dispose: () => void }[];
}

let nextVehicleId = 1;

export function createVehicle(
  kind: VehicleKind,
  x: number,
  z: number,
  heading: number,
  contactShadowTex: THREE.Texture,
  customColor?: number
): VehicleEntity {
  const spec = VEHICLE_SPECS[kind];
  const color = customColor ?? spec.defaultColor;
  const disposables: { dispose: () => void }[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const paintMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.24,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  const whiteMat = tMat(new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.26, metalness: 0.25, clearcoat: 0.9 }));
  const glassMat = tMat(new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.85, clearcoat: 1.0 }));
  const trimMat = tMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.35 }));
  const tireMat = tMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92, metalness: 0.05 }));
  const rimMat = tMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 }));

  const headlightMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.9, roughness: 0.15 })
  );
  const taillightMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.55, roughness: 0.2 })
  );

  // Soft contact shadow
  const shadowMat = tMat(
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.62 })
  );
  const shadow = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(spec.width * 1.38, spec.length * 1.24)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Lower chassis / body hull (+Z is front)
  const hullY = spec.wheelRadius + spec.bodyHeight * 0.42;
  const hull = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width, spec.bodyHeight, spec.length)), paintMat);
  hull.position.y = hullY;
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyGroup.add(hull);

  // Police white doors accent
  if (kind === 'police') {
    const doorBand = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width + 0.04, spec.bodyHeight * 0.92, spec.length * 0.44)), whiteMat);
    doorBand.position.set(0, hullY, -0.05);
    bodyGroup.add(doorBand);
  }

  // Front & Rear bumpers
  const fBumper = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width + 0.08, 0.28, 0.28)), trimMat);
  fBumper.position.set(0, spec.wheelRadius * 0.85, spec.length / 2 - 0.04);
  bodyGroup.add(fBumper);
  const rBumper = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width + 0.08, 0.28, 0.28)), trimMat);
  rBumper.position.set(0, spec.wheelRadius * 0.85, -spec.length / 2 + 0.04);
  bodyGroup.add(rBumper);

  // Grille
  const grille = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width * 0.46, 0.24, 0.08)), trimMat);
  grille.position.set(0, hullY - 0.06, spec.length / 2 + 0.01);
  bodyGroup.add(grille);

  // Cabin / Greenhouse
  const cabinY = hullY + spec.bodyHeight / 2 + spec.cabinHeight * 0.45;
  const cabinRoofMat = kind === 'police' ? whiteMat : paintMat;
  const cabin = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(spec.width * 0.86, spec.cabinHeight, spec.cabinLen)),
    glassMat
  );
  cabin.position.set(0, cabinY, spec.cabinOffsetZ);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Roof cap
  const roofCap = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(spec.width * 0.84, 0.14, spec.cabinLen * 0.92)),
    cabinRoofMat
  );
  roofCap.position.set(0, cabinY + spec.cabinHeight / 2 + 0.02, spec.cabinOffsetZ);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Pickup truck bed walls
  if (kind === 'truck') {
    const bedFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width - 0.28, 0.18, 2.0)), trimMat);
    bedFloor.position.set(0, hullY + spec.bodyHeight / 2 + 0.04, -1.25);
    bodyGroup.add(bedFloor);
  }

  // Sports rear spoiler
  if (kind === 'sports') {
    const wing = new THREE.Mesh(tGeo(new THREE.BoxGeometry(spec.width * 0.92, 0.08, 0.42)), trimMat);
    wing.position.set(0, hullY + spec.bodyHeight / 2 + 0.42, -spec.length / 2 + 0.35);
    wing.castShadow = true;
    bodyGroup.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const strut = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.1, 0.42, 0.2)), trimMat);
      strut.position.set(sx, hullY + spec.bodyHeight / 2 + 0.2, -spec.length / 2 + 0.35);
      bodyGroup.add(strut);
    }
    // Dual exhaust pipes
    for (const ex of [-0.52, 0.52]) {
      const pipe = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8)), rimMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, spec.wheelRadius * 0.8, -spec.length / 2 - 0.08);
      bodyGroup.add(pipe);
    }
  }

  // Taxi sign
  if (kind === 'taxi') {
    const taxiSign = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.75, 0.24, 0.32)),
      tMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75 }))
    );
    taxiSign.position.set(0, cabinY + spec.cabinHeight / 2 + 0.2, spec.cabinOffsetZ);
    bodyGroup.add(taxiSign);
  }

  // Police flashing lightbar
  let sirenRed: THREE.MeshStandardMaterial | undefined;
  let sirenBlue: THREE.MeshStandardMaterial | undefined;
  if (kind === 'police') {
    sirenRed = tMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4 }));
    sirenBlue = tMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.4 }));
    const barBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.18, 0.12, 0.32)), trimMat);
    barBase.position.set(0, cabinY + spec.cabinHeight / 2 + 0.12, spec.cabinOffsetZ);
    bodyGroup.add(barBase);
    const lRed = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.45, 0.16, 0.26)), sirenRed);
    lRed.position.set(-0.34, cabinY + spec.cabinHeight / 2 + 0.2, spec.cabinOffsetZ);
    bodyGroup.add(lRed);
    const lBlue = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.45, 0.16, 0.26)), sirenBlue);
    lBlue.position.set(0.34, cabinY + spec.cabinHeight / 2 + 0.2, spec.cabinOffsetZ);
    bodyGroup.add(lBlue);
  }

  // Headlights & Taillights
  for (const hx of [-spec.width * 0.34, spec.width * 0.34]) {
    const hl = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.38, 0.16, 0.08)), headlightMat);
    hl.position.set(hx, hullY + 0.04, spec.length / 2 + 0.01);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.42, 0.16, 0.08)), taillightMat);
    tl.position.set(hx, hullY + 0.06, -spec.length / 2 - 0.01);
    bodyGroup.add(tl);
  }

  // Subtle ground headlight beam cone (visible especially at night/sunset)
  const coneGeo = tGeo(new THREE.ConeGeometry(3.4, 14, 14, 1, true));
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, 7);
  const coneMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const headlightCone = new THREE.Mesh(coneGeo, coneMat);
  headlightCone.position.set(0, 0.65, spec.length / 2);
  bodyGroup.add(headlightCone);

  // 4 Articulated Wheels with Rims
  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelGeo = tGeo(new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.34, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = tGeo(new THREE.CylinderGeometry(spec.wheelRadius * 0.56, spec.wheelRadius * 0.56, 0.36, 10));
  rimGeo.rotateZ(Math.PI / 2);

  const wheelZFront = spec.length * 0.32;
  const wheelZRear = -spec.length * 0.31;
  const wheelX = spec.width / 2 - 0.08;

  const wheelSpots: { x: number; z: number; front: boolean }[] = [
    { x: -wheelX, z: wheelZFront, front: true },
    { x: wheelX, z: wheelZFront, front: true },
    { x: -wheelX, z: wheelZRear, front: false },
    { x: wheelX, z: wheelZRear, front: false },
  ];

  for (const ws of wheelSpots) {
    const pivot = new THREE.Group();
    pivot.position.set(ws.x, spec.wheelRadius, ws.z);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    pivot.add(tire);
    group.add(pivot);
    wheels.push(tire);
    if (ws.front) frontWheelPivots.push(pivot);
  }

  group.position.set(x, 0.03, z);
  group.rotation.y = heading;

  return {
    id: nextVehicleId++,
    kind,
    spec,
    group,
    bodyGroup,
    wheels,
    frontWheelPivots,
    headlightMats: [headlightMat],
    taillightMat,
    headlightCone,
    sirenRed,
    sirenBlue,
    shadow,
    x,
    y: 0.03,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    heading,
    steerAngle: 0,
    hp: 100,
    grounded: true,
    isPlayer: false,
    isTraffic: false,
    policeAlert: false,
    disposables,
  };
}
