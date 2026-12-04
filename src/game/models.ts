import * as THREE from 'three';
import {
  ARENA_HALF_SIZE,
  BoxCollider,
  MapId,
  WeaponId,
  ZombieKind,
} from './types';
import {
  createAsphaltTextures,
  createConcreteTextures,
  createContactShadowTexture,
  createCorrugatedMetalTextures,
  createDesertSandTextures,
  createStoneBrickTextures,
  createVillageGroundTextures,
} from './textures';

export interface SurvivorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
}

export interface JeepRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightGlows: THREE.Mesh[];
  taillightGlows: THREE.Mesh[];
}

export interface ZombieRig {
  root: THREE.Group;
  body: THREE.Group;
  headMesh: THREE.Mesh;
  bodyMesh: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphRing: THREE.Mesh | null;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export interface FuelBarrelProp {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  hp: number;
  exploded: boolean;
}

export interface BuiltArena {
  group: THREE.Group;
  colliders: BoxCollider[];
  barrels: FuelBarrelProp[];
  flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[];
  spawnPoints: THREE.Vector3[];
  disposables: Array<{ dispose: () => void }>;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

export function createContactShadowDisc(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTex(),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

function buildWeaponMesh(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.35,
    metalness: 0.82,
  });
  const gunSteel = new THREE.MeshStandardMaterial({
    color: 0x3b4452,
    roughness: 0.28,
    metalness: 0.88,
  });
  const woodGrip = new THREE.MeshStandardMaterial({
    color: 0x6b3f22,
    roughness: 0.78,
    metalness: 0.08,
  });
  const goldAccent = new THREE.MeshStandardMaterial({
    color: 0xd99429,
    roughness: 0.25,
    metalness: 0.9,
  });

  if (id === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.34), gunSteel);
    slide.position.set(0, 0.04, -0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.09), darkMetal);
    grip.position.set(0, -0.05, 0.01);
    grip.rotation.x = 0.22;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.03), goldAccent);
    sight.position.set(0, 0.09, -0.24);
    g.add(slide, grip, sight);
  } else if (id === 'rifle') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.56), darkMetal);
    receiver.position.set(0, 0.04, -0.18);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 10), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, -0.62);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.28), woodGrip);
    stock.position.set(0, 0.02, 0.2);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.09), gunSteel);
    mag.position.set(0, -0.11, -0.24);
    mag.rotation.x = -0.25;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.09, 0.26), woodGrip);
    handguard.position.set(0, 0.04, -0.45);
    g.add(receiver, barrel, stock, mag, handguard);
  } else if (id === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.48), darkMetal);
    body.position.set(0, 0.04, -0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 10), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.065, -0.58);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 10), woodGrip);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.015, -0.48);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.28), woodGrip);
    stock.position.set(0, 0.0, 0.18);
    g.add(body, barrel, pump, stock);
  } else {
    // Sniper Rifle with tactical scope & muzzle brake
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.62), darkMetal);
    receiver.position.set(0, 0.04, -0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.72, 10), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, -0.82);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.11), goldAccent);
    muzzleBrake.position.set(0, 0.06, -1.16);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.34, 12), gunSteel);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.155, -0.24);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.34), darkMetal);
    stock.position.set(0, 0.015, 0.24);
    g.add(receiver, barrel, muzzleBrake, scopeTube, stock);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });
  return g;
}

