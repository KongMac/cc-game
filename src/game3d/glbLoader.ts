// ============================================================================
// SHARED GLB ASSET LOADER, ZERO-LEAK INSTANCE CLONER & CANONICAL PBR BINDER
// - Registry of all 32 Blender 4.0 `.glb` assets (incl. 7 new v17 Delta Force
//   military architecture & cover props)
// - Automatic binding of canonical architectural & prop material slots
//   (`mat_concrete`, `mat_bunker_wall`, `mat_corrugated`, `mat_burlap`,
//   `mat_rock`, `mat_steel_deck`, `mat_metal_dark`, `mat_metal_primary`,
//   `mat_accent`, `mat_glass`) to shared Megascans PBR caches (0 VRAM dup!)
// - Static hierarchy matrix freezing (`freezeStatic`) & `castShadow` toggle
//   for locked 60fps on mobile Safari / WeChat WebView
// ============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  applyPBRTextureSetToMaterial,
  freezeStaticHierarchy,
  getSharedPbrSet,
  optimizeSceneMaterialsForTier,
  resolvePublicAssetUrl,
  type PbrMaterialName,
} from './PhotorealPBR';

export const GLB_MATERIAL_SLOTS = {
  // Architectural & Battlefield Prop Canonical Slots (v17 Delta Force)
  CONCRETE: 'mat_concrete',
  BUNKER_WALL: 'mat_bunker_wall',
  CORRUGATED: 'mat_corrugated',
  BURLAP: 'mat_burlap',
  ROCK: 'mat_rock',
  STEEL_DECK: 'mat_steel_deck',
  // Weapons, Enemies, Vehicles & Starlight Canonical Slots (v16+)
  METAL_PRIMARY: 'mat_metal_primary',
  METAL_DARK: 'mat_metal_dark',
  POLYMER: 'mat_polymer',
  ACCENT: 'mat_accent',
  GLASS: 'mat_glass',
  EMISSIVE: 'mat_emissive',
  FABRIC_SKIN: 'mat_fabric_skin',
  TEA_LIQUID: 'mat_tea_liquid',
} as const;

export const GLB_ASSET_REGISTRY = {
  // v17 New Military Architecture & Environment GLBs (5)
  env_zero_dam_backdrop: 'models/env/env_zero_dam_backdrop.glb',
  env_military_watchtower: 'models/env/env_military_watchtower.glb',
  env_gunsmith_armory: 'models/env/env_gunsmith_armory.glb',
  env_combat_terrain_ring: 'models/env/env_combat_terrain_ring.glb',
  env_range_target_stand: 'models/env/env_range_target_stand.glb',
  // v17 New Iconic Military Base Cover Props (2)
  prop_military_humvee: 'models/props/prop_military_humvee.glb',
  prop_hesco_bunker: 'models/props/prop_hesco_bunker.glb',
  // Existing Props (3)
  prop_supply_crate: 'models/props/prop_supply_crate.glb',
  prop_jersey_barrier: 'models/props/prop_jersey_barrier.glb',
  prop_cargo_container: 'models/props/prop_cargo_container.glb',
  // Vehicles (3)
  veh_mbt_tank: 'models/vehicles/veh_mbt_tank.glb',
  veh_attack_gunship: 'models/vehicles/veh_attack_gunship.glb',
  veh_stealth_uav: 'models/vehicles/veh_stealth_uav.glb',
  // Enemies (5)
  enemy_scout_drone: 'models/enemies/enemy_scout_drone.glb',
  enemy_trooper: 'models/enemies/enemy_trooper.glb',
  enemy_breacher: 'models/enemies/enemy_breacher.glb',
  enemy_juggernaut: 'models/enemies/enemy_juggernaut.glb',
  enemy_boss_commander: 'models/enemies/enemy_boss_commander.glb',
  // Weapons & MP Decoder (11)
  wp_ar_tactical: 'models/weapons/wp_ar_tactical.glb',
  wp_ak_heavy: 'models/weapons/wp_ak_heavy.glb',
  wp_smg_compact: 'models/weapons/wp_smg_compact.glb',
  wp_shotgun_breach: 'models/weapons/wp_shotgun_breach.glb',
  wp_sniper_magnum: 'models/weapons/wp_sniper_magnum.glb',
  wp_railgun_gauss: 'models/weapons/wp_railgun_gauss.glb',
  wp_blade_k437: 'models/weapons/wp_blade_k437.glb',
  wp_lmg_bullpup: 'models/weapons/wp_lmg_bullpup.glb',
  wp_pistol_heavy: 'models/weapons/wp_pistol_heavy.glb',
  wp_tactical_bow: 'models/weapons/wp_tactical_bow.glb',
  mp_star_decoder: 'models/weapons/mp_star_decoder.glb',
  // Starlight ArchViz (3)
  starlight_cafe_counter: 'models/starlight/starlight_cafe_counter.glb',
  starlight_couture_mannequin: 'models/starlight/starlight_couture_mannequin.glb',
  starlight_pet_companion: 'models/starlight/starlight_pet_companion.glb',
} as const;

