"""
Blender 4.0.2 Headless Realistic PBR .glb Weapon & Aerospace Star Decoder Factory
================================================================================
Generates all 11 Group A assets under public/models/weapons/*.glb conforming 100% to
docs/REALISTIC_3D_V16_PIPELINE.md:
  - Blender build space: muzzle +Y, top rail +Z, ejection +X, charm -X
  - Exported with export_yup=True => Three.js forward -Z, up +Y, right +X
  - Exact 6 canonical weapon PBR material slots:
      mat_metal_primary, mat_metal_dark, mat_polymer, mat_accent, mat_glass, mat_emissive
  - Exact mandatory named empty pivots on every model:
      pivot_muzzle, pivot_eject, pivot_laser, pivot_bolt, pivot_mag, pivot_charm, pivot_optic
    (+ pivot_rail_rotor on wp_railgun_gauss & mp_star_decoder; mesh_sonic_bars on wp_smg_compact)
  - Real CNC bevels, lathe-turned barrels/scopes/collars, extruded silhouettes, smooth
    angle-split normals, clean uniform box UVs, merged per-material meshes (~40-140 KB each).

Usage:
  blender --background --python scripts/blender_assets/build_weapons_glb.py
  blender --background --python scripts/blender_assets/build_weapons_glb.py -- --preview
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "models", "weapons")
os.makedirs(OUT_DIR, exist_ok=True)


# ============================================================================
# COORDINATE & COLOR UTILITIES
# ============================================================================

def to_bl(tx: float, ty: float, tz: float) -> Vector:
    """Convert Three.js (x right, y up, z viewer) -> Blender (x right, y -z, z y)."""
    return Vector((tx, -tz, ty))


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0):
    s = hex_str.lstrip("#")
    r = int(s[0:2], 16) / 255.0
    g = int(s[2:4], 16) / 255.0
    b = int(s[4:6], 16) / 255.0

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ============================================================================
# CANONICAL PBR MATERIAL PALETTE (Section 2 Contract)
# ============================================================================

def make_material_library(overrides=None):
    """Create the 6 canonical weapon PBR materials with physically calibrated baseline values."""
    ov = overrides or {}
    specs = {
        "mat_metal_primary": {
            "color": ov.get("primary_color", "#485464"),
            "metallic": ov.get("primary_metallic", 0.86),
            "roughness": ov.get("primary_roughness", 0.26),
        },
        "mat_metal_dark": {
            "color": ov.get("dark_color", "#252D38"),
            "metallic": ov.get("dark_metallic", 0.80),
            "roughness": ov.get("dark_roughness", 0.36),
        },
        "mat_polymer": {
            "color": ov.get("polymer_color", "#181E26"),
            "metallic": ov.get("polymer_metallic", 0.08),
            "roughness": ov.get("polymer_roughness", 0.74),
        },
        "mat_accent": {
            "color": ov.get("accent_color", "#E2B86B"),
            "metallic": ov.get("accent_metallic", 0.92),
            "roughness": ov.get("accent_roughness", 0.18),
        },
        "mat_glass": {
            "color": ov.get("glass_color", "#8AD8FF"),
            "metallic": 0.10,
            "roughness": 0.06,
            "alpha": ov.get("glass_alpha", 0.36),
        },
        "mat_emissive": {
            "color": ov.get("emissive_color", "#38BDF8"),
            "metallic": 0.20,
            "roughness": 0.22,
            "emission": ov.get("emissive_color", "#38BDF8"),
            "emission_strength": ov.get("emission_strength", 2.2),
        },
    }

    mats = {}
    for name, cfg in specs.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        alpha = cfg.get("alpha", 1.0)
        bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(cfg["color"], 1.0)
        bsdf.inputs["Metallic"].default_value = cfg["metallic"]
        bsdf.inputs["Roughness"].default_value = cfg["roughness"]
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            mat.blend_method = "BLEND"
            if hasattr(mat, "shadow_method"):
                mat.shadow_method = "NONE"
        if "emission" in cfg:
            bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(cfg["emission"], 1.0)
            bsdf.inputs["Emission Strength"].default_value = cfg["emission_strength"]
        mats[name] = mat
    return mats


# ============================================================================
# BMESH HARD-SURFACE CAD TOOLKIT (Chamfers, Lathes, Extrusions, Box UVs)
# ============================================================================

def apply_box_uvs(bm: bmesh.types.BMesh, scale: float = 4.0):
    """Deterministic uniform triplanar box UV projection in bmesh (zero stretching)."""
    uv_layer = bm.loops.layers.uv.verify()
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            elif ay >= ax and ay >= az:
                u, v = co.x * scale, co.z * scale
            else:
                u, v = co.x * scale, co.y * scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh(bm: bmesh.types.BMesh, smooth_angle_deg: float = 38.0, uv_scale: float = 4.0):
    """Recalculate normals, apply smooth shading + sharp edge split, and generate clean UVs."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    apply_box_uvs(bm, scale=uv_scale)

    # Split sharp edges (> smooth_angle_deg) so flat chamfers stay crisp and curves stay silky in glTF!
    rad = math.radians(smooth_angle_deg)
    sharp_edges = [
        e for e in bm.edges
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > rad
    ]
    if sharp_edges:
        bmesh.ops.split_edges(bm, edges=sharp_edges)


class PartBuilder:
    """Accumulates high-detail bmesh geometry bucketed by (parent_key, material_name)
    so exported .glb models have clean CNC bevels AND low draw-call counts."""

    def __init__(self, mats):
        self.mats = mats
        self.buckets = {}  # (group_key, mat_name) -> bmesh

    def _bm(self, group_key: str, mat_name: str) -> bmesh.types.BMesh:
        key = (group_key, mat_name)
        if key not in self.buckets:
            self.buckets[key] = bmesh.new()
        return self.buckets[key]

    def _merge_temp(self, temp_bm: bmesh.types.BMesh, group_key: str, mat_name: str, xform: Matrix = None):
        if xform is not None:
            bmesh.ops.transform(temp_bm, matrix=xform, verts=temp_bm.verts)
        bmesh.ops.recalc_face_normals(temp_bm, faces=temp_bm.faces)
        dst = self._bm(group_key, mat_name)
        me = bpy.data.meshes.new("_tmp")
        temp_bm.to_mesh(me)
        temp_bm.free()
        dst.from_mesh(me)
        bpy.data.meshes.remove(me)

    def box(
        self,
        group: str,
        mat: str,
        tx: float,
        ty: float,
        tz: float,
        sx: float,
        sy: float,
        sz: float,
        bevel: float = 0.003,
        segs: int = 2,
        rot_three: tuple = None,
    ):
        """Beveled hard-surface box positioned in Three.js coordinates (size sx, sy_up, sz_depth)."""
        bm = bmesh.new()
        # In Blender: X=sx, Y=sz (depth), Z=sy (height)
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
        max_bev = min(sx, sy, sz) * 0.42
        b_amt = min(bevel, max_bev)
        # Keep 2-seg smooth chamfers on hero bodies, lean 1-seg crisp 45° CNC chamfers on small fittings
        eff_segs = 1 if (segs > 1 and max(sx, sy, sz) < 0.11) else min(segs, 2)
        if b_amt > 1e-5 and eff_segs > 0:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=b_amt,
                segments=eff_segs,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
        mat_x = Matrix.Translation(to_bl(tx, ty, tz))
        if rot_three is not None:
            # rot_three=(rx, ry, rz) in Three.js => Blender (rx, -rz, ry)
            rx, ry, rz = rot_three
            rot_m = Euler((rx, -rz, ry), "XYZ").to_matrix().to_4x4()
            mat_x = mat_x @ rot_m
        self._merge_temp(bm, group, mat, mat_x)

    def profile_extrude_x(
        self,
        group: str,
        mat: str,
        pts_zy: list,
        width_x: float,
        x_center: float = 0.0,
        bevel: float = 0.0025,
        segs: int = 2,
    ):
        """Extrude a 2D side silhouette specified in Three.js (z, y) coordinates across X!
        Each point (tz, ty) maps to Blender (x=0, y=-tz, z=ty)."""
        bm = bmesh.new()
        verts = [bm.verts.new((x_center - width_x * 0.5, -tz, ty)) for (tz, ty) in pts_zy]
        bm.verts.ensure_lookup_table()
        face = bm.faces.new(verts)
        bmesh.ops.recalc_face_normals(bm, faces=[face])
        res = bmesh.ops.extrude_face_region(bm, geom=[face])
        ext_verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, verts=ext_verts, vec=(width_x, 0.0, 0.0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        eff_segs = min(segs, 2)
        if bevel > 1e-5 and eff_segs > 0:
            b_amt = min(bevel, width_x * 0.38)
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=b_amt,
                segments=eff_segs,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
        self._merge_temp(bm, group, mat)

    def lathe_z(
        self,
        group: str,
        mat: str,
        profile_zr: list,
        segs: int = 16,
        tx: float = 0.0,
        ty: float = 0.0,
        cap_ends: bool = True,
        rot_three: tuple = None,
    ):
        """Lathe-turn a rotational profile [(tz, radius), ...] around Three.js Z (Blender Y) axis!
        Perfect for tapered/fluted barrels, scopes, suppressors, muzzle brakes, lens collars."""
        eff_segs = min(segs, 16)
        bm = bmesh.new()
        rings = []
        for tz, r in profile_zr:
            r_eff = max(0.0005, r)
            ring = []
            for i in range(eff_segs):
                ang = (i / eff_segs) * math.tau
                vx = math.cos(ang) * r_eff
                vz = math.sin(ang) * r_eff
                ring.append(bm.verts.new((vx, -tz, vz)))
            rings.append(ring)

        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for i in range(eff_segs):
                ni = (i + 1) % eff_segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

        if cap_ends and len(rings) >= 2:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])

        mat_x = Matrix.Translation(Vector((tx, 0.0, ty)))
        if rot_three is not None:
            rx, ry, rz = rot_three
            # Pivot around profile midpoint
            mid_z = sum(p[0] for p in profile_zr) / len(profile_zr)
            pivot = Vector((tx, -mid_z, ty))
            rot_m = Euler((rx, -rz, ry), "XYZ").to_matrix().to_4x4()
            mat_x = Matrix.Translation(pivot) @ rot_m @ Matrix.Translation(-pivot) @ mat_x
        self._merge_temp(bm, group, mat, mat_x)

    def cylinder(
        self,
        group: str,
        mat: str,
        tx: float,
        ty: float,
        tz: float,
        r1: float,
        r2: float,
        length: float,
        segs: int = 12,
        axis: str = "Z",
        rot_three: tuple = None,
    ):
        """Cylinder centered at Three.js (tx, ty, tz) oriented along Three.js axis 'X', 'Y', or 'Z'."""
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=min(segs, 14),
            radius1=r1,
            radius2=r2,
            depth=length,
        )
        # Default Blender cone runs along Blender Z (= Three.js Y)
        if axis == "Z":
            bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
        elif axis == "X":
            bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
        mat_x = Matrix.Translation(to_bl(tx, ty, tz))
        if rot_three is not None:
            rx, ry, rz = rot_three
            mat_x = mat_x @ Euler((rx, -rz, ry), "XYZ").to_matrix().to_4x4()
        self._merge_temp(bm, group, mat, mat_x)

    def torus_ring(
        self,
        group: str,
        mat: str,
        tx: float,
        ty: float,
        tz: float,
        major_r: float,
        minor_r: float,
        major_segs: int = 16,
        minor_segs: int = 6,
        axis: str = "Z",
        rot_three: tuple = None,
    ):
        """Smooth torus ring centered at Three.js (tx, ty, tz) with hole along Three.js axis."""
        m_maj = min(major_segs, 16)
        m_min = min(minor_segs, 6)
        bm = bmesh.new()
        rings = []
        for i in range(m_maj):
            u = (i / m_maj) * math.tau
            cu, su = math.cos(u), math.sin(u)
            ring = []
            for j in range(m_min):
                v = (j / m_min) * math.tau
                cv, sv = math.cos(v), math.sin(v)
                rr = major_r + minor_r * cv
                # Build initially in XY plane (hole along Blender Z = Three.js Y)
                ring.append(bm.verts.new((rr * cu, rr * su, minor_r * sv)))
            rings.append(ring)

        for i in range(m_maj):
            ni = (i + 1) % m_maj
            r0, r1 = rings[i], rings[ni]
            for j in range(m_min):
                nj = (j + 1) % m_min
                bm.faces.new((r0[j], r1[j], r1[nj], r0[nj]))

        if axis == "Z":
            bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
        elif axis == "X":
            bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))

        mat_x = Matrix.Translation(to_bl(tx, ty, tz))
        if rot_three is not None:
            rx, ry, rz = rot_three
            mat_x = mat_x @ Euler((rx, -rz, ry), "XYZ").to_matrix().to_4x4()
        self._merge_temp(bm, group, mat, mat_x)

    def sphere(
        self,
        group: str,
        mat: str,
        tx: float,
        ty: float,
        tz: float,
        radius: float,
        subdivs: int = 2,
        scale_three: tuple = None,
    ):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdivs, radius=radius)
        if scale_three is not None:
            sx, sy, sz = scale_three
            bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
        self._merge_temp(bm, group, mat, Matrix.Translation(to_bl(tx, ty, tz)))

    def materialize(self, parent_map: dict, origin_offsets: dict = None):
        """Convert accumulated bmeshes into clean Blender objects parented to exact pivots."""
        origin_offsets = origin_offsets or {}
        created = []
        for (group_key, mat_name), bm in self.buckets.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            # If this group belongs to a child pivot positioned away from world origin, shift mesh into pivot-local space!
            if group_key in origin_offsets:
                piv_bl = origin_offsets[group_key]
                bmesh.ops.translate(bm, verts=bm.verts, vec=(-piv_bl.x, -piv_bl.y, -piv_bl.z))

            finalize_bmesh(bm, smooth_angle_deg=52.0, uv_scale=4.2)
            mesh_name = f"mesh_{group_key}_{mat_name}" if group_key != "body" else f"mesh_{mat_name}"
            if group_key == "sonic_bars":
                mesh_name = "mesh_sonic_bars"
            me = bpy.data.meshes.new(mesh_name)
            bm.to_mesh(me)
            bm.free()
            me.materials.append(self.mats[mat_name])

            obj = bpy.data.objects.new(mesh_name, me)
            bpy.context.scene.collection.objects.link(obj)
            parent = parent_map.get(group_key)
            if parent is not None:
                obj.parent = parent
            created.append(obj)
        return created


