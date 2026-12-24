"""
Flagship Realistic 3D Pipeline (v16) — Group D: Starlight Atelier ArchViz .glb Builder
======================================================================================
Generates 3 museum-grade Parisian luxury café / couture / companion .glb assets in
Blender 4.0.2 headless mode conforming 100% to docs/REALISTIC_3D_V16_PIPELINE.md:

  1. public/models/starlight/starlight_cafe_counter.glb     (2.40m W x 1.38m H x 0.92m D, countertop y=1.05m, <=150KB)
  2. public/models/starlight/starlight_couture_mannequin.glb (1.05m W x 2.08m H x 1.05m D, <=150KB)
  3. public/models/starlight/starlight_pet_companion.glb     (0.62m W x 0.92m H x 0.72m D, <=150KB)

Coordinate Contract (export_yup=True):
  - Build facing -Y in Blender -> exports facing +Z (toward Three.js camera)
  - Ground flush at z = 0 in Blender -> rests flush on y = 0 in Three.js
  - Three.js (tx, ty, tz) == Blender (tx, -tz, ty)

Run:
  blender --background --python scripts/blender_assets/build_starlight_glb.py
Optional preview renders:
  blender --background --python scripts/blender_assets/build_starlight_glb.py -- --preview-dir /tmp/previews
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector


REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "models", "starlight")


# ============================================================================
# SCENE & CANONICAL PBR MATERIAL LIBRARY (Section 2 Contract)
# ============================================================================

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def make_pbr_material(
    name: str,
    base_color,
    metallic: float = 0.0,
    roughness: float = 0.5,
    alpha: float = 1.0,
    emission_color=None,
    emission_strength: float = 0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    r, g, b = base_color
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
        if hasattr(mat, "shadow_method"):
            mat.shadow_method = 'NONE'

    if emission_color is not None and emission_strength > 0.0:
        er, eg, eb = emission_color
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (er, eg, eb, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


def create_starlight_materials(variant: str = "counter"):
    """
    Canonical material slots per Section 2 of REALISTIC_3D_V16_PIPELINE.md:
      mat_metal_primary, mat_metal_dark, mat_polymer, mat_accent,
      mat_glass, mat_emissive, mat_fabric_skin, (+ mat_tea_liquid for counter).
    """
    mats = {}

    if variant == "counter":
        mats["mat_metal_primary"] = make_pbr_material(
            "mat_metal_primary", (0.76, 0.78, 0.80), metallic=0.90, roughness=0.20
        )  # Brushed Italian stainless chrome
        mats["mat_metal_dark"] = make_pbr_material(
            "mat_metal_dark", (0.14, 0.16, 0.19), metallic=0.78, roughness=0.38
        )  # Espresso drip grille & recessed dark deck
        mats["mat_polymer"] = make_pbr_material(
            "mat_polymer", (0.52, 0.34, 0.21), metallic=0.04, roughness=0.58
        )  # Warm Parisian fluted oak slats & portafilter handles
        mats["mat_accent"] = make_pbr_material(
            "mat_accent", (0.85, 0.67, 0.34), metallic=0.92, roughness=0.20
        )  # Brushed champagne brass plinth, footrail, cloche finial, saucer trim
        mats["mat_glass"] = make_pbr_material(
            "mat_glass", (0.94, 0.97, 0.99), metallic=0.08, roughness=0.06, alpha=0.34
        )  # Crystal tea glass & pastry cloche dome
        mats["mat_emissive"] = make_pbr_material(
            "mat_emissive",
            (1.0, 0.86, 0.56),
            metallic=0.1,
            roughness=0.2,
            emission_color=(1.0, 0.82, 0.45),
            emission_strength=2.2,
        )  # Warm espresso indicator lamp
        mats["mat_fabric_skin"] = make_pbr_material(
            "mat_fabric_skin", (0.95, 0.93, 0.90), metallic=0.02, roughness=0.20
        )  # Honed Carrara marble countertop & porcelain
        mats["mat_tea_liquid"] = make_pbr_material(
            "mat_tea_liquid", (0.86, 0.58, 0.42), metallic=0.0, roughness=0.18
        )  # Live-tintable milk-tea liquid

    elif variant == "mannequin":
        mats["mat_metal_primary"] = make_pbr_material(
            "mat_metal_primary", (0.78, 0.74, 0.70), metallic=0.84, roughness=0.26
        )
        mats["mat_metal_dark"] = make_pbr_material(
            "mat_metal_dark", (0.20, 0.17, 0.22), metallic=0.76, roughness=0.38
        )  # Weighted pedestal inner base
        mats["mat_polymer"] = make_pbr_material(
            "mat_polymer", (0.88, 0.83, 0.78), metallic=0.02, roughness=0.72
        )  # Couture linen tailor bust
        mats["mat_accent"] = make_pbr_material(
            "mat_accent", (0.88, 0.67, 0.44), metallic=0.90, roughness=0.20
        )  # Rose-champagne gold waist sash, bow, finial, brass stand
        mats["mat_glass"] = make_pbr_material(
            "mat_glass", (0.96, 0.90, 0.95), metallic=0.08, roughness=0.05, alpha=0.38
        )  # Translucent crystal waist brooch
        mats["mat_emissive"] = make_pbr_material(
            "mat_emissive",
            (1.0, 0.90, 0.68),
            metallic=0.15,
            roughness=0.18,
            emission_color=(1.0, 0.88, 0.62),
            emission_strength=1.9,
        )  # Starlight brooch sparkle
        mats["mat_fabric_skin"] = make_pbr_material(
            "mat_fabric_skin", (0.92, 0.70, 0.78), metallic=0.05, roughness=0.42
        )  # Draped satin couture ballgown (dynamically tinted by outfitAccentHex!)

    elif variant == "pet":
        mats["mat_metal_primary"] = make_pbr_material(
            "mat_metal_primary", (0.75, 0.77, 0.80), metallic=0.85, roughness=0.24
        )
        mats["mat_metal_dark"] = make_pbr_material(
            "mat_metal_dark", (0.03, 0.04, 0.07), metallic=0.10, roughness=0.06
        )  # Deep glossy obsidian pupils
        mats["mat_polymer"] = make_pbr_material(
            "mat_polymer", (0.82, 0.42, 0.56), metallic=0.02, roughness=0.72
        )  # Soft velvet rose collar, bow, inner ear blush & nose
        mats["mat_accent"] = make_pbr_material(
            "mat_accent", (0.90, 0.72, 0.34), metallic=0.92, roughness=0.18
        )  # Brushed gold collar bell & clasp
        mats["mat_glass"] = make_pbr_material(
            "mat_glass", (0.96, 0.98, 1.0), metallic=0.05, roughness=0.04, alpha=0.20
        )  # Ultra-clear wet cornea dome over eyes for specular catchlights
        mats["mat_emissive"] = make_pbr_material(
            "mat_emissive",
            (1.0, 0.99, 0.98),
            metallic=0.0,
            roughness=0.04,
            emission_color=(1.0, 0.99, 0.97),
            emission_strength=2.0,
        )  # Pixar eye catchlight pearls
        mats["mat_fabric_skin"] = make_pbr_material(
            "mat_fabric_skin", (0.96, 0.92, 0.87), metallic=0.0, roughness=0.78
        )  # Soft sculpted cream ragdoll fur

    return mats


# ============================================================================
# BMESH GEOMETRY & CLEAN UV HELPERS
# ============================================================================

def apply_box_uvs(bm: bmesh.types.BMesh, uv_scale: float = 1.0):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay and ax >= az:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh_object(
    name: str,
    bm: bmesh.types.BMesh,
    material,
    parent=None,
    smooth: bool = True,
    bevel_width: float = 0.0,
    bevel_segments: int = 2,
    uv_scale: float = 1.0,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uvs(bm, uv_scale=uv_scale)

    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if material is not None:
        obj.data.materials.append(material)

    if bevel_width > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel_width
        mod.segments = bevel_segments
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(32.0)
        mod.use_clamp_overlap = True

        depsgraph = bpy.context.evaluated_depsgraph_get()
        eval_obj = obj.evaluated_get(depsgraph)
        new_mesh = bpy.data.meshes.new_from_object(eval_obj)
        old_mesh = obj.data
        obj.modifiers.clear()
        obj.data = new_mesh
        bpy.data.meshes.remove(old_mesh)

        bm2 = bmesh.new()
        bm2.from_mesh(obj.data)
        apply_box_uvs(bm2, uv_scale=uv_scale)
        bm2.to_mesh(obj.data)
        bm2.free()

    if smooth:
        polys = obj.data.polygons
        polys.foreach_set("use_smooth", [True] * len(polys))
        if hasattr(obj.data, "use_auto_smooth"):
            obj.data.use_auto_smooth = True
            obj.data.auto_smooth_angle = math.radians(55.0)

    if parent is not None:
        obj.parent = parent

    return obj


def create_empty_pivot(name: str, location=(0.0, 0.0, 0.0), parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.08
    empty.location = location
    bpy.context.collection.objects.link(empty)
    if parent is not None:
        empty.parent = parent
    return empty


def build_box_bm(sx: float, sy: float, sz: float, center=(0.0, 0.0, 0.0)) -> bmesh.types.BMesh:
    bm = bmesh.new()
    mat = Matrix.Translation(center) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    return bm


def build_beveled_box_bm(sx: float, sy: float, sz: float, center=(0.0, 0.0, 0.0), bevel: float = 0.008, segs: int = 2) -> bmesh.types.BMesh:
    bm = build_box_bm(sx, sy, sz, center)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            offset_type='OFFSET',
            segments=segs,
            profile=0.5,
            affect='EDGES',
            clamp_overlap=True,
        )
    return bm


def build_lathe_bm(profile_rz, segments: int = 18, cap_bottom: bool = True, cap_top: bool = True) -> bmesh.types.BMesh:
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r <= 1e-5:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            ring = []
            for i in range(segments):
                ang = (2.0 * math.pi * i) / segments
                ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z)))
            rings.append(ring)

    for idx in range(len(rings) - 1):
        r0, r1 = rings[idx], rings[idx + 1]
        if len(r0) == 1 and len(r1) > 1:
            pole = r0[0]
            for i in range(segments):
                j = (i + 1) % segments
                try:
                    bm.faces.new((pole, r1[j], r1[i]))
                except ValueError:
                    pass
        elif len(r0) > 1 and len(r1) == 1:
            pole = r1[0]
            for i in range(segments):
                j = (i + 1) % segments
                try:
                    bm.faces.new((r0[i], r0[j], pole))
                except ValueError:
                    pass
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segments):
                j = (i + 1) % segments
                try:
                    bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                except ValueError:
                    pass

    if cap_bottom and len(rings[0]) > 1:
        try:
            bm.faces.new(list(reversed(rings[0])))
        except ValueError:
            pass
    if cap_top and len(rings[-1]) > 1:
        try:
            bm.faces.new(rings[-1])
        except ValueError:
            pass
    return bm


def build_tube_along_points_bm(points, radii, segments: int = 8, cap_ends: bool = True) -> bmesh.types.BMesh:
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    n_pts = len(pts)
    rings = []

    prev_normal = None
    for i in range(n_pts):
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n_pts - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((0.0, 0.0, 1.0))

        if prev_normal is None:
            ref = Vector((1.0, 0.0, 0.0)) if abs(tangent.x) < 0.85 else Vector((0.0, 1.0, 0.0))
            normal = tangent.cross(ref).normalized()
        else:
            normal = prev_normal - tangent * prev_normal.dot(tangent)
            if normal.length < 1e-5:
                ref = Vector((1.0, 0.0, 0.0)) if abs(tangent.x) < 0.85 else Vector((0.0, 1.0, 0.0))
                normal = tangent.cross(ref).normalized()
            else:
                normal.normalize()
        binormal = tangent.cross(normal).normalized()
        prev_normal = normal

        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        ring = []
        for s in range(segments):
            ang = (2.0 * math.pi * s) / segments
            offset = (normal * math.cos(ang) + binormal * math.sin(ang)) * r
            ring.append(bm.verts.new(pts[i] + offset))
        rings.append(ring)

    for i in range(n_pts - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            try:
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            except ValueError:
                pass

    if cap_ends:
        try:
            bm.faces.new(list(reversed(rings[0])))
        except ValueError:
            pass
        try:
            bm.faces.new(rings[-1])
        except ValueError:
            pass
    return bm


def build_uv_sphere_bm(rx: float, ry: float, rz: float, center=(0.0, 0.0, 0.0), u_seg: int = 16, v_seg: int = 10) -> bmesh.types.BMesh:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    scale_m = Matrix.Translation(center) @ Matrix.Diagonal((rx, ry, rz, 1.0))
    bmesh.ops.transform(bm, matrix=scale_m, verts=bm.verts)
    return bm


def merge_bmeshes(bms):
    merged = bmesh.new()
    for src in bms:
        tmp_mesh = bpy.data.meshes.new("_tmp_merge")
        src.to_mesh(tmp_mesh)
        src.free()
        merged.from_mesh(tmp_mesh)
        bpy.data.meshes.remove(tmp_mesh)
    return merged


def export_glb(filepath: str):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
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


# ============================================================================
# MODEL 1: starlight_cafe_counter.glb
# Exact Three.js bbox: 2.40m W x 1.38m H x 0.92m D (countertop top y = 1.05m)
# Pivot: pivot_tea_cup at Three.js (-0.34, 1.05, 0.08) -> Blender (-0.34, -0.08, 1.05)
# Target: ~4,200 - 5,000 tris, <= 148 KB
# ============================================================================

def build_starlight_cafe_counter(out_path: str):
    reset_scene()
    mats = create_starlight_materials("counter")

    # 1. Brushed brass plinth, corner pilasters, marble reveal trim & guest footrail
    brass_bms = []
    brass_bms.append(build_beveled_box_bm(2.26, 0.78, 0.085, (0.0, 0.0, 0.0425), bevel=0.004, segs=1))
    brass_bms.append(build_beveled_box_bm(2.32, 0.84, 0.032, (0.0, 0.0, 0.976), bevel=0.003, segs=1))
    for sx in (-1.135, 1.135):
        for sy in (-0.395, 0.395):
            brass_bms.append(build_beveled_box_bm(0.045, 0.045, 0.89, (sx, sy, 0.525), bevel=0.003, segs=1))
    brass_bms.append(
        build_tube_along_points_bm([(-1.02, -0.442, 0.145), (1.02, -0.442, 0.145)], 0.017, segments=8)
    )
    for bx in (-0.88, 0.0, 0.88):
        brass_bms.append(
            build_tube_along_points_bm(
                [(bx, -0.37, 0.145), (bx, -0.442, 0.145), (bx, -0.442, 0.018)], 0.012, segments=6
            )
        )
    finalize_bmesh_object("counter_brass_trim", merge_bmeshes(brass_bms), mats["mat_accent"], uv_scale=1.5)

    # 2. Fluted Warm Oak Cabinet Body & Half-Round Slats (beveled core + clean low-poly smooth slats!)
    oak_bms = [build_beveled_box_bm(2.24, 0.76, 0.88, (0.0, 0.0, 0.525), bevel=0.005, segs=1)]
    for i in range(18):
        x = -1.03 + (2.06 * i) / 17.0
        bm_s = bmesh.new()
        bmesh.ops.create_cone(
            bm_s, cap_ends=False, segments=5, radius1=0.025, radius2=0.025, depth=0.845,
            matrix=Matrix.Translation((x, -0.380, 0.525)),
        )
        oak_bms.append(bm_s)
    for side_x in (-1.120, 1.120):
        for i in range(6):
            y = -0.30 + (0.60 * i) / 5.0
            bm_s = bmesh.new()
            bmesh.ops.create_cone(
                bm_s, cap_ends=False, segments=5, radius1=0.022, radius2=0.022, depth=0.845,
                matrix=Matrix.Translation((side_x, y, 0.525)),
            )
            oak_bms.append(bm_s)
    finalize_bmesh_object("counter_fluted_oak", merge_bmeshes(oak_bms), mats["mat_polymer"], uv_scale=1.2)

    # 3. Honed Beveled Carrara Marble Countertop (EXACT 2.40m W x 0.92m D, top at exact z = 1.050m!)
    marble_slab = build_beveled_box_bm(2.40, 0.92, 0.060, (0.0, 0.0, 1.020), bevel=0.011, segs=1)
    finalize_bmesh_object("counter_marble_top", marble_slab, mats["mat_fabric_skin"], uv_scale=0.9)

    # 4. Dual-Group Italian Espresso Machine (x = +0.58, resting on z = 1.050 -> max z = 1.380!)
    em_x, em_y, em_z = 0.58, 0.06, 1.050
    chrome_bms = [
        build_beveled_box_bm(0.64, 0.34, 0.285, (em_x, em_y + 0.06, em_z + 0.145), bevel=0.007, segs=1),
        build_beveled_box_bm(0.60, 0.17, 0.115, (em_x, em_y - 0.13, em_z + 0.228), bevel=0.006, segs=1),
        build_beveled_box_bm(0.035, 0.42, 0.295, (em_x - 0.315, em_y + 0.02, em_z + 0.150), bevel=0.005, segs=1),
        build_beveled_box_bm(0.035, 0.42, 0.295, (em_x + 0.315, em_y + 0.02, em_z + 0.150), bevel=0.005, segs=1),
    ]
    dark_bms = [
        build_beveled_box_bm(0.62, 0.22, 0.036, (em_x, em_y - 0.13, em_z + 0.018), bevel=0.004, segs=1),
        build_box_bm(0.56, 0.03, 0.16, (em_x, em_y - 0.085, em_z + 0.11)),
    ]
    em_brass_bms = []
    em_wood_bms = []
    em_glass_bms = []
    em_glow_bms = []

    for gx in (em_x - 0.145, em_x + 0.145):
        gh = build_lathe_bm(
            [(0.038, em_z + 0.142), (0.044, em_z + 0.154), (0.044, em_z + 0.188), (0.036, em_z + 0.195)],
            segments=10,
        )
        bmesh.ops.translate(gh, vec=(gx, em_y - 0.155, 0.0), verts=gh.verts)
        chrome_bms.append(gh)

        pf = build_lathe_bm(
            [(0.010, em_z + 0.105), (0.014, em_z + 0.118), (0.038, em_z + 0.128), (0.040, em_z + 0.148)],
            segments=10,
        )
        bmesh.ops.translate(pf, vec=(gx, em_y - 0.155, 0.0), verts=pf.verts)
        em_brass_bms.append(pf)

        em_wood_bms.append(
            build_tube_along_points_bm(
                [(gx, em_y - 0.19, em_z + 0.135), (gx, em_y - 0.255, em_z + 0.124), (gx, em_y - 0.305, em_z + 0.114)],
                [0.011, 0.015, 0.017],
                segments=7,
            )
        )

    # Steam wand (left) & hot water wand (right)
    chrome_bms.append(
        build_tube_along_points_bm(
            [
                (em_x - 0.255, em_y - 0.16, em_z + 0.195),
                (em_x - 0.275, em_y - 0.19, em_z + 0.150),
                (em_x - 0.260, em_y - 0.21, em_z + 0.092),
                (em_x - 0.245, em_y - 0.22, em_z + 0.068),
            ],
            [0.008, 0.006, 0.0055, 0.007],
            segments=6,
        )
    )
    chrome_bms.append(
        build_tube_along_points_bm(
            [
                (em_x + 0.255, em_y - 0.16, em_z + 0.195),
                (em_x + 0.265, em_y - 0.185, em_z + 0.140),
                (em_x + 0.260, em_y - 0.195, em_z + 0.095),
            ],
            [0.008, 0.006, 0.006],
            segments=6,
        )
    )

    # Brass roof cup-warmer rail (exact top z = 1.380m)
    rail_z = em_z + 0.324
    em_brass_bms.append(
        build_tube_along_points_bm(
            [
                (em_x - 0.28, em_y - 0.12, rail_z),
                (em_x - 0.28, em_y + 0.19, rail_z),
                (em_x + 0.28, em_y + 0.19, rail_z),
                (em_x + 0.28, em_y - 0.12, rail_z),
            ],
            0.006,
            segments=5,
        )
    )
    for rx, ry in (
        (em_x - 0.28, em_y - 0.12),
        (em_x - 0.28, em_y + 0.19),
        (em_x + 0.28, em_y + 0.19),
        (em_x + 0.28, em_y - 0.12),
    ):
        em_brass_bms.append(
            build_tube_along_points_bm([(rx, ry, em_z + 0.285), (rx, ry, rail_z)], 0.006, segments=5)
        )

    # Twin recessed pressure gauges
    for px in (em_x - 0.055, em_x + 0.055):
        bm_b = bmesh.new()
        bmesh.ops.create_cone(
            bm_b, cap_ends=True, segments=10, radius1=0.028, radius2=0.028, depth=0.016,
            matrix=Matrix.Translation((px, em_y - 0.215, em_z + 0.232)) @ Matrix.Rotation(math.radians(90.0), 4, 'X'),
        )
        em_brass_bms.append(bm_b)
        bm_l = bmesh.new()
        bmesh.ops.create_cone(
            bm_l, cap_ends=True, segments=10, radius1=0.022, radius2=0.022, depth=0.006,
            matrix=Matrix.Translation((px, em_y - 0.224, em_z + 0.232)) @ Matrix.Rotation(math.radians(90.0), 4, 'X'),
        )
        em_glass_bms.append(bm_l)

    em_glow_bms.append(build_uv_sphere_bm(0.010, 0.008, 0.010, (em_x, em_y - 0.218, em_z + 0.268), 8, 5))

    finalize_bmesh_object("espresso_chrome_body", merge_bmeshes(chrome_bms), mats["mat_metal_primary"], uv_scale=2.0)
    finalize_bmesh_object("espresso_dark_deck", merge_bmeshes(dark_bms), mats["mat_metal_dark"], uv_scale=2.0)
    finalize_bmesh_object("espresso_brass_accents", merge_bmeshes(em_brass_bms), mats["mat_accent"], uv_scale=2.0)
    finalize_bmesh_object("espresso_oak_handles", merge_bmeshes(em_wood_bms), mats["mat_polymer"], uv_scale=2.0)
    finalize_bmesh_object("espresso_gauge_glass", merge_bmeshes(em_glass_bms), mats["mat_glass"], uv_scale=2.0)
    finalize_bmesh_object("espresso_warm_lamp", merge_bmeshes(em_glow_bms), mats["mat_emissive"], uv_scale=2.0)

    # 5. Parisian 2-Tier Macaron Stand + Crystal Glass Pastry Cloche (x = -0.82)
    cl_x, cl_y, cl_z = -0.82, 0.04, 1.050
    cloche_porcelain_bms = []
    cloche_brass_bms = []
    cloche_glass_bms = []

    pedestal_bm = build_lathe_bm(
        [
            (0.095, cl_z + 0.000), (0.092, cl_z + 0.012), (0.032, cl_z + 0.028),
            (0.024, cl_z + 0.060), (0.188, cl_z + 0.082), (0.198, cl_z + 0.095),
            (0.185, cl_z + 0.098), (0.000, cl_z + 0.088),
        ],
        segments=14,
    )
    bmesh.ops.translate(pedestal_bm, vec=(cl_x, cl_y, 0.0), verts=pedestal_bm.verts)
    cloche_porcelain_bms.append(pedestal_bm)

    upper_plate_bm = build_lathe_bm(
        [(0.000, cl_z + 0.182), (0.112, cl_z + 0.182), (0.122, cl_z + 0.194), (0.000, cl_z + 0.188)],
        segments=14,
    )
    bmesh.ops.translate(upper_plate_bm, vec=(cl_x, cl_y, 0.0), verts=upper_plate_bm.verts)
    cloche_porcelain_bms.append(upper_plate_bm)

    for m_idx in range(4):
        ang = m_idx * (math.pi * 0.5) + 0.4
        mx, my = cl_x + 0.095 * math.cos(ang), cl_y + 0.095 * math.sin(ang)
        cloche_porcelain_bms.append(build_uv_sphere_bm(0.032, 0.032, 0.011, (mx, my, cl_z + 0.100), 7, 4))
        cloche_porcelain_bms.append(build_uv_sphere_bm(0.032, 0.032, 0.011, (mx, my, cl_z + 0.119), 7, 4))
        cloche_brass_bms.append(build_uv_sphere_bm(0.030, 0.030, 0.005, (mx, my, cl_z + 0.110), 7, 4))
    for m_idx in range(3):
        ang = m_idx * (2.0 * math.pi / 3.0) + 0.2
        mx, my = cl_x + 0.052 * math.cos(ang), cl_y + 0.052 * math.sin(ang)
        cloche_porcelain_bms.append(build_uv_sphere_bm(0.027, 0.027, 0.010, (mx, my, cl_z + 0.197), 7, 4))
        cloche_porcelain_bms.append(build_uv_sphere_bm(0.027, 0.027, 0.010, (mx, my, cl_z + 0.214), 7, 4))
        cloche_brass_bms.append(build_uv_sphere_bm(0.025, 0.025, 0.005, (mx, my, cl_z + 0.206), 7, 4))

    stem_bm = build_lathe_bm(
        [(0.010, cl_z + 0.088), (0.015, cl_z + 0.135), (0.009, cl_z + 0.184), (0.000, cl_z + 0.205)],
        segments=8,
    )
    bmesh.ops.translate(stem_bm, vec=(cl_x, cl_y, 0.0), verts=stem_bm.verts)
    cloche_brass_bms.append(stem_bm)

    finial_bm = build_lathe_bm(
        [(0.017, cl_z + 0.290), (0.010, cl_z + 0.298), (0.019, cl_z + 0.312), (0.000, cl_z + 0.326)],
        segments=8,
    )
    bmesh.ops.translate(finial_bm, vec=(cl_x, cl_y, 0.0), verts=finial_bm.verts)
    cloche_brass_bms.append(finial_bm)

    dome_r, dome_base_z, dome_cyl_h = 0.180, cl_z + 0.095, 0.075
    dome_pts = [(dome_r, dome_base_z), (dome_r, dome_base_z + dome_cyl_h)]
    for step in range(1, 6):
        theta = (math.pi * 0.5) * (step / 5.0)
        dome_pts.append((max(0.004, dome_r * math.cos(theta)), dome_base_z + dome_cyl_h + 0.124 * math.sin(theta)))
    dome_pts.append((0.0, dome_base_z + dome_cyl_h + 0.124))
    dome_bm = build_lathe_bm(dome_pts, segments=16, cap_bottom=False, cap_top=False)
    bmesh.ops.translate(dome_bm, vec=(cl_x, cl_y, 0.0), verts=dome_bm.verts)
    cloche_glass_bms.append(dome_bm)

    finalize_bmesh_object("pastry_stand_porcelain", merge_bmeshes(cloche_porcelain_bms), mats["mat_fabric_skin"], uv_scale=2.0)
    finalize_bmesh_object("pastry_stand_brass", merge_bmeshes(cloche_brass_bms), mats["mat_accent"], uv_scale=2.0)
    finalize_bmesh_object("pastry_cloche_glass", merge_bmeshes(cloche_glass_bms), mats["mat_glass"], uv_scale=1.5)

    # 6. HERO PIVOT: pivot_tea_cup at Three.js (-0.34, 1.05, 0.08) -> Blender (-0.34, -0.08, 1.05)
    pivot_tea = create_empty_pivot("pivot_tea_cup", location=(-0.34, -0.08, 1.05))

    saucer_bm = build_lathe_bm(
        [(0.000, 0.000), (0.062, 0.000), (0.096, 0.016), (0.088, 0.020), (0.056, 0.009), (0.000, 0.009)],
        segments=14,
    )
    foam_bm = build_lathe_bm(
        [(0.056, 0.132), (0.057, 0.143), (0.042, 0.157), (0.000, 0.165)],
        segments=14,
    )
    finalize_bmesh_object("tea_saucer_and_foam", merge_bmeshes([saucer_bm, foam_bm]), mats["mat_fabric_skin"], parent=pivot_tea, uv_scale=3.0)

    cup_glass_bm = build_lathe_bm(
        [
            (0.042, 0.010), (0.053, 0.028), (0.062, 0.090), (0.066, 0.158),
            (0.062, 0.162), (0.058, 0.155), (0.053, 0.090), (0.044, 0.024), (0.000, 0.020),
        ],
        segments=14,
    )
    finalize_bmesh_object("tea_cup_glass", cup_glass_bm, mats["mat_glass"], parent=pivot_tea, uv_scale=2.5)

    tea_liquid_bm = build_lathe_bm(
        [(0.000, 0.022), (0.043, 0.024), (0.052, 0.088), (0.056, 0.134), (0.000, 0.135)],
        segments=14,
    )
    finalize_bmesh_object("tea_cup_liquid", tea_liquid_bm, mats["mat_tea_liquid"], parent=pivot_tea, uv_scale=2.5)

    cup_brass_bms = [
        build_tube_along_points_bm(
            [(0.059, 0.0, 0.132), (0.086, 0.0, 0.125), (0.091, 0.0, 0.092), (0.081, 0.0, 0.060), (0.052, 0.0, 0.050)],
            0.0055,
            segments=6,
        ),
        build_tube_along_points_bm(
            [(-0.015, 0.008, 0.030), (0.018, -0.008, 0.165), (0.038, -0.016, 0.228)],
            0.0045,
            segments=6,
        ),
        build_tube_along_points_bm(
            [(0.095 * math.cos(2 * math.pi * i / 14), 0.095 * math.sin(2 * math.pi * i / 14), 0.019) for i in range(15)],
            0.003,
            segments=5,
            cap_ends=False,
        ),
    ]
    finalize_bmesh_object("tea_cup_brass_details", merge_bmeshes(cup_brass_bms), mats["mat_accent"], parent=pivot_tea, uv_scale=3.0)

    export_glb(out_path)


# ============================================================================
# MODEL 2: starlight_couture_mannequin.glb
# Exact Three.js bbox: 1.05m W x 2.08m H x 1.05m D (ground flush y = 0)
# Target: ~3,800 - 4,600 tris, <= 145 KB
# ============================================================================

def build_draped_ballgown_skirt_bm(z_bottom=0.140, z_waist=1.18, r_waist=0.145, r_hem=0.518, v_rings=16, u_segs=38):
    bm = bmesh.new()
    rings = []
    for iv in range(v_rings):
        t = iv / (v_rings - 1)
        flare = math.pow(1.0 - t, 1.36)
        base_r = r_waist + (r_hem - r_waist) * flare
        z_base = z_bottom + (z_waist - z_bottom) * t

        fold_amp = 0.086 * math.pow(1.0 - t, 0.80) + 0.012
        ring = []
        for iu in range(u_segs):
            theta = (2.0 * math.pi * iu) / u_segs
            pleat = (
                0.62 * math.cos(9.0 * theta + 0.35 * (1.0 - t))
                + 0.28 * math.sin(14.0 * theta - 0.55 * t)
                + 0.10 * math.cos(5.0 * theta)
            )
            oval_y = 0.94 + 0.08 * (1.0 - t) * (1.0 if math.sin(theta) > 0 else 0.0)
            r = base_r * (1.0 + fold_amp * pleat)
            hem_wave = (1.0 - t) ** 3 * 0.016 * math.cos(9.0 * theta)
            ring.append(bm.verts.new((r * math.cos(theta), r * oval_y * math.sin(theta), z_base + hem_wave)))
        rings.append(ring)

    for iv in range(v_rings - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(u_segs):
            iun = (iu + 1) % u_segs
            bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))

    inner_ring = [bm.verts.new((v.co.x * 0.80, v.co.y * 0.80, z_bottom + 0.03)) for v in rings[0]]
    for iu in range(u_segs):
        iun = (iu + 1) % u_segs
        bm.faces.new((rings[0][iun], rings[0][iu], inner_ring[iu], inner_ring[iun]))
    return bm


def build_couture_bodice_bm(u_segs=26):
    bm = bmesh.new()
    slices = [
        (1.16, 0.145, 0.118, 0.118, 0.0),
        (1.24, 0.132, 0.108, 0.110, 0.0),
        (1.33, 0.146, 0.124, 0.118, 0.0),
        (1.43, 0.174, 0.156, 0.132, 0.0),
        (1.51, 0.175, 0.150, 0.132, -0.016),
        (1.58, 0.158, 0.112, 0.120, -0.032),
    ]
    rings = []
    for z, rx, ry_f, ry_b, dip in slices:
        ring = []
        for iu in range(u_segs):
            theta = (2.0 * math.pi * iu) / u_segs
            ct, st = math.cos(theta), math.sin(theta)
            ry = ry_f if st < 0 else ry_b
            front_factor = max(0.0, -st)
            center_front = math.pow(front_factor, 4.0)
            side_bust = math.pow(front_factor, 1.5) * (math.sin(2.0 * theta) ** 2) * 0.014
            ring.append(bm.verts.new((rx * ct, (ry + side_bust) * st, z + dip * center_front)))
        rings.append(ring)

    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(u_segs):
            iun = (iu + 1) % u_segs
            bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))
    bm.faces.new(rings[-1])
    return bm


def build_starlight_couture_mannequin(out_path: str):
    reset_scene()
    mats = create_starlight_materials("mannequin")

    # 1. Grounded Brass Pedestal & Cabriole Scroll Feet (clearly visible beneath ruffled floor hem!)
    dark_base_bm = build_lathe_bm(
        [(0.000, 0.000), (0.220, 0.000), (0.220, 0.018), (0.195, 0.028), (0.000, 0.028)],
        segments=20,
    )
    finalize_bmesh_object("mannequin_base_weight", dark_base_bm, mats["mat_metal_dark"], uv_scale=2.0)

    stand_brass_bms = [
        build_lathe_bm(
            [
                (0.210, 0.018), (0.198, 0.044), (0.145, 0.068), (0.065, 0.095),
                (0.036, 0.140), (0.048, 0.178), (0.025, 0.220), (0.024, 0.850), (0.000, 0.850),
            ],
            segments=18,
        )
    ]
    for k in range(3):
        ang = k * (2.0 * math.pi / 3.0) + math.radians(30.0)
        ca, sa = math.cos(ang), math.sin(ang)
        stand_brass_bms.append(
            build_tube_along_points_bm(
                [
                    (0.04 * ca, 0.04 * sa, 0.165),
                    (0.15 * ca, 0.15 * sa, 0.115),
                    (0.23 * ca, 0.23 * sa, 0.042),
                    (0.265 * ca, 0.265 * sa, 0.014),
                ],
                [0.016, 0.015, 0.014, 0.014],
                segments=8,
            )
        )
    finalize_bmesh_object("mannequin_brass_stand", merge_bmeshes(stand_brass_bms), mats["mat_accent"], uv_scale=1.5)

    # 2. HERO PIVOT: pivot_gown
    pivot_gown = create_empty_pivot("pivot_gown", location=(0.0, 0.0, 0.0))

    tailor_upper_bm = build_lathe_bm(
        [(0.138, 1.54), (0.162, 1.63), (0.138, 1.69), (0.062, 1.73), (0.054, 1.82), (0.000, 1.83)],
        segments=18,
    )
    bmesh.ops.scale(
        tailor_upper_bm,
        vec=(1.15, 0.72, 1.0),
        space=Matrix.Translation((0.0, 0.0, -1.66)),
        verts=tailor_upper_bm.verts,
    )
    finalize_bmesh_object("mannequin_linen_shoulders", tailor_upper_bm, mats["mat_polymer"], parent=pivot_gown, uv_scale=2.0)

    # Draped pleated satin ballgown skirt + overskirt peplum + corseted bodice + hugged off-shoulder straps
    skirt_bm = build_draped_ballgown_skirt_bm(z_bottom=0.135, z_waist=1.18, r_waist=0.145, r_hem=0.518, v_rings=16, u_segs=38)
    peplum_bm = build_draped_ballgown_skirt_bm(z_bottom=0.73, z_waist=1.185, r_waist=0.152, r_hem=0.330, v_rings=8, u_segs=30)
    bodice_bm = build_couture_bodice_bm(u_segs=26)

    # Hugged graceful off-shoulder draped silk wraps (seated close to shoulder silhouette!)
    sleeve_l = build_tube_along_points_bm(
        [(-0.115, -0.105, 1.555), (-0.186, -0.040, 1.545), (-0.192, 0.032, 1.552), (-0.125, 0.102, 1.565)],
        [0.015, 0.025, 0.024, 0.015],
        segments=9,
    )
    sleeve_r = build_tube_along_points_bm(
        [(0.115, -0.105, 1.555), (0.186, -0.040, 1.545), (0.192, 0.032, 1.552), (0.125, 0.102, 1.565)],
        [0.015, 0.025, 0.024, 0.015],
        segments=9,
    )
    finalize_bmesh_object(
        "couture_silk_gown",
        merge_bmeshes([skirt_bm, peplum_bm, bodice_bm, sleeve_l, sleeve_r]),
        mats["mat_fabric_skin"],
        parent=pivot_gown,
        uv_scale=1.2,
    )

    # Rose-champagne gold waist sash, bow, gliding ribbon tails, ornate finial & crown halo (exact top z = 2.080m)
    accent_bms = []
    sash_bm = build_lathe_bm(
        [(0.150, 1.155), (0.156, 1.178), (0.152, 1.215), (0.146, 1.230)],
        segments=24,
        cap_bottom=False,
        cap_top=False,
    )
    bmesh.ops.scale(sash_bm, vec=(1.02, 0.84, 1.0), verts=sash_bm.verts)
    accent_bms.append(sash_bm)

    for side in (-1.0, 1.0):
        accent_bms.append(
            build_tube_along_points_bm(
                [
                    (0.0, -0.138, 1.190),
                    (side * 0.072, -0.168, 1.222),
                    (side * 0.108, -0.164, 1.192),
                    (side * 0.068, -0.162, 1.164),
                    (0.0, -0.138, 1.186),
                ],
                [0.010, 0.018, 0.020, 0.016, 0.010],
                segments=7,
            )
        )
    # Ribbon tails gliding cleanly outside the peplum contour (zero intersection!)
    accent_bms.append(
        build_tube_along_points_bm(
            [(-0.015, -0.145, 1.180), (-0.068, -0.235, 1.000), (-0.125, -0.325, 0.790), (-0.155, -0.382, 0.650)],
            [0.012, 0.014, 0.013, 0.008],
            segments=6,
        )
    )
    accent_bms.append(
        build_tube_along_points_bm(
            [(0.016, -0.145, 1.180), (0.056, -0.228, 1.020), (0.095, -0.305, 0.840), (0.118, -0.348, 0.720)],
            [0.011, 0.013, 0.012, 0.008],
            segments=6,
        )
    )

    accent_bms.append(
        build_lathe_bm(
            [
                (0.066, 1.815), (0.070, 1.842), (0.040, 1.868), (0.052, 1.905),
                (0.026, 1.945), (0.042, 1.988), (0.018, 2.035), (0.022, 2.058), (0.000, 2.080),
            ],
            segments=16,
        )
    )
    halo_pts = [
        (0.076 * math.cos(2 * math.pi * i / 18), 0.076 * math.sin(2 * math.pi * i / 18), 1.995)
        for i in range(19)
    ]
    accent_bms.append(build_tube_along_points_bm(halo_pts, 0.0055, segments=6, cap_ends=False))

    finalize_bmesh_object("couture_rose_gold_trim", merge_bmeshes(accent_bms), mats["mat_accent"], parent=pivot_gown, uv_scale=2.0)

    finalize_bmesh_object(
        "couture_brooch_crystal",
        build_uv_sphere_bm(0.026, 0.015, 0.026, (0.0, -0.150, 1.190), 10, 7),
        mats["mat_glass"],
        parent=pivot_gown,
        uv_scale=3.0,
    )
    finalize_bmesh_object(
        "couture_starlight_brooch",
        build_uv_sphere_bm(0.014, 0.010, 0.014, (0.0, -0.153, 1.190), 10, 7),
        mats["mat_emissive"],
        parent=pivot_gown,
        uv_scale=3.0,
    )

    export_glb(out_path)


# ============================================================================
# MODEL 3: starlight_pet_companion.glb
# Exact Three.js bbox: 0.62m W x 0.92m H x 0.72m D (ground flush y = 0)
# Pivots (Three.js -> Blender (x, -z, y)):
#   pivot_body  (0, 0, 0)       -> (0, 0, 0)
#   pivot_head  (0, 0.62, 0.05) -> (0, -0.05, 0.62)
#   pivot_ear_l (-0.18, 0.24, 0) (local to head) -> (-0.18, 0, 0.24)
#   pivot_ear_r ( 0.18, 0.24, 0) (local to head) -> ( 0.18, 0, 0.24)
#   pivot_tail  (0, 0.20, -0.30) -> (0, +0.30, 0.20)
# Target: ~3,800 - 4,600 tris, <= 145 KB
# ============================================================================

def build_sculpted_cat_ear_bm(side_sign: float) -> bmesh.types.BMesh:
    """
    Smooth curved triangular kitten ear tapering seamlessly into head crown,
    with sculpted forward-facing concave inner pinna (-Y).
    """
    bm = bmesh.new()
    rings = []
    # (u_out, z_up, width_x, depth_y, cup_indent)
    levels = [
        (-0.028, -0.055, 0.072, 0.050, 0.005),
        (-0.006, -0.018, 0.064, 0.044, 0.014),
        ( 0.014,  0.022, 0.050, 0.034, 0.016),
        ( 0.028,  0.056, 0.030, 0.022, 0.009),
        ( 0.036,  0.076, 0.012, 0.011, 0.002),
    ]
    segs = 12
    for u_out, z_up, wx, dy, cup in levels:
        ring = []
        for s in range(segs):
            ang = (2.0 * math.pi * s) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            x = side_sign * u_out + wx * ca
            front_indent = cup * max(0.0, -sa) ** 2
            y = dy * sa + front_indent
            z = z_up + 0.004 * sa
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    tip = bm.verts.new((side_sign * 0.038, 0.003, 0.082))
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((rings[-1][s], rings[-1][sn], tip))
    bm.faces.new(list(reversed(rings[0])))
    return bm


def build_starlight_pet_companion(out_path: str):
    reset_scene()
    mats = create_starlight_materials("pet")

    pivot_body = create_empty_pivot("pivot_body", location=(0.0, 0.0, 0.0))

    # 1. Sculpted Organic Seated Plush Cat Body (clean tapered chest -> collar & bell 100% visible!)
    body_bms = []
    torso_slices = [
        (0.012, 0.165, 0.175,  0.040),
        (0.085, 0.232, 0.235,  0.035),
        (0.185, 0.248, 0.242,  0.022),
        (0.300, 0.215, 0.205,  0.000),
        (0.395, 0.168, 0.162, -0.022),
        (0.470, 0.125, 0.122, -0.038),
        (0.550, 0.095, 0.092, -0.045),
    ]
    bm_torso = bmesh.new()
    segs = 18
    rings = []
    for z, rx, ry, y_off in torso_slices:
        ring = []
        for s in range(segs):
            ang = (2.0 * math.pi * s) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            # Soft chest swell on -Y around mid-torso (organic, NOT a protruding ball!)
            chest_puff = 0.022 * max(0.0, -sa) * math.exp(-((z - 0.30) / 0.11) ** 2)
            ring.append(bm_torso.verts.new((rx * ca, y_off + (ry + chest_puff) * sa, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm_torso.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm_torso.faces.new(list(reversed(rings[0])))
    bm_torso.faces.new(rings[-1])
    body_bms.append(bm_torso)

    # Graceful tapered front legs & plump seated paws flush at z = 0.000
    for sx in (-0.092, 0.092):
        body_bms.append(
            build_tube_along_points_bm(
                [
                    (sx * 0.88, -0.092, 0.285),
                    (sx * 0.96, -0.155, 0.165),
                    (sx * 1.02, -0.178, 0.056),
                ],
                [0.056, 0.052, 0.048],
                segments=9,
            )
        )
        paw_bm = build_uv_sphere_bm(0.062, 0.078, 0.044, (sx * 1.04, -0.202, 0.044), 10, 7)
        for v in paw_bm.verts:
            if v.co.z < 0.0:
                v.co.z = 0.0
        body_bms.append(paw_bm)

    # Soft seated haunches & curled back paws flush at z = 0.000
    for sx in (-0.195, 0.195):
        body_bms.append(build_uv_sphere_bm(0.095, 0.125, 0.115, (sx, 0.055, 0.125), 10, 7))
        hpaw = build_uv_sphere_bm(0.064, 0.088, 0.042, (sx * 1.04, -0.055, 0.042), 9, 6)
        for v in hpaw.verts:
            if v.co.z < 0.0:
                v.co.z = 0.0
        body_bms.append(hpaw)

    finalize_bmesh_object("pet_sculpted_body", merge_bmeshes(body_bms), mats["mat_fabric_skin"], parent=pivot_body, uv_scale=2.0)

    # 2. Prominent Velvet Rose Collar + Crisp Twin-Loop Ribbon Bow (mat_polymer) + Gleaming Brass Bell (mat_accent)
    collar_pts = [
        (0.145 * math.cos(2 * math.pi * i / 18), -0.034 + 0.138 * math.sin(2 * math.pi * i / 18), 0.452)
        for i in range(19)
    ]
    collar_bms = [build_tube_along_points_bm(collar_pts, 0.022, segments=7, cap_ends=False)]
    for side in (-1.0, 1.0):
        collar_bms.append(
            build_tube_along_points_bm(
                [
                    (0.0, -0.175, 0.448),
                    (side * 0.056, -0.200, 0.468),
                    (side * 0.085, -0.196, 0.444),
                    (side * 0.054, -0.196, 0.422),
                    (0.0, -0.175, 0.444),
                ],
                [0.010, 0.017, 0.019, 0.015, 0.010],
                segments=6,
            )
        )
    collar_bms.append(build_uv_sphere_bm(0.020, 0.018, 0.020, (0.0, -0.184, 0.446), 7, 5))
    finalize_bmesh_object("pet_velvet_collar", merge_bmeshes(collar_bms), mats["mat_polymer"], parent=pivot_body, uv_scale=3.0)

    bell_bms = [
        build_uv_sphere_bm(0.036, 0.036, 0.036, (0.0, -0.198, 0.398), 10, 7),
        build_tube_along_points_bm(
            [(0.038 * math.cos(2 * math.pi * i / 10), -0.198 + 0.038 * math.sin(2 * math.pi * i / 10), 0.398) for i in range(11)],
            0.004,
            segments=5,
            cap_ends=False,
        ),
    ]
    finalize_bmesh_object("pet_brass_bell", merge_bmeshes(bell_bms), mats["mat_accent"], parent=pivot_body, uv_scale=3.0)

    # 3. HERO PIVOT: pivot_head at Three.js (0, 0.62, 0.05) -> Blender (0, -0.05, 0.62)
    pivot_head = create_empty_pivot("pivot_head", location=(0.0, -0.05, 0.62), parent=pivot_body)

    # Smooth Pixar-sculpted kitten head (plump soft cheeks integrated directly)
    head_bm = build_uv_sphere_bm(0.228, 0.212, 0.200, (0.0, 0.0, 0.042), u_seg=18, v_seg=12)
    for v in head_bm.verts:
        cheek = math.exp(-((v.co.z + 0.005) / 0.095) ** 2)
        v.co.x *= 1.0 + 0.14 * cheek
        if v.co.y < -0.07:
            muzzle = math.exp(-((v.co.x / 0.095) ** 2 + ((v.co.z + 0.020) / 0.075) ** 2))
            v.co.y -= 0.028 * muzzle
    muzzle_l = build_uv_sphere_bm(0.038, 0.032, 0.028, (-0.028, -0.208, -0.016), 9, 7)
    muzzle_r = build_uv_sphere_bm(0.038, 0.032, 0.028, (0.028, -0.208, -0.016), 9, 7)
    finalize_bmesh_object("pet_sculpted_head", merge_bmeshes([head_bm, muzzle_l, muzzle_r]), mats["mat_fabric_skin"], parent=pivot_head, uv_scale=2.2)

    nose_bm = build_uv_sphere_bm(0.018, 0.014, 0.013, (0.0, -0.234, 0.002), 8, 5)
    blush_l = build_uv_sphere_bm(0.030, 0.008, 0.018, (-0.138, -0.188, -0.018), 7, 5)
    blush_r = build_uv_sphere_bm(0.030, 0.008, 0.018, (0.138, -0.188, -0.018), 7, 5)
    finalize_bmesh_object("pet_nose_and_blush", merge_bmeshes([nose_bm, blush_l, blush_r]), mats["mat_polymer"], parent=pivot_head, uv_scale=4.0)

    # Sparkling Dual-Layer Pixar Eyes
    eye_dark_bms = []
    eye_iris_bms = []
    eye_glass_bms = []
    eye_sparkle_bms = []
    for sx in (-1.0, 1.0):
        ex, ey, ez = sx * 0.086, -0.186, 0.056
        eye_dark_bms.append(build_uv_sphere_bm(0.044, 0.026, 0.048, (ex, ey, ez), 12, 8))
        eye_iris_bms.append(build_uv_sphere_bm(0.020, 0.009, 0.010, (ex, ey - 0.014, ez - 0.028), 8, 5))
        eye_sparkle_bms.append(build_uv_sphere_bm(0.014, 0.009, 0.015, (ex - 0.014, ey - 0.024, ez + 0.017), 7, 5))
        eye_sparkle_bms.append(build_uv_sphere_bm(0.007, 0.005, 0.007, (ex + 0.014, ey - 0.024, ez - 0.012), 6, 4))
        eye_glass_bms.append(build_uv_sphere_bm(0.047, 0.029, 0.051, (ex, ey - 0.004, ez), 12, 8))

    finalize_bmesh_object("pet_eyes_pupil", merge_bmeshes(eye_dark_bms), mats["mat_metal_dark"], parent=pivot_head, uv_scale=4.0)
    finalize_bmesh_object("pet_eyes_iris", merge_bmeshes(eye_iris_bms), mats["mat_accent"], parent=pivot_head, uv_scale=4.0)
    finalize_bmesh_object("pet_eyes_catchlights", merge_bmeshes(eye_sparkle_bms), mats["mat_emissive"], parent=pivot_head, uv_scale=4.0)
    finalize_bmesh_object("pet_eyes_cornea_glass", merge_bmeshes(eye_glass_bms), mats["mat_glass"], parent=pivot_head, uv_scale=4.0)

    # 4. HERO PIVOTS: pivot_ear_l & pivot_ear_r at exact Three.js (-0.18, 0.24, 0) / (0.18, 0.24, 0)
    for ear_name, side_tag, side_sign in (("pivot_ear_l", "l", -1.0), ("pivot_ear_r", "r", 1.0)):
        pivot_ear = create_empty_pivot(ear_name, location=(side_sign * 0.18, 0.0, 0.24), parent=pivot_head)
        ear_outer_bm = build_sculpted_cat_ear_bm(side_sign)
        bmesh.ops.translate(ear_outer_bm, vec=(-side_sign * 0.032, 0.006, -0.024), verts=ear_outer_bm.verts)
        finalize_bmesh_object(f"ear_{side_tag}_outer", ear_outer_bm, mats["mat_fabric_skin"], parent=pivot_ear, uv_scale=3.0)

        # Delicate rosy inner ear recessed snugly inside the ear cup (framed cleanly by cream outer rim!)
        inner_ear_bm = build_uv_sphere_bm(0.022, 0.009, 0.034, (-side_sign * 0.020, -0.015, -0.005), 8, 6)
        bmesh.ops.rotate(
            inner_ear_bm,
            cent=(-side_sign * 0.020, -0.015, -0.005),
            matrix=Matrix.Rotation(math.radians(-side_sign * 16.0), 3, 'Y'),
            verts=inner_ear_bm.verts,
        )
        finalize_bmesh_object(f"ear_{side_tag}_inner", inner_ear_bm, mats["mat_polymer"], parent=pivot_ear, uv_scale=3.5)

    # 5. HERO PIVOT: pivot_tail at Three.js (0, 0.20, -0.30) -> Blender (0, +0.30, 0.20)
    pivot_tail = create_empty_pivot("pivot_tail", location=(0.0, 0.30, 0.20), parent=pivot_body)
    tail_pts = [
        (0.000, -0.080, -0.020),
        (0.015,  0.005,  0.010),
        (0.048,  0.075,  0.080),
        (0.075,  0.105,  0.185),
        (0.055,  0.088,  0.295),
        (0.020,  0.055,  0.370),
        (0.000,  0.042,  0.402),
    ]
    tail_radii = [0.044, 0.052, 0.060, 0.064, 0.058, 0.046, 0.028]
    tail_bm = build_tube_along_points_bm(tail_pts, tail_radii, segments=10)
    tip_puff = build_uv_sphere_bm(0.032, 0.032, 0.034, (0.000, 0.042, 0.405), 10, 7)
    finalize_bmesh_object("pet_fluffy_tail", merge_bmeshes([tail_bm, tip_puff]), mats["mat_fabric_skin"], parent=pivot_tail, uv_scale=2.2)

    export_glb(out_path)


# ============================================================================
# STUDIO WORKBENCH PREVIEW RENDERER
# ============================================================================

def render_glb_preview(glb_path: str, png_path: str, cam_pos, cam_target):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=glb_path)

    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.studio_light = 'studio.sl'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_specular_highlight = True
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = png_path

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.color = (0.94, 0.91, 0.88)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 45.0
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_pos)
    direction = Vector(cam_target) - Vector(cam_pos)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj

    os.makedirs(os.path.dirname(png_path), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def main():
    preview_dir = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, arg in enumerate(extra):
            if arg == "--preview-dir" and i + 1 < len(extra):
                preview_dir = extra[i + 1]

    targets = [
        ("starlight_cafe_counter.glb", build_starlight_cafe_counter, (1.65, -2.85, 1.55), (0.0, 0.0, 0.72)),
        ("starlight_couture_mannequin.glb", build_starlight_couture_mannequin, (1.25, -2.65, 1.38), (0.0, 0.0, 1.02)),
        ("starlight_pet_companion.glb", build_starlight_pet_companion, (0.68, -1.35, 0.72), (0.0, 0.0, 0.46)),
    ]

    for fname, builder_fn, cam_pos, cam_target in targets:
        out_path = os.path.join(OUT_DIR, fname)
        builder_fn(out_path)
        size_kb = os.path.getsize(out_path) / 1024.0
        print(f"[StarlightGLB] Exported {fname}: {size_kb:.1f} KB -> {out_path}")
        if preview_dir:
            png_path = os.path.join(preview_dir, fname.replace(".glb", "_preview.png"))
            try:
                render_glb_preview(out_path, png_path, cam_pos, cam_target)
                print(f"[StarlightGLB] Rendered preview: {png_path}")
            except Exception as exc:
                print(f"[StarlightGLB] Preview render skipped for {fname}: {exc}")


if __name__ == "__main__":
    main()