export type GlbAssetKey = keyof typeof GLB_ASSET_REGISTRY;

export interface GlbInstantiateOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  envMapIntensity?: number;
  scale?: number | [number, number, number];
  /** Applies cached gunmetal_brushed normal/roughness micro-grain to metal slots */
  applyGunmetalPbr?: boolean;
  /** Automatically binds architectural canonical slots (`mat_concrete` etc.) to shared PBR sets (default true) */
  bindCanonicalPbr?: boolean;
  /** Optional PBR texture repeat scale for architectural surfaces (default 2) */
  pbrRepeat?: number;
  /** Optional biome override for `mat_rock` on terrain rings */
  rockTextureSet?: PbrMaterialName;
  /** Dark ballistic glass calibration for architectural/vehicle windows */
  ballisticGlass?: boolean;
  /** Freezes world matrices across static environment GLBs for mobile 60fps */
  freezeStatic?: boolean;
  isMobile?: boolean;
}

export interface GlbInstanceResult {
  root: THREE.Group;
  pivots: Record<string, THREE.Object3D>;
  meshes: THREE.Mesh[];
  materialsBySlot: Record<string, THREE.Material[]>;
  dispose: () => void;
}

export interface WeaponGlbSkinPalette {
  bodyHex: number;
  receiverHex: number;
  accentHex: number;
  emissiveHex?: number;
  metalness?: number;
  roughness?: number;
  sprayTexture?: THREE.Texture | null;
  envMapIntensity?: number;
}

export interface GlbMaterialBindOptions {
  isMobile?: boolean;
  pbrRepeat?: number;
  rockTextureSet?: PbrMaterialName;
  envMapIntensity?: number;
  ballisticGlass?: boolean;
  applyGunmetalPbr?: boolean;
  metalPrimaryTintHex?: number;
  accentTintHex?: number;
  weaponPalette?: WeaponGlbSkinPalette;
}

export interface StarlightDressGlbPalette {
  outfitAccentHex: number;
  secondaryAccentHex?: number;
  trimGoldHex?: number;
  teaLiquidHex?: number;
  glowHex?: number;
  shimmerIntensity?: number;
}

export interface GlbSwapOptions extends GlbInstantiateOptions {
  signal?: AbortSignal;
  disposeFallbackOnSwap?: boolean;
  /** Optional stagger delay (ms) before fetching/instantiating non-hero decorative GLBs (skipped if already cached). */
  delayMs?: number;
}

export interface GlbSwapHandle {
  cancel: () => void;
  readonly mounted: boolean;
}