export function buildSurvivorModel(): SurvivorRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadow = createContactShadowDisc(0.75);
  root.add(shadow);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.78,
    metalness: 0.12,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x141a22,
    roughness: 0.42,
    metalness: 0.65,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.26,
    metalness: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x2b2926,
    roughness: 0.86,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.55,
    metalness: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99672,
    roughness: 0.75,
    metalness: 0.02,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xffb020,
    emissive: 0xff8c00,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.9,
  });

  // Legs
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.82, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.24), pantsMat);
    thigh.position.y = -0.23;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.22), pantsMat);
    shin.position.y = -0.58;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.16, 0.32), bootMat);
    boot.position.set(0, -0.74, -0.04);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.08), armorMat);
    kneePad.position.set(0, -0.44, -0.12);
    leg.add(thigh, shin, boot, kneePad);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso + Armored Tactical Vest + Backpack
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.32), jacketMat);
  torso.position.y = 1.15;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.37), armorMat);
  vest.position.y = 1.18;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.06), goldTrimMat);
  chestPlate.position.set(0, 1.24, -0.19);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.1, 0.36), bootMat);
  belt.position.y = 0.86;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.46, 0.2), armorMat);
  backpack.position.set(0, 1.18, 0.26);
  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.05), goldTrimMat);
  packAccent.position.set(0, 1.32, 0.37);
  bodyPivot.add(torso, vest, chestPlate, belt, backpack, packAccent);

  // Head + Tactical Helmet + Glowing Visor
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 10), skinMat);
  neck.position.y = -0.02;
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  cranium.position.y = 0.16;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat);
  helmet.position.y = 0.21;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.08), visorMat);
  visor.position.set(0, 0.19, -0.14);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.33), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 }));
  scarf.position.y = 0.02;
  head.add(neck, cranium, helmet, visor, scarf);
  bodyPivot.add(head);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.37, 1.4, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.17), jacketMat);
  lUpper.position.y = -0.16;
  const lPad = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.21), armorMat);
  lPad.position.y = -0.02;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.14), bootMat);
  lHand.position.set(0.04, -0.36, -0.14);
  lHand.rotation.x = 0.6;
  leftArm.add(lUpper, lPad, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 1.4, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.17), jacketMat);
  rUpper.position.y = -0.16;
  const rPad = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.21), goldTrimMat);
  rPad.position.y = -0.02;
  const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.32), bootMat);
  rForearm.position.set(-0.04, -0.24, -0.18);
  rightArm.add(rUpper, rPad, rForearm);

  // Switchable 3D Weapons attached to Right Arm
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(-0.06, -0.22, -0.34);
  rightArm.add(weaponSocket);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    pistol: buildWeaponMesh('pistol'),
    rifle: buildWeaponMesh('rifle'),
    shotgun: buildWeaponMesh('shotgun'),
    sniper: buildWeaponMesh('sniper'),
  };
  (Object.keys(weaponMeshes) as WeaponId[]).forEach((k) => {
    weaponMeshes[k].visible = k === 'rifle';
    weaponSocket.add(weaponMeshes[k]);
  });

  // Dynamic muzzle flash mesh + point light
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
  );
  muzzleFlash.position.set(0, 0.05, -0.85);
  muzzleFlash.visible = false;
  weaponSocket.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffaa33, 0, 12, 2);
  muzzleLight.position.set(0, 0.08, -0.95);
  weaponSocket.add(muzzleLight);

  bodyPivot.add(leftArm, rightArm);

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadow && o !== muzzleFlash) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponMeshes,
    muzzleFlash,
    muzzleLight,
  };
}