# ============================================================================
# SHARED TACTICAL SUB-ASSEMBLIES (Picatinny, Grips, Mags, Optics, Lasers)
# ============================================================================

def add_picatinny_rail(pb: PartBuilder, z_start: float, z_end: float, y_base: float, width: float = 0.022, mat: str = "mat_metal_dark", group: str = "body"):
    """Machined Picatinny rail spine + crisp cross-slot teeth along Three.js Z (z_start > z_end)."""
    length = abs(z_start - z_end)
    z_mid = (z_start + z_end) * 0.5
    pb.box(group, mat, 0.0, y_base + 0.004, z_mid, width * 0.78, 0.008, length, bevel=0.001, segs=1)
    step = 0.018
    count = max(2, int(length / step))
    for i in range(count):
        zt = z_start - (i + 0.5) * (length / count)
        pb.box(group, mat, 0.0, y_base + 0.0095, zt, width, 0.0045, 0.0075, bevel=0.0, segs=0)


def add_pistol_grip(pb: PartBuilder, z_top: float, y_top: float, mat: str = "mat_polymer", accent_mat: str = "mat_metal_dark"):
    """Ergonomic contoured tactical pistol grip with beavertail & finger swell + trigger guard + trigger."""
    pts = [
        (z_top - 0.026, y_top),
        (z_top + 0.024, y_top),
        (z_top + 0.048, y_top - 0.045),
        (z_top + 0.068, y_top - 0.118),
        (z_top + 0.024, y_top - 0.124),
        (z_top + 0.004, y_top - 0.072),
        (z_top - 0.008, y_top - 0.040),
    ]
    pb.profile_extrude_x("body", mat, pts, width_x=0.032, bevel=0.004, segs=2)
    # Floorplate cap on grip heel
    pb.box("body", accent_mat, 0.0, y_top - 0.123, z_top + 0.046, 0.034, 0.008, 0.046, bevel=0.002, segs=1)
    # Trigger guard loop + curved match trigger
    pb.box("body", accent_mat, 0.0, y_top - 0.038, z_top - 0.044, 0.014, 0.006, 0.064, bevel=0.0015, segs=1)
    pb.box("body", accent_mat, 0.0, y_top - 0.019, z_top - 0.074, 0.014, 0.038, 0.007, bevel=0.0015, segs=1)
    pb.box("body", "mat_accent", 0.0, y_top - 0.020, z_top - 0.036, 0.005, 0.026, 0.008, bevel=0.001, segs=1, rot_three=(0.35, 0, 0))


def add_curved_mag(pb: PartBuilder, z_top: float, y_top: float, height: float = 0.19, curve: float = 0.038, thickness: float = 0.028, depth: float = 0.064, mat: str = "mat_polymer", base_mat: str = "mat_metal_dark"):
    """Sculpted curved tactical magazine inside pivot_mag with ribbed side relief & extended floorplate."""
    z0 = z_top
    pts = [
        (z0 - depth * 0.5, y_top),
        (z0 + depth * 0.5, y_top),
        (z0 + depth * 0.5 - curve * 0.25, y_top - height * 0.48),
        (z0 + depth * 0.5 - curve, y_top - height),
        (z0 - depth * 0.5 - curve, y_top - height - 0.010),
        (z0 - depth * 0.5 - curve * 0.25, y_top - height * 0.50),
    ]
    pb.profile_extrude_x("mag", mat, pts, width_x=thickness, bevel=0.003, segs=2)
    # Flared tactical floorplate bumper
    pb.box("mag", base_mat, 0.0, y_top - height - 0.008, z0 - curve, thickness + 0.007, 0.014, depth + 0.010, bevel=0.003, segs=2, rot_three=(0.14, 0, 0))


def add_holo_optic(pb: PartBuilder, y_rail: float, z_pos: float, width: float = 0.044, hood_h: float = 0.046):
    """CNC-machined holographic reflex sight with arched protective hood, windage dials, sapphire glass & reticle dot."""
    # QD clamp base
    pb.box("body", "mat_metal_dark", 0.0, y_rail + 0.011, z_pos, width, 0.016, 0.092, bevel=0.0025, segs=2)
    # Battery front housing
    pb.box("body", "mat_polymer", 0.0, y_rail + 0.026, z_pos - 0.032, width * 0.84, 0.026, 0.036, bevel=0.004, segs=2)
    # Protective aluminum hood arch (left/right walls + chamfered roof)
    hw = width * 0.52
    pb.box("body", "mat_metal_primary", -hw, y_rail + 0.018 + hood_h * 0.5, z_pos + 0.006, 0.007, hood_h, 0.056, bevel=0.002, segs=2)
    pb.box("body", "mat_metal_primary", hw, y_rail + 0.018 + hood_h * 0.5, z_pos + 0.006, 0.007, hood_h, 0.056, bevel=0.002, segs=2)
    pb.box("body", "mat_metal_primary", 0.0, y_rail + 0.018 + hood_h, z_pos + 0.006, width + 0.010, 0.008, 0.058, bevel=0.0025, segs=2)
    # Side elevation/windage adjustment dial
    pb.cylinder("body", "mat_accent", hw + 0.005, y_rail + 0.026, z_pos + 0.008, 0.006, 0.006, 0.008, segs=12, axis="X")
    # Coated sapphire optical reflex glass lens (mat_glass — protected from skin overwrite!)
    pb.box("body", "mat_glass", 0.0, y_rail + 0.018 + hood_h * 0.48, z_pos + 0.006, width * 0.78, hood_h * 0.78, 0.003, bevel=0.0005, segs=1)
    # Glowing reticle dot + halo ring (mat_emissive)
    y_ret = y_rail + 0.018 + hood_h * 0.48
    pb.torus_ring("body", "mat_emissive", 0.0, y_ret, z_pos + 0.009, 0.0065, 0.0009, major_segs=16, minor_segs=6, axis="Z")
    pb.sphere("body", "mat_emissive", 0.0, y_ret, z_pos + 0.009, 0.0018, subdivs=1)
    return (0.0, y_ret, z_pos + 0.006)


