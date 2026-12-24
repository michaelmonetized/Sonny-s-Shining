"""
3D theatrical noir stage environments & dramatic spotlighting (v2) for Sonny's Shining.

Key improvements from Bertie vertical-slice QA:
- Deep moody noir world ambient + rich darkened floor so characters pop like a 1930s gangster thriller!
- Focused overhead warm spotlight + crisp crimson rim light + diffuse-only cool fill (ZERO giant flat
  pink rectangle area-light reflections on the wet floor blood pool!).
- Clean grounded venue hero props that complement (never clash with) the painted arena cyclorama!
"""

from __future__ import annotations

import math
import os
import bmesh
import bpy
from materials import (
    hex_to_linear,
    make_backdrop_material,
    make_emissive_material,
    make_floor_material,
    make_toon_material,
)
from mesh_utils import create_empty, create_loft_mesh, create_rubber_hose_tube, create_sculpted_sphere, link_obj, set_smooth


def _create_curved_cyclorama(name: str, mat: bpy.types.Material, radius: float = 10.5, height: float = 7.6) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    segs = 36
    arc = math.radians(150.0)
    z_bot = -0.2
    z_top = height

    bot_verts = []
    top_verts = []
    for i in range(segs + 1):
        t = i / segs
        ang = (t - 0.5) * arc
        x = math.sin(ang) * radius
        y = math.cos(ang) * radius - 3.6
        bot_verts.append(bm.verts.new((x, y, z_bot)))
        top_verts.append(bm.verts.new((x, y, z_top)))

    for i in range(segs):
        f = bm.faces.new((bot_verts[i], bot_verts[i + 1], top_verts[i + 1], top_verts[i]))
        u0 = i / segs
        u1 = (i + 1) / segs
        for loop, uv in zip(f.loops, [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)]):
            loop[uv_layer].uv = uv

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    set_smooth(obj)
    obj.visible_shadow = False
    return link_obj(obj)


def _create_floor(tex_path: str, repeat: float = 5.5, roughness: float = 0.22) -> bpy.types.Object:
    mesh = bpy.data.meshes.new("Stage_Floor")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    s = 12.0
    v0 = bm.verts.new((-s, -s, 0.0))
    v1 = bm.verts.new((s, -s, 0.0))
    v2 = bm.verts.new((s, s, 0.0))
    v3 = bm.verts.new((-s, s, 0.0))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Stage_Floor", mesh)
    obj.data.materials.append(make_floor_material("Mat_StageFloor", tex_path, repeat=repeat, roughness=roughness))
    return link_obj(obj)


def _create_box_prop(name: str, size: tuple[float, float, float], loc, mat, rot=(0, 0, 0), parent=None) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(size) * 0.06, segments=2, affect="EDGES")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    set_smooth(obj)
    return link_obj(obj, parent=parent)


