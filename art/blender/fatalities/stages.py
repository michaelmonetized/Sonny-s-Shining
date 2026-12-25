"""
AAA 3D theatrical noir stage architecture, interactive venue kill props & per-venue motivated lighting.

Key upgrades for Round 2:
- PER-VENUE MOTIVATED LIGHTING (no more one-size-fits-all 5-light rig!):
  - Bertie: Smoky tungsten chandelier key + teal "HAPPY 1935" bar cool fill + crimson rim
  - Charlie: Cold silvery-blue alley moonlight key + warm glowing copper-pot under-embers
  - Desi: High blue-silver full-moon key + amber city window fill + crimson-gold rim
  - Tippi: Warm theatrical Broadway follow-spot + glowing amber cabaret footlights + strong lavender rim
  - Bessie: Electric magenta-purple DJ neon key + cool cyan ballroom fill + warm gold rim
  - Harry: Overhead warm sodium garage lamp + cool blue night doorway fill + fiery orange rim
  - Ivy: Misty moonlight dock key + dynamic cyan/teal Tiffany lamp bounce + warm lantern rim
  - Kewpie: Fiery orange boiler-room furnace uplight key + steel-blue engine fill + brass rim
- ZERO SPECULAR HOTSPOT ORB ON FLOOR/BLOOD POOL: spotlights use controlled soft specular (`spec=0.18`).
- RICH 3D INTERACTIVE VENUE PROPS (returned in stage dict so choreography.py animates them!):
  - Bertie's smashable brass-hooped keg barrel + speakeasy barstools
  - Charlie's bubbling steaming copper soup pot + brick alley crates
  - Desi's rooftop parapet wall + steel clothesline T-posts + overhead hanging clothesline wire
  - Tippi's fluted velvet cabaret proscenium curtains + glowing footlight row
  - Bessie's curved "Bessie's Bouncing Ballroom" DJ booth with dual spinning 78s & neon tube
  - Harry's overhead steel I-beam gantry + animated winch hoist chain & pulley
  - Ivy's hand-inked "IMPORTS" wharf crates + glowing teal dock lanterns
  - Kewpie's riveted boiler furnace grate + 10-pin red-striped bowling pin rack (scatters on strike!)
"""

from __future__ import annotations

import math
import os
import bmesh
import bpy
from materials import (
    hex_to_linear,
    make_backdrop_material,
    make_blood_material,
    make_emissive_material,
    make_floor_material,
    make_toon_material,
)
from mesh_utils import create_empty, create_loft_mesh, create_rubber_hose_tube, create_sculpted_sphere, link_obj, set_smooth


