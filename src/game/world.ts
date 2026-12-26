import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { MinimapBuilding } from './types';

export interface ColliderAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface StuntRamp {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dir: 'north' | 'south' | 'east' | 'west';
}

export interface CollectibleItem {
  id: number;
  x: number;
  z: number;
  baseY: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: ColliderAABB[];
  ramps: StuntRamp[];
  minimapBuildings: MinimapBuilding[];
  collectibles: CollectibleItem[];
  roadCoords: number[];
  roadWidth: number;
  worldBound: number;
  buildingMaterials: THREE.MeshStandardMaterial[];
  lampBulbMat: THREE.MeshStandardMaterial;
  oceanMesh: THREE.Mesh;
  oceanBaseY: Float32Array;
  fountainRing: THREE.Mesh;
  update: (time: number, dt: number) => void;
  getGroundHeight: (x: number, z: number) => number;
  dispose: () => void;
}

export const ROAD_COORDS = [-114, -38, 38, 114];
export const ROAD_WIDTH = 16;
export const WORLD_BOUND = 152;

function createPalmTreeParts(
  trunkMat: THREE.Material,
  frondMat: THREE.Material
): { trunkMatrices: THREE.Matrix4[]; frondMatrices: THREE.Matrix4[] } {
  return { trunkMatrices: [], frondMatrices: [] };
  void trunkMat;
  void frondMat;
}
void createPalmTreeParts;

