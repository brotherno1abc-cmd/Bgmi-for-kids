import * as THREE from 'three';
import { ARENA_HALF_L, ARENA_HALF_W } from './rules';
import { AabbBox } from './types';
import { ArenaTextures } from './textures';

export interface ArenaBuildResult {
  group: THREE.Group;
  swayFoliage: THREE.InstancedMesh[];
  dispose: () => void;
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 13.719) * 47453.5453;
  return x - Math.floor(x);
}

/**
 * Builds the Warehouse TDM arena + extended rolling terrain + dense natural vegetation
 * perimeter (composite pine & broadleaf trees, shrubs, boulders, weathered fences).
 */
export function buildWarehouseArena(
  boxes: readonly AabbBox[],
  textures: ArenaTextures
): ArenaBuildResult {
  const group = new THREE.Group();
  const swayFoliage: THREE.InstancedMesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Extended outer ground terrain (never a box floating in a void) ---
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(240, 240, 1, 1));
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.groundTerrain,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.04;
  terrain.receiveShadow = true;
  group.add(terrain);

  // --- Playable concrete yard pad (offset +0.04 above outer terrain to prevent Z-fighting) ---
  const padGeo = trackGeo(new THREE.BoxGeometry(ARENA_HALF_W * 2 + 1.5, 0.08, ARENA_HALF_L * 2 + 1.5));
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteFloor,
      bumpMap: textures.concreteBump,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = -0.04;
  pad.receiveShadow = true;
  group.add(pad);

  // Subtle painted team base markings behind spawn so they never flash under the camera near plane
  const makeStripe = (z: number, color: number) => {
    const g = trackGeo(new THREE.PlaneGeometry(12, 0.36));
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.015, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  makeStripe(33.2, 0x255a8f);
  makeStripe(-33.2, 0x8f2934);

  // --- Shared materials for colliders ---
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.warehouseWall,
      roughness: 0.82,
      metalness: 0.14,
    })
  );
  const pillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3d4650,
      roughness: 0.36,
      metalness: 0.72,
    })
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodCrate,
      bumpMap: textures.woodCrateBump,
      bumpScale: 0.05,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const barrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barrierTex,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const barrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb9382c,
      roughness: 0.38,
      metalness: 0.64,
    })
  );
  const barrelBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4d8dc,
      roughness: 0.32,
      metalness: 0.78,
    })
  );
  const fencePostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c4c3a,
      roughness: 0.86,
      metalness: 0.08,
    })
  );
  const fenceWireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x526068,
      roughness: 0.55,
      metalness: 0.65,
      transparent: true,
      opacity: 0.52,
    })
  );

  // Build every collider mesh identically from the single source of truth AABBs
  for (const b of boxes) {
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    const d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const cz = (b.minZ + b.maxZ) / 2;

    if (b.kind === 'fence') {
      // Visual low wooden/wire perimeter fence backed by lush vegetation
      const railGeo = trackGeo(new THREE.BoxGeometry(w, 0.14, d * 0.6));
      const lowerRail = new THREE.Mesh(railGeo, fencePostMat);
      lowerRail.position.set(cx, 0.65, cz);
      const upperRail = new THREE.Mesh(railGeo, fencePostMat);
      upperRail.position.set(cx, 1.55, cz);
      const wireMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.7, 0.08)), fenceWireMat);
      wireMesh.position.set(cx, 0.9, cz);
      group.add(lowerRail, upperRail, wireMesh);

      const isHorizontal = w > d;
      const span = isHorizontal ? w : d;
      const postCount = Math.max(2, Math.floor(span / 4));
      const postGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.95, 6));
      for (let i = 0; i <= postCount; i++) {
        const t = i / postCount - 0.5;
        const post = new THREE.Mesh(postGeo, fencePostMat);
        post.position.set(
          isHorizontal ? cx + t * span : cx,
          0.95,
          isHorizontal ? cz : cz + t * span
        );
        post.castShadow = true;
        group.add(post);
      }
      continue;
    }

    if (b.kind === 'barrel') {
      const barrelGroup = new THREE.Group();
      barrelGroup.position.set(cx, 0, cz);
      const mainCyl = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.46, 0.46, h, 14)),
        barrelMat
      );
      mainCyl.position.y = h / 2;
      mainCyl.castShadow = true;
      mainCyl.receiveShadow = true;
      const bandTop = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.465, 0.03, 6, 14)),
        barrelBandMat
      );
      bandTop.rotation.x = Math.PI / 2;
      bandTop.position.y = h * 0.72;
      const bandBot = bandTop.clone();
      bandBot.position.y = h * 0.28;
      barrelGroup.add(mainCyl, bandTop, bandBot);
      group.add(barrelGroup);
      continue;
    }

    if (b.kind === 'container') {
      const contMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(b.color || '#335c75'),
          bumpMap: textures.containerBump,
          bumpScale: 0.08,
          roughness: 0.46,
          metalness: 0.58,
        })
      );
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), contMat);
      body.position.set(cx, cy, cz);
      body.castShadow = true;
      body.receiveShadow = true;
      // Steel corner frame trim
      const trimMat = pillarMat;
      const trimTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08)),
        trimMat
      );
      trimTop.position.set(cx, b.maxY + 0.02, cz);
      group.add(body, trimTop);
      continue;
    }

    const mat =
      b.kind === 'wall'
        ? wallMat
        : b.kind === 'pillar'
          ? pillarMat
          : b.kind === 'crate'
            ? crateMat
            : barrierMat;

    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Architectural roof coping trim on warehouse walls
    if (b.kind === 'wall') {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.22, 0.28, d + 0.22)),
        pillarMat
      );
      cap.position.set(cx, b.maxY + 0.1, cz);
      group.add(cap);
    }
  }

  // --- Warehouse open steel roof trusses & skylight canopy (tall landmark silhouette!) ---
  const trussMat = pillarMat;
  for (let z = -18; z <= 18; z += 6) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36.8, 0.55, 0.45)), trussMat);
    beam.position.set(0, 7.65, z);
    beam.castShadow = true;
    group.add(beam);
  }
  for (const x of [-18, -9, 9, 18]) {
    const purlin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.42, 41)), trussMat);
    purlin.position.set(x, 7.42, 0);
    group.add(purlin);
  }
  // Partial side roof overhang panels letting golden daylight flood the center lane
  const roofSheetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.52,
      metalness: 0.62,
      side: THREE.DoubleSide,
    })
  );
  const roofLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 0.18, 41.2)), roofSheetMat);
  roofLeft.position.set(-13.8, 7.95, 0);
  roofLeft.castShadow = true;
  const roofRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 0.18, 41.2)), roofSheetMat);
  roofRight.position.set(13.8, 7.95, 0);
  roofRight.castShadow = true;
  group.add(roofLeft, roofRight);

  // Subtle hanging warehouse high-bay warm light fixtures
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.4, metalness: 0.8 })
  );
  const lampBulbMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfff0c8 })
  );
  for (const lx of [-10, 10]) {
    for (const lz of [-12, 0, 12]) {
      const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 0.35, 10)), lampShadeMat);
      shade.position.set(lx, 6.95, lz);
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), lampBulbMat);
      bulb.position.set(lx, 6.76, lz);
      group.add(shade, bulb);
    }
  }

  // --- Natural vegetation perimeter (Instanced pine & broadleaf trees + shrubs + rocks) ---
  const treeCoords: Array<{ x: number; z: number; scale: number; isPine: boolean }> = [];
  for (let i = 0; i < 88; i++) {
    const angle = (i / 88) * Math.PI * 2 + (seededRandom(i * 3.7) - 0.5) * 0.08;
    const ring = i % 3;
    const rx = ARENA_HALF_W + 6.5 + ring * 7.8 + seededRandom(i * 1.9) * 5.2;
    const rz = ARENA_HALF_L + 6.5 + ring * 7.8 + seededRandom(i * 2.3) * 5.2;
    const x = Math.cos(angle) * rx;
    const z = Math.sin(angle) * rz;
    const scale = 0.82 + seededRandom(i * 4.1) * 0.65;
    treeCoords.push({ x, z, scale, isPine: seededRandom(i * 6.3) > 0.42 });
  }

  const pineList = treeCoords.filter((t) => t.isPine);
  const broadList = treeCoords.filter((t) => !t.isPine);

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c432d, roughness: 0.94, metalness: 0.0 })
  );
  const pineLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 })
  );
  const broadLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0 })
  );

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Pine trees (trunk + 3 stacked tapered cones)
  if (pineList.length > 0) {
    const pTrunk = new THREE.InstancedMesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.46, 4.2, 7)),
      barkMat,
      pineList.length
    );
    const pTier1 = new THREE.InstancedMesh(
      trackGeo(new THREE.ConeGeometry(2.7, 4.6, 8)),
      pineLeafMat,
      pineList.length
    );
    const pTier2 = new THREE.InstancedMesh(
      trackGeo(new THREE.ConeGeometry(2.05, 4.0, 8)),
      pineLeafMat,
      pineList.length
    );
    const pTier3 = new THREE.InstancedMesh(
      trackGeo(new THREE.ConeGeometry(1.3, 3.2, 7)),
      pineLeafMat,
      pineList.length
    );

    pineList.forEach((t, i) => {
      dummy.rotation.set(0, seededRandom(i * 9.1) * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale);
      dummy.position.set(t.x, 2.0 * t.scale, t.z);
      dummy.updateMatrix();
      pTrunk.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 4.8 * t.scale, t.z);
      dummy.updateMatrix();
      pTier1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 7.2 * t.scale, t.z);
      dummy.updateMatrix();
      pTier2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 9.2 * t.scale, t.z);
      dummy.updateMatrix();
      pTier3.setMatrixAt(i, dummy.matrix);

      const gShift = seededRandom(i * 5.7) * 0.1;
      tint.setRGB(0.11 + gShift * 0.35, 0.24 + gShift * 0.85, 0.12 + gShift * 0.3);
      pTier1.setColorAt(i, tint);
      tint.setRGB(0.14 + gShift * 0.35, 0.29 + gShift * 0.85, 0.14 + gShift * 0.3);
      pTier2.setColorAt(i, tint);
      tint.setRGB(0.17 + gShift * 0.35, 0.34 + gShift * 0.85, 0.16 + gShift * 0.3);
      pTier3.setColorAt(i, tint);
    });

    pTrunk.computeBoundingSphere();
    pTier1.computeBoundingSphere();
    pTier2.computeBoundingSphere();
    pTier3.computeBoundingSphere();
    group.add(pTrunk, pTier1, pTier2, pTier3);
    swayFoliage.push(pTier2, pTier3);
  }

  // Broadleaf trees (trunk + layered rounded canopy clusters)
  if (broadList.length > 0) {
    const bTrunk = new THREE.InstancedMesh(
      trackGeo(new THREE.CylinderGeometry(0.26, 0.42, 4.0, 7)),
      barkMat,
      broadList.length
    );
    const bCrown1 = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(2.35, 1)),
      broadLeafMat,
      broadList.length
    );
    const bCrown2 = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(1.75, 1)),
      broadLeafMat,
      broadList.length
    );

    broadList.forEach((t, i) => {
      dummy.rotation.set(0, seededRandom(i * 7.7) * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale);
      dummy.position.set(t.x, 1.9 * t.scale, t.z);
      dummy.updateMatrix();
      bTrunk.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 4.8 * t.scale, t.z);
      dummy.updateMatrix();
      bCrown1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + 1.05 * t.scale, 5.7 * t.scale, t.z - 0.65 * t.scale);
      dummy.updateMatrix();
      bCrown2.setMatrixAt(i, dummy.matrix);

      const warmShift = seededRandom(i * 11.3);
      if (warmShift > 0.8) {
        tint.setRGB(0.42, 0.35, 0.12); // muted olive-autumn accent tree
      } else {
        tint.setRGB(0.16 + warmShift * 0.08, 0.31 + warmShift * 0.11, 0.13 + warmShift * 0.05);
      }
      bCrown1.setColorAt(i, tint);
      tint.multiplyScalar(1.1);
      bCrown2.setColorAt(i, tint);
    });

    bTrunk.computeBoundingSphere();
    bCrown1.computeBoundingSphere();
    bCrown2.computeBoundingSphere();
    group.add(bTrunk, bCrown1, bCrown2);
    swayFoliage.push(bCrown1, bCrown2);
  }

  // Shrubs & boulders hugging the fence perimeter
  const shrubGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
  const shrubMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0 })
  );
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 64);
  for (let i = 0; i < 64; i++) {
    const side = i % 4;
    const t = seededRandom(i * 8.3) * 2 - 1;
    let sx = 0;
    let sz = 0;
    if (side === 0) {
      sx = t * (ARENA_HALF_W + 4);
      sz = -ARENA_HALF_L - 2.6 - seededRandom(i * 2.1) * 4;
    } else if (side === 1) {
      sx = t * (ARENA_HALF_W + 4);
      sz = ARENA_HALF_L + 2.6 + seededRandom(i * 2.1) * 4;
    } else if (side === 2) {
      sx = -ARENA_HALF_W - 2.6 - seededRandom(i * 2.1) * 4;
      sz = t * (ARENA_HALF_L + 4);
    } else {
      sx = ARENA_HALF_W + 2.6 + seededRandom(i * 2.1) * 4;
      sz = t * (ARENA_HALF_L + 4);
    }
    const s = 0.65 + seededRandom(i * 3.9) * 0.85;
    dummy.position.set(sx, s * 0.45, sz);
    dummy.rotation.set(0, seededRandom(i * 5.2) * Math.PI * 2, 0);
    dummy.scale.set(s * 1.25, s * 0.72, s * 1.15);
    dummy.updateMatrix();
    shrubs.setMatrixAt(i, dummy.matrix);
    const g = 0.34 + seededRandom(i * 4.4) * 0.16;
    tint.setRGB(g * 0.72, g * 1.12, g * 0.54);
    shrubs.setColorAt(i, tint);
  }
  shrubs.computeBoundingSphere();
  group.add(shrubs);

  // Perimeter boulders
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.4, 0));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x767a78, roughness: 0.92, metalness: 0.04 })
  );
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 28);
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2 + 0.15;
    const rx = ARENA_HALF_W + 5 + seededRandom(i * 6.1) * 14;
    const rz = ARENA_HALF_L + 5 + seededRandom(i * 7.4) * 14;
    const s = 0.75 + seededRandom(i * 2.9) * 1.15;
    dummy.position.set(Math.cos(angle) * rx, s * 0.35, Math.sin(angle) * rz);
    dummy.rotation.set(seededRandom(i) * 1.2, seededRandom(i * 2) * 3, 0);
    dummy.scale.set(s * 1.3, s * 0.65, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.computeBoundingSphere();
  group.add(rocks);

  return {
    group,
    swayFoliage,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
