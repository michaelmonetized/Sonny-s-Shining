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
    make_horizon_fog_material,
    make_toon_material,
    make_volumetric_beam_material,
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
                # Front (-Y) reads left-to-right (+X); back (+Y) flips so text never mirrors!
                u = (co.x if n.y < 0 else -co.x) / max(0.01, size[0]) + 0.5
                v_c = co.z / max(0.01, size[2]) + 0.5
            else:
                # Left (-X) face flips Y so "IMPORTS" NEVER mirrors as "STROPMI"!
                u = (-co.y if n.x < 0 else co.y) / max(0.01, size[1]) + 0.5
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
        floor_rough = 0.44
        repeat = 4.2
        val = 0.58
    elif boss_id == "charlie":
        # Wet 1930s moonlit alley cobblestones (NEVER indoor wood planks!)
        floor_tex = os.path.join(tex_dir, "floor_cobble.png")
        floor_rough = 0.38
        repeat = 4.8
        val = 0.62
    elif boss_id == "desi":
        # Tar-and-gravel 1930s urban rooftop deck!
        floor_tex = os.path.join(tex_dir, "floor_roof.png")
        floor_rough = 0.54
        repeat = 4.4
        val = 0.62
    elif boss_id in ("harry", "kewpie"):
        floor_tex = os.path.join(tex_dir, "floor_metal.png")
        floor_rough = 0.46
        repeat = 4.2
        val = 0.62
    else:
        floor_tex = os.path.join(tex_dir, "floor_wood.png")
        floor_rough = 0.48
        repeat = 4.4
        val = 0.62

    _create_floor(floor_tex, repeat=repeat, roughness=floor_rough, val=val)

    # Motivated backdrop tint & brightness per venue (calibrated for Standard view transform!)
    bg_tints = {
        "bertie":  (0.56, (1.06, 0.96, 0.86)),
        "charlie": (0.58, (0.86, 0.94, 1.12)),
        "desi":    (0.60, (0.84, 0.94, 1.15)),
        "tippi":   (0.62, (1.08, 0.90, 0.96)),
        "bessie":  (0.62, (1.04, 0.86, 1.14)),
        "harry":   (0.60, (1.06, 0.98, 0.90)),
        "ivy":     (0.58, (0.86, 1.04, 1.10)),
        "kewpie":  (0.60, (1.12, 0.94, 0.82)),
    }
    bg_bright, bg_tint = bg_tints.get(boss_id, (0.58, (1.0, 0.96, 0.92)))
    bg_mat = make_backdrop_material(f"Mat_Backdrop_{boss_id}", backdrop_abs_path, brightness=bg_bright, tint_rgb=bg_tint)
    _create_curved_cyclorama(f"Cyclorama_{boss_id}", bg_mat)

    # Soft curved atmospheric horizon mist skirt hiding the 3D-floor-to-2D-cyclorama seam cleanly!
    fog_skirt_mat = make_horizon_fog_material(f"Mat_HorizonMist_{boss_id}", fog_hex, alpha=0.58)
    fog_skirt = _create_curved_cyclorama(f"HorizonMist_{boss_id}", fog_skirt_mat, radius=8.6, height=1.85)
    fog_skirt.location = (0.0, 0.0, 0.0)

    # Shared venue materials
    mat_steel = make_toon_material("Stage_Steel", "#566270", metallic=0.78, cel_blend=0.66, spec_step=0.55, rim_tint=rim_rgb)
    mat_brass = make_toon_material("Stage_Brass", "#e4aa38", metallic=0.80, cel_blend=0.64, spec_step=0.65, rim_tint=rim_rgb)
    mat_copper = make_toon_material("Stage_Copper", "#ca6230", metallic=0.72, cel_blend=0.68, spec_step=0.58, rim_tint=rim_rgb)
    mat_oak = make_toon_material("Stage_Oak", tex_path=os.path.join(tex_dir, "barrel_oak.png"), rim_tint=rim_rgb)
    mat_velvet = make_toon_material("Stage_Velvet", "#7a1428", rim_tint=(1.0, 0.52, 0.65), rim_strength=0.45)
    mat_brick = make_toon_material("Stage_BrickParapet", tex_path=os.path.join(tex_dir, "roof_brick.png"), rim_tint=(0.62, 0.78, 1.0), rim_strength=0.35)

    if boss_id == "bertie":
        # Interactive speakeasy oak-stave keg barrel + chrome-ringed barstools
        barrel = create_empty("Prop_BertieBarrel", loc=(1.92, 0.55, 0.0), parent=stage_root)
        create_loft_mesh(
            "Prop_OakBarrelBody",
            [(0.0, 0.48, 0.48, 0, 0), (0.50, 0.56, 0.56, 0, 0), (1.02, 0.48, 0.48, 0, 0)],
            segments=28, mat=mat_oak, subsurf=1, outline=0.009, parent=barrel
        )
        for hz in (0.18, 0.50, 0.82):
            r_h = 0.565 if hz == 0.50 else 0.532
            create_loft_mesh(
                f"Prop_BarrelHoop_{hz}",
                [(hz, r_h, r_h, 0, 0), (hz + 0.065, r_h, r_h, 0, 0)],
                segments=28, mat=mat_brass, subsurf=0, outline=0.006, parent=barrel
            )
        props["barrel"] = barrel
        # Classic burgundy leather speakeasy barstools with chrome base & footrest ring
        for bx in (-2.9, 3.1):
            create_loft_mesh(f"Prop_StoolBase_{bx}", [(0.0, 0.24, 0.24, 0, 0), (0.04, 0.12, 0.12, 0, 0)], segments=16, mat=mat_steel, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolPost_{bx}", [(0.03, 0.055, 0.055, 0, 0), (0.72, 0.048, 0.048, 0, 0)], segments=12, mat=mat_brass, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolRing_{bx}", [(0.24, 0.20, 0.20, 0, 0), (0.27, 0.20, 0.20, 0, 0)], segments=18, mat=mat_steel, cap_bottom=False, cap_top=False, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolSeat_{bx}", [(0.72, 0.28, 0.28, 0, 0), (0.86, 0.28, 0.28, 0, 0)], segments=20, mat=mat_velvet, loc=(bx, 2.2, 0), parent=stage_root)

    elif boss_id == "charlie":
        # High-poly riveted bubbling copper boiling pot over glowing kitchen embers!
        pot = create_empty("Prop_CopperPot", loc=(1.95, 0.42, 0.0), parent=stage_root)
        create_loft_mesh(
            "Prop_CopperPotBody",
            [(0.0, 0.62, 0.62, 0, 0), (0.24, 0.72, 0.72, 0, 0), (0.50, 0.77, 0.77, 0, 0), (0.86, 0.68, 0.68, 0, 0), (0.94, 0.79, 0.79, 0, 0), (0.98, 0.76, 0.76, 0, 0)],
            segments=36, mat=mat_copper, subsurf=1, outline=0.010, parent=pot
        )
        # Riveted brass loop handles flanking pot!
        for hx in (-1.0, 1.0):
            create_rubber_hose_tube(
                f"Prop_PotHandle_{hx}",
                [(hx * 0.70, 0, 0.72), (hx * 0.88, 0, 0.78), (hx * 0.88, 0, 0.56), (hx * 0.74, 0, 0.52)],
                radii=0.028, mat=mat_brass, outline=0.006, parent=pot
            )
        # Deep bubbling crimson-orange bisque surface inside pot
        mat_broth = make_emissive_material("Mat_BoilingBroth", "#c92418", strength=1.2)
        create_loft_mesh("Prop_PotBroth", [(0.82, 0.65, 0.65, 0, 0), (0.85, 0.65, 0.65, 0, 0)], segments=28, mat=mat_broth, subsurf=0, outline=0.0, parent=pot, ink_target=False)
        create_sculpted_sphere("Prop_PotEmbers", radius=0.46, scale=(1.2, 1.2, 0.16), mat=make_emissive_material("Mat_Embers", "#ff6a1a", 3.2), subsurf=0, outline=0.0, loc=(0, 0, 0.03), parent=pot, ink_target=False)
        props["pot"] = pot
        # Textured butcher chopping block on left midground
        _create_box_prop("Prop_ChopBlock", (0.76, 0.76, 0.82), (-2.65, 1.75, 0.41), mat_oak, rot=(0, 0, 0.22), parent=stage_root)

    elif boss_id == "desi":
        # Low weathered dark brick rooftop curb (aligned flush below skyline, NEVER a smooth grey plastic bar!)
        _create_box_prop("Prop_RoofCurb", (11.0, 0.42, 0.46), (0.0, 3.40, 0.23), mat_brick, parent=stage_root)
        for px in (-2.75, 2.75):
            create_loft_mesh(f"Prop_LinePost_{px}", [(0, 0.065, 0.065, 0, 0), (3.35, 0.055, 0.055, 0, 0)], segments=14, mat=mat_steel, loc=(px, 0.55, 0.0), parent=stage_root)
            _create_box_prop(f"Prop_LineCrossbar_{px}", (0.12, 1.15, 0.09), (px, 0.55, 3.25), mat_steel, parent=stage_root)
        # Overhead clothesline wire stretching cleanly between T-posts
        wire = create_rubber_hose_tube(
            "Prop_ClotheslineWire",
            [(-2.75, 0.55, 2.82), (-0.8, 0.40, 2.66), (1.32, 0.30, 2.58), (2.75, 0.55, 2.82)],
            radii=0.026, mat=mat_steel, outline=0.006, parent=stage_root
        )
        # Visible taut steel vertical drop-noose loop suspending Desi from clothesline in Shots 5B..6!
        noose = create_empty("Prop_ClotheslineNoose", loc=(1.32, 0.30, 2.58), parent=stage_root)
        create_rubber_hose_tube("Prop_NooseDrop", [(0, 0, 0.0), (0, 0, -0.42)], radii=0.022, mat=mat_steel, outline=0.005, parent=noose)
        create_rubber_hose_tube(
            "Prop_NooseCollar",
            [(-0.14, -0.06, -0.44), (0.0, -0.14, -0.46), (0.14, -0.06, -0.44), (0.0, 0.10, -0.44), (-0.14, -0.06, -0.44)],
            radii=0.020, mat=mat_steel, outline=0.005, parent=noose
        )
        noose.scale = (0.001, 0.001, 0.001)
        props["clothesline"] = wire
        props["noose"] = noose

    elif boss_id == "tippi":
        # Grounded full-height fluted red velvet cabaret proscenium curtains (touch floor at z=-0.05 — NEVER floating!)
        for cx in (-3.65, 3.65):
            for fi in range(3):
                create_loft_mesh(
                    f"Prop_Curtain_{cx}_{fi}",
                    [(-0.08, 0.38, 0.34, 0, 0), (1.8, 0.30, 0.28, 0, 0), (4.8, 0.38, 0.34, 0, 0)],
                    segments=16, mat=mat_velvet, loc=(cx + (fi - 1) * 0.42, 2.0 + fi * 0.14, 0.0), parent=stage_root
                )
        # Glowing golden Art Deco brass footlights along the FOREGROUND stage apron (motivating warm theatrical uplight!)
        mat_foot = make_emissive_material("Mat_Footlight", "#ffd470", strength=3.4)
        for fx in (-2.4, -1.2, 0.0, 1.2, 2.4):
            create_sculpted_sphere(f"Prop_FootHood_{fx}", radius=0.14, scale=(1.15, 0.78, 0.62), mat=mat_brass, loc=(fx, -2.45, 0.05), parent=stage_root)
            create_sculpted_sphere(f"Prop_FootBulb_{fx}", radius=0.065, mat=mat_foot, subsurf=0, outline=0.0, loc=(fx, -2.35, 0.07), parent=stage_root, ink_target=False)

    elif boss_id == "bessie":
        # Iconic "Bessie's BOUNCING BALLROOM" DJ booth with dual spinning 78-RPM turntables & glowing magenta neon!
        mat_dj_panel = make_toon_material("Stage_DJPanel", tex_path=os.path.join(tex_dir, "bessie_dj_sign.png"), rim_tint=(0.95, 0.42, 1.0))
        mat_dj_top = make_toon_material("Stage_DJTop", "#281628", rim_tint=(0.95, 0.42, 1.0))
        mat_vinyl = make_toon_material("Stage_DJVinyl", "#16141e", spec_step=0.65)
        mat_neon = make_emissive_material("Mat_BallroomNeon", "#ee48ff", strength=3.8)

        booth = create_empty("Prop_BessieDJBooth", loc=(1.35, 1.38, 0.0), parent=stage_root)
        _create_box_prop("Prop_DJBase", (2.65, 0.92, 1.02), (0, 0, 0.51), mat_dj_panel, parent=booth)
        _create_box_prop("Prop_DJCounter", (2.78, 1.04, 0.09), (0, 0, 1.05), mat_dj_top, parent=booth)
        _create_box_prop("Prop_DJNeonStrip", (2.76, 0.06, 0.065), (0, -0.52, 1.03), mat_neon, parent=booth, ink_target=False)
        for tx in (-0.72, 0.72):
            create_loft_mesh(f"Prop_Turntable_{tx}", [(1.10, 0.34, 0.34, 0, 0), (1.13, 0.34, 0.34, 0, 0)], segments=24, mat=mat_vinyl, subsurf=0, outline=0.007, loc=(tx, 0, 0), parent=booth)
        props["dj_booth"] = booth

    elif boss_id == "harry":
        # Wide overhead chop-shop steel I-beam gantry (x=+-4.2 so pillars NEVER crowd camera frame edges!)
        _create_box_prop("Prop_GantryBeam", (9.4, 0.38, 0.38), (0.0, 0.05, 3.65), mat_steel, parent=stage_root)
        for px in (-4.25, 4.25):
            _create_box_prop(f"Prop_GantryPillar_{px}", (0.30, 0.30, 3.7), (px, 0.05, 1.85), mat_steel, parent=stage_root)
        # Animated winch hoist assembly with VISIBLE CHUNKY STEEL MEAT HOOK directly above Harry!
        winch = create_empty("Prop_WinchHoist", loc=(1.22, -0.02, 3.55), parent=stage_root)
        _create_box_prop("Prop_WinchTrolley", (0.48, 0.44, 0.30), (0, 0, -0.05), mat_brass, parent=winch)
        winch_chain = create_rubber_hose_tube("Prop_WinchChain", [(0, 0, -0.18), (0, 0, -1.85)], radii=0.048, mat=mat_steel, outline=0.008, parent=winch)
        # Chunky visible bloody tow-hook lodged into Harry's chest/overall straps!
        winch_hook = create_rubber_hose_tube(
            "Prop_WinchHook",
            [(0, 0, -1.80), (0, -0.06, -2.02), (0.14, -0.14, -2.18), (0.0, -0.18, -2.32), (-0.16, -0.12, -2.14)],
            radii=[0.056, 0.052, 0.046, 0.036, 0.016], mat=mat_steel, outline=0.008, parent=winch
        )
        props["winch"] = winch
        props["winch_chain"] = winch_chain
        props["winch_hook"] = winch_hook
        # Stacked treaded rubber tires with steel wheel hubs on left midground
        mat_tire = make_toon_material("Stage_Tire", "#22242a", rim_tint=(1.0, 0.62, 0.28), rim_strength=0.45)
        for tz in (0.16, 0.46):
            create_loft_mesh(f"Prop_Tire_{tz}", [(tz - 0.14, 0.42, 0.42, 0, 0), (tz, 0.46, 0.46, 0, 0), (tz + 0.14, 0.42, 0.42, 0, 0)], segments=24, mat=mat_tire, loc=(-2.8, 1.85, 0), parent=stage_root)
            create_loft_mesh(f"Prop_TireRim_{tz}", [(tz - 0.11, 0.20, 0.20, 0, 0), (tz + 0.15, 0.20, 0.20, 0, 0)], segments=18, mat=mat_steel, loc=(-2.8, 1.85, 0), parent=stage_root)

    elif boss_id == "ivy":
        # Hand-inked stenciled "IMPORTS" wooden wharf crates (FIXED UVs: NEVER "STROPMI"!) + iron-caged lanterns!
        mat_crate = make_toon_material("Stage_ImportsCrate", tex_path=os.path.join(tex_dir, "crate_imports.png"), rim_tint=(0.45, 0.95, 0.92), rim_strength=0.38)
        _create_box_prop("Prop_CrateL", (1.02, 1.02, 1.02), (-2.55, 1.55, 0.51), mat_crate, rot=(0, 0, 0.24), parent=stage_root)
        _create_box_prop("Prop_CrateR1", (0.98, 0.98, 0.98), (2.45, 1.35, 0.49), mat_crate, rot=(0, 0, -0.28), parent=stage_root)
        _create_box_prop("Prop_CrateR2", (0.76, 0.76, 0.76), (2.52, 1.42, 1.36), mat_crate, rot=(0, 0, 0.18), parent=stage_root)
        # Low foreground-right crate platform so Ivy's collapsed body sits cleanly ABOVE the Shot 6 FATALITY stamp!
        _create_box_prop("Prop_CrateHero", (1.35, 1.05, 0.44), (1.42, 0.45, 0.22), mat_crate, rot=(0, 0, -0.10), parent=stage_root)
        # 1930s iron-caged brass wharf lanterns seated SQUARELY on top of crates (NEVER floating cyan eggs!)
        mat_lan = make_emissive_material("Mat_WharfLantern", "#58f0e4", strength=3.4)
        for idx_l, (lx, ly, lz_base) in enumerate(((-2.45, 1.48, 1.02), (2.48, 1.36, 1.74))):
            l_root = create_empty(f"Prop_Lantern_{idx_l}", loc=(lx, ly, lz_base), parent=stage_root)
            create_loft_mesh(f"Prop_LanBase_{idx_l}", [(0.0, 0.15, 0.15, 0, 0), (0.06, 0.12, 0.12, 0, 0)], segments=14, mat=mat_brass, subsurf=0, parent=l_root)
            create_sculpted_sphere(f"Prop_LanGlow_{idx_l}", radius=0.105, scale=(0.88, 0.88, 1.18), mat=mat_lan, subsurf=0, outline=0.0, loc=(0, 0, 0.18), parent=l_root, ink_target=False)
            create_loft_mesh(f"Prop_LanCap_{idx_l}", [(0.29, 0.14, 0.14, 0, 0), (0.37, 0.04, 0.04, 0, 0)], segments=14, mat=mat_brass, subsurf=0, parent=l_root)
            for ri in range(4):
                ra = ri * (math.pi / 2.0)
                create_rubber_hose_tube(f"Prop_LanRib_{idx_l}_{ri}", [(math.cos(ra)*0.11, math.sin(ra)*0.11, 0.05), (math.cos(ra)*0.12, math.sin(ra)*0.12, 0.30)], radii=0.012, mat=mat_steel, parent=l_root)

    elif boss_id == "kewpie":
        # Boiler-room 6 INTERACTIVE RED-STRIPED BOWLING PINS in a clean triangular rack 0.85m behind Kewpie!
        mat_pin = make_toon_material("Mat_StripedPin", tex_path=os.path.join(tex_dir, "bowling_pin.png"), spec_step=0.40, rim_tint=(1.0, 0.55, 0.22))

        pins: list[bpy.types.Object] = []
        pin_coords = [(2.12, 0.36), (2.40, 0.14), (2.40, 0.58), (2.68, -0.06), (2.68, 0.36), (2.68, 0.78)]
        for idx, (px, py) in enumerate(pin_coords):
            p_obj = create_loft_mesh(
                f"Prop_BowlingPin_{idx}",
                [(0.0, 0.068, 0.068, 0, 0), (0.18, 0.118, 0.118, 0, 0), (0.36, 0.052, 0.052, 0, 0), (0.48, 0.072, 0.072, 0, 0), (0.54, 0.022, 0.022, 0, 0)],
                segments=16, mat=mat_pin, subsurf=1, outline=0.008, loc=(px, py, 0.0), parent=stage_root
            )
            pins.append(p_obj)
        props["pins"] = pins  # type: ignore[assignment]
        # Riveted background boiler steam pipes grounding midground architecture
        for px in (-3.2, 3.4):
            create_loft_mesh(f"Prop_BoilerPipe_{px}", [(0, 0.16, 0.16, 0, 0), (4.2, 0.16, 0.16, 0, 0)], segments=16, mat=mat_steel, loc=(px, 2.4, 0), parent=stage_root)
            create_loft_mesh(f"Prop_PipeCollar_{px}", [(1.6, 0.22, 0.22, 0, 0), (1.76, 0.22, 0.22, 0, 0)], segments=16, mat=mat_brass, loc=(px, 2.4, 0), parent=stage_root)

    # --- MOODY NOIR WORLD ---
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
        max(0.032, fog_lin[0] * 1.25),
        max(0.025, fog_lin[1] * 1.25),
        max(0.038, fog_lin[2] * 1.45),
        1.0,
    )
    w_bg.inputs["Strength"].default_value = 0.24
    wl.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    # --- PER-VENUE MOTIVATED 50/50 FILM-NOIR LIGHTING + 3D VOLUMETRIC SPOTLIGHT SHAFTS! ---
    lights: dict[str, bpy.types.Object] = {}

    def add_light(name, ltype, loc, rot, color, energy, size=0.8, spot_deg=54.0, spec=0.18):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.color = color
        ldata.energy = energy
        if hasattr(ldata, "specular_factor"):
            ldata.specular_factor = spec
        if ltype == "SPOT":
            ldata.spot_size = math.radians(spot_deg)
            ldata.spot_blend = 0.52
            ldata.shadow_soft_size = 0.30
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

    palettes = {
        "bertie":  {"key": (1.0, 0.84, 0.56), "rim": (1.0, 0.22, 0.20), "fill": (0.38, 0.74, 0.94), "acc": (1.0, 0.16, 0.14)},
        "charlie": {"key": (0.68, 0.84, 1.0), "rim": (1.0, 0.54, 0.20), "fill": (0.34, 0.56, 0.98), "acc": (1.0, 0.40, 0.12)},
        "desi":    {"key": (0.72, 0.86, 1.0), "rim": (1.0, 0.32, 0.24), "fill": (0.96, 0.72, 0.44), "acc": (1.0, 0.22, 0.22)},
        "tippi":   {"key": (1.0, 0.88, 0.64), "rim": (0.92, 0.46, 1.0), "fill": (0.62, 0.48, 1.0),  "acc": (1.0, 0.26, 0.48)},
        "bessie":  {"key": (0.98, 0.62, 1.0), "rim": (1.0, 0.28, 0.82), "fill": (0.34, 0.86, 1.0),  "acc": (0.95, 0.24, 0.85)},
        "harry":   {"key": (1.0, 0.80, 0.48), "rim": (1.0, 0.40, 0.16), "fill": (0.42, 0.64, 1.0),  "acc": (1.0, 0.36, 0.12)},
        "ivy":     {"key": (0.76, 0.94, 1.0), "rim": (0.32, 0.98, 0.94), "fill": (0.96, 0.78, 0.50), "acc": (0.30, 0.96, 1.0)},
        "kewpie":  {"key": (1.0, 0.72, 0.38), "rim": (1.0, 0.24, 0.16), "fill": (0.44, 0.64, 0.98), "acc": (1.0, 0.48, 0.14)},
    }
    pal = palettes.get(boss_id, palettes["bertie"])

    # 1. Off-axis Motivated Overhead Key Spotlight (32 deg off-axis for crisp 50/50 film-noir chiaroscuro!)
    add_light("Light_KeySpot", "SPOT", (-1.55, -2.35, 4.55), (0.48, -0.34, 0.22), pal["key"], 1380.0, spot_deg=60.0, spec=0.16)
    # 2. High-Contrast Silhouette Rim Spotlight (carves dark bosses cleanly off dark backdrops!)
    rim_boost = 1520.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 1080.0
    add_light("Light_CrimsonRim", "SPOT", (2.75, 2.55, 3.15), (1.06, 0.0, 2.38), pal["rim"], rim_boost, spot_deg=66.0, spec=0.20)
    # 3. Motivated Venue Cool/Accent Side Fill (zero specular!)
    add_light("Light_CoolFill", "AREA", (-3.8, -2.2, 2.3), (1.20, 0.0, -0.82), pal["fill"], 210.0, size=3.2, spec=0.0)
    # 4. Subtle Expression Catch Fill (dropped 95 -> 24 so noir shadow terminator stays sharp!)
    add_light("Light_FaceFill", "POINT", (-0.35, -2.85, 1.85), (0, 0, 0), pal["key"], 24.0, spec=0.0)
    # 5. Dynamic Kill/Voltage/Furnace Accent Light (diffuse-only: ZERO mirror orb!)
    add_light("Light_GoreUnder", "POINT", (1.15, -0.35, 1.35), (0, 0, 0), pal["acc"], 42.0, spec=0.0)
    # 6. Rear Horizon Floor Bounce (kills the Round 2 pitch-black mid-floor chasm!)
    add_light("Light_HorizonFill", "AREA", (0.0, 3.8, 2.6), (0.65, 0.0, 3.14), pal["fill"], 260.0, size=6.5, spec=0.0)

    # 7. Visible 3D Volumetric Spotlight Cones (authentic 1930s smoky speakeasy / Broadway / harbor / furnace shafts!)
    beam_mat_key = make_volumetric_beam_material(f"Mat_VolKey_{boss_id}", pal["key"], alpha=0.085)
    beam_key = create_loft_mesh(
        f"VolBeam_Key_{boss_id}",
        [(0.0, 2.15, 2.15, 0, 0), (4.8, 0.22, 0.22, 0, 0)],
        segments=24, mat=beam_mat_key, cap_bottom=False, cap_top=False, subsurf=0, outline=0.0,
        loc=(-0.25, 0.55, 0.15), rot=(0.12, -0.26, 0.0), parent=stage_root, ink_target=False
    )
    beam_key.visible_shadow = False

    beam_mat_rim = make_volumetric_beam_material(f"Mat_VolRim_{boss_id}", pal["rim"], alpha=0.065)
    beam_rim = create_loft_mesh(
        f"VolBeam_Rim_{boss_id}",
        [(0.0, 1.85, 1.85, 0, 0), (4.4, 0.18, 0.18, 0, 0)],
        segments=24, mat=beam_mat_rim, cap_bottom=False, cap_top=False, subsurf=0, outline=0.0,
        loc=(1.55, 1.15, 0.20), rot=(-0.18, 0.34, 0.0), parent=stage_root, ink_target=False
    )
    beam_rim.visible_shadow = False

    return {"stage": stage_root, "props": props, **lights}
