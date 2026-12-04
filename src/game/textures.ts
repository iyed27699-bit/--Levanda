import * as THREE from 'three';

export interface ProceduralTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeNoiseCanvas(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, bumpCtx: CanvasRenderingContext2D) => void,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): ProceduralTexturePair {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  drawFn(ctx, bCtx);
  return {
    map: finalizeTexture(c, anisotropy, true, repeatX, repeatY),
    bumpMap: finalizeTexture(b, anisotropy, false, repeatX, repeatY),
  };
}

export function createAsphaltTextures(
  anisotropy: number,
  repeat = 24,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = '#262b33';
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, 256, 256);

      // Asphalt grain
      for (let i = 0; i < 2400; i++) {
        const x = (i * 73) % 256;
        const y = (i * 137 + Math.floor(i / 4)) % 256;
        const v = 30 + ((i * 19) % 28);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(x, y, 2, 2);
        const bv = 95 + ((i * 29) % 70);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 2, 2);
      }

      // Cracks
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2;
      bCtx.strokeStyle = '#1a1a1a';
      bCtx.lineWidth = 2.5;
      const cracks = [
        [
          [20, 10],
          [55, 68],
          [42, 130],
          [85, 210],
        ],
        [
          [170, 30],
          [210, 95],
          [185, 165],
          [235, 240],
        ],
      ];
      for (const path of cracks) {
        ctx.beginPath();
        bCtx.beginPath();
        path.forEach(([px, py], idx) => {
          if (idx === 0) {
            ctx.moveTo(px, py);
            bCtx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
            bCtx.lineTo(px, py);
          }
        });
        ctx.stroke();
        bCtx.stroke();
      }
    },
    anisotropy,
    repeat,
    repeat,
  );
}

export function createDesertSandTextures(
  anisotropy: number,
  repeat = 26,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = '#b98f58';
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, 256, 256);

      // Wind ripples
      for (let y = 0; y < 256; y += 6) {
        const shade = Math.sin((y / 256) * Math.PI * 12) * 14;
        ctx.fillStyle = `rgb(${Math.round(186 + shade)},${Math.round(142 + shade)},${Math.round(86 + shade * 0.7)})`;
        ctx.fillRect(0, y, 256, 4);
        const bv = Math.round(128 + shade * 3);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(0, y, 256, 4);
      }

      // Pebbles & sand grit
      for (let i = 0; i < 1600; i++) {
        const x = (i * 97) % 256;
        const y = (i * 53 + Math.floor(i / 5)) % 256;
        ctx.fillStyle = i % 3 === 0 ? '#916a3b' : '#cfa770';
        ctx.fillRect(x, y, 2, 2);
      }
    },
    anisotropy,
    repeat,
    repeat,
  );
}

export function createVillageGroundTextures(
  anisotropy: number,
  repeat = 24,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = '#303429';
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#787878';
      bCtx.fillRect(0, 0, 256, 256);

      for (let i = 0; i < 2000; i++) {
        const x = (i * 89) % 256;
        const y = (i * 131 + Math.floor(i / 3)) % 256;
        const patch = i % 4 === 0 ? '#3e3529' : i % 3 === 0 ? '#242b21' : '#3a4130';
        ctx.fillStyle = patch;
        ctx.fillRect(x, y, 4, 4);
        const bv = 90 + ((i * 23) % 85);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 3, 3);
      }
    },
    anisotropy,
    repeat,
    repeat,
  );
}

export function createConcreteTextures(
  anisotropy: number,
  repeatX = 2,
  repeatY = 2,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = '#5c626b';
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#888888';
      bCtx.fillRect(0, 0, 256, 256);

      // Panel seams
      ctx.strokeStyle = '#3c4047';
      ctx.lineWidth = 3;
      bCtx.strokeStyle = '#303030';
      bCtx.lineWidth = 4;
      for (let y = 0; y <= 256; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(0, y);
        bCtx.lineTo(256, y);
        bCtx.stroke();
      }
      for (let x = 0; x <= 256; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }

      // Weathering & grime
      for (let i = 0; i < 1400; i++) {
        const x = (i * 61) % 256;
        const y = (i * 113 + Math.floor(i / 6)) % 256;
        const v = 70 + ((i * 17) % 40);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(x, y, 3, 2);
      }
    },
    anisotropy,
    repeatX,
    repeatY,
  );
}

export function createStoneBrickTextures(
  anisotropy: number,
  repeatX = 2,
  repeatY = 2,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = '#3a3733';
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#2e2e2e';
      bCtx.fillRect(0, 0, 256, 256);

      const rowH = 32;
      const colW = 64;
      for (let row = 0; row < 8; row++) {
        const offset = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          const x = col * colW + offset;
          const y = row * rowH;
          const shade = 78 + ((row * 17 + col * 31 + 100) % 28);
          ctx.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 4})`;
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
          bCtx.fillStyle = '#b8b8b8';
          bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        }
      }
    },
    anisotropy,
    repeatX,
    repeatY,
  );
}

export function createCorrugatedMetalTextures(
  anisotropy: number,
  baseHex: string,
): ProceduralTexturePair {
  return makeNoiseCanvas(
    256,
    (ctx, bCtx) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, 256, 256);

      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 5, 256);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x + 5, 0, 4, 256);
        bCtx.fillStyle = '#303030';
        bCtx.fillRect(x, 0, 5, 256);
        bCtx.fillStyle = '#dcdcdc';
        bCtx.fillRect(x + 6, 0, 5, 256);
      }
    },
    anisotropy,
    2,
    1,
  );
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