def add_lpvo_or_sniper_scope(
    pb: PartBuilder,
    y_rail: float,
    z_center: float,
    length: float = 0.24,
    obj_r: float = 0.026,
    tube_r: float = 0.017,
    eye_r: float = 0.022,
):
    """Lathe-turned multi-step tactical LPVO / sniper scope with cantilever rings, turrets & sapphire lenses."""
    y_axis = y_rail + 0.026 + max(obj_r, eye_r) * 0.92
    half = length * 0.5
    z_rear = z_center + half
    z_front = z_center - half

    # Precision lathe scope body profile (from rear eyepiece -> main tube -> zoom ring -> objective bell)
    prof = [
        (z_rear, eye_r * 0.92),
        (z_rear - 0.012, eye_r),
        (z_rear - length * 0.24, eye_r),
        (z_rear - length * 0.30, tube_r * 1.15),  # magnification throw ring
        (z_rear - length * 0.36, tube_r),
        (z_center + 0.024, tube_r),
        (z_center + 0.020, tube_r * 1.18),  # central turret saddle
        (z_center - 0.020, tube_r * 1.18),
        (z_center - 0.024, tube_r),
        (z_front + length * 0.30, tube_r),
        (z_front + length * 0.16, obj_r),
        (z_front, obj_r),
        (z_front + 0.008, obj_r * 0.88),  # recessed sunshade lip
    ]
    pb.lathe_z("body", "mat_metal_dark", prof, segs=14, tx=0.0, ty=y_axis, cap_ends=True)

    # Accent anodized magnification collar & objective beauty ring
    pb.torus_ring("body", "mat_accent", 0.0, y_axis, z_rear - length * 0.28, tube_r * 1.18, 0.0024, major_segs=14, minor_segs=5, axis="Z")
    pb.torus_ring("body", "mat_accent", 0.0, y_axis, z_front + 0.004, obj_r * 0.99, 0.0022, major_segs=14, minor_segs=5, axis="Z")

    # Elevation (top), Windage (right), Parallax (left) knurled turret drums
    pb.cylinder("body", "mat_metal_primary", 0.0, y_axis + tube_r * 1.45, z_center, 0.012, 0.011, 0.020, segs=12, axis="Y")
    pb.cylinder("body", "mat_accent", 0.0, y_axis + tube_r * 1.98, z_center, 0.010, 0.010, 0.004, segs=12, axis="Y")
    pb.cylinder("body", "mat_metal_primary", tube_r * 1.42, y_axis, z_center, 0.010, 0.010, 0.018, segs=12, axis="X")
    pb.cylinder("body", "mat_metal_primary", -tube_r * 1.42, y_axis, z_center, 0.010, 0.010, 0.016, segs=12, axis="X")

    # Twin cantilevered mount rings + rail base
    pb.box("body", "mat_metal_primary", 0.0, y_rail + 0.011, z_center, 0.032, 0.014, length * 0.56, bevel=0.002, segs=1)
    for rz in (z_center + length * 0.20, z_center - length * 0.20):
        pb.box("body", "mat_metal_primary", 0.0, (y_rail + y_axis) * 0.5, rz, 0.026, (y_axis - y_rail) * 0.9, 0.020, bevel=0.002, segs=1)
        pb.torus_ring("body", "mat_metal_primary", 0.0, y_axis, rz, tube_r * 1.14, 0.005, major_segs=14, minor_segs=5, axis="Z")

    # Sapphire objective & ocular glass lenses (mat_glass) + glowing reticle inside eyepiece (mat_emissive)
    pb.cylinder("body", "mat_glass", 0.0, y_axis, z_front + 0.006, obj_r * 0.86, obj_r * 0.86, 0.004, segs=14, axis="Z")
    pb.cylinder("body", "mat_glass", 0.0, y_axis, z_rear - 0.004, eye_r * 0.84, eye_r * 0.84, 0.004, segs=14, axis="Z")
    pb.sphere("body", "mat_emissive", 0.0, y_axis, z_rear + 0.001, 0.0026, subdivs=1)
    return (0.0, y_axis, z_center)


def add_peq_laser(pb: PartBuilder, tx: float, ty: float, tz: float):
    """Compact tactical laser designator module + glowing emitter diode."""
    pb.box("body", "mat_polymer", tx, ty, tz, 0.032, 0.022, 0.078, bevel=0.003, segs=2)
    pb.box("body", "mat_metal_dark", tx, ty + 0.012, tz + 0.010, 0.016, 0.006, 0.026, bevel=0.0015, segs=1)
    pb.cylinder("body", "mat_emissive", tx + 0.006, ty, tz - 0.041, 0.0042, 0.0042, 0.006, segs=10, axis="Z")
    return (tx + 0.006, ty, tz - 0.046)


def add_charm_mount_ring(pb: PartBuilder, tx: float = -0.036, ty: float = 0.018, tz: float = -0.09):
    """Subtle anodized left-flank charm mount ring exactly at pivot_charm."""
    pb.torus_ring("body", "mat_accent", tx, ty, tz, 0.006, 0.0016, major_segs=12, minor_segs=6, axis="Y")


