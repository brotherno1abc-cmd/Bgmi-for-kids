import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import JSZip from 'jszip';
import { Team } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  ponytail: THREE.Object3D | null;
  head: THREE.Object3D | null;
  muzzlePoint: THREE.Object3D;
  flashMeshes: THREE.MeshStandardMaterial[];
  mixer: THREE.AnimationMixer | null;
  isCustom: boolean;
}

export interface CustomModelTemplate {
  name: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  scale: number;
  offsetY: number;
}

const TEAM_COLORS: Record<Team, { primary: number; accent: number; badge: number }> = {
  blue: { primary: 0x2563eb, accent: 0x38bdf8, badge: 0x60a5fa },
  red: { primary: 0xc81e32, accent: 0xf43f5e, badge: 0xfb7185 },
};

/**
 * Composite multi-part Black-Ponytail Miko Priestess battle outfit.
 * Bottom-center pivot sits flush on y = 0.
 */
export function buildPriestessRig(team: Team, contactShadowTex: THREE.Texture): CharacterRig {
  const palette = TEAM_COLORS[team];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flashMeshes: THREE.MeshStandardMaterial[] = [];
  const makeMat = (color: number, roughness: number, metalness = 0.05) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    flashMeshes.push(m);
    return m;
  };

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const skinMat = makeMat(0xf4d2bc, 0.72, 0.0);
  const hairMat = makeMat(0x161920, 0.38, 0.14);
  const whiteClothMat = makeMat(0xf0ece6, 0.86, 0.0);
  const hakamaMat = makeMat(team === 'blue' ? 0x1e40af : 0x9f1239, 0.82, 0.0);
  const accentMat = makeMat(palette.accent, 0.48, 0.2);
  const bootMat = makeMat(0x23262c, 0.58, 0.15);
  const ribbonMat = makeMat(team === 'blue' ? 0x38bdf8 : 0xe11d48, 0.62, 0.05);
  const gunMat = makeMat(0x272c32, 0.34, 0.78);

  // Legs (split hakama trousers + combat tabi boots)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.78, 0);
  const llUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.54, 10), hakamaMat);
  llUpper.position.y = -0.26;
  llUpper.castShadow = true;
  const llBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.22), bootMat);
  llBoot.position.set(0, -0.65, -0.02);
  llBoot.castShadow = true;
  leftLeg.add(llUpper, llBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.78, 0);
  const rlUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.54, 10), hakamaMat);
  rlUpper.position.y = -0.26;
  rlUpper.castShadow = true;
  const rlBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.22), bootMat);
  rlBoot.position.set(0, -0.65, -0.02);
  rlBoot.castShadow = true;
  rightLeg.add(rlUpper, rlBoot);

  bodyPivot.add(leftLeg, rightLeg);

  // Flared pleated hakama waist skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.38, 12), hakamaMat);
  skirt.position.y = 0.78;
  skirt.castShadow = true;
  bodyPivot.add(skirt);

  // Obi sash with team bow accent
  const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.225, 0.14, 12), accentMat);
  obi.position.y = 0.96;
  const bowBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), ribbonMat);
  bowBack.position.set(0, 0.96, 0.21);
  bodyPivot.add(obi, bowBack);

  // White miko kosode upper torso + collar trim
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.44, 12), whiteClothMat);
  torso.position.y = 1.2;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 16), ribbonMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.42;
  // Compact chest tactical harness strap for combat silhouette
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.26), bootMat);
  strap.position.y = 1.22;
  strap.rotation.z = 0.24;
  bodyPivot.add(torso, collar, strap);

  // Left arm (wide white miko sleeve with team cuff)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 1.36, 0);
  const laSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.36, 10), whiteClothMat);
  laSleeve.position.set(0, -0.16, 0);
  laSleeve.rotation.z = 0.18;
  const laCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.115, 0.06, 10), ribbonMat);
  laCuff.position.set(-0.03, -0.32, 0);
  laCuff.rotation.z = 0.18;
  const laHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  laHand.position.set(-0.06, -0.39, -0.04);
  leftArm.add(laSleeve, laCuff, laHand);

  // Right arm holding compact rifle
  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 1.36, 0);
  const raSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.32, 10), whiteClothMat);
  raSleeve.position.set(0, -0.11, -0.1);
  raSleeve.rotation.x = Math.PI * 0.38;
  const raCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.06, 10), ribbonMat);
  raCuff.position.set(0, -0.17, -0.22);
  raCuff.rotation.x = Math.PI * 0.38;
  const raHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  raHand.position.set(0, -0.19, -0.3);

  // Bot rifle silhouette (facing -Z)
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.62), gunMat);
  rifleBody.position.set(-0.04, -0.18, -0.45);
  const rifleMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.08), bootMat);
  rifleMag.position.set(-0.04, -0.27, -0.42);
  rifleMag.rotation.x = 0.18;
  const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), gunMat);
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(-0.04, -0.17, -0.84);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(-0.04, -0.17, -0.99);
  rightArm.add(raSleeve, raCuff, raHand, rifleBody, rifleMag, rifleBarrel, muzzlePoint);
  bodyPivot.add(leftArm, rightArm);

  // Head + Hair + Animated Black Ponytail
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
  face.castShadow = true;
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.y = 0.025;
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), hairMat);
  bangs.position.set(0, 0.08, -0.13);

  // Eyes facing -Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), eyeMat);
  eyeL.position.set(-0.055, 0.01, -0.145);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), eyeMat);
  eyeR.position.set(0.055, 0.01, -0.145);

  // Hair ribbon tie at back (+Z)
  const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 8, 12), ribbonMat);
  hairTie.position.set(0, 0.05, 0.165);

  // Swinging Black Ponytail
  const ponytail = new THREE.Group();
  ponytail.position.set(0, 0.06, 0.18);
  const ptUpper = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 10), hairMat);
  ptUpper.rotation.x = Math.PI - 0.32;
  ptUpper.position.set(0, -0.16, 0.07);
  ptUpper.castShadow = true;
  const ptLower = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), hairMat);
  ptLower.rotation.x = Math.PI - 0.12;
  ptLower.position.set(0, -0.44, 0.14);
  ponytail.add(ptUpper, ptLower);

  head.add(face, hairCap, bangs, eyeL, eyeR, hairTie, ponytail);
  bodyPivot.add(head);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    ponytail,
    head,
    muzzlePoint,
    flashMeshes,
    mixer: null,
    isCustom: false,
  };
}

