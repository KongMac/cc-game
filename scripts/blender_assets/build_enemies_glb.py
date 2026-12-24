#!/usr/bin/env python3
"""
v17 Delta Force Mil-Sim Photorealistic 3D Enemy GLB Factory (@enemy_3d_artist)
Generates 5 realistic, adult 7.5-7.8 head mil-sim proportioned, desaturated PBR enemy
assets using Blender 4.0.2 headless Python (bmesh + sculpted anatomical lofts + crisp
chamfer bevels + auto-smooth + seamless continuous UVs):

  1. public/models/enemies/enemy_scout_drone.glb      (~0.96m W x 0.39m H, centered 0,0,0)
  2. public/models/enemies/enemy_trooper.glb          (1.82m tall, 7.7-head adult mil-sim, minY=0)
  3. public/models/enemies/enemy_breacher.glb         (1.88m tall, 7.7-head CQB shield, minY=0)
  4. public/models/enemies/enemy_juggernaut.glb       (2.14m tall, 7.6-head heavy exo, minY=0)
  5. public/models/enemies/enemy_boss_commander.glb   (2.48m tall, 7.8-head warlord, minY=0)

Coordinate Contract (docs/REALISTIC_3D_V16_PIPELINE.md Section 1):
  Blender (x, y, z) --[export_yup=True]--> Three.js (x, z, -y)
  - Enemy Forward (+Z in Three.js) = Blender -Y
  - Enemy Up      (+Y in Three.js) = Blender +Z
  - Enemy Left    (+X in Three.js) = Blender +X
  - Ground Contact (y=0 Three.js)  = Blender z=0.000

Run:
  blender --background --python scripts/blender_assets/build_enemies_glb.py
Optional studio preview renders:
  blender --background --python scripts/blender_assets/build_enemies_glb.py -- --preview /path/to/scratch
"""

import json
import math
import os
import struct
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, '..', '..'))
OUT_DIR = os.path.join(REPO_ROOT, 'public', 'models', 'enemies')