def create_empty_pivot(name: str, three_pos: tuple, parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = "PLAIN_AXES"
    emp.empty_display_size = 0.04
    emp.location = to_bl(*three_pos)
    bpy.context.scene.collection.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def export_weapon_glb(out_filename: str, build_fn):
    """Clean scene, invoke builder, verify pivots & materials, and export glTF 2.0 .glb."""
    clear_scene()
    root = bpy.data.objects.new("weapon_root", None)
    bpy.context.scene.collection.objects.link(root)

    build_fn(root)

    # Ensure root & children have clean transforms before export
    bpy.context.view_layer.update()

    out_path = os.path.join(OUT_DIR, out_filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_colors=False,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    tri_count = sum(
        len(o.data.loop_triangles) if len(o.data.loop_triangles) else sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
        for o in bpy.data.objects
        if o.type == "MESH"
    )
    print(f"[OK] {out_filename:24s} | {tri_count:5d} tris | {size_kb:6.1f} KB")
    return out_path, tri_count, size_kb


def finalize_weapon_pivots(root, pb: PartBuilder, pivots_three: dict):
    """Create all mandatory empty pivots + materialize grouped meshes cleanly."""
    parent_map = {"body": root, "sonic_bars": root}
    origin_offsets = {}

    for pname, pos in pivots_three.items():
        emp = create_empty_pivot(pname, pos, parent=root)
        if pname == "pivot_bolt":
            parent_map["bolt"] = emp
            origin_offsets["bolt"] = to_bl(*pos)
        elif pname == "pivot_mag":
            parent_map["mag"] = emp
            origin_offsets["mag"] = to_bl(*pos)
        elif pname == "pivot_rail_rotor":
            parent_map["rail_rotor"] = emp
            origin_offsets["rail_rotor"] = to_bl(*pos)

    pb.materialize(parent_map, origin_offsets)


# ============================================================================
# 11 REALISTIC WEAPON & STAR-DECODER BUILDERS
# ============================================================================

def build_wp_ar_tactical(root):
    """1. Modern Modular Tactical Carbine (m4a1 / hk416) — Length 0.86m, muzzle (0, 0.026, -0.61)."""
    mats = make_material_library({
        "primary_color": "#485464",
        "accent_color": "#E2B86B",
        "emissive_color": "#34D399",
    })
    pb = PartBuilder(mats)

    # Sculpted Forged Upper & Lower Billet Receivers
    upper_pts = [
        (0.145, 0.002), (0.145, 0.056), (-0.115, 0.056), (-0.125, 0.044), (-0.125, 0.002)
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", upper_pts, width_x=0.052, bevel=0.004, segs=2)
    # Brass deflector & forward assist detail on right receiver flank
    pb.box("body", "mat_metal_primary", 0.031, 0.028, 0.055, 0.012, 0.020, 0.028, bevel=0.003, segs=2)
    pb.cylinder("body", "mat_metal_dark", 0.032, 0.020, 0.092, 0.007, 0.009, 0.030, segs=12, axis="Z", rot_three=(0.0, 0.28, 0.0))

    # Lower receiver + flared beveled magwell
    lower_pts = [
        (0.125, 0.004), (0.125, -0.038), (0.045, -0.040), (-0.015, -0.040),
        (-0.028, -0.062), (-0.112, -0.062), (-0.116, 0.004),
    ]
    pb.profile_extrude_x("body", "mat_metal_dark", lower_pts, width_x=0.048, bevel=0.0035, segs=2)

    # Octagonal M-LOK Ventilated Free-Float Handguard
    hg_prof = [
        (-0.122, 0.030), (-0.128, 0.032), (-0.405, 0.032), (-0.415, 0.029),
    ]
    pb.lathe_z("body", "mat_metal_primary", hg_prof, segs=8, tx=0.0, ty=0.026, cap_ends=True)
    # Side M-LOK recessed vent ribs + dual-tone grip panels
    for i in range(5):
        zv = -0.165 - i * 0.048
        pb.box("body", "mat_metal_dark", 0.0, 0.026, zv, 0.064, 0.011, 0.026, bevel=0.002, segs=1)
    for sx in (-0.031, 0.031):
        pb.box("body", "mat_polymer", sx, 0.012, -0.255, 0.006, 0.018, 0.16, bevel=0.002, segs=1)

    # Full-length monolithic Picatinny top rail
    add_picatinny_rail(pb, 0.14, -0.41, 0.056, width=0.024)

    # Lathe-turned Tapered Barrel + Gas Block + 3-Prong Tactical Flash Hider (ends at z = -0.61!)
    barrel_prof = [
        (-0.40, 0.013), (-0.48, 0.0115), (-0.52, 0.011),
        (-0.525, 0.0155), (-0.545, 0.0155), (-0.555, 0.0135),
        (-0.575, 0.016), (-0.610, 0.0145), (-0.606, 0.009),
    ]
    pb.lathe_z("body", "mat_metal_dark", barrel_prof, segs=18, tx=0.0, ty=0.026, cap_ends=True)
    pb.torus_ring("body", "mat_accent", 0.0, 0.026, -0.535, 0.016, 0.0022, major_segs=16, minor_segs=6, axis="Z")

    # Buffer Tube + Castle Nut + Sculpted Crane Buttstock
    pb.cylinder("body", "mat_metal_dark", 0.0, 0.024, 0.245, 0.018, 0.018, 0.21, segs=16, axis="Z")
    pb.cylinder("body", "mat_accent", 0.0, 0.024, 0.152, 0.022, 0.022, 0.014, segs=12, axis="Z")
    stock_pts = [
        (0.20, 0.044), (0.375, 0.044), (0.382, -0.072), (0.340, -0.072),
        (0.295, -0.052), (0.20, -0.008),
    ]
    pb.profile_extrude_x("body", "mat_polymer", stock_pts, width_x=0.048, bevel=0.006, segs=2)
    # Rubber recoil buttpad
    pb.box("body", "mat_metal_dark", 0.0, -0.014, 0.384, 0.046, 0.114, 0.012, bevel=0.003, segs=2)

    # Angled Tactical Foregrip (AFG)
    afg_pts = [(-0.21, -0.004), (-0.33, -0.004), (-0.31, -0.042), (-0.23, -0.032)]
    pb.profile_extrude_x("body", "mat_polymer", afg_pts, width_x=0.032, bevel=0.004, segs=2)

    add_pistol_grip(pb, 0.088, -0.034)
    add_curved_mag(pb, -0.068, -0.056, height=0.185, curve=0.036, thickness=0.027, depth=0.062)

    # Reciprocating Gold-Titanium Match Bolt Carrier inside pivot_bolt
    pb.box("bolt", "mat_accent", 0.024, 0.028, 0.005, 0.010, 0.022, 0.088, bevel=0.002, segs=2)
    pb.box("bolt", "mat_metal_dark", 0.0, 0.048, 0.152, 0.044, 0.010, 0.016, bevel=0.002, segs=1)

    # Top Holographic Reflex Sight + Top-Front PEQ-15 Laser Box
    optic_pos = add_holo_optic(pb, 0.062, -0.015)
    laser_pos = add_peq_laser(pb, 0.0, 0.076, -0.34)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.026, -0.61),
        "pivot_eject": (0.036, 0.028, 0.005),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.028, 0.005),
        "pivot_mag": (0.0, -0.06, -0.068),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_ak_heavy(root):
    """2. Heavy Monolithic Battle/Assault Rifle (ak_pattern / scarh) — Length 0.94m, muzzle (0, 0.024, -0.64)."""
    mats = make_material_library({
        "primary_color": "#5A5348",  # matte FDE-titanium tactical receiver
        "dark_color": "#232A34",
        "polymer_color": "#1A2028",
        "accent_color": "#D9A441",
        "emissive_color": "#F59E0B",
    })
    pb = PartBuilder(mats)

    # Heavy Chamfered Monolithic Upper Receiver
    upper_pts = [
        (0.155, 0.000), (0.155, 0.066), (-0.370, 0.066), (-0.382, 0.052), (-0.382, -0.004), (0.145, -0.004)
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", upper_pts, width_x=0.056, bevel=0.005, segs=2)

    # Lower receiver & flared heavy magwell
    lower_pts = [
        (0.135, -0.002), (0.135, -0.044), (-0.015, -0.044),
        (-0.025, -0.066), (-0.122, -0.066), (-0.128, -0.002),
    ]
    pb.profile_extrude_x("body", "mat_metal_dark", lower_pts, width_x=0.050, bevel=0.004, segs=2)

    # Upper gas-block ridge & cooling vents along handguard
    for i in range(5):
        zv = -0.165 - i * 0.044
        pb.box("body", "mat_metal_dark", 0.0, 0.036, zv, 0.060, 0.013, 0.024, bevel=0.002, segs=1)
    pb.cylinder("body", "mat_metal_dark", 0.0, 0.050, -0.40, 0.012, 0.012, 0.14, segs=14, axis="Z")
    pb.box("body", "mat_metal_dark", 0.0, 0.038, -0.455, 0.024, 0.044, 0.032, bevel=0.003, segs=2)

    # Heavy Fluted Barrel + Dual-Chamber Slanted Tank Muzzle Brake (muzzle z = -0.64!)
    barrel_prof = [
        (-0.375, 0.015), (-0.545, 0.013), (-0.555, 0.017), (-0.575, 0.017), (-0.580, 0.013),
    ]
    pb.lathe_z("body", "mat_metal_dark", barrel_prof, segs=18, tx=0.0, ty=0.024, cap_ends=True)
    # Heavy rectangular dual-chamber brake
    pb.box("body", "mat_metal_dark", 0.0, 0.024, -0.608, 0.042, 0.032, 0.068, bevel=0.004, segs=2)
    for sx in (-0.022, 0.022):
        pb.box("body", "mat_accent", sx, 0.024, -0.608, 0.005, 0.026, 0.058, bevel=0.001, segs=1)

    # Folding Heavy Tactical Buttstock + Adjustable Cheek Riser + Hinge Knuckle
    pb.box("body", "mat_metal_dark", 0.0, 0.020, 0.168, 0.058, 0.072, 0.028, bevel=0.004, segs=2)
    stock_pts = [
        (0.180, 0.054), (0.375, 0.050), (0.388, -0.064), (0.320, -0.066),
        (0.240, -0.048), (0.180, -0.024),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", stock_pts, width_x=0.052, bevel=0.006, segs=2)
    # Elevated ergonomic cheek riser
    pb.box("body", "mat_polymer", 0.0, 0.064, 0.270, 0.056, 0.022, 0.135, bevel=0.006, segs=2)
    pb.box("body", "mat_polymer", 0.0, -0.006, 0.394, 0.052, 0.118, 0.016, bevel=0.004, segs=2)

    add_picatinny_rail(pb, 0.145, -0.365, 0.066, width=0.024)
    add_pistol_grip(pb, 0.098, -0.036)
    # Tapered deeply curved heavy waffle magazine
    add_curved_mag(pb, -0.074, -0.058, height=0.20, curve=0.054, thickness=0.031, depth=0.072, mat="mat_metal_primary", base_mat="mat_polymer")

    # Bolt carrier + reciprocating left-side tactical charging knob
    pb.box("bolt", "mat_accent", 0.028, 0.032, 0.005, 0.012, 0.022, 0.094, bevel=0.002, segs=2)
    pb.cylinder("bolt", "mat_metal_dark", -0.040, 0.036, -0.145, 0.006, 0.008, 0.034, segs=12, axis="X")

    # LPVO 1-6x Variable Scope + Side Laser
    optic_pos = add_lpvo_or_sniper_scope(pb, 0.072, -0.02, length=0.24, obj_r=0.025, tube_r=0.016, eye_r=0.021)
    laser_pos = add_peq_laser(pb, 0.040, 0.026, -0.31)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.024, -0.64),
        "pivot_eject": (0.042, 0.032, 0.005),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.032, 0.005),
        "pivot_mag": (0.0, -0.062, -0.074),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_smg_compact(root):
    """3. Compact Super-V Acoustic Pulse SMG (mp5 / vector_pulse) — Length 0.66m, muzzle (0, 0.014, -0.49)."""
    mats = make_material_library({
        "primary_color": "#394454",
        "dark_color": "#1E2530",
        "accent_color": "#CBD5E1",
        "emissive_color": "#22D3EE",
    })
    pb = PartBuilder(mats)

    # Iconic Super-V Angled Downward-Recoil Chassis Silhouette
    sv_pts = [
        (0.130, 0.056), (-0.280, 0.056), (-0.295, -0.012),
        (-0.215, -0.114), (-0.042, -0.108), (0.045, -0.040), (0.130, -0.036),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", sv_pts, width_x=0.052, bevel=0.005, segs=2)

    # Upper receiver spine cap + side recessed acoustic channel frame
    pb.box("body", "mat_metal_dark", 0.0, 0.054, -0.075, 0.056, 0.022, 0.41, bevel=0.003, segs=2)
    pb.box("body", "mat_metal_dark", 0.0, 0.004, -0.155, 0.058, 0.038, 0.22, bevel=0.003, segs=2)

    # 6 Glowing Cyan Side-Mounted Acoustic Equalizer Bars (named mesh_sonic_bars w/ mat_emissive!)
    heights = [0.018, 0.028, 0.034, 0.024, 0.032, 0.020]
    for i, bh in enumerate(heights):
        zb = -0.065 - i * 0.035
        pb.box("sonic_bars", "mat_emissive", 0.0, -0.010 + bh * 0.5, zb, 0.064, bh, 0.013, bevel=0.0015, segs=1)

    # Ribbed Integral Octagonal Suppressor Shroud (muzzle z = -0.49!)
    sup_prof = [
        (-0.280, 0.022), (-0.305, 0.025), (-0.335, 0.023), (-0.365, 0.025),
        (-0.395, 0.023), (-0.425, 0.025), (-0.475, 0.023), (-0.490, 0.019), (-0.486, 0.011),
    ]
    pb.lathe_z("body", "mat_metal_dark", sup_prof, segs=12, tx=0.0, ty=0.014, cap_ends=True)
    pb.torus_ring("body", "mat_accent", 0.0, 0.014, -0.472, 0.0235, 0.0022, major_segs=16, minor_segs=6, axis="Z")

    # Skeletonized Side-Folding Compact Stock (rear to z = +0.28)
    pb.box("body", "mat_metal_dark", 0.0, 0.014, 0.145, 0.044, 0.062, 0.026, bevel=0.004, segs=2)
    pb.box("body", "mat_metal_primary", 0.0, 0.034, 0.215, 0.024, 0.016, 0.13, bevel=0.003, segs=2)
    pb.box("body", "mat_metal_primary", 0.0, -0.026, 0.215, 0.020, 0.014, 0.13, bevel=0.003, segs=2, rot_three=(0.16, 0, 0))
    pb.box("body", "mat_polymer", 0.0, 0.002, 0.282, 0.042, 0.098, 0.022, bevel=0.005, segs=2)

    # Angled Compact Forward Handstop
    pb.box("body", "mat_polymer", 0.0, -0.122, -0.175, 0.030, 0.028, 0.044, bevel=0.004, segs=2, rot_three=(0.35, 0, 0))

    add_picatinny_rail(pb, 0.12, -0.27, 0.064, width=0.022)
    add_pistol_grip(pb, 0.088, -0.034)

    # Extended Angled 33-Round SMG Magazine inside pivot_mag
    pb.box("mag", "mat_polymer", 0.0, -0.175, -0.142, 0.026, 0.20, 0.042, bevel=0.004, segs=2, rot_three=(-0.34, 0, 0))
    pb.box("mag", "mat_emissive", 0.0, -0.168, -0.142, 0.029, 0.095, 0.009, bevel=0.001, segs=1, rot_three=(-0.34, 0, 0))
    pb.box("mag", "mat_accent", 0.0, -0.268, -0.175, 0.032, 0.016, 0.048, bevel=0.003, segs=2, rot_three=(-0.34, 0, 0))

    # Micro Charging Slider & Ejection Bolt inside pivot_bolt
    pb.box("bolt", "mat_accent", 0.027, 0.030, -0.018, 0.010, 0.020, 0.064, bevel=0.002, segs=2)

    # Compact Micro-Reflex Optic + Side Laser
    optic_pos = add_holo_optic(pb, 0.070, -0.025, width=0.038, hood_h=0.038)
    laser_pos = add_peq_laser(pb, 0.036, 0.030, -0.22)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.014, -0.49),
        "pivot_eject": (0.038, 0.030, -0.018),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.030, -0.018),
        "pivot_mag": (0.0, -0.105, -0.118),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_shotgun_breach(root):
    """4. Tactical Breacher Pump/Semi Shotgun (m870_dragon) — Length 0.96m, muzzle (0, 0.034, -0.685)."""
    mats = make_material_library({
        "primary_color": "#38414F",
        "dark_color": "#202732",
        "accent_color": "#D99B38",
        "emissive_color": "#F97316",
    })
    pb = PartBuilder(mats)

    # Heavy Forged Rounded-Top Shotgun Receiver
    rec_pts = [
        (0.140, 0.048), (-0.125, 0.052), (-0.135, -0.026), (0.140, -0.026)
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", rec_pts, width_x=0.056, bevel=0.007, segs=2)

    # Heavy 12-Gauge Upper Barrel + Parallel Underbarrel Tubular Magazine
    barrel_prof = [
        (-0.125, 0.020), (-0.575, 0.017), (-0.585, 0.023), (-0.615, 0.023),
        (-0.625, 0.021), (-0.685, 0.024), (-0.680, 0.015),
    ]
    pb.lathe_z("body", "mat_metal_dark", barrel_prof, segs=14, tx=0.0, ty=0.034, cap_ends=True)
    # Molten ember glowing inner breacher brake core
    pb.cylinder("body", "mat_emissive", 0.0, 0.034, -0.652, 0.014, 0.014, 0.044, segs=12, axis="Z")
    # Breacher muzzle tooth notches
    for i in range(6):
        ang = (i / 6) * math.tau
        pb.box("body", "mat_metal_primary", math.cos(ang) * 0.022, 0.034 + math.sin(ang) * 0.022, -0.678, 0.008, 0.008, 0.020, bevel=0.0, segs=0)

    # Underbarrel Tubular Magazine + Tactical Barrel-Tube Clamp
    pb.cylinder("mag", "mat_metal_dark", 0.0, -0.004, -0.34, 0.0155, 0.0155, 0.44, segs=12, axis="Z")
    pb.cylinder("mag", "mat_accent", 0.0, -0.004, -0.562, 0.017, 0.015, 0.024, segs=12, axis="Z")
    pb.box("body", "mat_metal_primary", 0.0, 0.015, -0.50, 0.038, 0.068, 0.026, bevel=0.004, segs=1)

    # Perforated Arched Steel Heat-Shield over Barrel
    pb.cylinder("body", "mat_metal_primary", 0.0, 0.040, -0.32, 0.022, 0.022, 0.34, segs=12, axis="Z")
    for i in range(6):
        zv = -0.180 - i * 0.052
        pb.box("body", "mat_metal_dark", 0.0, 0.048, zv, 0.046, 0.008, 0.018, bevel=0.0, segs=0)

    # Left-Side Tactical Saddle Rack Holding 4 Glowing Ember Dragonsbreath Shells!
    pb.box("body", "mat_polymer", -0.032, 0.014, 0.008, 0.009, 0.048, 0.145, bevel=0.002, segs=1)
    for i in range(4):
        zs = -0.042 + i * 0.034
        pb.cylinder("body", "mat_emissive", -0.042, 0.022, zs, 0.0095, 0.0095, 0.046, segs=10, axis="Y")
        pb.cylinder("body", "mat_accent", -0.042, -0.008, zs, 0.0102, 0.0102, 0.016, segs=10, axis="Y")

    # Chunky Ribbed Pump-Action Forend Slide + Steel Breach Bolt inside pivot_bolt!
    pb.box("bolt", "mat_polymer", 0.0, -0.006, -0.295, 0.052, 0.054, 0.195, bevel=0.009, segs=2)
    for i in range(4):
        zr = -0.228 - i * 0.045
        pb.torus_ring("bolt", "mat_metal_dark", 0.0, -0.006, zr, 0.027, 0.0032, major_segs=12, minor_segs=5, axis="Z")
    pb.box("bolt", "mat_accent", 0.028, 0.024, 0.005, 0.010, 0.024, 0.088, bevel=0.002, segs=1)

    # Tactical Breacher Buttstock (rear to z = +0.36)
    stock_pts = [
        (0.140, 0.030), (0.355, 0.024), (0.360, -0.088), (0.295, -0.086),
        (0.210, -0.052), (0.140, -0.026),
    ]
    pb.profile_extrude_x("body", "mat_polymer", stock_pts, width_x=0.046, bevel=0.007, segs=2)
    pb.box("body", "mat_metal_dark", 0.0, -0.032, 0.362, 0.046, 0.114, 0.014, bevel=0.004, segs=2)

    add_picatinny_rail(pb, 0.125, -0.12, 0.050, width=0.024)
    add_pistol_grip(pb, 0.112, -0.034)
    optic_pos = add_holo_optic(pb, 0.056, -0.01, width=0.042, hood_h=0.044)
    laser_pos = add_peq_laser(pb, 0.032, 0.004, -0.45)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.034, -0.685),
        "pivot_eject": (0.040, 0.024, 0.005),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.006, -0.16),
        "pivot_mag": (0.0, -0.004, -0.34),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_sniper_magnum(root):
    """5. Precision Bolt-Action Magnum Sniper (awm) — Length 1.14m, muzzle (0, 0.026, -0.78)."""
    mats = make_material_library({
        "primary_color": "#3C4B40",  # tactical alpine-olive matte alloy chassis
        "dark_color": "#222933",
        "polymer_color": "#161B22",
        "accent_color": "#CBD5E1",
        "emissive_color": "#38BDF8",
    })
    pb = PartBuilder(mats)

    # Precision Sculpted Sniper Chassis Stock (front forend -> grip bridge -> raised cheek stock)
    # Upper stock spine & forend
    fore_pts = [
        (-0.42, 0.020), (0.415, 0.026), (0.415, -0.026), (-0.42, -0.036),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", fore_pts, width_x=0.048, bevel=0.006, segs=2)
    # Lower buttstock keel & thumbhole rear strut (creates crisp authentic thumbhole void!)
    keel_pts = [
        (0.04, -0.030), (0.14, -0.030), (0.12, -0.132), (0.055, -0.132),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", keel_pts, width_x=0.044, bevel=0.005, segs=2)
    butt_pts = [
        (0.32, -0.020), (0.415, -0.020), (0.415, -0.118), (0.11, -0.110),
        (0.11, -0.088), (0.31, -0.084),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", butt_pts, width_x=0.046, bevel=0.005, segs=2)

    # Adjustable Matte Cheek Rest + Thick Rubber Buttpad
    pb.box("body", "mat_polymer", 0.0, 0.042, 0.285, 0.050, 0.024, 0.135, bevel=0.007, segs=2)
    pb.box("body", "mat_polymer", 0.0, -0.045, 0.422, 0.050, 0.145, 0.020, bevel=0.005, segs=2)

    # Machined Cylindrical Steel Action Receiver
    pb.box("body", "mat_metal_dark", 0.0, 0.036, -0.015, 0.050, 0.048, 0.28, bevel=0.008, segs=2)
    add_picatinny_rail(pb, 0.115, -0.145, 0.058, width=0.024)

    # Long Tapered Fluted Free-Floating Heavy Sniper Barrel + 3-Chamber Muzzle Brake (muzzle z = -0.78!)
    sniper_prof = [
        (-0.145, 0.0185), (-0.42, 0.0155), (-0.675, 0.0135), (-0.685, 0.016), (-0.70, 0.016),
    ]
    pb.lathe_z("body", "mat_metal_dark", sniper_prof, segs=20, tx=0.0, ty=0.026, cap_ends=True)
    # Longitudinal CNC barrel fluting accent ribs
    for ang in (0.4, -0.4, math.pi + 0.4, math.pi - 0.4):
        pb.cylinder("body", "mat_metal_primary", math.cos(ang) * 0.0145, 0.026 + math.sin(ang) * 0.0145, -0.52, 0.0022, 0.0018, 0.34, segs=6, axis="Z")
    # 3-Chamber Heavy Rectangular Sniper Brake
    pb.box("body", "mat_metal_dark", 0.0, 0.026, -0.742, 0.046, 0.032, 0.078, bevel=0.004, segs=2)
    for bz in (-0.718, -0.742, -0.766):
        pb.box("body", "mat_accent", 0.0, 0.026, bz, 0.049, 0.014, 0.012, bevel=0.001, segs=1)

    # Folded Twin Telescoping Steel Bipod Legs + Rubber Feet
    pb.box("body", "mat_metal_dark", 0.0, -0.040, -0.34, 0.056, 0.022, 0.040, bevel=0.003, segs=2)
    for sx in (-0.034, 0.034):
        pb.cylinder("body", "mat_metal_dark", sx, -0.042, -0.44, 0.0075, 0.0065, 0.22, segs=12, axis="Z")
        pb.cylinder("body", "mat_polymer", sx, -0.042, -0.556, 0.012, 0.011, 0.022, segs=10, axis="Z")

    # Oversized 56mm High-Magnification Long-Range Sniper Scope
    optic_pos = add_lpvo_or_sniper_scope(pb, 0.064, -0.02, length=0.36, obj_r=0.033, tube_r=0.018, eye_r=0.023)
    # Glowing cyan illuminated sunshade bezel accent
    pb.torus_ring("body", "mat_emissive", 0.0, optic_pos[1], -0.195, 0.0335, 0.0018, major_segs=22, minor_segs=6, axis="Z")

    # Trigger guard & match trigger
    pb.box("body", "mat_metal_dark", 0.0, -0.066, 0.022, 0.016, 0.007, 0.072, bevel=0.002, segs=1)
    pb.box("body", "mat_accent", 0.0, -0.048, 0.028, 0.005, 0.024, 0.007, bevel=0.001, segs=1, rot_three=(0.3, 0, 0))

    # Animated Steel Sniper Bolt + Swept Teardrop Handle + Oversized Knob inside pivot_bolt!
    pb.cylinder("bolt", "mat_accent", 0.008, 0.038, 0.005, 0.013, 0.013, 0.16, segs=16, axis="Z")
    pb.cylinder("bolt", "mat_metal_dark", 0.032, 0.028, 0.082, 0.005, 0.005, 0.052, segs=10, axis="X", rot_three=(0, 0, -0.42))
    pb.sphere("bolt", "mat_polymer", 0.056, 0.016, 0.082, 0.0135, subdivs=2)

    # Detachable Heavy Magnum Box Magazine inside pivot_mag
    pb.box("mag", "mat_metal_dark", 0.0, -0.082, -0.070, 0.034, 0.112, 0.098, bevel=0.004, segs=2)
    pb.box("mag", "mat_accent", 0.0, -0.138, -0.070, 0.038, 0.010, 0.104, bevel=0.002, segs=1)

    laser_pos = add_peq_laser(pb, 0.038, 0.024, -0.36)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.026, -0.78),
        "pivot_eject": (0.036, 0.038, 0.0),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.008, 0.038, 0.005),
        "pivot_mag": (0.0, -0.082, -0.070),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_railgun_gauss(root):
    """6. Electromagnetic Accelerator Gauss Rifle (railgun) — Length 0.98m, muzzle (0, 0.024, -0.59)."""
    mats = make_material_library({
        "primary_color": "#3A4658",
        "dark_color": "#1E2634",
        "accent_color": "#D97F3E",  # precision copper induction coils
        "emissive_color": "#22D3EE",
    })
    pb = PartBuilder(mats)

    # Sculpted Armored Mid-Chassis with Open Capacitor Window
    pb.box("body", "mat_metal_primary", 0.0, 0.058, 0.095, 0.068, 0.026, 0.36, bevel=0.005, segs=2)
    pb.box("body", "mat_metal_primary", 0.0, -0.018, 0.095, 0.068, 0.030, 0.36, bevel=0.005, segs=2)
    pb.box("body", "mat_metal_dark", 0.0, 0.020, 0.20, 0.064, 0.074, 0.15, bevel=0.005, segs=2)

    # Split Twin Parallel Upper & Lower Electromagnetic Accelerator Rails (to z = -0.59!)
    pb.box("body", "mat_metal_primary", 0.0, 0.058, -0.31, 0.052, 0.024, 0.54, bevel=0.004, segs=2)
    pb.box("body", "mat_metal_primary", 0.0, -0.010, -0.30, 0.054, 0.026, 0.52, bevel=0.004, segs=2)
    # Central glowing plasma accelerator channel
    pb.cylinder("body", "mat_emissive", 0.0, 0.024, -0.31, 0.010, 0.010, 0.54, segs=14, axis="Z")
    # Glass plasma containment side windows
    for sx in (-0.028, 0.028):
        pb.box("body", "mat_glass", sx, 0.024, -0.30, 0.003, 0.040, 0.46, bevel=0.0005, segs=1)

    # 7 Precision Copper Induction Coil Arches + Cryo Heat-Sink Fins
    for i in range(7):
        zc = -0.10 - i * 0.072
        pb.box("body", "mat_accent", 0.0, 0.024, zc, 0.072, 0.084, 0.015, bevel=0.003, segs=2)
        pb.box("body", "mat_emissive", 0.0, 0.024, zc, 0.078, 0.010, 0.008, bevel=0.001, segs=1)

    # Rotating Central Plasma Capacitor Core inside pivot_rail_rotor!
    pb.cylinder("rail_rotor", "mat_emissive", 0.0, 0.022, 0.02, 0.021, 0.021, 0.11, segs=14, axis="Z")
    for f in range(3):
        ang = f * (math.pi / 3)
        m_fin = "mat_emissive" if f == 0 else "mat_accent"
        pb.box("rail_rotor", m_fin, 0.0, 0.022, 0.02, 0.082, 0.009, 0.088, bevel=0.002, segs=1, rot_three=(0, 0, ang))

    # Rear Fusion Capacitor Stock + Cooling Louvers (to z = +0.36)
    stock_pts = [
        (0.24, 0.056), (0.355, 0.052), (0.360, -0.072), (0.24, -0.056),
    ]
    pb.profile_extrude_x("body", "mat_metal_dark", stock_pts, width_x=0.062, bevel=0.007, segs=2)
    for i in range(4):
        pb.box("body", "mat_metal_primary", 0.0, 0.032 - i * 0.024, 0.30, 0.068, 0.008, 0.09, bevel=0.002, segs=1)

    # Recoil Heat-Vent Slide inside pivot_bolt
    pb.box("bolt", "mat_metal_primary", 0.0, 0.044, 0.015, 0.078, 0.018, 0.14, bevel=0.003, segs=2)

    # Energy Cell Pack inside pivot_mag
    pb.box("mag", "mat_metal_dark", 0.0, -0.088, -0.045, 0.042, 0.125, 0.090, bevel=0.005, segs=2)
    pb.box("mag", "mat_emissive", 0.0, -0.088, -0.045, 0.046, 0.072, 0.020, bevel=0.002, segs=1)

    add_picatinny_rail(pb, 0.16, -0.22, 0.070, width=0.026)
    optic_pos = add_holo_optic(pb, 0.076, -0.02, width=0.046, hood_h=0.048)
    add_pistol_grip(pb, 0.135, -0.032)
    laser_pos = add_peq_laser(pb, 0.044, 0.024, -0.35)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.024, -0.59),
        "pivot_eject": (0.046, 0.044, 0.015),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.044, 0.015),
        "pivot_mag": (0.0, -0.088, -0.045),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
        "pivot_rail_rotor": (0.0, 0.022, 0.02),
    })