/**
 * Composite multi-part Tactical Armor Soldier preset.
 * Bottom-center pivot sits flush on y = 0.
 */
export function buildSoldierRig(team: Team, contactShadowTex: THREE.Texture): CharacterRig {
  const palette = TEAM_COLORS[team];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flashMeshes: THREE.MeshStandardMaterial[] = [];
  const makeMat = (color: number, roughness: number, metalness = 0.18) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    flashMeshes.push(m);
    return m;
  };

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const suitMat = makeMat(team === 'blue' ? 0x2f3b4a : 0x423234, 0.84, 0.05);
  const armorMat = makeMat(palette.primary, 0.45, 0.35);
  const visorMat = makeMat(palette.accent, 0.18, 0.85);
  const gearMat = makeMat(0x20252a, 0.52, 0.3);
  const gunMat = makeMat(0x1f2428, 0.32, 0.82);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.8, 0);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), suitMat);
  ll.position.y = -0.3;
  ll.castShadow = true;
  const llKnee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), armorMat);
  llKnee.position.set(0, -0.34, -0.1);
  const llBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.27), gearMat);
  llBoot.position.set(0, -0.7, -0.02);
  leftLeg.add(ll, llKnee, llBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.8, 0);
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), suitMat);
  rl.position.y = -0.3;
  rl.castShadow = true;
  const rlKnee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), armorMat);
  rlKnee.position.set(0, -0.34, -0.1);
  const rlBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.27), gearMat);
  rlBoot.position.set(0, -0.7, -0.02);
  rightLeg.add(rl, rlKnee, rlBoot);
  bodyPivot.add(leftLeg, rightLeg);

  // Armored chest rig & pauldrons
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), suitMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  const plateFront = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.08), armorMat);
  plateFront.position.set(0, 1.16, -0.14);
  const plateBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.1), gearMat);
  plateBack.position.set(0, 1.14, 0.16);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.3), gearMat);
  belt.position.y = 0.84;
  bodyPivot.add(torso, plateFront, plateBack, belt);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.32, 0);
  const lPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.2), armorMat);
  lPauldron.position.y = -0.02;
  const lLimb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.46, 0.14), suitMat);
  lLimb.position.y = -0.26;
  leftArm.add(lPauldron, lLimb);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.32, 0);
  const rPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.2), armorMat);
  rPauldron.position.y = -0.02;
  const rLimb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.14), suitMat);
  rLimb.position.set(0, -0.12, -0.12);
  rLimb.rotation.x = Math.PI * 0.4;
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.64), gunMat);
  rifleBody.position.set(-0.04, -0.16, -0.45);
  const rifleMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.08), gearMat);
  rifleMag.position.set(-0.04, -0.25, -0.42);
  rifleMag.rotation.x = 0.18;
  const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8), gunMat);
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(-0.04, -0.15, -0.84);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(-0.04, -0.15, -1.0);
  rightArm.add(rPauldron, rLimb, rifleBody, rifleMag, rifleBarrel, muzzlePoint);
  bodyPivot.add(leftArm, rightArm);

  // Tactical helmet + glowing visor
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), armorMat);
  helmet.scale.set(1, 0.96, 1.08);
  helmet.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.085, 0.07), visorMat);
  visor.position.set(0, 0.01, -0.17);
  const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.12), gearMat);
  chinGuard.position.set(0, -0.09, -0.11);
  head.add(helmet, visor, chinGuard);
  bodyPivot.add(head);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    ponytail: null,
    head,
    muzzlePoint,
    flashMeshes,
    mixer: null,
    isCustom: false,
  };
}

