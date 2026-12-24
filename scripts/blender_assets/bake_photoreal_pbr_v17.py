#!/usr/bin/env python3
"""
v17 Photorealistic Megascans/UE5 PBR Texture & Equirectangular Skybox Baker

Converts the 12 generated photorealistic source images into mobile-safe, seamlessly
tileable production textures for Three.js WebGL2:
  - 3 Equirectangular Skybox Panoramas (1536x768, JPEG q=82, <=150KB each) in
    `public/textures/env/` with 360-degree cosine seam stitching, pole anti-pinch,
    and realistic dark ground hemisphere bounce for PMREM IBL.
  - 9 Seamless 512x512 PBR Texture Triplets (`_albedo`, `_normal`, `_roughness`,
    JPEG q=82) in `public/textures/pbr/` (preserving `parquet_oak_marble_*` intact
    for Starlight Café), using multi-scale band-pass height extraction + periodic
    Scharr OpenGL (Y+) normal generation + material-calibrated linear roughness maps.

Also saves a visual inspection contact sheet to `scratch/v17_pbr_contact_sheet.jpg`
(never committed to git) for quick quality verification.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


REPO_ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "021b429d-cb13-47cf-9dfc-2d10439811d7"
)
ENV_OUT_DIR = REPO_ROOT / "public" / "textures" / "env"
PBR_OUT_DIR = REPO_ROOT / "public" / "textures" / "pbr"
CONTACT_SHEET_PATH = REPO_ROOT / "scratch" / "v17_pbr_contact_sheet.jpg"

PBR_SIZE = 512
SKY_W = 1536
SKY_H = 768
JPEG_QUALITY = 82


SKY_SOURCES: list[tuple[str, str, float]] = [
    # (source filename, output filename, upper hemisphere height fraction)
    ("df_sky_zerodam_dawn_1798096481474.jpg", "sky_zerodam_dawn.jpg", 0.58),
    ("df_sky_desert_ops_1798096479785.jpg", "sky_desert_ops.jpg", 0.58),
    ("df_sky_night_storm_1798096580275.jpg", "sky_night_storm.jpg", 0.58),
]


@dataclass(frozen=True)
class PbrRecipe:
    src_name: str
    out_prefix: str
    seam_mode: str  # "organic" (9% overlap) | "architectural" (5% gentle wrap)
    normal_strength: float
    rough_min: float
    rough_max: float
    rough_mode: str  # calibration profile
    level_illum: float = 0.45  # low-freq illumination flattening factor


PBR_RECIPES: list[PbrRecipe] = [
    PbrRecipe(
        "df_tex_dam_concrete_1798096483098.jpg",
        "concrete_weathered",
        "architectural",
        normal_strength=4.6,
        rough_min=0.78,
        rough_max=0.96,
        rough_mode="concrete",
        level_illum=0.35,
    ),
    PbrRecipe(
        "df_tex_tarmac_asphalt_1798096544169.jpg",
        "asphalt_wet",
        "organic",
        normal_strength=5.4,
        rough_min=0.20,
        rough_max=0.90,
        rough_mode="wet_asphalt",
        level_illum=0.25,
    ),
    PbrRecipe(
        "df_tex_bunker_facade_1798096508758.jpg",
        "bunker_facade",
        "architectural",
        normal_strength=5.2,
        rough_min=0.18,
        rough_max=0.95,
        rough_mode="bunker",
        level_illum=0.22,
    ),
    PbrRecipe(
        "df_tex_corrugated_steel_1798096589226.jpg",
        "corrugated_steel",
        "architectural",
        normal_strength=5.6,
        rough_min=0.34,
        rough_max=0.86,
        rough_mode="painted_metal",
        level_illum=0.30,
    ),
    PbrRecipe(
        "df_tex_hesco_sandbag_1798096581556.jpg",
        "burlap_sandbag",
        "organic",
        normal_strength=5.8,
        rough_min=0.85,
        rough_max=0.97,
        rough_mode="matte_fabric",
        level_illum=0.40,
    ),
    PbrRecipe(
        "df_tex_gunmetal_wear_1798096601981.jpg",
        "gunmetal_brushed",
        "organic",
        normal_strength=3.6,
        rough_min=0.24,
        rough_max=0.46,
        rough_mode="brushed_metal",
        level_illum=0.45,
    ),
    PbrRecipe(
        "df_tex_alpine_rock_1798096586837.jpg",
        "alpine_snow_rock",
        "organic",
        normal_strength=6.0,
        rough_min=0.34,
        rough_max=0.93,
        rough_mode="snow_rock",
        level_illum=0.25,
    ),
    PbrRecipe(
        "df_tex_desert_sand_1798096650079.jpg",
        "desert_sandstone",
        "organic",
        normal_strength=5.0,
        rough_min=0.80,
        rough_max=0.96,
        rough_mode="sand",
        level_illum=0.40,
    ),
    PbrRecipe(
        "df_tex_steel_deck_1798096648038.jpg",
        "steel_deck_industrial",
        "architectural",
        normal_strength=5.4,
        rough_min=0.26,
        rough_max=0.78,
        rough_mode="steel_deck",
        level_illum=0.30,
    ),
]


# =============================================================================
# IMAGE PROCESSING UTILITIES (NUMPY + PIL)
# =============================================================================


def pil_gaussian_periodic(arr: np.ndarray, radius: float) -> np.ndarray:
    """Periodic Gaussian blur via wrap-padding so tile borders stay seamless."""
    pad = max(2, int(math.ceil(radius * 2.5)))
    if arr.ndim == 2:
        padded = np.pad(arr, ((pad, pad), (pad, pad)), mode="wrap")
        im = Image.fromarray(np.clip(padded * 255.0, 0, 255).astype(np.uint8), mode="L")
        blurred = np.asarray(im.filter(ImageFilter.GaussianBlur(radius=radius)), dtype=np.float32) / 255.0
        return blurred[pad:-pad, pad:-pad]
    padded = np.pad(arr, ((pad, pad), (pad, pad), (0, 0)), mode="wrap")
    im = Image.fromarray(np.clip(padded * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    blurred = np.asarray(im.filter(ImageFilter.GaussianBlur(radius=radius)), dtype=np.float32) / 255.0
    return blurred[pad:-pad, pad:-pad, :]


def luma(rgb: np.ndarray) -> np.ndarray:
    return (0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]).astype(np.float32)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(edge1 - edge0, 1e-6), 0.0, 1.0)
    return (t * t * (3.0 - 2.0 * t)).astype(np.float32)


def edge_delta(rgb: np.ndarray) -> tuple[float, float]:
    lr = float(np.mean(np.abs(rgb[:, 0, :] - rgb[:, -1, :])))
    tb = float(np.mean(np.abs(rgb[0, :, :] - rgb[-1, :, :])))
    return lr, tb


def cosine_seam_blend_x(arr: np.ndarray, target_w: int) -> np.ndarray:
    """
    Horizontally wraps an array of width (target_w + overlap) into target_w
    with mathematically exact C1 continuity at x=0 == x=target_w.
    """
    h, src_w, c = arr.shape
    overlap = src_w - target_w
    if overlap <= 0:
        return arr[:, :target_w, :]
    out = arr[:, :target_w, :].copy()
    tail = arr[:, target_w : target_w + overlap, :]
    t = np.linspace(0.0, 1.0, overlap, dtype=np.float32)
    alpha = (0.5 - 0.5 * np.cos(math.pi * t))[None, :, None]
    out[:, :overlap, :] = tail * (1.0 - alpha) + out[:, :overlap, :] * alpha
    return out


def cosine_seam_blend_y(arr: np.ndarray, target_h: int) -> np.ndarray:
    src_h, w, c = arr.shape
    overlap = src_h - target_h
    if overlap <= 0:
        return arr[:target_h, :, :]
    out = arr[:target_h, :, :].copy()
    tail = arr[target_h : target_h + overlap, :, :]
    t = np.linspace(0.0, 1.0, overlap, dtype=np.float32)
    alpha = (0.5 - 0.5 * np.cos(math.pi * t))[:, None, None]
    out[:overlap, :, :] = tail * (1.0 - alpha) + out[:overlap, :, :] * alpha
    return out


def height_to_normal_opengl(height: np.ndarray, strength: float) -> np.ndarray:
    """Periodic Scharr tangent-space normal map in Three.js OpenGL (Y+) convention."""
    h = height.astype(np.float32)
    dh_dcol = (
        3.0 * np.roll(np.roll(h, -1, 1), -1, 0)
        + 10.0 * np.roll(h, -1, 1)
        + 3.0 * np.roll(np.roll(h, -1, 1), 1, 0)
        - 3.0 * np.roll(np.roll(h, 1, 1), -1, 0)
        - 10.0 * np.roll(h, 1, 1)
        - 3.0 * np.roll(np.roll(h, 1, 1), 1, 0)
    ) / 32.0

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
    nz = np.ones_like(h, dtype=np.float32)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    return np.clip(np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5], axis=-1), 0.0, 1.0)


def save_jpeg_capped(
    img: Image.Image, out_path: Path, quality: int = JPEG_QUALITY, max_bytes: int | None = None
) -> int:
    q = quality
    img.save(out_path, format="JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")
    if max_bytes is not None:
        while out_path.stat().st_size > max_bytes and q > 66:
            q -= 3
            img.save(
                out_path, format="JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0"
            )
    return out_path.stat().st_size


# =============================================================================
# 1. EQUIRECTANGULAR SKYBOX PANORAMA BAKER (1536x768)
# =============================================================================


def bake_equirectangular_sky(src_path: Path, out_path: Path, upper_frac: float) -> tuple[int, float]:
    im = Image.open(src_path).convert("RGB")
    band_h = int(round(SKY_H * upper_frac))  # ~445px so mountain ridge lands across y=0.50..0.58
    overlap = int(round(SKY_W * 0.10))  # 10% continuous cosine wrap
    src_resized = im.resize((SKY_W + overlap, band_h), Image.Resampling.LANCZOS)
    arr = np.asarray(src_resized, dtype=np.float32) / 255.0

    # Horizontally seamless 360-deg blend with zero double-sun artifact
    upper = cosine_seam_blend_x(arr, SKY_W)

    # Smooth zenith cap (top 6% blends into horizontal mean zenith color to avoid sphere pole pinch)
    pole_rows = max(24, int(round(SKY_H * 0.06)))
    zenith_color = np.mean(upper[:10, :, :], axis=(0, 1), keepdims=True)
    t_pole = np.linspace(0.0, 1.0, pole_rows, dtype=np.float32)[:, None, None]
    w_pole = 0.5 - 0.5 * np.cos(math.pi * t_pole)
    upper[:pole_rows, :, :] = zenith_color * (1.0 - w_pole) + upper[:pole_rows, :, :] * w_pole

    # Assemble full 1536x768 equirectangular canvas
    equi = np.zeros((SKY_H, SKY_W, 3), dtype=np.float32)
    equi[:band_h, :, :] = upper

    # Lower hemisphere (rows band_h..SKY_H): blurred dark earthy bounce derived from mountain base
    base_strip = upper[max(0, band_h - 24) : band_h, :, :]
    # Horizontally blur base strip periodically so ground transitions match mountain color horizontally
    base_pad = np.pad(base_strip, ((0, 0), (48, 48), (0, 0)), mode="wrap")
    base_im = Image.fromarray(np.clip(base_pad * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    base_blur = (
        np.asarray(base_im.filter(ImageFilter.GaussianBlur(radius=18)), dtype=np.float32)[:, 48:-48, :]
        / 255.0
    )
    horizon_edge = np.mean(base_blur[-8:, :, :], axis=0, keepdims=True)  # (1, SKY_W, 3)

    # Deep dark desaturated earth nadir color (prevents bright underside blowout in PMREM IBL!)
    mean_earth = np.mean(horizon_edge, axis=1, keepdims=True)
    earth_luma = luma(mean_earth)[..., None]
    nadir_color = np.clip((mean_earth * 0.65 + earth_luma * 0.35) * 0.38, 0.025, 0.14)

    lower_h = SKY_H - band_h
    ty = np.linspace(0.0, 1.0, lower_h, dtype=np.float32)[:, None, None]
    # Rapidly smooth out mountain silhouette into atmospheric haze, then into dark earthy nadir
    w_nadir = np.power(ty, 0.55)
    lower = horizon_edge * (1.0 - w_nadir) + nadir_color * w_nadir

    # Smooth 36px misty cosine dissolve across the band_h join so tree/rock bases blend seamlessly
    join = 36
    t_join = np.linspace(0.0, 1.0, join, dtype=np.float32)[:, None, None]
    w_join = 0.5 - 0.5 * np.cos(math.pi * t_join)
    equi[band_h - join : band_h, :, :] = (
        upper[band_h - join : band_h, :, :] * (1.0 - w_join)
        + horizon_edge * w_join
    )
    equi[band_h:, :, :] = lower

    lr_seam, _ = edge_delta(equi)
    ENV_OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_im = Image.fromarray(np.clip(equi * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    size_bytes = save_jpeg_capped(out_im, out_path, quality=JPEG_QUALITY, max_bytes=148 * 1024)
    return size_bytes, lr_seam


# =============================================================================
# 2. PHOTOREALISTIC SEAMLESS 512x512 PBR TRIPLET BAKER
# =============================================================================


def make_seamless_albedo(im: Image.Image, recipe: PbrRecipe) -> np.ndarray:
    """
    Converts a 1024x1024 photographic texture into a crisp, seamlessly tileable 512x512 albedo
    while preserving architectural rib/louver geometry and eliminating macro lighting drift.
    """
    overlap = 44 if recipe.seam_mode == "organic" else 24
    # Resize with high-quality Lanczos to (512 + overlap)
    resized = im.resize((PBR_SIZE + overlap, PBR_SIZE + overlap), Image.Resampling.LANCZOS)
    arr = np.asarray(resized, dtype=np.float32) / 255.0

    # 1. Subtle low-frequency illumination leveling BEFORE seam stitch (prevents edge brightness jump)
    if recipe.level_illum > 0.0:
        low_im = resized.filter(ImageFilter.GaussianBlur(radius=42))
        low = np.asarray(low_im, dtype=np.float32) / 255.0
        global_mean = np.mean(arr, axis=(0, 1), keepdims=True)
        arr = np.clip(arr + (global_mean - low) * recipe.level_illum, 0.0, 1.0)

    # 2. Periodic cosine overlap stitch along X and Y (mathematically C1 seamless)
    seamless = cosine_seam_blend_x(arr, PBR_SIZE)
    seamless = cosine_seam_blend_y(seamless, PBR_SIZE)

    # 3. Very subtle sharpening recovery after Lanczos downsample so micro-grit pops crisply
    blur_small = pil_gaussian_periodic(seamless, radius=1.1)
    seamless = np.clip(seamless + (seamless - blur_small) * 0.22, 0.0, 1.0)
    return seamless


def derive_multiscale_height(albedo: np.ndarray, recipe: PbrRecipe) -> np.ndarray:
    """
    Extracts clean band-pass surface relief from photographic albedo (suppressing broad
    lighting gradients that would cause false macro-curvature in normal maps).
    """
    y = luma(albedo)
    b_fine = pil_gaussian_periodic(y, radius=2.2)
    b_mid = pil_gaussian_periodic(y, radius=11.0)
    b_macro = pil_gaussian_periodic(y, radius=32.0)

    micro_detail = y - b_fine
    medium_relief = b_fine - b_mid
    macro_relief = b_mid - b_macro

    if recipe.rough_mode in ("bunker", "painted_metal", "steel_deck"):
        # Stronger architectural seams, corrugations, louvers, diamond treads
        h = 0.5 + micro_detail * 0.72 + medium_relief * 0.85 + macro_relief * 0.38
    elif recipe.rough_mode == "brushed_metal":
        # Fine brushed streaks, minimal lumpiness
        h = 0.5 + micro_detail * 0.90 + medium_relief * 0.35
    else:
        # Organic stone, concrete, burlap, sand, asphalt
        h = 0.5 + micro_detail * 0.78 + medium_relief * 0.72 + macro_relief * 0.32
    return np.clip(h, 0.0, 1.0)


def derive_calibrated_roughness(albedo: np.ndarray, height: np.ndarray, recipe: PbrRecipe) -> np.ndarray:
    """Derives physically plausible linear roughness tailored to each real-world material."""
    y = luma(albedo)
    sat = np.max(albedo, axis=-1) - np.min(albedo, axis=-1)
    b_mid = pil_gaussian_periodic(y, radius=16.0)
    detail = np.abs(y - pil_gaussian_periodic(y, radius=2.5))

    if recipe.rough_mode == "wet_asphalt":
        # Dark smooth patches act as rain puddles / wet oil sheen (low roughness 0.20..0.34);
        # bright textured stone aggregate stays dry matte tarmac (0.76..0.90)
        puddle = 1.0 - smoothstep(0.18, 0.40, b_mid)
        dry_r = 0.78 + smoothstep(0.02, 0.14, detail) * 0.12 + (1.0 - y) * 0.04
        wet_r = 0.20 + y * 0.18
        r = dry_r * (1.0 - puddle * 0.88) + wet_r * (puddle * 0.88)

    elif recipe.rough_mode == "concrete":
        # Matte weathered concrete (0.82-0.96); dark moisture/moss streaks slightly smoother (0.78)
        stain = 1.0 - smoothstep(0.32, 0.52, b_mid)
        r = 0.86 + smoothstep(0.01, 0.12, detail) * 0.09 - stain * 0.07

    elif recipe.rough_mode == "bunker":
        # Concrete wall very matte (0.86-0.95), dark steel vents/pipes satin (0.42-0.58),
        # ultra-dark ballistic slit window glass glossy (0.18-0.26)
        dark_metal = 1.0 - smoothstep(0.16, 0.34, y)
        glass_pane = (1.0 - smoothstep(0.08, 0.17, y)) * (1.0 - smoothstep(0.02, 0.07, detail))
        r = 0.89 + smoothstep(0.01, 0.10, detail) * 0.06
        r = r * (1.0 - dark_metal * 0.45) + 0.44 * (dark_metal * 0.45)
        r = r * (1.0 - glass_pane * 0.80) + 0.20 * (glass_pane * 0.80)

    elif recipe.rough_mode == "painted_metal":
        # Painted weathered steel ~0.52-0.66; rust/warm oxidation rougher ~0.82; bright worn edges ~0.36
        rust = smoothstep(0.09, 0.22, sat) * smoothstep(0.02, 0.12, albedo[..., 0] - albedo[..., 2])
        worn_edge = smoothstep(0.55, 0.78, y) * (1.0 - rust)
        r = 0.58 + smoothstep(0.01, 0.12, detail) * 0.10 + rust * 0.24 - worn_edge * 0.22

    elif recipe.rough_mode == "matte_fabric":
        # Coarse burlap weave stays strictly matte cloth (0.85-0.97)
        r = 0.88 + (1.0 - height) * 0.08 + smoothstep(0.01, 0.10, detail) * 0.04

    elif recipe.rough_mode == "brushed_metal":
        # Anodized/oiled gunmetal: brighter worn steel ridges smoother (0.24), dark flats satin (0.42)
        r = 0.41 - smoothstep(0.24, 0.62, y) * 0.15 + smoothstep(0.02, 0.10, detail) * 0.05

    elif recipe.rough_mode == "snow_rock":
        # Wind-glazed bright snow crust ~0.36-0.52; exposed dark rock rough ~0.80-0.93
        snow = smoothstep(0.48, 0.74, y)
        r = (0.84 + smoothstep(0.01, 0.12, detail) * 0.09) * (1.0 - snow) + (
            0.36 + (1.0 - y) * 0.16
        ) * snow

    elif recipe.rough_mode == "steel_deck":
        # Raised worn steel treads smoother (0.28-0.38); recessed grime/rust rougher (0.62-0.78)
        rust = smoothstep(0.08, 0.20, sat)
        tread_peak = smoothstep(0.50, 0.68, height)
        r = 0.58 - tread_peak * 0.26 + rust * 0.20 + smoothstep(0.01, 0.10, detail) * 0.08

    else:  # sand / sandstone
        r = 0.84 + (1.0 - height) * 0.09 + smoothstep(0.01, 0.12, detail) * 0.05

    return np.clip(r, recipe.rough_min, recipe.rough_max).astype(np.float32)


def bake_pbr_triplet(recipe: PbrRecipe) -> tuple[dict[str, int], tuple[float, float], Image.Image, Image.Image]:
    src_path = SRC_DIR / recipe.src_name
    im = Image.open(src_path).convert("RGB")

    albedo = make_seamless_albedo(im, recipe)
    height = derive_multiscale_height(albedo, recipe)
    normal = height_to_normal_opengl(height, strength=recipe.normal_strength)
    roughness = derive_calibrated_roughness(albedo, height, recipe)

    lr, tb = edge_delta(albedo)

    PBR_OUT_DIR.mkdir(parents=True, exist_ok=True)
    albedo_im = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    normal_im = Image.fromarray(np.clip(normal * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    rough_im = Image.fromarray(np.clip(roughness * 255.0, 0, 255).astype(np.uint8), mode="L")

    sizes = {
        "albedo": save_jpeg_capped(
            albedo_im, PBR_OUT_DIR / f"{recipe.out_prefix}_albedo.jpg", quality=JPEG_QUALITY, max_bytes=88 * 1024
        ),
        "normal": save_jpeg_capped(
            normal_im, PBR_OUT_DIR / f"{recipe.out_prefix}_normal.jpg", quality=JPEG_QUALITY, max_bytes=88 * 1024
        ),
        "roughness": save_jpeg_capped(
            rough_im, PBR_OUT_DIR / f"{recipe.out_prefix}_roughness.jpg", quality=JPEG_QUALITY, max_bytes=72 * 1024
        ),
    }
    return sizes, (lr, tb), albedo_im, normal_im


def build_contact_sheet(
    sky_paths: list[tuple[str, Path]],
    pbr_thumbs: list[tuple[str, Image.Image, Image.Image]],
) -> None:
    """Creates a crisp visual QA contact sheet (3 skies + 9 tiled 2x2 albedo/normal pairs)."""
    CONTACT_SHEET_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet_w = 1320
    sky_row_h = 220
    pbr_cell_w = 420
    pbr_cell_h = 230
    cols = 3
    rows = 3
    sheet_h = 36 + sky_row_h + 24 + rows * pbr_cell_h + 20

    sheet = Image.new("RGB", (sheet_w, sheet_h), (15, 18, 24))
    draw = ImageDraw.Draw(sheet)
    draw.text((16, 10), "v17 PHOTOREALISTIC DELTA FORCE SKYBOXES (1536x768) + 2x2 TILED PBR SETS (512x512)", fill=(226, 184, 107))

    # Row 0: 3 equirectangular skies
    for idx, (label, path) in enumerate(sky_paths):
        im = Image.open(path).convert("RGB").resize((416, 190), Image.Resampling.LANCZOS)
        x = 16 + idx * 432
        y = 36
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + 194), label, fill=(220, 226, 236))

    # Rows 1..3: 9 PBR materials (left half: 2x2 tiled albedo to prove seamlessness; right half: normal)
    for idx, (label, alb, norm) in enumerate(pbr_thumbs):
        r = idx // cols
        c = idx % cols
        x = 16 + c * (pbr_cell_w + 14)
        y = 36 + sky_row_h + 20 + r * pbr_cell_h

        # 2x2 tile of albedo downscaled to 196x196 so any seam would jump out immediately!
        tile_q = alb.resize((98, 98), Image.Resampling.LANCZOS)
        tiled = Image.new("RGB", (196, 196))
        tiled.paste(tile_q, (0, 0))
        tiled.paste(tile_q, (98, 0))
        tiled.paste(tile_q, (0, 98))
        tiled.paste(tile_q, (98, 98))

        norm_thumb = norm.resize((196, 196), Image.Resampling.LANCZOS)
        sheet.paste(tiled, (x, y))
        sheet.paste(norm_thumb, (x + 204, y))
        draw.text((x + 4, y + 200), f"{label}  (Left: 2x2 Tiled Albedo | Right: Normal)", fill=(210, 218, 230))

    sheet.save(CONTACT_SHEET_PATH, format="JPEG", quality=88)


def main() -> None:
    print("=== Baking 3 Equirectangular Skybox Panoramas (1536x768) ===")
    env_bytes = 0
    sky_paths: list[tuple[str, Path]] = []
    for src_name, out_name, upper_frac in SKY_SOURCES:
        src_p = SRC_DIR / src_name
        out_p = ENV_OUT_DIR / out_name
        sz, seam = bake_equirectangular_sky(src_p, out_p, upper_frac)
        env_bytes += sz
        sky_paths.append((f"{out_name} ({sz/1024:.1f}KB, lr_seam={seam:.4f})", out_p))
        print(f"  [OK] env/{out_name:24s} | {sz/1024:6.1f}KB | 360_lr_seam={seam:.4f}")

    print("\n=== Baking 9 Photorealistic Seamless 512x512 PBR Texture Triplets ===")
    pbr_thumbs: list[tuple[str, Image.Image, Image.Image]] = []
    for recipe in PBR_RECIPES:
        sizes, (lr, tb), alb_im, norm_im = bake_pbr_triplet(recipe)
        pbr_thumbs.append((recipe.out_prefix, alb_im, norm_im))
        print(
            f"  [OK] pbr/{recipe.out_prefix:22s} | "
            f"alb={sizes['albedo']/1024:5.1f}KB  "
            f"nrm={sizes['normal']/1024:5.1f}KB  "
            f"rgh={sizes['roughness']/1024:5.1f}KB  | "
            f"seam(lr={lr:.4f}, tb={tb:.4f})"
        )

    # Verify parquet_oak_marble stayed intact + measure total across ALL env/ + pbr/ files
    all_env = sorted(ENV_OUT_DIR.glob("*.jpg"))
    all_pbr = sorted(PBR_OUT_DIR.glob("*.jpg"))
    total_env_kb = sum(p.stat().st_size for p in all_env) / 1024.0
    total_pbr_kb = sum(p.stat().st_size for p in all_pbr) / 1024.0
    grand_kb = total_env_kb + total_pbr_kb
    parquet_ok = all(
        (PBR_OUT_DIR / f"parquet_oak_marble_{s}.jpg").is_file()
        for s in ("albedo", "normal", "roughness")
    )
    if not parquet_ok:
        raise RuntimeError("parquet_oak_marble triplet missing!")

    build_contact_sheet(sky_paths, pbr_thumbs)
    print(
        f"\nV17_PBR_ENV_BAKED_OK | env={len(all_env)} files ({total_env_kb:.1f}KB) | "
        f"pbr={len(all_pbr)} files ({total_pbr_kb:.1f}KB, incl. parquet_oak_marble) | "
        f"GRAND_TOTAL={grand_kb:.1f}KB ({grand_kb/1024:.2f}MB) | sheet={CONTACT_SHEET_PATH}"
    )


if __name__ == "__main__":
    main()
