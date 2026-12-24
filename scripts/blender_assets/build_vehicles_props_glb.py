"""
Blender 4.0.2 Headless Photoreal Hard-Surface Generator — Group C (Vehicles & Battlefield Props)
Produces 8 production glTF 2.0 (.glb) assets strictly conforming to docs/REALISTIC_3D_V16_PIPELINE.md
and docs/DELTA_FORCE_V17_REALISM_SPEC.md:
  1. public/models/vehicles/veh_mbt_tank.glb
  2. public/models/vehicles/veh_attack_gunship.glb
  3. public/models/vehicles/veh_stealth_uav.glb
  4. public/models/props/prop_supply_crate.glb
  5. public/models/props/prop_jersey_barrier.glb
  6. public/models/props/prop_cargo_container.glb
  7. public/models/props/prop_military_humvee.glb
  8. public/models/props/prop_hesco_bunker.glb

Coordinate Law (export_yup=True):
  Three.js (+X right, +Y up, +Z forward)  <==>  Blender (bx = tx, by = -tz, bz = ty)
  All models face Three.js +Z (built facing Blender -Y) and rest flush on y = 0.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
VEHICLES_DIR = os.path.join(REPO_ROOT, "public", "models", "vehicles")
PROPS_DIR = os.path.join(REPO_ROOT, "public", "models", "props")
PREVIEW_DIR = "/home/antigravity/.gemini/jetski/brain/56482e6e9abdb784c1e970ea948497b5/scratch/v17_props_preview"

os.makedirs(VEHICLES_DIR, exist_ok=True)
os.makedirs(PROPS_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# =============================================================================
# COORDINATE & SCENE HELPERS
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


def build_canonical_materials(overrides: dict | None = None) -> dict[str, bpy.types.Material]:
    """Create the 7 canonical v16 PBR materials with calibrated metallic/roughness values."""
    specs = {
        "mat_metal_primary": {
            "color": "#485464",
            "metallic": 0.84,
            "roughness": 0.28,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_metal_dark": {
            "color": "#252D38",
            "metallic": 0.80,
            "roughness": 0.36,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_polymer": {
            "color": "#1A2029",
            "metallic": 0.08,
            "roughness": 0.76,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_accent": {
            "color": "#C9A55A",
            "metallic": 0.90,
            "roughness": 0.22,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_glass": {
            "color": "#6BAED6",
            "metallic": 0.10,
            "roughness": 0.06,
            "alpha": 0.38,
            "emission": None,
            "emission_strength": 0.0,
        },
        "mat_emissive": {
            "color": "#FF9E3D",
            "metallic": 0.20,
            "roughness": 0.22,
            "alpha": 1.0,
            "emission": "#FF9E3D",
            "emission_strength": 2.2,
        },
        "mat_fabric_skin": {
            "color": "#8E7E67",
            "metallic": 0.0,
            "roughness": 0.92,
            "alpha": 1.0,
            "emission": None,
            "emission_strength": 0.0,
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
    """Create a clean EMPTY pivot at Three.js local coordinates (converted to Blender space)."""
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(empty)
    empty.location = Vector(t2b(*loc_t3))
    empty.rotation_euler = (0.0, 0.0, 0.0)
    empty.scale = (1.0, 1.0, 1.0)
    if parent is not None:
        empty.parent = parent
    return empty


def assign_triplanar_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.5):
    """Assign crisp, distortion-free triplanar box UVs to every face loop directly in bmesh."""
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


def finalize_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    parent=None,
    loc_t3: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel_width: float = 0.0,
    bevel_segments: int = 2,
    auto_smooth_deg: float = 36.0,
    uv_scale: float = 0.5,
) -> bpy.types.Object:
    """Finalize bmesh into a clean Blender object with optional bevel, smooth shading, and UVs."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_width > 0.0 and len(bm.edges) > 0:
        sharp_edges = [
            e for e in bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(28.0)
        ]
        if sharp_edges:
            bmesh.ops.bevel(
                bm,
                geom=sharp_edges,
                offset=bevel_width,
                offset_type="OFFSET",
                segments=bevel_segments,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    assign_triplanar_box_uv(bm, uv_scale=uv_scale)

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
    obj.location = Vector(t2b(*loc_t3))
    if parent is not None:
        obj.parent = parent
    return obj


def bm_add_box_t3(
    bm: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    size_t3: tuple[float, float, float],
    rot_euler_b: tuple[float, float, float] = (0.0, 0.0, 0.0),
):
    """Add a box sized in Three.js (w, h, d) at Three.js center (tx, ty, tz)."""
    bw, bh, bd = size_t3[0], size_t3[2], size_t3[1]  # Blender (X, Y, Z) = Three.js (X, Z, Y)
    mat = (
        Matrix.Translation(Vector(t2b(*center_t3)))
        @ Euler(rot_euler_b, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((bw, bh, bd, 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def bm_add_cyl_t3(
    bm: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    r1: float,
    r2: float,
    depth: float,
    segments: int = 16,
    axis: str = "Y",  # Three.js axis: 'X', 'Y' (vertical), or 'Z' (forward)
    rot_euler_b: tuple[float, float, float] | None = None,
):
    """Add a cylinder aligned along a Three.js axis ('X', 'Y', or 'Z') at Three.js center."""
    if rot_euler_b is not None:
        rot_m = Euler(rot_euler_b, "XYZ").to_matrix().to_4x4()
    elif axis == "Y":
        # Three.js Y = Blender Z (default cylinder axis)
        rot_m = Matrix.Identity(4)
    elif axis == "Z":
        # Three.js Z = Blender -Y -> rotate +90 deg around X maps Blender +Z to -Y
        rot_m = Matrix.Rotation(math.pi / 2.0, 4, "X")
    else:
        # Three.js X = Blender X -> rotate +90 deg around Y maps Blender +Z to +X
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


def bm_add_extruded_profile_x(
    bm: bmesh.types.BMesh,
    pts_zy_t3: list[tuple[float, float]],
    x_min: float,
    x_max: float,
):
    """Extrude a 2D polygon given in Three.js (tz, ty) across X in [x_min, x_max]."""
    ring_l = [bm.verts.new(t2b(x_min, ty, tz)) for (tz, ty) in pts_zy_t3]
    ring_r = [bm.verts.new(t2b(x_max, ty, tz)) for (tz, ty) in pts_zy_t3]
    n = len(pts_zy_t3)
    bm.faces.new(list(reversed(ring_l)))
    bm.faces.new(ring_r)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([ring_l[i], ring_l[j], ring_r[j], ring_r[i]])


def bm_add_extruded_profile_y(
    bm: bmesh.types.BMesh,
    pts_xz_t3: list[tuple[float, float]],
    y_min: float,
    y_max: float,
    top_scale_x: float = 1.0,
    top_scale_z: float = 1.0,
    top_offset_z: float = 0.0,
):
    """Extrude a 2D footprint in Three.js (tx, tz) vertically from y_min to y_max with optional taper."""
    ring_b = [bm.verts.new(t2b(tx, y_min, tz)) for (tx, tz) in pts_xz_t3]
    ring_t = [
        bm.verts.new(t2b(tx * top_scale_x, y_max, tz * top_scale_z + top_offset_z))
        for (tx, tz) in pts_xz_t3
    ]
    n = len(pts_xz_t3)
    bm.faces.new(list(reversed(ring_b)))
    bm.faces.new(ring_t)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([ring_b[i], ring_b[j], ring_t[j], ring_t[i]])


def bm_add_loft_z(bm: bmesh.types.BMesh, stations: list[list[tuple[float, float, float]]]):
    """Loft closed cross-section rings along Three.js Z (all rings must share vertex count)."""
    rings = [[bm.verts.new(t2b(tx, ty, tz)) for (tx, ty, tz) in st] for st in stations]
    n = len(rings[0])
    # Cap front & back if non-degenerate
    if len({(round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4)) for v in rings[0]}) >= 3:
        bm.faces.new(list(reversed(rings[0])))
    if len({(round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4)) for v in rings[-1]}) >= 3:
        bm.faces.new(rings[-1])
    for s in range(len(rings) - 1):
        r0, r1 = rings[s], rings[s + 1]
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([r0[i], r0[j], r1[j], r1[i]])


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
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"[GLB EXPORTED] {os.path.relpath(filepath, REPO_ROOT)} ({size_kb:.1f} KB)")


def render_preview_png(name: str, cam_t3: tuple[float, float, float], target_t3: tuple[float, float, float]):
    """Render a crisp Workbench studio preview PNG into scratch/ for visual inspection."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.studio_light = "outdoor.sl"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_ridge_factor = 0.85
    scene.display.shading.cavity_valley_factor = 0.95
    scene.render.resolution_x = 800
    scene.render.resolution_y = 540
    scene.render.image_settings.file_format = "PNG"
    scene.world = bpy.data.worlds.new("PreviewWorld")
    scene.world.color = (0.11, 0.14, 0.19)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector(t2b(*cam_t3))
    direction = Vector(t2b(*target_t3)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    out_png = os.path.join(PREVIEW_DIR, f"{name}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    # Remove preview camera & world so it never leaks into anything
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
    print(f"[PREVIEW PNG] {out_png}")


# =============================================================================
# MODEL 1: veh_mbt_tank.glb (3.55m W x 2.25m H x 4.80m L, Forward +Z, y=0)
# =============================================================================

def build_veh_mbt_tank():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#556157", "metallic": 0.72, "roughness": 0.36},
        "mat_metal_dark": {"color": "#262C33", "metallic": 0.82, "roughness": 0.34},
        "mat_polymer": {"color": "#1A1E24", "metallic": 0.06, "roughness": 0.82},
        "mat_accent": {"color": "#C8A65E", "metallic": 0.88, "roughness": 0.24},
        "mat_glass": {"color": "#5CC0E8", "metallic": 0.10, "roughness": 0.06, "alpha": 0.42},
        "mat_emissive": {"color": "#FF6A2B", "emission": "#FF6A2B", "emission_strength": 2.6},
        "mat_fabric_skin": {"color": "#6E6553", "metallic": 0.0, "roughness": 0.90},
    })

    pivot_hull = create_pivot("pivot_hull", (0.0, 0.0, 0.0))

    # --- 1A. Sloped Composite MBT Hull (Three.js z: -2.40 .. +2.40, y: 0.36 .. 1.24) ---
    bm_hull = bmesh.new()
    # Profile in Three.js (tz, ty) — solid lower nose + sharp 65-deg composite glacis
    hull_profile = [
        (-2.35, 0.42),  # rear lower belly
        (1.62, 0.38),   # front lower belly break
        (2.34, 0.80),   # sharp glacis beak tip
        (1.48, 1.22),   # upper glacis shoulder
        (-0.95, 1.22),  # main hull deck
        (-1.12, 1.30),  # raised engine deck step
        (-2.32, 1.28),  # rear engine deck edge
        (-2.42, 0.88),  # rear armored bulkhead
    ]
    bm_add_extruded_profile_x(bm_hull, hull_profile, -1.16, 1.16)
    # Armored side sponsons extending over upper tracks (flush with front glacis)
    bm_add_box_t3(bm_hull, (0.0, 1.04, -0.06), (3.44, 0.24, 4.44))
    # Segmented armored side skirts (left & right)
    for sx in (-1.71, 1.71):
        for i in range(6):
            sz = -1.90 + i * 0.76
            bm_add_box_t3(bm_hull, (sx, 0.70, sz), (0.11, 0.56, 0.71))
        # Angled front fender mudguard joined solidly to sponson
        bm_add_box_t3(bm_hull, (sx * 0.82, 0.90, 2.22), (0.48, 0.14, 0.36), (0.35, 0.0, 0.0))
    finalize_mesh_obj("mesh_hull_primary", bm_hull, mats["mat_metal_primary"], pivot_hull, bevel_width=0.024, bevel_segments=1)

    # --- 1B. Dark Armor Details: Front ERA Bricks, Engine Louvers, Track Assemblies, Tow Hooks ---
    bm_hull_dark = bmesh.new()
    # 2 rows x 5 ERA reactive bricks bolted flush onto sloped upper glacis
    for gz, gy in ((2.02, 1.00), (1.72, 1.14)):
        for col in range(-2, 3):
            bm_add_box_t3(
                bm_hull_dark,
                (col * 0.42, gy, gz),
                (0.36, 0.085, 0.26),
                rot_euler_b=(math.radians(24.0), 0.0, 0.0),
            )
    # Rear engine deck louver radiator slats
    for r in range(6):
        bm_add_box_t3(bm_hull_dark, (0.0, 1.33, -1.30 - r * 0.16), (1.78, 0.04, 0.09))
    # Rear armored exhaust grille shrouds
    for sx in (-0.82, 0.82):
        bm_add_box_t3(bm_hull_dark, (sx, 0.96, -2.44), (0.52, 0.28, 0.16))
    # Front tow shackles mounted solidly into lower glacis beak (zero floating!)
    for sx in (-0.72, 0.72):
        bm_add_box_t3(bm_hull_dark, (sx, 0.74, 2.24), (0.14, 0.13, 0.20))
    # Driver hatch ring + armored headlamp cages
    bm_add_cyl_t3(bm_hull_dark, (0.0, 1.24, 1.48), 0.27, 0.25, 0.08, segments=12, axis="Y")
    for sx in (-1.38, 1.38):
        bm_add_box_t3(bm_hull_dark, (sx, 1.18, 2.12), (0.20, 0.14, 0.18))

    # Track sprockets, idlers, hubs & continuous faceted track loops (flush at y = 0.0!)
    road_z = [-1.72, -1.16, -0.60, -0.04, 0.52, 1.08, 1.64]
    for sx in (-1.38, 1.38):
        bm_add_box_t3(bm_hull_dark, (sx, 0.045, -0.05), (0.58, 0.09, 3.62))
        bm_add_box_t3(bm_hull_dark, (sx, 0.88, 0.02), (0.58, 0.07, 4.18))
        bm_add_box_t3(bm_hull_dark, (sx, 0.38, 1.94), (0.58, 0.09, 0.82), (math.radians(-50.0), 0.0, 0.0))
        bm_add_box_t3(bm_hull_dark, (sx, 0.40, -1.96), (0.58, 0.09, 0.84), (math.radians(52.0), 0.0, 0.0))
        bm_add_cyl_t3(bm_hull_dark, (sx, 0.68, -2.04), 0.26, 0.26, 0.54, segments=10, axis="X")
        bm_add_cyl_t3(bm_hull_dark, (sx, 0.66, 2.02), 0.25, 0.25, 0.54, segments=10, axis="X")
        for wz in road_z:
            bm_add_cyl_t3(bm_hull_dark, (sx, 0.34, wz), 0.15, 0.15, 0.54, segments=8, axis="X")
    finalize_mesh_obj("mesh_hull_dark", bm_hull_dark, mats["mat_metal_dark"], pivot_hull)

    # Rubber road-wheel tires & side-skirt mudflaps (mat_polymer)
    bm_hull_poly = bmesh.new()
    for sx in (-1.38, 1.38):
        for wz in road_z:
            bm_add_cyl_t3(bm_hull_poly, (sx, 0.34, wz), 0.255, 0.255, 0.46, segments=10, axis="X")
        bm_add_box_t3(bm_hull_poly, (sx * 1.24, 0.36, -0.02), (0.06, 0.14, 4.42))
    finalize_mesh_obj("mesh_hull_polymer", bm_hull_poly, mats["mat_polymer"], pivot_hull)

    # Hull headlights & driver periscopes (mat_glass)
    bm_hull_glass = bmesh.new()
    for px in (-0.14, 0.0, 0.14):
        bm_add_box_t3(bm_hull_glass, (px, 1.27, 1.66), (0.09, 0.05, 0.07))
    for sx in (-1.38, 1.38):
        bm_add_box_t3(bm_hull_glass, (sx, 1.18, 2.21), (0.14, 0.08, 0.03))
    finalize_mesh_obj("mesh_hull_glass", bm_hull_glass, mats["mat_glass"], pivot_hull)

    # --- 1C. Wedge Composite Turret (pivot_turret at exact Three.js (0, 1.22, 0.08)) ---
    pivot_turret = create_pivot("pivot_turret", (0.0, 1.22, 0.08), pivot_hull)

    bm_turret = bmesh.new()
    bm_add_cyl_t3(bm_turret, (0.0, 0.08, 0.0), 1.06, 1.12, 0.16, segments=14, axis="Y")
    turret_pts = [
        (-0.98, -1.46),
        (0.98, -1.46),
        (1.22, 0.14),
        (0.76, 1.24),
        (-0.76, 1.24),
        (-1.22, 0.14),
    ]
    bm_add_extruded_profile_y(bm_turret, turret_pts, 0.14, 0.80, top_scale_x=0.86, top_scale_z=0.90, top_offset_z=-0.06)
    bm_add_cyl_t3(bm_turret, (-0.54, 0.96, -0.34), 0.17, 0.15, 0.30, segments=10, axis="Y")
    bm_add_box_t3(bm_turret, (0.58, 0.90, 0.56), (0.34, 0.24, 0.42))
    finalize_mesh_obj("mesh_turret_primary", bm_turret, mats["mat_metal_primary"], pivot_turret, bevel_width=0.028, bevel_segments=1)

    bm_turret_dark = bmesh.new()
    for sx in (-1.0, 1.0):
        for k in range(3):
            bm_add_box_t3(
                bm_turret_dark,
                (sx * (0.94 + k * 0.09), 0.48, 0.96 - k * 0.32),
                (0.10, 0.46, 0.28),
                rot_euler_b=(0.0, 0.0, sx * math.radians(-26.0)),
            )
        for s_idx in range(4):
            bm_add_cyl_t3(
                bm_turret_dark,
                (sx * 1.18, 0.56 + (s_idx % 2) * 0.08, 0.02 - (s_idx // 2) * 0.14),
                0.038,
                0.038,
                0.28,
                segments=6,
                rot_euler_b=(math.radians(-62.0), 0.0, sx * math.radians(32.0)),
            )
    bm_add_box_t3(bm_turret_dark, (0.0, 0.36, -1.70), (1.76, 0.06, 0.48))
    bm_add_box_t3(bm_turret_dark, (0.0, 0.68, -1.92), (1.76, 0.05, 0.06))
    for rx in (-0.86, 0.0, 0.86):
        bm_add_box_t3(bm_turret_dark, (rx, 0.52, -1.92), (0.05, 0.36, 0.05))
    bm_add_cyl_t3(bm_turret_dark, (0.46, 0.84, -0.46), 0.26, 0.26, 0.08, segments=12, axis="Y")
    for ax in (-0.84, 0.84):
        bm_add_cyl_t3(bm_turret_dark, (ax, 1.24, -1.16), 0.014, 0.008, 0.92, segments=6, axis="Y")
    finalize_mesh_obj("mesh_turret_dark", bm_turret_dark, mats["mat_metal_dark"], pivot_turret)

    bm_turret_fab = bmesh.new()
    bm_add_cyl_t3(bm_turret_fab, (-0.34, 0.54, -1.72), 0.13, 0.13, 0.72, segments=8, axis="X")
    bm_add_cyl_t3(bm_turret_fab, (0.44, 0.52, -1.72), 0.11, 0.11, 0.58, segments=8, axis="X")
    finalize_mesh_obj("mesh_turret_stowage", bm_turret_fab, mats["mat_fabric_skin"], pivot_turret)

    bm_turret_glass = bmesh.new()
    bm_add_box_t3(bm_turret_glass, (0.58, 0.91, 0.78), (0.24, 0.14, 0.04))
    bm_add_cyl_t3(bm_turret_glass, (-0.54, 1.00, -0.20), 0.08, 0.08, 0.04, segments=8, axis="Z")
    finalize_mesh_obj("mesh_turret_optics", bm_turret_glass, mats["mat_glass"], pivot_turret)

    bm_turret_accent = bmesh.new()
    for sx in (-1.0, 1.0):
        bm_add_box_t3(bm_turret_accent, (sx * 1.08, 0.64, -0.62), (0.04, 0.08, 0.78))
    finalize_mesh_obj("mesh_turret_accent", bm_turret_accent, mats["mat_accent"], pivot_turret)

    # --- 1D. Weak Reactor Core (pivot_weak_core at exact local (0, 1.04, -0.22) inside turret) ---
    pivot_weak = create_pivot("pivot_weak_core", (0.0, 1.04, -0.22), pivot_turret)
    bm_weak_glow = bmesh.new()
    bm_add_cyl_t3(bm_weak_glow, (0.0, -0.04, 0.0), 0.22, 0.18, 0.18, segments=12, axis="Y")
    finalize_mesh_obj("mesh_weak_core", bm_weak_glow, mats["mat_emissive"], pivot_weak)

    bm_weak_cage = bmesh.new()
    bm_add_cyl_t3(bm_weak_cage, (0.0, -0.10, 0.0), 0.27, 0.27, 0.07, segments=12, axis="Y")
    bm_add_box_t3(bm_weak_cage, (0.0, 0.04, 0.0), (0.48, 0.05, 0.08))
    finalize_mesh_obj("mesh_weak_cage", bm_weak_cage, mats["mat_accent"], pivot_weak)

    # --- 1E. 125mm Smoothbore Main Cannon (pivot_cannon -> pivot_barrel_recoil -> pivot_muzzle) ---
    pivot_cannon = create_pivot("pivot_cannon", (0.0, 0.42, 1.06), pivot_turret)
    bm_mantlet = bmesh.new()
    bm_add_box_t3(bm_mantlet, (0.0, 0.0, 0.08), (0.76, 0.44, 0.50))
    bm_add_box_t3(bm_mantlet, (0.32, 0.02, 0.34), (0.11, 0.11, 0.42))
    bm_add_cyl_t3(bm_mantlet, (0.32, 0.02, 0.78), 0.022, 0.026, 0.72, segments=8, axis="Z")
    finalize_mesh_obj("mesh_cannon_mantlet", bm_mantlet, mats["mat_metal_dark"], pivot_cannon, bevel_width=0.018, bevel_segments=1)

    pivot_recoil = create_pivot("pivot_barrel_recoil", (0.0, 0.0, 0.0), pivot_cannon)
    bm_barrel = bmesh.new()
    bm_add_cyl_t3(bm_barrel, (0.0, 0.02, 1.44), 0.112, 0.084, 2.68, segments=12, axis="Z")
    finalize_mesh_obj("mesh_cannon_barrel", bm_barrel, mats["mat_metal_primary"], pivot_recoil)

    bm_barrel_dark = bmesh.new()
    bm_add_cyl_t3(bm_barrel_dark, (0.0, 0.03, 1.32), 0.148, 0.142, 0.66, segments=12, axis="Z")
    bm_add_box_t3(bm_barrel_dark, (0.0, 0.02, 2.74), (0.24, 0.22, 0.34))
    bm_add_box_t3(bm_barrel_dark, (0.0, 0.15, 2.76), (0.04, 0.08, 0.10))
    finalize_mesh_obj("mesh_cannon_fume_brake", bm_barrel_dark, mats["mat_metal_dark"], pivot_recoil, bevel_width=0.016, bevel_segments=1)

    bm_barrel_acc = bmesh.new()
    for rz in (0.68, 1.96, 2.52):
        bm_add_cyl_t3(bm_barrel_acc, (0.0, 0.02, rz), 0.108, 0.108, 0.06, segments=10, axis="Z")
    finalize_mesh_obj("mesh_cannon_collars", bm_barrel_acc, mats["mat_accent"], pivot_recoil)

    create_pivot("pivot_muzzle", (0.0, 0.02, 2.94), pivot_recoil)

    out_path = os.path.join(VEHICLES_DIR, "veh_mbt_tank.glb")
    export_glb(out_path)
    render_preview_png("veh_mbt_tank", (4.6, 2.8, 5.2), (0.0, 1.1, 0.4))


# =============================================================================
# MODEL 2: veh_attack_gunship.glb (2.65m W x 1.45m H x 3.70m L, Forward +Z)
# =============================================================================

def build_veh_attack_gunship():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#384350", "metallic": 0.78, "roughness": 0.30},
        "mat_metal_dark": {"color": "#1E252E", "metallic": 0.84, "roughness": 0.32},
        "mat_polymer": {"color": "#161B22", "metallic": 0.08, "roughness": 0.74},
        "mat_accent": {"color": "#D4AE5F", "metallic": 0.90, "roughness": 0.20},
        "mat_glass": {"color": "#3B7CA5", "metallic": 0.16, "roughness": 0.05, "alpha": 0.44},
        "mat_emissive": {"color": "#FF7F32", "emission": "#FF7F32", "emission_strength": 2.4},
    })

    pivot_body = create_pivot("pivot_body", (0.0, 0.0, 0.0))

    # --- 2A. Faceted Stealth Lofted Fuselage & Tapered Tailboom ---
    bm_fuse = bmesh.new()

    def hex_station(z: float, hw_mid: float, hw_top: float, hw_bot: float, y_top: float, y_mid: float, y_bot: float):
        return [
            (0.0, y_top, z),
            (hw_top, y_top - 0.04, z),
            (hw_mid, y_mid, z),
            (hw_bot, y_bot + 0.04, z),
            (0.0, y_bot, z),
            (-hw_bot, y_bot + 0.04, z),
            (-hw_mid, y_mid, z),
            (-hw_top, y_top - 0.04, z),
        ]

    stations = [
        hex_station(-2.12, 0.08, 0.05, 0.05, 0.34, 0.22, 0.10),   # tail end
        hex_station(-1.28, 0.20, 0.13, 0.14, 0.36, 0.14, -0.06),  # mid tailboom
        hex_station(-0.62, 0.48, 0.34, 0.38, 0.48, 0.04, -0.32),  # rear engine hull
        hex_station(0.18, 0.56, 0.42, 0.44, 0.52, 0.04, -0.36),   # main cabin / turbine bay
        hex_station(0.86, 0.46, 0.32, 0.36, 0.36, -0.02, -0.34),  # forward gunner cockpit
        hex_station(1.48, 0.30, 0.20, 0.22, 0.04, -0.14, -0.30),  # radar nose cone
        hex_station(1.82, 0.06, 0.04, 0.04, -0.10, -0.16, -0.22), # pointed stealth nose
    ]
    bm_add_loft_z(bm_fuse, stations)

    tail_fin = [
        (-2.22, 0.92),
        (-1.82, 0.92),
        (-1.46, 0.26),
        (-2.08, 0.14),
    ]
    bm_add_extruded_profile_x(bm_fuse, tail_fin, -0.06, 0.06)
    bm_add_box_t3(bm_fuse, (0.0, 0.22, -1.96), (0.96, 0.05, 0.26))

    # Swept stealth stub wings + sculpted tapered turboshaft engine nacelles (zero boxes!)
    for sx in (-1.0, 1.0):
        wing_stations = [
            [
                (sx * 0.44, 0.08, 0.32),
                (sx * 0.44, 0.04, -0.34),
                (sx * 0.44, -0.08, -0.28),
                (sx * 0.44, -0.06, 0.26),
            ],
            [
                (sx * 1.32, -0.04, 0.08),
                (sx * 1.32, -0.05, -0.38),
                (sx * 1.32, -0.11, -0.34),
                (sx * 1.32, -0.10, 0.04),
            ],
        ]
        if sx > 0:
            bm_add_loft_z(bm_fuse, wing_stations)
        else:
            bm_add_loft_z(bm_fuse, [list(reversed(wing_stations[0])), list(reversed(wing_stations[1]))])

        # Tapered faceted turboshaft engine nacelle lofted smoothly along Z
        nac_profile = [
            (-0.82, 0.26),
            (0.32, 0.20),
            (0.38, 0.42),
            (-0.18, 0.50),
            (-0.78, 0.42),
        ]
        x0, x1 = (sx * 0.36, sx * 0.68) if sx > 0 else (sx * 0.68, sx * 0.36)
        bm_add_extruded_profile_x(bm_fuse, nac_profile, x0, x1)

    finalize_mesh_obj("mesh_gunship_fuselage", bm_fuse, mats["mat_metal_primary"], pivot_body, bevel_width=0.016, bevel_segments=1)

    # --- 2B. Proud Stepped Tandem Armored Glass Canopy (mat_glass) ---
    bm_canopy = bmesh.new()
    canopy_pts = [
        (0.10, 0.54),
        (0.64, 0.50),
        (0.76, 0.38),
        (1.38, 0.10),
        (0.10, 0.14),
    ]
    bm_add_extruded_profile_x(bm_canopy, canopy_pts, -0.30, 0.30)
    bm_add_cyl_t3(bm_canopy, (0.0, -0.28, 1.72), 0.085, 0.085, 0.05, segments=12, axis="Z")
    finalize_mesh_obj("mesh_gunship_canopy", bm_canopy, mats["mat_glass"], pivot_body, bevel_width=0.012, bevel_segments=1)

    # --- 2C. Weapon Pods, AGM Missiles, Chin 30mm Autocannon, Solidly Attached Landing Gear ---
    bm_dark = bmesh.new()
    # Canopy titanium structural ribs
    bm_add_box_t3(bm_dark, (0.0, 0.52, 0.58), (0.64, 0.045, 0.05))
    bm_add_box_t3(bm_dark, (0.0, 0.32, 0.96), (0.60, 0.045, 0.05))
    # Engine intake cowls & IR-suppressed exhaust nozzles
    for sx in (-0.52, 0.52):
        bm_add_cyl_t3(bm_dark, (sx, 0.33, 0.38), 0.11, 0.10, 0.14, segments=12, axis="Z")
        bm_add_box_t3(bm_dark, (sx, 0.34, -0.84), (0.22, 0.16, 0.20))
    # Chin FLIR electro-optical turret + 30mm autocannon
    bm_add_cyl_t3(bm_dark, (0.0, -0.28, 1.56), 0.15, 0.15, 0.26, segments=12, axis="Z")
    bm_add_box_t3(bm_dark, (0.0, -0.40, 1.12), (0.16, 0.14, 0.42))
    bm_add_cyl_t3(bm_dark, (0.0, -0.40, 1.56), 0.032, 0.028, 0.62, segments=10, axis="Z")
    # Stub-wing weapon pylons, rocket pods, twin AGM missiles & SOLIDLY ATTACHED landing struts!
    for sx in (-1.0, 1.0):
        bm_add_box_t3(bm_dark, (sx * 0.84, -0.14, -0.10), (0.08, 0.16, 0.44))
        bm_add_cyl_t3(bm_dark, (sx * 0.84, -0.26, -0.06), 0.135, 0.135, 0.72, segments=12, axis="Z")
        bm_add_box_t3(bm_dark, (sx * 1.18, -0.15, -0.16), (0.07, 0.14, 0.42))
        for my in (-0.24, -0.34):
            bm_add_cyl_t3(bm_dark, (sx * 1.18, my, -0.08), 0.044, 0.044, 0.86, segments=10, axis="Z")
            bm_add_cyl_t3(bm_dark, (sx * 1.18, my, 0.40), 0.044, 0.008, 0.12, segments=10, axis="Z")
        # Landing gear strut rooted solidly INSIDE fuselage cheek (0.34, -0.22) down to wheel hub (0.58, -0.56)!
        bm_add_box_t3(bm_dark, (sx * 0.42, -0.32, 0.36), (0.28, 0.07, 0.14), rot_euler_b=(0.0, sx * 0.55, 0.0))
        bm_add_cyl_t3(bm_dark, (sx * 0.53, -0.46, 0.36), 0.032, 0.032, 0.26, segments=8, axis="Y")
        bm_add_cyl_t3(bm_dark, (sx * 0.58, -0.58, 0.36), 0.12, 0.12, 0.085, segments=12, axis="X")
    # Tail wheel strut joined cleanly into tailboom
    bm_add_cyl_t3(bm_dark, (0.0, 0.05, -1.96), 0.024, 0.024, 0.18, segments=8, axis="Y")
    bm_add_cyl_t3(bm_dark, (0.0, -0.04, -1.96), 0.07, 0.07, 0.05, segments=10, axis="X")
    finalize_mesh_obj("mesh_gunship_weapons_gear", bm_dark, mats["mat_metal_dark"], pivot_body)

    bm_acc = bmesh.new()
    for sx in (-1.0, 1.0):
        bm_add_box_t3(bm_acc, (sx * 1.18, -0.24, 0.24), (0.095, 0.025, 0.06))
        bm_add_box_t3(bm_acc, (sx * 0.84, -0.26, 0.24), (0.28, 0.03, 0.05))
    bm_add_box_t3(bm_acc, (0.0, 0.72, -1.98), (0.14, 0.06, 0.34))
    finalize_mesh_obj("mesh_gunship_accent", bm_acc, mats["mat_accent"], pivot_body)

    bm_glow = bmesh.new()
    bm_add_cyl_t3(bm_glow, (0.0, -0.28, 1.75), 0.035, 0.035, 0.02, segments=10, axis="Z")
    for sx in (-0.52, 0.52):
        bm_add_box_t3(bm_glow, (sx, 0.34, -0.94), (0.14, 0.09, 0.03))
    finalize_mesh_obj("mesh_gunship_emissive", bm_glow, mats["mat_emissive"], pivot_body)

    # --- 2D. 4-Blade Swept Main Rotor (pivot_main_rotor at exact (0, 0.68, -0.04)) ---
    pivot_main = create_pivot("pivot_main_rotor", (0.0, 0.68, -0.04), pivot_body)
    bm_mr_hub = bmesh.new()
    bm_add_cyl_t3(bm_mr_hub, (0.0, -0.10, 0.0), 0.11, 0.14, 0.24, segments=12, axis="Y")
    bm_add_cyl_t3(bm_mr_hub, (0.0, 0.06, 0.0), 0.20, 0.16, 0.12, segments=12, axis="Y")
    for b_idx in range(4):
        ang = b_idx * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)
        bm_add_box_t3(
            bm_mr_hub,
            (ca * 1.05, 0.03, sa * 1.05),
            (1.72, 0.024, 0.15),
            rot_euler_b=(0.06, 0.0, -ang),
        )
    finalize_mesh_obj("mesh_main_rotor", bm_mr_hub, mats["mat_metal_dark"], pivot_main)

    bm_mr_tips = bmesh.new()
    for b_idx in range(4):
        ang = b_idx * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)
        bm_add_box_t3(
            bm_mr_tips,
            (ca * 1.82, 0.03, sa * 1.82),
            (0.18, 0.028, 0.155),
            rot_euler_b=(0.06, 0.0, -ang),
        )
    finalize_mesh_obj("mesh_main_rotor_tips", bm_mr_tips, mats["mat_accent"], pivot_main)

    # --- 2E. 4-Blade Scissor Tail Rotor (pivot_tail_rotor at exact (0.13, 0.50, -2.04)) ---
    pivot_tail = create_pivot("pivot_tail_rotor", (0.13, 0.50, -2.04), pivot_body)
    bm_tr = bmesh.new()
    bm_add_cyl_t3(bm_tr, (0.0, 0.0, 0.0), 0.06, 0.05, 0.12, segments=10, axis="X")
    for ang_deg in (0, 62, 180, 242):
        rad = math.radians(ang_deg)
        cy, cz = math.cos(rad) * 0.24, math.sin(rad) * 0.24
        bm_add_box_t3(bm_tr, (0.04, cy, cz), (0.018, 0.44, 0.065), rot_euler_b=(rad, 0.0, 0.0))
    finalize_mesh_obj("mesh_tail_rotor", bm_tr, mats["mat_metal_dark"], pivot_tail)

    create_pivot("pivot_muzzle", (0.0, -0.40, 1.82), pivot_body)

    out_path = os.path.join(VEHICLES_DIR, "veh_attack_gunship.glb")
    export_glb(out_path)
    render_preview_png("veh_attack_gunship", (3.6, 2.0, 3.8), (0.0, 0.1, -0.1))


# =============================================================================
# MODEL 3: veh_stealth_uav.glb (2.80m W x 0.55m H x 2.10m L, Forward +Z)
# =============================================================================

def build_veh_stealth_uav():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#2E3744", "metallic": 0.76, "roughness": 0.30},
        "mat_metal_dark": {"color": "#191F28", "metallic": 0.84, "roughness": 0.34},
        "mat_accent": {"color": "#D4AE5F", "metallic": 0.90, "roughness": 0.22},
        "mat_glass": {"color": "#5CC0E8", "metallic": 0.12, "roughness": 0.05, "alpha": 0.42},
        "mat_emissive": {"color": "#38BDF8", "emission": "#38BDF8", "emission_strength": 2.8},
    })

    pivot_body = create_pivot("pivot_body", (0.0, 0.0, 0.0))

    # --- 3A. Blended-Body Swept Lambda/Diamond Flying Wing (13 smooth chord stations!) ---
    bm_wing = bmesh.new()

    def wing_slice_x(x: float, z_lead: float, z_trail: float, y_top: float, y_bot: float):
        z1 = z_lead * 0.78 + z_trail * 0.22
        z2 = z_lead * 0.45 + z_trail * 0.55
        z3 = z_lead * 0.18 + z_trail * 0.82
        ym = (y_top + y_bot) * 0.45
        return [
            (x, ym, z_lead),
            (x, y_top * 0.86, z1),
            (x, y_top, z2),
            (x, y_top * 0.58 + y_bot * 0.42, z3),
            (x, ym, z_trail),
            (x, y_bot * 0.58 + y_top * 0.42, z3),
            (x, y_bot, z2),
            (x, y_bot * 0.86, z1),
        ]

    wing_stations = [
        wing_slice_x(-1.40, -0.58, -0.96, 0.025, -0.015),
        wing_slice_x(-1.12, -0.26, -0.88, 0.05, -0.03),
        wing_slice_x(-0.82, 0.08, -0.78, 0.09, -0.05),
        wing_slice_x(-0.52, 0.44, -0.64, 0.15, -0.08),
        wing_slice_x(-0.30, 0.72, -0.82, 0.24, -0.12),
        wing_slice_x(-0.14, 0.94, -0.98, 0.28, -0.15),
        wing_slice_x(0.00, 1.06, -1.04, 0.30, -0.16),
        wing_slice_x(0.14, 0.94, -0.98, 0.28, -0.15),
        wing_slice_x(0.30, 0.72, -0.82, 0.24, -0.12),
        wing_slice_x(0.52, 0.44, -0.64, 0.15, -0.08),
        wing_slice_x(0.82, 0.08, -0.78, 0.09, -0.05),
        wing_slice_x(1.12, -0.26, -0.88, 0.05, -0.03),
        wing_slice_x(1.40, -0.58, -0.96, 0.025, -0.015),
    ]
    bm_add_loft_z(bm_wing, wing_stations)
    finalize_mesh_obj("mesh_uav_wing", bm_wing, mats["mat_metal_primary"], pivot_body, bevel_width=0.01, bevel_segments=1)

    # Flush blended dorsal S-duct stealth scoop (sloped wedge, zero boxy block!) + flush exhaust shrouds + ventral pod
    bm_dark = bmesh.new()
    scoop_profile = [
        (-0.22, 0.22),
        (0.52, 0.18),
        (0.46, 0.32),
        (0.10, 0.34),
        (-0.26, 0.26),
    ]
    bm_add_extruded_profile_x(bm_dark, scoop_profile, -0.16, 0.16)
    bm_add_box_t3(bm_dark, (0.0, 0.26, 0.50), (0.025, 0.10, 0.12))  # intake splitter vane
    # Tapered flush twin serrated exhaust troughs
    exhaust_profile = [
        (-1.04, 0.00),
        (-0.74, -0.02),
        (-0.74, 0.12),
        (-1.04, 0.08),
    ]
    for sx in (-0.15, 0.15):
        bm_add_extruded_profile_x(bm_dark, exhaust_profile, sx - 0.09, sx + 0.09)
    # Faired ventral targeting turret blended into belly
    bm_add_cyl_t3(bm_dark, (0.0, -0.16, 0.62), 0.11, 0.085, 0.34, segments=14, axis="Z")
    finalize_mesh_obj("mesh_uav_intake_pod", bm_dark, mats["mat_metal_dark"], pivot_body, bevel_width=0.008, bevel_segments=1)

    bm_glass = bmesh.new()
    bm_add_cyl_t3(bm_glass, (0.0, -0.16, 0.80), 0.072, 0.058, 0.05, segments=14, axis="Z")
    finalize_mesh_obj("mesh_uav_optic", bm_glass, mats["mat_glass"], pivot_body)

    bm_acc = bmesh.new()
    for sx in (-1.0, 1.0):
        bm_add_box_t3(bm_acc, (sx * 0.72, 0.10, -0.10), (0.44, 0.016, 0.045), rot_euler_b=(0.0, 0.0, sx * math.radians(46.0)))
    finalize_mesh_obj("mesh_uav_accent", bm_acc, mats["mat_accent"], pivot_body)

    for name, sx in (("mesh_afterburner_l", -0.15), ("mesh_afterburner_r", 0.15)):
        bm_ab = bmesh.new()
        bm_add_box_t3(bm_ab, (sx, 0.04, -1.045), (0.14, 0.055, 0.04))
        finalize_mesh_obj(name, bm_ab, mats["mat_emissive"], pivot_body)

    create_pivot("pivot_muzzle", (0.0, -0.19, 0.98), pivot_body)

    out_path = os.path.join(VEHICLES_DIR, "veh_stealth_uav.glb")
    export_glb(out_path)
    render_preview_png("veh_stealth_uav", (2.6, 1.6, 2.5), (0.0, 0.0, 0.0))


# =============================================================================
# MODEL 4: prop_supply_crate.glb (1.40m W x 0.98m H x 0.96m D, pivot_lid)
# =============================================================================

def build_prop_supply_crate():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#3A4656", "metallic": 0.76, "roughness": 0.34},
        "mat_metal_dark": {"color": "#1E2530", "metallic": 0.82, "roughness": 0.36},
        "mat_polymer": {"color": "#161B22", "metallic": 0.06, "roughness": 0.80},
        "mat_accent": {"color": "#D9B262", "metallic": 0.92, "roughness": 0.20},
        "mat_emissive": {"color": "#38BDF8", "emission": "#38BDF8", "emission_strength": 2.4},
    })

    bm_base = bmesh.new()
    bm_add_box_t3(bm_base, (0.0, 0.12, 0.0), (1.30, 0.16, 0.88))
    bm_add_box_t3(bm_base, (0.0, 0.44, 0.39), (1.30, 0.64, 0.10))
    bm_add_box_t3(bm_base, (0.0, 0.44, -0.39), (1.30, 0.64, 0.10))
    bm_add_box_t3(bm_base, (-0.60, 0.44, 0.0), (0.10, 0.64, 0.74))
    bm_add_box_t3(bm_base, (0.60, 0.44, 0.0), (0.10, 0.64, 0.74))
    for rx in (-0.48, -0.24, 0.0, 0.24, 0.48):
        bm_add_box_t3(bm_base, (rx, 0.42, 0.45), (0.06, 0.52, 0.035))
        bm_add_box_t3(bm_base, (rx, 0.42, -0.45), (0.06, 0.52, 0.035))
    for rz in (-0.24, 0.0, 0.24):
        bm_add_box_t3(bm_base, (-0.66, 0.42, rz), (0.035, 0.52, 0.06))
        bm_add_box_t3(bm_base, (0.66, 0.42, rz), (0.035, 0.52, 0.06))
    finalize_mesh_obj("mesh_crate_base", bm_base, mats["mat_metal_primary"], bevel_width=0.012, bevel_segments=1)

    bm_poly = bmesh.new()
    for sx in (-0.64, 0.64):
        for sz in (-0.42, 0.42):
            bm_add_box_t3(bm_poly, (sx * 0.94, 0.03, sz * 0.92), (0.18, 0.06, 0.16))
            bm_add_box_t3(bm_poly, (sx, 0.38, sz), (0.12, 0.66, 0.12))
    bm_add_box_t3(bm_poly, (0.0, 0.28, 0.0), (1.08, 0.18, 0.66))
    finalize_mesh_obj("mesh_crate_bumpers", bm_poly, mats["mat_polymer"], bevel_width=0.012, bevel_segments=1)

    bm_dark = bmesh.new()
    bm_add_box_t3(bm_dark, (0.0, 0.745, 0.43), (1.34, 0.04, 0.06))
    bm_add_box_t3(bm_dark, (0.0, 0.745, -0.43), (1.34, 0.04, 0.06))
    bm_add_box_t3(bm_dark, (-0.64, 0.745, 0.0), (0.06, 0.04, 0.88))
    bm_add_box_t3(bm_dark, (0.64, 0.745, 0.0), (0.06, 0.04, 0.88))
    for sx in (-0.69, 0.69):
        bm_add_box_t3(bm_dark, (sx, 0.46, 0.0), (0.04, 0.14, 0.34))
    bm_add_box_t3(bm_dark, (0.0, 0.56, 0.47), (0.34, 0.18, 0.06))
    finalize_mesh_obj("mesh_crate_hardware", bm_dark, mats["mat_metal_dark"], bevel_width=0.007, bevel_segments=1)

    bm_acc = bmesh.new()
    for lx in (-0.38, 0.38):
        bm_add_box_t3(bm_acc, (lx, 0.64, 0.475), (0.13, 0.20, 0.055))
        bm_add_box_t3(bm_acc, (lx, 0.64, 0.505), (0.07, 0.09, 0.03))
    bm_add_box_t3(bm_acc, (0.0, 0.42, 0.0), (0.64, 0.14, 0.32))
    finalize_mesh_obj("mesh_crate_latches", bm_acc, mats["mat_accent"], bevel_width=0.006, bevel_segments=1)

    bm_trim = bmesh.new()
    bm_add_box_t3(bm_trim, (0.0, 0.58, 0.502), (0.24, 0.045, 0.02))
    finalize_mesh_obj("mesh_status_trim", bm_trim, mats["mat_emissive"])

    # Hinged Armored Lid (pivot_lid at exact Three.js (0, 0.76, -0.47))
    pivot_lid = create_pivot("pivot_lid", (0.0, 0.76, -0.47))
    bm_lid = bmesh.new()
    bm_add_box_t3(bm_lid, (0.0, 0.095, 0.47), (1.34, 0.19, 0.92))
    for rx in (-0.48, -0.24, 0.0, 0.24, 0.48):
        bm_add_box_t3(bm_lid, (rx, 0.205, 0.47), (0.07, 0.035, 0.78))
    finalize_mesh_obj("mesh_crate_lid", bm_lid, mats["mat_metal_primary"], pivot_lid, bevel_width=0.014, bevel_segments=1)

    bm_lid_poly = bmesh.new()
    for sx in (-0.64, 0.64):
        for sz in (0.04, 0.90):
            bm_add_box_t3(bm_lid_poly, (sx, 0.11, sz), (0.12, 0.18, 0.12))
    finalize_mesh_obj("mesh_crate_lid_bumpers", bm_lid_poly, mats["mat_polymer"], pivot_lid, bevel_width=0.01, bevel_segments=1)

    bm_lid_dark = bmesh.new()
    for hx in (-0.42, 0.42):
        bm_add_cyl_t3(bm_lid_dark, (hx, 0.0, 0.0), 0.042, 0.042, 0.18, segments=10, axis="X")
    finalize_mesh_obj("mesh_crate_hinges", bm_lid_dark, mats["mat_metal_dark"], pivot_lid)

    bm_lid_acc = bmesh.new()
    for lx in (-0.38, 0.38):
        bm_add_box_t3(bm_lid_acc, (lx, 0.06, 0.945), (0.12, 0.08, 0.04))
    bm_add_box_t3(bm_lid_acc, (0.0, 0.215, 0.47), (0.46, 0.025, 0.20))
    finalize_mesh_obj("mesh_crate_lid_accent", bm_lid_acc, mats["mat_accent"], pivot_lid)

    out_path = os.path.join(PROPS_DIR, "prop_supply_crate.glb")
    export_glb(out_path)
    render_preview_png("prop_supply_crate", (1.8, 1.35, 2.0), (0.0, 0.48, 0.0))


def bm_add_sculpted_sandbag(
    bm_dst: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    size_t3: tuple[float, float, float],
    rot_euler_b: tuple[float, float, float] = (0.0, 0.0, 0.0),
    seed: float = 0.0,
    subdivs: int = 2,
):
    """Sculpt an organically creased, sagging, pinched-corner military burlap sandbag (NOT a smooth pillow)."""
    bw, bh, bd = size_t3
    sub_bm = bmesh.new()
    bmesh.ops.create_icosphere(sub_bm, subdivisions=subdivs, radius=1.0)
    for v in sub_bm.verts:
        ux, uy, uz = v.co.x, v.co.y, v.co.z
        # Pinched stitched corner ears + flat heavy gravity-settled belly + diagonal cloth fold creases
        pinch = 1.0 - 0.36 * (ux ** 4)
        ear_flair = 1.0 + 0.14 * (ux ** 4) * (uy ** 2)
        crease_a = 0.075 * math.sin(ux * 9.5 + uy * 4.2 + seed * 3.1)
        crease_b = 0.055 * math.cos(ux * 5.0 - uy * 8.5 + seed * 1.7)
        sag = -0.08 * (1.0 - ux * ux) * max(0.0, uz)

        px = ux * (bw * 0.52)
        py_raw = (uz * (bh * 0.54) * pinch) * (1.0 + crease_a + crease_b) + sag * bh
        # Flatten bottom firmly so bag settles heavily onto concrete / Hesco fill without floating
        py = py_raw * 0.58 if uz < 0 else py_raw
        pz = uy * (bd * 0.52) * (0.86 + 0.14 * pinch) * ear_flair * (1.0 + 0.04 * math.sin(ux * 6.0 + seed))
        v.co = Vector(t2b(px, py, pz))

    rot_m = Euler(rot_euler_b, "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(Vector(t2b(*center_t3))) @ rot_m
    bmesh.ops.transform(sub_bm, matrix=xform, verts=sub_bm.verts)
    tmp_mesh = bpy.data.meshes.new("_tmp_bag")
    sub_bm.to_mesh(tmp_mesh)
    sub_bm.free()
    bm_dst.from_mesh(tmp_mesh)
    bpy.data.meshes.remove(tmp_mesh)


# =============================================================================
# MODEL 5: prop_jersey_barrier.glb (2.40m W x 1.15m H x 0.78m D, y=0)
# =============================================================================

def build_prop_jersey_barrier():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#74797E", "metallic": 0.02, "roughness": 0.92},
        "mat_metal_dark": {"color": "#34393E", "metallic": 0.55, "roughness": 0.62},
        "mat_accent": {"color": "#B38A3E", "metallic": 0.12, "roughness": 0.68},
        "mat_fabric_skin": {"color": "#877A64", "metallic": 0.0, "roughness": 0.96},
    })

    # Authentic DOT F-Shape Tapered Concrete Jersey Barrier (metric UV scale 0.667 => 1.5m Megascans tile!)
    bm_conc = bmesh.new()
    upper_body_profile = [
        (-0.39, 0.12),
        (0.39, 0.12),
        (0.22, 0.36),
        (0.13, 0.92),
        (-0.13, 0.92),
        (-0.22, 0.36),
    ]
    bm_add_extruded_profile_x(bm_conc, upper_body_profile, -1.20, 1.20)
    # 3 solid base footing blocks resting flush on y = 0.0, leaving 2 crisp open forklift slots!
    bm_add_box_t3(bm_conc, (-0.99, 0.065, 0.0), (0.42, 0.13, 0.78))
    bm_add_box_t3(bm_conc, (0.00, 0.065, 0.0), (0.90, 0.13, 0.78))
    bm_add_box_t3(bm_conc, (0.99, 0.065, 0.0), (0.42, 0.13, 0.78))
    finalize_mesh_obj("mesh_jersey_concrete", bm_conc, mats["mat_metal_primary"], bevel_width=0.018, bevel_segments=2, auto_smooth_deg=32.0, uv_scale=0.667)

    bm_steel = bmesh.new()
    for sx in (-0.98, 0.98):
        bm_add_cyl_t3(bm_steel, (sx, 0.84, 0.148), 0.030, 0.030, 0.03, segments=10, axis="Z")
    finalize_mesh_obj("mesh_jersey_anchors", bm_steel, mats["mat_metal_dark"], uv_scale=1.0)

    bm_rubber = bmesh.new()
    for sx in (-0.99, 0.0, 0.99):
        bm_add_box_t3(bm_rubber, (sx, 0.015, 0.385), (0.28, 0.03, 0.025))
    finalize_mesh_obj("mesh_jersey_bumpers", bm_rubber, mats["mat_polymer"], uv_scale=1.0)

    bm_warn = bmesh.new()
    for wx in (-0.62, 0.0, 0.62):
        bm_add_box_t3(bm_warn, (wx, 0.66, 0.178), (0.28, 0.10, 0.016), rot_euler_b=(math.radians(-9.0), 0.0, 0.0))
    finalize_mesh_obj("mesh_jersey_marker", bm_warn, mats["mat_accent"], uv_scale=1.0)

    # 5 Creased, Gravity-Settled Burlap Sandbags (tight 2.0 UV scale for crisp woven hessian grain!)
    bm_bags = bmesh.new()
    bag_specs = [
        (-0.84, 0.965, 0.01, 0.56, 0.19, 0.34, 0.03, 0.06, 1.1),
        (-0.28, 0.975, -0.015, 0.58, 0.20, 0.35, -0.02, -0.05, 2.3),
        (0.28, 0.965, 0.015, 0.56, 0.19, 0.34, 0.04, 0.05, 3.7),
        (0.84, 0.965, -0.01, 0.56, 0.19, 0.34, -0.03, -0.06, 4.9),
        (0.00, 1.075, 0.00, 0.60, 0.17, 0.32, 0.02, 0.07, 6.2),
    ]
    for (bx, by, bz, bw, bh, bd, roll, yaw, seed) in bag_specs:
        bm_add_sculpted_sandbag(bm_bags, (bx, by, bz), (bw, bh, bd), (roll, 0.0, yaw), seed=seed, subdivs=2)

    finalize_mesh_obj("mesh_jersey_sandbags", bm_bags, mats["mat_fabric_skin"], auto_smooth_deg=65.0, uv_scale=2.0)

    out_path = os.path.join(PROPS_DIR, "prop_jersey_barrier.glb")
    export_glb(out_path)
    render_preview_png("prop_jersey_barrier", (2.6, 1.5, 2.7), (0.0, 0.55, 0.0))


# =============================================================================
# MODEL 6: prop_cargo_container.glb (6.00m W x 2.60m H x 2.44m D, y=0)
# =============================================================================

def build_prop_cargo_container():
    reset_scene()
    mats = build_canonical_materials({
        "mat_metal_primary": {"color": "#424E45", "metallic": 0.55, "roughness": 0.58},
        "mat_metal_dark": {"color": "#272C31", "metallic": 0.78, "roughness": 0.44},
        "mat_polymer": {"color": "#16191D", "metallic": 0.06, "roughness": 0.86},
        "mat_accent": {"color": "#A88B4E", "metallic": 0.42, "roughness": 0.52},
    })

    W, H, D = 6.00, 2.60, 2.44
    hw, hd = W * 0.5, D * 0.5

    # Corrugated ISO Steel Panels (metric UV scale 0.50 => exact 2.0m tile for 1024px corrugated_steel PBR!)
    bm_body = bmesh.new()
    bm_add_box_t3(bm_body, (0.0, H * 0.5, 0.0), (W - 0.18, H - 0.20, D - 0.14))

    num_ribs = 22
    span_x = W - 0.48
    step_x = span_x / num_ribs
    for sz_sign in (-1.0, 1.0):
        for i in range(num_ribs):
            rx = -span_x * 0.5 + (i + 0.5) * step_x
            pleat_w_base = step_x * 0.58
            pleat_w_top = step_x * 0.34
            z_base = sz_sign * (hd - 0.08)
            z_peak = sz_sign * (hd - 0.015)
            pts = [
                (rx - pleat_w_base * 0.5, z_base),
                (rx - pleat_w_top * 0.5, z_peak),
                (rx + pleat_w_top * 0.5, z_peak),
                (rx + pleat_w_base * 0.5, z_base),
            ]
            if sz_sign < 0:
                pts = list(reversed(pts))
            bm_add_extruded_profile_y(bm_body, pts, 0.20, H - 0.18)

    roof_ribs = 14
    r_step = (W - 0.42) / roof_ribs
    for i in range(roof_ribs):
        rx = -(W - 0.42) * 0.5 + (i + 0.5) * r_step
        bm_add_box_t3(bm_body, (rx, H - 0.03, 0.0), (r_step * 0.46, 0.045, D - 0.28))

    for j in range(8):
        rz = -(D - 0.42) * 0.5 + (j + 0.5) * ((D - 0.42) / 8.0)
        bm_add_box_t3(bm_body, (-hw + 0.05, H * 0.5, rz), (0.05, H - 0.38, 0.12))

    for dz in (-0.54, 0.54):
        bm_add_box_t3(bm_body, (hw - 0.05, H * 0.5, dz), (0.06, H - 0.34, 1.02))
        for ry in (0.65, 1.30, 1.95):
            bm_add_box_t3(bm_body, (hw - 0.015, ry, dz), (0.03, 0.22, 0.84))

    for sz in (-hd + 0.08, hd - 0.08):
        bm_add_box_t3(bm_body, (0.0, 0.10, sz), (W - 0.32, 0.16, 0.15))
        bm_add_box_t3(bm_body, (0.0, H - 0.09, sz), (W - 0.32, 0.16, 0.15))
    for sx in (-hw + 0.09, hw - 0.09):
        bm_add_box_t3(bm_body, (sx, 0.10, 0.0), (0.16, 0.16, D - 0.32))
        bm_add_box_t3(bm_body, (sx, H - 0.09, 0.0), (0.16, 0.16, D - 0.32))
        for sz in (-hd + 0.09, hd - 0.09):
            bm_add_box_t3(bm_body, (sx, H * 0.5, sz), (0.16, H - 0.34, 0.16))

    finalize_mesh_obj("mesh_container_corrugated", bm_body, mats["mat_metal_primary"], auto_smooth_deg=32.0, uv_scale=0.50)

    bm_dark = bmesh.new()
    for sx in (-hw + 0.09, hw - 0.09):
        for sz in (-hd + 0.09, hd - 0.09):
            bm_add_box_t3(bm_dark, (sx, 0.09, sz), (0.18, 0.18, 0.18))
            bm_add_box_t3(bm_dark, (sx, H - 0.09, sz), (0.18, 0.18, 0.18))
    for lz in (-0.82, -0.26, 0.26, 0.82):
        bm_add_cyl_t3(bm_dark, (hw + 0.015, H * 0.5, lz), 0.024, 0.024, H - 0.26, segments=8, axis="Y")
        for cy in (0.24, 1.15, H - 0.24):
            bm_add_box_t3(bm_dark, (hw + 0.015, cy, lz), (0.06, 0.08, 0.08))
    for sz in (-hd + 0.02, hd - 0.02):
        for fx in (-1.05, 1.05):
            bm_add_box_t3(bm_dark, (fx, 0.10, sz), (0.38, 0.12, 0.06))
    finalize_mesh_obj("mesh_container_hardware", bm_dark, mats["mat_metal_dark"], uv_scale=0.50)

    bm_poly = bmesh.new()
    bm_add_box_t3(bm_poly, (hw - 0.02, H * 0.5, 0.0), (0.03, H - 0.34, 0.04))
    finalize_mesh_obj("mesh_container_gasket", bm_poly, mats["mat_polymer"], uv_scale=0.50)

    bm_acc = bmesh.new()
    for sz in (-1.08, 1.08):
        for hy in (0.42, 1.02, 1.62, 2.18):
            bm_add_box_t3(bm_acc, (hw + 0.005, hy, sz), (0.04, 0.07, 0.14))
    for lz in (-0.82, -0.26, 0.26, 0.82):
        bm_add_box_t3(bm_acc, (hw + 0.04, 0.96, lz + 0.08), (0.03, 0.04, 0.22))
    bm_add_box_t3(bm_acc, (1.85, 2.08, hd + 0.002), (0.86, 0.22, 0.012))
    finalize_mesh_obj("mesh_container_accents", bm_acc, mats["mat_accent"], uv_scale=0.50)

    out_path = os.path.join(PROPS_DIR, "prop_cargo_container.glb")
    export_glb(out_path)
    render_preview_png("prop_cargo_container", (5.8, 3.2, 5.4), (0.0, 1.25, 0.0))


# =============================================================================
# MODEL 7: prop_military_humvee.glb (4.60m L x 2.20m W x 2.10m H, y=0, +Z fwd)
# =============================================================================

def _add_knobby_offroad_wheel(
    bm_rubber: bmesh.types.BMesh,
    bm_rim: bmesh.types.BMesh,
    bm_hub: bmesh.types.BMesh,
    center_t3: tuple[float, float, float],
    radius: float = 0.43,
    width: float = 0.32,
    axis: str = "X",
    lugs: int = 14,
):
    """Build a realistic military off-road wheel with flush tangent tread lugs, recessed beadlock rim dish & lug hub."""
    cx, cy, cz = center_t3
    # Slightly narrower outer sidewall + slightly wider tread crown for authentic military tire profile
    tire_r = radius - 0.016
    bm_add_cyl_t3(bm_rubber, center_t3, tire_r - 0.014, tire_r - 0.014, width * 0.94, segments=16, axis=axis)
    bm_add_cyl_t3(bm_rubber, center_t3, tire_r, tire_r, width * 0.80, segments=16, axis=axis)

    # Flush tangent knobby Mud-Terrain tread lugs (radial height 0.016m -> exact outer radius = `radius`!)
    for i in range(lugs):
        ang = (i / lugs) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        r_lug = tire_r + 0.006
        if axis == "X":
            # In Blender (by=-lz, bz=ly): point at (0, -cos a, sin a); rotating by (-a, 0, 0) aligns +Z along tangent!
            ly = cy + sa * r_lug
            lz = cz + ca * r_lug
            x_off = (0.042 if i % 2 == 0 else -0.042)
            bm_add_box_t3(
                bm_rubber,
                (cx + x_off, ly, lz),
                (width * 0.54, 0.094, 0.022),
                rot_euler_b=(-ang, 0.0, 0.0),
            )
        else:
            # Rear spare tire facing Z axis -> circle in XY plane
            lx = cx + ca * r_lug
            ly = cy + sa * r_lug
            bm_add_box_t3(
                bm_rubber,
                (lx, ly, cz),
                (0.022, 0.090, width * 0.66),
                rot_euler_b=(0.0, 0.0, ang),
            )

    # Clearly visible recessed heavy steel military beadlock rim + outer lip + central 8-lug hub!
    if axis == "X":
        side = 1.0 if cx >= 0 else -1.0
        bm_add_cyl_t3(bm_rim, (cx + side * 0.025, cy, cz), radius * 0.56, radius * 0.56, width * 0.94, segments=14, axis="X")
        bm_add_cyl_t3(bm_hub, (cx + side * (width * 0.45), cy, cz), radius * 0.59, radius * 0.57, 0.036, segments=14, axis="X")
        bm_add_cyl_t3(bm_rim, (cx + side * (width * 0.465), cy, cz), radius * 0.45, radius * 0.42, 0.028, segments=12, axis="X")
        bm_add_cyl_t3(bm_hub, (cx + side * (width * 0.475), cy, cz), radius * 0.22, radius * 0.18, 0.068, segments=10, axis="X")
        bx = cx + side * (width * 0.48)
        for b in range(6):
            ba = (b / 6.0) * math.tau
            bm_add_cyl_t3(bm_hub, (bx, cy + math.sin(ba) * radius * 0.34, cz + math.cos(ba) * radius * 0.34), 0.020, 0.020, 0.032, segments=6, axis="X")
    else:
        bm_add_cyl_t3(bm_rim, (cx, cy, cz - 0.02), radius * 0.56, radius * 0.56, width * 0.95, segments=14, axis="Z")
        bm_add_cyl_t3(bm_hub, (cx, cy, cz - width * 0.46), radius * 0.24, radius * 0.20, 0.07, segments=10, axis="Z")


def build_prop_military_humvee():
    """Realistic Weathered Armored 4x4 Tactical MRAP / Humvee (4.60m L x 2.20m W x 2.10m H, y=0)."""
    reset_scene()
    mats = build_canonical_materials({
        # Desaturated Delta Force Zero Dam olive-drab / dusty military matte armor
        "mat_metal_primary": {"color": "#555B4B", "metallic": 0.28, "roughness": 0.64},
        "mat_metal_dark": {"color": "#262B31", "metallic": 0.72, "roughness": 0.46},
        "mat_polymer": {"color": "#181B1F", "metallic": 0.04, "roughness": 0.90},
        "mat_accent": {"color": "#7B6C4E", "metallic": 0.32, "roughness": 0.58},
        "mat_glass": {"color": "#24373A", "metallic": 0.12, "roughness": 0.08, "alpha": 0.52},
        "mat_emissive": {"color": "#D4A45A", "metallic": 0.15, "roughness": 0.25, "emission": "#D4A45A", "emission_strength": 1.4},
    })

    bm_armor = bmesh.new()
    bm_dark = bmesh.new()
    bm_rubber = bmesh.new()
    bm_accent = bmesh.new()
    bm_glass = bmesh.new()
    bm_glow = bmesh.new()

    # 1. Heavy Steel Ladder Chassis, Solid Axles, Differential Pumpkins & Underbody Skid Plate
    for sx in (-0.54, 0.54):
        bm_add_box_t3(bm_dark, (sx, 0.48, 0.0), (0.14, 0.16, 4.10))
    bm_add_box_t3(bm_dark, (0.0, 0.42, 1.55), (1.12, 0.08, 0.78), rot_euler_b=(math.radians(14.0), 0.0, 0.0))
    for az in (-1.42, 1.44):
        bm_add_cyl_t3(bm_dark, (0.0, 0.44, az), 0.075, 0.075, 1.82, segments=10, axis="X")
        bm_add_cyl_t3(bm_dark, (0.0, 0.44, az), 0.14, 0.14, 0.26, segments=10, axis="Z")
        for sx in (-0.70, 0.70):
            bm_add_cyl_t3(bm_dark, (sx, 0.62, az), 0.055, 0.055, 0.36, segments=8, axis="Y")

    # 2. Lower Armored Tub & Sloped Ballistic Hood (z = -1.96 to +2.02, y = 0.56 to 1.24)
    lower_hull_pts = [
        (-1.96, 0.56),
        (2.04, 0.58),
        (2.08, 0.92),
        (1.94, 1.14),
        (0.76, 1.26),
        (-1.96, 1.24),
    ]
    bm_add_extruded_profile_x(bm_armor, lower_hull_pts, -0.96, 0.96)

    hood_bulge_pts = [
        (0.76, 1.25), (1.92, 1.13), (1.88, 1.20), (0.80, 1.32),
    ]
    bm_add_extruded_profile_x(bm_armor, hood_bulge_pts, -0.58, 0.58)
    for iz in (1.12, 1.24, 1.36, 1.48):
        bm_add_box_t3(bm_dark, (0.0, 1.26 - (iz - 1.12) * 0.09, iz), (0.84, 0.03, 0.055))
    bm_add_box_t3(bm_dark, (0.0, 0.94, 2.06), (1.28, 0.34, 0.06))
    for gx in (-0.48, -0.32, -0.16, 0.0, 0.16, 0.32, 0.48):
        bm_add_box_t3(bm_armor, (gx, 0.94, 2.08), (0.055, 0.32, 0.04))

    for sx in (-1.02, 1.02):
        bm_add_box_t3(bm_dark, (sx * 0.96, 0.50, 0.0), (0.14, 0.07, 1.72))
        for wz in (-1.42, 1.44):
            bm_add_box_t3(bm_dark, (sx, 0.98, wz), (0.14, 0.08, 0.86))
            bm_add_box_t3(bm_dark, (sx, 0.80, wz - 0.45), (0.14, 0.36, 0.075), rot_euler_b=(math.radians(-22.0), 0.0, 0.0))
            bm_add_box_t3(bm_dark, (sx, 0.80, wz + 0.45), (0.14, 0.36, 0.075), rot_euler_b=(math.radians(22.0), 0.0, 0.0))

    # 3. Armored Cab Superstructure + Slant-Back Fastback Cargo Hatch (y = 1.22 to 1.74)
    cab_pts = [
        (-1.92, 1.22),
        (0.76, 1.22),
        (0.56, 1.74),
        (-0.88, 1.74),
        (-1.86, 1.28),
    ]
    bm_add_extruded_profile_x(bm_armor, cab_pts, -0.92, 0.92)

    for sz in (-1.14, -1.34, -1.54):
        ly = 1.62 - (-1.14 - sz) * 0.48
        bm_add_box_t3(bm_dark, (0.0, ly, sz), (1.16, 0.045, 0.08), rot_euler_b=(math.radians(26.0), 0.0, 0.0))
    for sx in (-0.82, 0.82):
        bm_add_box_t3(bm_dark, (sx, 1.78, -0.18), (0.04, 0.06, 1.28))

    for wx in (-0.40, 0.40):
        bm_add_box_t3(bm_dark, (wx, 1.49, 0.67), (0.72, 0.40, 0.05), rot_euler_b=(math.radians(-21.0), 0.0, 0.0))
        bm_add_box_t3(bm_glass, (wx, 1.49, 0.688), (0.64, 0.32, 0.025), rot_euler_b=(math.radians(-21.0), 0.0, 0.0))
    for sx_sign in (-1.0, 1.0):
        dx = sx_sign * 0.935
        for wz in (0.14, -0.58):
            bm_add_box_t3(bm_dark, (dx, 1.47, wz), (0.045, 0.36, 0.56))
            bm_add_box_t3(bm_glass, (dx + sx_sign * 0.012, 1.47, wz), (0.025, 0.28, 0.48))
            bm_add_box_t3(bm_dark, (dx + sx_sign * 0.02, 1.08, wz - 0.18), (0.035, 0.09, 0.14))
            for hy in (0.82, 1.14):
                bm_add_box_t3(bm_dark, (dx + sx_sign * 0.025, hy, wz + 0.28), (0.04, 0.06, 0.07))
        bm_add_box_t3(bm_dark, (sx_sign * 1.02, 1.38, 0.66), (0.16, 0.035, 0.035))
        bm_add_box_t3(bm_dark, (sx_sign * 1.08, 1.44, 0.65), (0.05, 0.24, 0.13))

    bm_add_cyl_t3(bm_dark, (0.98, 1.46, 0.68), 0.048, 0.048, 0.66, segments=10, axis="Y", rot_euler_b=(math.radians(-18.0), 0.0, 0.0))
    bm_add_box_t3(bm_dark, (0.98, 1.80, 0.56), (0.11, 0.12, 0.16))

    # 4. Heavy Tubular Steel Front Brush Guard / Bullbar + Front/Rear Bumpers + Winch + Tow Shackles
    bm_add_box_t3(bm_dark, (0.0, 0.64, 2.16), (1.96, 0.22, 0.20))
    bm_add_cyl_t3(bm_dark, (0.0, 0.68, 2.22), 0.09, 0.09, 0.36, segments=10, axis="X")
    for sx in (-0.54, 0.54):
        bm_add_box_t3(bm_dark, (sx, 0.94, 2.23), (0.075, 0.62, 0.09))
        bm_add_box_t3(bm_accent, (sx, 0.62, 2.28), (0.09, 0.11, 0.09))
    for by in (0.82, 1.02, 1.18):
        bm_add_cyl_t3(bm_dark, (0.0, by, 2.25), 0.028, 0.028, 1.78, segments=8, axis="X")
    for sx in (-0.88, 0.88):
        bm_add_cyl_t3(bm_dark, (sx, 0.99, 2.18), 0.026, 0.026, 0.42, segments=8, axis="Y")
    for hx in (-0.74, 0.74):
        bm_add_cyl_t3(bm_dark, (hx, 0.96, 2.04), 0.11, 0.11, 0.08, segments=12, axis="Z")
        bm_add_cyl_t3(bm_glow, (hx, 0.96, 2.06), 0.082, 0.082, 0.03, segments=12, axis="Z")
        bm_add_cyl_t3(bm_glass, (hx, 0.96, 2.08), 0.095, 0.095, 0.02, segments=12, axis="Z")

    bm_add_box_t3(bm_dark, (0.0, 0.62, -2.06), (1.96, 0.22, 0.18))
    for rx in (-0.78, 0.78):
        bm_add_box_t3(bm_dark, (rx, 0.92, -1.98), (0.20, 0.12, 0.06))
        bm_add_box_t3(bm_glow, (rx, 0.92, -2.01), (0.14, 0.07, 0.03))

    # 5. Roof Gunner Turret Ring + Angled 3-Panel Ballistic Gun Shield (top y = 2.10m!)
    turret_z = -0.22
    bm_add_cyl_t3(bm_dark, (0.0, 1.78, turret_z), 0.56, 0.54, 0.10, segments=14, axis="Y")
    bm_add_cyl_t3(bm_armor, (0.0, 1.83, turret_z), 0.48, 0.46, 0.06, segments=14, axis="Y")
    bm_add_box_t3(bm_armor, (0.0, 1.98, turret_z + 0.44), (0.56, 0.26, 0.045), rot_euler_b=(math.radians(-14.0), 0.0, 0.0))
    bm_add_box_t3(bm_glass, (0.0, 2.02, turret_z + 0.45), (0.24, 0.09, 0.055), rot_euler_b=(math.radians(-14.0), 0.0, 0.0))
    for side in (-1.0, 1.0):
        bm_add_box_t3(
            bm_armor,
            (side * 0.40, 1.97, turret_z + 0.28),
            (0.045, 0.26, 0.38),
            rot_euler_b=(0.0, 0.0, side * math.radians(34.0)),
        )
    bm_add_cyl_t3(bm_dark, (0.0, 1.96, turret_z + 0.24), 0.035, 0.042, 0.28, segments=8, axis="Y")
    bm_add_box_t3(bm_accent, (-0.18, 1.96, turret_z + 0.22), (0.16, 0.14, 0.26))

    # 6. Rear-Mounted Full-Size Spare Tire + Dual Military Jerry Cans + Tactical Antenna Whip
    bm_add_box_t3(bm_dark, (0.28, 0.94, -2.06), (0.12, 0.52, 0.14))
    _add_knobby_offroad_wheel(bm_rubber, bm_dark, bm_accent, (0.28, 1.04, -2.14), radius=0.38, width=0.26, axis="Z", lugs=12)

    for idx, jx in enumerate((-0.42, -0.64)):
        bm_add_box_t3(bm_accent, (jx, 0.96, -2.10), (0.17, 0.46, 0.32))
        bm_add_box_t3(bm_dark, (jx, 1.21, -2.04), (0.07, 0.06, 0.18))
        bm_add_box_t3(bm_dark, (jx, 0.96, -2.26), (0.18, 0.05, 0.02))
        if idx == 0:
            bm_add_box_t3(bm_dark, (-0.53, 0.72, -2.10), (0.48, 0.05, 0.36))

    bm_add_cyl_t3(bm_dark, (-0.86, 1.66, -1.86), 0.014, 0.006, 0.88, segments=6, axis="Y", rot_euler_b=(math.radians(8.0), 0.0, 0.0))

    # 7. Four Full-Size Deep-Tread Knobby Off-Road Wheels (resting FLUSH at exact y = 0.000!)
    wheel_r = 0.435
    for sx in (-0.91, 0.91):
        for wz in (-1.42, 1.44):
            _add_knobby_offroad_wheel(bm_rubber, bm_dark, bm_accent, (sx, wheel_r, wz), radius=wheel_r, width=0.32, axis="X", lugs=14)

    # Shift all parts slightly if any tread corner dips < 0.0 so minY == 0.000 EXACT!
    min_bz = min((v.co.z for v in bm_rubber.verts), default=0.0)
    if min_bz < 0.0:
        lift = -min_bz
        for bm_part in (bm_armor, bm_dark, bm_rubber, bm_accent, bm_glass, bm_glow):
            bmesh.ops.translate(bm_part, verts=bm_part.verts, vec=(0.0, 0.0, lift))

    # Materialize cleanly with crisp 1-seg armor chamfers & lean mobile-friendly tri count (~240 KB!)
    finalize_mesh_obj("mesh_humvee_armor", bm_armor, mats["mat_metal_primary"], bevel_width=0.010, bevel_segments=1, auto_smooth_deg=36.0, uv_scale=0.50)
    finalize_mesh_obj("mesh_humvee_steel", bm_dark, mats["mat_metal_dark"], bevel_width=0.0, auto_smooth_deg=38.0, uv_scale=0.75)
    finalize_mesh_obj("mesh_humvee_tires", bm_rubber, mats["mat_polymer"], auto_smooth_deg=48.0, uv_scale=1.2)
    finalize_mesh_obj("mesh_humvee_gear", bm_accent, mats["mat_accent"], bevel_width=0.0, auto_smooth_deg=35.0, uv_scale=1.0)
    finalize_mesh_obj("mesh_humvee_glass", bm_glass, mats["mat_glass"], auto_smooth_deg=30.0, uv_scale=1.0)
    finalize_mesh_obj("mesh_humvee_lamps", bm_glow, mats["mat_emissive"], auto_smooth_deg=45.0, uv_scale=1.0)

    out_path = os.path.join(PROPS_DIR, "prop_military_humvee.glb")
    export_glb(out_path)
    render_preview_png("prop_military_humvee", (4.6, 2.4, 4.4), (0.0, 0.95, 0.0))


# =============================================================================
# MODEL 8: prop_hesco_bunker.glb (3.60m W x 1.45m H x 1.20m D, y=0)
# =============================================================================

def build_prop_hesco_bunker():
    """Realistic Military Hesco Bastion Earthwork Fortification (3.60m W x 1.45m H x 1.20m D, y=0)."""
    reset_scene()
    mats = build_canonical_materials({
        "mat_fabric_skin": {"color": "#7E725C", "metallic": 0.0, "roughness": 0.96},   # matte dusty Hesco geotextile + burlap
        "mat_polymer": {"color": "#4E473D", "metallic": 0.0, "roughness": 0.96},       # packed rocky earth-gravel fill
        "mat_metal_dark": {"color": "#353B42", "metallic": 0.78, "roughness": 0.48},   # galvanized gabion mesh & steel pickets
        "mat_metal_primary": {"color": "#58616B", "metallic": 0.84, "roughness": 0.38},  # razor-wire concertina hoops
        "mat_accent": {"color": "#8C7B5A", "metallic": 0.15, "roughness": 0.82},       # tie straps / stencil tag
    })

    bm_fabric = bmesh.new()
    bm_earth = bmesh.new()
    bm_cage = bmesh.new()
    bm_wire = bmesh.new()
    bm_accent = bmesh.new()

    cell_centers_x = (-1.18, 0.0, 1.18)
    cell_w, cell_h, cell_d = 1.14, 1.04, 1.10

    # 1. Three Linked Earth-Bulging Hesco Bastion Geotextile Cells
    for idx, cx in enumerate(cell_centers_x):
        sub_cell = bmesh.new()
        bmesh.ops.create_cube(sub_cell, size=1.0)
        bmesh.ops.subdivide_edges(sub_cell, edges=list(sub_cell.edges), cuts=3, use_grid_fill=True)
        for v in sub_cell.verts:
            ux, uy, uz = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0  # [-1..1]
            height_t = (uz + 1.0) * 0.5  # 0 at ground, 1 at top
            bulge = math.sin(height_t * math.pi) * 0.045
            wrinkle = 0.012 * math.sin(ux * 6.0 + uz * 8.0 + idx * 1.9) * math.cos(uy * 5.0)
            px = cx + ux * (cell_w * 0.5) * (1.0 + bulge * 0.65)
            py = height_t * cell_h + (0.018 * math.sin(ux * 3.0 + idx) if height_t > 0.9 else 0.0)
            pz = uy * (cell_d * 0.5) * (1.0 + bulge) + wrinkle
            v.co = Vector(t2b(px, py, pz))
        tmp_m = bpy.data.meshes.new("_tmp_hesco")
        sub_cell.to_mesh(tmp_m)
        sub_cell.free()
        bm_fabric.from_mesh(tmp_m)
        bpy.data.meshes.remove(tmp_m)

        # Packed Uneven Rocky Gravel-Earth Fill Mound inside the open top of each Hesco cell
        sub_fill = bmesh.new()
        bmesh.ops.create_icosphere(sub_fill, subdivisions=2, radius=1.0)
        for v in sub_fill.verts:
            ux, uy, uz = v.co.x, v.co.y, v.co.z
            crag = 0.045 * math.sin(ux * 7.5 + uy * 6.0 + idx * 2.4) + 0.03 * math.cos(ux * 11.0 - uy * 9.0)
            px = cx + ux * (cell_w * 0.46)
            py = cell_h - 0.04 + (max(0.0, uz) * 0.14 + crag * max(0.0, uz))
            pz = uy * (cell_d * 0.46)
            v.co = Vector(t2b(px, py, pz))
        tmp_f = bpy.data.meshes.new("_tmp_fill")
        sub_fill.to_mesh(tmp_f)
        sub_fill.free()
        bm_earth.from_mesh(tmp_f)
        bpy.data.meshes.remove(tmp_f)

        for r_i in range(4):
            ang = r_i * 1.55 + idx * 1.1
            rx = cx + math.cos(ang) * 0.30
            rz = math.sin(ang) * 0.28
            bm_add_box_t3(bm_earth, (rx, cell_h + 0.05, rz), (0.14, 0.07, 0.12), rot_euler_b=(0.3 * r_i, 0.4 * idx, ang))

    # 2. Welded Galvanized Steel Wire-Mesh Gabion Cage Wrapping All 3 Cells
    wire_r = 0.009
    hx_all = 1.78
    hz_all = 0.585
    for hy in (0.03, 0.28, 0.54, 0.79, 1.03):
        for sz in (-hz_all, hz_all):
            bm_add_cyl_t3(bm_cage, (0.0, hy, sz), wire_r, wire_r, hx_all * 2.0, segments=5, axis="X")
        for sx in (-hx_all, -0.59, 0.59, hx_all):
            bm_add_cyl_t3(bm_cage, (sx, hy, 0.0), wire_r, wire_r, hz_all * 2.0, segments=5, axis="Z")
    for vx in (-1.78, -1.48, -1.18, -0.88, -0.59, -0.29, 0.0, 0.29, 0.59, 0.88, 1.18, 1.48, 1.78):
        is_joint = abs(abs(vx) - 0.59) < 0.02 or abs(abs(vx) - 1.78) < 0.02
        vr = 0.015 if is_joint else wire_r
        for sz in (-hz_all, hz_all):
            bm_add_cyl_t3(bm_cage, (vx, 0.53, sz), vr, vr, 1.04, segments=5, axis="Y")
    for vz in (-0.30, 0.0, 0.30):
        for sx in (-hx_all, hx_all):
            bm_add_cyl_t3(bm_cage, (sx, 0.53, vz), wire_r, wire_r, 1.04, segments=5, axis="Y")

    for cx in cell_centers_x:
        bm_add_box_t3(bm_accent, (cx, 0.68, hz_all - 0.01), (0.34, 0.14, 0.012))

    # 3. Staggered Overlapping Realistic Creased Tactical Sandbags Crowning Bastion Crest
    crest_bags = [
        (-1.38, 1.08, -0.18, 0.58, 0.18, 0.36, 0.04, 0.08, 1.2),
        (-0.82, 1.09, -0.15, 0.58, 0.19, 0.36, -0.03, -0.06, 2.5),
        (-0.26, 1.08, -0.20, 0.58, 0.18, 0.35, 0.03, 0.05, 3.8),
        (0.30, 1.09, -0.16, 0.58, 0.19, 0.36, -0.04, -0.08, 5.1),
        (0.86, 1.08, -0.19, 0.58, 0.18, 0.35, 0.02, 0.07, 6.4),
        (1.40, 1.08, -0.16, 0.56, 0.18, 0.35, -0.03, -0.05, 7.7),
        (-1.10, 1.21, -0.18, 0.58, 0.17, 0.34, 0.03, -0.07, 9.0),
        (0.02, 1.20, -0.22, 0.56, 0.16, 0.33, -0.02, 0.06, 10.3),
        (1.12, 1.21, -0.18, 0.58, 0.17, 0.34, 0.04, 0.08, 11.6),
    ]
    for (bx, by, bz, bw, bh, bd, roll, yaw, seed) in crest_bags:
        bm_add_sculpted_sandbag(bm_fabric, (bx, by, bz), (bw, bh, bd), (roll, 0.0, yaw), seed=seed, subdivs=2)

    # 4. Angled Steel Pickets + Coiled Concertina Razor-Wire Hoops along Front Bastion Rim (top y = 1.45m!)
    for px in (-1.62, -0.54, 0.54, 1.62):
        bm_add_box_t3(
            bm_cage,
            (px, 1.18, 0.44),
            (0.038, 0.52, 0.038),
            rot_euler_b=(math.radians(16.0), 0.0, 0.0),
        )

    num_coils = 8
    coil_r = 0.205
    coil_y = 1.245
    coil_z = 0.36
    coil_segs = 12
    tube_r = 0.0085
    for c_i in range(num_coils):
        cx = -1.52 + (c_i / (num_coils - 1)) * 3.04
        tilt_y = math.radians(24.0 if c_i % 2 == 0 else -20.0)
        tilt_x = math.radians(10.0)
        ring_pts = []
        for s in range(coil_segs):
            a = (s / coil_segs) * math.tau
            p_local = Vector((0.0, math.sin(a) * coil_r, math.cos(a) * coil_r))
            p_rot = Euler((tilt_x, tilt_y, 0.0), "XYZ").to_matrix() @ p_local
            ring_pts.append((cx + p_rot.x, coil_y + p_rot.y, coil_z + p_rot.z))
        for s in range(coil_segs):
            p0 = ring_pts[s]
            p1 = ring_pts[(s + 1) % coil_segs]
            v0 = Vector(t2b(*p0))
            v1 = Vector(t2b(*p1))
            seg_vec = v1 - v0
            seg_len = seg_vec.length
            if seg_len < 1e-4:
                continue
            mid = (v0 + v1) * 0.5
            quat = seg_vec.normalized().to_track_quat("Z", "Y")
            mat = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
            bmesh.ops.create_cone(bm_wire, cap_ends=False, segments=4, radius1=tube_r, radius2=tube_r, depth=seg_len, matrix=mat)
            if s % 3 == 0:
                bmesh.ops.create_cube(
                    bm_wire,
                    size=1.0,
                    matrix=Matrix.Translation(mid) @ quat.to_matrix().to_4x4() @ Matrix.Diagonal((0.030, 0.007, 0.020, 1.0)),
                )

    finalize_mesh_obj("mesh_hesco_fabric", bm_fabric, mats["mat_fabric_skin"], auto_smooth_deg=60.0, uv_scale=1.6)
    finalize_mesh_obj("mesh_hesco_earth", bm_earth, mats["mat_polymer"], auto_smooth_deg=48.0, uv_scale=1.4)
    finalize_mesh_obj("mesh_hesco_cage", bm_cage, mats["mat_metal_dark"], auto_smooth_deg=35.0, uv_scale=1.0)
    finalize_mesh_obj("mesh_hesco_concertina", bm_wire, mats["mat_metal_primary"], auto_smooth_deg=40.0, uv_scale=1.5)
    finalize_mesh_obj("mesh_hesco_tags", bm_accent, mats["mat_accent"], auto_smooth_deg=35.0, uv_scale=1.0)

    out_path = os.path.join(PROPS_DIR, "prop_hesco_bunker.glb")
    export_glb(out_path)
    render_preview_png("prop_hesco_bunker", (3.6, 1.9, 3.3), (0.0, 0.72, 0.0))


# =============================================================================
# MAIN ENTRYPOINT
# =============================================================================

if __name__ == "__main__":
    props_only = "--props-only" in sys.argv
    if props_only:
        print("=== Re-building v17 Battlefield Props (5 .glb assets) ===")
        build_prop_supply_crate()
        build_prop_jersey_barrier()
        build_prop_cargo_container()
        build_prop_military_humvee()
        build_prop_hesco_bunker()
        print("=== ALL 5 BATTLEFIELD PROP .GLB ASSETS BUILT & PREVIEWED SUCCESSFULLY ===")
    else:
        print("=== Building Group C: 3 Realistic Tactical Vehicles + 5 Battlefield Props ===")
        build_veh_mbt_tank()
        build_veh_attack_gunship()
        build_veh_stealth_uav()
        build_prop_supply_crate()
        build_prop_jersey_barrier()
        build_prop_cargo_container()
        build_prop_military_humvee()
        build_prop_hesco_bunker()
        print("=== ALL 8 GROUP-C .GLB ASSETS BUILT & PREVIEWED SUCCESSFULLY ===")