/** Instantiate a custom GLB/GLTF/ZIP model template into a CharacterRig with team marker ring. */
export function buildCustomCharacterRig(
  template: CustomModelTemplate,
  team: Team,
  contactShadowTex: THREE.Texture
): CharacterRig {
  const palette = TEAM_COLORS[team];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Subtle team foot ring so custom models read clearly as Blue vs Red
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: palette.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  root.add(ring);

  const clone = template.scene.clone(true);
  clone.scale.setScalar(template.scale);
  clone.position.y = template.offsetY;

  const flashMeshes: THREE.MeshStandardMaterial[] = [];
  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      if (m.material && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const clonedMat = (m.material as THREE.MeshStandardMaterial).clone();
        m.material = clonedMat;
        flashMeshes.push(clonedMat);
      }
    }
  });
  bodyPivot.add(clone);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.24, 1.18, -0.68);
  bodyPivot.add(muzzlePoint);

  let mixer: THREE.AnimationMixer | null = null;
  if (template.animations.length > 0) {
    mixer = new THREE.AnimationMixer(clone);
    const clip = template.animations[0];
    mixer.clipAction(clip).play();
  }

  return {
    root,
    bodyPivot,
    leftLeg: null,
    rightLeg: null,
    leftArm: null,
    rightArm: null,
    ponytail: null,
    head: null,
    muzzlePoint,
    flashMeshes,
    mixer,
    isCustom: true,
  };
}

