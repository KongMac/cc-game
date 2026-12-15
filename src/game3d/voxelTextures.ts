import * as THREE from 'three';
import type { SectorId } from '../types/game';

export interface SectorBiome {
  skyColor: number;
  fogColor: number;
  groundPrimary: string;
  groundAccent: string;
  wallPrimary: string;
  wallAccent: string;
  ambientLight: number;
  sunColor: number;
  accentHex: string;
}

export const SECTOR_BIOMES: Record<SectorId, SectorBiome> = {
  G7: {
    skyColor: 0x16202b,
    fogColor: 0x16202b,
    groundPrimary: '#2b333b',
    groundAccent: '#39434d',
    wallPrimary: '#45505c',
    wallAccent: '#5f6c78',
    ambientLight: 0x9fb8d1,
    sunColor: 0xffd599,
    accentHex: '#e5a93c',
  },
  U1: {
    skyColor: 0x1c2530,
    fogColor: 0x1c2530,
    groundPrimary: '#363b33',
    groundAccent: '#4b5244',
    wallPrimary: '#5a5347',
    wallAccent: '#786d5c',
    ambientLight: 0xc2d4c8,
    sunColor: 0xffe0a8,
    accentHex: '#eab308',
  },
  U2: {
    skyColor: 0x18212b,
    fogColor: 0x18212b,
    groundPrimary: '#313740',
    groundAccent: '#424a56',
    wallPrimary: '#63564c',
    wallAccent: '#7d6e63',
    ambientLight: 0xbac7d6,
    sunColor: 0xffcfa0,
    accentHex: '#f59e0b',
  },
  U3: {
    skyColor: 0x131d2a,
    fogColor: 0x131d2a,
    groundPrimary: '#26313c',
    groundAccent: '#344454',
    wallPrimary: '#3c4a59',
    wallAccent: '#516375',
    ambientLight: 0x9ec5e6,
    sunColor: 0xb8e1ff,
    accentHex: '#38bdf8',
  },
  U4: {
    skyColor: 0x112420,
    fogColor: 0x112420,
    groundPrimary: '#233b2d',
    groundAccent: '#2f523c',
    wallPrimary: '#3a4a3f',
    wallAccent: '#4e6353',
    ambientLight: 0x9ce0c4,
    sunColor: 0xd9ffbd,
    accentHex: '#2dd48a',
  },
  U5: {
    skyColor: 0x221b18,
    fogColor: 0x221b18,
    groundPrimary: '#382e29',
    groundAccent: '#4a3d36',
    wallPrimary: '#5e4b40',
    wallAccent: '#786153',
    ambientLight: 0xe6c7b0,
    sunColor: 0xffc68f,
    accentHex: '#fb923c',
  },
  U6: {
    skyColor: 0x121c29,
    fogColor: 0x121c29,
    groundPrimary: '#232c38',
    groundAccent: '#313e4f',
    wallPrimary: '#3d4c61',
    wallAccent: '#526580',
    ambientLight: 0xa6c4e8,
    sunColor: 0xd4e8ff,
    accentHex: '#38bdf8',
  },
  U7: {
    skyColor: 0x0d1522,
    fogColor: 0x0d1522,
    groundPrimary: '#1f2633',
    groundAccent: '#2c374a',
    wallPrimary: '#354154',
    wallAccent: '#485973',
    ambientLight: 0x8cc9f0,
    sunColor: 0x9be7ff,
    accentHex: '#22d3ee',
  },
  U8: {
    skyColor: 0x1d1418,
    fogColor: 0x1d1418,
    groundPrimary: '#2e2629',
    groundAccent: '#403439',
    wallPrimary: '#4d3d42',
    wallAccent: '#665157',
    ambientLight: 0xdcb4be,
    sunColor: 0xffb3a7,
    accentHex: '#f43f5e',
  },
};

/** Generate crisp Minecraft-inspired pixelated voxel texture */
export function createVoxelBlockTexture(
  baseColor: string,
  accentColor: string,
  style: 'stone' | 'crate' | 'grass' | 'metal' | 'gold' | 'crimson' | 'emerald' = 'stone'
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  // Deterministic pixel noise for authentic voxel feel
  let seed = baseColor.split('').reduce((a, c) => a + c.charCodeAt(0), 17);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const r = rand();
      if (r > 0.65) {
        ctx.fillStyle = accentColor;
        ctx.fillRect(x, y, cell, cell);
      } else if (r < 0.22) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }

  if (style === 'crate' || style === 'gold' || style === 'crimson') {
    ctx.strokeStyle = style === 'gold' ? '#fef08a' : style === 'crimson' ? '#fda4af' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(size - 6, size - 6);
    ctx.moveTo(size - 6, 6);
    ctx.lineTo(6, size - 6);
    ctx.stroke();
    ctx.fillStyle = style === 'gold' ? '#facc15' : style === 'crimson' ? '#f43f5e' : '#cbd5e1';
    ctx.fillRect(size / 2 - 7, size / 2 - 7, 14, 14);
  } else if (style === 'metal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(6, 6, 5, 5);
    ctx.fillRect(size - 11, 6, 5, 5);
    ctx.fillRect(6, size - 11, 5, 5);
    ctx.fillRect(size - 11, size - 11, 5, 5);
  } else if (style === 'emerald') {
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, size - 6, size - 6);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', size / 2, size / 2 + 2);
  } else if (style === 'grass') {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, size - 8, size, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Create crisp high-DPI floating 3D holographic target plate above enemy bots / crates / safes */
export function createTargetLabelSprite(
  mainText: string,
  badgeText?: string,
  borderColor = '#e5a93c',
  bgHex = 'rgba(10, 15, 22, 0.92)'
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Chamfered tactical plate background
  const pad = 12;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 18);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Top badge if provided
  if (badgeText) {
    ctx.fillStyle = borderColor;
    ctx.font = '700 24px "Chakra Petch", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, canvas.width / 2, 42);
  }

  // Main readable English / Chinese label with auto font scaling
  let fontSize = mainText.length > 18 ? 34 : mainText.length > 12 ? 42 : 52;
  ctx.font = `700 ${fontSize}px "Inter", "Noto Sans SC", sans-serif`;
  while (ctx.measureText(mainText).width > w - 42 && fontSize > 24) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px "Inter", "Noto Sans SC", sans-serif`;
  }

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, canvas.width / 2, badgeText ? 92 : 76);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.6, 1.35, 1);
  sprite.renderOrder = 20;
  return sprite;
}
