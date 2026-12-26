import * as THREE from 'three';

export interface CharacterRig {
  group: THREE.Group;
  bodyTilt: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadow: THREE.Mesh;
  animate: (dt: number, speed: number, sprinting: boolean, grounded: boolean, time: number) => void;
  dispose: () => void;
}

export function createCharacter(
  contactShadowTex: THREE.Texture,
  jacketColor = 0xe11d48,
  pantsColor = 0x1e293b,
  skinColor = 0xd69e72
): CharacterRig {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = tMat(new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.0 }));
  const jacketMat = tMat(new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.58, metalness: 0.08 }));
  const shirtMat = tMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0.0 }));
  const pantsMat = tMat(new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.88, metalness: 0.05 }));
  const shoeMat = tMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.1 }));
  const hairMat = tMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82, metalness: 0.05 }));
  const glassMat = tMat(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.85 }));

  // Soft radial contact shadow
  const shadowMat = tMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const shadow = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(1.15, 1.15)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.46, 0.18, 0.28)), pantsMat);
  pelvis.position.y = 0.92;
  pelvis.castShadow = true;
  bodyTilt.add(pelvis);

  // Torso (Jacket)
  const torso = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.52, 0.58, 0.3)), jacketMat);
  torso.position.y = 1.28;
  torso.castShadow = true;
  bodyTilt.add(torso);

  // Inner shirt stripe / zipper accent
  const shirt = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 0.54, 0.315)), shirtMat);
  shirt.position.y = 1.27;
  bodyTilt.add(shirt);

  // Collar
  const collar = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.32, 0.09, 0.26)), jacketMat);
  collar.position.y = 1.58;
  bodyTilt.add(collar);

  // Neck
  const neck = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 8)), skinMat);
  neck.position.y = 1.62;
  bodyTilt.add(neck);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.81;
  bodyTilt.add(headGroup);

  const head = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.31, 0.34, 0.31)), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Hair cap
  const hair = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.34, 0.16, 0.34)), hairMat);
  hair.position.set(0, 0.13, -0.02);
  headGroup.add(hair);

  // Sunglasses (+Z is forward facing)
  const visor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.28, 0.08, 0.05)), glassMat);
  visor.position.set(0, 0.02, 0.16);
  headGroup.add(visor);

  // Arms (pivoted at shoulders)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.35, 1.5, 0);

    const sleeve = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.17, 0.42, 0.18)), jacketMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.14, 0.26, 0.14)), skinMat);
    forearm.position.y = -0.47;
    forearm.castShadow = true;
    pivot.add(forearm);

    bodyTilt.add(pivot);
    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (pivoted at hips)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.88, 0);

    const leg = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.19, 0.72, 0.22)), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    pivot.add(leg);

    const shoe = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.21, 0.14, 0.32)), shoeMat);
    shoe.position.set(0, -0.78, 0.04);
    shoe.castShadow = true;
    pivot.add(shoe);

    bodyTilt.add(pivot);
    return pivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  let walkPhase = 0;

  const animate = (dt: number, speed: number, sprinting: boolean, grounded: boolean, time: number) => {
    if (!grounded) {
      // Airborne pose
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.42, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.35, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.6, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0.35, 10, dt);
      bodyTilt.rotation.x = THREE.MathUtils.damp(bodyTilt.rotation.x, 0.1, 10, dt);
      return;
    }

    if (speed > 0.3) {
      const freq = sprinting ? 14 : 9.2;
      const amp = sprinting ? 0.92 : 0.56;
      walkPhase += dt * freq;

      leftLeg.rotation.x = Math.sin(walkPhase) * amp;
      rightLeg.rotation.x = -Math.sin(walkPhase) * amp;
      leftArm.rotation.x = -Math.sin(walkPhase) * amp * 0.85;
      rightArm.rotation.x = Math.sin(walkPhase) * amp * 0.85;

      bodyTilt.rotation.x = THREE.MathUtils.damp(bodyTilt.rotation.x, sprinting ? 0.16 : 0.05, 10, dt);
      bodyTilt.position.y = Math.abs(Math.cos(walkPhase)) * (sprinting ? 0.09 : 0.045);
    } else {
      // Subtle idle breathing
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, Math.sin(time * 2) * 0.04, 8, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -Math.sin(time * 2) * 0.04, 8, dt);
      bodyTilt.rotation.x = THREE.MathUtils.damp(bodyTilt.rotation.x, 0, 10, dt);
      bodyTilt.position.y = Math.sin(time * 2.4) * 0.02;
    }
  };

  return {
    group,
    bodyTilt,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    animate,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