/** Parse a user-uploaded .glb, .gltf, or .zip archive into a reusable normalized CustomModelTemplate. */
export async function loadCustomCharacterFile(file: File): Promise<CustomModelTemplate> {
  const lower = file.name.toLowerCase();
  const loader = new GLTFLoader();
  let gltfResult: { scene: THREE.Group; animations: THREE.AnimationClip[] };

  if (lower.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const files = Object.values(zip.files).filter((f) => !f.dir);
    const modelEntry =
      files.find((f) => f.name.toLowerCase().endsWith('.glb')) ||
      files.find((f) => f.name.toLowerCase().endsWith('.gltf'));
    if (!modelEntry) {
      throw new Error('No .glb or .gltf model found inside the ZIP archive.');
    }

    const blobMap = new Map<string, string>();
    const createdUrls: string[] = [];
    for (const entry of files) {
      const data = await entry.async('blob');
      const url = URL.createObjectURL(data);
      createdUrls.push(url);
      blobMap.set(entry.name.toLowerCase(), url);
      const base = entry.name.split('/').pop()?.toLowerCase();
      if (base) blobMap.set(base, url);
    }

    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (url.startsWith('blob:') || url.startsWith('data:')) return url;
      const clean = decodeURIComponent(url.replace(/^(\.\/|\/)/, '')).toLowerCase();
      const base = clean.split('/').pop() || clean;
      return blobMap.get(clean) || blobMap.get(base) || url;
    });

    const zipLoader = new GLTFLoader(manager);
    const mainBuf = await modelEntry.async('arraybuffer');
    try {
      gltfResult = await new Promise((resolve, reject) => {
        zipLoader.parse(mainBuf, '', resolve, reject);
      });
    } finally {
      setTimeout(() => {
        for (const u of createdUrls) URL.revokeObjectURL(u);
      }, 4000);
    }
  } else if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const buffer = await file.arrayBuffer();
    gltfResult = await new Promise((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });
  } else {
    throw new Error('Unsupported file type. Choose a .glb, .gltf, or .zip file.');
  }

  const scene = gltfResult.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const height = Math.max(0.05, size.y);
  const scale = 1.72 / height;
  const offsetY = -box.min.y * scale;
  scene.position.x -= center.x;
  scene.position.z -= center.z;

  return {
    name: file.name.replace(/\.(glb|gltf|zip)$/i, ''),
    scene,
    animations: gltfResult.animations || [],
    scale,
    offsetY,
  };
}

/** Detailed multi-part first-person M416 rifle viewmodel attached to the camera. */
export interface WeaponViewmodel {
  root: THREE.Group;
  muzzleFlash: THREE.Mesh;
  flashLight: THREE.PointLight;
  setFlash: (intensity: number) => void;
}

