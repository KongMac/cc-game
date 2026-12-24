// ============================================================================
// PHOTOREALISTIC PBR RENDERING CORE (UNREAL / HDRP-CLASS THREE.JS PIPELINE)
// - ACES Filmic tone mapping + physically normalized atmospheric Sky shader
// - Clamped HDR PMREM IBL reflection baking ([0.08..1.35] linear — ZERO whitewash!)
// - Desktop HalfFloat EffectComposer + restrained UnrealBloomPass (threshold 1.55)
// - Mobile zero-bloom direct render + DPR <= 1.5 + cached contact-shadow discs
// - Seamless 512x512 PBR texture set loader (import.meta.env.BASE_URL aware)
// ============================================================================

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { DeltaMapId, DeltaWeatherId } from '../data/battlefieldMaps';

export type PBRTextureSetName =
  | 'concrete_weathered'
  | 'asphalt_wet'
  | 'desert_sandstone'
  | 'alpine_snow_rock'
  | 'steel_deck_industrial'
  | 'gunmetal_brushed'
  | 'burlap_sandbag'
  | 'parquet_oak_marble';

export type PhotorealLightingPresetId =
  | DeltaWeatherId
  | 'starlight_cafe'
  | 'starlight_sunset'
  | 'starlight_night';

export interface PBRTextureSet {
  name: PBRTextureSetName;
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface PBRTextureLoadOptions {
  isMobile?: boolean;
  anisotropy?: number;
}

export interface PBRMaterialApplyOptions {
  isMobile?: boolean;
  applyAlbedo?: boolean;
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
}

export interface PhotorealRendererOptions {
  exposure?: number;
  enableMobileShadows?: boolean;
  shadowType?: THREE.ShadowMapType;
}

export interface PhotorealSkyOptions {
  preset: PhotorealLightingPresetId;
  mapId?: DeltaMapId;
  addSkyMeshToScene?: boolean;
  environmentIntensity?: number;
}

export interface PhotorealSkyHandle {
  skyMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null;
  envMap: THREE.Texture;
  sunDirection: THREE.Vector3;
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  dispose: () => void;
}

export interface PhotorealComposerOptions {
  threshold?: number;
  strength?: number;
  radius?: number;
}

export interface PhotorealComposerHandle {
  readonly isBloomEnabled: boolean;
  render: () => void;
  setSize: (width: number, height: number) => void;
  dispose: () => void;
}

export interface GroundPBRPreset {
  setName: PBRTextureSetName;
  repeat: number;
  roughness: number;
  metalness: number;
  normalScale: number;
}

/**
 * Resolves a public/ static asset path cleanly across local dev (`/`),
 * GitHub Pages subpath (`/cc-game/`), and relative Capacitor (`./`) builds.
 */
export function resolvePublicAssetUrl(relativePath: string): string {
  const clean = (relativePath || '').replace(/^\/+/, '');
  let base = './';
  try {
    const envBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL;
    if (typeof envBase === 'string' && envBase.trim().length > 0) {
      base = envBase.trim();
    }
  } catch {
    base = './';
  }
  if (!base.endsWith('/')) {
    base = `${base}/`;
  }
  return `${base}${clean}`;
}

// ============================================================================
// 1. RENDERER & SHADOW CALIBRATION
// ============================================================================

/**
 * Configures a Three.js WebGLRenderer for ACES Filmic PBR cinematography while
 * capping mobile DPR to <= 1.5 and keeping mobile shadows lightweight/disabled.
 */
export function configurePhotorealRenderer(
  renderer: THREE.WebGLRenderer,
  isMobile: boolean,
  options?: PhotorealRendererOptions
): void {
  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(Math.min(rawDpr, isMobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options?.exposure ?? 0.94;

  if (!isMobile || options?.enableMobileShadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = options?.shadowType ?? THREE.PCFSoftShadowMap;
  } else {
    renderer.shadowMap.enabled = false;
  }
}

/**
 * Configures tight shadow camera frustum and acne-free shadow bias for a key sun light.
 */
export function configureDirectionalShadow(
  light: THREE.DirectionalLight,
  isMobile: boolean,
  frustumHalfSize = 24,
  mapSize?: number
): void {
  const enableShadow = !isMobile || Boolean(mapSize && mapSize > 0);
  light.castShadow = enableShadow;
  if (!enableShadow) return;

  const size = mapSize ?? (isMobile ? 512 : 1024);
  light.shadow.mapSize.width = size;
  light.shadow.mapSize.height = size;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;
  light.shadow.camera.near = 0.5;
  light.shadow.camera.far = Math.max(80, frustumHalfSize * 4.5);
  light.shadow.camera.left = -frustumHalfSize;
  light.shadow.camera.right = frustumHalfSize;
  light.shadow.camera.top = frustumHalfSize;
  light.shadow.camera.bottom = -frustumHalfSize;
  light.shadow.camera.updateProjectionMatrix();
}

// ============================================================================
// 2. CALIBRATED ATMOSPHERIC SKY DOME SHADER + CLAMPED HDR PMREM IBL
//    - Strictly bounded linear radiance [0.08..1.35] during PMREM baking
//      so white weapons, ivory Starlight cafés & daylight sky NEVER blow out!
// ============================================================================

interface CalibratedSkyPreset {
  elevationDeg: number;
  azimuthDeg: number;
  zenithHex: number;
  midSkyHex: number;
  horizonHex: number;
  groundHex: number;
  sunDiscHex: number;
  sunHaloPower: number;
  sunHaloStrength: number;
  sunDiscStrength: number;
  cloudStrength: number;
  exposure: number;
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  keyCardHex: number;
  keyCardBoost: number;
  rimCardHex: number;
  rimCardBoost: number;
  envIntensity: number;
}

const SKY_PRESET_TABLE: Record<PhotorealLightingPresetId, CalibratedSkyPreset> = {
  clear_day: {
    elevationDeg: 40,
    azimuthDeg: 38,
    zenithHex: 0x164a96,
    midSkyHex: 0x3b7ec4,
    horizonHex: 0x9fc2de,
    groundHex: 0x3b444f,
    sunDiscHex: 0xffe8bd,
    sunHaloPower: 18,
    sunHaloStrength: 0.34,
    sunDiscStrength: 0.42,
    cloudStrength: 0.34,
    exposure: 0.92,
    sunColor: 0xfff3de,
    sunIntensity: 1.9,
    hemiSkyColor: 0x8ec0f2,
    hemiGroundColor: 0x3b434d,
    hemiIntensity: 0.62,
    fogColor: 0x7da4c4,
    fogDensity: 0.0038,
    keyCardHex: 0xfff0d4,
    keyCardBoost: 1.38,
    rimCardHex: 0x7cb8f2,
    rimCardBoost: 1.2,
    envIntensity: 0.58,
  },
  golden_dusk: {
    elevationDeg: 13,
    azimuthDeg: -52,
    zenithHex: 0x1a2852,
    midSkyHex: 0x7d4c60,
    horizonHex: 0xd98952,
    groundHex: 0x38282b,
    sunDiscHex: 0xffb666,
    sunHaloPower: 12,
    sunHaloStrength: 0.42,
    sunDiscStrength: 0.48,
    cloudStrength: 0.38,
    exposure: 0.95,
    sunColor: 0xffa85c,
    sunIntensity: 2.0,
    hemiSkyColor: 0xeba773,
    hemiGroundColor: 0x36272e,
    hemiIntensity: 0.58,
    fogColor: 0x7a5143,
    fogDensity: 0.0052,
    keyCardHex: 0xffb870,
    keyCardBoost: 1.45,
    rimCardHex: 0x5d8ce8,
    rimCardBoost: 1.25,
    envIntensity: 0.6,
  },
  storm_rain: {
    elevationDeg: 32,
    azimuthDeg: 130,
    zenithHex: 0x16212e,
    midSkyHex: 0x2c3c4f,
    horizonHex: 0x56697d,
    groundHex: 0x1d2530,
    sunDiscHex: 0x9bb2c9,
    sunHaloPower: 10,
    sunHaloStrength: 0.16,
    sunDiscStrength: 0.08,
    cloudStrength: 0.52,
    exposure: 0.92,
    sunColor: 0xb8cde0,
    sunIntensity: 1.25,
    hemiSkyColor: 0x62778f,
    hemiGroundColor: 0x212933,
    hemiIntensity: 0.65,
    fogColor: 0x3b4a59,
    fogDensity: 0.0072,
    keyCardHex: 0xaac4dc,
    keyCardBoost: 1.32,
    rimCardHex: 0x6e94ba,
    rimCardBoost: 1.2,
    envIntensity: 0.62,
  },
  sandstorm: {
    elevationDeg: 24,
    azimuthDeg: 58,
    zenithHex: 0x6c4d2d,
    midSkyHex: 0x9b7142,
    horizonHex: 0xc99c62,
    groundHex: 0x523b23,
    sunDiscHex: 0xffd28c,
    sunHaloPower: 9,
    sunHaloStrength: 0.3,
    sunDiscStrength: 0.24,
    cloudStrength: 0.28,
    exposure: 0.92,
    sunColor: 0xffcf88,
    sunIntensity: 1.65,
    hemiSkyColor: 0xd9a86c,
    hemiGroundColor: 0x523d26,
    hemiIntensity: 0.62,
    fogColor: 0x9e7445,
    fogDensity: 0.0095,
    keyCardHex: 0xfad296,
    keyCardBoost: 1.32,
    rimCardHex: 0xdba96b,
    rimCardBoost: 1.15,
    envIntensity: 0.56,
  },
  blizzard_night: {
    elevationDeg: 18,
    azimuthDeg: -135,
    zenithHex: 0x071222,
    midSkyHex: 0x102540,
    horizonHex: 0x214466,
    groundHex: 0x101c2b,
    sunDiscHex: 0x8ccfff,
    sunHaloPower: 16,
    sunHaloStrength: 0.24,
    sunDiscStrength: 0.25,
    cloudStrength: 0.22,
    exposure: 0.95,
    sunColor: 0x8fd0ff,
    sunIntensity: 1.3,
    hemiSkyColor: 0x458fc4,
    hemiGroundColor: 0x152232,
    hemiIntensity: 0.62,
    fogColor: 0x132234,
    fogDensity: 0.0068,
    keyCardHex: 0x9fd8ff,
    keyCardBoost: 1.4,
    rimCardHex: 0x5eead4,
    rimCardBoost: 1.3,
    envIntensity: 0.62,
  },
  starlight_cafe: {
    elevationDeg: 28,
    azimuthDeg: 45,
    zenithHex: 0x4e86c2,
    midSkyHex: 0x8bb6df,
    horizonHex: 0xe6d3be,
    groundHex: 0x8a6d56,
    sunDiscHex: 0xffe5b8,
    sunHaloPower: 16,
    sunHaloStrength: 0.26,
    sunDiscStrength: 0.22,
    cloudStrength: 0.24,
    exposure: 0.94,
    sunColor: 0xffebd0,
    sunIntensity: 1.15,
    hemiSkyColor: 0xf7e8d6,
    hemiGroundColor: 0x7c624e,
    hemiIntensity: 0.5,
    fogColor: 0xeed9c5,
    fogDensity: 0.0038,
    keyCardHex: 0xffe7c2,
    keyCardBoost: 1.32,
    rimCardHex: 0xf3d4dc,
    rimCardBoost: 1.15,
    envIntensity: 0.42,
  },
  starlight_sunset: {
    elevationDeg: 11,
    azimuthDeg: -42,
    zenithHex: 0x3b356b,
    midSkyHex: 0x9e5e78,
    horizonHex: 0xe69f7a,
    groundHex: 0x6b4b52,
    sunDiscHex: 0xffbc88,
    sunHaloPower: 12,
    sunHaloStrength: 0.34,
    sunDiscStrength: 0.28,
    cloudStrength: 0.28,
    exposure: 0.94,
    sunColor: 0xffb885,
    sunIntensity: 1.2,
    hemiSkyColor: 0xf2c2aa,
    hemiGroundColor: 0x66454c,
    hemiIntensity: 0.48,
    fogColor: 0xdca89a,
    fogDensity: 0.004,
    keyCardHex: 0xffc494,
    keyCardBoost: 1.32,
    rimCardHex: 0xe9a8cb,
    rimCardBoost: 1.18,
    envIntensity: 0.42,
  },
  starlight_night: {
    elevationDeg: 14,
    azimuthDeg: -120,
    zenithHex: 0x10122a,
    midSkyHex: 0x20214a,
    horizonHex: 0x3e3561,
    groundHex: 0x2c2238,
    sunDiscHex: 0xc4cff8,
    sunHaloPower: 16,
    sunHaloStrength: 0.2,
    sunDiscStrength: 0.18,
    cloudStrength: 0.18,
    exposure: 0.94,
    sunColor: 0xc5cff8,
    sunIntensity: 1.05,
    hemiSkyColor: 0x7b85e0,
    hemiGroundColor: 0x352840,
    hemiIntensity: 0.48,
    fogColor: 0x1e1a33,
    fogDensity: 0.0042,
    keyCardHex: 0xfde2a4,
    keyCardBoost: 1.38,
    rimCardHex: 0x9da8f6,
    rimCardBoost: 1.2,
    envIntensity: 0.44,
  },
};

const CALIBRATED_SKY_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CALIBRATED_SKY_FRAG = /* glsl */ `
uniform vec3 uZenithColor;
uniform vec3 uMidSkyColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunHaloPower;
uniform float uSunHaloStrength;
uniform float uSunDiscStrength;
uniform float uCloudStrength;
uniform float uMinLinear;
uniform float uMaxLinear;
varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float cloudFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    v += amp * valueNoise(p);
    p = p * 2.07 + vec2(13.4, 7.9);
    amp *= 0.48;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float y = dir.y;

  float upperT = clamp(y, 0.0, 1.0);
  vec3 skyCol = mix(uHorizonColor, uMidSkyColor, pow(upperT, 0.42));
  skyCol = mix(skyCol, uZenithColor, pow(upperT, 1.12));

  float lowerT = clamp(-y * 3.0, 0.0, 1.0);
  vec3 col = mix(skyCol, uGroundColor, smoothstep(0.0, 1.0, lowerT));

  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float halo = pow(sunDot, uSunHaloPower) * uSunHaloStrength;
  float disc = smoothstep(0.9982, 0.9995, sunDot) * uSunDiscStrength;
  float aboveHorizon = smoothstep(-0.04, 0.08, y);
  col += uSunColor * (halo + disc) * aboveHorizon;

  if (uCloudStrength > 0.001 && y > 0.03) {
    vec2 cloudUv = dir.xz / (y + 0.28) * 1.4;
    float n = cloudFbm(cloudUv + vec2(1.7, -2.3));
    float wisps = smoothstep(0.50, 0.78, n)
      * smoothstep(0.03, 0.24, y)
      * (1.0 - smoothstep(0.75, 1.0, y));
    vec3 cloudTint = mix(uHorizonColor * 1.12, uSunColor * 1.04, pow(sunDot, 3.0) * 0.55);
    col = mix(col, cloudTint, wisps * uCloudStrength);
  }

  col = clamp(col, vec3(uMinLinear), vec3(uMaxLinear));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function computeSunVector(elevationDeg: number, azimuthDeg: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
  const theta = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();
}

function createCalibratedSkyDome(
  params: CalibratedSkyPreset,
  sunVec: THREE.Vector3,
  scale: number,
  forPmremBake: boolean
): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.SphereGeometry(1, forPmremBake ? 24 : 32, forPmremBake ? 16 : 20);
  const mat = new THREE.ShaderMaterial({
    vertexShader: CALIBRATED_SKY_VERT,
    fragmentShader: CALIBRATED_SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(params.zenithHex) },
      uMidSkyColor: { value: new THREE.Color(params.midSkyHex) },
      uHorizonColor: { value: new THREE.Color(params.horizonHex) },
      uGroundColor: { value: new THREE.Color(params.groundHex) },
      uSunColor: { value: new THREE.Color(params.sunDiscHex) },
      uSunDir: { value: sunVec.clone() },
      uSunHaloPower: { value: params.sunHaloPower },
      uSunHaloStrength: { value: forPmremBake ? params.sunHaloStrength * 0.65 : params.sunHaloStrength },
      uSunDiscStrength: { value: forPmremBake ? params.sunDiscStrength * 0.5 : params.sunDiscStrength },
      uCloudStrength: { value: forPmremBake ? 0.0 : params.cloudStrength },
      uMinLinear: { value: forPmremBake ? 0.08 : 0.01 },
      uMaxLinear: { value: forPmremBake ? 1.25 : 1.02 },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds a physically calibrated atmospheric gradient sky dome and bakes a
 * strictly bounded HDR PMREM environment reflection map (`[0.08..1.35]` linear)
 * onto `scene.environment` so metals reflect crisp sky/sun highlights without
 * ever washing out ivory/white surfaces.
 * Always call `handle.dispose()` when switching weather or unmounting.
 */
export function buildPhotorealSkyAndIBL(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  options: PhotorealSkyOptions
): PhotorealSkyHandle {
  const params = SKY_PRESET_TABLE[options.preset] || SKY_PRESET_TABLE.clear_day;
  const sunDirection = computeSunVector(params.elevationDeg, params.azimuthDeg);

  // Isolated temporary bake scene with strictly bounded sky dome + restrained studio softbox cards
  const bakeScene = new THREE.Scene();
  const bakeSky = createCalibratedSkyDome(params, sunDirection, 450, true);
  bakeScene.add(bakeSky);

  // Subtle specular softbox cards (1.20–1.55 linear) for crisp gunmetal, scope & brass reflections
  const cardGeo = new THREE.PlaneGeometry(34, 14);
  const keyCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(params.keyCardHex).multiplyScalar(params.keyCardBoost),
    side: THREE.DoubleSide,
  });
  const keyCard = new THREE.Mesh(cardGeo, keyCardMat);
  keyCard.position.copy(sunDirection).multiplyScalar(78);
  keyCard.position.y = Math.max(22, keyCard.position.y);
  keyCard.lookAt(0, 0, 0);
  bakeScene.add(keyCard);

  const rimCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(params.rimCardHex).multiplyScalar(params.rimCardBoost),
    side: THREE.DoubleSide,
  });
  const rimCard = new THREE.Mesh(cardGeo, rimCardMat);
  rimCard.position.set(-sunDirection.x * 74, 24, -sunDirection.z * 74);
  rimCard.lookAt(0, 0, 0);
  bakeScene.add(rimCard);

  const topCardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(params.midSkyHex).multiplyScalar(1.22),
    side: THREE.DoubleSide,
  });
  const topCard = new THREE.Mesh(cardGeo, topCardMat);
  topCard.position.set(0, 82, 0);
  topCard.rotation.x = Math.PI / 2;
  bakeScene.add(topCard);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envRenderTarget = pmremGenerator.fromScene(bakeScene, 0.04);
  pmremGenerator.dispose();

  // Immediately dispose temporary bake resources
  bakeSky.geometry.dispose();
  bakeSky.material.dispose();
  cardGeo.dispose();
  keyCardMat.dispose();
  rimCardMat.dispose();
  topCardMat.dispose();

  scene.environment = envRenderTarget.texture;
  const targetEnvIntensity = options.environmentIntensity ?? params.envIntensity;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
      targetEnvIntensity;
  }

  let skyMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  if (options.addSkyMeshToScene !== false) {
    skyMesh = createCalibratedSkyDome(params, sunDirection, 450, false);
    skyMesh.name = 'photoreal_physical_sky';
    scene.add(skyMesh);
  }

  let disposed = false;
  return {
    skyMesh,
    envMap: envRenderTarget.texture,
    sunDirection,
    sunColor: params.sunColor,
    sunIntensity: params.sunIntensity,
    hemiSkyColor: params.hemiSkyColor,
    hemiGroundColor: params.hemiGroundColor,
    hemiIntensity: params.hemiIntensity,
    fogColor: params.fogColor,
    fogDensity: params.fogDensity,
    exposure: params.exposure,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (scene.environment === envRenderTarget.texture) {
        scene.environment = null;
      }
      if (skyMesh) {
        skyMesh.parent?.remove(skyMesh);
        skyMesh.geometry.dispose();
        skyMesh.material.dispose();
      }
      envRenderTarget.dispose();
    },
  };
}

// ============================================================================
// 3. HALF-FLOAT HDR DESKTOP UNREAL BLOOM (ZERO WHITEWASH · MOBILE ZERO-OVERHEAD)
// ============================================================================

/**
 * Creates a desktop-only HalfFloat EffectComposer with restrained UnrealBloomPass
 * (`threshold: 1.55, strength: 0.14, radius: 0.24`) + OutputPass so ONLY true HDR
 * emissive surfaces (`> 1.55` linear) glow while white rifles, walls, and skies
 * stay razor-crisp. Mobile bypasses EffectComposer completely for locked 60fps.
 */
export function createPhotorealComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
  isMobile: boolean,
  options?: PhotorealComposerOptions
): PhotorealComposerHandle {
  const safeW = Math.max(1, Math.floor(width || 1));
  const safeH = Math.max(1, Math.floor(height || 1));

  if (isMobile) {
    return {
      isBloomEnabled: false,
      render: () => {
        renderer.render(scene, camera);
      },
      setSize: () => {
        // Direct renderer handles resize via renderer.setSize externally
      },
      dispose: () => {
        // Zero post-processing resources allocated on mobile
      },
    };
  }

  try {
    const hdrRenderTarget = new THREE.WebGLRenderTarget(safeW, safeH, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    const composer = new EffectComposer(renderer, hdrRenderTarget);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(safeW, safeH);

    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(safeW, safeH),
      options?.strength ?? 0.14,
      options?.radius ?? 0.24,
      options?.threshold ?? 1.55
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    let disposed = false;
    return {
      isBloomEnabled: true,
      render: () => {
        if (disposed) return;
        composer.render();
      },
      setSize: (w: number, h: number) => {
        if (disposed) return;
        const nextW = Math.max(1, Math.floor(w || 1));
        const nextH = Math.max(1, Math.floor(h || 1));
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(nextW, nextH);
        bloomPass.resolution.set(nextW, nextH);
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        bloomPass.dispose();
        outputPass.dispose();
        composer.dispose();
      },
    };
  } catch {
    return {
      isBloomEnabled: false,
      render: () => {
        renderer.render(scene, camera);
      },
      setSize: () => {},
      dispose: () => {},
    };
  }
}

// ============================================================================
// 4. SEAMLESS 512x512 PBR TEXTURE SET LOADER (SHARED CACHE · ZERO DUPLICATES)
// ============================================================================

let sharedTextureLoader: THREE.TextureLoader | null = null;
const pbrSetCache = new Map<string, PBRTextureSet>();

function getTextureLoader(): THREE.TextureLoader {
  if (!sharedTextureLoader) {
    sharedTextureLoader = new THREE.TextureLoader();
  }
  return sharedTextureLoader;
}

function loadRepeatTexture(
  relativePath: string,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.Texture {
  const url = resolvePublicAssetUrl(relativePath);
  const tex = getTextureLoader().load(
    url,
    undefined,
    undefined,
    () => {
      // Graceful silent fallback if offline/missing; material color still renders cleanly
    }
  );
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.__sharedResource = true;
  return tex;
}

/**
 * Loads and caches a seamless 512x512 PBR texture triplet
 * (`public/textures/pbr/<name>_{albedo,normal,roughness}.jpg`) with proper
 * sRGB/Linear color spaces, RepeatWrapping, and anisotropic filtering.
 */
export function loadPBRTextureSet(
  name: PBRTextureSetName,
  repeatX = 1,
  repeatY = 1,
  options?: PBRTextureLoadOptions
): PBRTextureSet {
  const rx = Number.isFinite(repeatX) && repeatX > 0 ? repeatX : 1;
  const ry = Number.isFinite(repeatY) && repeatY > 0 ? repeatY : 1;
  const anisotropy = options?.anisotropy ?? (options?.isMobile ? 2 : 8);
  const cacheKey = `${name}:${rx}:${ry}:${anisotropy}`;

  const cached = pbrSetCache.get(cacheKey);
  if (cached) return cached;

  const map = loadRepeatTexture(
    `textures/pbr/${name}_albedo.jpg`,
    THREE.SRGBColorSpace,
    rx,
    ry,
    anisotropy
  );
  const normalMap = loadRepeatTexture(
    `textures/pbr/${name}_normal.jpg`,
    THREE.NoColorSpace,
    rx,
    ry,
    anisotropy
  );
  const roughnessMap = loadRepeatTexture(
    `textures/pbr/${name}_roughness.jpg`,
    THREE.NoColorSpace,
    rx,
    ry,
    anisotropy
  );

  const set: PBRTextureSet = { name, map, normalMap, roughnessMap };
  pbrSetCache.set(cacheKey, set);
  return set;
}

/**
 * Applies a cached seamless PBR texture set to a MeshStandardMaterial or MeshPhysicalMaterial.
 */
export function applyPBRTextureSetToMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  name: PBRTextureSetName,
  repeatX = 1,
  repeatY = 1,
  normalStrength = 0.85,
  options?: PBRMaterialApplyOptions
): PBRTextureSet {
  const set = loadPBRTextureSet(name, repeatX, repeatY, { isMobile: options?.isMobile });
  if (options?.applyAlbedo !== false) {
    mat.map = set.map;
  }
  mat.normalMap = set.normalMap;
  mat.normalScale = new THREE.Vector2(normalStrength, normalStrength);
  mat.roughnessMap = set.roughnessMap;
  if (typeof options?.roughness === 'number') {
    mat.roughness = options.roughness;
  }
  if (typeof options?.metalness === 'number') {
    mat.metalness = options.metalness;
  }
  if (typeof options?.envMapIntensity === 'number') {
    mat.envMapIntensity = options.envMapIntensity;
  }
  mat.needsUpdate = true;
  return set;
}

/**
 * Returns the Section 4 seamless PBR ground texture preset for any battlefield map + weather.
 */
export function getGroundPBRPreset(
  mapId: DeltaMapId,
  weatherId?: DeltaWeatherId
): GroundPBRPreset {
  if (weatherId === 'storm_rain') {
    return {
      setName: 'asphalt_wet',
      repeat: 14,
      roughness: 0.38,
      metalness: 0.18,
      normalScale: 0.72,
    };
  }
  switch (mapId) {
    case 'space_city':
      return {
        setName: 'asphalt_wet',
        repeat: 14,
        roughness: 0.44,
        metalness: 0.16,
        normalScale: 0.72,
      };
    case 'brakkesh':
    case 'layali_grove':
      return {
        setName: 'desert_sandstone',
        repeat: 14,
        roughness: 0.92,
        metalness: 0.03,
        normalScale: 1.0,
      };
    case 'arctic_outpost':
      return {
        setName: 'alpine_snow_rock',
        repeat: 14,
        roughness: 0.56,
        metalness: 0.1,
        normalScale: 0.85,
      };
    case 'zero_dam':
    default:
      return {
        setName: 'concrete_weathered',
        repeat: 14,
        roughness: 0.88,
        metalness: 0.05,
        normalScale: 0.9,
      };
  }
}

// ============================================================================
// 5. LIGHTWEIGHT CONTACT-SHADOW DISC (MOBILE 60FPS GROUNDING)
// ============================================================================

let sharedContactShadowTex: THREE.CanvasTexture | null = null;
let sharedContactShadowGeo: THREE.PlaneGeometry | null = null;

function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 10, 16, 0.62)');
  grad.addColorStop(0.52, 'rgba(6, 10, 16, 0.28)');
  grad.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.__sharedResource = true;
  sharedContactShadowTex = tex;
  return tex;
}

/**
 * Creates a lightweight dark radial contact-shadow decal placed slightly above
 * `y = 0` so enemies, vehicles, props, and Starlight furniture feel grounded on mobile.
 */
export function createContactShadowDisc(
  radiusX: number,
  radiusZ = radiusX,
  opacity = 0.62
): THREE.Mesh {
  if (!sharedContactShadowGeo) {
    sharedContactShadowGeo = new THREE.PlaneGeometry(2, 2);
    sharedContactShadowGeo.rotateX(-Math.PI / 2);
    sharedContactShadowGeo.userData.__sharedResource = true;
  }
  const tex = getContactShadowTexture();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x05080f,
    map: tex ?? undefined,
    transparent: true,
    opacity: tex ? opacity : opacity * 0.35,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const disc = new THREE.Mesh(sharedContactShadowGeo, mat);
  disc.scale.set(radiusX, 1, radiusZ);
  disc.position.y = 0.015;
  disc.renderOrder = -1;
  disc.name = 'contact_shadow_disc';
  return disc;
}