const WEAPON_ARCHETYPE_GLB_MAP: Record<string, string> = {
  m4a1: GLB_ASSET_REGISTRY.wp_ar_tactical,
  hk416: GLB_ASSET_REGISTRY.wp_ar_tactical,
  ak_pattern: GLB_ASSET_REGISTRY.wp_ak_heavy,
  scarh: GLB_ASSET_REGISTRY.wp_ak_heavy,
  scar: GLB_ASSET_REGISTRY.wp_ak_heavy,
  mp5: GLB_ASSET_REGISTRY.wp_smg_compact,
  vector_pulse: GLB_ASSET_REGISTRY.wp_smg_compact,
  m870_dragon: GLB_ASSET_REGISTRY.wp_shotgun_breach,
  awm: GLB_ASSET_REGISTRY.wp_sniper_magnum,
  railgun: GLB_ASSET_REGISTRY.wp_railgun_gauss,
  k437_blade: GLB_ASSET_REGISTRY.wp_blade_k437,
  lmg_belt: GLB_ASSET_REGISTRY.wp_lmg_bullpup,
  bullpup: GLB_ASSET_REGISTRY.wp_lmg_bullpup,
  pistol_heavy: GLB_ASSET_REGISTRY.wp_pistol_heavy,
  tactical_bow: GLB_ASSET_REGISTRY.wp_tactical_bow,
  mp_star_decoder: GLB_ASSET_REGISTRY.mp_star_decoder,
};

/**
 * Resolves either a registered `GlbAssetKey` (e.g. `'env_zero_dam_backdrop'`)
 * or a raw relative `.glb` path (e.g. `'models/env/env_zero_dam_backdrop.glb'`).
 */
export function resolveGlbAssetPath(keyOrPath: GlbAssetKey | string): string {
  const trimmed = (keyOrPath || '').trim();
  if (!trimmed) return '';
  if (trimmed in GLB_ASSET_REGISTRY) {
    return GLB_ASSET_REGISTRY[trimmed as GlbAssetKey];
  }
  return trimmed.replace(/^\/+/, '');
}

/**
 * Resolves any weapon archetype or MP decoder key to its canonical public/models path.
 */
export function getWeaponGlbPath(archetype: string, isMpLearningMode = false): string {
  if (isMpLearningMode) {
    return WEAPON_ARCHETYPE_GLB_MAP.mp_star_decoder;
  }
  const key = (archetype || '').trim().toLowerCase();
  return WEAPON_ARCHETYPE_GLB_MAP[key] || WEAPON_ARCHETYPE_GLB_MAP.m4a1;
}

// ============================================================================
// 1. SINGLETON GLTF TEMPLATE CACHE
// ============================================================================

let sharedGltfLoader: GLTFLoader | null = null;
const templatePromiseCache = new Map<string, Promise<THREE.Group | null>>();

function getGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
  }
  return sharedGltfLoader;
}

function markSharedTemplateResources(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) {
      mesh.geometry.userData.__sharedResource = true;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      const texList = [
        std.map,
        std.normalMap,
        std.roughnessMap,
        std.metalnessMap,
        std.emissiveMap,
        std.aoMap,
      ];
      for (const tex of texList) {
        if (tex) tex.userData.__sharedResource = true;
      }
    }
  });
}

/**
 * Loads and caches a `.glb` template once per app session.
 * Accepts either a `GlbAssetKey` or a relative path. Never throws; returns `null` if unavailable.
 */
export function loadGlbTemplate(relativePathOrKey: GlbAssetKey | string): Promise<THREE.Group | null> {
  const normPath = resolveGlbAssetPath(relativePathOrKey);
  if (!normPath) return Promise.resolve(null);

  const existing = templatePromiseCache.get(normPath);
  if (existing) return existing;

  const url = resolvePublicAssetUrl(normPath);
  const promise = new Promise<THREE.Group | null>((resolve) => {
    try {
      getGltfLoader().load(
        url,
        (gltf) => {
          const sceneRoot = gltf.scene || new THREE.Group();
          markSharedTemplateResources(sceneRoot);
          resolve(sceneRoot);
        },
        undefined,
        () => {
          resolve(null);
        }
      );
    } catch {
      resolve(null);
    }
  });

  templatePromiseCache.set(normPath, promise);
  return promise;
}

/**
 * Fires non-blocking warm-up loads for high-priority `.glb` models.
 */
export function preloadGlbTemplates(pathsOrKeys: Array<GlbAssetKey | string>): void {
  for (const path of pathsOrKeys) {
    void loadGlbTemplate(path);
  }
}

