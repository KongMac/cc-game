#!/usr/bin/env python3
"""
Phase 1 Artist 2 (@enemy_3d_artist) — Flagship Realistic 3D Enemy GLB Factory (v16)
Generates 5 photorealistic, anatomically proportioned, chamfered PBR enemy assets
using Blender 4.0.2 headless Python (bmesh + BEVEL + auto-smooth + tri-planar UVs):

  1. public/models/enemies/enemy_scout_drone.glb      (~0.96m W x 0.41m H, centered 0,0,0)
  2. public/models/enemies/enemy_trooper.glb          (1.82m tall, ground z=0)
  3. public/models/enemies/enemy_breacher.glb         (1.88m tall, ground z=0, mesh_shield)
  4. public/models/enemies/enemy_juggernaut.glb       (2.14m tall, ground z=0, pivot_rotary_barrel)
  5. public/models/enemies/enemy_boss_commander.glb   (2.48m tall, ground z=0, sculpted cape & crown)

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
# 1. SCENE RESET & CANONICAL 7-SLOT PBR MATERIAL LIBRARY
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
    bsdf.inputs['Specular IOR Level'].default_value = 0.52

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


def create_enemy_palette(
    primary_hex: int,
    primary_metal: float = 0.80,
    primary_rough: float = 0.30,
    dark_hex: int = 0x242B35,
    polymer_hex: int = 0x1D232C,
    accent_hex: int = 0xD8AE5E,
    glass_hex: int = 0x7DC8F0,
    emissive_hex: int = 0xF59E0B,
    emissive_strength: float = 2.4,
    fabric_hex: int = 0x353E3A,
    fabric_double_sided: bool = False,
):
    """Creates strictly the 7 canonical v16 PBR material slots."""
    return {
        'mat_metal_primary': make_pbr_mat(
            'mat_metal_primary', primary_hex, primary_metal, primary_rough
        ),
        'mat_metal_dark': make_pbr_mat(
            'mat_metal_dark', dark_hex, 0.82, 0.36
        ),
        'mat_polymer': make_pbr_mat(
            'mat_polymer', polymer_hex, 0.08, 0.74
        ),
        'mat_accent': make_pbr_mat(
            'mat_accent', accent_hex, 0.91, 0.20
        ),
        'mat_glass': make_pbr_mat(
            'mat_glass', glass_hex, 0.10, 0.06, alpha=0.40, transmission=0.45
        ),
        'mat_emissive': make_pbr_mat(
            'mat_emissive',
            emissive_hex,
            0.18,
            0.22,
            emission_hex=emissive_hex,
            emission_strength=emissive_strength,
        ),
        'mat_fabric_skin': make_pbr_mat(
            'mat_fabric_skin',
            fabric_hex,
            0.03,
            0.78,
            double_sided=fabric_double_sided,
        ),
    }


# ============================================================================
# 2. BMESH SCULPTING TOOLKIT (EXACT VECTOR LIMBS, BEVELS, LOFTS, CLEAN UVS)
# ============================================================================

def make_pivot(name: str, loc_blender: Vector, parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.12
    empty.location = loc_blender
    bpy.context.scene.collection.objects.link(empty)
    if parent is not None:
        empty.parent = parent
    return empty


def apply_continuous_uv(bm: bmesh.types.BMesh, uv_scale: float = 1.8):
    """
    Continuous, seam-free metric UV projection computed per vertex so glTF 2.0
    never duplicates vertices at every face boundary — keeps 45-deg bevels smooth
    and trims GLB binary size by ~35% while preserving clean PBR map tiling!
    """
    uv_layer = bm.loops.layers.uv.verify()
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u = (co.x + co.y * 0.65) * uv_scale
            v = (co.z + co.y * 0.35) * uv_scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh_object(name: str, bm: bmesh.types.BMesh, mat, parent=None, smooth_deg: float = 56.0):
    """Converts bmesh into a clean Blender Mesh Object with UVs and auto-smooth shading."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_continuous_uv(bm, uv_scale=1.8)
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
    """
    Collects sculpted bmesh parts grouped by canonical material name inside a single
    articulated pivot bone, then flushes 1 clean single-material Mesh per material slot.
    """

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
        bevel: float = 0.008,
        segments: int = 1,
        taper_top_x: float = 1.0,
        taper_top_y: float = 1.0,
        taper_front_z: float = 1.0,
    ):
        """Chamfered, optionally tapered hard-surface armor plate / tactical component."""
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
            max_b = min(sx, sy, sz) * 0.36
            bw = min(bevel, max_b)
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
        bevel_caps: float = 0.0,
        cap_ends: bool = True,
    ):
        """Machined cylindrical part (barrel, piston, optic tube, motor pod)."""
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
        if bevel_caps > 0.0005 and cap_ends:
            cap_edges = [
                e for e in tbm.edges
                if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4
                and abs(abs(e.verts[0].co.z) - depth * 0.5) < 1e-3
            ]
            if cap_edges:
                bmesh.ops.bevel(
                    tbm,
                    geom=cap_edges,
                    offset=min(bevel_caps, min(r1, r2) * 0.4, depth * 0.25),
                    offset_type='OFFSET',
                    segments=1,
                    profile=0.5,
                    affect='EDGES',
                    clamp_overlap=True,
                )
        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_limb_segment(
        self,
        mat_key: str,
        p_start,
        p_end,
        r_start: float,
        r_end: float,
        segs: int = 8,
    ):
        """
        Builds a mathematically exact tapered limb cylinder connecting p_start -> p_end.
        Eliminates Euler guesswork so arms, elbows, and hands are 100% watertight!
        """
        v0 = Vector(p_start)
        v1 = Vector(p_end)
        delta = v1 - v0
        length = delta.length
        if length < 1e-4:
            return
        mid = (v0 + v1) * 0.5
        quat = delta.normalized().to_track_quat('Z', 'Y')

        tbm = bmesh.new()
        bmesh.ops.create_cone(
            tbm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r_start,
            radius2=r_end,
            depth=length,
        )
        xf = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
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
        """Sculpts organic/tapered superellipse loft along local Z."""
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
            r0 = ring_verts[i]
            r1 = ring_verts[i + 1]
            for k in range(segs):
                kn = (k + 1) % segs
                tbm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))

        if cap_bottom and len(ring_verts) > 0:
            tbm.faces.new(list(reversed(ring_verts[0])))
        if cap_top and len(ring_verts) > 0:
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
    ):
        """Aerodynamic ducted shroud ring / blast collar."""
        tbm = bmesh.new()
        rings = []
        for i in range(major_segs):
            th = (2.0 * math.pi * i) / major_segs
            ct, st = math.cos(th), math.sin(th)
            ring = []
            for j in range(minor_segs):
                ph = (2.0 * math.pi * j) / minor_segs
                rr = major_r + math.cos(ph) * minor_rx
                zz = math.sin(ph) * minor_rz
                ring.append(tbm.verts.new((rr * ct, rr * st, zz)))
            rings.append(ring)
        for i in range(major_segs):
            r0 = rings[i]
            r1 = rings[(i + 1) % major_segs]
            for j in range(minor_segs):
                jn = (j + 1) % minor_segs
                tbm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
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
        bevel: float = 0.006,
    ):
        """True curved cylindrical-arc armor plate facing Blender -Y (Three.js +Z)."""
        tbm = bmesh.new()
        r_out = radius + thickness * 0.5
        r_in = radius - thickness * 0.5
        z_bot = -height * 0.5
        z_top = height * 0.5

        front_bot, front_top, back_bot, back_top = [], [], [], []
        for i in range(arc_segs + 1):
            t = -0.5 + i / arc_segs
            ang = t * arc_rad
            sa, ca = math.sin(ang), math.cos(ang)
            xo = sa * r_out
            yo = (1.0 - ca) * r_out - thickness * 0.5
            xi = sa * r_in
            yi = (1.0 - ca) * r_in + thickness * 0.5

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
                offset=min(bevel, thickness * 0.30),
                offset_type='OFFSET',
                segments=1,
                profile=0.5,
                affect='EDGES',
                clamp_overlap=True,
            )

        xf = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._merge_temp(mat_key, tbm, xf)

    def add_sculpted_cape(
        self,
        mat_key: str,
        top_width: float,
        bot_width: float,
        length: float,
        thickness: float = 0.016,
        u_segs: int = 8,
        v_segs: int = 5,
        loc=(0, 0, 0),
    ):
        """Organic billowing multi-pleat sculpted tactical cloak (facing backward +Y)."""
        tbm = bmesh.new()
        grid_f, grid_b = [], []
        for iv in range(v_segs + 1):
            tv = iv / v_segs
            w = top_width + (bot_width - top_width) * (tv ** 0.85)
            z = -tv * length
            base_y = 0.04 * tv + 0.16 * (tv ** 1.6)
            row_f, row_b = [], []
            for iu in range(u_segs + 1):
                tu = -0.5 + iu / u_segs
                x = tu * w
                wrap = -0.06 * (1.0 - tv * 0.5) * (tu * 2.0) ** 2
                pleat = math.cos(tu * math.pi * 4.0) * 0.024 * tv
                y = base_y + wrap + pleat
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
# 3. SHARED ANATOMICAL LEG, ARTICULATED ARM & WEAPON SCULPTING HELPERS
# ============================================================================