export function buildWorld(textures: ProceduralTextureSet): BuiltWorld {
  const group = new THREE.Group();
  const colliders: ColliderAABB[] = [];
  const ramps: StuntRamp[] = [];
  const minimapBuildings: MinimapBuilding[] = [];
  const collectibles: CollectibleItem[] = [];
  const buildingMaterials: THREE.MeshStandardMaterial[] = [];
  const disposables: { dispose: () => void }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Create reusable building facade materials
  for (const facade of textures.buildingFacades) {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: facade.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: facade.emissiveMap,
        emissiveIntensity: 0.45,
        roughness: facade.roughness,
        metalness: facade.metalness,
      })
    );
    buildingMaterials.push(mat);
  }

  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.85, metalness: 0.1 }));
  const accentDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 }));
  const accentGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65, emissive: 0xb45309, emissiveIntensity: 0.25 }));
  const cyanNeonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.2, metalness: 0.3, emissive: 0x06b6d4, emissiveIntensity: 0.85 }));
  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.concrete, roughness: 0.88, metalness: 0.05 }));
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.85, metalness: 0.05 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.94, metalness: 0.0 }));
  const sandMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.sand, roughness: 0.96, metalness: 0.0 }));
  const pierMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.pierWood, roughness: 0.88, metalness: 0.05 }));
  const roadHMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.asphaltRoadH, roughness: 0.86, metalness: 0.08 }));
  const roadVMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.asphaltRoadV, roughness: 0.86, metalness: 0.08 }));
  const interMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.intersection, roughness: 0.86, metalness: 0.08 }));
  const rampMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.rampHazard, roughness: 0.68, metalness: 0.2 }));

  // 1. Base Island Ground (under city)
  const islandGeo = trackGeo(new THREE.BoxGeometry(274, 3, 274));
  const islandMesh = new THREE.Mesh(islandGeo, trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.95 })));
  islandMesh.position.set(0, -1.5, 0);
  islandMesh.receiveShadow = true;
  group.add(islandMesh);

  // Extended Beach Sand (South coast + East coast)
  const southBeachGeo = trackGeo(new THREE.PlaneGeometry(360, 62));
  const southBeach = new THREE.Mesh(southBeachGeo, sandMat);
  southBeach.rotation.x = -Math.PI / 2;
  southBeach.position.set(10, -0.04, 152);
  southBeach.receiveShadow = true;
  group.add(southBeach);

  // Sloped shoreline down to ocean
  const shoreSlopeGeo = trackGeo(new THREE.PlaneGeometry(400, 26));
  const shoreSlope = new THREE.Mesh(shoreSlopeGeo, sandMat);
  shoreSlope.rotation.x = -Math.PI / 2 + 0.095;
  shoreSlope.position.set(10, -1.15, 194);
  shoreSlope.receiveShadow = true;
  group.add(shoreSlope);

  const eastBeachGeo = trackGeo(new THREE.PlaneGeometry(58, 320));
  const eastBeach = new THREE.Mesh(eastBeachGeo, sandMat);
  eastBeach.rotation.x = -Math.PI / 2;
  eastBeach.position.set(152, -0.05, 10);
  eastBeach.receiveShadow = true;
  group.add(eastBeach);

  minimapBuildings.push({ x: 10, z: 156, w: 320, d: 60, kind: 'water' });

  // Wooden Ocean Pier extending out into Sunset Bay
  const pierDeckGeo = trackGeo(new THREE.BoxGeometry(14, 0.55, 68));
  const pierDeck = new THREE.Mesh(pierDeckGeo, pierMat);
  pierDeck.position.set(0, 0.08, 184);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  group.add(pierDeck);
  minimapBuildings.push({ x: 0, z: 184, w: 14, d: 68, kind: 'pier' });

  // Pier support pilings
  const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.45, 5.5, 8));
  const pilingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 }));
  for (let pz = 156; pz <= 214; pz += 11) {
    for (const px of [-5.8, 5.8]) {
      const p = new THREE.Mesh(pilingGeo, pilingMat);
      p.position.set(px, -2.2, pz);
      group.add(p);
    }
  }
  // Pier end gazebo/arch
  const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 5.2, 8));
  for (const px of [-5.4, 5.4]) {
    const post = new THREE.Mesh(archPostGeo, accentDarkMat);
    post.position.set(px, 2.8, 214);
    post.castShadow = true;
    group.add(post);
  }
  const archBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.65, 1.1)), accentGoldMat);
  archBeam.position.set(0, 5.4, 214);
  group.add(archBeam);

  // 2. Animated Ocean extending far to the horizon
  const oceanGeo = trackGeo(new THREE.PlaneGeometry(1100, 1100, 34, 34));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPos = oceanGeo.attributes.position;
  const oceanBaseY = new Float32Array(oceanPos.count);
  for (let i = 0; i < oceanPos.count; i++) {
    oceanBaseY[i] = oceanPos.getY(i);
  }
  const oceanMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e6b8a,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
      reflectivity: 0.9,
      transparent: true,
      opacity: 0.92,
    })
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, -1.65, 45);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Distant Natural Perimeter Hills (North & West horizon silhouette)
  const hillMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f4d3b, roughness: 0.95 }));
  const hillSpecs = [
    { x: -165, z: -185, r: 68, h: 42 },
    { x: -75, z: -205, r: 82, h: 56 },
    { x: 35, z: -215, r: 95, h: 68 },
    { x: 145, z: -190, r: 74, h: 46 },
    { x: -215, z: -90, r: 72, h: 38 },
    { x: -225, z: 15, r: 68, h: 32 },
    { x: -210, z: 110, r: 58, h: 24 },
  ];
  for (const hs of hillSpecs) {
    const hGeo = trackGeo(new THREE.ConeGeometry(hs.r, hs.h, 11));
    const hill = new THREE.Mesh(hGeo, hillMat);
    hill.position.set(hs.x, hs.h * 0.42 - 4, hs.z);
    hill.scale.set(1.25, 1, 0.95);
    group.add(hill);
  }

  // North & West green perimeter lawn
  const northPark = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(340, 62)), grassMat);
  northPark.rotation.x = -Math.PI / 2;
  northPark.position.set(-10, -0.04, -152);
  northPark.receiveShadow = true;
  group.add(northPark);

  const westLot = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(58, 320)), grassMat);
  westLot.rotation.x = -Math.PI / 2;
  westLot.position.set(-152, -0.04, -10);
  westLot.receiveShadow = true;
  group.add(westLot);

  // 4. Road Grid & Intersections
  const interGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH));
  const segLen = 60; // 76 - 16
  const segHGeo = trackGeo(new THREE.PlaneGeometry(segLen, ROAD_WIDTH));
  const segVGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, segLen));

  const roadSurfaceY = 0.03;

  // Intersections
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      const m = new THREE.Mesh(interGeo, interMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(rx, roadSurfaceY, rz);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // Horizontal Road Segments
  const blockCenters = [-76, 0, 76];
  for (const rz of ROAD_COORDS) {
    for (const bx of blockCenters) {
      const m = new THREE.Mesh(segHGeo, roadHMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, roadSurfaceY, rz);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // Vertical Road Segments
  for (const rx of ROAD_COORDS) {
    for (const bz of blockCenters) {
      const m = new THREE.Mesh(segVGeo, roadVMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(rx, roadSurfaceY, bz);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // Raised Sidewalk Slab for each of the 9 city blocks
  const blockGeo = trackGeo(new THREE.BoxGeometry(60, 0.18, 60));
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      const slab = new THREE.Mesh(blockGeo, sidewalkMat);
      slab.position.set(bx, 0.09, bz);
      slab.receiveShadow = true;
      group.add(slab);
    }
  }

  // Helper to add a rich composite multi-part building
  const addBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    facadeIdx: number,
    options?: { spire?: boolean; neonTrim?: boolean; awningColor?: number; setback?: boolean }
  ) => {
    const bGroup = new THREE.Group();
    const baseMat = buildingMaterials[facadeIdx % buildingMaterials.length];

    // Main tower shaft
    const shaftGeo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const shaft = new THREE.Mesh(shaftGeo, baseMat);
    shaft.position.y = h / 2 + 0.18;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    bGroup.add(shaft);

    // Parapet roof rim
    const roofRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.4, 0.75, d + 0.4)), roofMat);
    roofRim.position.y = h + 0.45;
    bGroup.add(roofRim);

    // Ground floor storefront canopy / lobby plinth
    const lobby = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.7, 3.2, d + 0.7)), accentDarkMat);
    lobby.position.y = 1.78;
    lobby.castShadow = true;
    lobby.receiveShadow = true;
    bGroup.add(lobby);

    if (options?.awningColor) {
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 1.8, 0.35, 2.2)),
        trackMat(new THREE.MeshStandardMaterial({ color: options.awningColor, roughness: 0.65 }))
      );
      awning.position.set(0, 3.6, d / 2 + 0.9);
      bGroup.add(awning);
    }

    if (options?.setback) {
      const upperH = h * 0.32;
      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.66, upperH, d * 0.66)), baseMat);
      upper.position.y = h + upperH / 2 + 0.2;
      upper.castShadow = true;
      bGroup.add(upper);

      const upperCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.68, 0.6, d * 0.68)), roofMat);
      upperCap.position.y = h + upperH + 0.45;
      bGroup.add(upperCap);

      if (options.spire) {
        const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.55, 11, 8)), accentGoldMat);
        spire.position.y = h + upperH + 6.0;
        bGroup.add(spire);
      }
    } else if (options?.spire) {
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.5, 12, 8)), accentDarkMat);
      spire.position.y = h + 6.5;
      bGroup.add(spire);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.55, 8, 8)), trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })));
      beacon.position.y = h + 12.6;
      bGroup.add(beacon);
    } else {
      // Rooftop AC unit detail
      const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.28, 1.8, d * 0.28)), accentDarkMat);
      ac.position.set(w * 0.16, h + 1.4, -d * 0.12);
      bGroup.add(ac);
    }

    if (options?.neonTrim) {
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 0.55, d + 0.6)), cyanNeonMat);
      trim.position.y = h - 0.6;
      bGroup.add(trim);
    }

    bGroup.position.set(x, 0, z);
    group.add(bGroup);

    colliders.push({
      minX: x - w / 2 - 0.5,
      maxX: x + w / 2 + 0.5,
      minZ: z - d / 2 - 0.5,
      maxZ: z + d / 2 + 0.5,
      height: h,
    });
    minimapBuildings.push({ x, z, w, d, kind: 'building' });
  };

  // --- BLOCK (0, 0): CENTRAL PARK PLAZA ---
  const parkLawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(52, 0.12, 52)), grassMat);
  parkLawn.position.set(0, 0.22, 0);
  parkLawn.receiveShadow = true;
  group.add(parkLawn);
  minimapBuildings.push({ x: 0, z: 0, w: 54, d: 54, kind: 'park' });

  // Cross walkways
  const walkX = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.14, 7.5)), concreteMat);
  walkX.position.set(0, 0.23, 0);
  walkX.receiveShadow = true;
  group.add(walkX);
  const walkZ = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 0.14, 56)), concreteMat);
  walkZ.position.set(0, 0.23, 0);
  walkZ.receiveShadow = true;
  group.add(walkZ);

  // Central Plaza Water Fountain
  const basinOuter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 0.85, 24)), concreteMat);
  basinOuter.position.set(0, 0.6, 0);
  basinOuter.receiveShadow = true;
  basinOuter.castShadow = true;
  group.add(basinOuter);
  const fountainWater = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.4, 6.4, 0.72, 24)),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.1, metalness: 0.1, clearcoat: 1, emissive: 0x0e7490, emissiveIntensity: 0.25 }))
  );
  fountainWater.position.set(0, 0.72, 0);
  group.add(fountainWater);
  const fountainPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.4, 3.8, 12)), concreteMat);
  fountainPillar.position.set(0, 2.2, 0);
  fountainPillar.castShadow = true;
  group.add(fountainPillar);
  const fountainRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.6, 0.18, 8, 28)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.8 }))
  );
  fountainRing.rotation.x = Math.PI / 2;
  fountainRing.position.set(0, 1.15, 0);
  group.add(fountainRing);

  colliders.push({ minX: -7.5, maxX: 7.5, minZ: -7.5, maxZ: 7.5, height: 3.5 });

  // --- BLOCK (-76, 0): DOWNTOWN WEST ---
  addBuilding(-88, -14, 22, 22, 54, 0, { spire: true, neonTrim: true, setback: true });
  addBuilding(-62, -14, 19, 20, 38, 3, { neonTrim: false });
  addBuilding(-86, 15, 22, 18, 44, 3, { setback: true });
  addBuilding(-61, 15, 18, 18, 28, 1, { awningColor: 0xef4444 });

  // --- BLOCK (76, 0): DOWNTOWN EAST ---
  addBuilding(64, -14, 20, 22, 62, 3, { spire: true, setback: true, neonTrim: true });
  addBuilding(89, -13, 19, 20, 42, 0, { awningColor: 0x3b82f6 });
  addBuilding(65, 15, 21, 18, 34, 1, { awningColor: 0xf59e0b });
  addBuilding(89, 14, 18, 20, 48, 0, { setback: true });

  // --- BLOCK (0, -76): CIVIC LANDMARK TOWER ---
  addBuilding(0, -76, 30, 28, 72, 0, { spire: true, setback: true, neonTrim: true });
  addBuilding(-21, -76, 10, 20, 18, 1);
  addBuilding(21, -76, 10, 20, 18, 1);

  // --- BLOCK (-76, -76): MIDTOWN NW + GAS CANOPY ---
  addBuilding(-87, -86, 22, 20, 24, 2, { awningColor: 0x10b981 });
  addBuilding(-60, -86, 18, 18, 30, 1);
  addBuilding(-86, -60, 20, 16, 18, 2, { awningColor: 0xf97316 });
  // Service station canopy on corner (-60, -60)
  const canopyRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 1.1, 12)), trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.3 })));
  canopyRoof.position.set(-60, 5.2, -60);
  canopyRoof.castShadow = true;
  group.add(canopyRoof);
  const canopyFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.2, 0.35, 12.2)), trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.65 })));
  canopyFascia.position.set(-60, 4.7, -60);
  group.add(canopyFascia);
  for (const cx of [-66, -54]) {
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 5.2, 10)), accentDarkMat);
    col.position.set(cx, 2.6, -60);
    col.castShadow = true;
    group.add(col);
  }
  const pumpMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
  const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 2.1, 1.1)), pumpMat);
  pump.position.set(-60, 1.2, -60);
  group.add(pump);

  // --- BLOCK (76, -76): MIDTOWN NE ---
  addBuilding(64, -86, 20, 20, 28, 2, { awningColor: 0x8b5cf6 });
  addBuilding(89, -86, 20, 20, 36, 1);
  addBuilding(64, -60, 18, 18, 22, 2);
  addBuilding(89, -60, 18, 18, 26, 3, { neonTrim: true });

  // --- BLOCK (-76, 76): CARGO & STUNT YARD ---
  const yardSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.14, 56)), concreteMat);
  yardSlab.position.set(-76, 0.22, 76);
  yardSlab.receiveShadow = true;
  group.add(yardSlab);
  // Colorful Shipping Containers
  const contColors = [0xdc2626, 0x2563eb, 0xd97706, 0x059669];
  const contSpecs = [
    { x: -92, z: 62, w: 12, d: 3.6, h: 3.6, c: 0 },
    { x: -92, z: 67, w: 12, d: 3.6, h: 3.6, c: 1 },
    { x: -92, z: 64.5, w: 12, d: 3.6, h: 3.6, c: 2, y: 3.6 },
    { x: -62, z: 90, w: 12, d: 3.6, h: 3.6, c: 3 },
  ];
  for (const cs of contSpecs) {
    const cm = trackMat(new THREE.MeshStandardMaterial({ color: contColors[cs.c], roughness: 0.65, metalness: 0.25 }));
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cs.w, cs.h, cs.d)), cm);
    mesh.position.set(cs.x, (cs.y ?? 0) + cs.h / 2 + 0.25, cs.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (!cs.y) {
      colliders.push({ minX: cs.x - cs.w / 2, maxX: cs.x + cs.w / 2, minZ: cs.z - cs.d / 2, maxZ: cs.z + cs.d / 2, height: cs.h });
      minimapBuildings.push({ x: cs.x, z: cs.z, w: cs.w, d: cs.d, kind: 'building' });
    }
  }

  // --- BLOCK (0, 76): SUNSET PROMENADE ---
  addBuilding(-16, 78, 16, 16, 16, 2, { awningColor: 0x06b6d4 });
  addBuilding(16, 78, 16, 16, 19, 2, { awningColor: 0xf43f5e });
  const plazaFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.14, 46)), concreteMat);
  plazaFloor.position.set(0, 0.22, 76);
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

  // --- BLOCK (76, 76): BAY HOTEL & RESORT ---
  addBuilding(82, 76, 26, 22, 42, 1, { setback: true, neonTrim: true, awningColor: 0x14b8a6 });
  const poolFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 0.3, 22)), concreteMat);
  poolFrame.position.set(59, 0.32, 76);
  group.add(poolFrame);
  const poolWater = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.6, 19.6)),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0x22d3ee, roughness: 0.08, clearcoat: 1, emissive: 0x0891b2, emissiveIntensity: 0.22 }))
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(59, 0.49, 76);
  group.add(poolWater);

  // --- STUNT RAMPS (Driveable!) ---
  const addRamp = (spec: StuntRamp) => {
    ramps.push(spec);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(spec.length, 0);
    shape.lineTo(spec.length, spec.height);
    shape.closePath();

    const rGeo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: spec.width, bevelEnabled: false }));
    rGeo.translate(-spec.length / 2, 0, -spec.width / 2);

    const mesh = new THREE.Mesh(rGeo, rampMat);
    mesh.position.set(spec.x, 0.05, spec.z);
    if (spec.dir === 'east') mesh.rotation.y = 0;
    else if (spec.dir === 'west') mesh.rotation.y = Math.PI;
    else if (spec.dir === 'south') mesh.rotation.y = -Math.PI / 2;
    else if (spec.dir === 'north') mesh.rotation.y = Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    minimapBuildings.push({
      x: spec.x,
      z: spec.z,
      w: spec.dir === 'east' || spec.dir === 'west' ? spec.length : spec.width,
      d: spec.dir === 'east' || spec.dir === 'west' ? spec.width : spec.length,
      kind: 'ramp',
    });
  };

  addRamp({ x: -76, z: 76, width: 7.5, length: 14, height: 3.4, dir: 'east' });
  addRamp({ x: 0, z: 114, width: 6.5, length: 12, height: 2.8, dir: 'east' });
  addRamp({ x: -38, z: -22, width: 6.2, length: 12, height: 2.6, dir: 'north' });

  // --- INSTANCED PALM TREES & STREET TREES ---
  const palmPositions: [number, number][] = [];
  // Beachfront boulevard palms
  for (let x = -110; x <= 110; x += 22) {
    palmPositions.push([x, 128]);
    if (Math.abs(x) > 12) palmPositions.push([x + 6, 140]);
  }
  // Central park & promenade palms
  palmPositions.push([-14, -14], [14, -14], [-14, 14], [14, 14]);
  palmPositions.push([-5, 60], [5, 60], [-5, 92], [5, 92]);
  palmPositions.push([54, 62], [64, 62], [54, 90], [64, 90]);
  palmPositions.push([-32, 32], [32, 32], [-32, -32], [32, -32]);

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 7.2, 7));
  trunkGeo.translate(0, 3.6, 0);
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 }));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const frondGeo = trackGeo(new THREE.ConeGeometry(2.6, 1.5, 6));
  frondGeo.scale(1.15, 0.5, 1.15);
  const frondMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d7a3e, roughness: 0.78 }));
  const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmPositions.length * 2);
  frondInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  palmPositions.forEach(([px, pz], idx) => {
    const s = 0.85 + Math.random() * 0.35;
    const yaw = Math.random() * Math.PI * 2;
    dummy.position.set(px, 0.1, pz);
    dummy.rotation.set((Math.random() - 0.5) * 0.1, yaw, (Math.random() - 0.5) * 0.1);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Lower canopy layer
    dummy.position.set(px, 0.1 + 7.0 * s, pz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(s * 1.15, s * 0.85, s * 1.15);
    dummy.updateMatrix();
    frondInst.setMatrixAt(idx * 2, dummy.matrix);

    // Upper crown tuft
    dummy.position.set(px, 0.1 + 7.8 * s, pz);
    dummy.rotation.set(0, yaw + 0.5, 0);
    dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
    dummy.updateMatrix();
    frondInst.setMatrixAt(idx * 2 + 1, dummy.matrix);

    tint.setHSL(0.32 + (Math.random() - 0.5) * 0.04, 0.45, 0.35 + (Math.random() - 0.5) * 0.08);
    frondInst.setColorAt(idx * 2, tint);
    frondInst.setColorAt(idx * 2 + 1, tint);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  frondInst.computeBoundingSphere();
  group.add(trunkInst);
  group.add(frondInst);

  // Park Broadleaf Trees (Instanced)
  const treeCoords: [number, number][] = [
    [-20, -20], [20, -20], [-20, 20], [20, 20],
    [-21, -8], [21, -8], [-21, 9], [21, 9],
    [-9, -21], [9, -21], [-9, 21], [9, 21],
    [-46, -138], [0, -138], [46, -138], [92, -138], [-92, -138],
  ];
  const oakTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7));
  oakTrunkGeo.translate(0, 1.6, 0);
  const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, treeCoords.length);
  oakTrunkInst.castShadow = true;

  const oakCrownGeo = trackGeo(new THREE.DodecahedronGeometry(2.6, 1));
  const oakCrownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f8a3c, roughness: 0.85 }));
  const oakCrownInst = new THREE.InstancedMesh(oakCrownGeo, oakCrownMat, treeCoords.length);
  oakCrownInst.castShadow = true;

  treeCoords.forEach(([tx, tz], idx) => {
    const s = 0.85 + Math.random() * 0.35;
    dummy.position.set(tx, 0.18, tz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 0.18 + 4.2 * s, tz);
    dummy.scale.set(s * 1.1, s * 0.9, s * 1.1);
    dummy.updateMatrix();
    oakCrownInst.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.28 + Math.random() * 0.06, 0.42, 0.34 + Math.random() * 0.08);
    oakCrownInst.setColorAt(idx, tint);
  });
  oakTrunkInst.instanceMatrix.needsUpdate = true;
  oakCrownInst.instanceMatrix.needsUpdate = true;
  if (oakCrownInst.instanceColor) oakCrownInst.instanceColor.needsUpdate = true;
  oakTrunkInst.computeBoundingSphere();
  oakCrownInst.computeBoundingSphere();
  group.add(oakTrunkInst);
  group.add(oakCrownInst);

  // --- INSTANCED STREET LAMPS ---
  const lampCoords: { x: number; z: number; rot: number }[] = [];
  for (const rz of ROAD_COORDS) {
    for (const bx of [-96, -56, -18, 18, 56, 96]) {
      lampCoords.push({ x: bx, z: rz - 9.2, rot: 0 });
      lampCoords.push({ x: bx, z: rz + 9.2, rot: Math.PI });
    }
  }
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6));
  poleGeo.translate(0, 3.1, 0);
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }));
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);

  const armGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.16, 1.8));
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, lampCoords.length);

  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.18, 0.75));
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffc857,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampCoords.length);

  lampCoords.forEach((lc, idx) => {
    dummy.position.set(lc.x, 0.15, lc.z);
    dummy.rotation.set(0, lc.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lc.x, 6.25, lc.z + (lc.rot === 0 ? 0.85 : -0.85));
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lc.x, 6.1, lc.z + (lc.rot === 0 ? 1.55 : -1.55));
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst);
  group.add(armInst);
  group.add(bulbInst);

  // --- COLLECTIBLE GOLDEN PACKAGES ---
  const pkgCoords: [number, number][] = [
    [0, 12],
    [0, -12],
    [-38, 12],
    [38, -12],
    [0, 198], // Pier tip!
    [-64, 76], // Stunt yard
    [59, 64], // Hotel pool
    [-60, -64], // Gas station
    [38, -114], // North avenue
    [-114, 38], // West avenue
    [114, 38], // East avenue
    [0, -52], // Civic plaza front
  ];
  const pkgBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.85 }));
  const pkgRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));

  pkgCoords.forEach(([px, pz], id) => {
    const cg = new THREE.Group();
    const caseMesh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.85, 0)), pkgBodyMat);
    caseMesh.position.y = 1.35;
    cg.add(caseMesh);

    const halo = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.1, 1.45, 20)), pkgRingMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.26;
    cg.add(halo);

    cg.position.set(px, 0, pz);
    group.add(cg);

    collectibles.push({
      id,
      x: px,
      z: pz,
      baseY: 0,
      collected: false,
      mesh: cg,
    });
  });

  // Ground height lookup including smooth stunt ramps!
  const getGroundHeight = (x: number, z: number): number => {
    for (const r of ramps) {
      const dx = x - r.x;
      const dz = z - r.z;
      if (r.dir === 'east' || r.dir === 'west') {
        if (Math.abs(dz) <= r.width / 2 && Math.abs(dx) <= r.length / 2) {
          const t = r.dir === 'east' ? (dx + r.length / 2) / r.length : (r.length / 2 - dx) / r.length;
          return 0.05 + Math.max(0, Math.min(1, t)) * r.height;
        }
      } else {
        if (Math.abs(dx) <= r.width / 2 && Math.abs(dz) <= r.length / 2) {
          const t = r.dir === 'south' ? (dz + r.length / 2) / r.length : (r.length / 2 - dz) / r.length;
          return 0.05 + Math.max(0, Math.min(1, t)) * r.height;
        }
      }
    }

    // Pier deck
    if (Math.abs(x) <= 7.0 && z >= 150 && z <= 218) {
      return 0.36;
    }

    // Gentle beach slope south of z = 180
    if (z > 180) {
      return Math.max(-1.8, -0.05 - (z - 180) * 0.095);
    }

    // Slightly raised sidewalk inside blocks
    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        if (Math.abs(x - bx) < 30 && Math.abs(z - bz) < 30) {
          return 0.18;
        }
      }
    }

    return 0.03;
  };

  let waveAccum = 0;
  const update = (time: number, dt: number) => {
    // Smooth ocean wave animation (throttled cheaply)
    waveAccum += dt;
    if (waveAccum > 0.04) {
      waveAccum = 0;
      const posAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const wave = Math.sin(vx * 0.055 + time * 1.4) * 0.24 + Math.cos(vz * 0.045 + time * 1.1) * 0.18;
        posAttr.setY(i, oceanBaseY[i] + wave);
      }
      posAttr.needsUpdate = true;
    }

    // Fountain pulsing water ring
    const fScale = 0.6 + ((time * 0.65) % 1) * 1.85;
    fountainRing.scale.set(fScale, fScale, 1);
    (fountainRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - ((time * 0.65) % 1) * 0.85);

    // Rotate collectibles
    for (const item of collectibles) {
      if (item.collected) continue;
      item.mesh.children[0].rotation.y = time * 1.8 + item.id;
      item.mesh.children[0].position.y = 1.35 + Math.sin(time * 2.8 + item.id) * 0.25;
    }
  };

  return {
    group,
    colliders,
    ramps,
    minimapBuildings,
    collectibles,
    roadCoords: ROAD_COORDS,
    roadWidth: ROAD_WIDTH,
    worldBound: WORLD_BOUND,
    buildingMaterials,
    lampBulbMat,
    oceanMesh,
    oceanBaseY,
    fountainRing,
    update,
    getGroundHeight,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