/**
 * Clears cached template promises (primarily useful in unit tests).
 */
export function clearGlbTemplateCache(): void {
  templatePromiseCache.clear();
}

// ============================================================================
// 2. CANONICAL PBR MATERIAL SLOT BINDING (SHARED MEGASCANS CACHE · 0 VRAM DUP)
// ============================================================================

function resolveCanonicalSlotName(rawName: string | undefined): string | null {
  const lower = (rawName || '').trim().toLowerCase();
  if (!lower) return null;
  // Handle Blender duplicate suffix like `mat_concrete.001`
  const base = lower.replace(/\.\d+$/, '');
  for (const slot of Object.values(GLB_MATERIAL_SLOTS)) {
    if (base === slot || base.startsWith(`${slot}_`)) {
      return slot;
    }
  }
  return null;
}

function bindArchitecturalMaterialSlot(
  std: THREE.MeshStandardMaterial,
  slot: string,
  options?: GlbMaterialBindOptions
): boolean {
  const repeat = options?.pbrRepeat ?? 2;
  const isMobile = options?.isMobile;

  switch (slot) {
    case GLB_MATERIAL_SLOTS.CONCRETE: {
      const set = getSharedPbrSet('concrete_weathered', repeat, repeat, { isMobile });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(0.92, 0.92);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.9;
      std.metalness = 0.04;
      std.envMapIntensity = options?.envMapIntensity ?? 0.55;
      std.needsUpdate = true;
      return true;
    }
    case GLB_MATERIAL_SLOTS.BUNKER_WALL: {
      const set = getSharedPbrSet('bunker_facade', repeat, repeat, { isMobile });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(0.9, 0.9);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.88;
      std.metalness = 0.08;
      std.envMapIntensity = options?.envMapIntensity ?? 0.58;
      std.needsUpdate = true;
      return true;
    }
    case GLB_MATERIAL_SLOTS.CORRUGATED: {
      const set = getSharedPbrSet('corrugated_steel', repeat, repeat, { isMobile });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(0.86, 0.86);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.68;
      std.metalness = 0.58;
      std.envMapIntensity = options?.envMapIntensity ?? 0.8;
      std.needsUpdate = true;
      return true;
    }
    case GLB_MATERIAL_SLOTS.BURLAP: {
      const set = getSharedPbrSet('burlap_sandbag', repeat, repeat, { isMobile });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(1.05, 1.05);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.95;
      std.metalness = 0.0;
      std.envMapIntensity = options?.envMapIntensity ?? 0.35;
      std.needsUpdate = true;
      return true;
    }
    case GLB_MATERIAL_SLOTS.ROCK: {
      const rockSetName: PbrMaterialName = options?.rockTextureSet ?? 'concrete_weathered';
      const set = getSharedPbrSet(rockSetName, Math.max(repeat, 4), Math.max(repeat, 4), {
        isMobile,
      });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(1.0, 1.0);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.93;
      std.metalness = 0.02;
      std.envMapIntensity = options?.envMapIntensity ?? 0.42;
      std.needsUpdate = true;
      return true;
    }
    case GLB_MATERIAL_SLOTS.STEEL_DECK: {
      const set = getSharedPbrSet('steel_deck_industrial', repeat, repeat, { isMobile });
      std.map = set.map;
      std.normalMap = set.normalMap;
      std.normalScale = new THREE.Vector2(0.82, 0.82);
      std.roughnessMap = set.roughnessMap;
      std.roughness = 0.48;
      std.metalness = 0.72;
      std.envMapIntensity = options?.envMapIntensity ?? 0.88;
      std.needsUpdate = true;
      return true;
    }
    default:
      return false;
  }
}

/**
 * Binds shared cached Megascans PBR texture sets and calibrated Delta Force
 * material properties onto all canonical `mat_*` slots of a GLB hierarchy
 * (zero VRAM duplication across instances!).
 */