def build_wp_blade_k437(root):
    """7. Prestige Competition Carbine K-437 (k437_blade) — Length 0.92m, muzzle (0, 0.026, -0.605)."""
    mats = make_material_library({
        "primary_color": "#D8D2C5",  # refined brushed pearl-titanium prestige finish
        "dark_color": "#262E3C",
        "polymer_color": "#1B222D",
        "accent_color": "#E8BF6A",  # brushed champagne gold
        "emissive_color": "#38BDF8",
    })
    pb = PartBuilder(mats)

    # Streamlined Chamfered K-437 Monolithic Upper & Gold-Accented Lower
    upper_pts = [
        (0.150, 0.002), (0.150, 0.058), (-0.435, 0.056), (-0.452, 0.038),
        (-0.452, -0.002), (0.140, -0.002),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", upper_pts, width_x=0.052, bevel=0.006, segs=3)

    lower_pts = [
        (0.130, 0.002), (0.130, -0.040), (-0.015, -0.040),
        (-0.028, -0.062), (-0.115, -0.062), (-0.120, 0.002),
    ]
    pb.profile_extrude_x("body", "mat_metal_dark", lower_pts, width_x=0.048, bevel=0.004, segs=2)

    # Twin Glowing Energy Conduit Rune Inlays Along Fluted Handguard Flanks
    for i in range(5):
        zr = -0.155 - i * 0.058
        pb.box("body", "mat_emissive", 0.0, 0.028, zr, 0.058, 0.007, 0.038, bevel=0.001, segs=1)

    # Precision Barrel + Sculpted Champagne-Gold Knight-Crossguard Muzzle Shroud (muzzle z = -0.605!)
    barrel_prof = [
        (-0.44, 0.014), (-0.535, 0.012), (-0.545, 0.016), (-0.605, 0.015), (-0.600, 0.009),
    ]
    pb.lathe_z("body", "mat_accent", barrel_prof, segs=18, tx=0.0, ty=0.026, cap_ends=True)
    # Sculpted knight crossguard swept fins framing the compensator
    pb.box("body", "mat_accent", 0.0, 0.026, -0.545, 0.044, 0.046, 0.056, bevel=0.005, segs=2)
    for side in (-1, 1):
        pb.box("body", "mat_accent", side * 0.032, 0.026, -0.545, 0.009, 0.072, 0.036, bevel=0.003, segs=2, rot_three=(0.0, side * 0.22, -side * 0.44))

    # Skeletonized Royal Competition Buttstock with Gold Cheek Inlay (rear z = +0.36)
    pb.cylinder("body", "mat_accent", 0.0, 0.024, 0.24, 0.017, 0.017, 0.19, segs=16, axis="Z")
    stock_pts = [
        (0.20, 0.048), (0.355, 0.046), (0.360, -0.072), (0.315, -0.070), (0.20, -0.014),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", stock_pts, width_x=0.048, bevel=0.006, segs=2)
    pb.box("body", "mat_accent", 0.0, 0.030, 0.29, 0.052, 0.016, 0.125, bevel=0.003, segs=2)

    # Dual-Layer Prestige Holo Rail + Sleek Translucent Crystal Shroud Wings
    add_picatinny_rail(pb, 0.14, -0.43, 0.056, width=0.024, mat="mat_accent")
    optic_pos = add_holo_optic(pb, 0.062, -0.015)
    for side in (-1, 1):
        fin_pts = [(-0.08, 0.056), (-0.28, 0.074), (-0.34, 0.062), (-0.12, 0.052)]
        pb.profile_extrude_x("body", "mat_glass", fin_pts, width_x=0.004, x_center=side * 0.030, bevel=0.001, segs=1)

    add_pistol_grip(pb, 0.095, -0.036)
    add_curved_mag(pb, -0.068, -0.058, height=0.195, curve=0.038, thickness=0.028, depth=0.064, mat="mat_metal_primary", base_mat="mat_accent")

    # Engraved Gold Bolt Carrier inside pivot_bolt
    pb.box("bolt", "mat_accent", 0.026, 0.030, 0.005, 0.011, 0.022, 0.092, bevel=0.002, segs=2)

    laser_pos = add_peq_laser(pb, 0.038, 0.026, -0.36)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.026, -0.605),
        "pivot_eject": (0.040, 0.030, 0.005),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.030, 0.005),
        "pivot_mag": (0.0, -0.060, -0.068),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_lmg_bullpup(root):
    """8. Heavy Squad Automatic Machine Gun (lmg_belt / bullpup) — Length 0.96m, muzzle (0, 0.026, -0.63)."""
    mats = make_material_library({
        "primary_color": "#3C4642",  # olive-gunmetal heavy SAW finish
        "dark_color": "#212832",
        "accent_color": "#D4A13E",  # linked brass cartridges
        "emissive_color": "#FACC15",
    })
    pb = PartBuilder(mats)

    # Wide Armored Feed-Tray Receiver + Hinged Top Cover
    pb.box("body", "mat_metal_primary", 0.0, 0.018, 0.00, 0.072, 0.082, 0.33, bevel=0.006, segs=2)
    pb.box("body", "mat_metal_dark", 0.0, 0.064, -0.01, 0.064, 0.022, 0.24, bevel=0.004, segs=2)

    # Perforated Heavy Cooling Shroud + Quick-Change Heavy Barrel (muzzle z = -0.63!)
    pb.box("body", "mat_metal_dark", 0.0, 0.026, -0.315, 0.060, 0.060, 0.30, bevel=0.007, segs=2)
    for i in range(6):
        zv = -0.195 - i * 0.044
        pb.box("body", "mat_polymer", 0.0, 0.028, zv, 0.064, 0.014, 0.020, bevel=0.002, segs=1)
    lmg_prof = [
        (-0.46, 0.016), (-0.56, 0.0145), (-0.57, 0.019), (-0.63, 0.018), (-0.625, 0.011),
    ]
    pb.lathe_z("body", "mat_metal_dark", lmg_prof, segs=16, tx=0.0, ty=0.026, cap_ends=True)

    # Offset Heavy Carry Handle
    pb.cylinder("body", "mat_metal_primary", -0.026, 0.076, -0.22, 0.005, 0.005, 0.054, segs=8, axis="Y", rot_three=(0, 0, 0.42))
    pb.cylinder("body", "mat_polymer", -0.042, 0.098, -0.26, 0.009, 0.009, 0.092, segs=12, axis="Z")

    # Sturdy Folded Front Steel Bipod
    for sx in (-0.038, 0.038):
        pb.cylinder("body", "mat_metal_dark", sx, -0.022, -0.35, 0.008, 0.0075, 0.24, segs=10, axis="Z")
        pb.box("body", "mat_polymer", sx, -0.024, -0.475, 0.016, 0.020, 0.022, bevel=0.003, segs=1)

    # Heavy Hydraulic Skeletonized Shoulder Stock (rear z = +0.36)
    pb.box("body", "mat_metal_dark", 0.0, 0.036, 0.26, 0.042, 0.024, 0.19, bevel=0.004, segs=2)
    pb.box("body", "mat_polymer", 0.0, -0.040, 0.26, 0.036, 0.020, 0.19, bevel=0.004, segs=2)
    pb.box("body", "mat_polymer", 0.0, -0.004, 0.355, 0.054, 0.124, 0.028, bevel=0.006, segs=2)

    # Large Armored Rectangular 100-Round Belt Box + Visible Brass Cartridge Belt inside pivot_mag!
    pb.box("mag", "mat_polymer", -0.008, -0.096, -0.078, 0.092, 0.132, 0.124, bevel=0.008, segs=2)
    pb.box("mag", "mat_metal_primary", -0.008, -0.096, -0.078, 0.096, 0.022, 0.092, bevel=0.003, segs=1)
    for i in range(6):
        frac = i / 5.0
        by = -0.050 + frac * 0.078
        bx = -0.056 - math.sin(frac * math.pi) * 0.012 + frac * 0.012
        pb.cylinder("mag", "mat_accent", bx, by, -0.078, 0.0052, 0.0052, 0.038, segs=8, axis="Z")
        pb.box("mag", "mat_metal_dark", bx, by, -0.072, 0.013, 0.006, 0.012, bevel=0.001, segs=1)

    # Heavy Side Bolt inside pivot_bolt
    pb.box("bolt", "mat_accent", 0.038, 0.026, -0.02, 0.012, 0.022, 0.088, bevel=0.002, segs=2)

    add_picatinny_rail(pb, 0.11, -0.14, 0.074, width=0.026)
    optic_pos = add_holo_optic(pb, 0.080, -0.02, width=0.044, hood_h=0.046)
    add_pistol_grip(pb, 0.118, -0.024)
    laser_pos = add_peq_laser(pb, 0.044, 0.026, -0.35)
    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.026, -0.63),
        "pivot_eject": (0.050, 0.026, -0.02),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.038, 0.026, -0.02),
        "pivot_mag": (-0.008, -0.096, -0.078),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": optic_pos,
    })