def build_sculpted_leg(
    acc: BoneMeshAccumulator,
    side: int,
    hip_z: float,
    thigh_r: float,
    shin_r: float,
    boot_w: float,
    boot_l: float,
    boot_h: float,
    heavy: bool = False,
    hydraulics: bool = False,
    accent_knee: bool = False,
):
    """
    Sculpts a realistic anatomically proportioned leg in local pivot_leg space
    (pivot at z=0 = hip joint; sole rests flush at local z = -hip_z -> world z = 0!).
    """
    knee_z = -hip_z * 0.47
    ankle_z = -(hip_z - boot_h)

    # Hip joint sphere cap (eliminates gap during walking stride!)
    acc.add_sphere('mat_polymer', radius=thigh_r * 0.94, u_segs=8, v_segs=6, loc=(0, 0, -0.02))

    # 1. Anatomical thigh loft
    acc.add_loft(
        'mat_polymer',
        rings=[
            (knee_z - 0.02, thigh_r * 0.72, thigh_r * 0.76, 0, 0.005, 2.2),
            (knee_z * 0.62, thigh_r * 0.94, thigh_r * 1.00, 0, -0.006, 2.3),
            (knee_z * 0.22, thigh_r * 1.04, thigh_r * 1.08, 0, -0.004, 2.4),
            (0.01, thigh_r * 0.95, thigh_r * 0.96, 0, 0.0, 2.2),
        ],
        segs=8,
    )

    # 2. Outer thigh tactical armor / drop-leg holster plate
    acc.add_bevel_box(
        'mat_metal_primary',
        (0.042 if not heavy else 0.066, thigh_r * 1.32, hip_z * 0.27),
        loc=(side * (thigh_r * 0.92), -0.006, knee_z * 0.48),
        rot=(0, side * 0.08, 0),
        bevel=0.010,
        segments=1,
        taper_top_y=0.92,
    )

    # 3. Sculpted anatomical shin/greave armor loft (tapered calf -> slim ankle!)
    acc.add_loft(
        'mat_metal_primary',
        rings=[
            (ankle_z - 0.01, shin_r * 0.72, shin_r * 0.78, 0, 0.008, 2.6),
            (ankle_z + (knee_z - ankle_z) * 0.38, shin_r * 0.88, shin_r * 1.02, 0, 0.014, 2.6),
            (ankle_z + (knee_z - ankle_z) * 0.76, shin_r * 1.02, shin_r * 1.08, 0, 0.004, 2.8),
            (knee_z + 0.02, shin_r * 0.88, shin_r * 0.94, 0, -0.008, 2.5),
        ],
        segs=8,
    )

    # 4. Contoured hard-shell kneecap guard (facing -Y!)
    knee_mat = 'mat_accent' if accent_knee else 'mat_metal_dark'
    acc.add_bevel_box(
        knee_mat,
        (shin_r * 1.55, 0.070 if not heavy else 0.092, 0.125 if not heavy else 0.152),
        loc=(0, -(shin_r * 0.88), knee_z),
        rot=(0.12, 0, 0),
        bevel=0.016,
        segments=1,
        taper_top_x=0.86,
    )

    # 5. Optional exo-skeleton outer hydraulic piston rod
    if hydraulics:
        rod_len = hip_z * 0.74
        acc.add_cylinder(
            'mat_accent',
            0.017,
            0.017,
            rod_len,
            segs=7,
            loc=(side * (thigh_r * 1.12), 0.032, -hip_z * 0.48),
        )
        acc.add_cylinder(
            'mat_metal_dark',
            0.028,
            0.028,
            rod_len * 0.42,
            segs=7,
            loc=(side * (thigh_r * 1.12), 0.032, -hip_z * 0.68),
        )

    # 6. Sculpted tactical combat boot (lug sole sits strictly flush at z = -hip_z -> world z = 0!)
    toe_yaw = -side * 0.07  # subtle natural athletic outward toe splay!
    sole_h = boot_h * 0.34
    upper_h = boot_h - sole_h
    acc.add_bevel_box(
        'mat_polymer',
        (boot_w, boot_l, sole_h),
        loc=(0, -boot_l * 0.16, -hip_z + sole_h * 0.5),
        rot=(0, 0, toe_yaw),
        bevel=0.009,
        segments=1,
    )
    acc.add_bevel_box(
        'mat_metal_dark',
        (boot_w * 0.90, boot_l * 0.82, upper_h),
        loc=(0, -boot_l * 0.12, -hip_z + sole_h + upper_h * 0.5),
        rot=(0, 0, toe_yaw),
        bevel=0.014,
        segments=1,
        taper_top_y=0.76,
        taper_front_z=0.72,
    )
    acc.add_bevel_box(
        'mat_metal_primary' if heavy else 'mat_polymer',
        (boot_w * 0.84, boot_l * 0.34, upper_h * 0.64),
        loc=(side * 0.01, -boot_l * 0.43, -hip_z + sole_h + upper_h * 0.30),
        rot=(0, 0, toe_yaw),
        bevel=0.014,
        segments=1,
        taper_top_x=0.84,
    )


def build_articulated_arm_chain(
    acc: BoneMeshAccumulator,
    side: int,
    p_elbow,
    p_hand,
    upper_r: float,
    fore_r: float,
    pauldron_size,
    upper_mat: str,
    fore_mat: str,
    pauldron_mat: str = 'mat_metal_primary',
    trim_mat: str = 'mat_emissive',
    pauldron_gold_cap: bool = False,
):
    """
    Constructs a 100% watertight anatomical arm chain in local pivot_arm space:
      shoulder socket (0,0,0) -> deltoid pauldron -> upper arm -> elbow sphere -> forearm -> gloved hand.
    Zero disconnected joints, zero chest clipping!
    """
    p_shoulder = (0.0, 0.0, 0.0)
    # Shoulder joint ball seated tightly against torso shoulder
    acc.add_sphere(upper_mat, radius=upper_r * 1.10, u_segs=8, v_segs=6, loc=(-side * 0.02, 0, 0))
    # Contoured armor pauldron draped snugly over the deltoid
    pw, pd, ph = pauldron_size
    acc.add_bevel_box(
        pauldron_mat,
        (pw, pd, ph),
        loc=(side * (pw * 0.18), 0, ph * 0.08),
        rot=(0, side * 0.24, 0),
        bevel=min(pw, pd, ph) * 0.16,
        segments=1,
        taper_top_y=0.86,
    )
    if pauldron_gold_cap:
        acc.add_bevel_box(
            'mat_accent',
            (pw * 1.06, pd * 1.05, ph * 0.26),
            loc=(side * (pw * 0.22), 0, ph * 0.56),
            rot=(0, side * 0.24, 0),
            bevel=0.010,
            segments=1,
        )
    else:
        acc.add_bevel_box(
            trim_mat,
            (0.020, pd * 0.62, 0.024),
            loc=(side * (pw * 0.66), 0, ph * 0.12),
            rot=(0, side * 0.24, 0),
            bevel=0.003,
            segments=1,
        )

    # Exact upper arm cylinder (shoulder -> elbow)
    acc.add_limb_segment(upper_mat, p_shoulder, p_elbow, upper_r * 1.04, upper_r * 0.88, segs=8)
    # Armored elbow pad sphere
    acc.add_sphere('mat_metal_dark', radius=fore_r * 1.08, u_segs=8, v_segs=6, loc=p_elbow)
    # Exact armored forearm cylinder (elbow -> hand)
    acc.add_limb_segment(fore_mat, p_elbow, p_hand, fore_r * 1.04, fore_r * 0.84, segs=8)
    # Gloved tactical hand grasping weapon/shield
    acc.add_sphere('mat_metal_dark', radius=fore_r * 0.96, u_segs=7, v_segs=5, loc=p_hand)