export function buildArmoredJeepModel(): JeepRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadow = createContactShadowDisc(2.9);
  shadow.scale.set(0.82, 1, 1.35);
  root.add(shadow);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x3a4435,
    roughness: 0.72,
    metalness: 0.35,
  });
  const armorPlateMat = new THREE.MeshStandardMaterial({
    color: 0x222923,
    roughness: 0.45,
    metalness: 0.68,
  });
  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x16191d,
    roughness: 0.32,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.75,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b38,
    roughness: 0.14,
    metalness: 0.6,
    transparent: true,
    opacity: 0.78,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    roughness: 0.92,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x737d87,
    roughness: 0.3,
    metalness: 0.85,
  });

  // Main chassis & underbody
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.56, 4.4), hullMat);
  chassis.position.set(0, 0.86, 0);
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 4.1), armorPlateMat);
  skidPlate.position.set(0, 0.52, 0);

  // Sloped Hood & Front Armored Grille + Bull Bar
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.46, 1.55), hullMat);
  hood.position.set(0, 1.24, -1.32);
  const grill = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.38, 0.12), armorPlateMat);
  grill.position.set(0, 1.15, -2.12);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.24, 0.26), cageMat);
  bumper.position.set(0, 0.76, -2.26);
  const bullBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.65, 8), cageMat);
  bullBarL.position.set(-0.62, 1.06, -2.28);
  const bullBarR = bullBarL.clone();
  bullBarR.position.x = 0.62;
  const bullBarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.32, 8), cageMat);
  bullBarTop.rotation.z = Math.PI / 2;
  bullBarTop.position.set(0, 1.35, -2.28);

  // Side armored fenders & gold tactical stripe
  const fenderFL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.15), armorPlateMat);
  fenderFL.position.set(-1.14, 1.04, -1.32);
  const fenderFR = fenderFL.clone();
  fenderFR.position.x = 1.14;
  const fenderRL = fenderFL.clone();
  fenderRL.position.z = 1.32;
  const fenderRR = fenderFR.clone();
  fenderRR.position.z = 1.32;
  const sideStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 2.3), accentMat);
  sideStripeL.position.set(-1.09, 0.96, 0.15);
  const sideStripeR = sideStripeL.clone();
  sideStripeR.position.x = 1.09;

  // Windshield + Roll Cage + Roof Rack
  const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.66, 0.1), armorPlateMat);
  windshieldFrame.position.set(0, 1.72, -0.58);
  windshieldFrame.rotation.x = -0.22;
  const windshieldGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.5, 0.12), glassMat);
  windshieldGlass.position.set(0, 1.73, -0.58);
  windshieldGlass.rotation.x = -0.22;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 2.25), armorPlateMat);
  roof.position.set(0, 2.08, 0.65);
  const roofLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.11, 0.16), accentMat);
  roofLightBar.position.set(0, 2.18, -0.35);

  const postPositions = [
    [-0.9, 1.64, 0.55],
    [0.9, 1.64, 0.55],
    [-0.9, 1.64, 1.7],
    [0.9, 1.64, 1.7],
  ];
  postPositions.forEach(([px, py, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 8), cageMat);
    post.position.set(px, py, pz);
    bodyGroup.add(post);
  });

  // Interior seats & spare tire on rear
  const seatL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.48), cageMat);
  seatL.position.set(-0.45, 1.38, 0.25);
  const seatR = seatL.clone();
  seatR.position.x = 0.45;

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16), tireMat);
  spareTire.rotation.x = Math.PI / 2;
  spareTire.position.set(0, 1.24, 2.3);
  const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 10), rimMat);
  spareRim.rotation.x = Math.PI / 2;
  spareRim.position.set(0, 1.24, 2.3);

  // Glowing Headlights & Taillights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd166,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
  hlL.position.set(-0.66, 1.18, -2.17);
  const hlR = hlL.clone();
  hlR.position.x = 0.66;

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), tailMat);
  tlL.position.set(-0.76, 1.05, 2.22);
  const tlR = tlL.clone();
  tlR.position.x = 0.76;

  bodyGroup.add(
    chassis,
    skidPlate,
    hood,
    grill,
    bumper,
    bullBarL,
    bullBarR,
    bullBarTop,
    fenderFL,
    fenderFR,
    fenderRL,
    fenderRR,
    sideStripeL,
    sideStripeR,
    windshieldFrame,
    windshieldGlass,
    roof,
    roofLightBar,
    seatL,
    seatR,
    spareTire,
    spareRim,
    hlL,
    hlR,
    tlL,
    tlR,
  );

  // 4 Rotating Wheels (with front steering pivots)
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelOffsets: Array<[number, number, boolean]> = [
    [-1.16, -1.36, true],
    [1.16, -1.36, true],
    [-1.16, 1.36, false],
    [1.16, 1.36, false],
  ];

  for (const [wx, wz, isFront] of wheelOffsets) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.5, wz);
    const wheelSpin = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.38, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.48), cageMat);
    wheelSpin.add(tire, rim, hub);
    steerPivot.add(wheelSpin);
    root.add(steerPivot);
    wheels.push(wheelSpin);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadow) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    wheels,
    frontSteerPivots,
    headlightGlows: [hlL, hlR],
    taillightGlows: [tlL, tlR],
  };
}

