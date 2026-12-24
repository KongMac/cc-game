// ============================================================================
// SHARED GLB ASSET LOADER, ZERO-LEAK INSTANCE CLONER & CANONICAL SKIN ENGINE
// - Singleton GLTFLoader + Promise template cache (every .glb fetched once)
// - Safe deep-clone with independent per-instance materials & shared geometry
// - Canonical 7-slot PBR material swap (Section 2 of REALISTIC_3D_V16_PIPELINE)
//   protecting mat_glass optical lenses and mat_emissive HDR glow surfaces
// - Zero-white-screen progressive mountGlbSwap() with AbortSignal/cancel guard
// ============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyPBRTextureSetToMaterial, resolvePublicAssetUrl } from './PhotorealPBR';

export const GLB_MATERIAL_SLOTS = {
  METAL_PRIMARY: 'mat_metal_primary',
  METAL_DARK: 'mat_metal_dark',
  POLYMER: 'mat_polymer',
  ACCENT: 'mat_accent',
  GLASS: 'mat_glass',
  EMISSIVE: 'mat_emissive',
  FABRIC_SKIN: 'mat_fabric_skin',
  TEA_LIQUID: 'mat_tea_liquid',
} as const;

export interface GlbInstantiateOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  envMapIntensity?: number;
  scale?: number | [number, number, number];
  /** Applies cached gunmetal_brushed normal/roughness micro-grain to metal slots */
  applyGunmetalPbr?: boolean;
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
}

export interface GlbSwapHandle {
  cancel: () => void;
  readonly mounted: boolean;
}

const WEAPON_ARCHETYPE_GLB_MAP: Record<string, string> = {
  m4a1: 'models/weapons/wp_ar_tactical.glb',
  hk416: 'models/weapons/wp_ar_tactical.glb',
  ak_pattern: 'models/weapons/wp_ak_heavy.glb',
  scarh: 'models/weapons/wp_ak_heavy.glb',
  scar: 'models/weapons/wp_ak_heavy.glb',
  mp5: 'models/weapons/wp_smg_compact.glb',
  vector_pulse: 'models/weapons/wp_smg_compact.glb',
  m870_dragon: 'models/weapons/wp_shotgun_breach.glb',
  awm: 'models/weapons/wp_sniper_magnum.glb',
  railgun: 'models/weapons/wp_railgun_gauss.glb',
  k437_blade: 'models/weapons/wp_blade_k437.glb',
  lmg_belt: 'models/weapons/wp_lmg_bullpup.glb',
  bullpup: 'models/weapons/wp_lmg_bullpup.glb',
  pistol_heavy: 'models/weapons/wp_pistol_heavy.glb',
  tactical_bow: 'models/weapons/wp_tactical_bow.glb',
  mp_star_decoder: 'models/weapons/mp_star_decoder.glb',
};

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