def add_sculpted_carbine(acc: BoneMeshAccumulator, base_loc, scale: float = 1.0, heavy_boss: bool = False):
    """Adds a chamfered modern tactical rifle pointing along Blender -Y (Three.js +Z)."""
    bx, by, bz = base_loc
    s = scale

    # Upper & lower chamfered receiver
    acc.add_bevel_box('mat_metal_dark', (0.064 * s, 0.38 * s, 0.095 * s), loc=(bx, by - 0.12 * s, bz), bevel=0.008 * s, segments=1)
    # Top Picatinny / gilded boss rail
    acc.add_bevel_box('mat_accent' if heavy_boss else 'mat_metal_primary', (0.036 * s, 0.46 * s, 0.022 * s), loc=(bx, by - 0.22 * s, bz + 0.056 * s), bevel=0.004 * s, segments=1)
    # Ventilated M-LOK handguard
    acc.add_bevel_box('mat_metal_primary', (0.058 * s, 0.28 * s, 0.072 * s), loc=(bx, by - 0.43 * s, bz + 0.008 * s), bevel=0.009 * s, segments=1)
    # Precision barrel + compensator muzzle brake (axis along Y!)
    acc.add_cylinder('mat_metal_dark', 0.013 * s, 0.015 * s, 0.24 * s, segs=8, loc=(bx, by - 0.64 * s, bz + 0.010 * s), rot=(math.pi * 0.5, 0, 0))
    acc.add_bevel_box('mat_accent' if heavy_boss else 'mat_metal_dark', (0.036 * s, 0.075 * s, 0.036 * s), loc=(bx, by - 0.77 * s, bz + 0.010 * s), bevel=0.005 * s, segments=1)
    # Crane tactical buttstock (toward +Y)
    acc.add_bevel_box('mat_polymer', (0.048 * s, 0.21 * s, 0.096 * s), loc=(bx, by + 0.16 * s, bz - 0.01 * s), bevel=0.008 * s, segments=1, taper_top_x=0.80)
    # Angled ergonomic pistol grip
    acc.add_bevel_box('mat_polymer', (0.038 * s, 0.054 * s, 0.115 * s), loc=(bx, by - 0.01 * s, bz - 0.088 * s), rot=(-0.26, 0, 0), bevel=0.006 * s, segments=1)

    if heavy_boss:
        acc.add_cylinder('mat_metal_dark', 0.090 * s, 0.090 * s, 0.090 * s, segs=10, loc=(bx, by - 0.21 * s, bz - 0.115 * s), rot=(0, math.pi * 0.5, 0))
        acc.add_cylinder('mat_accent', 0.046 * s, 0.046 * s, 0.102 * s, segs=8, loc=(bx, by - 0.21 * s, bz - 0.115 * s), rot=(0, math.pi * 0.5, 0))
        acc.add_cylinder('mat_accent', 0.025 * s, 0.025 * s, 0.27 * s, segs=8, loc=(bx, by - 0.44 * s, bz - 0.048 * s), rot=(math.pi * 0.5, 0, 0))
    else:
        acc.add_bevel_box('mat_polymer', (0.036 * s, 0.072 * s, 0.175 * s), loc=(bx, by - 0.21 * s, bz - 0.115 * s), rot=(0.24, 0, 0), bevel=0.005 * s, segments=1)

    # Reflex / Holo optic housing + glass + glowing reticle dot
    acc.add_bevel_box('mat_metal_dark', (0.048 * s, 0.105 * s, 0.056 * s), loc=(bx, by - 0.15 * s, bz + 0.090 * s), bevel=0.006 * s, segments=1)
    acc.add_bevel_box('mat_glass', (0.034 * s, 0.012 * s, 0.036 * s), loc=(bx, by - 0.205 * s, bz + 0.092 * s), bevel=0.002 * s, segments=1)
    acc.add_bevel_box('mat_emissive', (0.018 * s, 0.014 * s, 0.016 * s), loc=(bx, by - 0.155 * s, bz + 0.092 * s), bevel=0.002 * s, segments=1)


# ============================================================================
# 4. ENEMY 1: enemy_scout_drone.glb (0.96m W x 0.41m H, centered 0,0,0)
# ============================================================================

