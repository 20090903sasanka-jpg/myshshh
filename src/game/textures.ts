import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltRoadH: THREE.CanvasTexture;
  asphaltRoadV: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  rampHazard: THREE.CanvasTexture;
  pierWood: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  buildingFacades: {
    map: THREE.CanvasTexture;
    emissiveMap: THREE.CanvasTexture;
    roughness: number;
    metalness: number;
  }[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawAsphaltNoise(ctx: CanvasRenderingContext2D, w: number, h: number, base = '#2b2f38') {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const shade = 28 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.Texture[] = [];

  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // Horizontal Road (along X)
  const [rHCanvas, rHCtx] = makeCanvas(512, 512);
  drawAsphaltNoise(rHCtx, 512, 512, '#282c34');
  // Subtle tire wear bands
  rHCtx.fillStyle = 'rgba(10,12,16,0.22)';
  rHCtx.fillRect(0, 95, 512, 70);
  rHCtx.fillRect(0, 345, 512, 70);
  // White edge lines
  rHCtx.fillStyle = '#d8dee9';
  rHCtx.fillRect(0, 18, 512, 10);
  rHCtx.fillRect(0, 484, 512, 10);
  // Dashed amber centerline
  rHCtx.fillStyle = '#eab308';
  for (let x = 24; x < 512; x += 96) {
    rHCtx.fillRect(x, 248, 52, 8);
    rHCtx.fillRect(x, 260, 52, 8);
  }
  const asphaltRoadH = track(configureTex(rHCanvas, maxAniso, true, 1, 1));

  // Vertical Road (along Z)
  const [rVCanvas, rVCtx] = makeCanvas(512, 512);
  drawAsphaltNoise(rVCtx, 512, 512, '#282c34');
  rVCtx.fillStyle = 'rgba(10,12,16,0.22)';
  rVCtx.fillRect(95, 0, 70, 512);
  rVCtx.fillRect(345, 0, 70, 512);
  rVCtx.fillStyle = '#d8dee9';
  rVCtx.fillRect(18, 0, 10, 512);
  rVCtx.fillRect(484, 0, 10, 512);
  rVCtx.fillStyle = '#eab308';
  for (let y = 24; y < 512; y += 96) {
    rVCtx.fillRect(248, y, 8, 52);
    rVCtx.fillRect(260, y, 8, 52);
  }
  const asphaltRoadV = track(configureTex(rVCanvas, maxAniso, true, 1, 1));

  // Intersection with crisp crosswalks
  const [iCanvas, iCtx] = makeCanvas(512, 512);
  drawAsphaltNoise(iCtx, 512, 512, '#262a32');
  iCtx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  for (let p = 38; p < 474; p += 50) {
    // North & South crosswalks
    iCtx.fillRect(p, 16, 28, 60);
    iCtx.fillRect(p, 436, 28, 60);
    // West & East crosswalks
    iCtx.fillRect(16, p, 60, 28);
    iCtx.fillRect(436, p, 60, 28);
  }
  const intersection = track(configureTex(iCanvas, maxAniso, true, 1, 1));

  // Sidewalk paving tiles
  const [swCanvas, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#b4b8bf';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 162 + Math.floor(Math.random() * 28);
    swCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    swCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
  swCtx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) {
    swCtx.beginPath();
    swCtx.moveTo(x, 0);
    swCtx.lineTo(x, 256);
    swCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    swCtx.beginPath();
    swCtx.moveTo(0, y);
    swCtx.lineTo(256, y);
    swCtx.stroke();
  }
  const sidewalk = track(configureTex(swCanvas, maxAniso, true, 10, 10));

  // Grass turf
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#3b6d38';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 46 + Math.floor(Math.random() * 28);
    const g = 96 + Math.floor(Math.random() * 44);
    const b = 38 + Math.floor(Math.random() * 22);
    gCtx.fillStyle = `rgb(${r},${g},${b})`;
    gCtx.fillRect(x, y, 3, 3);
  }
  const grass = track(configureTex(gCanvas, maxAniso, true, 8, 8));

  // Beach Sand
  const [sCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#d9c291';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const d = Math.floor(Math.random() * 26) - 13;
    sCtx.fillStyle = `rgb(${217 + d},${194 + d},${145 + d})`;
    sCtx.fillRect(x, y, 2, 2);
  }
  const sand = track(configureTex(sCanvas, maxAniso, true, 10, 6));

  // Concrete / Cargo lot
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#8b929d';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const v = 122 + Math.floor(Math.random() * 34);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(51,65,85,0.28)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(0, 0, 128, 128);
  cCtx.strokeRect(128, 128, 128, 128);
  const concrete = track(configureTex(cCanvas, maxAniso, true, 4, 4));

  // Ramp hazard stripes
  const [rmCanvas, rmCtx] = makeCanvas(256, 256);
  rmCtx.fillStyle = '#475569';
  rmCtx.fillRect(0, 0, 256, 256);
  rmCtx.fillStyle = '#f59e0b';
  for (let i = -256; i < 512; i += 48) {
    rmCtx.beginPath();
    rmCtx.moveTo(i, 0);
    rmCtx.lineTo(i + 24, 0);
    rmCtx.lineTo(i + 100, 256);
    rmCtx.lineTo(i + 76, 256);
    rmCtx.closePath();
    rmCtx.fill();
  }
  rmCtx.fillStyle = 'rgba(30,41,59,0.55)';
  rmCtx.fillRect(28, 0, 200, 256);
  // Subtle chevrons pointing up
  rmCtx.strokeStyle = '#fbbf24';
  rmCtx.lineWidth = 10;
  for (let y = 40; y < 240; y += 70) {
    rmCtx.beginPath();
    rmCtx.moveTo(80, y + 32);
    rmCtx.lineTo(128, y);
    rmCtx.lineTo(176, y + 32);
    rmCtx.stroke();
  }
  const rampHazard = track(configureTex(rmCanvas, maxAniso, true, 1, 1));

  // Pier wood planks
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#7c5a3b';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const shade = (Math.random() - 0.5) * 18;
    wCtx.fillStyle = `rgb(${124 + shade},${90 + shade * 0.8},${59 + shade * 0.6})`;
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#3f2b1b';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  const pierWood = track(configureTex(wCanvas, maxAniso, true, 2, 10));

  // Soft radial contact shadow
  const [shCanvas, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  created.push(contactShadow);

  // 4 Rich Architectural Building Facades with Emissive Night Windows
  const facadeSpecs = [
    { wall: '#2d3748', frame: '#1e293b', cols: 6, rows: 10, winW: 26, winH: 30, glass: '#648dae', glow: '#ffd98c', roughness: 0.35, metalness: 0.55 },
    { wall: '#cbd5e1', frame: '#64748b', cols: 5, rows: 8, winW: 30, winH: 34, glass: '#4e6f8c', glow: '#ffecb3', roughness: 0.62, metalness: 0.15 },
    { wall: '#c7a98c', frame: '#8a6d52', cols: 4, rows: 6, winW: 34, winH: 40, glass: '#3f5166', glow: '#ffcf7a', roughness: 0.78, metalness: 0.05 },
    { wall: '#374151', frame: '#111827', cols: 7, rows: 12, winW: 24, winH: 26, glass: '#5082a8', glow: '#99e1ff', roughness: 0.28, metalness: 0.65 },
  ];

  const buildingFacades = facadeSpecs.map((spec) => {
    const [mapC, mapCtx] = makeCanvas(256, 512);
    const [emC, emCtx] = makeCanvas(256, 512);

    mapCtx.fillStyle = spec.wall;
    mapCtx.fillRect(0, 0, 256, 512);
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(0, 0, 256, 512);

    // Subtle concrete banding
    for (let y = 0; y < 512; y += Math.floor(512 / spec.rows)) {
      mapCtx.fillStyle = spec.frame;
      mapCtx.fillRect(0, y, 256, 6);
    }

    const cellW = 256 / spec.cols;
    const cellH = 512 / spec.rows;

    for (let r = 0; r < spec.rows; r++) {
      for (let c = 0; c < spec.cols; c++) {
        const wx = Math.floor(c * cellW + (cellW - spec.winW) / 2);
        const wy = Math.floor(r * cellH + (cellH - spec.winH) / 2) + 2;

        // Window frame
        mapCtx.fillStyle = spec.frame;
        mapCtx.fillRect(wx - 2, wy - 2, spec.winW + 4, spec.winH + 4);

        // Glass pane with slight vertical sky gradient
        const g = mapCtx.createLinearGradient(0, wy, 0, wy + spec.winH);
        g.addColorStop(0, spec.glass);
        g.addColorStop(1, '#1e293b');
        mapCtx.fillStyle = g;
        mapCtx.fillRect(wx, wy, spec.winW, spec.winH);

        // Diagonal subtle reflection
        mapCtx.fillStyle = 'rgba(255,255,255,0.12)';
        mapCtx.beginPath();
        mapCtx.moveTo(wx, wy + spec.winH * 0.45);
        mapCtx.lineTo(wx + spec.winW, wy);
        mapCtx.lineTo(wx + spec.winW, wy + spec.winH * 0.25);
        mapCtx.lineTo(wx, wy + spec.winH * 0.7);
        mapCtx.closePath();
        mapCtx.fill();

        // Emissive window light pattern (~42% lit)
        const lit = Math.random() < 0.42;
        if (lit) {
          const brightness = 0.55 + Math.random() * 0.45;
          emCtx.globalAlpha = brightness;
          emCtx.fillStyle = spec.glow;
          emCtx.fillRect(wx + 1, wy + 1, spec.winW - 2, spec.winH - 2);
          emCtx.globalAlpha = 1;
        }
      }
    }

    const map = track(configureTex(mapC, maxAniso, true, 1, 1));
    const emissiveMap = track(configureTex(emC, maxAniso, true, 1, 1));

    return {
      map,
      emissiveMap,
      roughness: spec.roughness,
      metalness: spec.metalness,
    };
  });

  return {
    asphaltRoadH,
    asphaltRoadV,
    intersection,
    sidewalk,
    grass,
    sand,
    concrete,
    rampHazard,
    pierWood,
    contactShadow,
    buildingFacades,
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
    },
  };
}
