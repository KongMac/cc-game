#!/usr/bin/env python3
"""
Automated glTF 2.0 Binary (.glb) Contract Auditor (v16 Realistic 3D Pipeline)

Zero-dependency Python 3 stdlib auditor validating all 25 Blender-exported `.glb` assets
under `public/models/` against `docs/REALISTIC_3D_V16_PIPELINE.md`:
  1. All 25 required `.glb` files exist with valid glTF 2.0 binary headers & non-Draco chunks
  2. Strict file-size budgets: per-file <= 320 KB (warn > 220 KB), total <= 5.5 MB
  3. Healthy triangle budgets: 400 <= tris <= 35,000, valid NORMAL & TEXCOORD_0 attributes
  4. Required named pivot nodes (`pivot_*`) & canonical PBR material slots (`mat_*`)
  5. Exact hierarchical world-space bounding boxes: non-zero, finite (zero NaN/Inf in binary
     vertex POSITION/NORMAL buffers), orientation & ground-contact sanity checks

Usage:
  python3 scripts/blender_assets/audit_glb_assets.py                 # Full 25-model gate
  python3 scripts/blender_assets/audit_glb_assets.py --allow-partial # Audit existing subset
  python3 scripts/blender_assets/audit_glb_assets.py --group weapons # Audit one group
  python3 scripts/blender_assets/audit_glb_assets.py --json          # Emit JSON report
  python3 scripts/blender_assets/audit_glb_assets.py --self-test     # Run built-in unit test
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[2]
MODELS_DIR = REPO_ROOT / "public" / "models"
TEXTURES_DIR = REPO_ROOT / "public" / "textures"

GLB_MAGIC = b"glTF"
GLB_VERSION = 2
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942

MAX_SINGLE_FILE_BYTES = 320 * 1024
WARN_SINGLE_FILE_BYTES = 220 * 1024
MIN_SINGLE_FILE_BYTES = 4 * 1024
MAX_TOTAL_BYTES = int(5.5 * 1024 * 1024)
MAX_TOTAL_TEXTURE_BYTES = int(2.0 * 1024 * 1024)
MAX_SKY_FILE_BYTES = 150 * 1024
MAX_PBR_FILE_BYTES = 100 * 1024
MIN_TRIS = 400
MAX_TRIS = 35_000

CANONICAL_MATERIALS = {
    "mat_metal_primary",
    "mat_metal_dark",
    "mat_polymer",
    "mat_accent",
    "mat_glass",
    "mat_emissive",
    "mat_fabric_skin",
    "mat_tea_liquid",
    # v17 Delta Force architectural / terrain slots
    "mat_concrete",
    "mat_bunker_wall",
    "mat_corrugated",
    "mat_burlap",
    "mat_rock",
    "mat_steel_deck",
}

EXPECTED_ENV_TEXTURES = (
    "sky_zerodam_dawn.jpg",
    "sky_desert_ops.jpg",
    "sky_night_storm.jpg",
)

EXPECTED_PBR_SETS = (
    "concrete_weathered",
    "asphalt_wet",
    "bunker_facade",
    "corrugated_steel",
    "burlap_sandbag",
    "gunmetal_brushed",
    "alpine_snow_rock",
    "desert_sandstone",
    "steel_deck_industrial",
    "parquet_oak_marble",
)

TYPE_COMPONENTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}

COMPONENT_FMT = {
    5120: ("b", 1),  # BYTE
    5121: ("B", 1),  # UNSIGNED_BYTE
    5122: ("h", 2),  # SHORT
    5123: ("H", 2),  # UNSIGNED_SHORT
    5125: ("I", 4),  # UNSIGNED_INT
    5126: ("f", 4),  # FLOAT
}

WEAPON_PIVOTS = (
    "pivot_muzzle",
    "pivot_eject",
    "pivot_laser",
    "pivot_bolt",
    "pivot_mag",
    "pivot_charm",
    "pivot_optic",
)

HUMANOID_PIVOTS = (
    "pivot_leg_l",
    "pivot_leg_r",
    "pivot_torso",
    "pivot_head",
    "pivot_arm_l",
    "pivot_arm_r",
)


@dataclass(frozen=True)
class ModelContract:
    rel_path: str
    group: str
    required_pivots: tuple[str, ...] = ()
    required_materials: tuple[str, ...] = ()
    grounded: bool = False  # Expect minY near 0.0 in Three.js Y-up
    weapon_forward_neg_z: bool = False  # Expect muzzle pointing toward -Z
    warn_kb: int = 220


MODEL_REGISTRY: tuple[ModelContract, ...] = (
    # Group A: Weapons & MP Decoder (11)
    ModelContract("weapons/wp_ar_tactical.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_glass"), False, True, 160),
    ModelContract("weapons/wp_ak_heavy.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary",), False, True, 180),
    ModelContract("weapons/wp_smg_compact.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_emissive"), False, True, 160),
    ModelContract("weapons/wp_shotgun_breach.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary",), False, True, 160),
    ModelContract("weapons/wp_sniper_magnum.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_glass"), False, True, 180),
    ModelContract("weapons/wp_railgun_gauss.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_emissive"), False, True, 160),
    ModelContract("weapons/wp_blade_k437.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_accent"), False, True, 160),
    ModelContract("weapons/wp_lmg_bullpup.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary",), False, True, 160),
    ModelContract("weapons/wp_pistol_heavy.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary",), False, True, 160),
    ModelContract("weapons/wp_tactical_bow.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary",), False, True, 160),
    ModelContract("weapons/mp_star_decoder.glb", "weapons", WEAPON_PIVOTS, ("mat_metal_primary", "mat_glass", "mat_emissive"), False, True, 160),
    # Group B: Enemies — 7.5-head Adult Mil-Sim (5)
    ModelContract(
        "enemies/enemy_scout_drone.glb",
        "enemies",
        ("pivot_rotor_1", "pivot_rotor_2", "pivot_rotor_3", "pivot_rotor_4"),
        ("mat_metal_primary", "mat_emissive"),
        False,
        False,
        140,
    ),
    ModelContract("enemies/enemy_trooper.glb", "enemies", HUMANOID_PIVOTS, ("mat_metal_primary", "mat_polymer"), True, False, 150),
    ModelContract("enemies/enemy_breacher.glb", "enemies", HUMANOID_PIVOTS, ("mat_metal_primary", "mat_glass"), True, False, 150),
    ModelContract(
        "enemies/enemy_juggernaut.glb",
        "enemies",
        HUMANOID_PIVOTS + ("pivot_rotary_barrel",),
        ("mat_metal_primary", "mat_emissive"),
        True,
        False,
        160,
    ),
    ModelContract(
        "enemies/enemy_boss_commander.glb",
        "enemies",
        HUMANOID_PIVOTS,
        ("mat_metal_primary", "mat_accent", "mat_emissive"),
        True,
        False,
        180,
    ),
    # Group C: Vehicles (3) & Battlefield Props (5)
    ModelContract(
        "vehicles/veh_mbt_tank.glb",
        "vehicles",
        ("pivot_turret", "pivot_cannon", "pivot_muzzle"),
        ("mat_metal_primary", "mat_metal_dark"),
        True,
        False,
        240,
    ),
    ModelContract(
        "vehicles/veh_attack_gunship.glb",
        "vehicles",
        ("pivot_main_rotor", "pivot_tail_rotor", "pivot_muzzle"),
        ("mat_metal_primary", "mat_glass"),
        False,
        False,
        220,
    ),
    ModelContract(
        "vehicles/veh_stealth_uav.glb",
        "vehicles",
        ("pivot_muzzle",),
        ("mat_metal_primary", "mat_emissive"),
        False,
        False,
        200,
    ),
    ModelContract(
        "props/prop_supply_crate.glb",
        "props",
        ("pivot_lid",),
        ("mat_metal_primary", "mat_polymer"),
        True,
        False,
        180,
    ),
    ModelContract("props/prop_jersey_barrier.glb", "props", (), ("mat_polymer",), True, False, 180),
    ModelContract("props/prop_cargo_container.glb", "props", (), ("mat_metal_primary",), True, False, 180),
    ModelContract(
        "props/prop_military_humvee.glb",
        "props",
        (),
        ("mat_metal_primary", "mat_metal_dark", "mat_polymer", "mat_glass"),
        True,
        False,
        305,
    ),
    ModelContract(
        "props/prop_hesco_bunker.glb",
        "props",
        (),
        ("mat_fabric_skin", "mat_metal_dark"),
        True,
        False,
        240,
    ),
    # Group D: v17 Delta Force Military Environments (5)
    ModelContract(
        "env/env_zero_dam_backdrop.glb",
        "env",
        (),
        ("mat_concrete", "mat_metal_dark"),
        True,
        False,
        290,
    ),
    ModelContract(
        "env/env_military_watchtower.glb",
        "env",
        (),
        ("mat_metal_dark", "mat_glass"),
        True,
        False,
        220,
    ),
    ModelContract(
        "env/env_gunsmith_armory.glb",
        "env",
        ("pivot_weapon_anchor",),
        ("mat_metal_dark",),
        True,
        False,
        290,
    ),
    ModelContract(
        "env/env_combat_terrain_ring.glb",
        "env",
        (),
        (),
        True,
        False,
        260,
    ),
    ModelContract(
        "env/env_range_target_stand.glb",
        "env",
        ("pivot_screen",),
        ("mat_metal_dark",),
        True,
        False,
        200,
    ),
    # Group E: Starlight ArchViz (3)
    ModelContract(
        "starlight/starlight_cafe_counter.glb",
        "starlight",
        (),
        ("mat_fabric_skin", "mat_accent", "mat_glass"),
        True,
        False,
        180,
    ),
    ModelContract(
        "starlight/starlight_couture_mannequin.glb",
        "starlight",
        (),
        ("mat_fabric_skin", "mat_accent"),
        True,
        False,
        180,
    ),
    ModelContract(
        "starlight/starlight_pet_companion.glb",
        "starlight",
        ("pivot_head", "pivot_ear_l", "pivot_ear_r", "pivot_tail"),
        ("mat_fabric_skin", "mat_glass"),
        True,
        False,
        180,
    ),
)


# =============================================================================
# 4x4 MATRIX MATH (PURE STDLIB FOR WORLD AABB COMPUTATION)
# =============================================================================


def mat4_identity() -> list[float]:
    return [
        1.0, 0.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
        0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, 0.0, 1.0,
    ]


def mat4_mul(a: list[float], b: list[float]) -> list[float]:
    """Column-major 4x4 matrix multiplication (glTF convention)."""
    out = [0.0] * 16
    for col in range(4):
        b0, b1, b2, b3 = b[col * 4 : col * 4 + 4]
        for row in range(4):
            out[col * 4 + row] = (
                a[row] * b0
                + a[4 + row] * b1
                + a[8 + row] * b2
                + a[12 + row] * b3
            )
    return out


def mat4_from_trs(
    t: list[float] | None, r: list[float] | None, s: list[float] | None
) -> list[float]:
    tx, ty, tz = (t if t and len(t) == 3 else (0.0, 0.0, 0.0))
    qx, qy, qz, qw = (r if r and len(r) == 4 else (0.0, 0.0, 0.0, 1.0))
    sx, sy, sz = (s if s and len(s) == 3 else (1.0, 1.0, 1.0))

    x2, y2, z2 = qx + qx, qy + qy, qz + qz
    xx, xy, xz = qx * x2, qx * y2, qx * z2
    yy, yz, zz = qy * y2, qy * z2, qz * z2
    wx, wy, wz = qw * x2, qw * y2, qw * z2

    return [
        (1.0 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0.0,
        (xy - wz) * sy, (1.0 - (xx + zz)) * sy, (yz + wx) * sy, 0.0,
        (xz + wy) * sz, (yz - wx) * sz, (1.0 - (xx + yy)) * sz, 0.0,
        tx, ty, tz, 1.0,
    ]


def mat4_transform_point(m: list[float], x: float, y: float, z: float) -> tuple[float, float, float]:
    nx = m[0] * x + m[4] * y + m[8] * z + m[12]
    ny = m[1] * x + m[5] * y + m[9] * z + m[13]
    nz = m[2] * x + m[6] * y + m[10] * z + m[14]
    return nx, ny, nz


# =============================================================================
# GLB BINARY PARSER & VALIDATOR
# =============================================================================


@dataclass
class ModelAuditReport:
    rel_path: str
    group: str
    exists: bool = False
    size_bytes: int = 0
    tris: int = 0
    mesh_count: int = 0
    node_count: int = 0
    materials: list[str] = field(default_factory=list)
    canonical_materials: list[str] = field(default_factory=list)
    pivots_found: list[str] = field(default_factory=list)
    bbox_min: list[float] | None = None
    bbox_max: list[float] | None = None
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return self.exists and len(self.errors) == 0


def parse_glb_bytes(raw: bytes) -> tuple[dict[str, Any], bytes]:
    if len(raw) < 20:
        raise ValueError(f"GLB too short ({len(raw)} bytes)")
    magic, version, declared_len = struct.unpack_from("<4sII", raw, 0)
    if magic != GLB_MAGIC:
        raise ValueError(f"Invalid GLB magic {magic!r}, expected {GLB_MAGIC!r}")
    if version != GLB_VERSION:
        raise ValueError(f"Unsupported glTF version {version}, expected 2")
    if declared_len != len(raw):
        raise ValueError(f"Header length {declared_len} != actual file size {len(raw)}")

    offset = 12
    gltf_json: dict[str, Any] | None = None
    bin_chunk = b""

    while offset + 8 <= len(raw):
        chunk_len, chunk_type = struct.unpack_from("<II", raw, offset)
        offset += 8
        if offset + chunk_len > len(raw):
            raise ValueError(f"Chunk overflows file bounds at offset {offset}")
        chunk_data = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == CHUNK_JSON and gltf_json is None:
            gltf_json = json.loads(chunk_data.decode("utf-8"))
        elif chunk_type == CHUNK_BIN and not bin_chunk:
            bin_chunk = chunk_data

    if gltf_json is None:
        raise ValueError("Missing glTF JSON chunk")
    return gltf_json, bin_chunk


def _iter_float_accessor_tuples(
    gltf: dict[str, Any], bin_chunk: bytes, accessor_idx: int
) -> tuple[list[tuple[float, ...]], bool]:
    """Unpacks a FLOAT accessor from BIN chunk and reports whether any NaN/Inf exists."""
    accessors = gltf.get("accessors", [])
    buffer_views = gltf.get("bufferViews", [])
    if accessor_idx < 0 or accessor_idx >= len(accessors):
        raise ValueError(f"Accessor index {accessor_idx} out of range")
    acc = accessors[accessor_idx]
    comp_type = acc.get("componentType")
    acc_type = acc.get("type")
    count = int(acc.get("count", 0))
    n_comp = TYPE_COMPONENTS.get(acc_type, 0)
    if comp_type != 5126 or n_comp == 0:
        return [], False

    bv_idx = acc.get("bufferView")
    if bv_idx is None:
        return [(0.0,) * n_comp] * count, False
    bv = buffer_views[bv_idx]
    base_off = int(bv.get("byteOffset", 0)) + int(acc.get("byteOffset", 0))
    stride = int(bv.get("byteStride") or (n_comp * 4))
    fmt = f"<{n_comp}f"
    elem_bytes = n_comp * 4

    if count > 0 and base_off + (count - 1) * stride + elem_bytes > len(bin_chunk):
        raise ValueError(f"Accessor {accessor_idx} exceeds BIN chunk size ({len(bin_chunk)} bytes)")

    vals: list[tuple[float, ...]] = []
    has_non_finite = False
    for i in range(count):
        tup = struct.unpack_from(fmt, bin_chunk, base_off + i * stride)
        for v in tup:
            if not math.isfinite(v):
                has_non_finite = True
        vals.append(tup)
    return vals, has_non_finite


def _primitive_tri_count(gltf: dict[str, Any], prim: dict[str, Any]) -> int:
    mode = prim.get("mode", 4)
    accessors = gltf.get("accessors", [])
    if "indices" in prim:
        idx = prim["indices"]
        count = int(accessors[idx].get("count", 0))
    else:
        pos_idx = prim.get("attributes", {}).get("POSITION")
        if pos_idx is None:
            return 0
        count = int(accessors[pos_idx].get("count", 0))

    if mode == 4:  # TRIANGLES
        return count // 3
    if mode in (5, 6):  # TRIANGLE_STRIP / TRIANGLE_FAN
        return max(0, count - 2)
    return 0


def _strip_blender_suffix(name: str) -> str:
    """Normalizes Blender duplicate suffixes like `mat_metal_primary.001` -> `mat_metal_primary`."""
    if "." in name:
        base, tail = name.rsplit(".", 1)
        if tail.isdigit() and len(tail) == 3:
            return base
    return name


def audit_glb_bytes(
    raw: bytes, contract: ModelContract, *, check_min_size: bool = True
) -> ModelAuditReport:
    report = ModelAuditReport(
        rel_path=contract.rel_path,
        group=contract.group,
        exists=True,
        size_bytes=len(raw),
    )

    # 1. File size checks
    if check_min_size and len(raw) < MIN_SINGLE_FILE_BYTES:
        report.errors.append(
            f"File suspiciously small ({len(raw)} B < {MIN_SINGLE_FILE_BYTES} B)"
        )
    if len(raw) > MAX_SINGLE_FILE_BYTES:
        report.errors.append(
            f"File exceeds hard cap ({len(raw)/1024:.1f} KB > {MAX_SINGLE_FILE_BYTES/1024:.0f} KB)"
        )
    elif len(raw) > contract.warn_kb * 1024:
        report.warnings.append(
            f"File over target budget ({len(raw)/1024:.1f} KB > {contract.warn_kb} KB)"
        )

    # 2. Container & extension checks
    try:
        gltf, bin_chunk = parse_glb_bytes(raw)
    except Exception as exc:
        report.errors.append(f"GLB parse failure: {exc}")
        return report

    exts_used = set(gltf.get("extensionsUsed", [])) | set(gltf.get("extensionsRequired", []))
    if "KHR_draco_mesh_compression" in exts_used:
        report.errors.append("Uses KHR_draco_mesh_compression (disallowed: keep raw glTF 2.0)")

    # 3. Materials audit
    raw_materials = [str(m.get("name", "")) for m in gltf.get("materials", [])]
    report.materials = raw_materials
    normalized_mat_set = {_strip_blender_suffix(m) for m in raw_materials if m}
    canonical_present = sorted(normalized_mat_set & CANONICAL_MATERIALS)
    report.canonical_materials = canonical_present

    if not canonical_present:
        report.errors.append(
            f"No canonical mat_* slot found (found: {raw_materials or ['<none>']})"
        )
    for req_mat in contract.required_materials:
        if req_mat not in normalized_mat_set:
            report.warnings.append(f"Expected canonical material `{req_mat}` not found")

    # 4. Nodes & pivots audit
    nodes = gltf.get("nodes", [])
    report.node_count = len(nodes)
    node_names = {str(n.get("name", "")) for n in nodes if n.get("name")}
    node_names_norm = {_strip_blender_suffix(n) for n in node_names}
    report.pivots_found = sorted(n for n in node_names_norm if n.startswith("pivot_"))

    missing_pivots = [p for p in contract.required_pivots if p not in node_names_norm]
    if missing_pivots:
        report.errors.append(f"Missing required pivot nodes: {', '.join(missing_pivots)}")

    # 5. Meshes: triangle counts, normals, UVs, and binary NaN/Inf audit
    meshes = gltf.get("meshes", [])
    report.mesh_count = len(meshes)
    if not meshes:
        report.errors.append("GLB contains 0 meshes")
        return report

    total_tris = 0
    missing_normals = 0
    missing_uvs = 0
    nan_accessors: list[int] = []
    mesh_local_points: dict[int, list[tuple[float, float, float]]] = {}
    checked_accessors: set[int] = set()

    for m_idx, mesh in enumerate(meshes):
        pts: list[tuple[float, float, float]] = []
        for prim in mesh.get("primitives", []):
            total_tris += _primitive_tri_count(gltf, prim)
            attrs = prim.get("attributes", {})
            if "NORMAL" not in attrs:
                missing_normals += 1
            if "TEXCOORD_0" not in attrs:
                missing_uvs += 1

            pos_acc = attrs.get("POSITION")
            if pos_acc is not None:
                try:
                    pos_vals, pos_nan = _iter_float_accessor_tuples(gltf, bin_chunk, pos_acc)
                    if pos_nan:
                        nan_accessors.append(pos_acc)
                    pts.extend((p[0], p[1], p[2]) for p in pos_vals)
                except Exception as exc:
                    report.errors.append(f"Corrupt POSITION accessor {pos_acc}: {exc}")

            norm_acc = attrs.get("NORMAL")
            if norm_acc is not None and norm_acc not in checked_accessors:
                checked_accessors.add(norm_acc)
                try:
                    _, norm_nan = _iter_float_accessor_tuples(gltf, bin_chunk, norm_acc)
                    if norm_nan:
                        nan_accessors.append(norm_acc)
                except Exception as exc:
                    report.errors.append(f"Corrupt NORMAL accessor {norm_acc}: {exc}")
        mesh_local_points[m_idx] = pts

    report.tris = total_tris
    if total_tris < MIN_TRIS:
        report.errors.append(f"Triangle count too low ({total_tris} < {MIN_TRIS}: blocky/placeholder?)")
    elif total_tris > MAX_TRIS:
        report.errors.append(f"Triangle count too high ({total_tris} > {MAX_TRIS}: mobile perf risk)")

    if missing_normals > 0:
        report.errors.append(f"{missing_normals} primitive(s) missing NORMAL attribute")
    if missing_uvs > 0:
        report.warnings.append(f"{missing_uvs} primitive(s) missing TEXCOORD_0 UVs")
    if nan_accessors:
        report.errors.append(f"Non-finite (NaN/Inf) vertex data in accessors {sorted(set(nan_accessors))}")

    # 6. Compute exact world-space bounding box via scene graph traversal
    min_xyz = [math.inf, math.inf, math.inf]
    max_xyz = [-math.inf, -math.inf, -math.inf]

    def walk(node_idx: int, parent_mat: list[float]) -> None:
        if node_idx < 0 or node_idx >= len(nodes):
            return
        node = nodes[node_idx]
        if "matrix" in node and len(node["matrix"]) == 16:
            local_m = [float(x) for x in node["matrix"]]
        else:
            local_m = mat4_from_trs(node.get("translation"), node.get("rotation"), node.get("scale"))
        world_m = mat4_mul(parent_mat, local_m)

        m_idx = node.get("mesh")
        if m_idx is not None and m_idx in mesh_local_points:
            for x, y, z in mesh_local_points[m_idx]:
                wx, wy, wz = mat4_transform_point(world_m, x, y, z)
                if math.isfinite(wx) and math.isfinite(wy) and math.isfinite(wz):
                    if wx < min_xyz[0]: min_xyz[0] = wx
                    if wy < min_xyz[1]: min_xyz[1] = wy
                    if wz < min_xyz[2]: min_xyz[2] = wz
                    if wx > max_xyz[0]: max_xyz[0] = wx
                    if wy > max_xyz[1]: max_xyz[1] = wy
                    if wz > max_xyz[2]: max_xyz[2] = wz

        for child_idx in node.get("children", []):
            walk(child_idx, world_m)

    scenes = gltf.get("scenes", [])
    scene_idx = int(gltf.get("scene", 0))
    root_nodes = scenes[scene_idx].get("nodes", []) if 0 <= scene_idx < len(scenes) else list(range(len(nodes)))
    for root_idx in root_nodes:
        walk(root_idx, mat4_identity())

    if not all(math.isfinite(v) for v in min_xyz + max_xyz):
        report.errors.append("Empty or non-finite world bounding box")
        return report

    report.bbox_min = [round(v, 3) for v in min_xyz]
    report.bbox_max = [round(v, 3) for v in max_xyz]

    spans = [max_xyz[i] - min_xyz[i] for i in range(3)]
    if any(s <= 0.005 for s in spans):
        report.errors.append(f"Degenerate bounding box span {[round(s, 4) for s in spans]}")

    if contract.grounded and abs(min_xyz[1]) > 0.14:
        report.warnings.append(
            f"Grounded asset minY={min_xyz[1]:.3f}m (expected ~0.00m so feet/base sit flush on floor)"
        )
    if contract.weapon_forward_neg_z and min_xyz[2] > -0.10:
        report.warnings.append(
            f"Weapon minZ={min_xyz[2]:.3f}m (expected muzzle extending along -Z in Three.js)"
        )

    return report


def audit_file(contract: ModelContract, models_dir: Path = MODELS_DIR) -> ModelAuditReport:
    full_path = models_dir / contract.rel_path
    if not full_path.is_file():
        rep = ModelAuditReport(rel_path=contract.rel_path, group=contract.group, exists=False)
        rep.errors.append(f"Missing file: public/models/{contract.rel_path}")
        return rep
    return audit_glb_bytes(full_path.read_bytes(), contract)


# =============================================================================
# BUILT-IN SELF-TEST (SYNTHETIC IN-MEMORY GLB UNIT TESTS)
# =============================================================================


def _make_synthetic_glb(
    tri_count: int = 500,
    include_nan: bool = False,
    draco: bool = False,
    pivots: tuple[str, ...] = WEAPON_PIVOTS,
    materials: tuple[str, ...] = ("mat_metal_primary", "mat_glass"),
) -> bytes:
    """Builds a minimal valid glTF 2.0 binary in memory for self-testing the auditor."""
    # Create tri_count non-degenerate triangles extending along -Z
    verts: list[float] = []
    norms: list[float] = []
    uvs: list[float] = []
    for i in range(tri_count):
        z0 = 0.2 - (i / max(1, tri_count)) * 0.8
        z1 = z0 - 0.02
        x0 = 0.05 if (i % 2 == 0) else -0.05
        y0 = 0.08 if (i % 3 == 0) else -0.04
        verts.extend([x0, y0, z0, x0 + 0.03, y0 + 0.04, z1, x0 - 0.02, y0 + 0.02, z1])
        norms.extend([0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0])
        uvs.extend([0.0, 0.0, 1.0, 0.0, 0.5, 1.0])

    if include_nan:
        verts[0] = float("nan")

    pos_bytes = struct.pack(f"<{len(verts)}f", *verts)
    norm_bytes = struct.pack(f"<{len(norms)}f", *norms)
    uv_bytes = struct.pack(f"<{len(uvs)}f", *uvs)
    bin_raw = pos_bytes + norm_bytes + uv_bytes
    while len(bin_raw) % 4 != 0:
        bin_raw += b"\x00"

    vcount = tri_count * 3
    nodes: list[dict[str, Any]] = [
        {"name": "root", "mesh": 0, "children": list(range(1, 1 + len(pivots)))}
    ]
    for p in pivots:
        nodes.append({"name": p, "translation": [0.0, 0.02, -0.4]})

    gltf: dict[str, Any] = {
        "asset": {"version": "2.0", "generator": "audit_self_test"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": nodes,
        "materials": [{"name": m} for m in materials],
        "meshes": [
            {
                "name": "test_mesh",
                "primitives": [
                    {
                        "attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
                        "material": 0,
                    }
                ],
            }
        ],
        "buffers": [{"byteLength": len(bin_raw)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes)},
            {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(norm_bytes)},
            {"buffer": 0, "byteOffset": len(pos_bytes) + len(norm_bytes), "byteLength": len(uv_bytes)},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": vcount, "type": "VEC3"},
            {"bufferView": 1, "componentType": 5126, "count": vcount, "type": "VEC3"},
            {"bufferView": 2, "componentType": 5126, "count": vcount, "type": "VEC2"},
        ],
    }
    if draco:
        gltf["extensionsRequired"] = ["KHR_draco_mesh_compression"]

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_raw)
    header = struct.pack("<4sII", GLB_MAGIC, GLB_VERSION, total_len)
    c0 = struct.pack("<II", len(json_bytes), CHUNK_JSON) + json_bytes
    c1 = struct.pack("<II", len(bin_raw), CHUNK_BIN) + bin_raw
    return header + c0 + c1


def audit_textures(textures_dir: Path = TEXTURES_DIR) -> dict[str, Any]:
    """Audits all 33 production textures (3 env panoramas + 10 PBR triplets) against mobile caps."""
    errors: list[str] = []
    env_bytes = 0
    pbr_bytes = 0
    env_count = 0
    pbr_count = 0

    for name in EXPECTED_ENV_TEXTURES:
        p = textures_dir / "env" / name
        if not p.is_file():
            errors.append(f"Missing sky texture: public/textures/env/{name}")
            continue
        raw = p.read_bytes()
        sz = len(raw)
        env_bytes += sz
        env_count += 1
        if sz < 4096 or not raw.startswith(b"\xff\xd8"):
            errors.append(f"Invalid JPEG sky texture: env/{name} ({sz} B)")
        elif sz > MAX_SKY_FILE_BYTES:
            errors.append(f"Sky texture exceeds 150KB cap: env/{name} ({sz/1024:.1f} KB)")

    for set_name in EXPECTED_PBR_SETS:
        for suffix in ("albedo", "normal", "roughness"):
            fname = f"{set_name}_{suffix}.jpg"
            p = textures_dir / "pbr" / fname
            if not p.is_file():
                errors.append(f"Missing PBR texture: public/textures/pbr/{fname}")
                continue
            raw = p.read_bytes()
            sz = len(raw)
            pbr_bytes += sz
            pbr_count += 1
            if sz < 1024 or not raw.startswith(b"\xff\xd8"):
                errors.append(f"Invalid JPEG PBR texture: pbr/{fname} ({sz} B)")
            elif sz > MAX_PBR_FILE_BYTES:
                errors.append(f"PBR texture exceeds 100KB cap: pbr/{fname} ({sz/1024:.1f} KB)")

    total_bytes = env_bytes + pbr_bytes
    if total_bytes > MAX_TOTAL_TEXTURE_BYTES:
        errors.append(
            f"Combined texture size {total_bytes/(1024*1024):.2f}MB exceeds "
            f"{MAX_TOTAL_TEXTURE_BYTES/(1024*1024):.1f}MB mobile CDN cap"
        )

    return {
        "envCount": env_count,
        "envExpected": len(EXPECTED_ENV_TEXTURES),
        "pbrCount": pbr_count,
        "pbrExpected": len(EXPECTED_PBR_SETS) * 3,
        "totalCount": env_count + pbr_count,
        "expectedTotalCount": len(EXPECTED_ENV_TEXTURES) + len(EXPECTED_PBR_SETS) * 3,
        "envBytes": env_bytes,
        "pbrBytes": pbr_bytes,
        "totalBytes": total_bytes,
        "totalMB": round(total_bytes / (1024 * 1024), 3),
        "budgetOk": total_bytes <= MAX_TOTAL_TEXTURE_BYTES,
        "ok": len(errors) == 0,
        "errors": errors,
    }


def run_self_test() -> int:
    contract = MODEL_REGISTRY[0]

    # 1. Valid synthetic weapon GLB passes cleanly
    valid_glb = _make_synthetic_glb(tri_count=600)
    r_ok = audit_glb_bytes(valid_glb, contract)
    assert r_ok.ok, f"Expected PASS, got errors: {r_ok.errors}"
    assert r_ok.tris == 600
    assert len(r_ok.pivots_found) == len(WEAPON_PIVOTS)
    assert r_ok.bbox_min is not None and r_ok.bbox_min[2] < -0.5

    # 2. NaN vertex rejected
    r_nan = audit_glb_bytes(_make_synthetic_glb(tri_count=600, include_nan=True), contract)
    assert not r_nan.ok and any("NaN" in e for e in r_nan.errors), f"NaN not caught: {r_nan.errors}"

    # 3. Low-poly placeholder (<400 tris) rejected
    r_low = audit_glb_bytes(_make_synthetic_glb(tri_count=12), contract, check_min_size=False)
    assert not r_low.ok and any("Triangle count too low" in e for e in r_low.errors)

    # 4. Missing pivots rejected
    r_piv = audit_glb_bytes(_make_synthetic_glb(tri_count=600, pivots=("pivot_muzzle",)), contract)
    assert not r_piv.ok and any("Missing required pivot" in e for e in r_piv.errors)

    # 5. Draco compression rejected
    r_draco = audit_glb_bytes(_make_synthetic_glb(tri_count=600, draco=True), contract)
    assert not r_draco.ok and any("draco" in e.lower() for e in r_draco.errors)

    # 6. Registry count check (32 models + 33 textures)
    assert len(MODEL_REGISTRY) == 32, f"Expected 32 models in registry, got {len(MODEL_REGISTRY)}"
    assert len(EXPECTED_ENV_TEXTURES) + len(EXPECTED_PBR_SETS) * 3 == 33

    print("AUDIT_GLB_SELF_TEST_OK | 32 GLB contracts + 33 texture contracts | 6/6 assertions PASS")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit v17 Blender PBR .glb & texture assets")
    parser.add_argument(
        "--group",
        choices=("all", "weapons", "enemies", "vehicles", "props", "env", "starlight"),
        default="all",
        help="Restrict audit to a single asset group",
    )
    parser.add_argument(
        "--allow-partial",
        action="store_true",
        help="Skip missing files instead of failing (useful during parallel production)",
    )
    parser.add_argument(
        "--skip-textures",
        action="store_true",
        help="Skip auditing public/textures/env and public/textures/pbr",
    )
    parser.add_argument("--json", action="store_true", help="Output structured JSON report")
    parser.add_argument("--self-test", action="store_true", help="Run built-in unit tests")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    targets = [
        c for c in MODEL_REGISTRY if args.group == "all" or c.group == args.group
    ]
    reports: list[ModelAuditReport] = []
    skipped_missing = 0

    for contract in targets:
        full_path = MODELS_DIR / contract.rel_path
        if args.allow_partial and not full_path.is_file():
            skipped_missing += 1
            continue
        reports.append(audit_file(contract))

    total_bytes = sum(r.size_bytes for r in reports)
    total_tris = sum(r.tris for r in reports)
    failed = [r for r in reports if not r.ok]
    total_budget_err = total_bytes > MAX_TOTAL_BYTES

    check_tex = args.group == "all" and not args.skip_textures
    tex_report = audit_textures() if check_tex else None
    tex_ok = True if tex_report is None else bool(tex_report["ok"])

    all_pass = (
        len(failed) == 0
        and not total_budget_err
        and tex_ok
        and (args.allow_partial or len(reports) == len(targets))
    )

    if args.json:
        payload = {
            "group": args.group,
            "auditedCount": len(reports),
            "expectedCount": len(targets),
            "skippedMissing": skipped_missing,
            "passedCount": len(reports) - len(failed),
            "failedCount": len(failed),
            "totalBytes": total_bytes,
            "totalMB": round(total_bytes / (1024 * 1024), 3),
            "totalTris": total_tris,
            "totalBudgetOk": not total_budget_err,
            "textures": tex_report,
            "allPass": all_pass,
            "models": [
                {
                    "path": r.rel_path,
                    "group": r.group,
                    "ok": r.ok,
                    "sizeKB": round(r.size_bytes / 1024, 1),
                    "tris": r.tris,
                    "pivots": r.pivots_found,
                    "canonicalMaterials": r.canonical_materials,
                    "bboxMin": r.bbox_min,
                    "bboxMax": r.bbox_max,
                    "errors": r.errors,
                    "warnings": r.warnings,
                }
                for r in reports
            ],
        }
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return 0 if all_pass else 1

    print(
        f"=== v17 GLB Asset Audit (group={args.group}, audited={len(reports)}/{len(targets)}, "
        f"total={total_bytes/1024:.1f}KB / {total_bytes/(1024*1024):.2f}MB, tris={total_tris:,}) ==="
    )
    for r in reports:
        status = "PASS" if r.ok else "FAIL"
        bbox_str = (
            f"X[{r.bbox_min[0]:.2f},{r.bbox_max[0]:.2f}] "
            f"Y[{r.bbox_min[1]:.2f},{r.bbox_max[1]:.2f}] "
            f"Z[{r.bbox_min[2]:.2f},{r.bbox_max[2]:.2f}]"
            if r.bbox_min and r.bbox_max
            else "N/A"
        )
        print(
            f"  [{status}] {r.rel_path:44s} | {r.size_bytes/1024:6.1f}KB | "
            f"{r.tris:6,d} tris | pivots={len(r.pivots_found):2d} | "
            f"mats={len(r.canonical_materials)} | {bbox_str}"
        )
        for err in r.errors:
            print(f"         ERROR: {err}")
        for warn in r.warnings:
            print(f"         WARN : {warn}")

    if total_budget_err:
        print(
            f"  [FAIL] Combined GLB size {total_bytes/(1024*1024):.2f}MB exceeds {MAX_TOTAL_BYTES/(1024*1024):.1f}MB cap!"
        )

    if tex_report is not None:
        t_stat = "PASS" if tex_report["ok"] else "FAIL"
        print(
            f"\n=== v17 Texture Audit ({t_stat}: {tex_report['totalCount']}/{tex_report['expectedTotalCount']} files | "
            f"env={tex_report['envCount']} ({tex_report['envBytes']/1024:.1f}KB) + "
            f"pbr={tex_report['pbrCount']} ({tex_report['pbrBytes']/1024:.1f}KB) = "
            f"{tex_report['totalBytes']/1024:.1f}KB / {tex_report['totalMB']:.2f}MB <= 2.00MB cap) ==="
        )
        for err in tex_report["errors"]:
            print(f"         ERROR: {err}")

    if all_pass:
        tex_tail = (
            f" | textures={tex_report['totalCount']}/{tex_report['expectedTotalCount']} ({tex_report['totalMB']:.2f}MB / 2.00MB cap)"
            if tex_report is not None
            else ""
        )
        print(
            f"GLB_AUDIT_PASS | {len(reports)}/{len(targets)} models valid | "
            f"{total_bytes/(1024*1024):.2f}MB / 5.50MB cap{tex_tail}"
        )
        return 0

    print(f"GLB_AUDIT_FAIL | {len(failed)} model(s) failed | textures_ok={tex_ok}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