# ============================================================================
# 1. SCENE RESET & DESATURATED DELTA FORCE MIL-SIM 7-SLOT PBR PALETTE
# ============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(hex_rgb: int):
    r = ((hex_rgb >> 16) & 0xFF) / 255.0
    g = ((hex_rgb >> 8) & 0xFF) / 255.0
    b = (hex_rgb & 0xFF) / 255.0

    def c(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (c(r), c(g), c(b), 1.0)


def make_pbr_mat(
    name: str,
    hex_rgb: int,
    metallic: float,
    roughness: float,
    alpha: float = 1.0,
    transmission: float = 0.0,
    emission_hex: int = None,
    emission_strength: float = 0.0,
    double_sided: bool = False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = srgb_to_linear(hex_rgb)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Specular IOR Level'].default_value = 0.48

    if alpha < 0.999:
        bsdf.inputs['Alpha'].default_value = alpha
        mat.blend_method = 'BLEND'
        if hasattr(mat, 'shadow_method'):
            mat.shadow_method = 'NONE'
    if transmission > 0.0:
        bsdf.inputs['Transmission Weight'].default_value = transmission
    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs['Emission Color'].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs['Emission Strength'].default_value = emission_strength

    return mat


def create_milsim_palette(
    primary_hex: int,
    primary_metal: float = 0.62,
    primary_rough: float = 0.42,
    dark_hex: int = 0x22272E,
    polymer_hex: int = 0x262B31,
    accent_hex: int = 0x8F8268,
    accent_metal: float = 0.72,
    accent_rough: float = 0.34,
    glass_hex: int = 0x4E6878,
    emissive_hex: int = 0xD98B2B,
    emissive_strength: float = 1.85,
    fabric_hex: int = 0x45473E,
    fabric_double_sided: bool = False,
):
    """Creates strictly the 7 canonical v16/v17 PBR material slots calibrated for realistic mil-sim lighting."""
    return {
        'mat_metal_primary': make_pbr_mat(
            'mat_metal_primary', primary_hex, primary_metal, primary_rough
        ),
        'mat_metal_dark': make_pbr_mat(
            'mat_metal_dark', dark_hex, 0.80, 0.38
        ),
        'mat_polymer': make_pbr_mat(
            'mat_polymer', polymer_hex, 0.05, 0.82
        ),
        'mat_accent': make_pbr_mat(
            'mat_accent', accent_hex, accent_metal, accent_rough
        ),
        'mat_glass': make_pbr_mat(
            'mat_glass', glass_hex, 0.14, 0.08, alpha=0.46, transmission=0.38
        ),
        'mat_emissive': make_pbr_mat(
            'mat_emissive',
            emissive_hex,
            0.15,
            0.22,
            emission_hex=emissive_hex,
            emission_strength=emissive_strength,
        ),
        'mat_fabric_skin': make_pbr_mat(
            'mat_fabric_skin',
            fabric_hex,
            0.02,
            0.86,
            double_sided=fabric_double_sided,
        ),
    }


# ============================================================================
# 2. BMESH SCULPTING TOOLKIT (ANATOMICAL LOFTS, SLEEVE CHAINS, BEVELS, UVS)
# ============================================================================

def make_pivot(name: str, loc_blender: Vector, parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.10
    empty.location = loc_blender
    bpy.context.scene.collection.objects.link(empty)
    if parent is not None:
        empty.parent = parent
    return empty


def apply_continuous_uv(bm: bmesh.types.BMesh, uv_scale: float = 2.0):
    """Vertex-shared continuous metric UV projection (no per-face seam bloat, clean PBR tiling)."""
    uv_layer = bm.loops.layers.uv.verify()
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u = (co.x + co.y * 0.65) * uv_scale
            v = (co.z + co.y * 0.35) * uv_scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh_object(name: str, bm: bmesh.types.BMesh, mat, parent=None, smooth_deg: float = 56.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_continuous_uv(bm, uv_scale=2.0)
    for f in bm.faces:
        f.smooth = True

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(smooth_deg)
    mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


class BoneMeshAccumulator:
    """Groups sculpted bmesh geometry by canonical material slot per articulated pivot."""

    def __init__(self, bone_prefix: str, parent_obj, palette: dict):
        self.prefix = bone_prefix
        self.parent = parent_obj
        self.palette = palette
        self.buckets = {}

    def _bm(self, mat_key: str) -> bmesh.types.BMesh:
        bm = self.buckets.get(mat_key)
        if bm is None:
            bm = bmesh.new()
            self.buckets[mat_key] = bm
        return bm

    def _merge_temp(self, mat_key: str, temp_bm: bmesh.types.BMesh, xform: Matrix = None):
        if xform is not None:
            bmesh.ops.transform(temp_bm, matrix=xform, verts=temp_bm.verts)
        bmesh.ops.recalc_face_normals(temp_bm, faces=temp_bm.faces)
        dst = self._bm(mat_key)
        vmap = {}
        for v in temp_bm.verts:
            vmap[v.index] = dst.verts.new(v.co)
        dst.verts.ensure_lookup_table()
        for f in temp_bm.faces:
            try:
                nf = dst.faces.new([vmap[v.index] for v in f.verts])
                nf.smooth = True
            except ValueError:
                pass
        temp_bm.free()

    def add_bevel_box(
        self,
        mat_key: str,
        size,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        bevel: float = 0.007,
        segments: int = 1,
        taper_top_x: float = 1.0,
        taper_top_y: float = 1.0,
        taper_front_z: float = 1.0,
    ):
        sx, sy, sz = size
        tbm = bmesh.new()
        bmesh.ops.create_cube(tbm, size=1.0)
        for v in tbm.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
            if v.co.z > 0:
                v.co.x *= taper_top_x
                v.co.y *= taper_top_y
            if v.co.y < 0:
                v.co.z *= taper_front_z
        if bevel > 0.0005:
            bw = min(bevel, min(sx, sy, sz) * 0.36)
            bmesh.ops.bevel(
                tbm,
                geom=list(tbm.edges),
                offset=bw,
                offset_type='OFFSET',
                segments=segments,
                profile=0.55,
                affect='EDGES',
                clamp_overlap=True,
            )
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_cylinder(
        self,
        mat_key: str,
        r1: float,
        r2: float,
        depth: float,
        segs: int = 10,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        cap_ends: bool = True,
    ):
        tbm = bmesh.new()
        bmesh.ops.create_cone(
            tbm,
            cap_ends=cap_ends,
            cap_tris=False,
            segments=segs,
            radius1=r1,
            radius2=r2,
            depth=depth,
        )
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_limb_loft(self, mat_key: str, p_start, p_end, profile_radii, segs: int = 8):
        """
        Sculpts a multi-ring organic anatomical limb sleeve connecting p_start -> p_end
        with variable muscle/cloth radii along the bone axis (NOT a uniform pipe!).
        profile_radii: list of (t in [0..1], rx, ry)
        """
        v0 = Vector(p_start)
        v1 = Vector(p_end)
        delta = v1 - v0
        length = delta.length
        if length < 1e-4:
            return
        quat = delta.normalized().to_track_quat('Z', 'Y')
        rot_m = quat.to_matrix().to_4x4()

        tbm = bmesh.new()
        rings = []
        for (t, rx, ry) in profile_radii:
            cz = (t - 0.5) * length
            ring = []
            for k in range(segs):
                a = (2.0 * math.pi * k) / segs
                ring.append(tbm.verts.new((math.cos(a) * rx, math.sin(a) * ry, cz)))
            rings.append(ring)

        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(segs):
                kn = (k + 1) % segs
                tbm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        tbm.faces.new(list(reversed(rings[0])))
        tbm.faces.new(rings[-1])

        mid = (v0 + v1) * 0.5
        xf = Matrix.Translation(mid) @ rot_m
        self._merge_temp(mat_key, tbm, xf)

    def add_sphere(
        self,
        mat_key: str,
        radius: float,
        u_segs: int = 10,
        v_segs: int = 7,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        scale=(1.0, 1.0, 1.0),
    ):
        tbm = bmesh.new()
        bmesh.ops.create_uvsphere(tbm, u_segments=u_segs, v_segments=v_segs, radius=radius)
        sm = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ sm
        self._merge_temp(mat_key, tbm, xf)

    def add_loft(
        self,
        mat_key: str,
        rings,
        segs: int = 10,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        cap_bottom: bool = True,
        cap_top: bool = True,
    ):
        """Sculpts organic superellipse loft along local Z: each ring = (z, rx, ry, ox, oy, power)."""
        tbm = bmesh.new()
        ring_verts = []
        for (rz, rx, ry, ox, oy, pw) in rings:
            verts = []
            exp = 2.0 / max(0.6, pw)
            for k in range(segs):
                a = (2.0 * math.pi * k) / segs
                ca, sa = math.cos(a), math.sin(a)
                px = ox + math.copysign(abs(ca) ** exp, ca) * rx
                py = oy + math.copysign(abs(sa) ** exp, sa) * ry
                verts.append(tbm.verts.new((px, py, rz)))
            ring_verts.append(verts)

        for i in range(len(ring_verts) - 1):
            r0, r1 = ring_verts[i], ring_verts[i + 1]
            for k in range(segs):
                kn = (k + 1) % segs
                tbm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        if cap_bottom and ring_verts:
            tbm.faces.new(list(reversed(ring_verts[0])))
        if cap_top and ring_verts:
            tbm.faces.new(ring_verts[-1])

        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_torus_duct(
        self,
        mat_key: str,
        major_r: float,
        minor_rx: float,
        minor_rz: float,
        major_segs: int = 14,
        minor_segs: int = 6,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        arc_rad: float = math.pi * 2.0,
    ):
        """Full or partial torus arc (prop guard / blast collar / turret ring)."""
        tbm = bmesh.new()
        closed = arc_rad >= math.pi * 1.99
        count = major_segs if closed else major_segs + 1
        rings = []
        for i in range(count):
            th = (arc_rad * i) / major_segs - (0.0 if closed else arc_rad * 0.5)
            ct, st = math.cos(th), math.sin(th)
            ring = []
            for j in range(minor_segs):
                ph = (2.0 * math.pi * j) / minor_segs
                rr = major_r + math.cos(ph) * minor_rx
                zz = math.sin(ph) * minor_rz
                ring.append(tbm.verts.new((rr * ct, rr * st, zz)))
            rings.append(ring)
        seg_max = major_segs if closed else major_segs
        for i in range(seg_max):
            r0 = rings[i]
            r1 = rings[(i + 1) % count]
            for j in range(minor_segs):
                jn = (j + 1) % minor_segs
                tbm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
        if not closed:
            tbm.faces.new(list(reversed(rings[0])))
            tbm.faces.new(rings[-1])
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_curved_arc_plate(
        self,
        mat_key: str,
        radius: float,
        arc_rad: float,
        height: float,
        thickness: float,
        arc_segs: int = 6,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        taper_top: float = 0.94,
        bevel: float = 0.005,
    ):
        """Curved cylindrical-arc ballistic plate facing Blender -Y (Three.js +Z)."""
        tbm = bmesh.new()
        r_out = radius + thickness * 0.5
        r_in = radius - thickness * 0.5
        z_bot, z_top = -height * 0.5, height * 0.5

        front_bot, front_top, back_bot, back_top = [], [], [], []
        for i in range(arc_segs + 1):
            t = -0.5 + i / arc_segs
            ang = t * arc_rad
            sa, ca = math.sin(ang), math.cos(ang)
            xo, yo = sa * r_out, (1.0 - ca) * r_out - thickness * 0.5
            xi, yi = sa * r_in, (1.0 - ca) * r_in + thickness * 0.5
            front_bot.append(tbm.verts.new((xo, yo, z_bot)))
            front_top.append(tbm.verts.new((xo * taper_top, yo, z_top)))
            back_bot.append(tbm.verts.new((xi, yi, z_bot)))
            back_top.append(tbm.verts.new((xi * taper_top, yi, z_top)))

        for i in range(arc_segs):
            tbm.faces.new((front_bot[i], front_bot[i + 1], front_top[i + 1], front_top[i]))
            tbm.faces.new((back_bot[i + 1], back_bot[i], back_top[i], back_top[i + 1]))
            tbm.faces.new((front_top[i], front_top[i + 1], back_top[i + 1], back_top[i]))
            tbm.faces.new((back_bot[i], back_bot[i + 1], front_bot[i + 1], front_bot[i]))
        tbm.faces.new((back_bot[0], front_bot[0], front_top[0], back_top[0]))
        tbm.faces.new((front_bot[-1], back_bot[-1], back_top[-1], front_top[-1]))

        if bevel > 0.001:
            bmesh.ops.bevel(
                tbm,
                geom=list(tbm.edges),
                offset=min(bevel, thickness * 0.28),
                offset_type='OFFSET',
                segments=1,
                profile=0.5,
                affect='EDGES',
                clamp_overlap=True,
            )
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_asymmetric_tactical_cloak(
        self,
        mat_key: str,
        top_width: float,
        bot_width: float,
        length: float,
        thickness: float = 0.014,
        u_segs: int = 8,
        v_segs: int = 5,
        loc=(0, 0, 0),
    ):
        """Realistic weathered asymmetric tactical shoulder poncho/cloak (non-cartoon drape)."""
        tbm = bmesh.new()
        grid_f, grid_b = [], []
        for iv in range(v_segs + 1):
            tv = iv / v_segs
            w = top_width + (bot_width - top_width) * (tv ** 0.80)
            # Subtle tattered asymmetric bottom hem (longer on left flank)
            row_f, row_b = [], []
            for iu in range(u_segs + 1):
                tu = -0.5 + iu / u_segs
                hem_asym = (0.06 * tu - 0.04 * abs(tu)) * tv
                z = -tv * length + hem_asym
                x = tu * w
                base_y = 0.05 * tv + 0.14 * (tv ** 1.5)
                wrap = -0.055 * (1.0 - tv * 0.45) * (tu * 2.0) ** 2
                fold = math.sin(tu * math.pi * 3.5 + 0.6) * 0.022 * tv
                y = base_y + wrap + fold
                row_f.append(tbm.verts.new((x, y, z)))
                row_b.append(tbm.verts.new((x, y + thickness, z)))
            grid_f.append(row_f)
            grid_b.append(row_b)

        for iv in range(v_segs):
            for iu in range(u_segs):
                tbm.faces.new((grid_b[iv][iu], grid_b[iv][iu + 1], grid_b[iv + 1][iu + 1], grid_b[iv + 1][iu]))
                tbm.faces.new((grid_f[iv][iu + 1], grid_f[iv][iu], grid_f[iv + 1][iu], grid_f[iv + 1][iu + 1]))
        for iu in range(u_segs):
            tbm.faces.new((grid_f[0][iu], grid_f[0][iu + 1], grid_b[0][iu + 1], grid_b[0][iu]))
            tbm.faces.new((grid_b[v_segs][iu], grid_b[v_segs][iu + 1], grid_f[v_segs][iu + 1], grid_f[v_segs][iu]))
        for iv in range(v_segs):
            tbm.faces.new((grid_b[iv][0], grid_b[iv + 1][0], grid_f[iv + 1][0], grid_f[iv][0]))
            tbm.faces.new((grid_f[iv][u_segs], grid_f[iv + 1][u_segs], grid_b[iv + 1][u_segs], grid_b[iv][u_segs]))

        xf = Matrix.Translation(Vector(loc))
        self._merge_temp(mat_key, tbm, xf)

    def flush(self):
        created = []
        for mat_key, bm in self.buckets.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            obj = finalize_bmesh_object(
                f'{self.prefix}_{mat_key}',
                bm,
                self.palette[mat_key],
                parent=self.parent,
            )
            created.append(obj)
        self.buckets.clear()
        return created


# ============================================================================
# 3. REALISTIC 7.5-7.8 HEAD MIL-SIM ANATOMY, HELMET & WEAPON BUILDERS
# ============================================================================

def build_milsim_leg(
    acc: BoneMeshAccumulator,
    side: int,
    hip_z: float,
    thigh_r: float,
    shin_r: float,
    boot_w: float,
    boot_l: float,
    boot_h: float,
    trouser_mat: str = 'mat_polymer',
    greave_mat: str = 'mat_metal_primary',
    heavy_armor: bool = False,
    hydraulics: bool = False,
    knee_mat: str = 'mat_metal_dark',
):
    """
    True adult athletic mil-sim leg (50% of body height, natural slight knee bend,
    Crye G3 cargo thigh pocket, molded combat kneecap, bloused combat cuff & 8-inch
    tactical lace-up boot resting strictly flush at world z = 0.000!).
    """
    knee_z = -hip_z * 0.48
    ankle_z = -(hip_z - boot_h * 0.92)
    knee_y = -0.022  # subtle athletic forward knee flexion!
    ankle_y = 0.008

    # Hip ball seamlessly filling pelvis-thigh junction
    acc.add_sphere(trouser_mat, radius=thigh_r * 0.96, u_segs=8, v_segs=6, loc=(0, 0.004, -0.015))

    # 1. Anatomical thigh combat trousers (wider upper quad -> tapered knee)
    acc.add_loft(
        trouser_mat,
        rings=[
            (knee_z - 0.01, thigh_r * 0.72, thigh_r * 0.78, 0, knee_y, 2.2),
            (knee_z * 0.64, thigh_r * 0.90, thigh_r * 0.98, 0, knee_y * 0.65, 2.3),
            (knee_z * 0.24, thigh_r * 1.04, thigh_r * 1.10, 0, knee_y * 0.25, 2.4),
            (0.01, thigh_r * 0.96, thigh_r * 0.98, 0, 0.0, 2.2),
        ],
        segs=8,
    )

    # 2. Outer thigh Crye cargo pocket / drop-leg tactical holster + leg straps
    if heavy_armor:
        acc.add_bevel_box(
            greave_mat,
            (0.056, thigh_r * 1.40, hip_z * 0.29),
            loc=(side * (thigh_r * 0.94), knee_y * 0.45, knee_z * 0.48),
            rot=(0.04, side * 0.08, 0),
            bevel=0.010,
            segments=1,
            taper_top_y=0.90,
        )
    else:
        # Realistic slim Crye combat cargo pocket + drop-leg pistol holster on right thigh
        pocket_mat = 'mat_metal_dark' if side < 0 else 'mat_fabric_skin'
        acc.add_bevel_box(
            pocket_mat,
            (0.036, thigh_r * 1.15, hip_z * 0.22),
            loc=(side * (thigh_r * 0.90), knee_y * 0.45, knee_z * 0.48),
            rot=(0.04, side * 0.06, 0),
            bevel=0.009,
            segments=1,
        )

    # 3. Anatomical calf / bloused tactical shin trousers (or armored greaves for heavy units)
    shin_material = greave_mat if heavy_armor else trouser_mat
    acc.add_loft(
        shin_material,
        rings=[
            (ankle_z, shin_r * 0.66, shin_r * 0.72, 0, ankle_y, 2.2),
            (ankle_z + (knee_z - ankle_z) * 0.24, shin_r * 0.88, shin_r * 0.95, 0, ankle_y + 0.004, 2.3),
            (ankle_z + (knee_z - ankle_z) * 0.62, shin_r * 0.98, shin_r * 1.08, 0, knee_y * 0.35 + 0.012, 2.4),
            (knee_z + 0.02, shin_r * 0.86, shin_r * 0.92, 0, knee_y, 2.3),
        ],
        segs=8,
    )

    # 4. Molded Crye G3 / tactical hard-shell kneepad + rear retention strap
    acc.add_bevel_box(
        knee_mat,
        (shin_r * 1.48, 0.056 if not heavy_armor else 0.082, 0.115 if not heavy_armor else 0.145),
        loc=(0, knee_y - shin_r * 0.84, knee_z),
        rot=(0.10, 0, 0),
        bevel=0.016,
        segments=1,
        taper_top_x=0.84,
    )

    # 5. Optional real exo-skeleton articulated hydraulic leg strut
    if hydraulics:
        rod_len = hip_z * 0.76
        acc.add_cylinder(
            'mat_accent',
            0.015,
            0.015,
            rod_len,
            segs=7,
            loc=(side * (thigh_r * 1.10), 0.025, -hip_z * 0.48),
        )
        acc.add_cylinder(
            'mat_metal_dark',
            0.026,
            0.026,
            rod_len * 0.40,
            segs=7,
            loc=(side * (thigh_r * 1.10), 0.025, -hip_z * 0.68),
        )
        # Mechanical ankle hinge collar
        acc.add_cylinder(
            'mat_metal_dark',
            0.028,
            0.028,
            0.05,
            segs=8,
            loc=(side * (shin_r * 1.05), ankle_y, ankle_z + 0.02),
            rot=(0, math.pi * 0.5, 0),
        )

    # 6. Realistic 8-inch Tactical Combat Boot (sleek ankle collar + rounded toe + beveled lug sole flush at z = -hip_z!)
    toe_yaw = -side * 0.10  # natural grounded athletic combat stance!
    sole_h = boot_h * 0.24
    vamp_h = boot_h * 0.42
    cuff_h = boot_h * 0.48
    boot_mat = 'mat_metal_dark' if heavy_armor else 'mat_fabric_skin'

    # Lugged rubber outsole (strictly touches local z = -hip_z -> world z = 0.000!)
    acc.add_bevel_box(
        'mat_polymer',
        (boot_w * 0.94, boot_l, sole_h),
        loc=(0, ankle_y - boot_l * 0.18, -hip_z + sole_h * 0.5),
        rot=(0, 0, toe_yaw),
        bevel=0.007,
        segments=1,
        taper_front_z=0.92,
    )
    # Contoured lower leather/cordura vamp + rounded toe box
    acc.add_bevel_box(
        boot_mat,
        (boot_w * 0.84, boot_l * 0.86, vamp_h),
        loc=(0, ankle_y - boot_l * 0.15, -hip_z + sole_h + vamp_h * 0.46),
        rot=(0, 0, toe_yaw),
        bevel=0.016,
        segments=1,
        taper_top_y=0.72,
        taper_front_z=0.62,
    )
    # High 8-inch laced ankle cuff wrapping into trouser hem
    acc.add_cylinder(
        boot_mat,
        shin_r * 0.72,
        shin_r * 0.76,
        cuff_h,
        segs=8,
        loc=(0, ankle_y, -hip_z + sole_h + vamp_h * 0.6 + cuff_h * 0.4),
    )


def build_milsim_arm(
    acc: BoneMeshAccumulator,
    side: int,
    p_elbow,
    p_hand,
    upper_r: float,
    fore_r: float,
    pad_size,
    sleeve_mat: str,
    fore_mat: str,
    pad_mat: str = 'mat_metal_primary',
    pad_accent: bool = False,
):
    """
    Anatomical multi-station lofted combat arm sleeve + integrated curved deltoid armor pad
    + sculpted elbow pad + tactical wrist watch/gauntlet + gloved hand.
    Zero detached floating cubes or uniform toy pipes!
    """
    p_shoulder = (0.0, 0.0, 0.0)
    # Integrated deltoid shoulder mass seated smoothly inside clavicle pocket
    acc.add_sphere(sleeve_mat, radius=upper_r * 1.08, u_segs=8, v_segs=6, loc=(-side * 0.025, 0, -0.01))

    # Contoured tactical shoulder brassard hugging the outer deltoid/upper-bicep curve smoothly
    pw, pd, ph = pad_size
    acc.add_bevel_box(
        pad_mat,
        (pw * 0.86, pd * 0.92, ph),
        loc=(side * (upper_r * 0.42), -0.008, -ph * 0.42),
        rot=(0.08, side * 0.14, 0),
        bevel=min(pw, pd, ph) * 0.26,
        segments=1,
        taper_top_y=0.76,
    )
    if pad_accent:
        acc.add_bevel_box(
            'mat_accent',
            (pw * 0.90, pd * 0.84, ph * 0.20),
            loc=(side * (upper_r * 0.44), -0.006, -ph * 0.04),
            rot=(0.08, side * 0.14, 0),
            bevel=0.008,
            segments=1,
        )

    # Organic biceps/triceps lofted sleeve (wider mid-bicep, tapering naturally into elbow)
    acc.add_limb_loft(
        sleeve_mat,
        p_shoulder,
        p_elbow,
        profile_radii=[
            (0.00, upper_r * 0.98, upper_r * 1.04),
            (0.35, upper_r * 1.06, upper_r * 1.12),
            (0.75, upper_r * 0.92, upper_r * 0.96),
            (1.00, fore_r * 0.96, fore_r * 0.98),
        ],
        segs=8,
    )
    # Contoured Crye elbow pad
    acc.add_sphere('mat_metal_dark', radius=fore_r * 1.05, u_segs=7, v_segs=5, loc=p_elbow)

    # Tapered anatomical forearm (brachioradialis muscle flare -> slim tactical wrist!)
    acc.add_limb_loft(
        fore_mat,
        p_elbow,
        p_hand,
        profile_radii=[
            (0.00, fore_r * 1.02, fore_r * 1.02),
            (0.28, fore_r * 1.08, fore_r * 1.04),
            (0.78, fore_r * 0.80, fore_r * 0.78),
            (1.00, fore_r * 0.70, fore_r * 0.68),
        ],
        segs=8,
    )
    # Sculpted Mechanix-style armored knuckle tactical glove
    acc.add_bevel_box(
        'mat_metal_dark',
        (fore_r * 1.55, fore_r * 1.80, fore_r * 1.30),
        loc=p_hand,
        bevel=fore_r * 0.35,
        segments=1,
    )


def build_fast_helmet_head(
    h_acc: BoneMeshAccumulator,
    scale: float = 1.0,
    quad_nvg: bool = False,
    helmet_mat: str = 'mat_metal_primary',
    mandible_mask: bool = False,
):
    """
    True 7.5-7.8 head adult mil-sim head & Ops-Core FAST ballistic helmet:
    - Real skull width (~0.155m * scale), FAST helmet height (~0.23m * scale)
    - Comtac electronic earpro headsets on side ARC rails + boom mic
    - Dark balaclava / contoured mandible mask + Oakley ballistic goggles (`mat_glass`)
    - CNC Wilcox G24 NVG shroud + PVS-31 dual-tube or GPNVG-18 quad-tube panoramic NVGs!
    """
    s = scale
    # Realistic human neck + balaclava skull + jawline (narrower, realistic cranial shape!)
    h_acc.add_cylinder('mat_polymer', 0.056 * s, 0.052 * s, 0.075 * s, segs=8, loc=(0, 0.01 * s, 0.025 * s))
    h_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.040 * s, 0.062 * s, 0.076 * s, 0, -0.012 * s, 2.2),
            (0.088 * s, 0.074 * s, 0.092 * s, 0, -0.010 * s, 2.1),
            (0.145 * s, 0.078 * s, 0.096 * s, 0, 0.002 * s, 2.0),
            (0.195 * s, 0.066 * s, 0.082 * s, 0, 0.006 * s, 2.0),
        ],
        segs=10,
    )
    # Contoured tactical half-face respirator / angular ballistic mandible guard
    mask_mat = 'mat_metal_dark' if mandible_mask else 'mat_fabric_skin'
    h_acc.add_bevel_box(
        mask_mat,
        (0.106 * s, 0.080 * s, 0.068 * s),
        loc=(0, -0.064 * s, 0.072 * s),
        rot=(0.14, 0, 0),
        bevel=0.016 * s,
        segments=1,
        taper_top_x=1.12,
    )

    # Sculpted Ops-Core FAST ballistic helmet shell (crown reaches 0.232 * s!)
    h_acc.add_loft(
        helmet_mat,
        rings=[
            (0.115 * s, 0.096 * s, 0.118 * s, 0, 0.012 * s, 2.3),
            (0.155 * s, 0.102 * s, 0.125 * s, 0, 0.008 * s, 2.2),
            (0.198 * s, 0.090 * s, 0.110 * s, 0, 0.006 * s, 2.1),
            (0.224 * s, 0.056 * s, 0.068 * s, 0, 0.006 * s, 2.0),
            (0.232 * s, 0.018 * s, 0.022 * s, 0, 0.006 * s, 2.0),
        ],
        segs=10,
    )
    # Side ARC rails + Comtac electronic earpro headset cups + comms boom mic!
    for sx in (-1, 1):
        h_acc.add_bevel_box('mat_accent', (0.016 * s, 0.108 * s, 0.028 * s), loc=(sx * 0.100 * s, 0.008 * s, 0.145 * s), bevel=0.003 * s, segments=1)
        # Comtac tactical headset earcup seated cleanly under the high-cut FAST rail
        h_acc.add_bevel_box('mat_metal_dark', (0.032 * s, 0.066 * s, 0.076 * s), loc=(sx * 0.098 * s, 0.005 * s, 0.096 * s), bevel=0.009 * s, segments=1)
        h_acc.add_cylinder('mat_polymer', 0.020 * s, 0.022 * s, 0.016 * s, segs=8, loc=(sx * 0.112 * s, 0.005 * s, 0.096 * s), rot=(0, math.pi * 0.5, 0))
    # Rear counterweight battery pack + strobe puck on crown
    h_acc.add_bevel_box('mat_metal_dark', (0.082 * s, 0.044 * s, 0.054 * s), loc=(0, 0.118 * s, 0.138 * s), bevel=0.007 * s, segments=1)
    h_acc.add_bevel_box('mat_accent', (0.036 * s, 0.048 * s, 0.016 * s), loc=(0, 0.040 * s, 0.230 * s), bevel=0.003 * s, segments=1)

    # Wilcox G24 CNC NVG Shroud + articulated PVS-31 (2-tube) or GPNVG-18 (4-tube panoramic!)
    h_acc.add_bevel_box('mat_metal_dark', (0.052 * s, 0.034 * s, 0.044 * s), loc=(0, -0.116 * s, 0.174 * s), bevel=0.005 * s, segments=1)
    h_acc.add_bevel_box('mat_accent', (0.030 * s, 0.052 * s, 0.020 * s), loc=(0, -0.142 * s, 0.180 * s), bevel=0.003 * s, segments=1)

    tube_xs = (-0.062, -0.024, 0.024, 0.062) if quad_nvg else (-0.032, 0.032)
    h_acc.add_bevel_box('mat_metal_dark', ((0.145 if quad_nvg else 0.088) * s, 0.026 * s, 0.022 * s), loc=(0, -0.160 * s, 0.168 * s), bevel=0.004 * s, segments=1)
    for tx in tube_xs:
        h_acc.add_cylinder('mat_metal_dark', 0.014 * s, 0.016 * s, 0.062 * s, segs=8, loc=(tx * s, -0.172 * s, 0.162 * s), rot=(math.pi * 0.5 + 0.10, 0, 0))
        h_acc.add_cylinder('mat_glass', 0.011 * s, 0.011 * s, 0.008 * s, segs=8, loc=(tx * s, -0.203 * s, 0.159 * s), rot=(math.pi * 0.5 + 0.10, 0, 0))

    # Sleek wrap-around ballistic goggles (`mat_glass`) + understated tactical optical glint (`mat_emissive`)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.088 * s, arc_rad=1.20, height=0.022 * s, thickness=0.008 * s, arc_segs=6, loc=(0, -0.088 * s, 0.118 * s), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.096 * s, arc_rad=1.36, height=0.044 * s, thickness=0.010 * s, arc_segs=6, loc=(0, -0.098 * s, 0.118 * s), bevel=0.002 * s)


def add_milsim_rifle(acc: BoneMeshAccumulator, base_loc, scale: float = 1.0, heavy_boss: bool = False):
    """Realistic slim-receiver modular HK416/M4 tactical rifle (or heavy suppressed boss DMR) facing Blender -Y."""
    bx, by, bz = base_loc
    s = scale

    # Slim forged upper/lower receiver (realistic 0.048m width, NOT chunky toy block!)
    acc.add_bevel_box('mat_metal_dark', (0.048 * s, 0.34 * s, 0.082 * s), loc=(bx, by - 0.10 * s, bz), bevel=0.006 * s, segments=1)
    # Full-length top Picatinny rail
    acc.add_bevel_box('mat_accent' if heavy_boss else 'mat_metal_dark', (0.026 * s, 0.52 * s, 0.016 * s), loc=(bx, by - 0.24 * s, bz + 0.048 * s), bevel=0.003 * s, segments=1)
    # Sleek slim M-LOK ventilated handguard + angled foregrip
    acc.add_bevel_box('mat_metal_primary', (0.044 * s, 0.29 * s, 0.056 * s), loc=(bx, by - 0.42 * s, bz + 0.008 * s), bevel=0.008 * s, segments=1)
    acc.add_bevel_box('mat_polymer', (0.032 * s, 0.095 * s, 0.036 * s), loc=(bx, by - 0.43 * s, bz - 0.032 * s), rot=(0.25, 0, 0), bevel=0.005 * s, segments=1)
    # PEQ-15 tactical laser module on upper rail
    acc.add_bevel_box('mat_accent', (0.036 * s, 0.075 * s, 0.024 * s), loc=(bx + 0.014 * s, by - 0.48 * s, bz + 0.052 * s), bevel=0.004 * s, segments=1)
    # Precision free-float barrel + realistic tactical suppressor
    acc.add_cylinder('mat_metal_dark', 0.011 * s, 0.013 * s, 0.18 * s, segs=8, loc=(bx, by - 0.62 * s, bz + 0.010 * s), rot=(math.pi * 0.5, 0, 0))
    acc.add_cylinder('mat_metal_dark', 0.021 * s, 0.021 * s, 0.17 * s, segs=8, loc=(bx, by - 0.76 * s, bz + 0.010 * s), rot=(math.pi * 0.5, 0, 0))
    # Collapsible crane buttstock seated cleanly into operator's shoulder
    acc.add_cylinder('mat_metal_dark', 0.016 * s, 0.016 * s, 0.18 * s, segs=8, loc=(bx, by + 0.14 * s, bz + 0.014 * s), rot=(math.pi * 0.5, 0, 0))
    acc.add_bevel_box('mat_polymer', (0.042 * s, 0.16 * s, 0.105 * s), loc=(bx, by + 0.19 * s, bz - 0.015 * s), bevel=0.008 * s, segments=1, taper_top_x=0.72)
    # Ergonomic pistol grip
    acc.add_bevel_box('mat_polymer', (0.032 * s, 0.048 * s, 0.108 * s), loc=(bx, by - 0.01 * s, bz - 0.082 * s), rot=(-0.28, 0, 0), bevel=0.005 * s, segments=1)

    if heavy_boss:
        # High-capacity tactical drum mag + underbarrel grenade launcher
        acc.add_cylinder('mat_metal_dark', 0.078 * s, 0.078 * s, 0.082 * s, segs=10, loc=(bx, by - 0.20 * s, bz - 0.105 * s), rot=(0, math.pi * 0.5, 0))
        acc.add_cylinder('mat_accent', 0.036 * s, 0.036 * s, 0.092 * s, segs=8, loc=(bx, by - 0.20 * s, bz - 0.105 * s), rot=(0, math.pi * 0.5, 0))
        acc.add_cylinder('mat_metal_dark', 0.023 * s, 0.023 * s, 0.26 * s, segs=8, loc=(bx, by - 0.43 * s, bz - 0.046 * s), rot=(math.pi * 0.5, 0, 0))
        # LPVO 1-6x low-power variable optic
        acc.add_cylinder('mat_metal_dark', 0.022 * s, 0.026 * s, 0.22 * s, segs=8, loc=(bx, by - 0.18 * s, bz + 0.084 * s), rot=(math.pi * 0.5, 0, 0))
        acc.add_cylinder('mat_glass', 0.020 * s, 0.020 * s, 0.008 * s, segs=8, loc=(bx, by - 0.292 * s, bz + 0.084 * s), rot=(math.pi * 0.5, 0, 0))
    else:
        # Curved 30-rd tactical PMAG + EOTech holographic sight
        acc.add_bevel_box('mat_polymer', (0.028 * s, 0.064 * s, 0.165 * s), loc=(bx, by - 0.20 * s, bz - 0.105 * s), rot=(0.24, 0, 0), bevel=0.005 * s, segments=1)
        acc.add_bevel_box('mat_metal_dark', (0.042 * s, 0.088 * s, 0.050 * s), loc=(bx, by - 0.14 * s, bz + 0.080 * s), bevel=0.005 * s, segments=1)
        acc.add_bevel_box('mat_glass', (0.030 * s, 0.010 * s, 0.032 * s), loc=(bx, by - 0.184 * s, bz + 0.082 * s), bevel=0.002 * s, segments=1)
        acc.add_bevel_box('mat_emissive', (0.010 * s, 0.008 * s, 0.010 * s), loc=(bx, by - 0.145 * s, bz + 0.082 * s), bevel=0.0, segments=1)


# ============================================================================
# 4. ENEMY 1: enemy_scout_drone.glb (Mil-Sim Carbon Quadcopter + FLIR Gimbal)
# ============================================================================

def build_enemy_scout_drone():
    clear_scene()
    palette = create_milsim_palette(
        primary_hex=0x2E3640,   # matte forged carbon-composite hull
        primary_metal=0.48,
        primary_rough=0.38,
        dark_hex=0x1B2027,
        polymer_hex=0x181C22,
        accent_hex=0x8D6B42,    # anodized muted bronze CNC motor mounts
        accent_metal=0.82,
        accent_rough=0.28,
        glass_hex=0x4E7A94,
        emissive_hex=0xE04628,  # subtle military crimson IR target-lock beacon
        emissive_strength=2.2,
        fabric_hex=0x262C33,
    )

    root = make_pivot('root_scout_drone', Vector((0, 0, 0)))
    body_acc = BoneMeshAccumulator('drone_hull', root, palette)

    # 1. Sleek low-profile military stealth quadcopter fuselage (forward = -Y)
    body_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (-0.038, 0.115, 0.165, 0, 0.010, 2.8),
            (-0.010, 0.155, 0.215, 0, -0.008, 2.5),
            (0.036, 0.145, 0.220, 0, -0.015, 2.6),
            (0.072, 0.095, 0.160, 0, 0.005, 2.8),
            (0.086, 0.055, 0.105, 0, 0.015, 2.6),
        ],
        segs=8,
    )
    # Recessed top GPS puck dome + armored forward obstacle-avoidance sensor brow
    body_acc.add_cylinder('mat_metal_dark', 0.044, 0.038, 0.024, segs=10, loc=(0, 0.02, 0.098))
    body_acc.add_bevel_box('mat_metal_dark', (0.125, 0.125, 0.052), loc=(0, -0.225, 0.016), rot=(-0.18, 0, 0), bevel=0.010, segments=1, taper_top_x=0.72)
    # Dual forward stereo obstacle-avoidance lenses + small IR status strip
    for sx in (-0.036, 0.036):
        body_acc.add_cylinder('mat_glass', 0.014, 0.014, 0.014, segs=8, loc=(sx, -0.285, 0.018), rot=(math.pi * 0.5, 0, 0))
    body_acc.add_bevel_box('mat_emissive', (0.048, 0.014, 0.010), loc=(0, -0.288, 0.034), bevel=0.002, segments=1)
    # Ventral ribbed heatsink chassis + dual swept rear diversity dipole antennas (+Y = back!)
    body_acc.add_bevel_box('mat_metal_dark', (0.19, 0.25, 0.032), loc=(0, 0.01, -0.044), bevel=0.006, segments=1)
    for sx in (-0.058, 0.058):
        body_acc.add_cylinder('mat_metal_dark', 0.004, 0.006, 0.19, segs=6, loc=(sx, 0.185, 0.115), rot=(-0.42, sx * 1.4, 0))
        body_acc.add_cylinder('mat_polymer', 0.007, 0.007, 0.045, segs=6, loc=(sx * 1.35, 0.225, 0.195), rot=(-0.42, sx * 1.4, 0))

    # 2. Four authentic slender tubular carbon-fiber arms + diagonal bracing struts + open prop guards
    arm_coords = [
        (1, +0.34, -0.32),
        (2, +0.34, +0.32),
        (3, -0.34, +0.32),
        (4, -0.34, -0.32),
    ]
    for idx, px, py in arm_coords:
        ang_z = math.atan2(py, px)
        # Main carbon tube arm connecting fuselage -> motor mount
        body_acc.add_limb_loft(
            'mat_polymer',
            (px * 0.24, py * 0.24, 0.018),
            (px, py, 0.046),
            profile_radii=[(0.0, 0.022, 0.019), (0.5, 0.018, 0.016), (1.0, 0.017, 0.015)],
            segs=8,
        )
        # Diagonal under-arm structural carbon truss strut
        body_acc.add_limb_loft(
            'mat_metal_dark',
            (px * 0.26, py * 0.26, -0.032),
            (px * 0.78, py * 0.78, 0.036),
            profile_radii=[(0.0, 0.009, 0.009), (1.0, 0.008, 0.008)],
            segs=6,
        )
        # CNC-machined brushless motor pod + bronze bell collar + landing skid foot
        body_acc.add_cylinder('mat_metal_dark', 0.034, 0.038, 0.056, segs=10, loc=(px, py, 0.046))
        body_acc.add_cylinder('mat_accent', 0.036, 0.036, 0.018, segs=10, loc=(px, py, 0.072))
        body_acc.add_cylinder('mat_polymer', 0.008, 0.006, 0.078, segs=6, loc=(px * 0.96, py * 0.96, -0.012))
        # Lightweight open-frame military outer prop guard arc (NOT chunky toy foam donut!)
        body_acc.add_torus_duct(
            'mat_metal_primary',
            major_r=0.148,
            minor_rx=0.007,
            minor_rz=0.010,
            major_segs=10,
            minor_segs=5,
            loc=(px, py, 0.068),
            rot=(0, 0, ang_z),
            arc_rad=math.pi * 1.15,
        )
        # Compact tactical navigation strobe dot
        body_acc.add_sphere('mat_emissive' if py < 0 else 'mat_accent', radius=0.010, u_segs=6, v_segs=4, loc=(px, py, 0.014))

        # Independent spinning carbon rotor (`pivot_rotor_1..4`)
        rotor_piv = make_pivot(f'pivot_rotor_{idx}', Vector((px, py, 0.088)), parent=root)
        r_acc = BoneMeshAccumulator(f'rotor_{idx}', rotor_piv, palette)
        r_acc.add_cylinder('mat_metal_dark', 0.018, 0.011, 0.018, segs=8, loc=(0, 0, 0.005))
        for b_dir in (1, -1):
            r_acc.add_bevel_box('mat_polymer', (0.138, 0.022, 0.0045), loc=(b_dir * 0.072, 0, 0.002), rot=(0.15 * b_dir, 0, 0), bevel=0.0, segments=1, taper_top_y=0.68)
            r_acc.add_bevel_box('mat_accent', (0.018, 0.018, 0.005), loc=(b_dir * 0.134, 0, 0.002), rot=(0.15 * b_dir, 0, 0), bevel=0.0, segments=1)
        r_acc.flush()

    body_acc.flush()

    # 3. Underbelly 2-Axis Stabilized Dual-Optic EO/Thermal FLIR Gimbal (`pivot_gimbal`)
    gimbal_piv = make_pivot('pivot_gimbal', Vector((0, -0.055, -0.086)), parent=root)
    g_acc = BoneMeshAccumulator('gimbal', gimbal_piv, palette)
    # Vibration-damped isolation plate + precision U-yoke
    g_acc.add_bevel_box('mat_metal_dark', (0.132, 0.044, 0.022), loc=(0, 0, 0.040), bevel=0.004, segments=1)
    for sx in (-0.068, 0.068):
        g_acc.add_bevel_box('mat_metal_dark', (0.015, 0.032, 0.072), loc=(sx, 0, 0.006), bevel=0.003, segments=1)
    # Faceted armored FLIR turret pod (reaches z ≈ -0.19 -> total height 0.39m)
    g_acc.add_sphere('mat_metal_primary', radius=0.076, u_segs=12, v_segs=8, loc=(0, 0, -0.024))
    # Main optical zoom barrel + secondary thermal lens + laser designator diode
    g_acc.add_cylinder('mat_metal_dark', 0.034, 0.030, 0.034, segs=10, loc=(-0.020, -0.068, -0.022), rot=(math.pi * 0.5, 0, 0))
    g_acc.add_sphere('mat_glass', radius=0.028, u_segs=10, v_segs=7, loc=(-0.020, -0.082, -0.022), scale=(1.0, 0.45, 1.0))
    g_acc.add_cylinder('mat_accent', 0.022, 0.019, 0.028, segs=8, loc=(0.032, -0.066, -0.020), rot=(math.pi * 0.5, 0, 0))
    g_acc.add_sphere('mat_emissive', radius=0.015, u_segs=8, v_segs=6, loc=(0.032, -0.078, -0.020), scale=(1.0, 0.45, 1.0))
    g_acc.flush()

    return export_enemy('enemy_scout_drone.glb', root)