export function applyGlbSkinAndMaterials(
  root: THREE.Object3D,
  options?: GlbMaterialBindOptions
): void {
  if (options?.weaponPalette) {
    applyWeaponSkinToGlb(root, options.weaponPalette);
  }

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;

      const slot =
        (std.userData?.__canonicalSlot as string | undefined) ||
        resolveCanonicalSlotName(std.name);
      if (!slot) continue;

      if (bindArchitecturalMaterialSlot(std, slot, options)) {
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.GLASS) {
        std.transparent = true;
        std.depthWrite = false;
        std.userData.__preserveGlass = true;
        if (options?.ballisticGlass) {
          std.color.setHex(0x161e24);
          std.opacity = 0.5;
          std.roughness = 0.14;
          std.metalness = 0.25;
          std.envMapIntensity = options.envMapIntensity ?? 1.25;
        } else {
          std.opacity = Math.min(std.opacity || 0.38, 0.48);
          std.roughness = Math.min(std.roughness || 0.1, 0.14);
          std.metalness = Math.min(std.metalness || 0.18, 0.25);
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.METAL_DARK && !options?.weaponPalette) {
        if (options?.applyGunmetalPbr !== false) {
          applyPBRTextureSetToMaterial(std, 'gunmetal_brushed', 2, 2, 0.42, {
            isMobile: options?.isMobile,
            applyAlbedo: false,
            roughness: 0.42,
            metalness: 0.8,
            envMapIntensity: options?.envMapIntensity ?? 0.92,
          });
        } else {
          std.roughness = 0.42;
          std.metalness = 0.8;
          std.needsUpdate = true;
        }
      } else if (slot === GLB_MATERIAL_SLOTS.METAL_PRIMARY && !options?.weaponPalette) {
        if (typeof options?.metalPrimaryTintHex === 'number') {
          std.color.setHex(options.metalPrimaryTintHex);
        }
        if (options?.applyGunmetalPbr) {
          applyPBRTextureSetToMaterial(std, 'gunmetal_brushed', 2, 2, 0.4, {
            isMobile: options.isMobile,
            applyAlbedo: false,
            envMapIntensity: options.envMapIntensity ?? 0.86,
          });
        } else {
          std.needsUpdate = true;
        }
      } else if (slot === GLB_MATERIAL_SLOTS.ACCENT && !options?.weaponPalette) {
        if (typeof options?.accentTintHex === 'number') {
          std.color.setHex(options.accentTintHex);
        }
        std.roughness = Math.max(std.roughness ?? 0.35, 0.24);
        std.metalness = Math.min(std.metalness ?? 0.65, 0.92);
        std.needsUpdate = true;
      }
    }
  });
}

function calibrateClonedMaterial(
  mat: THREE.Material,
  slot: string | null,
  options?: GlbInstantiateOptions
): void {
  mat.userData.__clonedGlbMaterial = true;
  if (slot) {
    mat.userData.__canonicalSlot = slot;
  }

  const std = mat as THREE.MeshStandardMaterial;
  if (!('isMeshStandardMaterial' in std) || !std.isMeshStandardMaterial) {
    return;
  }

  const envIntensity = options?.envMapIntensity ?? 1.0;
  std.envMapIntensity = envIntensity;

  if (slot && options?.bindCanonicalPbr !== false) {
    if (
      bindArchitecturalMaterialSlot(std, slot, {
        isMobile: options?.isMobile,
        pbrRepeat: options?.pbrRepeat,
        rockTextureSet: options?.rockTextureSet,
        envMapIntensity: options?.envMapIntensity,
      })
    ) {
      return;
    }
  }

  if (slot === GLB_MATERIAL_SLOTS.GLASS) {
    std.transparent = true;
    std.depthWrite = false;
    std.userData.__preserveGlass = true;
    if (options?.ballisticGlass) {
      std.color.setHex(0x161e24);
      std.opacity = 0.5;
      std.roughness = 0.14;
      std.metalness = 0.25;
      std.envMapIntensity = Math.max(envIntensity, 1.2);
    } else {
      std.opacity = Math.min(std.opacity || 0.36, 0.44);
      std.roughness = Math.min(std.roughness || 0.08, 0.14);
      std.metalness = Math.min(std.metalness || 0.15, 0.25);
    }
  } else if (slot === GLB_MATERIAL_SLOTS.EMISSIVE) {
    std.userData.__preserveGlow = true;
    std.toneMapped = false;
    if (!std.emissive || std.emissive.getHex() === 0x000000) {
      std.emissive = std.color ? std.color.clone() : new THREE.Color(0xc8a665);
    }
    std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 1.85);
  } else if (slot === GLB_MATERIAL_SLOTS.POLYMER) {
    std.metalness = Math.min(std.metalness ?? 0.08, 0.14);
    std.roughness = Math.max(std.roughness ?? 0.78, 0.68);
  } else if (
    options?.applyGunmetalPbr &&
    (slot === GLB_MATERIAL_SLOTS.METAL_PRIMARY || slot === GLB_MATERIAL_SLOTS.METAL_DARK)
  ) {
    applyPBRTextureSetToMaterial(std, 'gunmetal_brushed', 2, 2, 0.42, {
      isMobile: options.isMobile,
      applyAlbedo: false,
      roughness: slot === GLB_MATERIAL_SLOTS.METAL_DARK ? 0.42 : undefined,
      metalness: slot === GLB_MATERIAL_SLOTS.METAL_DARK ? 0.8 : undefined,
      envMapIntensity: envIntensity * 1.05,
    });
  }

  std.needsUpdate = true;
}

