"""
Blender 4.0.2 Headless Photoreal Military Architecture Generator — v17 Delta Force: Zero Dam
Produces 5 production glTF 2.0 (.glb) environment & architecture models under public/models/env/:
  1. public/models/env/env_zero_dam_backdrop.glb      (44m W x 18m H x ~13m D)
  2. public/models/env/env_military_watchtower.glb    (5.5m W x 11m H x 5.5m D)
  3. public/models/env/env_gunsmith_armory.glb        (5.5m W x 3.2m H x 2.4m D)
  4. public/models/env/env_combat_terrain_ring.glb    (radius 41m-75m 360deg craggy canyon + blast shields)
  5. public/models/env/env_range_target_stand.glb     (2.4m W x 2.2m H x 0.96m D)

Design Standard: Delta Force: Zero Dam (UE5 Desaturated Tactical Realism)
  - ZERO glowing cyan windows, ZERO cartoon colors, ZERO ConeGeometry pyramids.
  - All 5 models grounded cleanly at Three.js minY = 0.000m, facing +Z (built facing Blender -Y).
  - Canonical material slots: mat_concrete, mat_metal_primary, mat_metal_dark, mat_polymer,
    mat_accent, mat_glass, mat_emissive.
  - Clean meter-scale triplanar UVs on every mesh for crisp 1024x1024 PBR texture mapping.
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ENV_DIR = os.path.join(REPO_ROOT, "public", "models", "env")
PREVIEW_DIR = "/home/antigravity/.gemini/jetski/brain/af91f4c88906b2b187072ccacbee35cd/scratch/v17_env_preview"

os.makedirs(ENV_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# =============================================================================
# COORDINATE, MATERIAL & BMESH UTILITIES
# =============================================================================

def t2b(tx: float, ty: float, tz: float) -> tuple[float, float, float]:
    """Convert Three.js meters (+X right, +Y up, +Z forward) to Blender (+X right, +Y back, +Z up)."""
    return (tx, -tz, ty)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def s2l(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (s2l(r), s2l(g), s2l(b), alpha)


def build_delta_materials(overrides: dict | None = None) -> dict[str, bpy.types.Material]:
    """Desaturated Delta Force: Zero Dam UE5 PBR material library (zero neon cyan / toy tints)."""
    specs = {
        "mat_concrete": {
            "color": "#6B7075",
            "metallic": 0.04,
            "roughness": 0.89,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_metal_primary": {
            "color": "#4A5157",
            "metallic": 0.72,
            "roughness": 0.42,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_metal_dark": {
            "color": "#262B31",
            "metallic": 0.82,
            "roughness": 0.38,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_polymer": {
            "color": "#1A1E24",
            "metallic": 0.06,
            "roughness": 0.82,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_accent": {
            "color": "#A6843D",  # weathered industrial ochre-yellow crane steel
            "metallic": 0.42,
            "roughness": 0.50,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_glass": {
            "color": "#243038",  # dark smoked ballistic armor glass (NEVER glowing cyan!)
            "metallic": 0.16,
            "roughness": 0.08,
            "alpha": 0.54,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_emissive": {
            "color": "#F5C487",  # restrained warm tungsten sodium work-lamp / beacon
            "metallic": 0.15,
            "roughness": 0.25,
            "alpha": 1.0,
            "emission": "#F5C487",
            "emission_strength": 1.8,
        },
    }
    if overrides:
        for k, v in overrides.items():
            if k in specs:
                specs[k].update(v)

    mats = {}
    for name, cfg in specs.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(cfg["color"], 1.0)
        bsdf.inputs["Metallic"].default_value = cfg["metallic"]
        bsdf.inputs["Roughness"].default_value = cfg["roughness"]
        if cfg["alpha"] < 0.99:
            bsdf.inputs["Alpha"].default_value = cfg["alpha"]
            mat.blend_method = "BLEND"
        if cfg["emission"]:
            bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(cfg["emission"], 1.0)
            bsdf.inputs["Emission Strength"].default_value = cfg["emission_strength"]
        mats[name] = mat
    return mats


def create_pivot(name: str, loc_t3: tuple[float, float, float], parent=None) -> bpy.types.Object:
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = 0.25
    bpy.context.scene.collection.objects.link(empty)
    empty.location = Vector(t2b(*loc_t3))
    empty.rotation_euler = (0.0, 0.0, 0.0)
    empty.scale = (1.0, 1.0, 1.0)
    if parent is not None:
        empty.parent = parent
    return empty


def assign_triplanar_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.25):
    """World-meter triplanar UVs so 1024px seamless PBR maps tile cleanly with zero stretching."""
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


def finalize_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    parent=None,
    bevel_width: float = 0.0,
    bevel_segments: int = 1,
    auto_smooth_deg: float = 34.0,
    uv_scale: float = 0.25,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_width > 0.0 and len(bm.edges) > 0:
        sharp = [
            e for e in bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(28.0)
        ]
        if sharp:
            bmesh.ops.bevel(
                bm,
                geom=sharp,
                offset=bevel_width,
                offset_type="OFFSET",
                segments=bevel_segments,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    assign_triplanar_uv(bm, uv_scale=uv_scale)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(mat)
    if len(mesh.polygons) > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_smooth_deg)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def bm_box(
    bm: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    size_t3: tuple[float, float, float],
    rot_b: tuple[float, float, float] = (0.0, 0.0, 0.0),
):
    bw, bh, bd = size_t3[0], size_t3[2], size_t3[1]
    mat = (
        Matrix.Translation(Vector(t2b(*center_t3)))
        @ Euler(rot_b, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((bw, bh, bd, 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def bm_cyl(
    bm: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    r1: float,
    r2: float,
    depth: float,
    segments: int = 12,
    axis: str = "Y",
    rot_b: tuple[float, float, float] | None = None,
):
    if rot_b is not None:
        rot_m = Euler(rot_b, "XYZ").to_matrix().to_4x4()
    elif axis == "Y":
        rot_m = Matrix.Identity(4)
    elif axis == "Z":
        rot_m = Matrix.Rotation(math.pi / 2.0, 4, "X")
    else:
        rot_m = Matrix.Rotation(math.pi / 2.0, 4, "Y")
    mat = Matrix.Translation(Vector(t2b(*center_t3))) @ rot_m
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=mat,
    )


def bm_extrude_x(bm: bmesh.types.BMesh, pts_zy_t3: list[tuple[float, float]], x0: float, x1: float):
    ring_l = [bm.verts.new(t2b(x0, ty, tz)) for (tz, ty) in pts_zy_t3]
    ring_r = [bm.verts.new(t2b(x1, ty, tz)) for (tz, ty) in pts_zy_t3]
    n = len(pts_zy_t3)
    bm.faces.new(list(reversed(ring_l)))
    bm.faces.new(ring_r)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([ring_l[i], ring_l[j], ring_r[j], ring_r[i]])


def bm_extrude_y(
    bm: bmesh.types.BMesh,
    pts_xz_t3: list[tuple[float, float]],
    y0: float,
    y1: float,
    top_sx: float = 1.0,
    top_sz: float = 1.0,
):
    ring_b = [bm.verts.new(t2b(tx, y0, tz)) for (tx, tz) in pts_xz_t3]
    ring_t = [bm.verts.new(t2b(tx * top_sx, y1, tz * top_sz)) for (tx, tz) in pts_xz_t3]
    n = len(pts_xz_t3)
    bm.faces.new(list(reversed(ring_b)))
    bm.faces.new(ring_t)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([ring_b[i], ring_b[j], ring_t[j], ring_t[i]])


def export_glb(filepath: str):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=filepath,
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
    kb = os.path.getsize(filepath) / 1024.0
    print(f"[GLB EXPORTED] {os.path.relpath(filepath, REPO_ROOT)} ({kb:.1f} KB)")


def render_preview(name: str, cam_t3: tuple[float, float, float], target_t3: tuple[float, float, float], lens: float = 38.0):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.studio_light = "outdoor.sl"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_ridge_factor = 0.85
    scene.display.shading.cavity_valley_factor = 1.0
    scene.render.resolution_x = 920
    scene.render.resolution_y = 540
    scene.render.image_settings.file_format = "PNG"
    scene.world = bpy.data.worlds.new("PreviewWorld")
    scene.world.color = (0.12, 0.14, 0.17)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = lens
    cam_data.clip_end = 500.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector(t2b(*cam_t3))
    direction = Vector(t2b(*target_t3)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    out_png = os.path.join(PREVIEW_DIR, f"{name}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
    print(f"[PREVIEW PNG] {out_png}")


# =============================================================================
# 1. env_zero_dam_backdrop.glb (44m W x 18m H x ~13m D, minY = 0.0, Forward +Z)
# =============================================================================

def build_env_zero_dam_backdrop():
    reset_scene()
    mats = build_delta_materials({
        "mat_concrete": {"color": "#6B7074", "metallic": 0.04, "roughness": 0.90},
        "mat_metal_primary": {"color": "#454D54", "metallic": 0.72, "roughness": 0.44},
        "mat_metal_dark": {"color": "#23282E", "metallic": 0.82, "roughness": 0.38},
        "mat_accent": {"color": "#AE893A", "metallic": 0.40, "roughness": 0.48},
        "mat_glass": {"color": "#1E2830", "metallic": 0.16, "roughness": 0.08, "alpha": 0.56},
        "mat_emissive": {"color": "#FFCA82", "emission": "#FFCA82", "emission_strength": 1.9},
    })

    # --- 1A. Main Sloped Concrete Dam Superstructure + 5 Buttress Piers + Turbine House ---
    bm_conc = bmesh.new()

    # Massive sloped main hydroelectric dam wall (44m wide, y: 0 -> 13.6m, sloped front face!)
    dam_wall_profile = [
        (-5.8, 0.0),
        (2.4, 0.0),    # wide grounded spillway toe
        (1.6, 2.2),    # curved flip-bucket toe
        (-0.2, 7.6),   # steep sloped concrete batter face
        (-1.4, 13.4),  # crest throat
        (-5.8, 13.4),  # rear dam mass
    ]
    bm_extrude_x(bm_conc, dam_wall_profile, -22.0, 22.0)

    # 5 Monumental Sloped Concrete Spillway Buttress Piers (x = -16, -8, 0, +8, +16)
    pier_profile = [
        (-2.2, 0.0),
        (5.4, 0.0),    # projecting cutwater nose at ground level
        (4.8, 2.6),
        (2.8, 9.2),
        (1.9, 13.6),   # bridge deck bearing cap
        (-2.2, 13.6),
    ]
    for px in (-16.0, -8.0, 0.0, 8.0, 16.0):
        bm_extrude_x(bm_conc, pier_profile, px - 1.05, px + 1.05)
        # Concrete cap pilaster on each pier top
        bm_box(bm_conc, (px, 13.9, 0.4), (2.35, 0.72, 4.6))

    # Flanking concrete abutment wing-walls on far left (-22..-17) & right (+17..+22)
    for ax in (-19.5, 19.5):
        bm_extrude_x(bm_conc, [(-5.8, 0.0), (4.6, 0.0), (2.4, 13.4), (-5.8, 13.4)], ax - 2.5, ax + 2.5)

    # Cantilevered Upper Spillway Roadway Bridge (44m W, y: 13.4 -> 14.3m)
    bm_box(bm_conc, (0.0, 13.85, -1.6), (44.0, 0.90, 7.6))
    # Concrete roadway curbs & front bridge fascia beam
    bm_box(bm_conc, (0.0, 14.42, 2.05), (44.0, 0.42, 0.42))
    bm_box(bm_conc, (0.0, 14.42, -5.20), (44.0, 0.42, 0.42))

    # Lower spillway concrete stilling apron lip between piers
    bm_box(bm_conc, (0.0, 0.18, 4.2), (34.0, 0.36, 3.2))

    # Brutalist Concrete Turbine Control House on Right Abutment (x: +13.2 .. +21.6, y: 14.2 .. 17.5m)
    bm_box(bm_conc, (17.4, 15.85, -2.0), (8.4, 3.30, 5.4))
    # Overhanging chamfered concrete roof parapet & vertical concrete pilasters
    bm_box(bm_conc, (17.4, 17.65, -2.0), (8.8, 0.38, 5.8))
    for rx in (13.6, 15.5, 17.4, 19.3, 21.2):
        bm_box(bm_conc, (rx, 15.85, 0.78), (0.36, 3.20, 0.32))

    # Left Abutment Substation Pump Bunker (x: -21.4 .. -15.6, y: 14.2 .. 16.5m)
    bm_box(bm_conc, (-18.5, 15.35, -2.2), (5.8, 2.30, 4.8))
    bm_box(bm_conc, (-18.5, 16.62, -2.2), (6.1, 0.28, 5.1))

    finalize_mesh("mesh_dam_concrete", bm_conc, mats["mat_concrete"], bevel_width=0.06, bevel_segments=1, uv_scale=0.14)

    # --- 1B. Dark Steel Floodgates, Hoist Tracks, Guardrails, Control House Ballistic Louvers ---
    bm_dark = bmesh.new()

    # 4 Deeply Recessed Corrugated Radial Steel Floodgate Bays (x = -12, -4, +4, +12)
    for gx in (-12.0, -4.0, 4.0, 12.0):
        # Main curved/sloped recessed steel sluice gate plate
        bm_box(bm_dark, (gx, 5.8, 1.05), (5.8, 8.6, 0.45), rot_b=(math.radians(-11.0), 0.0, 0.0))
        # Horizontal structural I-beam stiffener ribs across each floodgate
        for gy in (2.2, 3.8, 5.4, 7.0, 8.6, 10.0):
            gz_off = 1.45 - (gy - 2.0) * 0.16
            bm_box(bm_dark, (gx, gy, gz_off), (5.75, 0.24, 0.36))
        # Vertical steel gate hoist guide tracks along flanking pier edges
        for sx in (-2.85, 2.85):
            bm_box(bm_dark, (gx + sx, 6.8, 1.35), (0.28, 12.4, 0.34), rot_b=(math.radians(-11.0), 0.0, 0.0))
        # Twin overhead hoist winch drums & steel lifting cables under bridge deck
        for cx in (-1.8, 1.8):
            bm_cyl(bm_dark, (gx + cx, 12.9, 1.25), 0.34, 0.34, 0.65, segments=10, axis="X")
            bm_cyl(bm_dark, (gx + cx, 9.8, 1.22), 0.045, 0.045, 6.2, segments=6, axis="Y")

    # Continuous Tubular Steel Safety Guardrails along entire 44m Spillway Bridge Crest
    bm_box(bm_dark, (0.0, 15.25, 2.15), (43.8, 0.06, 0.06))
    bm_box(bm_dark, (0.0, 14.88, 2.15), (43.8, 0.05, 0.05))
    for i in range(23):
        px = -21.5 + i * 1.95
        bm_box(bm_dark, (px, 14.95, 2.15), (0.07, 0.72, 0.07))

    # Recessed Dark Matte Ballistic Louver Vents on Turbine Control House (ZERO glowing cyan boxes!)
    for vx in (14.55, 16.45, 18.35, 20.25):
        bm_box(bm_dark, (vx, 15.95, 0.72), (1.32, 1.45, 0.18))
        for ly in (15.40, 15.65, 15.90, 16.15, 16.40):
            bm_box(bm_dark, (vx, ly, 0.84), (1.26, 0.07, 0.10), rot_b=(math.radians(24.0), 0.0, 0.0))
    # Left substation blast door & intake louvers
    bm_box(bm_dark, (-18.5, 15.15, 0.24), (1.30, 2.10, 0.18))
    bm_box(bm_dark, (-16.6, 15.55, 0.24), (1.10, 0.90, 0.16))

    # 4 Roof Floodlight Towers along crest piers
    for fx in (-16.0, -8.0, 0.0, 8.0):
        bm_cyl(bm_dark, (fx, 15.9, 1.85), 0.11, 0.08, 3.2, segments=8, axis="Y")
        bm_box(bm_dark, (fx, 17.55, 1.95), (1.15, 0.34, 0.28), rot_b=(math.radians(22.0), 0.0, 0.0))

    # Steel rooftop HVAC duct & communications mast atop turbine house
    bm_box(bm_dark, (16.4, 18.05, -2.6), (2.2, 0.72, 1.6))
    bm_cyl(bm_dark, (20.4, 18.4, -2.2), 0.08, 0.04, 1.8, segments=8, axis="Y")

    finalize_mesh("mesh_dam_steel_dark", bm_dark, mats["mat_metal_dark"], uv_scale=0.35)

    # --- 1C. Two Industrial Weathered Ochre-Yellow Gantry Cranes (crest y=14.3 -> 18.0m) ---
    bm_crane_ochre = bmesh.new()
    bm_crane_steel = bmesh.new()
    bm_crane_glass = bmesh.new()

    # Longitudinal steel crane rails embedded along the 44m bridge deck
    bm_box(bm_crane_steel, (0.0, 14.36, 1.35), (30.0, 0.10, 0.14))
    bm_box(bm_crane_steel, (0.0, 14.36, -3.55), (30.0, 0.10, 0.14))

    for cx in (-9.6, 4.8):
        # 4 sloped A-frame steel portal legs (y: 14.35 -> 17.35m)
        for lx in (-2.2, 2.2):
            for lz in (-3.45, 1.25):
                bm_box(
                    bm_crane_ochre,
                    (cx + lx, 15.85, lz),
                    (0.36, 3.05, 0.38),
                    rot_b=(0.0, math.radians(-10.0 if lx < 0 else 10.0), 0.0),
                )
            # Lower wheel bogie beams connecting front/back legs
            bm_box(bm_crane_steel, (cx + lx, 14.55, -1.10), (0.48, 0.36, 5.20))
        # Twin heavy overhead box-girder crane bridge beams (y = 17.45m)
        for bz in (-2.1, 0.1):
            bm_box(bm_crane_ochre, (cx, 17.45, bz), (5.8, 0.62, 0.44))
        # Cross tie trusses & upper trolley walkway
        bm_box(bm_crane_ochre, (cx, 17.85, -1.0), (4.6, 0.24, 2.8))
        # Top winch machinery house (capped cleanly at y <= 18.2m)
        bm_box(bm_crane_steel, (cx + 0.5, 17.75, -1.0), (2.2, 0.78, 1.9))
        # Operator control cab slung below right bridge girder + dark tinted glass
        bm_box(bm_crane_ochre, (cx - 1.5, 16.45, 0.85), (1.25, 1.25, 1.30))
        bm_box(bm_crane_glass, (cx - 1.5, 16.50, 1.52), (1.02, 0.72, 0.05))
        # Suspended cable hoist block
        bm_cyl(bm_crane_steel, (cx + 0.4, 15.9, -0.4), 0.03, 0.03, 2.2, segments=6, axis="Y")
        bm_box(bm_crane_ochre, (cx + 0.4, 14.8, -0.4), (0.52, 0.38, 0.34))

    finalize_mesh("mesh_dam_cranes_ochre", bm_crane_ochre, mats["mat_accent"], bevel_width=0.02, bevel_segments=1, uv_scale=0.35)
    finalize_mesh("mesh_dam_cranes_steel", bm_crane_steel, mats["mat_metal_primary"], uv_scale=0.35)
    finalize_mesh("mesh_dam_glass", bm_crane_glass, mats["mat_glass"])

    # Warm tungsten floodlight lenses (restrained sodium amber, zero neon cyan!)
    bm_lamps = bmesh.new()
    for fx in (-16.0, -8.0, 0.0, 8.0):
        bm_box(bm_lamps, (fx, 17.52, 2.10), (0.94, 0.18, 0.04), rot_b=(math.radians(22.0), 0.0, 0.0))
    finalize_mesh("mesh_dam_floodlights", bm_lamps, mats["mat_emissive"])

    out_path = os.path.join(ENV_DIR, "env_zero_dam_backdrop.glb")
    export_glb(out_path)
    render_preview("env_zero_dam_backdrop", (24.0, 14.0, 34.0), (0.0, 8.5, -1.0), lens=34.0)


# =============================================================================
# 2. env_military_watchtower.glb (5.5m W x 11.0m H x 5.5m D, minY = 0.0)
# =============================================================================

def build_env_military_watchtower():
    reset_scene()
    mats = build_delta_materials({
        "mat_concrete": {"color": "#6D7175", "metallic": 0.04, "roughness": 0.89},
        "mat_metal_primary": {"color": "#454C52", "metallic": 0.74, "roughness": 0.42},
        "mat_metal_dark": {"color": "#24292F", "metallic": 0.82, "roughness": 0.38},
        "mat_accent": {"color": "#A3833D", "metallic": 0.45, "roughness": 0.48},
        "mat_glass": {"color": "#222E36", "metallic": 0.18, "roughness": 0.07, "alpha": 0.56},
        "mat_emissive": {"color": "#D94638", "emission": "#D94638", "emission_strength": 2.2},
    })

    # --- 2A. Reinforced-Concrete Comm Bunker Base + Central Shaft + Roof Cap ---
    bm_conc = bmesh.new()
    # Grounded concrete plinth (5.4m x 5.4m, flush at y = 0.0!)
    bm_box(bm_conc, (0.0, 0.22, 0.0), (5.40, 0.44, 5.40))
    # Armored lower concrete bunker walls (y: 0.44 -> 3.40m)
    bm_box(bm_conc, (0.0, 1.92, 0.0), (4.86, 2.96, 4.86))
    # Bunker concrete ceiling slab overhang
    bm_box(bm_conc, (0.0, 3.55, 0.0), (5.20, 0.32, 5.20))
    # Central reinforced-concrete tower stair/comms core (y: 3.70 -> 7.40m)
    bm_box(bm_conc, (0.0, 5.55, 0.0), (2.45, 3.72, 2.45))
    # Upper concrete deck slab supporting the guard booth (y = 7.40m)
    bm_box(bm_conc, (0.0, 7.55, 0.0), (5.10, 0.32, 5.10))
    # Overhanging chamfered armored concrete guard booth roof visor (y = 9.75m)
    bm_extrude_y(
        bm_conc,
        [(-2.72, -2.72), (2.72, -2.72), (2.72, 2.72), (-2.72, 2.72)],
        9.55,
        10.02,
        top_sx=0.92,
        top_sz=0.92,
    )
    finalize_mesh("mesh_tower_concrete", bm_conc, mats["mat_concrete"], bevel_width=0.04, bevel_segments=1, uv_scale=0.25)

    # --- 2B. Angled Steel Armor Skirts, Guard Booth Walls, SATCOM Dish ---
    bm_metal = bmesh.new()
    # 4 clean outward-flaring armored steel skirts around the catwalk perimeter (y: 7.45 -> 8.65m)
    skirt_profile = [
        (2.40, 7.42),
        (2.74, 8.65),
        (2.58, 8.68),
        (2.26, 7.46),
    ]
    bm_extrude_x(bm_metal, skirt_profile, -2.52, 2.52)
    bm_extrude_x(bm_metal, [(-z, y) for (z, y) in reversed(skirt_profile)], -2.52, 2.52)
    for sx in (-1.0, 1.0):
        bm_box(
            bm_metal,
            (sx * 2.52, 8.05, 0.0),
            (0.14, 1.28, 5.14),
            rot_b=(0.0, sx * math.radians(15.0), 0.0),
        )
    bm_box(bm_metal, (0.0, 8.15, 0.0), (4.10, 1.05, 4.10))
    for sx in (-1.92, 1.92):
        for sz in (-1.92, 1.92):
            bm_box(bm_metal, (sx, 9.10, sz), (0.34, 0.96, 0.34))

    # Rooftop SATCOM Parabolic Dish + Pedestal (x = -1.15, y = 10.02 -> 10.95m)
    bm_cyl(bm_metal, (-1.15, 10.22, -0.85), 0.14, 0.10, 0.42, segments=10, axis="Y")
    bm_cyl(bm_metal, (-1.15, 10.68, -0.72), 0.62, 0.12, 0.24, segments=16, rot_b=(math.radians(-58.0), 0.0, 0.0))
    for mz in (-0.35, 0.35):
        bm_cyl(bm_metal, (1.25, 10.42, mz), 0.22, 0.22, 0.34, segments=12, axis="X")
    finalize_mesh("mesh_tower_armor", bm_metal, mats["mat_metal_primary"], bevel_width=0.015, bevel_segments=1, uv_scale=0.35)

    # --- 2C. Dark Steel Blast Door, X-Braced Columns, Mathematically Aligned Switchback Staircase ---
    bm_dark = bmesh.new()
    bm_box(bm_dark, (0.0, 1.62, 2.46), (1.42, 2.38, 0.16))
    bm_box(bm_dark, (0.0, 1.62, 2.55), (1.16, 2.16, 0.09))
    bm_cyl(bm_dark, (0.32, 1.56, 2.62), 0.18, 0.18, 0.06, segments=10, axis="Z")
    for sx in (-2.46, 2.46):
        bm_box(bm_dark, (sx, 2.32, 0.0), (0.14, 0.42, 1.65))
    for sx in (-2.08, 2.08):
        for sz in (-2.08, 2.08):
            bm_box(bm_dark, (sx, 5.55, sz), (0.28, 3.85, 0.28))
    for sz in (-2.08, 2.08):
        bm_box(bm_dark, (0.0, 5.55, sz), (4.80, 0.12, 0.10), rot_b=(0.0, math.radians(39.0), 0.0))
        bm_box(bm_dark, (0.0, 5.55, sz), (4.80, 0.12, 0.10), rot_b=(0.0, math.radians(-39.0), 0.0))

    # Exterior Switchback Steel Staircase along +X side with exact trig-aligned stringers & handrails
    bm_box(bm_dark, (2.78, 3.65, 1.18), (0.94, 0.12, 1.05))
    # Lower flight: (z=-1.75, y=0.25) -> (z=+0.75, y=3.60)
    dy1, dz1 = 3.35, 2.50
    len1 = math.hypot(dy1, dz1)
    ang1 = math.atan2(dy1, dz1)  # pitch upward along +Z (Blender -Y -> rot_x = -ang1)
    for step in range(9):
        t = (step + 0.5) / 9.0
        bm_box(bm_dark, (2.78, 0.25 + t * dy1, -1.75 + t * dz1), (0.78, 0.07, 0.28))
    for sx_rail in (2.38, 3.16):
        bm_box(bm_dark, (sx_rail, 0.25 + dy1 * 0.5, -1.75 + dz1 * 0.5), (0.06, 0.14, len1), rot_b=(-ang1, 0.0, 0.0))
    bm_box(bm_dark, (3.16, 1.15 + dy1 * 0.5, -1.75 + dz1 * 0.5), (0.05, 0.05, len1), rot_b=(-ang1, 0.0, 0.0))

    # Upper flight: (z=+0.75, y=3.70) -> (z=-1.85, y=7.40)
    dy2, dz2 = 3.70, -2.60
    len2 = math.hypot(dy2, dz2)
    ang2 = math.atan2(dy2, abs(dz2))
    for step in range(10):
        t = (step + 0.5) / 10.0
        bm_box(bm_dark, (2.78, 3.70 + t * dy2, 0.75 + t * dz2), (0.78, 0.07, 0.28))
    for sx_rail in (2.38, 3.16):
        bm_box(bm_dark, (sx_rail, 3.70 + dy2 * 0.5, 0.75 + dz2 * 0.5), (0.06, 0.14, len2), rot_b=(ang2, 0.0, 0.0))
    bm_box(bm_dark, (3.16, 4.60 + dy2 * 0.5, 0.75 + dz2 * 0.5), (0.05, 0.05, len2), rot_b=(ang2, 0.0, 0.0))
    # Vertical handrail stanchions on mid-landing
    bm_box(bm_dark, (3.20, 4.10, 1.65), (0.06, 0.92, 0.06))
    bm_box(bm_dark, (3.20, 4.55, 1.18), (0.05, 0.05, 1.05))

    bm_cyl(bm_dark, (1.45, 10.42, 0.95), 0.07, 0.035, 1.15, segments=8, axis="Y")
    bm_cyl(bm_dark, (-1.15, 10.82, -0.50), 0.03, 0.03, 0.42, segments=6, rot_b=(math.radians(-58.0), 0.0, 0.0))
    finalize_mesh("mesh_tower_steel_dark", bm_dark, mats["mat_metal_dark"], uv_scale=0.35)

    bm_glass = bmesh.new()
    bm_box(bm_glass, (0.0, 9.10, 0.0), (3.88, 0.88, 3.88))
    finalize_mesh("mesh_tower_glass", bm_glass, mats["mat_glass"])

    bm_acc = bmesh.new()
    bm_box(bm_acc, (0.0, 3.55, 2.61), (3.20, 0.18, 0.03))
    bm_box(bm_acc, (0.0, 7.55, 2.57), (3.60, 0.16, 0.03))
    finalize_mesh("mesh_tower_accent", bm_acc, mats["mat_accent"])

    bm_beacon = bmesh.new()
    bm_cyl(bm_beacon, (1.45, 11.02, 0.95), 0.075, 0.075, 0.12, segments=10, axis="Y")
    finalize_mesh("mesh_tower_beacon", bm_beacon, mats["mat_emissive"])

    out_path = os.path.join(ENV_DIR, "env_military_watchtower.glb")
    export_glb(out_path)
    render_preview("env_military_watchtower", (11.8, 7.6, 13.8), (0.2, 5.4, 0.0), lens=36.0)


# =============================================================================
# 3. env_gunsmith_armory.glb (5.5m W x 3.2m H x 2.4m D, bench y=1.08m, +Z)
# =============================================================================

def build_env_gunsmith_armory():
    reset_scene()
    mats = build_delta_materials({
        "mat_concrete": {"color": "#585D63", "metallic": 0.04, "roughness": 0.90},
        "mat_metal_primary": {"color": "#454D46", "metallic": 0.64, "roughness": 0.44},
        "mat_metal_dark": {"color": "#1E2329", "metallic": 0.82, "roughness": 0.36},
        "mat_polymer": {"color": "#161A20", "metallic": 0.06, "roughness": 0.84},
        "mat_accent": {"color": "#B89346", "metallic": 0.84, "roughness": 0.28},
        "mat_emissive": {"color": "#F3EDE2", "emission": "#F3EDE2", "emission_strength": 1.7},
    })

    # --- 3A. Weathered Concrete Armory Bunker Wall, Side Wing Pilasters & Floor Slab ---
    bm_conc = bmesh.new()
    bm_box(bm_conc, (0.0, 0.04, 0.0), (5.50, 0.08, 2.40))
    bm_box(bm_conc, (0.0, 1.64, -1.08), (5.50, 3.12, 0.24))
    for sx in (-2.63, 2.63):
        bm_box(bm_conc, (sx, 1.64, -0.32), (0.24, 3.12, 1.76))
    bm_box(bm_conc, (0.0, 3.06, -0.32), (5.50, 0.28, 1.76))
    finalize_mesh("mesh_armory_bunker", bm_conc, mats["mat_concrete"], bevel_width=0.025, bevel_segments=1, uv_scale=0.35)

    # --- 3B. Dark Steel Perforated Pegboard, Heavy Workbench Frame (top y=1.08m!), Vise, Conduit ---
    bm_dark = bmesh.new()
    bm_box(bm_dark, (0.0, 2.02, -0.93), (3.46, 1.24, 0.06))
    bm_box(bm_dark, (0.0, 2.63, -0.89), (3.52, 0.07, 0.07))
    bm_box(bm_dark, (0.0, 1.41, -0.89), (3.52, 0.07, 0.07))
    for sx in (-1.72, 0.0, 1.72):
        bm_box(bm_dark, (sx, 2.02, -0.89), (0.07, 1.28, 0.07))
    for ry in (1.64, 2.00, 2.34):
        bm_box(bm_dark, (0.0, ry, -0.88), (3.30, 0.035, 0.035))
        for hx in (-1.35, -0.85, -0.35, 0.35, 0.85, 1.35):
            bm_box(bm_dark, (hx, ry, -0.82), (0.025, 0.03, 0.11))

    # Heavy Bolted Steel Gunsmith Workbench Legs & Cross-Braces (exact tabletop y = 1.08m!)
    for lx in (-1.82, -0.02, 1.82):
        for lz in (-0.86, 0.12):
            bm_box(bm_dark, (lx, 0.54, lz), (0.09, 0.96, 0.09))
    bm_box(bm_dark, (0.0, 0.28, -0.37), (3.70, 0.06, 0.98))   # lower steel storage shelf
    bm_box(bm_dark, (0.0, 0.99, 0.12), (3.76, 0.08, 0.08))    # front apron beam

    # Bolted Cast-Iron Gunsmith Bench Vise on Left Workbench End (y = 1.08m!)
    bm_box(bm_dark, (-1.54, 1.14, -0.14), (0.24, 0.12, 0.34))
    bm_box(bm_dark, (-1.54, 1.24, -0.24), (0.20, 0.12, 0.07))
    bm_box(bm_dark, (-1.54, 1.24, -0.04), (0.20, 0.12, 0.07))
    bm_cyl(bm_dark, (-1.54, 1.18, 0.08), 0.025, 0.025, 0.24, segments=8, axis="Z")

    bm_cyl(bm_dark, (2.15, 1.92, -0.93), 0.025, 0.025, 2.20, segments=8, axis="Y")
    bm_cyl(bm_dark, (2.26, 1.92, -0.93), 0.020, 0.020, 2.20, segments=8, axis="Y")
    bm_box(bm_dark, (2.15, 1.72, -0.91), (0.24, 0.32, 0.12))

    for sx in (-0.92, 0.92):
        bm_cyl(bm_dark, (sx, 2.86, -0.34), 0.012, 0.012, 0.28, segments=6, axis="Y")

    finalize_mesh("mesh_armory_steel_dark", bm_dark, mats["mat_metal_dark"], bevel_width=0.006, bevel_segments=1, uv_scale=0.45)

    # --- 3C. Workbench Top (exact y=1.08m), Olive Pelican Rifle Case, 5.56 Ammo Cans, Tools ---
    bm_steel = bmesh.new()
    bm_box(bm_steel, (0.0, 1.045, -0.37), (3.86, 0.070, 1.08))  # top face exact y = 1.080m!

    # Olive-Drab Pelican Rifle Case on Lower Shelf
    bm_box(bm_steel, (-0.85, 0.41, -0.37), (1.38, 0.19, 0.50))
    for rx in (-1.35, -1.10, -0.85, -0.60, -0.35):
        bm_box(bm_steel, (rx, 0.51, -0.37), (0.04, 0.025, 0.44))

    # 3 Olive-Drab 5.56 Steel Ammo Cans (2 stacked on right tabletop y=1.08 + 1 on lower shelf)
    for (ax, ay, az, yaw) in (
        (1.48, 1.18, -0.52, 0.12),
        (1.52, 1.37, -0.50, -0.08),
        (1.18, 0.41, -0.34, 0.18),
    ):
        bm_box(bm_steel, (ax, ay, az), (0.30, 0.19, 0.16), rot_b=(0.0, 0.0, yaw))
        bm_box(bm_steel, (ax, ay + 0.10, az), (0.32, 0.03, 0.175), rot_b=(0.0, 0.0, yaw))

    # Silhouette Tactical Accessories Hanging on Pegboard
    bm_cyl(bm_steel, (-1.10, 2.34, -0.82), 0.028, 0.028, 0.38, segments=10, axis="X")
    bm_box(bm_steel, (-0.52, 2.34, -0.82), (0.44, 0.06, 0.06))
    bm_cyl(bm_steel, (0.62, 2.34, -0.82), 0.034, 0.028, 0.36, segments=10, axis="X")
    bm_box(bm_steel, (1.18, 2.00, -0.82), (0.28, 0.04, 0.02))
    bm_box(bm_steel, (-1.10, 2.00, -0.82), (0.34, 0.05, 0.03))

    hood_profile = [
        (-0.52, 2.66),
        (-0.16, 2.66),
        (-0.22, 2.78),
        (-0.46, 2.78),
    ]
    bm_extrude_x(bm_steel, hood_profile, -1.22, 1.22)
    finalize_mesh("mesh_armory_props_steel", bm_steel, mats["mat_metal_primary"], bevel_width=0.008, bevel_segments=1, uv_scale=0.55)

    # Matte Dark Ballistic Rubber Cleaning Mat flush on y = 1.08m!
    bm_poly = bmesh.new()
    bm_box(bm_poly, (0.0, 1.086, -0.26), (1.88, 0.012, 0.64))
    for mx in (-0.88, -0.74, -0.60):
        bm_box(bm_poly, (mx, 1.60, -0.82), (0.045, 0.22, 0.08), rot_b=(0.0, 0.0, 0.10))
    for sx in (-1.52, -0.18):
        for sz in (-0.60, -0.14):
            bm_box(bm_poly, (sx, 0.41, sz), (0.08, 0.21, 0.08))
    finalize_mesh("mesh_armory_polymer", bm_poly, mats["mat_polymer"], bevel_width=0.004, bevel_segments=1)

    bm_acc = bmesh.new()
    for lx in (-1.22, -0.48):
        bm_box(bm_acc, (lx, 0.41, -0.11), (0.09, 0.10, 0.03))
    bm_box(bm_acc, (1.48, 1.18, -0.43), (0.06, 0.08, 0.02))
    bm_box(bm_acc, (1.52, 1.37, -0.41), (0.06, 0.08, 0.02))
    finalize_mesh("mesh_armory_accent", bm_acc, mats["mat_accent"])

    bm_tubes = bmesh.new()
    for tz in (-0.41, -0.27):
        bm_cyl(bm_tubes, (0.0, 2.665, tz), 0.022, 0.022, 2.26, segments=8, axis="X")
    finalize_mesh("mesh_armory_light_tubes", bm_tubes, mats["mat_emissive"])

    # Exact Section 2.1 anchor pivot for weapon showcase
    create_pivot("pivot_weapon_anchor", (0.0, 1.52, 0.05))

    out_path = os.path.join(ENV_DIR, "env_gunsmith_armory.glb")
    export_glb(out_path)
    render_preview("env_gunsmith_armory", (2.8, 1.85, 3.6), (0.0, 1.45, -0.45), lens=35.0)


# =============================================================================
# 4. env_combat_terrain_ring.glb (96x11 Craggy Canyon Cliff Ring + Blast Shields)
# =============================================================================

def ridge_height(angle: float, r_norm: float) -> float:
    """Multi-octave eroded rocky canyon cliff elevation with sharp ridges & sedimentary terraces."""
    env = math.sin(r_norm * math.pi) ** 1.08
    if env <= 0.001:
        return 0.0

    # High-detail multi-octave ridged multifractal approximation
    o1 = 1.0 - abs(math.sin(angle * 3.0 + 0.45 + r_norm * 0.5))
    o2 = 1.0 - abs(math.sin(angle * 7.0 - 1.15 + r_norm * 1.9))
    o3 = 1.0 - abs(math.cos(angle * 15.0 + 2.30 - r_norm * 3.2))
    o4 = 1.0 - abs(math.sin(angle * 29.0 - 0.70 + r_norm * 6.5))
    crag = 0.5 + 0.5 * math.sin(angle * 43.0 + r_norm * 9.0) * math.cos(angle * 19.0)

    massif = 0.58 + 0.42 * math.sin(angle * 2.0 - 0.8) * math.cos(angle * 1.0 + 0.35)
    raw_h = (5.8 + 12.2 * (o1 ** 1.45) + 5.8 * (o2 ** 1.65) + 3.1 * (o3 ** 1.4) + 1.45 * o4 + 0.85 * crag) * massif * env

    # Layered canyon rock sedimentary terracing
    strata = math.floor(raw_h / 3.4) * 3.4
    frac = (raw_h - strata) / 3.4
    terraced = strata + (frac ** 0.65) * 3.4
    return max(0.0, terraced)


def build_env_combat_terrain_ring():
    reset_scene()
    mats = build_delta_materials({
        "mat_concrete": {"color": "#64605A", "metallic": 0.03, "roughness": 0.93},
        "mat_metal_primary": {"color": "#5B6066", "metallic": 0.12, "roughness": 0.86},
        "mat_metal_dark": {"color": "#2C3137", "metallic": 0.76, "roughness": 0.44},
        "mat_accent": {"color": "#A8863B", "metallic": 0.32, "roughness": 0.56},
    })

    # --- 4A. 96 x 11 High-Detail Craggy Rocky Canyon Perimeter Ring (r = 41.5m .. 75.5m, minY = 0.0) ---
    bm_terr = bmesh.new()
    segs_ang = 96
    radii = [41.5, 44.0, 47.2, 51.0, 55.2, 59.6, 63.8, 67.5, 70.8, 73.5, 75.5]
    rings = []
    for ri, r_base in enumerate(radii):
        r_norm = ri / (len(radii) - 1)
        ring = []
        for ai in range(segs_ang):
            ang = (ai / segs_ang) * math.tau
            r_jitter = (
                2.4 * math.sin(ang * 5.0 + ri * 0.65)
                + 1.5 * math.cos(ang * 13.0 - ri * 0.95)
                + 0.7 * math.sin(ang * 25.0 + ri * 1.3)
            ) * (0.20 if ri == 0 or ri == len(radii) - 1 else 1.0)
            r = r_base + r_jitter
            tx = math.cos(ang) * r
            tz = math.sin(ang) * r
            ty = 0.0 if (ri == 0 or ri == len(radii) - 1) else ridge_height(ang, r_norm)
            ring.append(bm_terr.verts.new(t2b(tx, ty, tz)))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for ai in range(segs_ang):
            aj = (ai + 1) % segs_ang
            bm_terr.faces.new([r0[ai], r0[aj], r1[aj], r1[ai]])

    # Crisp 22-deg auto-smooth angle so sunlight catches jagged rocky cliff facets (NOT smooth blobs!)
    finalize_mesh("mesh_canyon_terrain_ring", bm_terr, mats["mat_concrete"], auto_smooth_deg=22.0, uv_scale=0.06)

    # --- 4B. 8 Weathered Concrete Airfield Blast-Deflector Shields Around Forward Apron (r = 37.5m) ---
    bm_deflector = bmesh.new()
    bm_def_steel = bmesh.new()
    bm_def_accent = bmesh.new()

    shield_angles_deg = [-145, -118, -90, -62, -35, 35, 90, 145]
    for deg in shield_angles_deg:
        rad = math.radians(deg)
        r_sh = 37.5
        cx, cz = math.cos(rad) * r_sh, math.sin(rad) * r_sh
        yaw_inward = math.atan2(-cx, -cz)
        rot_m = Euler((0.0, 0.0, -yaw_inward), "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation(Vector(t2b(cx, 0.0, cz))) @ rot_m

        sub_c = bmesh.new()
        def_prof = [
            (-1.25, 0.0),
            (1.15, 0.0),
            (0.95, 0.45),
            (0.15, 2.05),
            (-0.75, 3.65),
            (-1.25, 3.65),
        ]
        bm_extrude_x(sub_c, def_prof, -3.4, 3.4)
        for bx in (-2.6, -0.9, 0.9, 2.6):
            bm_extrude_x(sub_c, [(-2.1, 0.0), (-1.1, 0.0), (-1.1, 3.4), (-1.4, 3.4)], bx - 0.18, bx + 0.18)
        bmesh.ops.transform(sub_c, matrix=xform, verts=sub_c.verts)
        tm = bpy.data.meshes.new("_tmp_def")
        sub_c.to_mesh(tm)
        sub_c.free()
        bm_deflector.from_mesh(tm)
        bpy.data.meshes.remove(tm)

        sub_s = bmesh.new()
        for vy, vz in ((1.15, 0.62), (2.25, 0.08), (3.25, -0.45)):
            bm_box(sub_s, (0.0, vy, vz), (6.5, 0.22, 0.18), rot_b=(math.radians(-30.0), 0.0, 0.0))
        bmesh.ops.transform(sub_s, matrix=xform, verts=sub_s.verts)
        ts = bpy.data.meshes.new("_tmp_defs")
        sub_s.to_mesh(ts)
        sub_s.free()
        bm_def_steel.from_mesh(ts)
        bpy.data.meshes.remove(ts)

        sub_a = bmesh.new()
        bm_box(sub_a, (0.0, 3.68, -0.98), (6.4, 0.14, 0.24))
        bmesh.ops.transform(sub_a, matrix=xform, verts=sub_a.verts)
        ta = bpy.data.meshes.new("_tmp_defa")
        sub_a.to_mesh(ta)
        sub_a.free()
        bm_def_accent.from_mesh(ta)
        bpy.data.meshes.remove(ta)

    finalize_mesh("mesh_airfield_blast_deflectors", bm_deflector, mats["mat_metal_primary"], bevel_width=0.04, bevel_segments=1, uv_scale=0.20)
    finalize_mesh("mesh_airfield_blast_steel", bm_def_steel, mats["mat_metal_dark"], uv_scale=0.35)
    finalize_mesh("mesh_airfield_blast_trim", bm_def_accent, mats["mat_accent"])

    out_path = os.path.join(ENV_DIR, "env_combat_terrain_ring.glb")
    export_glb(out_path)
    render_preview("env_combat_terrain_ring", (0.0, 22.0, 26.0), (0.0, 7.0, -54.0), lens=26.0)


# =============================================================================
# 5. env_range_target_stand.glb (2.40m W x 2.25m H x 0.88m D, minY = 0.0, +Z)
# =============================================================================

def build_env_range_target_stand():
    reset_scene()
    mats = build_delta_materials({
        "mat_metal_primary": {"color": "#444C54", "metallic": 0.76, "roughness": 0.38},
        "mat_metal_dark": {"color": "#20252B", "metallic": 0.84, "roughness": 0.36},
        "mat_polymer": {"color": "#161A20", "metallic": 0.08, "roughness": 0.82},
        "mat_accent": {"color": "#B89346", "metallic": 0.86, "roughness": 0.24},
    })

    # --- 5A. Bolted Heavy Steel Baseplate + Hydraulic Cylinder Housings + Backing Armor ---
    bm_dark = bmesh.new()
    bm_box(bm_dark, (0.0, 0.04, 0.0), (1.68, 0.08, 0.88))
    for bx in (-0.72, 0.0, 0.72):
        for bz in (-0.34, 0.34):
            bm_cyl(bm_dark, (bx, 0.10, bz), 0.036, 0.036, 0.045, segments=6, axis="Y")
    bm_box(bm_dark, (0.0, 0.30, -0.18), (1.28, 0.44, 0.42))
    for hx in (-0.52, 0.52):
        bm_cyl(bm_dark, (hx, 0.36, -0.04), 0.075, 0.075, 0.54, segments=12, axis="Y")
        bm_box(bm_dark, (hx, 0.48, -0.26), (0.07, 0.78, 0.08), rot_b=(math.radians(32.0), 0.0, 0.0))
    # Recessed steel backing plate safely behind z = -0.04 (screen canvas lives at z = +0.082, zero z-fight!)
    bm_box(bm_dark, (0.0, 1.54, -0.055), (2.22, 1.28, 0.05))
    for cx in (-1.13, 1.13):
        for cy in (0.90, 2.18):
            bm_box(bm_dark, (cx, cy, 0.025), (0.18, 0.18, 0.14))
    finalize_mesh("mesh_target_base_dark", bm_dark, mats["mat_metal_dark"], bevel_width=0.008, bevel_segments=1, uv_scale=0.65)

    # --- 5B. Clean Sloped AR500 Ballistic Deflector Shield + Rugged 2.40m Steel Target Frame ---
    bm_steel = bmesh.new()
    shield_profile = [
        (0.42, 0.08),
        (0.45, 0.14),
        (0.08, 0.80),
        (0.00, 0.76),
    ]
    bm_extrude_x(bm_steel, shield_profile, -0.88, 0.88)
    # 4 welded gusset stiffening ribs tucked cleanly BEHIND the sloped AR500 deflector plate (zero front poke-through!)
    for gx in (-0.70, -0.24, 0.24, 0.70):
        bm_extrude_x(bm_steel, [(-0.04, 0.08), (0.36, 0.08), (0.02, 0.74), (-0.04, 0.74)], gx - 0.024, gx + 0.024)

    # Rugged 2.40m W x 1.38m H Heavy Weathered-Steel Frame (open inner recess 2.14m x 1.22m around (0,1.54,0)!)
    bm_box(bm_steel, (0.0, 0.87, 0.01), (2.40, 0.12, 0.13))
    bm_box(bm_steel, (0.0, 2.19, 0.01), (2.40, 0.10, 0.13))
    bm_box(bm_steel, (-1.14, 1.53, 0.01), (0.12, 1.24, 0.13))
    bm_box(bm_steel, (1.14, 1.53, 0.01), (0.12, 1.24, 0.13))
    finalize_mesh("mesh_target_frame_steel", bm_steel, mats["mat_metal_primary"], bevel_width=0.012, bevel_segments=1, uv_scale=0.65)

    bm_poly = bmesh.new()
    bm_box(bm_poly, (0.0, 0.93, 0.062), (2.14, 0.025, 0.028))
    bm_box(bm_poly, (0.0, 2.13, 0.062), (2.14, 0.025, 0.028))
    for hx in (-0.34, 0.34):
        bm_cyl(bm_poly, (hx, 0.56, -0.14), 0.020, 0.020, 0.52, segments=8, axis="Y")
    finalize_mesh("mesh_target_polymer", bm_poly, mats["mat_polymer"])

    # Twin chrome-gold hydraulic piston rods, top gong mounting bracket, deflector caution stripe & corner hex bolts
    bm_acc = bmesh.new()
    for hx in (-0.52, 0.52):
        bm_cyl(bm_acc, (hx, 0.75, -0.04), 0.042, 0.042, 0.34, segments=12, axis="Y")
    bm_box(bm_acc, (0.0, 2.23, -0.01), (0.58, 0.07, 0.09))
    bm_box(bm_acc, (0.0, 0.44, 0.275), (1.56, 0.075, 0.014), rot_b=(math.radians(-30.0), 0.0, 0.0))
    for cx in (-1.13, 1.13):
        for cy in (0.90, 2.18):
            bm_cyl(bm_acc, (cx, cy, 0.098), 0.024, 0.024, 0.024, segments=6, axis="Z")
    finalize_mesh("mesh_target_bolts_trim", bm_acc, mats["mat_accent"])

    create_pivot("pivot_screen", (0.0, 1.54, 0.082))
    create_pivot("pivot_gong", (0.0, 2.42, 0.0))

    out_path = os.path.join(ENV_DIR, "env_range_target_stand.glb")
    export_glb(out_path)
    render_preview("env_range_target_stand", (2.6, 1.85, 3.4), (0.0, 1.12, 0.0), lens=40.0)


# =============================================================================
# MAIN ENTRYPOINT
# =============================================================================

if __name__ == "__main__":
    print("=== Building v17 Delta Force: Zero Dam Military Architecture GLBs (5 Models) ===")
    build_env_zero_dam_backdrop()
    build_env_military_watchtower()
    build_env_gunsmith_armory()
    build_env_combat_terrain_ring()
    build_env_range_target_stand()
    print("=== ALL 5 v17 DELTA FORCE ENVIRONMENT GLBs BUILT & PREVIEWED SUCCESSFULLY ===")
