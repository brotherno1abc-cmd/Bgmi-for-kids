import * as THREE from 'three';

export interface ArenaTextures {
  concreteFloor: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  warehouseWall: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  woodCrateBump: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  groundTerrain: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  barrierTex: THREE.CanvasTexture;
  disposeAll: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random helper so procedural textures look consistent across runs. */
function hash2(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function createArenaTextures(maxAnisotropy: number): ArenaTextures {
  const all: THREE.CanvasTexture[] = [];

  // 1. Concrete warehouse slab floor (color + bump)
  const [fc, fctx] = makeCanvas(512, 512);
  fctx.fillStyle = '#8b9094';
  fctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = hash2(i * 1.13) * 512;
    const y = hash2(i * 2.37) * 512;
    const sz = 2 + hash2(i * 3.1) * 10;
    const v = 122 + Math.floor(hash2(i * 4.7) * 34);
    fctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 3}, 0.16)`;
    fctx.fillRect(x, y, sz, sz);
  }
  // Expansion joint grid
  fctx.strokeStyle = 'rgba(52, 58, 64, 0.55)';
  fctx.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    fctx.beginPath();
    fctx.moveTo(p, 0);
    fctx.lineTo(p, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, p);
    fctx.lineTo(512, p);
    fctx.stroke();
  }
  // Subtle industrial wear streaks
  fctx.fillStyle = 'rgba(65, 68, 70, 0.08)';
  fctx.beginPath();
  fctx.ellipse(256, 256, 120, 48, 0.4, 0, Math.PI * 2);
  fctx.fill();
  const concreteFloor = configureTexture(fc, 9, 10, maxAnisotropy, true);
  all.push(concreteFloor);

  const [fbc, fbctx] = makeCanvas(256, 256);
  fbctx.fillStyle = '#808080';
  fbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 100 + Math.floor(hash2(i * 5.3) * 56);
    fbctx.fillStyle = `rgb(${v},${v},${v})`;
    fbctx.fillRect(hash2(i * 1.9) * 256, hash2(i * 3.7) * 256, 3, 3);
  }
  fbctx.strokeStyle = '#2a2a2a';
  fbctx.lineWidth = 3;
  for (let p = 0; p <= 256; p += 64) {
    fbctx.beginPath();
    fbctx.moveTo(p, 0);
    fbctx.lineTo(p, 256);
    fbctx.stroke();
    fbctx.beginPath();
    fbctx.moveTo(0, p);
    fbctx.lineTo(256, p);
    fbctx.stroke();
  }
  const concreteBump = configureTexture(fbc, 9, 10, maxAnisotropy, false);
  all.push(concreteBump);

  // 2. Painted warehouse wall with lower industrial dado & yellow safety stripe
  const [wc, wctx] = makeCanvas(512, 512);
  wctx.fillStyle = '#c8cbc8';
  wctx.fillRect(0, 0, 512, 340);
  // Subtle vertical metal siding ribs on upper wall
  for (let x = 0; x < 512; x += 24) {
    wctx.fillStyle = 'rgba(255,255,255,0.08)';
    wctx.fillRect(x, 0, 6, 340);
    wctx.fillStyle = 'rgba(40,48,56,0.09)';
    wctx.fillRect(x + 12, 0, 6, 340);
  }
  // Lower concrete dado band
  wctx.fillStyle = '#6f777c';
  wctx.fillRect(0, 340, 512, 172);
  // Amber safety stripe
  wctx.fillStyle = '#d39a2a';
  wctx.fillRect(0, 326, 512, 16);
  // Weathering dust near bottom
  const grad = wctx.createLinearGradient(0, 420, 0, 512);
  grad.addColorStop(0, 'rgba(50,48,44,0)');
  grad.addColorStop(1, 'rgba(50,48,44,0.38)');
  wctx.fillStyle = grad;
  wctx.fillRect(0, 420, 512, 92);
  // Subtle concrete mottling
  for (let i = 0; i < 1200; i++) {
    const v = 90 + Math.floor(hash2(i * 6.2) * 50);
    wctx.fillStyle = `rgba(${v},${v},${v},0.06)`;
    wctx.fillRect(hash2(i * 2.1) * 512, hash2(i * 4.1) * 512, 6, 6);
  }
  const warehouseWall = configureTexture(wc, 2, 1, maxAnisotropy, true);
  all.push(warehouseWall);

  // 3. Wooden shipping crate texture + bump
  const [crc, crctx] = makeCanvas(256, 256);
  crctx.fillStyle = '#9e7343';
  crctx.fillRect(0, 0, 256, 256);
  // Horizontal planks
  for (let y = 0; y < 256; y += 32) {
    const tone = (y / 32) % 2 === 0 ? 12 : -10;
    crctx.fillStyle = `rgb(${156 + tone}, ${114 + tone}, ${66 + Math.floor(tone * 0.6)})`;
    crctx.fillRect(0, y, 256, 30);
    crctx.fillStyle = 'rgba(42, 26, 12, 0.55)';
    crctx.fillRect(0, y + 30, 256, 2);
  }
  // Framing battens & diagonal brace
  crctx.strokeStyle = '#6f4c28';
  crctx.lineWidth = 22;
  crctx.strokeRect(11, 11, 234, 234);
  crctx.beginPath();
  crctx.moveTo(18, 238);
  crctx.lineTo(238, 18);
  crctx.lineWidth = 18;
  crctx.stroke();
  // Stencil mark
  crctx.fillStyle = 'rgba(28, 22, 18, 0.55)';
  crctx.font = 'bold 26px sans-serif';
  crctx.fillText('TDM', 96, 136);
  const woodCrate = configureTexture(crc, 1, 1, maxAnisotropy, true);
  all.push(woodCrate);

  const [crbc, crbctx] = makeCanvas(256, 256);
  crbctx.fillStyle = '#7f7f7f';
  crbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    crbctx.fillStyle = '#202020';
    crbctx.fillRect(0, y + 30, 256, 2);
  }
  crbctx.strokeStyle = '#c8c8c8';
  crbctx.lineWidth = 22;
  crbctx.strokeRect(11, 11, 234, 234);
  crbctx.beginPath();
  crbctx.moveTo(18, 238);
  crbctx.lineTo(238, 18);
  crbctx.lineWidth = 18;
  crbctx.stroke();
  const woodCrateBump = configureTexture(crbc, 1, 1, maxAnisotropy, false);
  all.push(woodCrateBump);

  // 4. Corrugated shipping container bump map
  const [ctb, ctbctx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 2 * 14) * 0.5 + 0.5;
    const g = Math.floor(60 + wave * 150);
    ctbctx.fillStyle = `rgb(${g},${g},${g})`;
    ctbctx.fillRect(x, 0, 1, 256);
  }
  const containerBump = configureTexture(ctb, 2, 1, maxAnisotropy, false);
  all.push(containerBump);

  // 5. Natural outdoor terrain (meadow grass + dry dirt variation)
  const [gc, gctx] = makeCanvas(512, 512);
  gctx.fillStyle = '#5f7245';
  gctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const x = hash2(i * 3.17) * 512;
    const y = hash2(i * 1.71) * 512;
    const r = 3 + hash2(i * 5.01) * 14;
    const pick = hash2(i * 7.23);
    if (pick > 0.72) gctx.fillStyle = 'rgba(118, 112, 74, 0.19)';
    else if (pick > 0.35) gctx.fillStyle = 'rgba(74, 98, 52, 0.22)';
    else gctx.fillStyle = 'rgba(104, 128, 66, 0.2)';
    gctx.beginPath();
    gctx.arc(x, y, r, 0, Math.PI * 2);
    gctx.fill();
  }
  const groundTerrain = configureTexture(gc, 18, 18, maxAnisotropy, true);
  all.push(groundTerrain);

  // 6. Jersey barrier weathered concrete with amber/black chevrons at base
  const [bc, bctx] = makeCanvas(256, 128);
  bctx.fillStyle = '#9aa0a4';
  bctx.fillRect(0, 0, 256, 128);
  for (let x = -32; x < 288; x += 48) {
    bctx.fillStyle = '#d39a2a';
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x + 22, 0);
    bctx.lineTo(x + 6, 30);
    bctx.lineTo(x - 16, 30);
    bctx.closePath();
    bctx.fill();
  }
  const barrierTex = configureTexture(bc, 2, 1, maxAnisotropy, true);
  all.push(barrierTex);

  // 7. Soft radial contact shadow disc
  const [sc, sctx] = makeCanvas(128, 128);
  const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(10, 14, 18, 0.58)');
  sg.addColorStop(0.55, 'rgba(10, 14, 18, 0.24)');
  sg.addColorStop(1, 'rgba(10, 14, 18, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sc);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  all.push(contactShadow);

  return {
    concreteFloor,
    concreteBump,
    warehouseWall,
    woodCrate,
    woodCrateBump,
    containerBump,
    groundTerrain,
    contactShadow,
    barrierTex,
    disposeAll: () => {
      for (const t of all) t.dispose();
    },
  };
}