function disposeObjectNonShared(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !mesh.geometry.userData?.__sharedResource) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (!mat.userData?.__sharedResource) {
        const std = mat as THREE.MeshStandardMaterial;
        const texList = [
          std.map,
          std.normalMap,
          std.roughnessMap,
          std.metalnessMap,
          std.emissiveMap,
          std.aoMap,
        ];
        for (const tex of texList) {
          if (tex && !tex.userData?.__sharedResource) {
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Instantiates a cached `.glb` with cloned per-instance materials, shadow flags,
 * automatic canonical Megascans PBR binding, optional static-matrix freezing,
 * and an extracted named-pivot dictionary (`pivots`).
 */
export async function instantiateGlb(
  relativePathOrKey: GlbAssetKey | string,
  options?: GlbInstantiateOptions
): Promise<GlbInstanceResult | null> {
  const template = await loadGlbTemplate(relativePathOrKey);
  if (!template) return null;

  const clonedRoot = template.clone(true) as THREE.Group;
  const pivots: Record<string, THREE.Object3D> = {};
  const meshes: THREE.Mesh[] = [];
  const materialsBySlot: Record<string, THREE.Material[]> = {};
  const clonedMaterials: THREE.Material[] = [];

  if (options?.scale !== undefined) {
    if (Array.isArray(options.scale)) {
      clonedRoot.scale.set(options.scale[0], options.scale[1], options.scale[2]);
    } else {
      clonedRoot.scale.setScalar(options.scale);
    }
  }

  const castShadow = options?.castShadow !== false;
  const receiveShadow = options?.receiveShadow !== false;

  clonedRoot.traverse((node) => {
    if (node.name) {
      const rawName = node.name.trim();
      const lower = rawName.toLowerCase();
      if (
        lower.startsWith('pivot_') ||
        lower.startsWith('mesh_') ||
        lower === 'muzzle' ||
        lower === 'turret' ||
        lower === 'cannon' ||
        lower === 'lid'
      ) {
        pivots[rawName] = node;
        if (lower !== rawName) {
          pivots[lower] = node;
        }
        const stripped = lower.replace(/\.\d+$/, '');
        if (!pivots[stripped]) {
          pivots[stripped] = node;
        }
      }
    }

    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    meshes.push(mesh);

    const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = origMats.map((m) => {
      if (!m) return m;
      const clonedMat = m.clone();
      const slot = resolveCanonicalSlotName(clonedMat.name);
      calibrateClonedMaterial(clonedMat, slot, options);
      clonedMaterials.push(clonedMat);
      if (slot) {
        if (!materialsBySlot[slot]) materialsBySlot[slot] = [];
        materialsBySlot[slot].push(clonedMat);
      }
      return clonedMat;
    });

    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  if (options?.freezeStatic) {
    freezeStaticHierarchy(clonedRoot, { castShadow, receiveShadow });
  }

  let disposed = false;
  return {
    root: clonedRoot,
    pivots,
    meshes,
    materialsBySlot,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      clonedRoot.parent?.remove(clonedRoot);
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
    },
  };
}

// ============================================================================
// 3. WEAPON & STARLIGHT COUTURE SKIN APPLIERS
// ============================================================================

/**
 * Applies a live weapon skin palette across canonical GLB material slots while
 * strictly protecting `mat_glass` optical lenses and `mat_emissive` glow parts.
 */
export function applyWeaponSkinToGlb(
  root: THREE.Object3D,
  palette: WeaponGlbSkinPalette
): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;

      const slot =
        (std.userData?.__canonicalSlot as string | undefined) ||
        resolveCanonicalSlotName(std.name);

      if (slot === GLB_MATERIAL_SLOTS.GLASS || std.userData?.__preserveGlass) {
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.EMISSIVE || std.userData?.__preserveGlow) {
        if (typeof palette.emissiveHex === 'number') {
          std.color.setHex(palette.emissiveHex);
          std.emissive.setHex(palette.emissiveHex);
        }
        std.toneMapped = false;
        std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 1.85);
        std.needsUpdate = true;
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.METAL_PRIMARY) {
        std.color.setHex(palette.bodyHex);
        std.metalness = palette.metalness ?? 0.86;
        std.roughness = palette.roughness ?? 0.28;
        if (palette.sprayTexture !== undefined) {
          std.map = palette.sprayTexture;
        }
        if (typeof palette.envMapIntensity === 'number') {
          std.envMapIntensity = palette.envMapIntensity;
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.METAL_DARK) {
        std.color.setHex(palette.receiverHex);
        std.metalness = 0.8;
        std.roughness = 0.42;
        if (typeof palette.envMapIntensity === 'number') {
          std.envMapIntensity = palette.envMapIntensity;
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.ACCENT) {
        std.color.setHex(palette.accentHex);
        std.metalness = 0.9;
        std.roughness = 0.2;
        if (typeof palette.envMapIntensity === 'number') {
          std.envMapIntensity = palette.envMapIntensity * 1.08;
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.POLYMER) {
        std.metalness = Math.min(std.metalness, 0.1);
        std.roughness = Math.max(std.roughness, 0.74);
        std.needsUpdate = true;
      }
    }
  });
}

/**
 * Applies live Starlight Couture dress, gold trim, and tea liquid colors onto
 * Starlight ArchViz GLB scenes while preserving crystal glass and marble/pet surfaces.
 */
export function applyStarlightDressToGlb(
  root: THREE.Object3D,
  palette: StarlightDressGlbPalette
): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const meshNameLower = (mesh.name || '').toLowerCase();
    const isProtectedSurface =
      meshNameLower.includes('marble') ||
      meshNameLower.includes('counter') ||
      meshNameLower.includes('pet') ||
      meshNameLower.includes('fur') ||
      meshNameLower.includes('porcelain');

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;

      const slot =
        (std.userData?.__canonicalSlot as string | undefined) ||
        resolveCanonicalSlotName(std.name);

      if (slot === GLB_MATERIAL_SLOTS.GLASS || std.userData?.__preserveGlass) {
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.TEA_LIQUID) {
        if (typeof palette.teaLiquidHex === 'number') {
          std.color.setHex(palette.teaLiquidHex);
          std.roughness = 0.12;
          std.metalness = 0.04;
          std.needsUpdate = true;
        }
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.EMISSIVE || std.userData?.__preserveGlow) {
        const glowColor = palette.glowHex ?? palette.outfitAccentHex;
        std.color.setHex(glowColor);
        std.emissive.setHex(glowColor);
        std.emissiveIntensity = palette.shimmerIntensity ?? 1.65;
        std.toneMapped = false;
        std.needsUpdate = true;
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.ACCENT) {
        std.color.setHex(palette.trimGoldHex ?? 0xe2b86b);
        std.metalness = 0.9;
        std.roughness = 0.2;
        std.needsUpdate = true;
        continue;
      }

      if (slot === GLB_MATERIAL_SLOTS.FABRIC_SKIN && !isProtectedSurface) {
        const targetColor =
          meshNameLower.includes('sash') || meshNameLower.includes('ribbon')
            ? (palette.secondaryAccentHex ?? palette.outfitAccentHex)
            : palette.outfitAccentHex;
        std.color.setHex(targetColor);
        std.metalness = 0.05;
        std.roughness = 0.44;
        std.needsUpdate = true;
      }
    }
  });
}