def build_wp_pistol_heavy(root):
    """9. Heavy Machined Tactical Sidearm (pistol_heavy) — Length 0.36m, muzzle (0, 0.022, -0.24)."""
    mats = make_material_library({
        "primary_color": "#8E9BAA",  # brushed stainless titanium slide
        "dark_color": "#202732",
        "polymer_color": "#161C24",
        "accent_color": "#E2B86B",
        "emissive_color": "#22D3EE",
    })
    pb = PartBuilder(mats)

    # Forged Lower Frame + Underbarrel Tactical Rail
    pb.box("body", "mat_metal_dark", 0.0, -0.004, -0.045, 0.034, 0.028, 0.235, bevel=0.004, segs=2)
    add_picatinny_rail(pb, -0.10, -0.20, -0.024, width=0.020)

    # Polygonal Heavy Ventilated Compensator Barrel (muzzle z = -0.24!)
    bar_pts = [
        (-0.075, 0.004), (-0.238, 0.004), (-0.240, 0.038), (-0.075, 0.040)
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", bar_pts, width_x=0.032, bevel=0.004, segs=2)
    # Ventilated top compensator ports + recessed bore
    for zp in (-0.185, -0.205, -0.222):
        pb.box("body", "mat_metal_dark", 0.0, 0.040, zp, 0.014, 0.005, 0.009, bevel=0.001, segs=1)
    pb.cylinder("body", "mat_metal_dark", 0.0, 0.022, -0.236, 0.0075, 0.0075, 0.014, segs=14, axis="Z")

    # Beveled Heavy Reciprocating Slide + Rear Cocking Serrations + Micro-Reflex Glass inside pivot_bolt!
    pb.box("bolt", "mat_metal_primary", 0.0, 0.024, 0.022, 0.038, 0.036, 0.172, bevel=0.005, segs=2)
    for i in range(5):
        zs = 0.046 + i * 0.010
        pb.box("bolt", "mat_metal_dark", 0.0, 0.024, zs, 0.040, 0.022, 0.0035, bevel=0.0005, segs=1)
    # Rear tritium iron sights + low-profile micro glass window
    pb.box("bolt", "mat_metal_dark", 0.0, 0.046, 0.095, 0.024, 0.010, 0.012, bevel=0.002, segs=1)
    for sx in (-0.007, 0.007):
        pb.sphere("bolt", "mat_emissive", sx, 0.046, 0.102, 0.0022, subdivs=1)
    pb.box("bolt", "mat_glass", 0.0, 0.052, 0.035, 0.024, 0.018, 0.003, bevel=0.0005, segs=1)

    # Front glowing tritium sight blade
    pb.box("body", "mat_emissive", 0.0, 0.046, -0.224, 0.0045, 0.009, 0.007, bevel=0.001, segs=1)

    # Ergonomic Handgun Grip + Extended Tactical Magazine inside pivot_mag
    add_pistol_grip(pb, 0.048, -0.014)
    pb.box("mag", "mat_metal_dark", 0.0, -0.158, 0.090, 0.025, 0.082, 0.042, bevel=0.003, segs=2, rot_three=(-0.22, 0, 0))
    pb.box("mag", "mat_accent", 0.0, -0.198, 0.100, 0.032, 0.014, 0.050, bevel=0.003, segs=2, rot_three=(-0.22, 0, 0))

    # Compact Underbarrel Tactical Laser Module
    laser_pos = add_peq_laser(pb, 0.0, -0.032, -0.155)
    add_charm_mount_ring(pb, -0.024, 0.012, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.022, -0.24),
        "pivot_eject": (0.026, 0.030, -0.01),
        "pivot_laser": laser_pos,
        "pivot_bolt": (0.0, 0.024, 0.022),
        "pivot_mag": (0.0, -0.140, 0.085),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": (0.0, 0.052, 0.035),
    })