def build_enemy_scout_drone():
    clear_scene()
    palette = create_enemy_palette(
        primary_hex=0x374353,   # forged carbon-titanium carapace
        primary_metal=0.72,
        primary_rough=0.30,
        dark_hex=0x1E2530,
        polymer_hex=0x161B22,
        accent_hex=0xD47A2A,    # brushed anodized tactical amber-copper
        glass_hex=0x7CCBFF,
        emissive_hex=0xFF4524,  # sharp FLIR optic crimson-amber glow
        emissive_strength=2.6,
        fabric_hex=0x2B333E,
    )

    root = make_pivot('root_scout_drone', Vector((0, 0, 0)))
    body_acc = BoneMeshAccumulator('drone_hull', root, palette)

    # 1. Faceted stealth-aerodynamic lofted carbon-titanium fuselage (forward = -Y)
    body_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (-0.042, 0.145, 0.175, 0, 0.01, 2.8),
            (-0.010, 0.195, 0.235, 0, -0.01, 2.4),
            (0.045, 0.185, 0.240, 0, -0.02, 2.6),
            (0.088, 0.130, 0.180, 0, 0.00, 3.0),
            (0.105, 0.085, 0.125, 0, 0.01, 2.8),
        ],
        segs=8,
    )
    body_acc.add_bevel_box('mat_metal_dark', (0.15, 0.14, 0.068), loc=(0, -0.235, 0.022), rot=(-0.18, 0, 0), bevel=0.012, segments=1, taper_top_x=0.76)
    body_acc.add_bevel_box('mat_emissive', (0.095, 0.024, 0.016), loc=(0, -0.305, 0.026), bevel=0.003, segments=1)
    body_acc.add_bevel_box('mat_accent', (0.12, 0.16, 0.022), loc=(0, -0.01, 0.108), bevel=0.005, segments=1, taper_top_x=0.72)
    for sx in (-0.065, 0.065):
        body_acc.add_cylinder('mat_metal_dark', 0.0045, 0.007, 0.16, segs=6, loc=(sx, 0.19, 0.125), rot=(-0.38, 0, 0))
    body_acc.add_bevel_box('mat_polymer', (0.24, 0.28, 0.036), loc=(0, 0.01, -0.048), bevel=0.007, segments=1)

    # 2. Four swept X-frame carbon booms + aerodynamic ducted rotor shrouds + brushless motors
    arm_coords = [
        (1, +0.32, -0.31),
        (2, +0.32, +0.31),
        (3, -0.32, +0.31),
        (4, -0.32, -0.31),
    ]
    for idx, px, py in arm_coords:
        ang_z = math.atan2(py, px)
        reach = math.hypot(px, py)
        body_acc.add_bevel_box(
            'mat_polymer',
            (reach * 0.78, 0.044, 0.034),
            loc=(px * 0.52, py * 0.52, 0.032),
            rot=(0, -0.06 if px > 0 else 0.06, ang_z),
            bevel=0.007,
            segments=1,
        )
        body_acc.add_cylinder('mat_metal_dark', 0.042, 0.046, 0.068, segs=8, loc=(px, py, 0.046))
        body_acc.add_cylinder('mat_accent', 0.038, 0.038, 0.020, segs=8, loc=(px, py, 0.078))
        body_acc.add_torus_duct(
            'mat_metal_primary',
            major_r=0.155,
            minor_rx=0.013,
            minor_rz=0.022,
            major_segs=14,
            minor_segs=6,
            loc=(px, py, 0.066),
        )
        body_acc.add_bevel_box('mat_polymer', (0.29, 0.014, 0.010), loc=(px, py, 0.044), rot=(0, 0, ang_z), bevel=0.0, segments=1)
        body_acc.add_sphere('mat_emissive' if py < 0 else 'mat_accent', radius=0.015, u_segs=6, v_segs=4, loc=(px, py, 0.006))

        rotor_piv = make_pivot(f'pivot_rotor_{idx}', Vector((px, py, 0.092)), parent=root)
        r_acc = BoneMeshAccumulator(f'rotor_{idx}', rotor_piv, palette)
        r_acc.add_cylinder('mat_metal_dark', 0.022, 0.014, 0.020, segs=8, loc=(0, 0, 0.005))
        for b_dir in (1, -1):
            r_acc.add_bevel_box('mat_polymer', (0.135, 0.026, 0.006), loc=(b_dir * 0.072, 0, 0.002), rot=(0.16 * b_dir, 0, 0), bevel=0.0, segments=1, taper_top_y=0.72)
            r_acc.add_bevel_box('mat_accent', (0.024, 0.022, 0.0065), loc=(b_dir * 0.132, 0, 0.002), rot=(0.16 * b_dir, 0, 0), bevel=0.0, segments=1)
        r_acc.flush()

    body_acc.flush()

    # 3. Underbelly 2-axis Stabilized Optical FLIR Gimbal (`pivot_gimbal`)
    gimbal_piv = make_pivot('pivot_gimbal', Vector((0, -0.06, -0.095)), parent=root)
    g_acc = BoneMeshAccumulator('gimbal', gimbal_piv, palette)
    g_acc.add_bevel_box('mat_metal_dark', (0.145, 0.042, 0.026), loc=(0, 0, 0.042), bevel=0.004, segments=1)
    for sx in (-0.076, 0.076):
        g_acc.add_bevel_box('mat_metal_dark', (0.018, 0.036, 0.078), loc=(sx, 0, 0.008), bevel=0.003, segments=1)
    g_acc.add_sphere('mat_metal_primary', radius=0.088, u_segs=12, v_segs=8, loc=(0, 0, -0.022))
    g_acc.add_cylinder('mat_accent', 0.056, 0.050, 0.032, segs=10, loc=(0, -0.078, -0.022), rot=(math.pi * 0.5, 0, 0))
    g_acc.add_sphere('mat_emissive', radius=0.040, u_segs=8, v_segs=6, loc=(0, -0.078, -0.022), scale=(1.0, 0.45, 1.0))
    g_acc.add_sphere('mat_glass', radius=0.048, u_segs=10, v_segs=7, loc=(0, -0.085, -0.022), scale=(1.0, 0.52, 1.0))
    g_acc.flush()

    return export_enemy('enemy_scout_drone.glb', root)


# ============================================================================
# 5. ENEMY 2: enemy_trooper.glb (1.82m tall, ground z=0)
# ============================================================================