// ============================================================================
// 4. PROGRESSIVE ZERO-WHITE-SCREEN HOT-SWAP (`mountGlbSwap` / `mountGlbAsync`)
// ============================================================================

/**
 * Keeps `fallbackGroup` visible immediately at t=0ms, streams the `.glb` in the
 * background, and hot-swaps the photorealistic mesh into `parentGroup` once ready.
 * Supports `freezeStatic` + `castShadow` for locked 60fps mobile architecture.
 */
export function mountGlbSwap(
  parentGroup: THREE.Object3D,
  fallbackGroup: THREE.Object3D | null,
  relativePathOrKey: GlbAssetKey | string,
  onMounted?: (instance: GlbInstanceResult) => void,
  options?: GlbSwapOptions
): GlbSwapHandle {
  let cancelled = false;
  let mountedInstance: GlbInstanceResult | null = null;
  let deferTimerId = 0;

  const isAborted = () => cancelled || Boolean(options?.signal?.aborted);

  const clearDeferTimer = () => {
    if (deferTimerId && typeof window !== 'undefined') {
      window.clearTimeout(deferTimerId);
      deferTimerId = 0;
    }
  };

  const onAbort = () => {
    cancelled = true;
    clearDeferTimer();
    if (mountedInstance) {
      mountedInstance.dispose();
      mountedInstance = null;
    }
  };

  if (options?.signal) {
    if (options.signal.aborted) {
      cancelled = true;
    } else {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }
  }

  const startLoad = () => {
    if (isAborted()) return;
    // Freeze ONLY after parentGroup.add & onMounted callback so caller transforms (position/rotation/scale) are baked!
    const { freezeStatic, delayMs: _delayMs, ...instantiateOpts } = options || {};
    void _delayMs;
    void instantiateGlb(relativePathOrKey, instantiateOpts).then((instance) => {
      if (!instance) return;
      if (isAborted()) {
        instance.dispose();
        return;
      }
      mountedInstance = instance;
      parentGroup.add(instance.root);
      if (fallbackGroup) {
        fallbackGroup.visible = false;
        if (options?.disposeFallbackOnSwap) {
          fallbackGroup.parent?.remove(fallbackGroup);
          disposeObjectNonShared(fallbackGroup);
        }
      }
      onMounted?.(instance);
      optimizeSceneMaterialsForTier(instance.root);
      if (freezeStatic) {
        freezeStaticHierarchy(instance.root, {
          castShadow: options?.castShadow,
          receiveShadow: options?.receiveShadow,
        });
      }
    });
  };

  if (!isAborted()) {
    const normPath = resolveGlbAssetPath(relativePathOrKey);
    const alreadyCached = Boolean(normPath && templatePromiseCache.has(normPath));
    const delayMs = !alreadyCached && options?.delayMs && options.delayMs > 0 ? options.delayMs : 0;
    if (delayMs > 0 && typeof window !== 'undefined') {
      deferTimerId = window.setTimeout(() => {
        deferTimerId = 0;
        startLoad();
      }, delayMs);
    } else {
      startLoad();
    }
  }

  return {
    get mounted() {
      return mountedInstance !== null;
    },
    cancel: () => {
      cancelled = true;
      clearDeferTimer();
      if (options?.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
      if (mountedInstance) {
        mountedInstance.dispose();
        mountedInstance = null;
      }
    },
  };
}

/** Alias requested by v17 spec */
export const mountGlbAsync = mountGlbSwap;