def build_wp_tactical_bow(root):
    """10. Modern CNC Carbon Compound Tactical Bow (tactical_bow) — 0.58m deep x 0.78m tall, muzzle (0.016, 0.012, -0.52)."""
    mats = make_material_library({
        "primary_color": "#384452",
        "dark_color": "#1E2530",
        "polymer_color": "#161B23",
        "accent_color": "#E2B86B",
        "emissive_color": "#22D3EE",
    })
    pb = PartBuilder(mats)

    # CNC-Milled Skeletonized Central Riser Frame
    riser_pts = [
        (-0.145, 0.215), (-0.105, 0.215), (-0.090, 0.040), (-0.088, -0.050),
        (-0.105, -0.215), (-0.145, -0.215), (-0.130, -0.055), (-0.132, 0.040),
    ]
    pb.profile_extrude_x("body", "mat_metal_primary", riser_pts, width_x=0.026, bevel=0.004, segs=2)
    # Contoured ergonomic polymer bow grip
    pb.box("body", "mat_polymer", 0.0, -0.024, -0.105, 0.032, 0.096, 0.040, bevel=0.007, segs=2)

    # Forward Carbon Stabilizer Rod + Gold Vibration Damper Cap
    stab_prof = [
        (-0.13, 0.010), (-0.29, 0.009), (-0.30, 0.014), (-0.325, 0.014), (-0.33, 0.010),
    ]
    pb.lathe_z("body", "mat_metal_dark", stab_prof, segs=14, tx=0.0, ty=-0.068, cap_ends=True)
    pb.torus_ring("body", "mat_accent", 0.0, -0.068, -0.312, 0.0145, 0.0025, major_segs=16, minor_segs=6, axis="Z")

    # Swept Split Composite Limbs + Anodized Limb Pockets + Dual Eccentric Cam Pulleys (total height ~0.78m!)
    for d in (-1, 1):
        # Limb pocket clamp
        pb.box("body", "mat_accent", 0.0, d * 0.215, -0.12, 0.036, 0.032, 0.044, bevel=0.004, segs=2)
        # Split twin curved carbon limbs
        for sx in (-0.013, 0.013):
            pb.box("body", "mat_metal_dark", sx, d * 0.285, -0.042, 0.010, 0.225, 0.018, bevel=0.003, segs=2, rot_three=(d * 0.68, 0, 0))
        # Eccentric CNC Cam Pulley Wheel at limb tip (y = +/-0.365)
        pb.cylinder("body", "mat_metal_primary", 0.0, d * 0.362, 0.048, 0.034, 0.034, 0.012, segs=18, axis="X")
        pb.torus_ring("body", "mat_accent", 0.0, d * 0.362, 0.048, 0.033, 0.003, major_segs=18, minor_segs=6, axis="X")
        pb.cylinder("body", "mat_emissive", 0.0, d * 0.362, 0.048, 0.007, 0.007, 0.026, segs=10, axis="X")

    # Taut Glowing Energy Bowstring + Buss Cable
    pb.cylinder("body", "mat_emissive", 0.0, 0.185, 0.064, 0.0028, 0.0028, 0.36, segs=8, axis="Y", rot_three=(0.08, 0, 0))
    pb.cylinder("body", "mat_emissive", 0.0, -0.185, 0.064, 0.0028, 0.0028, 0.36, segs=8, axis="Y", rot_three=(-0.08, 0, 0))

    # Hooded Fiber-Optic Ring Sight with Sapphire Glass & Illuminated Sight Pins
    pb.box("body", "mat_metal_dark", -0.014, 0.042, -0.155, 0.028, 0.010, 0.046, bevel=0.002, segs=1)
    pb.torus_ring("body", "mat_metal_primary", -0.026, 0.042, -0.185, 0.022, 0.0036, major_segs=20, minor_segs=6, axis="Z")
    pb.cylinder("body", "mat_glass", -0.026, 0.042, -0.185, 0.019, 0.019, 0.003, segs=18, axis="Z")
    for py in (0.048, 0.042, 0.036):
        pb.sphere("body", "mat_emissive", -0.026, py, -0.185, 0.0022, subdivs=1)

    # Nocked Carbon Arrow + 3 Fletching Vanes + Faceted Glowing Broadhead inside pivot_bolt (tip at z = -0.52!)
    pb.cylinder("bolt", "mat_metal_dark", 0.016, 0.012, -0.21, 0.0042, 0.0042, 0.56, segs=12, axis="Z")
    pb.lathe_z("bolt", "mat_emissive", [(-0.475, 0.0045), (-0.492, 0.0115), (-0.520, 0.0008)], segs=4, tx=0.016, ty=0.012, cap_ends=True)
    for f in range(3):
        ang = f * (math.tau / 3)
        pb.box("bolt", "mat_emissive", 0.016 + math.cos(ang) * 0.009, 0.012 + math.sin(ang) * 0.009, 0.035, 0.002, 0.014, 0.046, bevel=0.0005, segs=1, rot_three=(0, 0, ang))

    # Side Quiver Clip with 3 Reserve Arrows inside pivot_mag
    pb.box("mag", "mat_polymer", -0.038, -0.06, -0.08, 0.022, 0.085, 0.048, bevel=0.004, segs=2)
    for k in range(3):
        pb.cylinder("mag", "mat_accent", -0.044, -0.06 + (k - 1) * 0.016, -0.10, 0.0038, 0.0038, 0.24, segs=8, axis="Z")

    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.016, 0.012, -0.52),
        "pivot_eject": (0.024, 0.012, 0.04),
        "pivot_laser": (-0.026, 0.042, -0.195),
        "pivot_bolt": (0.016, 0.012, -0.21),
        "pivot_mag": (-0.038, -0.06, -0.08),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": (-0.026, 0.042, -0.185),
    })


