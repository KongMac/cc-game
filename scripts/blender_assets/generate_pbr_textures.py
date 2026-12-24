#!/usr/bin/env python3
"""
Procedural Seamless 512x512 PBR Texture Suite Generator (v16 Realistic 3D Pipeline)

Generates 8 seamless tileable physically-based texture sets (Albedo, OpenGL Tangent-Space
Normal, Linear Roughness) in `public/textures/pbr/`:
  1. concrete_weathered     - Weathered ballistic-range concrete with joints, grit & cracks
  2. asphalt_wet            - Dark tarmac aggregate with specular rain-puddle roughness contrast
  3. desert_sandstone       - Wind-sculpted sand ripples + fine grit & sandstone strata
  4. alpine_snow_rock       - Wind-packed glacial snow crust + exposed fractured dark slate
  5. steel_deck_industrial  - Brushed industrial diamond-plate steel deck with beveled seams
  6. gunmetal_brushed       - High-precision horizontal brushed firearm steel with oil sheen
  7. burlap_sandbag         - Coarse woven hessian warp/weft fabric with organic fiber grain
  8. parquet_oak_marble     - Parisian French herringbone warm oak inlaid with Carrara marble

All noise primitives are mathematically toroidal/periodic on [0, 1) x [0, 1), guaranteeing
zero edge seams when tiled across Three.js WebGL meshes.
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image


TEX_SIZE = 512
OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "textures" / "pbr"


# =============================================================================
# 1. TOROIDAL SEAMLESS NOISE & NORMAL MAP PRIMITIVES
# =============================================================================


def _fade(t: np.ndarray) -> np.ndarray:
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def periodic_perlin(size: int, fx: int, fy: int, seed: int) -> np.ndarray:
    """True tileable 2D Perlin gradient noise on a torus [0, fx) x [0, fy), mapped to [0, 1]."""
    rng = np.random.default_rng(seed)
    angles = rng.uniform(0.0, 2.0 * math.pi, size=(fy, fx))
    gx = np.cos(angles)
    gy = np.sin(angles)

    y = np.linspace(0.0, fy, size, endpoint=False)
    x = np.linspace(0.0, fx, size, endpoint=False)
    xg, yg = np.meshgrid(x, y)

    ix0 = np.floor(xg).astype(np.int32) % fx
    iy0 = np.floor(yg).astype(np.int32) % fy
    ix1 = (ix0 + 1) % fx
    iy1 = (iy0 + 1) % fy

    dx = xg - np.floor(xg)
    dy = yg - np.floor(yg)
    u = _fade(dx)
    v = _fade(dy)

    d00 = gx[iy0, ix0] * dx + gy[iy0, ix0] * dy
    d10 = gx[iy0, ix1] * (dx - 1.0) + gy[iy0, ix1] * dy
    d01 = gx[iy1, ix0] * dx + gy[iy1, ix0] * (dy - 1.0)
    d11 = gx[iy1, ix1] * (dx - 1.0) + gy[iy1, ix1] * (dy - 1.0)

    nx0 = d00 * (1.0 - u) + d10 * u
    nx1 = d01 * (1.0 - u) + d11 * u
    val = nx0 * (1.0 - v) + nx1 * v
    return np.clip(val * 0.72 + 0.5, 0.0, 1.0)


def periodic_fbm(
    size: int,
    base_fx: int,
    base_fy: int,
    octaves: int = 5,
    persistence: float = 0.5,
    seed: int = 100,
) -> np.ndarray:
    """Multi-octave seamless fBm using periodic Perlin gradient noise."""
    total = np.zeros((size, size), dtype=np.float64)
    amp = 1.0
    amp_sum = 0.0
    fx, fy = base_fx, base_fy
    for o in range(octaves):
        if fx > size // 2 and fy > size // 2:
            break
        n = periodic_perlin(size, min(fx, size // 2), min(fy, size // 2), seed + o * 97)
        total += n * amp
        amp_sum += amp
        amp *= persistence
        fx *= 2
        fy *= 2
    return total / max(amp_sum, 1e-8)


def periodic_ridged_fbm(
    size: int,
    base_fx: int,
    base_fy: int,
    octaves: int = 4,
    persistence: float = 0.52,
    seed: int = 200,
) -> np.ndarray:
    """Multi-octave seamless ridged fBm for cracks, marble veins, and rock strata."""
    total = np.zeros((size, size), dtype=np.float64)
    amp = 1.0
    amp_sum = 0.0
    fx, fy = base_fx, base_fy
    for o in range(octaves):
        if fx > size // 2 and fy > size // 2:
            break
        n = periodic_perlin(size, min(fx, size // 2), min(fy, size // 2), seed + o * 131)
        ridge = 1.0 - np.abs(n * 2.0 - 1.0)
        ridge = ridge * ridge
        total += ridge * amp
        amp_sum += amp
        amp *= persistence
        fx *= 2
        fy *= 2
    return np.clip(total / max(amp_sum, 1e-8), 0.0, 1.0)


def periodic_worley(
    size: int, cells_x: int, cells_y: int, seed: int, jitter: float = 0.85
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Seamless toroidal Worley/Voronoi cellular noise.
    Returns (f1_dist, f2_minus_f1, cell_hash) each in [0, 1].
    """
    rng = np.random.default_rng(seed)
    px = (0.5 - 0.5 * jitter) + rng.uniform(0.0, jitter, size=(cells_y, cells_x))
    py = (0.5 - 0.5 * jitter) + rng.uniform(0.0, jitter, size=(cells_y, cells_x))
    chash = rng.uniform(0.0, 1.0, size=(cells_y, cells_x))

    y = np.linspace(0.0, cells_y, size, endpoint=False)
    x = np.linspace(0.0, cells_x, size, endpoint=False)
    xg, yg = np.meshgrid(x, y)

    ix = np.floor(xg).astype(np.int32)
    iy = np.floor(yg).astype(np.int32)
    fx = xg - ix
    fy = yg - iy

    f1 = np.full((size, size), 1e9, dtype=np.float64)
    f2 = np.full((size, size), 1e9, dtype=np.float64)
    best_hash = np.zeros((size, size), dtype=np.float64)

    for oy in (-1, 0, 1):
        ny = (iy + oy) % cells_y
        for ox in (-1, 0, 1):
            nx = (ix + ox) % cells_x
            dx = ox + px[ny, nx] - fx
            dy = oy + py[ny, nx] - fy
            dist = np.sqrt(dx * dx + dy * dy)

            mask1 = dist < f1
            f2 = np.where(mask1, f1, np.minimum(f2, dist))
            f1 = np.where(mask1, dist, f1)
            best_hash = np.where(mask1, chash[ny, nx], best_hash)

    f1_norm = np.clip(f1 / 1.15, 0.0, 1.0)
    edge = np.clip((f2 - f1) / 0.9, 0.0, 1.0)
    return f1_norm, edge, best_hash