export function buildZombieModel(kind: ZombieKind): ZombieRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = kind === 'boss' ? 2.15 : kind === 'runner' ? 0.94 : 1.04;
  body.scale.setScalar(scale);

  const shadow = createContactShadowDisc(kind === 'boss' ? 1.55 : 0.72);
  root.add(shadow);

  const skinColor =
    kind === 'boss' ? 0x3b2224 : kind === 'runner' ? 0x6b2226 : 0x566953;
  const clothColor =
    kind === 'boss' ? 0x1d1a1f : kind === 'runner' ? 0x2f1517 : 0x2c333b;
  const eyeColor =
    kind === 'boss' ? 0xff4500 : kind === 'runner' ? 0xff1e42 : 0xa3e635;

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.82,
    metalness: 0.08,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: 0.9,
    metalness: 0.05,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColor,
    emissive: eyeColor,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const flashMaterials: THREE.MeshStandardMaterial[] = [skinMat, clothMat];

  // Legs
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.78, 0);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'runner' ? 0.16 : 0.2, 0.76, 0.2),
      clothMat,
    );
    mesh.position.y = -0.38;
    leg.add(mesh);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Torso (hit target)
  const torsoWidth = kind === 'boss' ? 0.78 : kind === 'runner' ? 0.44 : 0.54;
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth, 0.66, 0.34),
    clothMat,
  );
  bodyMesh.position.y = 1.12;
  body.add(bodyMesh);

  // Boss armor plates & volcanic core ribs
  if (kind === 'boss') {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      emissive: 0xff3b00,
      emissiveIntensity: 2.0,
      roughness: 0.3,
    });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.38), coreMat);
    core.position.set(0, 1.16, -0.02);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.38,
      metalness: 0.78,
    });
    const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 6), spikeMat);
    spikeL.position.set(-0.46, 1.54, 0);
    spikeL.rotation.z = 0.42;
    const spikeR = spikeL.clone();
    spikeR.position.x = 0.46;
    spikeR.rotation.z = -0.42;
    body.add(core, spikeL, spikeR);
  }

  // Head (headshot target!)
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  headMesh.position.set(0, 1.64, -0.04);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.05), eyeMat);
  eyeL.position.set(-0.08, 0.04, -0.15);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), clothMat);
  jaw.position.set(0, -0.14, -0.04);
  headMesh.add(eyeL, eyeR, jaw);
  body.add(headMesh);

  // Outstretched zombie arms
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * (torsoWidth * 0.5 + 0.1), 1.38, 0);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'boss' ? 0.24 : 0.14, 0.15, 0.62),
      skinMat,
    );
    upper.position.set(0, -0.04, -0.28);
    arm.add(upper);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Boss ground-slam telegraph ring
  let telegraphRing: THREE.Mesh | null = null;
  if (kind === 'boss') {
    const ringGeo = new THREE.RingGeometry(1.4, 5.4, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff2a2a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.position.y = 0.06;
    root.add(telegraphRing);
  }

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadow && o !== telegraphRing) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    root,
    body,
    headMesh,
    bodyMesh,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing,
    flashMaterials,
  };
}

export function buildFuelBarrelModel(): THREE.Group {
  const g = new THREE.Group();
  const shadow = createContactShadowDisc(0.65);
  g.add(shadow);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    roughness: 0.42,
    metalness: 0.58,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.5,
    metalness: 0.35,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.38,
    metalness: 0.8,
  });

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.24, 16), redMat);
  drum.position.y = 0.62;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.22, 16), bandMat);
  band.position.y = 0.68;
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 18), rimMat);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 1.22;
  const botRim = topRim.clone();
  botRim.position.y = 0.06;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 8), rimMat);
  cap.position.set(0.16, 1.26, 0);

  g.add(drum, band, topRim, botRim, cap);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadow) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildAirdropModel(): {
  root: THREE.Group;
  parachute: THREE.Group;
  beacon: THREE.Mesh;
} {
  const root = new THREE.Group();
  const shadow = createContactShadowDisc(1.1);
  root.add(shadow);

  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.48,
    metalness: 0.55,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.32,
    metalness: 0.78,
  });
  const flareMat = new THREE.MeshBasicMaterial({
    color: 0xffa62b,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.3), crateMat);
  box.position.y = 0.55;
  const strapA = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 1.36), strapMat);
  strapA.position.y = 0.55;
  const topLid = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.38), strapMat);
  topLid.position.y = 1.08;

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 22, 12, 1, true),
    flareMat,
  );
  beacon.position.y = 11.5;

  const parachute = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 4.6;
  parachute.add(canopy);
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  [
    [-0.55, -0.55],
    [0.55, -0.55],
    [-0.55, 0.55],
    [0.55, 0.55],
  ].forEach(([rx, rz]) => {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.8, 5), ropeMat);
    rope.position.set(rx * 1.6, 2.8, rz * 1.6);
    rope.rotation.z = -rx * 0.35;
    rope.rotation.x = rz * 0.35;
    parachute.add(rope);
  });

  root.add(box, strapA, topLid, beacon, parachute);
  box.castShadow = true;
  box.receiveShadow = true;
  return { root, parachute, beacon };
}