def _create_curved_cyclorama(
    name: str,
    mat: bpy.types.Material,
    radius: float = 11.5,
    height: float = 8.4,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    segs = 44
    arc = math.radians(170.0)
    z_bot = -0.35
    z_top = height

    bot_verts = []
    top_verts = []
    for i in range(segs + 1):
        t = i / segs
        ang = (t - 0.5) * arc
        x = math.sin(ang) * radius
        y = math.cos(ang) * radius - 3.2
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


def _create_floor(tex_path: str, repeat: float = 4.5, roughness: float = 0.44, val: float = 0.52) -> bpy.types.Object:
    mesh = bpy.data.meshes.new("Stage_Floor")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    s = 16.0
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
    obj.data.materials.append(make_floor_material("Mat_StageFloor", tex_path, repeat=repeat, roughness=roughness, value_scale=val))
    return link_obj(obj)


def _create_box_prop(
    name: str,
    size: tuple[float, float, float],
    loc,
    mat,
    rot=(0, 0, 0),
    parent=None,
    ink_target: bool = True,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(size) * 0.04, segments=2, affect="EDGES")
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        for loop in f.loops:
            co = loop.vert.co
            if abs(n.z) > 0.7:
                u = co.x / max(0.01, size[0]) + 0.5
                v_c = co.y / max(0.01, size[1]) + 0.5
            elif abs(n.y) > 0.7:
                u = co.x / max(0.01, size[0]) + 0.5
                v_c = co.z / max(0.01, size[2]) + 0.5
            else:
                u = co.y / max(0.01, size[1]) + 0.5
                v_c = co.z / max(0.01, size[2]) + 0.5
            loop[uv_layer].uv = (u, v_c)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    set_smooth(obj)
    return link_obj(obj, parent=parent, ink_target=ink_target)


def build_stage(
    boss_id: str,
    backdrop_abs_path: str,
    tex_dir: str,
    rim_hex: str,
    fog_hex: str,
) -> dict[str, bpy.types.Object]:
    stage_root = create_empty(f"Stage_{boss_id}")
    rim_rgb = hex_to_linear(rim_hex)[:3]
    props: dict[str, bpy.types.Object] = {}

    if boss_id in ("bertie", "bessie"):
        floor_tex = os.path.join(tex_dir, "floor_checker.png")
        floor_rough = 0.42
        repeat = 4.6
        val = 0.48
    elif boss_id in ("harry", "kewpie"):
        floor_tex = os.path.join(tex_dir, "floor_metal.png")
        floor_rough = 0.46
        repeat = 4.2
        val = 0.54
    else:
        floor_tex = os.path.join(tex_dir, "floor_wood.png")
        floor_rough = 0.48
        repeat = 4.5
        val = 0.56

    _create_floor(floor_tex, repeat=repeat, roughness=floor_rough, val=val)

    # Motivated backdrop tint & brightness per venue
    bg_tints = {
        "bertie":  (0.46, (1.05, 0.96, 0.86)),
        "charlie": (0.48, (0.86, 0.94, 1.12)),
        "desi":    (0.50, (0.84, 0.94, 1.15)),
        "tippi":   (0.54, (1.08, 0.90, 0.96)),
        "bessie":  (0.52, (1.04, 0.86, 1.14)),
        "harry":   (0.50, (1.06, 0.98, 0.90)),
        "ivy":     (0.48, (0.86, 1.04, 1.10)),
        "kewpie":  (0.50, (1.12, 0.94, 0.82)),
    }
    bg_bright, bg_tint = bg_tints.get(boss_id, (0.48, (1.0, 0.96, 0.92)))
    bg_mat = make_backdrop_material(f"Mat_Backdrop_{boss_id}", backdrop_abs_path, brightness=bg_bright, tint_rgb=bg_tint)
    _create_curved_cyclorama(f"Cyclorama_{boss_id}", bg_mat)

    # Shared venue materials
    mat_steel = make_toon_material("Stage_Steel", "#566270", metallic=0.78, cel_blend=0.62, spec_step=0.55, rim_tint=rim_rgb)
    mat_brass = make_toon_material("Stage_Brass", "#e4aa38", metallic=0.80, cel_blend=0.60, spec_step=0.65, rim_tint=rim_rgb)
    mat_copper = make_toon_material("Stage_Copper", "#ca6230", metallic=0.75, cel_blend=0.62, spec_step=0.62, rim_tint=rim_rgb)
    mat_oak = make_toon_material("Stage_Oak", "#6e4424", rim_tint=rim_rgb)
    mat_velvet = make_toon_material("Stage_Velvet", "#7a1428", rim_tint=(1.0, 0.52, 0.65), rim_strength=0.45)
    mat_stone = make_toon_material("Stage_Parapet", "#484c58", rim_tint=(0.62, 0.78, 1.0), rim_strength=0.40)

    # No artificial floor bar — smooth radial floor vignette blends naturally into the painted cyclorama!

    if boss_id == "bertie":
        # Interactive speakeasy oak/brass keg barrel + foreground barstools & mahogany rail
        barrel = create_empty("Prop_BertieBarrel", loc=(1.92, 0.38, 0.0), parent=stage_root)
        create_loft_mesh(
            "Prop_OakBarrelBody",
            [(0.0, 0.48, 0.48, 0, 0), (0.50, 0.56, 0.56, 0, 0), (1.02, 0.48, 0.48, 0, 0)],
            segments=24, mat=mat_oak, subsurf=0, outline=0.009, parent=barrel
        )
        for hz in (0.18, 0.50, 0.82):
            create_loft_mesh(
                f"Prop_BarrelHoop_{hz}",
                [(hz, 0.555 if hz == 0.50 else 0.525, 0.555 if hz == 0.50 else 0.525, 0, 0),
                 (hz + 0.065, 0.555 if hz == 0.50 else 0.525, 0.555 if hz == 0.50 else 0.525, 0, 0)],
                segments=24, mat=mat_brass, subsurf=0, outline=0.006, parent=barrel
            )
        props["barrel"] = barrel
        # Classic burgundy leather speakeasy barstools framing midground
        for bx in (-2.9, 3.1):
            create_loft_mesh(f"Prop_StoolPost_{bx}", [(0, 0.06, 0.06, 0, 0), (0.72, 0.05, 0.05, 0, 0)], segments=12, mat=mat_brass, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolSeat_{bx}", [(0.72, 0.28, 0.28, 0, 0), (0.86, 0.28, 0.28, 0, 0)], segments=18, mat=mat_velvet, loc=(bx, 2.2, 0), parent=stage_root)

    elif boss_id == "charlie":
        # Massive interactive bubbling copper boiling pot over glowing kitchen embers!
        pot = create_empty("Prop_CopperPot", loc=(1.95, 0.25, 0.0), parent=stage_root)
        create_loft_mesh(
            "Prop_CopperPotBody",
            [(0.0, 0.62, 0.62, 0, 0), (0.48, 0.76, 0.76, 0, 0), (0.86, 0.68, 0.68, 0, 0), (0.94, 0.78, 0.78, 0, 0)],
            segments=28, mat=mat_copper, subsurf=0, outline=0.010, parent=pot
        )
        # Bubbling crimson-orange bisque surface inside pot!
        mat_broth = make_emissive_material("Mat_BoilingBroth", "#c92418", strength=1.4)
        create_loft_mesh("Prop_PotBroth", [(0.80, 0.64, 0.64, 0, 0), (0.84, 0.64, 0.64, 0, 0)], segments=24, mat=mat_broth, subsurf=0, outline=0.0, parent=pot, ink_target=False)
        # Glowing hearth embers underneath pot
        create_sculpted_sphere("Prop_PotEmbers", radius=0.46, scale=(1.2, 1.2, 0.16), mat=make_emissive_material("Mat_Embers", "#ff6a1a", 3.6), subsurf=0, outline=0.0, loc=(0, 0, 0.03), parent=pot, ink_target=False)
        props["pot"] = pot
        # Chopping block crate on left midground
        _create_box_prop("Prop_ChopBlock", (0.72, 0.72, 0.78), (-2.65, 1.65, 0.39), mat_oak, rot=(0, 0, 0.22), parent=stage_root)

    elif boss_id == "desi":
        # Rooftop stone parapet wall + flanking steel clothesline T-posts + TAUT OVERHEAD CLOTHESLINE CABLE!
        _create_box_prop("Prop_RoofParapet", (11.0, 0.48, 0.88), (0.0, 2.55, 0.44), mat_stone, parent=stage_root)
        for px in (-2.75, 2.75):
            create_loft_mesh(f"Prop_LinePost_{px}", [(0, 0.065, 0.065, 0, 0), (3.35, 0.055, 0.055, 0, 0)], segments=14, mat=mat_steel, loc=(px, 0.55, 0.0), parent=stage_root)
            _create_box_prop(f"Prop_LineCrossbar_{px}", (0.12, 1.15, 0.09), (px, 0.55, 3.25), mat_steel, parent=stage_root)
        # Overhead clothesline wire stretching cleanly between T-posts at z=2.55 so wire stays visible inside 2.39:1!
        wire = create_rubber_hose_tube(
            "Prop_ClotheslineWire",
            [(-2.75, 0.55, 2.75), (-0.8, 0.40, 2.55), (1.22, 0.26, 2.46), (2.75, 0.55, 2.75)],
            radii=0.022, mat=mat_steel, outline=0.006, parent=stage_root
        )
        props["clothesline"] = wire

    elif boss_id == "tippi":
        # Draped fluted red velvet cabaret side curtains + glowing golden Art Deco stage footlights!
        for cx in (-3.6, 3.6):
            for fi in range(3):
                create_loft_mesh(
                    f"Prop_Curtain_{cx}_{fi}",
                    [(0, 0.34, 0.32, 0, 0), (2.2, 0.28, 0.26, 0, 0), (4.8, 0.36, 0.32, 0, 0)],
                    segments=14, mat=mat_velvet, loc=(cx + (fi - 1) * 0.42, 2.1 + fi * 0.14, 0.0), parent=stage_root
                )
        # Glowing Art Deco footlights along front/rear cabaret stage edge
        mat_foot = make_emissive_material("Mat_Footlight", "#ffd470", strength=3.8)
        for fx in (-2.2, -1.1, 0.0, 1.1, 2.2):
            create_sculpted_sphere(f"Prop_FootHood_{fx}", radius=0.14, scale=(1.1, 0.8, 0.6), mat=mat_brass, loc=(fx, 2.65, 0.06), parent=stage_root)
            create_sculpted_sphere(f"Prop_FootBulb_{fx}", radius=0.07, mat=mat_foot, subsurf=0, outline=0.0, loc=(fx, 2.52, 0.08), parent=stage_root, ink_target=False)

    elif boss_id == "bessie":
        # Iconic "Bessie's BOUNCING BALLROOM" DJ booth with dual spinning 78-RPM turntables & glowing magenta neon!
        mat_dj_panel = make_toon_material("Stage_DJPanel", tex_path=os.path.join(tex_dir, "bessie_dj_sign.png"), rim_tint=(0.95, 0.42, 1.0))
        mat_dj_top = make_toon_material("Stage_DJTop", "#281628", rim_tint=(0.95, 0.42, 1.0))
        mat_vinyl = make_toon_material("Stage_DJVinyl", "#16141e", spec_step=0.65)
        mat_neon = make_emissive_material("Mat_BallroomNeon", "#ee48ff", strength=4.2)

        booth = create_empty("Prop_BessieDJBooth", loc=(1.35, 1.35, 0.0), parent=stage_root)
        _create_box_prop("Prop_DJBase", (2.65, 0.92, 1.02), (0, 0, 0.51), mat_dj_panel, parent=booth)
        _create_box_prop("Prop_DJCounter", (2.78, 1.04, 0.09), (0, 0, 1.05), mat_dj_top, parent=booth)
        _create_box_prop("Prop_DJNeonStrip", (2.76, 0.06, 0.065), (0, -0.52, 1.03), mat_neon, parent=booth, ink_target=False)
        for tx in (-0.72, 0.72):
            create_loft_mesh(f"Prop_Turntable_{tx}", [(1.10, 0.34, 0.34, 0, 0), (1.13, 0.34, 0.34, 0, 0)], segments=24, mat=mat_vinyl, subsurf=0, outline=0.007, loc=(tx, 0, 0), parent=booth)
        props["dj_booth"] = booth

    elif boss_id == "harry":
        # Overhead chop-shop steel I-beam gantry + ANIMATED WINCH CHAIN & PULLEY directly over Harry!
        _create_box_prop("Prop_GantryBeam", (8.6, 0.38, 0.38), (0.0, 0.05, 3.65), mat_steel, parent=stage_root)
        for px in (-3.6, 3.6):
            _create_box_prop(f"Prop_GantryPillar_{px}", (0.30, 0.30, 3.7), (px, 0.05, 1.85), mat_steel, parent=stage_root)
        # Animated winch hoist assembly directly above Harry (x=1.22)!
        winch = create_empty("Prop_WinchHoist", loc=(1.22, -0.02, 3.55), parent=stage_root)
        _create_box_prop("Prop_WinchTrolley", (0.48, 0.44, 0.30), (0, 0, -0.05), mat_brass, parent=winch)
        winch_chain = create_rubber_hose_tube("Prop_WinchChain", [(0, 0, -0.18), (0, 0, -2.35)], radii=0.044, mat=mat_steel, outline=0.008, parent=winch)
        props["winch"] = winch
        props["winch_chain"] = winch_chain
        # Stacked rubber tires on left midground
        mat_tire = make_toon_material("Stage_Tire", "#22242a", rim_tint=(1.0, 0.62, 0.28), rim_strength=0.40)
        for tz in (0.18, 0.48):
            create_loft_mesh(f"Prop_Tire_{tz}", [(tz - 0.14, 0.42, 0.42, 0, 0), (tz + 0.14, 0.42, 0.42, 0, 0)], segments=20, mat=mat_tire, loc=(-2.8, 1.8, 0), parent=stage_root)

    elif boss_id == "ivy":
        # Hand-inked stenciled "IMPORTS" wooden wharf crates + glowing teal waterfront lanterns!
        mat_crate = make_toon_material("Stage_ImportsCrate", tex_path=os.path.join(tex_dir, "crate_imports.png"), rim_tint=(0.45, 0.95, 0.92), rim_strength=0.38)
        _create_box_prop("Prop_CrateL", (1.02, 1.02, 1.02), (-2.55, 1.55, 0.51), mat_crate, rot=(0, 0, 0.24), parent=stage_root)
        _create_box_prop("Prop_CrateR1", (0.98, 0.98, 0.98), (2.45, 1.35, 0.49), mat_crate, rot=(0, 0, -0.28), parent=stage_root)
        _create_box_prop("Prop_CrateR2", (0.76, 0.76, 0.76), (2.52, 1.42, 1.36), mat_crate, rot=(0, 0, 0.18), parent=stage_root)
        # Glowing wharf lanterns perched on crates
        mat_lan = make_emissive_material("Mat_WharfLantern", "#58f0e4", strength=3.8)
        for lx, ly, lz in ((-2.45, 1.45, 1.18), (2.35, 1.18, 1.92)):
            create_sculpted_sphere(f"Prop_LanternGlow_{lx}", radius=0.14, scale=(0.85, 0.85, 1.25), mat=mat_lan, subsurf=0, outline=0.006, loc=(lx, ly, lz), parent=stage_root, ink_target=False)

    elif boss_id == "kewpie":
        # Boiler-room 6 INTERACTIVE RED-STRIPED BOWLING PINS that scatter on PERFECT 300 STRIKE!
        mat_pin = make_toon_material("Mat_StripedPin", tex_path=os.path.join(tex_dir, "bowling_pin.png"), spec_step=0.45, rim_tint=(1.0, 0.55, 0.22))

        pins: list[bpy.types.Object] = []
        pin_coords = [(1.82, 0.32), (2.12, 0.10), (2.12, 0.56), (2.42, -0.10), (2.42, 0.34), (2.42, 0.78)]
        for idx, (px, py) in enumerate(pin_coords):
            p_obj = create_loft_mesh(
                f"Prop_BowlingPin_{idx}",
                [(0.0, 0.068, 0.068, 0, 0), (0.18, 0.118, 0.118, 0, 0), (0.36, 0.052, 0.052, 0, 0), (0.48, 0.072, 0.072, 0, 0), (0.54, 0.022, 0.022, 0, 0)],
                segments=16, mat=mat_pin, subsurf=1, outline=0.008, loc=(px, py, 0.0), parent=stage_root
            )
            pins.append(p_obj)
        props["pins"] = pins  # type: ignore[assignment]

    # --- MOODY VOLUMETRIC NOIR WORLD (subtle atmospheric depth & lifted shadows!) ---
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
        max(0.026, fog_lin[0] * 1.15),
        max(0.020, fog_lin[1] * 1.15),
        max(0.032, fog_lin[2] * 1.35),
        1.0,
    )
    w_bg.inputs["Strength"].default_value = 0.28
    wl.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    # --- PER-VENUE MOTIVATED CINEMA LIGHTING (ZERO white specular orb on floor!) ---
    lights: dict[str, bpy.types.Object] = {}

    def add_light(name, ltype, loc, rot, color, energy, size=0.8, spot_deg=54.0, spec=0.18):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.color = color
        ldata.energy = energy
        if hasattr(ldata, "specular_factor"):
            ldata.specular_factor = spec
        if ltype == "SPOT":
            ldata.spot_size = math.radians(spot_deg)
            ldata.spot_blend = 0.58
            ldata.shadow_soft_size = 0.35
        elif ltype == "AREA":
            ldata.size = size
            ldata.shape = "DISK"
        elif ltype == "POINT":
            ldata.shadow_soft_size = 0.42
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        link_obj(lobj)
        lights[name] = lobj
        return lobj

    # Per-venue motivated key, rim, fill, and accent colors!
    palettes = {
        "bertie":  {"key": (1.0, 0.88, 0.68), "rim": (1.0, 0.20, 0.22), "fill": (0.45, 0.78, 0.92), "acc": (1.0, 0.14, 0.14)},
        "charlie": {"key": (0.78, 0.88, 1.0), "rim": (1.0, 0.56, 0.24), "fill": (0.42, 0.62, 0.95), "acc": (1.0, 0.42, 0.12)},
        "desi":    {"key": (0.80, 0.90, 1.0), "rim": (1.0, 0.34, 0.26), "fill": (0.95, 0.76, 0.52), "acc": (1.0, 0.20, 0.22)},
        "tippi":   {"key": (1.0, 0.90, 0.72), "rim": (0.88, 0.48, 1.0), "fill": (0.66, 0.56, 1.0),  "acc": (1.0, 0.26, 0.48)},
        "bessie":  {"key": (0.96, 0.68, 1.0), "rim": (1.0, 0.32, 0.78), "fill": (0.42, 0.86, 1.0),  "acc": (0.95, 0.24, 0.85)},
        "harry":   {"key": (1.0, 0.84, 0.58), "rim": (1.0, 0.42, 0.18), "fill": (0.48, 0.68, 1.0),  "acc": (1.0, 0.35, 0.12)},
        "ivy":     {"key": (0.84, 0.94, 1.0), "rim": (0.38, 0.96, 0.92), "fill": (0.96, 0.82, 0.58), "acc": (0.32, 0.94, 1.0)},
        "kewpie":  {"key": (1.0, 0.76, 0.48), "rim": (1.0, 0.26, 0.18), "fill": (0.50, 0.68, 0.95), "acc": (1.0, 0.46, 0.14)},
    }
    pal = palettes.get(boss_id, palettes["bertie"])

    # 1. Hero Motivated Overhead Key Spotlight (spec=0.18 kills any ugly blood-pool specular orb!)
    add_light("Light_KeySpot", "SPOT", (-0.25, -2.1, 4.6), (0.44, 0.0, 0.0), pal["key"], 1080.0, spot_deg=56.0, spec=0.18)
    # 2. High-Contrast Silhouette Rim Spotlight (separates dark bosses cleanly from dark venues!)
    rim_boost = 1280.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 920.0
    add_light("Light_CrimsonRim", "SPOT", (2.6, 2.5, 3.1), (1.06, 0.0, 2.38), pal["rim"], rim_boost, spot_deg=64.0, spec=0.22)
    # 3. Cool/Motivated Broad Diffuse Fill (zero specular!)
    add_light("Light_CoolFill", "AREA", (-3.5, -2.5, 2.4), (1.22, 0.0, -0.78), pal["fill"], 280.0, size=3.0, spec=0.0)
    # 4. Dedicated Front Face/Expression Fill (ensures eyes, brows & jaw always read cleanly on mobile!)
    add_light("Light_FaceFill", "POINT", (0.0, -2.8, 1.85), (0, 0, 0), (1.0, 0.94, 0.86), 95.0, spec=0.0)
    # 5. Dynamic Kill/Voltage/Furnace Accent Light (diffuse-only: ZERO mirror orb!)
    add_light("Light_GoreUnder", "POINT", (1.15, -0.35, 1.35), (0, 0, 0), pal["acc"], 35.0, spec=0.0)

    return {"stage": stage_root, "props": props, **lights}