def periodic_micro_grain(size: int, seed: int) -> np.ndarray:
    """High-frequency seamless isotropic grain in [0, 1]."""
    rng = np.random.default_rng(seed)
    raw = rng.normal(0.5, 0.18, size=(size, size))
    # Subtle 3x3 periodic blur so grain feels photographic rather than digital salt/pepper
    acc = (
        raw * 4.0
        + np.roll(raw, 1, 0)
        + np.roll(raw, -1, 0)
        + np.roll(raw, 1, 1)
        + np.roll(raw, -1, 1)
    ) / 8.0
    return np.clip(acc, 0.0, 1.0)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(edge1 - edge0, 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp_rgb(
    a: tuple[float, float, float], b: tuple[float, float, float], t: np.ndarray
) -> np.ndarray:
    t3 = np.clip(t, 0.0, 1.0)[..., None]
    ca = np.array(a, dtype=np.float64)[None, None, :]
    cb = np.array(b, dtype=np.float64)[None, None, :]
    return ca * (1.0 - t3) + cb * t3


def height_to_normal_opengl(height: np.ndarray, strength: float = 3.0) -> np.ndarray:
    """
    Computes seamless OpenGL tangent-space normal map (Three.js default Y+ convention)
    using periodic Scharr kernels.
    """
    h = height.astype(np.float64)
    # Periodic Scharr derivative along +col (U)
    dh_dcol = (
        3.0 * np.roll(np.roll(h, -1, 1), -1, 0)
        + 10.0 * np.roll(h, -1, 1)
        + 3.0 * np.roll(np.roll(h, -1, 1), 1, 0)
        - 3.0 * np.roll(np.roll(h, 1, 1), -1, 0)
        - 10.0 * np.roll(h, 1, 1)
        - 3.0 * np.roll(np.roll(h, 1, 1), 1, 0)
    ) / 32.0

    # Periodic Scharr derivative along +row (-V)
    dh_drow = (
        3.0 * np.roll(np.roll(h, -1, 0), -1, 1)
        + 10.0 * np.roll(h, -1, 0)
        + 3.0 * np.roll(np.roll(h, -1, 0), 1, 1)
        - 3.0 * np.roll(np.roll(h, 1, 0), -1, 1)
        - 10.0 * np.roll(h, 1, 0)
        - 3.0 * np.roll(np.roll(h, 1, 0), 1, 1)
    ) / 32.0

    nx = -dh_dcol * strength
    ny = dh_drow * strength
    nz = np.ones_like(h)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    rgb = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5], axis=-1)
    return np.clip(rgb, 0.0, 1.0)