function buildAbandonedCar(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.78,
    metalness: 0.42,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x151d24,
    roughness: 0.2,
    metalness: 0.5,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x121316,
    roughness: 0.92,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 4.1), bodyMat);
  lower.position.y = 0.64;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 2.0), bodyMat);
  cabin.position.set(0, 1.22, 0.15);
  const windowBand = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.38, 1.8), glassMat);
  windowBand.position.set(0, 1.22, 0.15);
  g.add(lower, cabin, windowBand);

  [
    [-0.95, -1.25],
    [0.95, -1.25],
    [-0.95, 1.25],
    [0.95, 1.25],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    g.add(w);
  });

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function buildWatchtower(metalMat: THREE.Material, woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const legPos = [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ];
  legPos.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 9.2, 0.24), metalMat);
    leg.position.set(lx, 4.6, lz);
    g.add(leg);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 3.8), woodMat);
  deck.position.y = 7.2;
  const railF = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 0.18), metalMat);
  railF.position.set(0, 7.85, -1.8);
  const railB = railF.clone();
  railB.position.z = 1.8;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 4.2), metalMat);
  roof.position.y = 9.4;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffaa33 }),
  );
  beacon.position.set(0, 9.8, 0);
  g.add(deck, railF, railB, roof, beacon);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== beacon) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function buildDeadTree(barkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 4.4, 8), barkMat);
  trunk.position.y = 2.2;
  trunk.rotation.z = 0.06;
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.4, 6), barkMat);
  b1.position.set(0.65, 3.6, 0.2);
  b1.rotation.z = -0.68;
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 2.2, 6), barkMat);
  b2.position.set(-0.62, 3.3, -0.25);
  b2.rotation.z = 0.72;
  const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.8, 6), barkMat);
  b3.position.set(0.1, 4.3, -0.55);
  b3.rotation.x = -0.6;
  g.add(trunk, b1, b2, b3);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildArenaMap(
  mapId: MapId,
  anisotropy: number,
  isSoftwareGl: boolean,
): BuiltArena {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const barrels: FuelBarrelProp[] = [];
  const flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] =
    [];
  const disposables: Array<{ dispose: () => void }> = [];

  const addBoxCollider = (cx: number, cz: number, w: number, d: number, h: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      height: h,
    });
  };

  let nextBarrelId = 1;
  const placeBarrel = (x: number, z: number) => {
    const mesh = buildFuelBarrelModel();
    mesh.position.set(x, 0, z);
    group.add(mesh);
    barrels.push({
      id: nextBarrelId++,
      mesh,
      position: new THREE.Vector3(x, 0, z),
      hp: 40,
      exploded: false,
    });
  };

  const spawnPoints: THREE.Vector3[] = [
    new THREE.Vector3(-42, 0, -42),
    new THREE.Vector3(0, 0, -46),
    new THREE.Vector3(42, 0, -42),
    new THREE.Vector3(-46, 0, 0),
    new THREE.Vector3(46, 0, 0),
    new THREE.Vector3(-42, 0, 42),
    new THREE.Vector3(0, 0, 46),
    new THREE.Vector3(42, 0, 42),
  ];

  // Extended terrain plane so horizon fades seamlessly into fog (no floating box!)
  if (mapId === 'city') {
    const asphalt = createAsphaltTextures(anisotropy, 34);
    const concrete = createConcreteTextures(anisotropy, 3, 2);
    disposables.push(asphalt.map, asphalt.bumpMap, concrete.map, concrete.bumpMap);

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphalt.map,
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.06,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    // Cross-avenue road markings (offset +0.025 on Y to prevent Z-fighting)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xd4a644,
      roughness: 0.85,
    });
    for (let i = -48; i <= 48; i += 8) {
      if (Math.abs(i) < 6) continue;
      const s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.4), stripeMat);
      s1.rotation.x = -Math.PI / 2;
      s1.position.set(0, 0.025, i);
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.45), stripeMat);
      s2.rotation.x = -Math.PI / 2;
      s2.position.set(i, 0.025, 0);
      group.add(s1, s2);
    }

    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: concrete.map,
      bumpMap: concrete.bumpMap,
      bumpScale: 0.08,
      roughness: 0.86,
      metalness: 0.08,
    });
    const darkTrim = new THREE.MeshStandardMaterial({
      color: 0x202630,
      roughness: 0.55,
      metalness: 0.45,
    });
    const litWinMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    // Ruined city blocks (framing the streets & skyline landmark ahead)
    const buildings: Array<[number, number, number, number, number]> = [
      [-26, -28, 14, 14, 15],
      [26, -28, 15, 13, 19],
      [-28, 26, 13, 15, 13],
      [28, 28, 15, 14, 16],
      [0, -64, 22, 12, 26], // Tall landmark tower straight ahead from spawn!
      [-64, -8, 12, 22, 18],
      [64, 10, 12, 22, 20],
      [-58, -54, 16, 16, 22],
      [58, -52, 16, 16, 17],
      [-56, 56, 18, 14, 16],
      [56, 56, 18, 14, 21],
    ];
    for (const [bx, bz, bw, bd, bh] of buildings) {
      const bGroup = new THREE.Group();
      bGroup.position.set(bx, 0, bz);
      const main = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingMat);
      main.position.y = bh / 2;
      main.castShadow = true;
      main.receiveShadow = true;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.7, bd + 0.6), darkTrim);
      cornice.position.y = bh + 0.25;
      const roofUnit = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.42, 2.2, bd * 0.42),
        darkTrim,
      );
      roofUnit.position.set(bw * 0.14, bh + 1.3, -bd * 0.1);
      bGroup.add(main, cornice, roofUnit);

      // Recessed window strips
      for (let wy = 3; wy < bh - 2; wy += 3.6) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.7, 1.3, bd + 0.12),
          wy === 3 && Math.abs(bx) < 35 ? litWinMat : darkTrim,
        );
        win.position.y = wy;
        bGroup.add(win);
      }

      group.add(bGroup);
      if (Math.abs(bx) < ARENA_HALF_SIZE && Math.abs(bz) < ARENA_HALF_SIZE) {
        addBoxCollider(bx, bz, bw, bd, bh);
      }
    }

    // Concrete jersey barricades & tactical crates
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x4b5545,
      roughness: 0.75,
      metalness: 0.2,
    });
    const barricades: Array<[number, number, number, number]> = [
      [-11, -13, 5.2, 1.2],
      [12, -16, 1.2, 5.2],
      [-14, 14, 5.2, 1.2],
      [13, 12, 4.8, 1.2],
      [0, -27, 6.0, 1.3],
      [-24, 0, 1.3, 5.8],
      [25, -2, 1.3, 5.8],
    ];
    for (const [cx, cz, cw, cd] of barricades) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(cw, 1.35, cd), buildingMat);
      mesh.position.set(cx, 0.675, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      addBoxCollider(cx, cz, cw, cd, 1.4);
    }

    const crateCoords: Array<[number, number]> = [
      [-10, -10.5],
      [15, -14],
      [-13, 16.5],
      [16, 14],
    ];
    for (const [cx, cz] of crateCoords) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 1.7), crateMat);
      crate.position.set(cx, 0.7, cz);
      crate.castShadow = true;
      crate.receiveShadow = true;
      group.add(crate);
      addBoxCollider(cx, cz, 1.7, 1.7, 1.4);
    }

    // Abandoned cars along avenues
    const carSpecs: Array<[number, number, number, number]> = [
      [-10, -25, 0.3, 0x7c2d12],
      [16, 22, -0.4, 0x334155],
      [-22, 10, 1.3, 0x4b5563],
    ];
    for (const [cx, cz, rot, col] of carSpecs) {
      const car = buildAbandonedCar(col);
      car.position.set(cx, 0, cz);
      car.rotation.y = rot;
      group.add(car);
      addBoxCollider(cx, cz, 2.4, 4.2, 1.6);
    }

    // Flickering streetlights (capped at 4 PointLights for performance)
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x262c36,
      roughness: 0.4,
      metalness: 0.8,
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffcb74 });
    const streetLights: Array<[number, number]> = [
      [-9, -18],
      [9, -18],
      [-9, 18],
      [9, 18],
    ];
    streetLights.forEach(([lx, lz], idx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), poleMat);
      pole.position.set(lx, 3.6, lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.14), poleMat);
      arm.position.set(lx > 0 ? lx - 0.8 : lx + 0.8, 7.1, lz);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.28), bulbMat);
      bulb.position.set(lx > 0 ? lx - 1.5 : lx + 1.5, 6.95, lz);
      group.add(pole, arm, bulb);
      if (!isSoftwareGl || idx < 2) {
        const pl = new THREE.PointLight(0xffb85c, 16, 24, 1.8);
        pl.position.set(bulb.position.x, 6.5, lz);
        group.add(pl);
        flickerLights.push({ light: pl, baseIntensity: 16, phase: idx * 1.9 });
      }
    });

    // Explosive red fuel barrels at tactical choke points
    placeBarrel(-7.5, -14.5);
    placeBarrel(10.5, -18);
    placeBarrel(-15, 11.5);
    placeBarrel(14, 9.5);
    placeBarrel(0, -24.5);
    placeBarrel(-21, -2);
  } else if (mapId === 'desert') {
    const sand = createDesertSandTextures(anisotropy, 36);
    const oliveMetal = createCorrugatedMetalTextures(anisotropy, '#4d5b44');
    const rustMetal = createCorrugatedMetalTextures(anisotropy, '#8f4025');
    const navyMetal = createCorrugatedMetalTextures(anisotropy, '#2c4257');
    disposables.push(
      sand.map,
      sand.bumpMap,
      oliveMetal.map,
      oliveMetal.bumpMap,
      rustMetal.map,
      rustMetal.bumpMap,
      navyMetal.map,
      navyMetal.bumpMap,
    );

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sand.map,
      bumpMap: sand.bumpMap,
      bumpScale: 0.12,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    // Helipad concrete decal in center plaza
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x6b6457,
      roughness: 0.88,
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.08, 24), padMat);
    pad.position.set(0, 0.02, -4);
    pad.receiveShadow = true;
    group.add(pad);

    const containerMats = [
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: oliveMetal.map,
        bumpMap: oliveMetal.bumpMap,
        bumpScale: 0.08,
        roughness: 0.58,
        metalness: 0.48,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rustMetal.map,
        bumpMap: rustMetal.bumpMap,
        bumpScale: 0.08,
        roughness: 0.65,
        metalness: 0.42,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: navyMetal.map,
        bumpMap: navyMetal.bumpMap,
        bumpScale: 0.08,
        roughness: 0.52,
        metalness: 0.54,
      }),
    ];

    // Military shipping containers
    const containers: Array<[number, number, number, number, number]> = [
      [-18, -18, 8.2, 3.0, 0],
      [20, -16, 3.0, 8.2, 1],
      [-22, 16, 3.0, 8.2, 2],
      [18, 20, 8.2, 3.0, 0],
      [0, -34, 9.0, 3.2, 1],
      [-34, -2, 3.2, 9.0, 2],
      [34, 4, 3.2, 9.0, 0],
    ];
    for (const [cx, cz, cw, cd, matIdx] of containers) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(cw, 3.1, cd),
        containerMats[matIdx],
      );
      m.position.set(cx, 1.55, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      addBoxCollider(cx, cz, cw, cd, 3.1);
    }

    // Watchtowers (tall silhouette landmarks!)
    const towerMetal = new THREE.MeshStandardMaterial({
      color: 0x3b3832,
      roughness: 0.5,
      metalness: 0.65,
    });
    const towerWood = new THREE.MeshStandardMaterial({
      color: 0x7c5c3b,
      roughness: 0.85,
    });
    const towerSpots: Array<[number, number]> = [
      [-32, -32],
      [32, -32],
      [0, -56], // Landmark radar/watchtower straight ahead
      [-32, 32],
      [32, 32],
    ];
    for (const [tx, tz] of towerSpots) {
      const tower = buildWatchtower(towerMetal, towerWood);
      tower.position.set(tx, 0, tz);
      group.add(tower);
      if (Math.abs(tx) < ARENA_HALF_SIZE && Math.abs(tz) < ARENA_HALF_SIZE) {
        addBoxCollider(tx, tz, 3.4, 3.4, 9.2);
      }
    }

    // Sandbag bunkers
    const sandbagMat = new THREE.MeshStandardMaterial({
      color: 0x9c8258,
      roughness: 0.94,
    });
    const bunkers: Array<[number, number, number, number]> = [
      [-10, -9, 4.4, 1.2],
      [11, -9, 4.4, 1.2],
      [-11, 12, 4.4, 1.2],
      [11, 12, 4.4, 1.2],
    ];
    for (const [bx, bz, bw, bd] of bunkers) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.15, bd), sandbagMat);
      b.position.set(bx, 0.575, bz);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);
      addBoxCollider(bx, bz, bw, bd, 1.2);
    }

    // Perimeter sandstone rock outcrops (natural outdoor boundary)
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x8c633e,
      roughness: 0.92,
    });
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const dist = 62 + (i % 3) * 8;
      const rx = Math.cos(ang) * dist;
      const rz = Math.sin(ang) * dist;
      const h = 5 + (i % 4) * 3.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 0), rockMat);
      rock.position.set(rx, h * 0.35, rz);
      rock.scale.set(1.8, h / 5, 1.4);
      rock.rotation.y = ang;
      group.add(rock);
    }

    // Extra explosive red fuel barrels!
    placeBarrel(-12, -16);
    placeBarrel(15, -14);
    placeBarrel(0, -29);
    placeBarrel(-17, 13);
    placeBarrel(14, 16);
    placeBarrel(-27, -2);
    placeBarrel(28, 3);
    placeBarrel(4, -19);
  } else {
    // Abandoned Village
    const earth = createVillageGroundTextures(anisotropy, 34);
    const stone = createStoneBrickTextures(anisotropy, 2, 2);
    disposables.push(earth.map, earth.bumpMap, stone.map, stone.bumpMap);

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: earth.map,
      bumpMap: earth.bumpMap,
      bumpScale: 0.1,
      roughness: 0.94,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stone.map,
      bumpMap: stone.bumpMap,
      bumpScale: 0.12,
      roughness: 0.9,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x4a2c24,
      roughness: 0.85,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728,
      roughness: 0.92,
    });

    // Old stone cottages with pitched roofs & chimneys
    const houses: Array<[number, number, number, number, number]> = [
      [-22, -22, 8.5, 7.5, 4.8],
      [22, -20, 8.0, 8.0, 5.2],
      [-24, 20, 9.0, 7.2, 4.6],
      [23, 22, 8.4, 7.8, 5.0],
      [0, -44, 10.5, 8.5, 7.4], // Tall chapel/mill silhouette ahead!
    ];
    for (const [hx, hz, hw, hd, hh] of houses) {
      const hg = new THREE.Group();
      hg.position.set(hx, 0, hz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
      base.position.y = hh / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(hw, hd) * 0.78, 3.2, 4),
        roofMat,
      );
      roof.position.y = hh + 1.55;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 1.1), wallMat);
      chimney.position.set(hw * 0.25, hh + 1.8, -hd * 0.2);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.2), woodMat);
      door.position.set(0, 1.25, hd / 2 + 0.06);
      hg.add(base, roof, chimney, door);
      group.add(hg);
      if (Math.abs(hx) < ARENA_HALF_SIZE && Math.abs(hz) < ARENA_HALF_SIZE) {
        addBoxCollider(hx, hz, hw, hd, hh);
      }
    }

    // Wooden fences
    const fences: Array<[number, number, number, number]> = [
      [-11, -13, 6.5, 0.6],
      [12, -14, 6.5, 0.6],
      [-13, 12, 0.6, 6.5],
      [13, 13, 6.5, 0.6],
    ];
    for (const [fx, fz, fw, fd] of fences) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(fw, 1.25, fd), woodMat);
      rail.position.set(fx, 0.65, fz);
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);
      addBoxCollider(fx, fz, fw, fd, 1.3);
    }

    // Dead trees framing the village & perimeter
    const treeCoords: Array<[number, number]> = [
      [-16, -4],
      [18, -3],
      [-14, -34],
      [16, -34],
      [-36, -12],
      [36, -14],
      [-34, 16],
      [35, 16],
      [-18, 36],
      [18, 36],
      [-54, -40],
      [54, -40],
      [-56, 20],
      [56, 24],
    ];
    treeCoords.forEach(([tx, tz], i) => {
      const tree = buildDeadTree(woodMat);
      tree.position.set(tx, 0, tz);
      tree.rotation.y = i * 1.1;
      tree.scale.setScalar(0.88 + (i % 3) * 0.18);
      group.add(tree);
      if (Math.abs(tx) < ARENA_HALF_SIZE && Math.abs(tz) < ARENA_HALF_SIZE) {
        addBoxCollider(tx, tz, 1.1, 1.1, 4.0);
      }
    });

    // Warm flickering campfires with logs & embers
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
    const campfires: Array<[number, number]> = [
      [-8, -19],
      [11, -21],
      [-10, 17],
      [11, 17],
    ];
    campfires.forEach(([cx, cz], idx) => {
      const pit = new THREE.Group();
      pit.position.set(cx, 0, cz);
      const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.4, 7), woodMat);
      log1.rotation.z = Math.PI / 2;
      log1.position.y = 0.14;
      const log2 = log1.clone();
      log2.rotation.y = Math.PI / 2;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 7), emberMat);
      flame.position.y = 0.48;
      pit.add(log1, log2, flame);
      group.add(pit);
      if (!isSoftwareGl || idx < 2) {
        const pl = new THREE.PointLight(0xff7722, 18, 22, 1.8);
        pl.position.set(cx, 1.3, cz);
        group.add(pl);
        flickerLights.push({ light: pl, baseIntensity: 18, phase: idx * 2.3 });
      }
    });

    placeBarrel(-5, -24);
    placeBarrel(14, -10);
    placeBarrel(-16, 15);
    placeBarrel(15, 16);
    placeBarrel(0, -34);
  }

  return {
    group,
    colliders,
    barrels,
    flickerLights,
    spawnPoints,
    disposables,
  };
}