export function buildWeaponViewmodel(weapon?: {
  visual: {
    bodyStyle: string;
    primaryColor: number;
    accentColor: number;
    barrelLength: number;
    optic: string;
    magStyle: string;
    hasSuppressor?: boolean;
    isWood?: boolean;
  };
}): WeaponViewmodel {
  const v = weapon?.visual || {
    bodyStyle: 'ar',
    primaryColor: 0x262c34,
    accentColor: 0xb68b54,
    barrelLength: 0.24,
    optic: 'holo',
    magStyle: 'curved',
  };

  const root = new THREE.Group();
  const isPistol = v.bodyStyle === 'pistol';
  const isSniper = v.bodyStyle === 'sniper';
  const isShotgun = v.bodyStyle === 'shotgun';
  const isLmg = v.bodyStyle === 'lmg';
  const isBullpup = v.bodyStyle === 'bullpup';
  const isSmg = v.bodyStyle === 'smg';

  const receiverMat = new THREE.MeshStandardMaterial({
    color: v.primaryColor,
    roughness: v.primaryColor > 0x808080 ? 0.22 : 0.36,
    metalness: v.primaryColor > 0x808080 ? 0.88 : 0.72,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x2f353d,
    roughness: 0.78,
    metalness: 0.1,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: v.accentColor,
    roughness: v.isWood ? 0.76 : 0.46,
    metalness: v.isWood ? 0.04 : 0.34,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.24, metalness: 0.9 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.26 });

  // Receiver & lower frame scaled by weapon class
  const recW = isPistol ? 0.042 : isLmg ? 0.088 : isShotgun ? 0.072 : 0.068;
  const recH = isPistol ? 0.056 : isLmg ? 0.1 : 0.082;
  const recL = isPistol ? 0.22 : isSmg ? 0.28 : isBullpup ? 0.34 : isSniper ? 0.42 : isLmg ? 0.44 : 0.36;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(recW, recH, recL), receiverMat);
  upper.position.set(0, 0, -0.02);
  root.add(upper);

  if (!isPistol) {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(recW * 0.92, 0.056, recL * 0.68), polymerMat);
    lower.position.set(0, -0.052, 0.02);
    root.add(lower);

    // Handguard / forend
    const hgL = isSniper ? 0.34 : isShotgun ? 0.28 : isSmg ? 0.18 : 0.3;
    const hgZ = -recL * 0.5 - hgL * 0.42;
    const handguard = new THREE.Mesh(
      new THREE.BoxGeometry(recW * 0.94, isShotgun ? 0.06 : 0.068, hgL),
      accentMat
    );
    handguard.position.set(0, isShotgun ? -0.026 : -0.004, hgZ);
    root.add(handguard);

    if (!isSniper && !isShotgun) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, recL + hgL * 0.6), steelMat);
      topRail.position.set(0, recH * 0.56, hgZ * 0.42);
      root.add(topRail);
    }

    // Stock (recessed/compact for SMG, full wooden or tactical stock for AR/Sniper/Shotgun)
    const stockLen = isBullpup ? 0.12 : isSmg ? 0.18 : 0.24;
    const butt = new THREE.Mesh(
      new THREE.BoxGeometry(recW * 0.85, isSniper ? 0.12 : 0.11, stockLen),
      v.isWood ? accentMat : polymerMat
    );
    butt.position.set(0, -0.022, recL * 0.5 + stockLen * 0.48);
    root.add(butt);
  }

  // Barrel + optional suppressor or muzzle brake
  const muzzleZStart = isPistol
    ? -0.14
    : isSniper
      ? -0.52
      : isShotgun
        ? -0.44
        : isSmg
          ? -0.28
          : -0.44;
  const barrelRadius = isShotgun ? 0.018 : isSniper ? 0.015 : isPistol ? 0.01 : 0.013;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRadius * 0.9, barrelRadius, v.barrelLength, 12),
    steelMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, isPistol ? 0.01 : 0.004, muzzleZStart - v.barrelLength * 0.5);
  root.add(barrel);

  let tipZ = muzzleZStart - v.barrelLength;
  if (v.hasSuppressor) {
    const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 12), steelMat);
    sup.rotation.x = Math.PI / 2;
    sup.position.set(0, 0.004, tipZ - 0.08);
    root.add(sup);
    tipZ -= 0.17;
  } else {
    const brake = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 1.38, barrelRadius * 1.25, 0.055, 10),
      steelMat
    );
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, isPistol ? 0.01 : 0.004, tipZ - 0.025);
    root.add(brake);
    tipZ -= 0.05;
  }

  // Grip
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(isPistol ? 0.036 : 0.038, isPistol ? 0.12 : 0.11, isPistol ? 0.058 : 0.055),
    v.isWood && !isPistol ? accentMat : polymerMat
  );
  grip.position.set(0, isPistol ? -0.075 : -0.108, isPistol ? 0.065 : isBullpup ? -0.04 : 0.11);
  grip.rotation.x = -0.22;
  root.add(grip);

  // Magazine silhouette
  const magZ = isBullpup ? 0.1 : isPistol ? 0.068 : -0.1;
  if (v.magStyle === 'curved') {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.19, 0.082), v.isWood ? steelMat : polymerMat);
    mag.position.set(0, -0.125, magZ);
    mag.rotation.x = 0.24;
    root.add(mag);
  } else if (v.magStyle === 'straight') {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, isSniper ? 0.11 : 0.16, 0.065), steelMat);
    mag.position.set(0, isSniper ? -0.095 : -0.12, magZ);
    root.add(mag);
  } else if (v.magStyle === 'drum') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.075, 16), steelMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.11, -0.1);
    root.add(drum);
  } else if (v.magStyle === 'box') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.12), accentMat);
    box.position.set(0.01, -0.12, -0.08);
    root.add(box);
  } else if (v.magStyle === 'pan') {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 16), steelMat);
    pan.position.set(0, 0.056, -0.1);
    root.add(pan);
  } else if (v.magStyle === 'top') {
    const topMag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.026, 0.24), accentMat);
    topMag.position.set(0, 0.052, -0.06);
    root.add(topMag);
  }

  // Optic silhouette
  if (v.optic === 'holo') {
    const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.092), steelMat);
    sightBase.position.set(0, 0.056, -0.04);
    const sightLeft = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.072), steelMat);
    sightLeft.position.set(-0.025, 0.086, -0.04);
    const sightRight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.072), steelMat);
    sightRight.position.set(0.025, 0.086, -0.04);
    const sightTop = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.072), steelMat);
    sightTop.position.set(0, 0.108, -0.04);
    const sightWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.04), glassMat);
    sightWindow.position.set(0, 0.085, -0.04);
    const holoDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0038, 10),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    holoDot.position.set(0, 0.085, -0.039);
    root.add(sightBase, sightLeft, sightRight, sightTop, sightWindow, holoDot);
  } else if (v.optic === 'reflex') {
    const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.06), steelMat);
    rBase.position.set(0, 0.054, -0.02);
    const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 14), steelMat);
    rRing.position.set(0, 0.082, -0.02);
    const rDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0035, 8),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    rDot.position.set(0, 0.082, -0.019);
    root.add(rBase, rRing, rDot);
  } else if (v.optic === 'scope') {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.12), steelMat);
    mount.position.set(0, 0.064, -0.03);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.24, 14), steelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.095, -0.04);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.06, 14), steelMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.095, -0.17);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), glassMat);
    lens.position.set(0, 0.095, 0.081);
    root.add(mount, tube, bell, lens);
  } else {
    // Classic iron sight posts
    const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.018), steelMat);
    rearL.position.set(-0.012, recH * 0.62, 0.05);
    const rearR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.018), steelMat);
    rearR.position.set(0.012, recH * 0.62, 0.05);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.028, 0.014), steelMat);
    front.position.set(0, recH * 0.56, tipZ + 0.08);
    root.add(rearL, rearR, front);
  }

  // Star muzzle flash planes positioned at barrel tip
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd56b,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), flashMat);
  muzzleFlash.position.set(0, 0.004, tipZ - 0.06);
  const muzzleFlash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), flashMat);
  muzzleFlash2.rotation.y = Math.PI / 2;
  muzzleFlash2.rotation.z = Math.PI / 4;
  muzzleFlash.add(muzzleFlash2);
  root.add(muzzleFlash);

  const flashLight = new THREE.PointLight(0xffb44c, 0, 7);
  flashLight.position.set(0, 0.04, tipZ - 0.1);
  root.add(flashLight);

  return {
    root,
    muzzleFlash,
    flashLight,
    setFlash: (intensity: number) => {
      flashMat.opacity = intensity;
      muzzleFlash.visible = intensity > 0.02;
      muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      muzzleFlash.scale.setScalar((isShotgun ? 1.15 : 0.75) + intensity * 0.65);
      flashLight.intensity = intensity * (isShotgun || isSniper ? 5.8 : 4.2);
    },
  };
}

export function buildM416Viewmodel(): WeaponViewmodel {
  return buildWeaponViewmodel();
}