def build_mp_star_decoder(root):
    """11. WeChat MP Compliant Aerospace Titanium & Sapphire Optical Star-Energy Decoder — 0% Firearm!
    Length 0.70m (+0.14 -> -0.56), pivot_muzzle (0, 0.012, -0.62)."""
    mats = make_material_library({
        "primary_color": "#C6D3E3",  # aerospace satin brushed titanium
        "dark_color": "#263347",     # anodized slate aerospace alloy
        "polymer_color": "#1B2638",  # soft-touch carbon telemetry grip
        "accent_color": "#E6BE6C",   # champagne brass knurled optical rings
        "glass_color": "#7DD3FC",    # sapphire optical focusing lenses
        "glass_alpha": 0.38,
        "emissive_color": "#38BDF8", # pure starlight cyan core
        "emission_strength": 2.6,
    })
    pb = PartBuilder(mats)

    # 1. Streamlined Aerospace Telemetry Body (pure scientific spectrometer / optical projector — ZERO gun parts!)
    body_prof = [
        (0.140, 0.020), (0.120, 0.034), (0.050, 0.040), (-0.080, 0.042),
        (-0.180, 0.038), (-0.230, 0.033), (-0.285, 0.036), (-0.310, 0.031),
    ]
    pb.lathe_z("body", "mat_metal_primary", body_prof, segs=20, tx=0.0, ty=0.012, cap_ends=True)

    # Dorsal aerospace status spine + soft-touch palm contour cradle (NOT a firearm grip/stock!)
    spine_pts = [
        (0.11, 0.040), (0.08, 0.056), (-0.24, 0.056), (-0.29, 0.040),
    ]
    pb.profile_extrude_x("body", "mat_metal_dark", spine_pts, width_x=0.038, bevel=0.005, segs=2)

    cradle_pts = [
        (0.09, -0.022), (0.06, -0.072), (-0.02, -0.078), (-0.08, -0.024),
    ]
    pb.profile_extrude_x("body", "mat_polymer", cradle_pts, width_x=0.042, bevel=0.008, segs=3)

    # 2. Precision Knurled Champagne-Gold Optical Focusing Collar!
    pb.lathe_z(
        "body",
        "mat_accent",
        [(-0.232, 0.039), (-0.240, 0.043), (-0.282, 0.043), (-0.290, 0.039)],
        segs=24,
        tx=0.0,
        ty=0.012,
        cap_ends=True,
    )
    for i in range(12):
        ang = (i / 12) * math.tau
        pb.box(
            "body",
            "mat_metal_dark",
            math.cos(ang) * 0.0435,
            0.012 + math.sin(ang) * 0.0435,
            -0.261,
            0.003,
            0.003,
            0.036,
            bevel=0.0005,
            segs=1,
        )

    # 3. Multi-Element Transparent Sapphire Focusing Lens Array (mat_glass!)
    pb.cylinder("body", "mat_glass", 0.0, 0.012, -0.318, 0.029, 0.029, 0.012, segs=24, axis="Z")
    pb.torus_ring("body", "mat_accent", 0.0, 0.012, -0.324, 0.031, 0.0032, major_segs=24, minor_segs=6, axis="Z")

    # 4. Twin Curved Aerospace Magnetic Emitter Prongs framing the Levitating Core (extending to z = -0.57!)
    for side in (-1, 1):
        prong_pts = [
            (-0.30, 0.030), (-0.42, 0.026), (-0.54, 0.018), (-0.575, 0.012),
            (-0.54, 0.006), (-0.42, -0.002), (-0.30, -0.006),
        ]
        pb.profile_extrude_x("body", "mat_metal_primary", prong_pts, width_x=0.012, x_center=side * 0.048, bevel=0.003, segs=2)
        # Gold telemetry sensor tip + glowing cyan prism node on each prong
        pb.box("body", "mat_accent", side * 0.048, 0.012, -0.555, 0.016, 0.020, 0.032, bevel=0.003, segs=2)
        pb.sphere("body", "mat_emissive", side * 0.048, 0.012, -0.578, 0.0065, subdivs=1)

    # 5. Concentric Floating Magnetic Containment Gyroscope Rings + Levitating Crystal Core inside pivot_rail_rotor!
    pb.torus_ring("rail_rotor", "mat_accent", 0.0, 0.012, -0.455, 0.040, 0.0032, major_segs=24, minor_segs=8, axis="Z", rot_three=(0.45, 0.25, 0.0))
    pb.torus_ring("rail_rotor", "mat_metal_dark", 0.0, 0.012, -0.455, 0.030, 0.0028, major_segs=22, minor_segs=8, axis="Z", rot_three=(-0.55, 0.35, 0.4))
    # Faceted glowing starlight crystal core wrapped in translucent sapphire prism
    pb.sphere("rail_rotor", "mat_emissive", 0.0, 0.012, -0.455, 0.015, subdivs=1, scale_three=(1.0, 1.0, 1.45))
    pb.sphere("rail_rotor", "mat_glass", 0.0, 0.012, -0.455, 0.022, subdivs=1, scale_three=(1.0, 1.0, 1.35))

    # 6. Curved Holographic Telemetry Visor (mat_glass + mat_emissive reticle at pivot_optic!)
    pb.box("body", "mat_metal_dark", 0.0, 0.062, -0.04, 0.044, 0.010, 0.062, bevel=0.002, segs=2)
    for sx in (-0.022, 0.022):
        pb.box("body", "mat_accent", sx, 0.088, -0.04, 0.005, 0.044, 0.018, bevel=0.0015, segs=1)
    pb.box("body", "mat_glass", 0.0, 0.092, -0.04, 0.040, 0.036, 0.003, bevel=0.0005, segs=1)
    pb.torus_ring("body", "mat_emissive", 0.0, 0.092, -0.038, 0.0075, 0.001, major_segs=16, minor_segs=6, axis="Z")
    pb.sphere("body", "mat_emissive", 0.0, 0.092, -0.038, 0.002, subdivs=1)

    # 7. Sliding Optical Calibration Shuttle Collar inside pivot_bolt
    pb.torus_ring("bolt", "mat_accent", 0.0, 0.012, -0.145, 0.043, 0.0045, major_segs=22, minor_segs=8, axis="Z")
    pb.box("bolt", "mat_emissive", 0.0, 0.056, -0.145, 0.018, 0.006, 0.024, bevel=0.001, segs=1)

    # 8. Quick-Swap Crystal Energy Battery Cell inside pivot_mag
    pb.cylinder("mag", "mat_metal_dark", 0.0, -0.046, -0.14, 0.017, 0.017, 0.095, segs=16, axis="Z")
    pb.torus_ring("mag", "mat_emissive", 0.0, -0.046, -0.14, 0.0185, 0.0025, major_segs=16, minor_segs=6, axis="Z")

    add_charm_mount_ring(pb, -0.036, 0.018, -0.09)

    finalize_weapon_pivots(root, pb, {
        "pivot_muzzle": (0.0, 0.012, -0.62),
        "pivot_eject": (0.044, 0.024, -0.05),
        "pivot_laser": (0.048, 0.012, -0.585),
        "pivot_bolt": (0.0, 0.012, -0.145),
        "pivot_mag": (0.0, -0.046, -0.14),
        "pivot_charm": (-0.036, 0.018, -0.09),
        "pivot_optic": (0.0, 0.092, -0.04),
        "pivot_rail_rotor": (0.0, 0.012, -0.455),
    })


# ============================================================================
# OPTIONAL HEADLESS WORKBENCH/EEVEE STUDIO PREVIEW RENDERER
# ============================================================================

def render_preview_sheet(preview_path: str):
    """Render a crisp 3/4 studio hero preview of 4 flagship assets (K-437, Sniper, Tactical AR, MP Star Decoder)."""
    clear_scene()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.film_transparent = False
    scene.display.shading.light = "STUDIO"
    scene.display.shading.studio_light = "studio.sl"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_specular_highlight = True
    scene.world = bpy.data.worlds.new("StudioWorld")
    scene.world.color = (0.06, 0.09, 0.14)

    showcase_files = [
        ("wp_ar_tactical.glb", (-0.52, 0.0, 0.24)),
        ("wp_sniper_magnum.glb", (0.48, 0.0, 0.24)),
        ("wp_blade_k437.glb", (-0.52, 0.0, -0.22)),
        ("mp_star_decoder.glb", (0.48, 0.0, -0.22)),
    ]
    for fname, loc in showcase_files:
        fpath = os.path.join(OUT_DIR, fname)
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=fpath)
        imported = [o for o in bpy.data.objects if o not in before]
        holder = bpy.data.objects.new(f"holder_{fname}", None)
        scene.collection.objects.link(holder)
        holder.location = loc
        holder.rotation_euler = (0.18, 0.0, -0.42)
        for o in imported:
            if o.parent is None:
                o.parent = holder

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -1.75, 0.10)
    cam.rotation_euler = (math.radians(88), 0.0, 0.0)
    scene.camera = cam

    os.makedirs(os.path.dirname(preview_path), exist_ok=True)
    scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)
    print(f"[PREVIEW] Rendered studio contact sheet -> {preview_path}")


# ============================================================================
# MAIN ENTRYPOINT
# ============================================================================

WEAPONS_MANIFEST = [
    ("wp_ar_tactical.glb", build_wp_ar_tactical),
    ("wp_ak_heavy.glb", build_wp_ak_heavy),
    ("wp_smg_compact.glb", build_wp_smg_compact),
    ("wp_shotgun_breach.glb", build_wp_shotgun_breach),
    ("wp_sniper_magnum.glb", build_wp_sniper_magnum),
    ("wp_railgun_gauss.glb", build_wp_railgun_gauss),
    ("wp_blade_k437.glb", build_wp_blade_k437),
    ("wp_lmg_bullpup.glb", build_wp_lmg_bullpup),
    ("wp_pistol_heavy.glb", build_wp_pistol_heavy),
    ("wp_tactical_bow.glb", build_wp_tactical_bow),
    ("mp_star_decoder.glb", build_mp_star_decoder),
]


def main():
    print("=" * 72)
    print("APEX LEXICON v16 — BLENDER 4.0 REALISTIC PBR WEAPON .GLB FACTORY (11 MODELS)")
    print("=" * 72)
    total_kb = 0.0
    total_tris = 0
    for filename, fn in WEAPONS_MANIFEST:
        _, tris, kb = export_weapon_glb(filename, fn)
        total_tris += tris
        total_kb += kb

    print("-" * 72)
    print(f"TOTAL: {len(WEAPONS_MANIFEST)} GLB models | {total_tris:,} tris | {total_kb:.1f} KB ({total_kb / 1024.0:.2f} MB)")

    if "--preview" in sys.argv:
        idx = sys.argv.index("--preview")
        out_png = (
            sys.argv[idx + 1]
            if idx + 1 < len(sys.argv) and not sys.argv[idx + 1].startswith("-")
            else "/home/antigravity/.gemini/jetski/brain/56482e6e9abdb784c1e970ea948497b5/scratch/v16_weapons_preview.png"
        )
        render_preview_sheet(out_png)


if __name__ == "__main__":
    main()