# ============================================================================
# 5. ENEMY 2: enemy_trooper.glb (1.82m tall, 7.7-head Adult Mil-Sim Operator)
# ============================================================================

def build_enemy_trooper():
    clear_scene()
    palette = create_milsim_palette(
        primary_hex=0x4E5245,   # Ranger-Olive / Matte OD FAST helmet & JPC carrier
        primary_metal=0.22,
        primary_rough=0.66,
        dark_hex=0x23272E,      # parked steel rifle, Comtac headsets, NVGs
        polymer_hex=0x2B3038,   # charcoal Crye combat shirt & tactical trousers
        accent_hex=0x8B7D62,    # coyote tan rails, Cobra buckle, PEQ-15
        accent_metal=0.35,
        accent_rough=0.58,
        glass_hex=0x3E5A6C,     # smoked dark tactical ballistic goggles
        emissive_hex=0xD98B2B,  # understated warm amber optic reticle / IR glint
        emissive_strength=1.9,
        fabric_hex=0x5D5645,    # coyote cordura mag pouches, boots & half-mask
    )

    root = make_pivot('root_trooper', Vector((0, 0, 0)))

    # True 7.7-Head Adult Proportions (`1.82m` tall):
    # - Legs sole-to-hip = 0.90m (50% height!)
    # - Pelvis/Belt = 0.88 -> 0.99m
    # - Torso = 0.98 -> 1.56m (shoulder span ~0.48m vs head width 0.20m = 2.4:1 adult ratio!)
    # - Head + FAST Helmet = 1.59 -> 1.822m (0.232m tall!)
    pelvis_acc = BoneMeshAccumulator('trooper_pelvis', root, palette)
    pelvis_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.79, 0.088, 0.082, 0, 0.004, 2.1),
            (0.85, 0.165, 0.114, 0, 0.000, 2.4),
            (0.92, 0.180, 0.120, 0, 0.000, 2.6),
            (0.99, 0.172, 0.115, 0, 0.000, 2.5),
        ],
        segs=10,
    )
    # Battle belt + Cobra buckle + rear dump pouch + low-profile tactical groin dangler pouch
    pelvis_acc.add_bevel_box('mat_fabric_skin', (0.375, 0.252, 0.056), loc=(0, 0, 0.94), bevel=0.009, segments=1)
    pelvis_acc.add_bevel_box('mat_accent', (0.062, 0.032, 0.044), loc=(0, -0.128, 0.94), bevel=0.005, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.145, 0.048, 0.105), loc=(0, -0.126, 0.87), bevel=0.012, segments=1, taper_top_x=1.10)
    pelvis_acc.add_bevel_box('mat_fabric_skin', (0.14, 0.068, 0.12), loc=(0.04, 0.142, 0.91), bevel=0.010, segments=1)
    pelvis_acc.flush()

    # Articulated Adult Mil-Sim Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 0.90)
    hip_z = 0.90
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.125, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_milsim_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.084,
            shin_r=0.068,
            boot_w=0.118,
            boot_l=0.275,
            boot_h=0.145,
        )
        acc.flush()

    # Articulated Torso (`pivot_torso` at torsoY = 0.98) — Sculpted JPC 2.0 Plate Carrier
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 0.98)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    # Athletic tapered adult male torso (narrow waist -> broad ribcage -> sloped trapezius)
    t_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.00, 0.168, 0.112, 0, 0.002, 2.5),
            (0.18, 0.185, 0.122, 0, -0.004, 2.6),
            (0.42, 0.232, 0.134, 0, -0.006, 2.7),
            (0.53, 0.215, 0.124, 0, -0.002, 2.5),
            (0.60, 0.105, 0.088, 0, 0.006, 2.2),
        ],
        segs=10,
    )
    # Sculpted JPC 2.0 ceramic SAPI front plate carrier (angled swimmer's cut!)
    t_acc.add_bevel_box('mat_metal_primary', (0.29, 0.068, 0.34), loc=(0, -0.124, 0.31), bevel=0.016, segments=1, taper_top_x=0.74)
    # Cummerbund side Molle straps wrapping ribs
    t_acc.add_bevel_box('mat_fabric_skin', (0.39, 0.18, 0.14), loc=(0, -0.01, 0.19), bevel=0.012, segments=1)
    # Back SAPI plate + compact FlatPack assault pack + PRC-152 whip antenna
    t_acc.add_bevel_box('mat_metal_primary', (0.28, 0.105, 0.35), loc=(0, 0.142, 0.31), bevel=0.018, segments=1, taper_top_x=0.84)
    t_acc.add_cylinder('mat_metal_dark', 0.004, 0.006, 0.30, segs=6, loc=(0.125, 0.188, 0.56), rot=(-0.18, 0, 0))
    # Padded JPC shoulder straps
    for sx in (-0.105, 0.105):
        t_acc.add_bevel_box('mat_fabric_skin', (0.058, 0.215, 0.036), loc=(sx, -0.002, 0.515), rot=(0.06, sx * 0.4, 0), bevel=0.008, segments=1)
    # 3 crisp front 5.56mm taco mag pouches + upper chest ATAK phone/admin pouch + PTT radio mic
    for mx in (-0.088, 0.0, 0.088):
        t_acc.add_bevel_box('mat_fabric_skin', (0.068, 0.048, 0.125), loc=(mx, -0.172, 0.205), bevel=0.008, segments=1)
    t_acc.add_bevel_box('mat_metal_dark', (0.115, 0.030, 0.068), loc=(0, -0.166, 0.385), bevel=0.006, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.038, 0.032, 0.062), loc=(0.115, -0.148, 0.415), bevel=0.005, segments=1)
    t_acc.flush()

    # Articulated Adult-Scale Head (`pivot_head` at local +0.61 -> world 1.59m, crown 1.822m!)
    head_piv = make_pivot('pivot_head', Vector((0, 0, 0.61)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    build_fast_helmet_head(h_acc, scale=1.0, quad_nvg=False, helmet_mat='mat_metal_primary')
    h_acc.flush()

    # Realistic Shouldered Tactical Combat-Ready Arms + Modded HK416/M4 Carbine!
    # Shoulder pivots sit realistically at x = ±0.235 (total bi-deltoid width ~0.48m = 2.4x head width!)
    l_arm = make_pivot('pivot_arm_l', Vector((0.235, -0.005, 0.47)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_milsim_arm(
        la,
        side=1,
        p_elbow=(-0.04, -0.22, -0.26),
        p_hand=(-0.31, -0.54, -0.17),
        upper_r=0.050,
        fore_r=0.040,
        pad_size=(0.088, 0.145, 0.125),
        sleeve_mat='mat_polymer',
        fore_mat='mat_polymer',
        pad_mat='mat_metal_primary',
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.235, -0.005, 0.47)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_milsim_arm(
        ra,
        side=-1,
        p_elbow=(-0.03, 0.03, -0.24),
        p_hand=(0.14, -0.19, -0.22),
        upper_r=0.050,
        fore_r=0.040,
        pad_size=(0.088, 0.145, 0.125),
        sleeve_mat='mat_polymer',
        fore_mat='mat_polymer',
        pad_mat='mat_metal_primary',
    )
    add_milsim_rifle(ra, base_loc=(0.15, -0.19, -0.15), scale=0.92, heavy_boss=False)
    ra.flush()

    return export_enemy('enemy_trooper.glb', root)


# ============================================================================
# 6. ENEMY 3: enemy_breacher.glb (1.88m tall, 7.7-head Heavy CQB Shield Operator)
# ============================================================================

def build_enemy_breacher():
    clear_scene()
    palette = create_milsim_palette(
        primary_hex=0x323942,   # weathered dark tactical steel / ballistic Kevlar
        primary_metal=0.58,
        primary_rough=0.44,
        dark_hex=0x1D2229,
        polymer_hex=0x232830,
        accent_hex=0xA6833C,    # weathered industrial ochre hazard trim
        accent_metal=0.45,
        accent_rough=0.52,
        glass_hex=0x5D8496,     # thick laminated ballistic glass viewport
        emissive_hex=0x5CC8DC,  # realistic cool-white/cyan tactical strobe bar
        emissive_strength=2.0,
        fabric_hex=0x333840,
    )

    root = make_pivot('root_breacher', Vector((0, 0, 0)))

    # Heavy Ballistic Pelvis + Groin Kevlar Blast Flap
    pelvis_acc = BoneMeshAccumulator('breacher_pelvis', root, palette)
    pelvis_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.86, 0.192, 0.128, 0, 0, 2.8),
            (0.94, 0.208, 0.136, 0, 0, 3.0),
            (1.01, 0.196, 0.130, 0, 0, 2.8),
        ],
        segs=10,
    )
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.21, 0.064, 0.17), loc=(0, -0.138, 0.88), bevel=0.014, segments=1, taper_top_x=1.12)
    pelvis_acc.flush()

    # Sturdy Adult CQB Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 0.92)
    hip_z = 0.92
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.145, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_milsim_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.095,
            shin_r=0.080,
            boot_w=0.135,
            boot_l=0.290,
            boot_h=0.150,
            heavy_armor=True,
        )
        acc.flush()

    # Heavy CQB Armored Torso + Ballistic Collar (`pivot_torso` at torsoY = 1.01)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 1.01)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.00, 0.195, 0.132, 0, 0.002, 2.7),
            (0.22, 0.225, 0.148, 0, -0.004, 2.9),
            (0.46, 0.268, 0.156, 0, -0.006, 2.9),
            (0.58, 0.165, 0.120, 0, 0.004, 2.5),
        ],
        segs=10,
    )
    # Multi-layered ballistic Fort-Defender style vest + padded throat gorget
    t_acc.add_bevel_box('mat_metal_primary', (0.36, 0.092, 0.40), loc=(0, -0.145, 0.31), bevel=0.018, segments=1, taper_top_x=0.80)
    t_acc.add_bevel_box('mat_metal_dark', (0.24, 0.048, 0.20), loc=(0, -0.190, 0.33), bevel=0.009, segments=1)
    t_acc.add_bevel_box('mat_metal_primary', (0.34, 0.135, 0.39), loc=(0, 0.160, 0.31), bevel=0.018, segments=1)
    t_acc.add_torus_duct('mat_fabric_skin', major_r=0.135, minor_rx=0.036, minor_rz=0.046, major_segs=12, minor_segs=6, loc=(0, 0, 0.59))
    t_acc.flush()

    # Realistic Altyn / Rys-T Titanium CQB Helmet (`pivot_head` at local +0.64 -> world 1.65m, crown 1.88m!)
    head_piv = make_pivot('pivot_head', Vector((0, 0, 0.64)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    h_acc.add_cylinder('mat_polymer', 0.062, 0.058, 0.075, segs=8, loc=(0, 0.008, 0.025))
    # Properly scaled adult Altyn dome (width 0.21m, crown z = 0.235 -> world 1.885m!)
    h_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.055, 0.098, 0.116, 0, 0.008, 2.3),
            (0.120, 0.114, 0.132, 0, 0.005, 2.2),
            (0.180, 0.102, 0.118, 0, 0.002, 2.1),
            (0.220, 0.064, 0.074, 0, 0.002, 2.0),
            (0.235, 0.020, 0.024, 0, 0.002, 2.0),
        ],
        segs=12,
    )
    # Hinged bolted drop-down titanium blast visor + thick recessed armored glass slit
    h_acc.add_curved_arc_plate('mat_metal_dark', radius=0.118, arc_rad=1.50, height=0.148, thickness=0.024, arc_segs=6, loc=(0, -0.114, 0.112), bevel=0.005)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.126, arc_rad=0.95, height=0.024, thickness=0.010, arc_segs=6, loc=(0, -0.125, 0.124), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.132, arc_rad=1.08, height=0.040, thickness=0.010, arc_segs=6, loc=(0, -0.132, 0.124), bevel=0.002)
    for sx in (-1, 1):
        h_acc.add_cylinder('mat_accent', 0.014, 0.014, 0.016, segs=8, loc=(sx * 0.115, -0.015, 0.128), rot=(0, math.pi * 0.5, 0))
    h_acc.flush()

    # Left Arm (`pivot_arm_l`) carrying realistic curved Vant-VM Ballistic Riot Shield (`mesh_shield`)
    l_arm = make_pivot('pivot_arm_l', Vector((0.285, -0.015, 0.48)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_milsim_arm(
        la,
        side=1,
        p_elbow=(0.03, -0.15, -0.24),
        p_hand=(-0.10, -0.38, -0.24),
        upper_r=0.058,
        fore_r=0.048,
        pad_size=(0.115, 0.180, 0.155),
        sleeve_mat='mat_polymer',
        fore_mat='mat_metal_dark',
    )
    la.flush()

    # Hero Curved Ballistic Shield (`mesh_shield`, 0.70m W x 1.12m H, visor peeking cleanly above rim!)
    s_helper = BoneMeshAccumulator('tmp_shield', l_arm, palette)
    s_helper.add_curved_arc_plate(
        'mat_metal_primary',
        radius=0.82,
        arc_rad=0.86,
        height=1.12,
        thickness=0.048,
        arc_segs=8,
        loc=(0, 0, 0),
        taper_top=0.92,
        bevel=0.009,
    )
    primary_shield_bm = s_helper.buckets.pop('mat_metal_primary')
    mesh_shield = finalize_bmesh_object('mesh_shield', primary_shield_bm, palette['mat_metal_primary'], parent=l_arm)
    mesh_shield.location = Vector((-0.12, -0.44, -0.39))
    mesh_shield.rotation_euler = Euler((0, 0, 0.18), 'XYZ')

    sh_det = BoneMeshAccumulator('shield_detail', mesh_shield, palette)
    # Top/bottom rolled steel bumper edges + recessed viewport frame + dual tactical strobe lamps
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.845, arc_rad=0.84, height=0.058, thickness=0.062, arc_segs=8, loc=(0, -0.010, 0.540), bevel=0.007)
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.845, arc_rad=0.88, height=0.064, thickness=0.062, arc_segs=8, loc=(0, -0.010, -0.538), bevel=0.007)
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.845, arc_rad=0.54, height=0.160, thickness=0.028, arc_segs=6, loc=(0, -0.022, 0.33), bevel=0.005)
    sh_det.add_curved_arc_plate('mat_glass', radius=0.855, arc_rad=0.44, height=0.102, thickness=0.018, arc_segs=6, loc=(0, -0.032, 0.33), bevel=0.003)
    # Realistic twin compact LED blinding strobes flanking the viewport + slim strobe bar
    sh_det.add_curved_arc_plate('mat_emissive', radius=0.860, arc_rad=0.38, height=0.020, thickness=0.012, arc_segs=6, loc=(0, -0.040, 0.252), bevel=0.0)
    sh_det.add_curved_arc_plate('mat_accent', radius=0.850, arc_rad=0.82, height=0.068, thickness=0.014, arc_segs=8, loc=(0, -0.028, -0.40), bevel=0.0)
    sh_det.flush()

    # Right Arm (`pivot_arm_r`) + Compact Suppressed CQB MP5/SMG peeking cleanly beside shield
    r_arm = make_pivot('pivot_arm_r', Vector((-0.285, -0.015, 0.48)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_milsim_arm(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.08, -0.24),
        p_hand=(-0.02, -0.34, -0.23),
        upper_r=0.058,
        fore_r=0.048,
        pad_size=(0.115, 0.180, 0.155),
        sleeve_mat='mat_polymer',
        fore_mat='mat_metal_dark',
    )
    ra.add_bevel_box('mat_metal_dark', (0.052, 0.27, 0.095), loc=(-0.02, -0.44, -0.18), bevel=0.008, segments=1)
    ra.add_cylinder('mat_metal_primary', 0.019, 0.019, 0.17, segs=8, loc=(-0.02, -0.64, -0.165), rot=(math.pi * 0.5, 0, 0))
    ra.add_bevel_box('mat_polymer', (0.028, 0.042, 0.175), loc=(-0.02, -0.49, -0.295), rot=(0.16, 0, 0), bevel=0.005, segments=1)
    ra.add_bevel_box('mat_glass', (0.024, 0.012, 0.022), loc=(-0.02, -0.44, -0.118), bevel=0.002, segments=1)
    ra.flush()

    return export_enemy('enemy_breacher.glb', root)


# ============================================================================
# 7. ENEMY 4: enemy_juggernaut.glb (2.14m tall, 7.6-head Heavy EOD Exo-Gunner)
# ============================================================================

def build_enemy_juggernaut():
    clear_scene()
    palette = create_milsim_palette(
        primary_hex=0x3A434E,   # oxidized heavy gunmetal-slate composite armor
        primary_metal=0.72,
        primary_rough=0.36,
        dark_hex=0x1D222A,
        polymer_hex=0x1A1F26,
        accent_hex=0xA67832,    # weathered industrial brass/bronze exo hydraulics
        accent_metal=0.78,
        accent_rough=0.32,
        glass_hex=0x4E7A8E,     # thick smoky armored dome polycarbonate visor
        emissive_hex=0xE67E1A,  # warm amber thermal reactor exhaust & HUD slit
        emissive_strength=2.2,
        fabric_hex=0x2B3038,
    )

    root = make_pivot('root_juggernaut', Vector((0, 0, 0)))

    # Heavy Hydraulic Pelvis Actuator + Groin Blast Plate
    pelvis_acc = BoneMeshAccumulator('jug_pelvis', root, palette)
    pelvis_acc.add_bevel_box('mat_metal_dark', (0.48, 0.30, 0.20), loc=(0, 0, 1.03), bevel=0.020, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.24, 0.095, 0.21), loc=(0, -0.165, 0.96), bevel=0.016, segments=1, taper_top_x=1.14)
    pelvis_acc.add_bevel_box('mat_accent', (0.40, 0.04, 0.036), loc=(0, -0.168, 1.07), bevel=0.006, segments=1)
    pelvis_acc.flush()

    # Tall Athletic Hydraulic Exo-Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 1.02)
    hip_z = 1.02
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.185, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_milsim_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.115,
            shin_r=0.100,
            boot_w=0.175,
            boot_l=0.330,
            boot_h=0.165,
            heavy_armor=True,
            hydraulics=True,
            knee_mat='mat_accent',
        )
        acc.flush()

    # Layered Ceramic-Composite Exo-Torso (`pivot_torso` at torsoY = 1.12)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 1.12)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.00, 0.245, 0.165, 0, 0, 3.0),
            (0.28, 0.305, 0.205, 0, -0.010, 3.2),
            (0.58, 0.345, 0.215, 0, -0.012, 3.2),
            (0.70, 0.245, 0.175, 0, 0.000, 2.8),
        ],
        segs=10,
    )
    # Sloped composite ceramic upper glacis + heavy semicircular blast collar
    t_acc.add_bevel_box('mat_metal_dark', (0.44, 0.12, 0.32), loc=(0, -0.195, 0.40), rot=(-0.16, 0, 0), bevel=0.018, segments=1, taper_top_x=0.82)
    t_acc.add_bevel_box('mat_emissive', (0.12, 0.024, 0.040), loc=(0, -0.258, 0.43), bevel=0.004, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.36, 0.028, 0.034), loc=(0, -0.232, 0.21), bevel=0.005, segments=1)
    t_acc.add_torus_duct('mat_metal_dark', major_r=0.205, minor_rx=0.048, minor_rz=0.056, major_segs=14, minor_segs=6, loc=(0, -0.005, 0.72))

    # Dorsal hydraulic exo-spine + twin heavy ammo/powerpack reactor vents (+Y = back!)
    t_acc.add_bevel_box('mat_metal_dark', (0.24, 0.17, 0.58), loc=(0, 0.22, 0.38), bevel=0.018, segments=1)
    for sx in (-0.21, 0.21):
        tilt_y = -0.16 if sx < 0 else 0.16
        t_acc.add_bevel_box('mat_metal_dark', (0.15, 0.17, 0.30), loc=(sx, 0.21, 0.62), rot=(0.18, tilt_y, 0), bevel=0.016, segments=1)
        t_acc.add_cylinder('mat_emissive', 0.048, 0.052, 0.22, segs=8, loc=(sx, 0.22, 0.68), rot=(0.18, tilt_y, 0))
        t_acc.add_cylinder('mat_accent', 0.064, 0.058, 0.040, segs=8, loc=(sx, 0.24, 0.79), rot=(0.18, tilt_y, 0))
    t_acc.flush()

    # Sloped Armored EOD Visor Helmet (`pivot_head` at local +0.74 -> world 1.86m, crown 2.14m = 7.6 heads!)
    head_piv = make_pivot('pivot_head', Vector((0, -0.005, 0.74)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    # Properly proportioned heavy EOD helmet dome (width 0.27m, height 0.28m -> world 1.86 + 0.28 = 2.140m!)
    h_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.03, 0.125, 0.140, 0, 0.006, 2.5),
            (0.11, 0.142, 0.158, 0, 0.004, 2.4),
            (0.20, 0.128, 0.142, 0, 0.002, 2.2),
            (0.26, 0.082, 0.092, 0, 0.002, 2.1),
            (0.28, 0.028, 0.032, 0, 0.002, 2.0),
        ],
        segs=12,
    )
    # Forehead composite brow shield + heavy mandible blast guard + smoky polycarbonate visor
    h_acc.add_bevel_box('mat_metal_dark', (0.21, 0.105, 0.070), loc=(0, -0.100, 0.205), rot=(-0.14, 0, 0), bevel=0.012, segments=1)
    h_acc.add_bevel_box('mat_metal_dark', (0.19, 0.100, 0.082), loc=(0, -0.106, 0.065), rot=(0.14, 0, 0), bevel=0.012, segments=1, taper_top_x=1.10)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.142, arc_rad=1.22, height=0.034, thickness=0.012, arc_segs=6, loc=(0, -0.142, 0.142), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.152, arc_rad=1.38, height=0.056, thickness=0.012, arc_segs=6, loc=(0, -0.152, 0.142), bevel=0.002)
    h_acc.flush()

    # Heavy Exo-Arms + Handheld M134 6-Barrel Rotary Minigun (`pivot_rotary_barrel`)
    l_arm = make_pivot('pivot_arm_l', Vector((0.375, -0.02, 0.56)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_milsim_arm(
        la,
        side=1,
        p_elbow=(-0.06, -0.25, -0.29),
        p_hand=(-0.44, -0.54, -0.20),
        upper_r=0.078,
        fore_r=0.064,
        pad_size=(0.175, 0.255, 0.195),
        sleeve_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pad_accent=True,
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.375, -0.02, 0.56)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_milsim_arm(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.04, -0.28),
        p_hand=(0.18, -0.32, -0.34),
        upper_r=0.078,
        fore_r=0.064,
        pad_size=(0.175, 0.255, 0.195),
        sleeve_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pad_accent=True,
    )

    # Heavy motorized M134-style Vulcan rotary minigun
    gx, gy, gz = (0.24, -0.42, -0.35)
    ra.add_bevel_box('mat_metal_dark', (0.19, 0.44, 0.20), loc=(gx, gy - 0.10, gz), bevel=0.020, segments=1)
    ra.add_bevel_box('mat_metal_primary', (0.15, 0.22, 0.026), loc=(gx, gy - 0.14, gz + 0.152), bevel=0.004, segments=1)
    for sx in (-0.068, 0.068):
        ra.add_bevel_box('mat_metal_dark', (0.022, 0.030, 0.078), loc=(gx + sx, gy - 0.03, gz + 0.115), bevel=0.004, segments=1)
    ra.add_cylinder('mat_accent', 0.120, 0.120, 0.19, segs=10, loc=(gx, gy - 0.14, gz - 0.155), rot=(0, math.pi * 0.5, 0))
    ra.add_cylinder('mat_metal_primary', 0.095, 0.100, 0.13, segs=10, loc=(gx, gy - 0.36, gz + 0.01), rot=(math.pi * 0.5, 0, 0))
    ra.flush()

    rotary_piv = make_pivot('pivot_rotary_barrel', Vector((gx, gy - 0.42, gz + 0.01)), parent=r_arm)
    rb = BoneMeshAccumulator('rotary_barrel', rotary_piv, palette)
    barrel_len = 0.64
    ring_r = 0.052
    for k in range(6):
        ang = (2.0 * math.pi * k) / 6.0
        rb.add_cylinder('mat_metal_primary', 0.014, 0.014, barrel_len, segs=6, loc=(math.cos(ang) * ring_r, -barrel_len * 0.5, math.sin(ang) * ring_r), rot=(math.pi * 0.5, 0, 0))
    rb.add_cylinder('mat_metal_dark', 0.076, 0.076, 0.032, segs=10, loc=(0, -0.24, 0), rot=(math.pi * 0.5, 0, 0))
    rb.add_cylinder('mat_accent', 0.078, 0.078, 0.036, segs=10, loc=(0, -0.56, 0), rot=(math.pi * 0.5, 0, 0))
    rb.flush()

    return export_enemy('enemy_juggernaut.glb', root)


# ============================================================================
# 8. ENEMY 5: enemy_boss_commander.glb (2.48m tall, 7.8-head Spec-Ops Warlord)
# ============================================================================

def build_enemy_boss_commander():
    clear_scene()
    palette = create_milsim_palette(
        primary_hex=0x3B1D23,   # weathered oxblood-obsidian composite ballistic armor (NO cartoon bright red!)
        primary_metal=0.58,
        primary_rough=0.38,
        dark_hex=0x1B1E24,      # matte black-steel exo-chassis
        polymer_hex=0x1C1F26,
        accent_hex=0xB89352,    # weathered brushed tactical brass / muted gold trim
        accent_metal=0.84,
        accent_rough=0.28,
        glass_hex=0x5D6870,     # dark smoked predator tactical optics
        emissive_hex=0xE69A28,  # sharp restrained tactical amber-gold predator sensor glint
        emissive_strength=2.2,
        fabric_hex=0x3E1B24,    # heavy weathered oxblood tactical shoulder cloak
        fabric_double_sided=True,
    )

    root = make_pivot('root_boss_commander', Vector((0, 0, 0)))

    # Tall Commanding Pelvis + Modular Tactical Belt + Groin Ballistic Apron
    pelvis_acc = BoneMeshAccumulator('boss_pelvis', root, palette)
    pelvis_acc.add_bevel_box('mat_metal_dark', (0.48, 0.30, 0.21), loc=(0, 0, 1.21), bevel=0.020, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.22, 0.068, 0.22), loc=(0, -0.165, 1.12), bevel=0.015, segments=1, taper_top_x=1.12)
    pelvis_acc.add_bevel_box('mat_accent', (0.11, 0.042, 0.060), loc=(0, -0.168, 1.24), bevel=0.007, segments=1)
    pelvis_acc.flush()

    # Tall Athletic Commander Exo-Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 1.20 -> true 7.8-head stature!)
    hip_z = 1.20
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.175, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_milsim_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.108,
            shin_r=0.092,
            boot_w=0.165,
            boot_l=0.335,
            boot_h=0.175,
            heavy_armor=True,
            hydraulics=True,
            knee_mat='mat_accent',
        )
        acc.flush()

    # Heroic Spec-Ops Warlord Torso (`pivot_torso` at torsoY = 1.30)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 1.30)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_metal_dark',
        rings=[
            (0.00, 0.235, 0.155, 0, 0, 2.8),
            (0.32, 0.285, 0.185, 0, -0.008, 3.0),
            (0.64, 0.345, 0.198, 0, -0.010, 3.0),
            (0.78, 0.225, 0.155, 0, 0.000, 2.6),
        ],
        segs=10,
    )
    # Multi-layered angled ballistic breastplate + brushed-brass commander chevron + subtle chest telemetry core
    t_acc.add_bevel_box('mat_metal_primary', (0.46, 0.115, 0.48), loc=(0, -0.175, 0.43), bevel=0.022, segments=1, taper_top_x=0.82)
    t_acc.add_bevel_box('mat_accent', (0.20, 0.028, 0.036), loc=(-0.10, -0.236, 0.54), rot=(0, 0.42, 0), bevel=0.004, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.20, 0.028, 0.036), loc=(0.10, -0.236, 0.54), rot=(0, -0.42, 0), bevel=0.004, segments=1)
    t_acc.add_bevel_box('mat_emissive', (0.068, 0.022, 0.044), loc=(0, -0.238, 0.44), bevel=0.005, segments=1)
    # 3 Heavy armored chest rifle pouches along lower breastplate
    for mx in (-0.11, 0.0, 0.11):
        t_acc.add_bevel_box('mat_metal_dark', (0.088, 0.058, 0.145), loc=(mx, -0.225, 0.26), bevel=0.009, segments=1)
    # High armored tactical gorget collar
    t_acc.add_torus_duct('mat_metal_primary', major_r=0.175, minor_rx=0.042, minor_rz=0.048, major_segs=14, minor_segs=6, loc=(0, 0, 0.79))

    # Dorsal armored comms pack + twin angled SATCOM tactical antennas + weathered asymmetric shoulder cloak!
    t_acc.add_bevel_box('mat_metal_dark', (0.30, 0.14, 0.46), loc=(0, 0.20, 0.46), bevel=0.018, segments=1)
    for sx in (-0.17, 0.17):
        t_acc.add_cylinder('mat_metal_dark', 0.007, 0.011, 0.52, segs=6, loc=(sx, 0.24, 0.86), rot=(-0.20, sx * 0.6, 0))
    t_acc.add_bevel_box('mat_fabric_skin', (0.72, 0.26, 0.11), loc=(0, 0.07, 0.73), bevel=0.020, segments=1)
    t_acc.add_asymmetric_tactical_cloak('mat_fabric_skin', top_width=0.62, bot_width=0.84, length=1.45, thickness=0.016, u_segs=8, v_segs=5, loc=(0, 0.20, 0.72))
    t_acc.flush()

    # Elite Spec-Ops Warlord Helmet w/ Quad-Tube GPNVG-18 + Ballistic Mandible (`pivot_head` at local +0.84 -> world 2.14m, crown 2.47m!)
    head_piv = make_pivot('pivot_head', Vector((0, -0.005, 0.84)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    # Sculpted tactical shemagh/ballistic gaiter bridging solidly into armored gorget collar
    h_acc.add_cylinder('mat_fabric_skin', 0.105, 0.088, 0.11, segs=10, loc=(0, 0.006, 0.01))
    build_fast_helmet_head(h_acc, scale=1.30, quad_nvg=True, helmet_mat='mat_metal_dark', mandible_mask=True)
    # Subtle sculpted brushed-brass commander ridge crest (reaches local z = 0.335 -> world 2.14 + 0.335 = 2.475m!)
    h_acc.add_bevel_box('mat_accent', (0.030, 0.22, 0.048), loc=(0, 0.01, 0.304), rot=(0.08, 0, 0), bevel=0.006, segments=1, taper_top_y=0.72)
    h_acc.add_curved_arc_plate('mat_metal_primary', radius=0.142, arc_rad=1.42, height=0.094, thickness=0.020, arc_segs=6, loc=(0, -0.122, 0.100), bevel=0.004)
    h_acc.flush()

    # Commanding Two-Handed Arms + Heavy Suppressed Drum-Mag Commander Rifle!
    l_arm = make_pivot('pivot_arm_l', Vector((0.365, -0.015, 0.65)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_milsim_arm(
        la,
        side=1,
        p_elbow=(-0.06, -0.28, -0.34),
        p_hand=(-0.44, -0.68, -0.24),
        upper_r=0.070,
        fore_r=0.058,
        pad_size=(0.165, 0.245, 0.185),
        sleeve_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pad_accent=True,
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.365, -0.015, 0.65)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_milsim_arm(
        ra,
        side=-1,
        p_elbow=(-0.03, 0.03, -0.32),
        p_hand=(0.20, -0.26, -0.31),
        upper_r=0.070,
        fore_r=0.058,
        pad_size=(0.165, 0.245, 0.185),
        sleeve_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pad_accent=True,
    )
    add_milsim_rifle(ra, base_loc=(0.20, -0.26, -0.22), scale=1.18, heavy_boss=True)
    ra.flush()

    return export_enemy('enemy_boss_commander.glb', root)


# ============================================================================
# 9. EXPORT, GLB BINARY INSPECTION & STUDIO PREVIEW RENDERER
# ============================================================================

def compute_world_bounds():
    bpy.context.view_layer.update()
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    tri_count = 0
    mesh_count = 0
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        mesh_count += 1
        me = obj.data
        me.calc_loop_triangles()
        tri_count += len(me.loop_triangles)
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            min_co.x = min(min_co.x, w.x)
            min_co.y = min(min_co.y, w.y)
            min_co.z = min(min_co.z, w.z)
            max_co.x = max(max_co.x, w.x)
            max_co.y = max(max_co.y, w.y)
            max_co.z = max(max_co.z, w.z)
    return min_co, max_co, tri_count, mesh_count


def export_enemy(filename: str, root_obj):
    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, filename)

    min_co, max_co, tris, meshes = compute_world_bounds()

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials='EXPORT',
        export_colors=False,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )

    size_kb = os.path.getsize(out_path) / 1024.0
    three_w = max_co.x - min_co.x
    three_h = max_co.z - min_co.z
    three_d = max_co.y - min_co.y

    with open(out_path, 'rb') as f:
        magic, version, _length = struct.unpack('<4sII', f.read(12))
        chunk_len, chunk_type = struct.unpack('<I4s', f.read(8))
        assert magic == b'glTF' and version == 2 and chunk_type == b'JSON'
        gltf = json.loads(f.read(chunk_len).decode('utf-8'))

    node_names = [n.get('name', '') for n in gltf.get('nodes', [])]
    mat_names = [m.get('name', '') for m in gltf.get('materials', [])]
    pivots = [n for n in node_names if n.startswith('pivot_') or n == 'mesh_shield']

    print(
        f"[OK] {filename:28s} | {size_kb:6.1f} KB | {tris:5d} tris | {meshes:2d} meshes | "
        f"Three.js WxHxD={three_w:.2f}x{three_h:.2f}x{three_d:.2f}m (minY={min_co.z:.3f}) | "
        f"pivots={pivots} | mats={mat_names}"
    )

    return {
        'filename': filename,
        'path': out_path,
        'size_kb': size_kb,
        'tris': tris,
        'meshes': meshes,
        'min_co': min_co,
        'max_co': max_co,
        'pivots': pivots,
        'mats': mat_names,
        'root': root_obj,
    }


def render_studio_preview(info: dict, preview_dir: str):
    """Renders a crisp Cycles CPU 3-point-lit PBR studio turntable preview PNG into scratch/."""
    os.makedirs(preview_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [
        i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items
    ] else 'Filmic'

    world = bpy.data.worlds.new('StudioWorld')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.055, 0.068, 0.082, 1.0)
    bg.inputs['Strength'].default_value = 0.90

    min_co = info['min_co']
    max_co = info['max_co']
    center = (min_co + max_co) * 0.5
    extent = max(max_co.x - min_co.x, max_co.y - min_co.y, max_co.z - min_co.z)

    if min_co.z >= -0.05:
        bpy.ops.mesh.primitive_plane_add(size=10.0, location=(0, 0, -0.002))
        floor = bpy.context.active_object
        floor.data.materials.append(make_pbr_mat('studio_floor', 0x262A30, 0.08, 0.72))

    def add_light(name, ltype, energy, loc, size=2.0, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == 'AREA':
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        scene.collection.objects.link(lo)

    dist = extent * 2.10
    add_light('Key', 'AREA', 175 * (extent ** 1.3), (dist * 0.7, -dist * 0.9, center.z + dist * 0.8), size=extent * 1.4, color=(1.0, 0.94, 0.86))
    add_light('Fill', 'AREA', 85 * (extent ** 1.3), (-dist * 0.9, -dist * 0.5, center.z + dist * 0.3), size=extent * 1.6, color=(0.74, 0.86, 1.0))
    add_light('Rim', 'AREA', 135 * (extent ** 1.3), (0.0, dist * 1.0, center.z + dist * 0.7), size=extent * 1.3, color=(0.88, 0.93, 1.0))

    for obj in scene.objects:
        if obj.type == 'LIGHT':
            direction = center - obj.location
            obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

    cam_data = bpy.data.cameras.new('HeroCam')
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new('HeroCam', cam_data)
    cam_obj.location = Vector((center.x + dist * 0.38, center.y - dist * 1.02, center.z + extent * 0.12))
    cam_obj.rotation_euler = (center - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    stem = os.path.splitext(info['filename'])[0]
    scene.render.filepath = os.path.join(preview_dir, f'preview_{stem}.png')
    bpy.ops.render.render(write_still=True)


def main():
    preview_dir = None
    if '--' in sys.argv:
        extra = sys.argv[sys.argv.index('--') + 1:]
        if '--preview' in extra:
            idx = extra.index('--preview')
            if idx + 1 < len(extra):
                preview_dir = extra[idx + 1]

    builders = [
        build_enemy_scout_drone,
        build_enemy_trooper,
        build_enemy_breacher,
        build_enemy_juggernaut,
        build_enemy_boss_commander,
    ]

    results = []
    for fn in builders:
        info = fn()
        results.append(info)
        if preview_dir:
            render_studio_preview(info, preview_dir)

    total_kb = sum(r['size_kb'] for r in results)
    print(f"\n=== ALL 5 v17 MIL-SIM ENEMY GLB ASSETS GENERATED ({total_kb:.1f} KB total) ===")


if __name__ == '__main__':
    main()