def build_stage(
    boss_id: str,
    backdrop_abs_path: str,
    tex_dir: str,
    rim_hex: str,
    fog_hex: str,
) -> dict[str, bpy.types.Object]:
    stage_root = create_empty(f"Stage_{boss_id}")
    rim_rgb = hex_to_linear(rim_hex)[:3]

    if boss_id in ("bertie", "bessie"):
        floor_tex = os.path.join(tex_dir, "floor_checker.png")
        floor_rough = 0.20
        repeat = 6.5
    elif boss_id in ("harry", "kewpie"):
        floor_tex = os.path.join(tex_dir, "floor_metal.png")
        floor_rough = 0.26
        repeat = 5.0
    else:
        floor_tex = os.path.join(tex_dir, "floor_wood.png")
        floor_rough = 0.28
        repeat = 5.5

    _create_floor(floor_tex, repeat=repeat, roughness=floor_rough)

    # Atmospheric moody painted arena cyclorama (rich & visible without washing out hero silhouettes)
    bg_mat = make_backdrop_material(f"Mat_Backdrop_{boss_id}", backdrop_abs_path, brightness=0.30)
    _create_curved_cyclorama(f"Cyclorama_{boss_id}", bg_mat)

    # Clean, grounded venue hero props (never cluttering or duplicating painted background furniture!)
    mat_steel = make_toon_material("Stage_Steel", "#46505a", roughness=0.28, metallic=0.86, cel_blend=0.22, rim_tint=rim_rgb)
    mat_brass = make_toon_material("Stage_Brass", "#d4982e", roughness=0.24, metallic=0.85, cel_blend=0.28, rim_tint=rim_rgb)
    mat_copper = make_toon_material("Stage_Copper", "#b45428", roughness=0.25, metallic=0.82, cel_blend=0.28, rim_tint=rim_rgb)
    mat_velvet = make_toon_material("Stage_Velvet", "#5a0e1e", roughness=0.72, rim_tint=rim_rgb)
    mat_crate = make_toon_material("Stage_Crate", "#6a4826", roughness=0.72, rim_tint=rim_rgb)

    if boss_id == "bertie":
        # Riveted speakeasy keg barrel with brass hoops standing neatly behind Bertie's collapse zone
        create_loft_mesh(
            "Prop_SteelBarrel",
            [(0.0, 0.44, 0.44, 0, 0), (0.46, 0.50, 0.50, 0, 0), (0.92, 0.44, 0.44, 0, 0)],
            segments=24, mat=mat_steel, subsurf=0, outline=0.015, loc=(2.15, 1.05, 0.0), parent=stage_root
        )
        for hz in (0.18, 0.74):
            create_loft_mesh(
                f"Prop_BarrelHoop_{hz}",
                [(hz, 0.485, 0.485, 0, 0), (hz + 0.06, 0.485, 0.485, 0, 0)],
                segments=24, mat=mat_brass, subsurf=0, outline=0.008, loc=(2.15, 1.05, 0.0), parent=stage_root
            )

    elif boss_id == "charlie":
        # Massive copper boiling soup pot behind Claude the Crab
        create_loft_mesh(
            "Prop_CopperPot",
            [(0.0, 0.58, 0.58, 0, 0), (0.52, 0.68, 0.68, 0, 0), (0.88, 0.62, 0.62, 0, 0), (0.94, 0.70, 0.70, 0, 0)],
            segments=24, mat=mat_copper, subsurf=0, outline=0.015, loc=(2.25, 0.55, 0.0), parent=stage_root
        )

    elif boss_id == "desi":
        # Rooftop clothesline steel T-posts flanking the fight
        for px in (-2.8, 2.8):
            create_loft_mesh(f"Prop_LinePost_{px}", [(0, 0.055, 0.055, 0, 0), (3.4, 0.045, 0.045, 0, 0)], segments=12, mat=mat_steel, loc=(px, 1.8, 0.0), parent=stage_root)

    elif boss_id == "tippi":
        # Dramatic red velvet cabaret side curtains framing the spotlight
        for cx in (-3.3, 3.3):
            create_loft_mesh(f"Prop_Curtain_{cx}", [(0, 0.68, 0.55, 0, 0), (2.2, 0.52, 0.42, 0, 0), (4.6, 0.65, 0.50, 0, 0)], segments=16, mat=mat_velvet, loc=(cx, 1.95, 0.0), parent=stage_root)

    elif boss_id == "bessie":
        # Glowing neon purple DJ ballroom booth rim in mid-background
        mat_wood = make_toon_material("Stage_DJWood", "#36182c", roughness=0.38, rim_tint=rim_rgb)
        _create_box_prop("Prop_DJBooth", (2.6, 0.85, 1.08), (0.2, 2.45, 0.54), mat_wood, parent=stage_root)
        _create_box_prop("Prop_NeonBar", (2.68, 0.06, 0.06), (0.2, 2.00, 1.06), make_emissive_material("Mat_BallroomNeon", "#d844ff", 3.5), parent=stage_root)

    elif boss_id == "harry":
        # Overhead chop-shop gantry beam & steel tow-chain
        _create_box_prop("Prop_Gantry", (8.0, 0.36, 0.36), (0.0, 0.4, 3.6), mat_steel, parent=stage_root)
        create_rubber_hose_tube("Prop_WinchChain", [(1.55, 0.1, 3.55), (1.45, 0.1, 2.15)], radii=0.04, mat=mat_steel, outline=0.01, parent=stage_root)

    elif boss_id == "ivy":
        # Weathered wooden "IMPORTS" wharf crates & teal lantern glow
        _create_box_prop("Prop_Crate1", (0.98, 0.98, 0.98), (-2.4, 1.85, 0.49), mat_crate, rot=(0, 0, 0.25), parent=stage_root)
        _create_box_prop("Prop_Crate2", (0.92, 0.92, 0.92), (2.5, 1.65, 0.46), mat_crate, rot=(0, 0, -0.32), parent=stage_root)

    elif boss_id == "kewpie":
        # Standing bowling pins flanking Kewpie inside the painted brass yacht engine room
        mat_pin = make_toon_material("Mat_BgPin", "#ede4ce", roughness=0.28, coat_weight=0.5)
        for px, py in ((2.05, 0.85), (2.35, 0.55), (2.25, 1.2)):
            create_loft_mesh(f"Prop_Pin_{px}_{py}", [(0, 0.055, 0.055, 0, 0), (0.17, 0.10, 0.10, 0, 0), (0.36, 0.042, 0.042, 0, 0), (0.46, 0.06, 0.06, 0, 0)], segments=14, mat=mat_pin, loc=(px, py, 0.0), parent=stage_root)

    # --- DARK VELVETY NOIR WORLD AMBIENT ---
    world = bpy.context.scene.world
    if not world:
        world = bpy.data.worlds.new("NoirWorld")
        bpy.context.scene.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes
    wl = world.node_tree.links
    wn.clear()
    w_out = wn.new("ShaderNodeOutputWorld")
    w_bg = wn.new("ShaderNodeBackground")
    fog_lin = hex_to_linear(fog_hex)
    w_bg.inputs["Color"].default_value = (
        max(0.012, fog_lin[0] * 0.65),
        max(0.008, fog_lin[1] * 0.65),
        max(0.015, fog_lin[2] * 0.85),
        1.0,
    )
    w_bg.inputs["Strength"].default_value = 0.18
    wl.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    # --- DRAMATIC 1930s NOIR CINEMA LIGHTING (Sculpted spotlights; ZERO ugly pink area reflections!) ---
    lights: dict[str, bpy.types.Object] = {}

    def add_light(name, ltype, loc, rot, color, energy, size=0.6, spot_deg=48.0, spec=1.0):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.color = color
        ldata.energy = energy
        if hasattr(ldata, "specular_factor"):
            ldata.specular_factor = spec
        if ltype == "SPOT":
            ldata.spot_size = math.radians(spot_deg)
            ldata.spot_blend = 0.52
            ldata.shadow_soft_size = 0.22
        elif ltype == "AREA":
            ldata.size = size
            ldata.shape = "DISK"
        elif ltype == "POINT":
            ldata.shadow_soft_size = 0.25
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        link_obj(lobj)
        lights[name] = lobj
        return lobj

    # 1. Warm Amber Hero Spotlight (tight 46° theatrical pool carving Sonny & Boss out of moody dark floor!)
    add_light("Light_KeySpot", "SPOT", (-0.15, -1.9, 4.4), (0.42, 0.0, 0.0), (1.0, 0.86, 0.66), 920.0, spot_deg=48.0, spec=0.85)
    # 2. Intense Deep-Crimson Rim Spotlight (back-right, razor-sharp red rim on silhouettes & wet blood drops!)
    add_light("Light_CrimsonRim", "SPOT", (2.6, 2.4, 2.9), (1.08, 0.0, 2.38), (1.0, 0.09, 0.10), 780.0, spot_deg=58.0, spec=0.95)
    # 3. Cool Moonlight / Jazz-Club Diffuse Fill (ZERO specular so it NEVER stamps a rectangle on wet blood!)
    add_light("Light_CoolFill", "AREA", (-3.4, -2.6, 2.2), (1.25, 0.0, -0.78), (0.48, 0.66, 1.0), 190.0, size=2.6, spec=0.05)
    # 4. Warm Close-Up Eye Catchlight (diffuse-only so NO glowing orb reflects on the glossy floor blood pool!)
    add_light("Light_FaceFill", "POINT", (-0.1, -2.6, 1.75), (0, 0, 0), (1.0, 0.90, 0.78), 54.0, spec=0.0)
    # 5. Localized Crimson Gore Accent Light (diffuse-only so blood glows richly without floating orb artifacts!)
    add_light("Light_GoreUnder", "POINT", (1.05, 0.35, 1.45), (0, 0, 0), (1.0, 0.06, 0.08), 15.0, spec=0.0)

    return {"stage": stage_root, **lights}