function normalizeModelPath(relativePath: string): string {
  return (relativePath || '').trim().replace(/^\/+/, '');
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
 * Never throws; returns `null` cleanly if offline or file is unavailable.
 */
export function loadGlbTemplate(relativePath: string): Promise<THREE.Group | null> {
  const normPath = normalizeModelPath(relativePath);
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
export function preloadGlbTemplates(relativePaths: string[]): void {
  for (const path of relativePaths) {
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
// 2. SAFE INSTANCE CLONING, PIVOT EXTRACTION & MATERIAL CALIBRATION
// ============================================================================

function resolveCanonicalSlotName(rawName: string | undefined): string | null {
  const lower = (rawName || '').trim().toLowerCase();
  if (!lower) return null;
  // Handle Blender duplicate suffix like `mat_metal_primary.001`
  const base = lower.replace(/\.\d+$/, '');
  for (const slot of Object.values(GLB_MATERIAL_SLOTS)) {
    if (base === slot || base.startsWith(`${slot}_`)) {
      return slot;
    }
  }
  return null;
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

  const envIntensity = options?.envMapIntensity ?? 1.1;
  std.envMapIntensity = envIntensity;

  if (slot === GLB_MATERIAL_SLOTS.GLASS) {
    std.transparent = true;
    std.opacity = Math.min(std.opacity || 0.36, 0.44);
    std.roughness = Math.min(std.roughness || 0.06, 0.12);
    std.metalness = Math.min(std.metalness || 0.1, 0.15);
    std.depthWrite = false;
    std.userData.__preserveGlass = true;
  } else if (slot === GLB_MATERIAL_SLOTS.EMISSIVE) {
    std.userData.__preserveGlow = true;
    std.toneMapped = false;
    if (!std.emissive || std.emissive.getHex() === 0x000000) {
      std.emissive = std.color ? std.color.clone() : new THREE.Color(0x38bdf8);
    }
    std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 1.85);
  } else if (slot === GLB_MATERIAL_SLOTS.POLYMER) {
    std.metalness = Math.min(std.metalness ?? 0.08, 0.14);
    std.roughness = Math.max(std.roughness ?? 0.74, 0.65);
  } else if (
    options?.applyGunmetalPbr &&
    (slot === GLB_MATERIAL_SLOTS.METAL_PRIMARY || slot === GLB_MATERIAL_SLOTS.METAL_DARK)
  ) {
    applyPBRTextureSetToMaterial(std, 'gunmetal_brushed', 2, 2, 0.42, {
      isMobile: options.isMobile,
      applyAlbedo: false,
      envMapIntensity: envIntensity * 1.1,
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
 * PBR calibration, and an extracted named-pivot dictionary (`pivots`).
 */
export async function instantiateGlb(
  relativePath: string,
  options?: GlbInstantiateOptions
): Promise<GlbInstanceResult | null> {
  const template = await loadGlbTemplate(relativePath);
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
        // Also index stripped Blender `.001` suffix cleanly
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
// 3. CANONICAL SKIN & COUTURE APPLIERS (SECTION 2 MATERIAL SLOT CONTRACT)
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

      // Protect glass lenses from ever turning opaque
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
        std.roughness = palette.roughness ?? 0.26;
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
        std.roughness = 0.36;
        if (typeof palette.envMapIntensity === 'number') {
          std.envMapIntensity = palette.envMapIntensity;
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.ACCENT) {
        std.color.setHex(palette.accentHex);
        std.metalness = 0.92;
        std.roughness = 0.18;
        if (typeof palette.envMapIntensity === 'number') {
          std.envMapIntensity = palette.envMapIntensity * 1.1;
        }
        std.needsUpdate = true;
      } else if (slot === GLB_MATERIAL_SLOTS.POLYMER) {
        // Keep grips/stocks matte tactical polymer
        std.metalness = Math.min(std.metalness, 0.1);
        std.roughness = Math.max(std.roughness, 0.72);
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
// 4. PROGRESSIVE ZERO-WHITE-SCREEN HOT-SWAP (`mountGlbSwap`)
// ============================================================================

/**
 * Keeps `fallbackGroup` visible immediately at t=0ms, streams the `.glb` in the
 * background, and hot-swaps the photorealistic mesh into `parentGroup` once ready.
 * Safe against React StrictMode unmount races via `cancel()` and `AbortSignal`.
 */
export function mountGlbSwap(
  parentGroup: THREE.Object3D,
  fallbackGroup: THREE.Object3D | null,
  relativePath: string,
  onMounted?: (instance: GlbInstanceResult) => void,
  options?: GlbSwapOptions
): GlbSwapHandle {
  let cancelled = false;
  let mountedInstance: GlbInstanceResult | null = null;

  const isAborted = () => cancelled || Boolean(options?.signal?.aborted);

  const onAbort = () => {
    cancelled = true;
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

  if (!isAborted()) {
    void instantiateGlb(relativePath, options).then((instance) => {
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
    });
  }

  return {
    get mounted() {
      return mountedInstance !== null;
    },
    cancel: () => {
      cancelled = true;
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