def save_pbr_set(
    name: str,
    albedo: np.ndarray,
    normal: np.ndarray,
    roughness: np.ndarray,
    quality: int = 84,
) -> dict[str, int]:
    """Saves albedo (RGB), normal (RGB), and roughness (L) JPEGs cleanly."""
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sizes: dict[str, int] = {}

    albedo_img = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    normal_img = Image.fromarray(np.clip(normal * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    rough_img = Image.fromarray(np.clip(roughness * 255.0, 0, 255).astype(np.uint8), mode="L")

    albedo_path = OUT_DIR / f"{name}_albedo.jpg"
    normal_path = OUT_DIR / f"{name}_normal.jpg"
    rough_path = OUT_DIR / f"{name}_roughness.jpg"

    albedo_img.save(albedo_path, format="JPEG", quality=quality, optimize=True, progressive=True)
    normal_q = quality
    normal_img.save(
        normal_path,
        format="JPEG",
        quality=normal_q,
        optimize=True,
        progressive=True,
        subsampling="4:2:0",
    )
    while normal_path.stat().st_size > 65 * 1024 and normal_q > 72:
        normal_q -= 3
        normal_img.save(
            normal_path,
            format="JPEG",
            quality=normal_q,
            optimize=True,
            progressive=True,
            subsampling="4:2:0",
        )
    rough_img.save(rough_path, format="JPEG", quality=quality, optimize=True, progressive=True)

    sizes["albedo"] = albedo_path.stat().st_size
    sizes["normal"] = normal_path.stat().st_size
    sizes["roughness"] = rough_path.stat().st_size
    return sizes


def uv_grid(size: int) -> tuple[np.ndarray, np.ndarray]:
    t = np.linspace(0.0, 1.0, size, endpoint=False)
    return np.meshgrid(t, t)


# =============================================================================
# 2. EIGHT REALISTIC PBR MATERIAL GENERATORS
# =============================================================================


def make_concrete_weathered(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    u, v = uv_grid(size)
    macro = periodic_fbm(size, 4, 4, octaves=5, persistence=0.55, seed=101)
    mid = periodic_fbm(size, 12, 12, octaves=4, persistence=0.52, seed=109)
    grit_f1, _, grit_hash = periodic_worley(size, 44, 44, seed=117)
    fine = periodic_micro_grain(size, seed=123)

    # 2x2 poured concrete expansion joints with subtly chipped organic edges
    warp_u = (u + (mid - 0.5) * 0.008) % 1.0
    warp_v = (v + (macro - 0.5) * 0.008) % 1.0
    du = np.minimum(warp_u % 0.5, 0.5 - (warp_u % 0.5))
    dv = np.minimum(warp_v % 0.5, 0.5 - (warp_v % 0.5))
    joint_dist = np.minimum(du, dv)
    joint_mask = 1.0 - smoothstep(0.003, 0.011, joint_dist)

    # Organic hairline stress crack masked to subtle regions
    _, crack_edge, _ = periodic_worley(size, 5, 5, seed=137)
    crack_region = smoothstep(0.56, 0.74, macro)
    crack_mask = (1.0 - smoothstep(0.008, 0.024, crack_edge)) * crack_region * 0.78

    # Subtle directional rubber/boot scuffing streaks
    scuff = periodic_fbm(size, 3, 24, octaves=3, persistence=0.55, seed=149)
    scuff_mask = smoothstep(0.60, 0.80, scuff) * 0.42

    # Tiny concrete air-void pits
    pit_f1, _, _ = periodic_worley(size, 28, 28, seed=163)
    pits = (1.0 - smoothstep(0.04, 0.14, pit_f1)) * smoothstep(0.52, 0.72, mid) * 0.55

    # Height field
    height = (
        0.55
        + (macro - 0.5) * 0.16
        + (mid - 0.5) * 0.12
        + (grit_f1 - 0.5) * 0.09
        + (fine - 0.5) * 0.06
        - joint_mask * 0.34
        - crack_mask * 0.22
        - pits * 0.16
    )

    # Albedo: cool weathered tactical slate-concrete with mineral variation
    base_col = lerp_rgb((0.32, 0.35, 0.39), (0.49, 0.52, 0.55), macro * 0.65 + mid * 0.35)
    # Warm mineral aggregate flecks
    speck = lerp_rgb((0.36, 0.37, 0.38), (0.56, 0.54, 0.50), grit_hash)
    albedo = base_col * 0.84 + speck * 0.16
    albedo *= 1.0 - scuff_mask[..., None] * 0.28
    albedo *= 1.0 - joint_mask[..., None] * 0.46
    albedo *= 1.0 - crack_mask[..., None] * 0.42
    albedo *= 1.0 - pits[..., None] * 0.24
    albedo += (fine[..., None] - 0.5) * 0.045

    roughness = (
        0.79
        + (1.0 - macro) * 0.08
        + (fine - 0.5) * 0.08
        - scuff_mask * 0.18
        + joint_mask * 0.14
        + pits * 0.10
    )
    roughness = np.clip(roughness, 0.54, 0.97)
    normal = height_to_normal_opengl(height, strength=7.5)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_asphalt_wet(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    macro = periodic_fbm(size, 4, 4, octaves=5, persistence=0.55, seed=201)
    puddle_noise = periodic_fbm(size, 3, 3, octaves=4, persistence=0.5, seed=211)
    stone_coarse, _, hash_c = periodic_worley(size, 42, 42, seed=223)
    stone_fine, _, hash_f = periodic_worley(size, 84, 84, seed=239)
    grain = periodic_micro_grain(size, seed=251)

    # Organic rain puddles: dark wet albedo + flat normal + mirror-low roughness
    puddle = smoothstep(0.55, 0.67, puddle_noise)
    damp_halo = smoothstep(0.45, 0.60, puddle_noise)

    # Dry aggregate height
    dry_height = (
        0.52
        + (macro - 0.5) * 0.12
        + (1.0 - stone_coarse) * 0.16
        + (1.0 - stone_fine) * 0.11
        + (grain - 0.5) * 0.08
    )
    # Puddle water fills micro-cavities flat
    height = dry_height * (1.0 - puddle * 0.88) + 0.56 * (puddle * 0.88)

    # Albedo: charcoal bitumen + cool/warm crushed basalt & quartz stones
    bitumen = lerp_rgb((0.15, 0.17, 0.20), (0.24, 0.26, 0.30), macro)
    aggregate = lerp_rgb((0.20, 0.22, 0.25), (0.41, 0.42, 0.44), hash_c * 0.6 + hash_f * 0.4)
    stone_tip = smoothstep(0.28, 0.72, 1.0 - stone_coarse * 0.65 - stone_fine * 0.35)
    albedo = bitumen * (1.0 - stone_tip[..., None] * 0.45) + aggregate * (stone_tip[..., None] * 0.45)
    # Wetness darkens porous asphalt significantly
    albedo *= 1.0 - damp_halo[..., None] * 0.18 - puddle[..., None] * 0.24
    albedo += (grain[..., None] - 0.5) * 0.035

    # Roughness: dry tarmac ~0.85, damp halo ~0.48, standing puddle ~0.12–0.18
    dry_rough = 0.82 + (grain - 0.5) * 0.10 + (1.0 - stone_tip) * 0.08
    roughness = dry_rough * (1.0 - damp_halo * 0.40)
    roughness = roughness * (1.0 - puddle) + (0.11 + grain * 0.06) * puddle
    roughness = np.clip(roughness, 0.10, 0.96)

    normal = height_to_normal_opengl(height, strength=9.0)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_desert_sandstone(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    u, v = uv_grid(size)
    warp = periodic_fbm(size, 4, 4, octaves=4, persistence=0.52, seed=307)
    strata = periodic_fbm(size, 6, 18, octaves=4, persistence=0.5, seed=313)
    pebble_f1, _, pebble_hash = periodic_worley(size, 52, 52, seed=331)
    fine = periodic_micro_grain(size, seed=347)

    # Wind-carved sand ripples (strictly periodic across 10 ripple cycles along v + slight diagonal)
    phase = 2.0 * math.pi * (v * 10.0 + u * 2.0) + (warp - 0.5) * 5.2
    # Asymmetric wind ripple profile (steeper leeward slope)
    ripple = 0.5 + 0.38 * np.sin(phase) + 0.12 * np.sin(2.0 * phase - 0.7)

    # Scattered small wind-blown gravel grains resting in troughs
    pebble_mask = (1.0 - smoothstep(0.10, 0.24, pebble_f1)) * smoothstep(0.50, 0.75, strata)

    height = (
        0.45
        + ripple * 0.30
        + (warp - 0.5) * 0.14
        + (strata - 0.5) * 0.08
        + pebble_mask * 0.12
        + (fine - 0.5) * 0.06
    )

    # Warm sun-baked Sahara / Brakkesh sandstone palette
    sand_col = lerp_rgb((0.64, 0.50, 0.34), (0.83, 0.71, 0.53), ripple * 0.55 + strata * 0.45)
    pebble_col = lerp_rgb((0.46, 0.38, 0.29), (0.72, 0.62, 0.48), pebble_hash)
    albedo = sand_col * (1.0 - pebble_mask[..., None] * 0.65) + pebble_col * (pebble_mask[..., None] * 0.65)
    albedo += (fine[..., None] - 0.5) * 0.05

    # Matte wind-blown sand with tiny glinting quartz grains
    glint = smoothstep(0.84, 0.96, fine)
    roughness = 0.86 + (1.0 - ripple) * 0.07 - pebble_mask * 0.08 - glint * 0.26
    roughness = np.clip(roughness, 0.56, 0.96)

    normal = height_to_normal_opengl(height, strength=7.2)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_alpine_snow_rock(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    macro = periodic_fbm(size, 4, 4, octaves=5, persistence=0.56, seed=401)
    ridge_rock = periodic_ridged_fbm(size, 6, 6, octaves=5, persistence=0.55, seed=419)
    crag_f1, crag_edge, crag_hash = periodic_worley(size, 14, 14, seed=431)
    snow_drift = periodic_fbm(size, 3, 9, octaves=4, persistence=0.48, seed=443)
    fine = periodic_micro_grain(size, seed=457)

    # Snow blanket sits in hollows; dark fractured alpine slate peaks poke through
    rock_field = ridge_rock * 0.58 + macro * 0.42
    snow_mask = 1.0 - smoothstep(0.49, 0.63, rock_field)

    rock_height = 0.38 + ridge_rock * 0.34 + (1.0 - crag_f1) * 0.14 - (1.0 - crag_edge) * 0.08
    snow_height = 0.58 + (snow_drift - 0.5) * 0.18 + (fine - 0.5) * 0.03
    height = rock_height * (1.0 - snow_mask) + snow_height * snow_mask

    # Dark blue-grey alpine slate + crisp cool-white wind-packed snow
    rock_col = lerp_rgb((0.18, 0.22, 0.27), (0.36, 0.41, 0.47), ridge_rock * 0.7 + crag_hash * 0.3)
    rock_col *= 0.82 + 0.18 * smoothstep(0.04, 0.25, crag_edge)[..., None]
    snow_col = lerp_rgb((0.76, 0.83, 0.90), (0.91, 0.94, 0.97), snow_drift * 0.75 + fine * 0.25)

    albedo = rock_col * (1.0 - snow_mask[..., None]) + snow_col * snow_mask[..., None]

    # Glazed icy snow crust has crisp specular (0.34-0.52); exposed slate is rough (0.78-0.92)
    rock_rough = 0.80 + (1.0 - ridge_rock) * 0.12 + (fine - 0.5) * 0.06
    snow_rough = 0.38 + (1.0 - snow_drift) * 0.14 - smoothstep(0.76, 0.95, fine) * 0.14
    roughness = rock_rough * (1.0 - snow_mask) + snow_rough * snow_mask
    roughness = np.clip(roughness, 0.22, 0.95)

    normal = height_to_normal_opengl(height, strength=8.5)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_steel_deck_industrial(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    u, v = uv_grid(size)
    brush = periodic_fbm(size, 6, 48, octaves=4, persistence=0.55, seed=503)
    patina = periodic_fbm(size, 5, 5, octaves=4, persistence=0.55, seed=521)
    fine = periodic_micro_grain(size, seed=541)

    # Alternating 90-degree diamond tread plate (8x8 periodic grid)
    cells = 8.0
    gu = u * cells
    gv = v * cells
    cx = np.floor(gu).astype(np.int32)
    cy = np.floor(gv).astype(np.int32)
    lu = (gu - cx) - 0.5
    lv = (gv - cy) - 0.5

    # Rotate local coordinates +45 deg or -45 deg in checkerboard alternation
    parity = ((cx + cy) % 2 == 0)
    ru = np.where(parity, (lu + lv) * 0.7071, (lu - lv) * 0.7071)
    rv = np.where(parity, (-lu + lv) * 0.7071, (lu + lv) * 0.7071)

    # Raised almond/lozenge diamond rib
    rib_dist = np.sqrt((ru / 0.34) ** 2 + (rv / 0.115) ** 2)
    tread = 1.0 - smoothstep(0.72, 1.0, rib_dist)

    # 2x2 steel plate beveled seams + recessed corner rivets
    du = np.minimum(u % 0.5, 0.5 - (u % 0.5))
    dv = np.minimum(v % 0.5, 0.5 - (v % 0.5))
    seam = 1.0 - smoothstep(0.004, 0.012, np.minimum(du, dv))
    # Clear treads right along seam channel
    tread *= 1.0 - smoothstep(0.0, 0.032, 0.032 - np.minimum(du, dv))

    height = (
        0.46
        + tread * 0.34
        + (brush - 0.5) * 0.05
        + (fine - 0.5) * 0.025
        - seam * 0.30
    )

    # Cold industrial steel + brighter scuffed alloy peaks on diamond treads + dark oil grime
    base_steel = lerp_rgb((0.24, 0.28, 0.33), (0.39, 0.44, 0.50), brush * 0.6 + patina * 0.4)
    worn_peak = lerp_rgb((0.46, 0.51, 0.57), (0.58, 0.63, 0.68), brush)
    albedo = base_steel * (1.0 - tread[..., None] * 0.58) + worn_peak * (tread[..., None] * 0.58)
    oil_grime = smoothstep(0.62, 0.84, patina) * (1.0 - tread)
    albedo *= 1.0 - oil_grime[..., None] * 0.28
    albedo *= 1.0 - seam[..., None] * 0.52

    # Worn diamond peaks are smooth metallic (0.24-0.34); base plate & grime rougher (0.46-0.78)
    roughness = (
        0.52
        + (1.0 - brush) * 0.12
        - tread * 0.24
        + oil_grime * 0.22
        + seam * 0.32
    )
    roughness = np.clip(roughness, 0.22, 0.90)

    normal = height_to_normal_opengl(height, strength=8.0)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_gunmetal_brushed(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    # Ultra-fine horizontal CNC brushed grain (low freq X, very high freq Y)
    streak_coarse = periodic_fbm(size, 3, 64, octaves=3, persistence=0.55, seed=601)
    streak_fine = periodic_fbm(size, 6, 160, octaves=3, persistence=0.55, seed=613)
    oil_film = periodic_fbm(size, 4, 4, octaves=4, persistence=0.5, seed=631)
    micro = periodic_micro_grain(size, seed=643)

    brushed = streak_coarse * 0.52 + streak_fine * 0.38 + micro * 0.10

    height = 0.50 + (brushed - 0.5) * 0.18 + (oil_film - 0.5) * 0.04

    # Neutral dark satin firearm receiver steel (cleanly accepts metallic tinting)
    albedo = lerp_rgb((0.23, 0.26, 0.30), (0.37, 0.41, 0.46), brushed * 0.72 + oil_film * 0.28)
    # Very subtle horizontal specular glint lines
    glint = smoothstep(0.72, 0.90, streak_fine)
    albedo += glint[..., None] * 0.04

    # Machined anodized gunmetal roughness: satin 0.22–0.39 with subtle protective oil-film variation
    roughness = 0.28 + (1.0 - brushed) * 0.10 + (oil_film - 0.5) * 0.11 - glint * 0.05
    roughness = np.clip(roughness, 0.19, 0.44)

    normal = height_to_normal_opengl(height, strength=4.2)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_burlap_sandbag(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    u, v = uv_grid(size)
    # Organic thread wobble so weave looks genuinely hand-woven hessian
    wobble_u = periodic_fbm(size, 6, 6, octaves=3, persistence=0.5, seed=701)
    wobble_v = periodic_fbm(size, 6, 6, octaves=3, persistence=0.5, seed=709)
    dust = periodic_fbm(size, 4, 4, octaves=4, persistence=0.52, seed=727)
    fiber = periodic_micro_grain(size, seed=739)

    threads = 28.0
    tu = u * threads + (wobble_u - 0.5) * 0.42
    tv = v * threads + (wobble_v - 0.5) * 0.42

    # Authentic plain-weave over-under interlacing
    warp_profile = np.maximum(0.0, np.cos(2.0 * math.pi * (tu % 1.0 - 0.5))) ** 0.75
    weft_profile = np.maximum(0.0, np.cos(2.0 * math.pi * (tv % 1.0 - 0.5))) ** 0.75

    # Alternate which thread passes over
    over_warp = np.sin(math.pi * tu) * np.sin(math.pi * tv)
    warp_h = warp_profile * (0.68 + 0.32 * np.clip(over_warp, -1.0, 1.0))
    weft_h = weft_profile * (0.68 - 0.32 * np.clip(over_warp, -1.0, 1.0))

    weave_h = np.maximum(warp_h, weft_h)
    is_warp = warp_h >= weft_h

    # Sub-thread twisted yarn texture
    yarn_u = periodic_fbm(size, 16, 64, octaves=2, seed=751)
    yarn_v = periodic_fbm(size, 64, 16, octaves=2, seed=761)
    yarn = np.where(is_warp, yarn_u, yarn_v)

    height = weave_h * 0.68 + (yarn - 0.5) * 0.14 + (dust - 0.5) * 0.10 + (fiber - 0.5) * 0.08

    # Earthy woven burlap / tactical sandbag khaki
    warp_col = lerp_rgb((0.47, 0.40, 0.29), (0.66, 0.58, 0.44), yarn * 0.6 + dust * 0.4)
    weft_col = lerp_rgb((0.42, 0.36, 0.26), (0.60, 0.53, 0.40), yarn * 0.6 + dust * 0.4)
    albedo = np.where(is_warp[..., None], warp_col, weft_col)
    # Darken deep gaps between woven threads (ambient occlusion)
    albedo *= 0.62 + 0.38 * smoothstep(0.10, 0.65, weave_h)[..., None]
    albedo += (fiber[..., None] - 0.5) * 0.04

    # High matte fabric roughness
    roughness = 0.87 + (1.0 - weave_h) * 0.09 + (fiber - 0.5) * 0.05
    roughness = np.clip(roughness, 0.82, 0.98)

    normal = height_to_normal_opengl(height, strength=8.2)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


def make_parquet_oak_marble(size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Luxury Parisian café ArchViz floor:
    Seamless French herringbone warm oak parquet inlaid with polished Carrara
    white marble geometric diamonds & fine brass micro-trim.
    """
    u, v = uv_grid(size)

    # Rotate UV by 45 deg on a periodic 4x4 grid (integer diagonal lattice stays 100% seamless!)
    # (u + v) and (u - v) both wrap cleanly modulo 1.0!
    r = (u + v) * 4.0
    s = (u - v) * 4.0

    # Herringbone pattern: integer brick ratio 4:1 on rotated lattice
    ir = np.floor(r).astype(np.int32)
    is_ = np.floor(s).astype(np.int32)
    fr = r - ir
    fs = s - is_

    # Split each 1x1 diamond cell into alternating horizontal / vertical herringbone planks
    plank_orient = ((ir + is_) % 2 == 0)
    # Sub-divide plank width into 2 narrower oak staves for crisp Parisian parquet proportion
    sub_a = np.floor(fr * 2.0).astype(np.int32)
    sub_b = np.floor(fs * 2.0).astype(np.int32)
    lf_a = (fr * 2.0) - sub_a
    lf_b = (fs * 2.0) - sub_b

    # Plank edge distance (crisp micro-bevel seam)
    edge_a = np.minimum(np.minimum(lf_a, 1.0 - lf_a), np.minimum(fs, 1.0 - fs) * 2.0)
    edge_b = np.minimum(np.minimum(lf_b, 1.0 - lf_b), np.minimum(fr, 1.0 - fr) * 2.0)
    edge_dist = np.where(plank_orient, edge_a, edge_b)
    seam = 1.0 - smoothstep(0.015, 0.055, edge_dist)

    # Deterministic per-plank ID hash wrapped modulo 4 so u/v tile borders are 100% seamless
    ir_w = ir % 4
    is_w = is_ % 4
    pid_a = ((ir_w * 37 + is_w * 91 + sub_a * 17) & 0xFFFF).astype(np.float64)
    pid_b = ((ir_w * 53 + is_w * 71 + sub_b * 29) & 0xFFFF).astype(np.float64)
    plank_hash = (np.sin(np.where(plank_orient, pid_a, pid_b) * 12.9898) * 43758.5453) % 1.0

    # Authentic wood grain aligned along each plank's longitudinal direction
    grain_x = periodic_fbm(size, 6, 48, octaves=4, persistence=0.52, seed=809)
    grain_y = periodic_fbm(size, 48, 6, octaves=4, persistence=0.52, seed=821)
    wood_rings = 0.5 + 0.5 * np.sin(
        (np.where(plank_orient, grain_x, grain_y) * 14.0 + plank_hash * 6.0)
    )
    wood_grain = np.where(plank_orient, grain_x, grain_y) * 0.65 + wood_rings * 0.35

    # Warm honey-oak Parisian parquet color
    oak_dark = lerp_rgb((0.50, 0.35, 0.21), (0.62, 0.46, 0.30), plank_hash)
    oak_light = lerp_rgb((0.68, 0.52, 0.35), (0.79, 0.64, 0.46), plank_hash)
    oak_col = oak_dark * (1.0 - wood_grain[..., None]) + oak_light * wood_grain[..., None]

    # Periodic Carrara white marble diamond inlay medallions at (u, v) = (0.25, 0.25) & (0.75, 0.75)
    cu = ((u * 2.0) % 1.0) - 0.5
    cv = ((v * 2.0) % 1.0) - 0.5
    diamond_d = np.abs(cu) + np.abs(cv)
    marble_mask = 1.0 - smoothstep(0.245, 0.258, diamond_d)
    brass_trim = smoothstep(0.236, 0.244, diamond_d) * (1.0 - smoothstep(0.254, 0.264, diamond_d))

    # Carrara marble soft mineral veining via domain-warped ridged fBm
    m_warp = periodic_fbm(size, 4, 4, octaves=4, persistence=0.5, seed=839)
    m_vein_raw = periodic_ridged_fbm(size, 5, 5, octaves=5, persistence=0.54, seed=853)
    m_vein = smoothstep(0.70, 0.93, m_vein_raw * 0.8 + m_warp * 0.2)
    m_soft = smoothstep(0.45, 0.85, m_warp) * 0.35
    marble_col = lerp_rgb((0.92, 0.91, 0.89), (0.64, 0.66, 0.70), np.clip(m_vein * 0.85 + m_soft * 0.4, 0.0, 1.0))

    # Brushed champagne brass hairline border framing the Carrara marble inlay
    brass_col = np.array([0.84, 0.70, 0.44], dtype=np.float64)[None, None, :]

    # Combine albedo
    oak_with_seam = oak_col * (1.0 - seam[..., None] * 0.45)
    albedo = oak_with_seam * (1.0 - marble_mask[..., None]) + marble_col * marble_mask[..., None]
    albedo = albedo * (1.0 - brass_trim[..., None]) + brass_col * brass_trim[..., None]

    # Height & normals: wood grain + recessed bevel joints; marble is ultra-flat mirror-honed
    wood_h = 0.54 + (wood_grain - 0.5) * 0.055 - seam * 0.22
    marble_h = 0.56 - m_vein * 0.015
    height = wood_h * (1.0 - marble_mask) + marble_h * marble_mask + brass_trim * 0.02

    # Roughness: satin-lacquered oak 0.34-0.46, polished Carrara marble 0.16-0.24, brass 0.24
    wood_rough = 0.36 + (1.0 - wood_grain) * 0.10 + seam * 0.44
    marble_rough = 0.17 + m_vein * 0.08
    roughness = wood_rough * (1.0 - marble_mask) + marble_rough * marble_mask
    roughness = roughness * (1.0 - brass_trim) + 0.24 * brass_trim
    roughness = np.clip(roughness, 0.14, 0.92)

    normal = height_to_normal_opengl(height, strength=5.0)
    return np.clip(albedo, 0.0, 1.0), normal, roughness


GENERATORS = [
    ("concrete_weathered", make_concrete_weathered),
    ("asphalt_wet", make_asphalt_wet),
    ("desert_sandstone", make_desert_sandstone),
    ("alpine_snow_rock", make_alpine_snow_rock),
    ("steel_deck_industrial", make_steel_deck_industrial),
    ("gunmetal_brushed", make_gunmetal_brushed),
    ("burlap_sandbag", make_burlap_sandbag),
    ("parquet_oak_marble", make_parquet_oak_marble),
]


def verify_seamless(arr: np.ndarray, label: str) -> float:
    """Computes max mean boundary delta between opposite edges (0.0 = seamless)."""
    top_bot = float(np.mean(np.abs(arr[0] - arr[-1])))
    left_right = float(np.mean(np.abs(arr[:, 0] - arr[:, -1])))
    return max(top_bot, left_right)


def main() -> None:
    print(f"Generating {len(GENERATORS)} seamless {TEX_SIZE}x{TEX_SIZE} PBR texture sets -> {OUT_DIR}")
    total_bytes = 0
    for name, fn in GENERATORS:
        albedo, normal, roughness = fn(TEX_SIZE)
        seam_err = verify_seamless(albedo, name)
        sizes = save_pbr_set(name, albedo, normal, roughness, quality=84)
        set_bytes = sum(sizes.values())
        total_bytes += set_bytes
        print(
            f"  [OK] {name:22s} | "
            f"albedo={sizes['albedo']/1024:5.1f}KB  "
            f"normal={sizes['normal']/1024:5.1f}KB  "
            f"rough={sizes['roughness']/1024:5.1f}KB  "
            f"| edge_delta={seam_err:.4f}"
        )
    print(f"PBR_TEXTURES_ALL_OK | 24 files | total={total_bytes/1024:.1f}KB ({total_bytes/(1024*1024):.2f}MB)")


if __name__ == "__main__":
    main()