def build_enemy_trooper():
    clear_scene()
    palette = create_enemy_palette(
        primary_hex=0x465445,   # tactical olive-drab ceramic plate carrier
        primary_metal=0.45,
        primary_rough=0.46,
        dark_hex=0x232B36,      # gunmetal weapons & helmet hardware
        polymer_hex=0x28313D,   # charcoal combat fatigues
        accent_hex=0xB89862,    # muted desert-tan buckle / rail trim
        glass_hex=0x88D0F8,     # ballistic goggles lens
        emissive_hex=0xF59E0B,  # tactical amber visor optic strip
        emissive_strength=2.2,
        fabric_hex=0x5D5645,    # coyote cordura mag pouches & face mask
    )

    root = make_pivot('root_trooper', Vector((0, 0, 0)))

    # Pelvis / Tactical Battle Belt
    pelvis_acc = BoneMeshAccumulator('trooper_pelvis', root, palette)
    pelvis_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.80, 0.210, 0.128, 0, 0, 2.8),
            (0.88, 0.228, 0.138, 0, 0, 3.0),
            (0.95, 0.215, 0.132, 0, 0, 2.8),
        ],
        segs=10,
    )
    pelvis_acc.add_bevel_box('mat_fabric_skin', (0.46, 0.29, 0.068), loc=(0, 0, 0.90), bevel=0.010, segments=1)
    pelvis_acc.add_bevel_box('mat_accent', (0.075, 0.04, 0.055), loc=(0, -0.148, 0.90), bevel=0.005, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.17, 0.06, 0.14), loc=(0, -0.128, 0.81), bevel=0.012, segments=1, taper_top_x=1.12)
    pelvis_acc.flush()

    # Articulated Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 0.86)
    hip_z = 0.86
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.155, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_sculpted_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.094,
            shin_r=0.078,
            boot_w=0.148,
            boot_l=0.278,
            boot_h=0.135,
        )
        acc.flush()

    # Articulated Torso (`pivot_torso` at torsoY = 0.95)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 0.95)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.00, 0.205, 0.128, 0, 0, 2.6),
            (0.22, 0.238, 0.142, 0, -0.004, 2.8),
            (0.46, 0.280, 0.150, 0, -0.006, 2.8),
            (0.56, 0.195, 0.122, 0, 0.000, 2.4),
        ],
        segs=10,
    )
    # Front beveled SAPI ceramic plate carrier + back hydration pack
    t_acc.add_bevel_box('mat_metal_primary', (0.36, 0.088, 0.39), loc=(0, -0.136, 0.295), bevel=0.018, segments=1, taper_top_x=0.80)
    t_acc.add_bevel_box('mat_metal_primary', (0.33, 0.135, 0.38), loc=(0, 0.158, 0.295), bevel=0.018, segments=1, taper_top_x=0.86)
    for sx in (-0.135, 0.135):
        t_acc.add_bevel_box('mat_fabric_skin', (0.078, 0.25, 0.048), loc=(sx, 0.0, 0.515), bevel=0.009, segments=1)
    for mx in (-0.105, 0.0, 0.105):
        t_acc.add_bevel_box('mat_fabric_skin', (0.082, 0.056, 0.135), loc=(mx, -0.192, 0.175), bevel=0.009, segments=1)
    t_acc.add_bevel_box('mat_emissive', (0.11, 0.018, 0.020), loc=(0, -0.185, 0.42), bevel=0.003, segments=1)
    # Padded armored collar + neck + comms whip antenna
    t_acc.add_cylinder('mat_fabric_skin', 0.105, 0.125, 0.11, segs=10, loc=(0, 0, 0.575))
    t_acc.add_cylinder('mat_metal_dark', 0.005, 0.008, 0.28, segs=6, loc=(0.15, 0.21, 0.56), rot=(-0.18, 0, 0))
    t_acc.flush()

    # Articulated Head (`pivot_head` at local +0.62 -> world z=1.57, helmet crown = 1.82m!)
    head_piv = make_pivot('pivot_head', Vector((0, 0, 0.62)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    h_acc.add_sphere('mat_polymer', radius=0.108, u_segs=10, v_segs=7, loc=(0, 0.005, 0.115), scale=(0.94, 1.04, 1.12))
    h_acc.add_bevel_box('mat_fabric_skin', (0.135, 0.095, 0.092), loc=(0, -0.068, 0.065), bevel=0.020, segments=1, taper_top_x=1.10)
    # Sculpted Ops-Core FAST ballistic helmet dome (crown z = 0.250 -> world 1.820m!)
    h_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.115, 0.125, 0.142, 0, 0.012, 2.3),
            (0.165, 0.134, 0.152, 0, 0.006, 2.2),
            (0.212, 0.118, 0.134, 0, 0.004, 2.1),
            (0.242, 0.072, 0.084, 0, 0.004, 2.0),
            (0.250, 0.022, 0.026, 0, 0.004, 2.0),
        ],
        segs=10,
    )
    for sx in (-0.132, 0.132):
        h_acc.add_bevel_box('mat_accent', (0.024, 0.135, 0.042), loc=(sx, 0.005, 0.145), bevel=0.005, segments=1)
    h_acc.add_bevel_box('mat_metal_dark', (0.11, 0.052, 0.068), loc=(0, 0.145, 0.140), bevel=0.008, segments=1)
    h_acc.add_bevel_box('mat_metal_dark', (0.068, 0.044, 0.052), loc=(0, -0.142, 0.188), bevel=0.006, segments=1)
    for sx in (-0.042, 0.042):
        h_acc.add_cylinder('mat_metal_dark', 0.019, 0.021, 0.068, segs=8, loc=(sx, -0.175, 0.190), rot=(math.pi * 0.5, 0, 0))
        h_acc.add_cylinder('mat_emissive', 0.014, 0.014, 0.012, segs=8, loc=(sx, -0.210, 0.190), rot=(math.pi * 0.5, 0, 0))
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.118, arc_rad=1.25, height=0.044, thickness=0.014, arc_segs=6, loc=(0, -0.112, 0.125), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.128, arc_rad=1.35, height=0.062, thickness=0.014, arc_segs=6, loc=(0, -0.126, 0.125), bevel=0.003)
    h_acc.flush()

    # Exact Watertight Two-Handed Rifle Stance!
    # Rifle lives in `pivot_arm_r` (at torso x=-0.30, y=-0.01, z=0.46) with base_loc=(0.14, -0.26, -0.16)
    # -> in torso space: pistol grip at (-0.16, -0.27, 0.22), handguard grip at (-0.16, -0.66, 0.29)!
    # Left arm (at torso x=+0.30, y=-0.01, z=0.46) reaches cleanly forward-outside chest to handguard (-0.46, -0.64, -0.17)!
    l_arm = make_pivot('pivot_arm_l', Vector((0.30, -0.01, 0.46)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_articulated_arm_chain(
        la,
        side=1,
        p_elbow=(-0.08, -0.22, -0.26),
        p_hand=(-0.38, -0.58, -0.17),
        upper_r=0.054,
        fore_r=0.044,
        pauldron_size=(0.135, 0.185, 0.145),
        upper_mat='mat_polymer',
        fore_mat='mat_fabric_skin',
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.30, -0.01, 0.46)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_articulated_arm_chain(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.05, -0.23),
        p_hand=(0.20, -0.22, -0.23),
        upper_r=0.054,
        fore_r=0.044,
        pauldron_size=(0.135, 0.185, 0.145),
        upper_mat='mat_polymer',
        fore_mat='mat_fabric_skin',
    )
    add_sculpted_carbine(ra, base_loc=(0.20, -0.22, -0.16), scale=0.96, heavy_boss=False)
    ra.flush()

    return export_enemy('enemy_trooper.glb', root)


# ============================================================================
# 6. ENEMY 3: enemy_breacher.glb (1.88m tall, ground z=0, curved mesh_shield)
# ============================================================================

def build_enemy_breacher():
    clear_scene()
    palette = create_enemy_palette(
        primary_hex=0x344152,   # heavy dark-slate CQB ballistic composite
        primary_metal=0.62,
        primary_rough=0.38,
        dark_hex=0x202834,
        polymer_hex=0x1B222C,
        accent_hex=0xD4A428,    # hazard amber-gold trim on shield & helmet
        glass_hex=0x7CD6FF,     # thick armored ballistic viewport glass
        emissive_hex=0x22D3EE,  # crisp cyan visor & shield viewport light bar
        emissive_strength=2.3,
        fabric_hex=0x2A323F,
    )

    root = make_pivot('root_breacher', Vector((0, 0, 0)))

    # Heavy Ballistic Pelvis + Groin Blast Guard
    pelvis_acc = BoneMeshAccumulator('breacher_pelvis', root, palette)
    pelvis_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.81, 0.235, 0.148, 0, 0, 3.0),
            (0.90, 0.255, 0.158, 0, 0, 3.2),
            (0.98, 0.242, 0.152, 0, 0, 3.0),
        ],
        segs=10,
    )
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.24, 0.075, 0.19), loc=(0, -0.155, 0.84), bevel=0.016, segments=1, taper_top_x=1.12)
    pelvis_acc.flush()

    # Heavy CQB Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 0.88)
    hip_z = 0.88
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.17, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_sculpted_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.106,
            shin_r=0.090,
            boot_w=0.168,
            boot_l=0.295,
            boot_h=0.145,
            heavy=True,
        )
        acc.flush()

    # Heavy Armored Torso + High Blast Collar (`pivot_torso` at torsoY = 0.98)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 0.98)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_polymer',
        rings=[
            (0.00, 0.235, 0.150, 0, 0, 2.8),
            (0.24, 0.275, 0.168, 0, -0.004, 3.0),
            (0.50, 0.315, 0.175, 0, -0.006, 3.0),
            (0.60, 0.215, 0.148, 0, 0.000, 2.6),
        ],
        segs=10,
    )
    t_acc.add_bevel_box('mat_metal_primary', (0.43, 0.11, 0.44), loc=(0, -0.160, 0.31), bevel=0.022, segments=1, taper_top_x=0.84)
    t_acc.add_bevel_box('mat_metal_dark', (0.28, 0.055, 0.22), loc=(0, -0.212, 0.34), bevel=0.010, segments=1)
    t_acc.add_bevel_box('mat_metal_primary', (0.39, 0.16, 0.43), loc=(0, 0.180, 0.31), bevel=0.022, segments=1)
    t_acc.add_torus_duct('mat_metal_dark', major_r=0.165, minor_rx=0.044, minor_rz=0.055, major_segs=12, minor_segs=6, loc=(0, 0, 0.59))
    t_acc.flush()

    # Heavy Altyn CQB Helmet (`pivot_head` at local +0.66 -> world z=1.64, crown = 1.88m!)
    head_piv = make_pivot('pivot_head', Vector((0, 0, 0.66)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    h_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.055, 0.132, 0.148, 0, 0.008, 2.3),
            (0.125, 0.154, 0.168, 0, 0.005, 2.2),
            (0.188, 0.136, 0.148, 0, 0.002, 2.1),
            (0.228, 0.086, 0.095, 0, 0.002, 2.0),
            (0.240, 0.026, 0.028, 0, 0.002, 2.0),
        ],
        segs=12,
    )
    h_acc.add_curved_arc_plate('mat_metal_dark', radius=0.155, arc_rad=1.55, height=0.175, thickness=0.032, arc_segs=6, loc=(0, -0.148, 0.112), bevel=0.006)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.164, arc_rad=1.08, height=0.036, thickness=0.012, arc_segs=6, loc=(0, -0.162, 0.128), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.172, arc_rad=1.18, height=0.048, thickness=0.012, arc_segs=6, loc=(0, -0.170, 0.128), bevel=0.002)
    h_acc.add_bevel_box('mat_accent', (0.046, 0.15, 0.022), loc=(0, 0.0, 0.236), bevel=0.004, segments=1)
    h_acc.flush()

    # Left Arm (`pivot_arm_l`) + HERO CURVED BALLISTIC RIOT SHIELD (`mesh_shield`)
    l_arm = make_pivot('pivot_arm_l', Vector((0.36, -0.02, 0.46)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_articulated_arm_chain(
        la,
        side=1,
        p_elbow=(0.03, -0.14, -0.22),
        p_hand=(-0.12, -0.38, -0.24),
        upper_r=0.064,
        fore_r=0.056,
        pauldron_size=(0.175, 0.225, 0.175),
        upper_mat='mat_polymer',
        fore_mat='mat_metal_dark',
    )
    la.flush()

    # Dedicated `mesh_shield` object (0.72m wide x 1.12m tall, positioned cleanly so Altyn cyan visor peeks over top!)
    s_helper = BoneMeshAccumulator('tmp_shield', l_arm, palette)
    s_helper.add_curved_arc_plate(
        'mat_metal_primary',
        radius=0.82,
        arc_rad=0.88,
        height=1.12,
        thickness=0.054,
        arc_segs=8,
        loc=(0, 0, 0),
        taper_top=0.94,
        bevel=0.010,
    )
    primary_shield_bm = s_helper.buckets.pop('mat_metal_primary')
    mesh_shield = finalize_bmesh_object('mesh_shield', primary_shield_bm, palette['mat_metal_primary'], parent=l_arm)
    # Top of shield sits at world z = 0.98 + 0.46 - 0.36 + 0.56 = 1.64m -> helmet visor at 1.77m peeks heroically above!
    mesh_shield.location = Vector((-0.14, -0.44, -0.36))
    mesh_shield.rotation_euler = Euler((0, 0, 0.20), 'XYZ')

    sh_det = BoneMeshAccumulator('shield_detail', mesh_shield, palette)
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.85, arc_rad=0.86, height=0.066, thickness=0.068, arc_segs=8, loc=(0, -0.012, 0.535), bevel=0.008)
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.85, arc_rad=0.90, height=0.070, thickness=0.068, arc_segs=8, loc=(0, -0.012, -0.535), bevel=0.008)
    sh_det.add_curved_arc_plate('mat_metal_dark', radius=0.85, arc_rad=0.58, height=0.165, thickness=0.030, arc_segs=6, loc=(0, -0.024, 0.32), bevel=0.006)
    sh_det.add_curved_arc_plate('mat_glass', radius=0.86, arc_rad=0.48, height=0.108, thickness=0.020, arc_segs=6, loc=(0, -0.035, 0.32), bevel=0.003)
    sh_det.add_curved_arc_plate('mat_emissive', radius=0.865, arc_rad=0.44, height=0.026, thickness=0.014, arc_segs=6, loc=(0, -0.044, 0.24), bevel=0.0)
    sh_det.add_curved_arc_plate('mat_accent', radius=0.855, arc_rad=0.84, height=0.084, thickness=0.018, arc_segs=8, loc=(0, -0.030, -0.39), bevel=0.0)
    sh_det.flush()

    # Right Arm (`pivot_arm_r`) + Compact Suppressed CQB SMG peeking around shield edge
    r_arm = make_pivot('pivot_arm_r', Vector((-0.36, -0.02, 0.46)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_articulated_arm_chain(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.08, -0.22),
        p_hand=(-0.03, -0.34, -0.24),
        upper_r=0.064,
        fore_r=0.054,
        pauldron_size=(0.175, 0.225, 0.175),
        upper_mat='mat_polymer',
        fore_mat='mat_metal_dark',
    )
    ra.add_bevel_box('mat_metal_dark', (0.066, 0.29, 0.11), loc=(-0.03, -0.44, -0.18), bevel=0.010, segments=1)
    ra.add_cylinder('mat_metal_primary', 0.022, 0.022, 0.17, segs=8, loc=(-0.03, -0.66, -0.165), rot=(math.pi * 0.5, 0, 0))
    ra.add_bevel_box('mat_polymer', (0.034, 0.048, 0.185), loc=(-0.03, -0.50, -0.305), rot=(0.14, 0, 0), bevel=0.005, segments=1)
    ra.add_bevel_box('mat_emissive', (0.022, 0.024, 0.020), loc=(-0.03, -0.44, -0.108), bevel=0.002, segments=1)
    ra.flush()

    return export_enemy('enemy_breacher.glb', root)


# ============================================================================
# 7. ENEMY 4: enemy_juggernaut.glb (2.14m tall, ground z=0, pivot_rotary_barrel)
# ============================================================================

def build_enemy_juggernaut():
    clear_scene()
    palette = create_enemy_palette(
        primary_hex=0x445366,   # heavy industrial titanium exo-armor
        primary_metal=0.76,
        primary_rough=0.30,
        dark_hex=0x1F2734,
        polymer_hex=0x19202B,
        accent_hex=0xD88928,    # industrial amber-gold hydraulic & hazard trim
        glass_hex=0x74D8FF,     # heavy ballistic visor dome glass
        emissive_hex=0xFF8C1A,  # blazing amber power-core reactor vents & skull visor
        emissive_strength=2.6,
        fabric_hex=0x2B3442,
    )

    root = make_pivot('root_juggernaut', Vector((0, 0, 0)))

    # Massive Hydraulic Pelvis Actuator Block
    pelvis_acc = BoneMeshAccumulator('jug_pelvis', root, palette)
    pelvis_acc.add_bevel_box('mat_metal_dark', (0.58, 0.36, 0.22), loc=(0, 0, 0.96), bevel=0.024, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.28, 0.11, 0.21), loc=(0, -0.19, 0.90), bevel=0.018, segments=1, taper_top_x=1.15)
    pelvis_acc.add_bevel_box('mat_accent', (0.48, 0.05, 0.045), loc=(0, -0.195, 1.01), bevel=0.007, segments=1)
    pelvis_acc.flush()

    # Massive Hydraulic Exo-Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 0.94)
    hip_z = 0.94
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.22, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_sculpted_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.130,
            shin_r=0.116,
            boot_w=0.225,
            boot_l=0.345,
            boot_h=0.165,
            heavy=True,
            hydraulics=True,
            accent_knee=True,
        )
        acc.flush()

    # Massive Layered Ceramic-Composite Exo-Torso (`pivot_torso` at torsoY = 1.04)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 1.04)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.00, 0.29, 0.19, 0, 0, 3.2),
            (0.26, 0.35, 0.23, 0, -0.01, 3.4),
            (0.56, 0.40, 0.24, 0, -0.015, 3.4),
            (0.68, 0.29, 0.20, 0, 0.00, 3.0),
        ],
        segs=10,
    )
    t_acc.add_bevel_box('mat_metal_dark', (0.52, 0.14, 0.34), loc=(0, -0.22, 0.37), rot=(-0.16, 0, 0), bevel=0.020, segments=1, taper_top_x=0.84)
    t_acc.add_bevel_box('mat_emissive', (0.16, 0.032, 0.064), loc=(0, -0.295, 0.41), bevel=0.005, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.42, 0.035, 0.044), loc=(0, -0.265, 0.18), bevel=0.006, segments=1)
    t_acc.add_torus_duct('mat_metal_dark', major_r=0.24, minor_rx=0.058, minor_rz=0.068, major_segs=14, minor_segs=6, loc=(0, -0.01, 0.69))
    # Dorsal hydraulic exoskeleton spine + twin shoulder power-core reactor vents (+Y = back!)
    t_acc.add_bevel_box('mat_metal_dark', (0.24, 0.18, 0.56), loc=(0, 0.24, 0.34), bevel=0.018, segments=1)
    for sx in (-0.25, 0.25):
        tilt_y = -0.18 if sx < 0 else 0.18
        t_acc.add_bevel_box('mat_metal_dark', (0.18, 0.20, 0.32), loc=(sx, 0.23, 0.60), rot=(0.20, tilt_y, 0), bevel=0.018, segments=1)
        t_acc.add_cylinder('mat_emissive', 0.060, 0.066, 0.25, segs=8, loc=(sx, 0.24, 0.66), rot=(0.20, tilt_y, 0))
        t_acc.add_cylinder('mat_accent', 0.078, 0.072, 0.048, segs=8, loc=(sx, 0.27, 0.79), rot=(0.20, tilt_y, 0))
    t_acc.flush()

    # Armored Dome & Skull-Visor Helmet (`pivot_head` at local +0.72 -> world z=1.76, crown = 2.14m!)
    head_piv = make_pivot('pivot_head', Vector((0, -0.01, 0.72)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    h_acc.add_loft(
        'mat_metal_primary',
        rings=[
            (0.05, 0.175, 0.185, 0, 0.005, 2.5),
            (0.16, 0.205, 0.215, 0, 0.002, 2.4),
            (0.27, 0.182, 0.190, 0, 0.002, 2.2),
            (0.35, 0.118, 0.125, 0, 0.002, 2.1),
            (0.38, 0.040, 0.042, 0, 0.002, 2.0),
        ],
        segs=12,
    )
    h_acc.add_bevel_box('mat_metal_dark', (0.28, 0.14, 0.095), loc=(0, -0.13, 0.28), rot=(-0.15, 0, 0), bevel=0.014, segments=1)
    h_acc.add_bevel_box('mat_metal_dark', (0.25, 0.13, 0.11), loc=(0, -0.14, 0.09), rot=(0.14, 0, 0), bevel=0.014, segments=1, taper_top_x=1.10)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.196, arc_rad=1.42, height=0.068, thickness=0.018, arc_segs=6, loc=(0, -0.195, 0.19), bevel=0.0)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.208, arc_rad=1.50, height=0.084, thickness=0.014, arc_segs=6, loc=(0, -0.208, 0.19), bevel=0.003)
    h_acc.flush()

    # Exact Watertight Exo-Arm Two-Handed Minigun Grip!
    # Minigun in `pivot_arm_r` (torso x=-0.46) sits at gx=+0.22, gy=-0.44, gz=-0.34 -> torso (-0.24, -0.47, 0.20)
    # Chainsaw top carry handle in torso space: (-0.24, -0.58, 0.36) -> in `pivot_arm_l` (torso x=+0.46): (-0.70, -0.55, -0.18)!
    l_arm = make_pivot('pivot_arm_l', Vector((0.46, -0.03, 0.54)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_articulated_arm_chain(
        la,
        side=1,
        p_elbow=(-0.10, -0.26, -0.28),
        p_hand=(-0.54, -0.56, -0.19),
        upper_r=0.088,
        fore_r=0.074,
        pauldron_size=(0.24, 0.32, 0.22),
        upper_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        trim_mat='mat_accent',
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.46, -0.03, 0.54)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_articulated_arm_chain(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.06, -0.27),
        p_hand=(0.22, -0.34, -0.32),
        upper_r=0.088,
        fore_r=0.074,
        pauldron_size=(0.24, 0.32, 0.22),
        upper_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        trim_mat='mat_accent',
    )

    # Heavy motorized rotary minigun housing (pointing along Blender -Y -> Three.js +Z!)
    gx, gy, gz = (0.28, -0.44, -0.34)
    ra.add_bevel_box('mat_metal_dark', (0.21, 0.46, 0.22), loc=(gx, gy - 0.10, gz), bevel=0.022, segments=1)
    ra.add_bevel_box('mat_metal_primary', (0.17, 0.24, 0.030), loc=(gx, gy - 0.14, gz + 0.165), bevel=0.005, segments=1)
    for sx in (-0.075, 0.075):
        ra.add_bevel_box('mat_metal_dark', (0.026, 0.034, 0.085), loc=(gx + sx, gy - 0.03, gz + 0.125), bevel=0.004, segments=1)
    ra.add_cylinder('mat_accent', 0.135, 0.135, 0.21, segs=10, loc=(gx, gy - 0.14, gz - 0.165), rot=(0, math.pi * 0.5, 0))
    ra.add_cylinder('mat_metal_primary', 0.105, 0.110, 0.14, segs=10, loc=(gx, gy - 0.37, gz + 0.01), rot=(math.pi * 0.5, 0, 0))
    ra.flush()

    # Dedicated spinning 6-barrel cluster pivot (`pivot_rotary_barrel`)
    rotary_piv = make_pivot('pivot_rotary_barrel', Vector((gx, gy - 0.43, gz + 0.01)), parent=r_arm)
    rb = BoneMeshAccumulator('rotary_barrel', rotary_piv, palette)
    barrel_len = 0.64
    ring_r = 0.056
    for k in range(6):
        ang = (2.0 * math.pi * k) / 6.0
        bx = math.cos(ang) * ring_r
        bz = math.sin(ang) * ring_r
        rb.add_cylinder('mat_metal_primary', 0.0155, 0.0155, barrel_len, segs=6, loc=(bx, -barrel_len * 0.5, bz), rot=(math.pi * 0.5, 0, 0))
    rb.add_cylinder('mat_metal_dark', 0.082, 0.082, 0.034, segs=10, loc=(0, -0.24, 0), rot=(math.pi * 0.5, 0, 0))
    rb.add_cylinder('mat_accent', 0.084, 0.084, 0.040, segs=10, loc=(0, -0.56, 0), rot=(math.pi * 0.5, 0, 0))
    rb.flush()

    return export_enemy('enemy_juggernaut.glb', root)


# ============================================================================
# 8. ENEMY 5: enemy_boss_commander.glb (2.48m tall, ground z=0, 红隼指挥官)
# ============================================================================

def build_enemy_boss_commander():
    clear_scene()
    palette = create_enemy_palette(
        primary_hex=0x5D1826,   # imperial crimson-obsidian composite armor
        primary_metal=0.70,
        primary_rough=0.28,
        dark_hex=0x1B1E29,      # obsidian exo-chassis
        polymer_hex=0x181B24,
        accent_hex=0xE2B864,    # brushed champagne-gold commander filigree & crown
        glass_hex=0xFFE4B5,     # gilded ballistic knight-ops lens
        emissive_hex=0xFACC15,  # blazing golden commander T-visor & sternum core
        emissive_strength=2.6,
        fabric_hex=0x6B1429,    # rich imperial crimson heavy draped cape
        fabric_double_sided=True,
    )

    root = make_pivot('root_boss_commander', Vector((0, 0, 0)))

    # Regal Armored Pelvis + Segmented Front Tasset Plate + Gilded Buckle
    pelvis_acc = BoneMeshAccumulator('boss_pelvis', root, palette)
    pelvis_acc.add_bevel_box('mat_metal_dark', (0.56, 0.34, 0.21), loc=(0, 0, 1.10), bevel=0.024, segments=1)
    pelvis_acc.add_bevel_box('mat_metal_primary', (0.24, 0.075, 0.24), loc=(0, -0.185, 1.00), bevel=0.016, segments=1, taper_top_x=1.12)
    pelvis_acc.add_bevel_box('mat_accent', (0.16, 0.05, 0.072), loc=(0, -0.195, 1.12), bevel=0.008, segments=1)
    pelvis_acc.flush()

    # Commanding Tall Armored Legs (`pivot_leg_l` / `pivot_leg_r` at hipY = 1.08)
    hip_z = 1.08
    for side, pname, mprefix in ((1, 'pivot_leg_l', 'leg_l'), (-1, 'pivot_leg_r', 'leg_r')):
        piv = make_pivot(pname, Vector((side * 0.21, 0, hip_z)), parent=root)
        acc = BoneMeshAccumulator(mprefix, piv, palette)
        build_sculpted_leg(
            acc,
            side=side,
            hip_z=hip_z,
            thigh_r=0.118,
            shin_r=0.102,
            boot_w=0.205,
            boot_l=0.335,
            boot_h=0.175,
            heavy=True,
            hydraulics=True,
            accent_knee=True,
        )
        acc.flush()

    # Towering Heroic Commander Torso (`pivot_torso` at torsoY = 1.18)
    torso_piv = make_pivot('pivot_torso', Vector((0, 0, 1.18)), parent=root)
    t_acc = BoneMeshAccumulator('torso', torso_piv, palette)
    t_acc.add_loft(
        'mat_metal_dark',
        rings=[
            (0.00, 0.26, 0.17, 0, 0, 3.0),
            (0.32, 0.32, 0.20, 0, -0.008, 3.2),
            (0.64, 0.37, 0.21, 0, -0.010, 3.2),
            (0.76, 0.25, 0.17, 0, 0.000, 2.8),
        ],
        segs=10,
    )
    t_acc.add_bevel_box('mat_metal_primary', (0.54, 0.135, 0.52), loc=(0, -0.185, 0.42), bevel=0.024, segments=1, taper_top_x=0.86)
    t_acc.add_bevel_box('mat_accent', (0.25, 0.036, 0.048), loc=(-0.12, -0.255, 0.53), rot=(0, 0.44, 0), bevel=0.005, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.25, 0.036, 0.048), loc=(0.12, -0.255, 0.53), rot=(0, -0.44, 0), bevel=0.005, segments=1)
    t_acc.add_sphere('mat_emissive', radius=0.062, u_segs=8, v_segs=6, loc=(0, -0.255, 0.43), scale=(1.0, 0.45, 1.25))
    t_acc.add_cylinder('mat_metal_primary', 0.185, 0.220, 0.15, segs=10, loc=(0, 0, 0.77))
    t_acc.add_torus_duct('mat_accent', major_r=0.195, minor_rx=0.024, minor_rz=0.024, major_segs=14, minor_segs=6, loc=(0, 0, 0.835))

    # Dorsal stabilizer fins / tactical comms array + sculpted billowing cape (+Y = back!)
    t_acc.add_bevel_box('mat_metal_dark', (0.34, 0.14, 0.44), loc=(0, 0.21, 0.46), bevel=0.018, segments=1)
    for sx in (-0.20, 0.20):
        t_acc.add_bevel_box('mat_accent', (0.032, 0.16, 0.44), loc=(sx, 0.28, 0.76), rot=(-0.24, -0.18 if sx < 0 else 0.18, 0), bevel=0.006, segments=1, taper_top_y=0.45)
    t_acc.add_bevel_box('mat_fabric_skin', (0.78, 0.30, 0.13), loc=(0, 0.08, 0.70), bevel=0.022, segments=1)
    t_acc.add_bevel_box('mat_accent', (0.72, 0.075, 0.038), loc=(0, 0.21, 0.76), bevel=0.007, segments=1)
    t_acc.add_sculpted_cape('mat_fabric_skin', top_width=0.68, bot_width=0.92, length=1.42, thickness=0.018, u_segs=8, v_segs=5, loc=(0, 0.21, 0.69))
    t_acc.flush()

    # Sculpted Knight-Ops Visor Crown Helmet (`pivot_head` at local +0.84 -> world z=2.02, crown = 2.48m!)
    head_piv = make_pivot('pivot_head', Vector((0, -0.01, 0.84)), parent=torso_piv)
    h_acc = BoneMeshAccumulator('head', head_piv, palette)
    h_acc.add_loft(
        'mat_metal_dark',
        rings=[
            (0.04, 0.155, 0.175, 0, 0.010, 2.5),
            (0.16, 0.185, 0.205, 0, 0.004, 2.4),
            (0.28, 0.165, 0.185, 0, 0.002, 2.2),
            (0.35, 0.105, 0.120, 0, 0.002, 2.1),
            (0.37, 0.035, 0.040, 0, 0.002, 2.0),
        ],
        segs=12,
    )
    h_acc.add_curved_arc_plate('mat_metal_primary', radius=0.178, arc_rad=1.50, height=0.205, thickness=0.032, arc_segs=6, loc=(0, -0.165, 0.16), bevel=0.006)
    h_acc.add_curved_arc_plate('mat_emissive', radius=0.188, arc_rad=1.18, height=0.042, thickness=0.014, arc_segs=6, loc=(0, -0.182, 0.205), bevel=0.0)
    h_acc.add_bevel_box('mat_emissive', (0.044, 0.022, 0.135), loc=(0, -0.190, 0.135), bevel=0.003, segments=1)
    h_acc.add_curved_arc_plate('mat_glass', radius=0.196, arc_rad=1.24, height=0.056, thickness=0.012, arc_segs=6, loc=(0, -0.192, 0.205), bevel=0.002)
    h_acc.add_torus_duct('mat_accent', major_r=0.182, minor_rx=0.024, minor_rz=0.026, major_segs=14, minor_segs=6, loc=(0, 0, 0.29))
    h_acc.add_bevel_box('mat_accent', (0.044, 0.30, 0.175), loc=(0, 0.015, 0.372), rot=(0.14, 0, 0), bevel=0.009, segments=1, taper_top_y=0.62)
    for sx in (-0.185, 0.185):
        h_acc.add_bevel_box('mat_accent', (0.026, 0.052, 0.155), loc=(sx, -0.02, 0.335), rot=(-0.15, -0.32 if sx < 0 else 0.32, 0), bevel=0.004, segments=1, taper_top_x=0.55)
    h_acc.flush()

    # Exact Watertight Boss Commander Arms + Gilded Heavy Rifle!
    # Rifle in `pivot_arm_r` (torso x=-0.43) at (0.18, -0.36, -0.24), scale=1.20 -> handguard in torso space at (-0.25, -0.88, 0.39)
    # Left arm (torso x=+0.43) reaches cleanly around front of breastplate to support rifle handguard at (-0.64, -0.84, -0.24)!
    l_arm = make_pivot('pivot_arm_l', Vector((0.43, -0.02, 0.62)), parent=torso_piv)
    la = BoneMeshAccumulator('arm_l', l_arm, palette)
    build_articulated_arm_chain(
        la,
        side=1,
        p_elbow=(-0.10, -0.28, -0.32),
        p_hand=(-0.54, -0.72, -0.24),
        upper_r=0.074,
        fore_r=0.062,
        pauldron_size=(0.24, 0.30, 0.21),
        upper_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pauldron_gold_cap=True,
    )
    la.flush()

    r_arm = make_pivot('pivot_arm_r', Vector((-0.43, -0.02, 0.62)), parent=torso_piv)
    ra = BoneMeshAccumulator('arm_r', r_arm, palette)
    build_articulated_arm_chain(
        ra,
        side=-1,
        p_elbow=(-0.03, -0.06, -0.28),
        p_hand=(0.24, -0.30, -0.32),
        upper_r=0.074,
        fore_r=0.062,
        pauldron_size=(0.24, 0.30, 0.21),
        upper_mat='mat_metal_dark',
        fore_mat='mat_metal_primary',
        pauldron_gold_cap=True,
    )
    add_sculpted_carbine(ra, base_loc=(0.24, -0.30, -0.24), scale=1.18, heavy_boss=True)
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
    """Renders a fast Cycles CPU 3-point-lit PBR studio turntable preview PNG into scratch/."""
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
    bg.inputs['Color'].default_value = (0.045, 0.065, 0.10, 1.0)
    bg.inputs['Strength'].default_value = 0.85

    min_co = info['min_co']
    max_co = info['max_co']
    center = (min_co + max_co) * 0.5
    extent = max(max_co.x - min_co.x, max_co.y - min_co.y, max_co.z - min_co.z)

    if min_co.z >= -0.05:
        bpy.ops.mesh.primitive_plane_add(size=10.0, location=(0, 0, -0.002))
        floor = bpy.context.active_object
        floor.data.materials.append(make_pbr_mat('studio_floor', 0x1E2530, 0.1, 0.65))

    def add_light(name, ltype, energy, loc, size=2.0, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == 'AREA':
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        scene.collection.objects.link(lo)

    dist = extent * 2.15
    add_light('Key', 'AREA', 160 * (extent ** 1.3), (dist * 0.7, -dist * 0.9, center.z + dist * 0.8), size=extent * 1.4, color=(1.0, 0.95, 0.88))
    add_light('Fill', 'AREA', 75 * (extent ** 1.3), (-dist * 0.9, -dist * 0.5, center.z + dist * 0.3), size=extent * 1.6, color=(0.72, 0.85, 1.0))
    add_light('Rim', 'AREA', 120 * (extent ** 1.3), (0.0, dist * 1.0, center.z + dist * 0.7), size=extent * 1.3, color=(0.85, 0.92, 1.0))

    for obj in scene.objects:
        if obj.type == 'LIGHT':
            direction = center - obj.location
            obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

    cam_data = bpy.data.cameras.new('HeroCam')
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new('HeroCam', cam_data)
    cam_obj.location = Vector((center.x + dist * 0.42, center.y - dist * 1.05, center.z + extent * 0.14))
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
    print(f"\n=== ALL 5 ENEMY GLB ASSETS GENERATED ({total_kb:.1f} KB total) ===")


if __name__ == '__main__':
    main()
