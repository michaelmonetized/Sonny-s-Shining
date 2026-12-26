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
    height: float = 15.5,
    v_min: float = 0.28,
    wall_height: float = 6.6,
) -> bpy.types.Object:
    """
    Round 4F Two-Band Cyclorama:
    - Band 1 (z=-0.30..wall_height) maps backdrop UV v_min..0.99, SKIPPING the painted floor strip
      so venue architecture (bar/neon, moon/skyline, ELEVATOR marquee, alley fence, harbor water)
      sits grounded RIGHT AT EYE LEVEL instead of stretched Escher floor-walls!
    - Band 2 (wall_height..height) clamps UV 0.99..1.00 (EXTEND sky/ceiling seamlessly upward so
      NO camera tilt can ever expose a dark top rim!).
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    segs = 44
    arc = math.radians(170.0)
    z_bot = -0.30
    z_mid = min(height, wall_height)
    z_top = height

    bot_verts = []
    mid_verts = []
    top_verts = []
    for i in range(segs + 1):
        t = i / segs
        ang = (t - 0.5) * arc
        x = math.sin(ang) * radius
        y = math.cos(ang) * radius - 3.2
        bot_verts.append(bm.verts.new((x, y, z_bot)))
        mid_verts.append(bm.verts.new((x, y, z_mid)))
        if z_top > z_mid + 0.05:
            top_verts.append(bm.verts.new((x, y, z_top)))

    for i in range(segs):
        u0 = i / segs
        u1 = (i + 1) / segs
        v_top_band1 = 0.99 if top_verts else 1.0
        f1 = bm.faces.new((bot_verts[i], bot_verts[i + 1], mid_verts[i + 1], mid_verts[i]))
        for loop, uv in zip(f1.loops, [(u0, v_min), (u1, v_min), (u1, v_top_band1), (u0, v_top_band1)]):
            loop[uv_layer].uv = uv
        if top_verts:
            f2 = bm.faces.new((mid_verts[i], mid_verts[i + 1], top_verts[i + 1], top_verts[i]))
            for loop, uv in zip(f2.loops, [(u0, 0.99), (u1, 0.99), (u1, 1.0), (u0, 1.0)]):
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

    if boss_id == "bertie":
        floor_tex = os.path.join(tex_dir, "floor_checker_warm.png")
        floor_rough = 0.94
        repeat = 3.6
        val = 0.45
    elif boss_id == "bessie":
        floor_tex = os.path.join(tex_dir, "floor_checker_plum.png")
        floor_rough = 0.94
        repeat = 3.6
        val = 0.45
    elif boss_id == "charlie":
        floor_tex = os.path.join(tex_dir, "floor_cobble.png")
        floor_rough = 0.38
        repeat = 4.6
        val = 0.62
    elif boss_id == "desi":
        floor_tex = os.path.join(tex_dir, "floor_roof.png")
        floor_rough = 0.54
        repeat = 4.4
        val = 0.62
    elif boss_id in ("harry", "kewpie"):
        floor_tex = os.path.join(tex_dir, "floor_metal.png")
        floor_rough = 0.86
        repeat = 4.2
        val = 0.62
    else:
        floor_tex = os.path.join(tex_dir, "floor_wood.png")
        floor_rough = 0.48
        repeat = 4.4
        val = 0.64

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
    # Per-venue floor-strip crop so painted bar/neon, moon/skyline, ELEVATOR marquee & harbor sit RIGHT AT EYE LEVEL (ZERO Escher vertical floor walls!)
    v_mins = {
        "bertie": 0.34,
        "charlie": 0.32,
        "desi": 0.28,
        "tippi": 0.32,
        "bessie": 0.34,
        "harry": 0.28,
        "ivy": 0.30,
        "kewpie": 0.28,
    }
    _create_curved_cyclorama(f"Cyclorama_{boss_id}", bg_mat, v_min=v_mins.get(boss_id, 0.30), wall_height=6.2)

    # Low-lying atmospheric ankle-mist skirt (height=12.0, fades to 0 by v=0.22 -> ZERO mid-frame translucent top ribbon!)
    fog_skirt_mat = make_horizon_fog_material(f"Mat_HorizonMist_{boss_id}", fog_hex, alpha=0.34)
    fog_skirt = _create_curved_cyclorama(f"HorizonMist_{boss_id}", fog_skirt_mat, radius=8.6, height=12.0, v_min=0.0, wall_height=12.0)
    fog_skirt.location = (0.0, 0.0, 0.0)

    # Shared venue materials (matte hammered copper — ZERO glossy white plastic pot highlight!)
    mat_steel = make_toon_material("Stage_Steel", "#566270", metallic=0.72, cel_blend=0.72, spec_step=0.45, rim_tint=rim_rgb)
    mat_iron = make_toon_material("Stage_CastIron", "#24262e", metallic=0.55, cel_blend=0.82, spec_step=0.25, rim_tint=rim_rgb)
    mat_brass = make_toon_material("Stage_Brass", "#e4aa38", metallic=0.72, cel_blend=0.82, spec_step=0.35, rim_tint=rim_rgb)
    mat_copper = make_toon_material("Stage_Copper", "#b85428", metallic=0.18, cel_blend=0.96, spec_step=0.22, rim_tint=(1.0, 0.65, 0.35), rim_strength=0.45)
    mat_oak = make_toon_material("Stage_Oak", tex_path=os.path.join(tex_dir, "barrel_oak.png"), rim_tint=rim_rgb)
    mat_rope = make_toon_material("Stage_BraidedRope", "#c8a46e", rim_tint=(0.82, 0.90, 1.0), rim_strength=0.55)
    mat_velvet = make_toon_material("Stage_Velvet", "#7a1428", rim_tint=(1.0, 0.52, 0.65), rim_strength=0.45)

    if boss_id == "bertie":
        # NOVEL.md:245-267 ("Taking Out the Trash"): Galvanized corrugated industrial metal TRASH CAN + popping metal lid!
        mat_trash = make_toon_material(
            "Stage_TrashCanMetal", tex_path=os.path.join(tex_dir, "trash_can_metal.png"),
            metallic=0.65, cel_blend=0.78, spec_step=0.55, rim_tint=(1.0, 0.82, 0.45), rim_strength=0.45
        )
        trash_can = create_empty("Prop_BertieTrashCan", loc=(1.92, 0.55, 0.0), parent=stage_root)
        # Wide heavy ribbed galvanized steel industrial trash can (comfortably holds Bertie's bear body inside!)
        create_loft_mesh(
            "Prop_TrashCanBody",
            [
                (0.0, 0.58, 0.56, 0, 0),
                (0.32, 0.64, 0.62, 0, 0),
                (0.76, 0.70, 0.68, 0, 0),
                (1.18, 0.76, 0.74, 0, 0),
                (1.26, 0.80, 0.78, 0, 0),
                (1.24, 0.72, 0.70, 0, 0),
                (1.02, 0.68, 0.66, 0, 0),
            ],
            segments=32, mat=mat_trash, cap_top=False, subsurf=0, outline=0.010, parent=trash_can
        )
        # Rolled heavy steel rim collar + twin side grab handles
        create_loft_mesh("Prop_TrashCanRim", [(1.18, 0.81, 0.79, 0, 0), (1.27, 0.81, 0.79, 0, 0)], segments=32, mat=mat_steel, cap_top=False, cap_bottom=False, subsurf=0, outline=0.007, parent=trash_can)
        for hx in (-1.0, 1.0):
            create_rubber_hose_tube(
                f"Prop_TrashHandle_{hx}",
                [(hx * 0.70, 0, 0.96), (hx * 0.88, 0, 1.00), (hx * 0.88, 0, 0.76), (hx * 0.68, 0, 0.74)],
                radii=0.032, mat=mat_iron, outline=0.007, parent=trash_can
            )
        # Separate animated corrugated metal trash-can LID (slams/clangs crooked onto Bertie's head as Shot 6 button gag!)
        trash_lid = create_empty("Prop_TrashCanLid", loc=(2.78, 0.12, 0.08), rot=(0.0, 0.18, 0.2), parent=stage_root)
        create_loft_mesh(
            "Prop_TrashLidDisc",
            [(0.0, 0.78, 0.78, 0, 0), (0.07, 0.76, 0.76, 0, 0), (0.16, 0.28, 0.28, 0, 0), (0.20, 0.05, 0.05, 0, 0)],
            segments=28, mat=mat_trash, subsurf=0, outline=0.009, parent=trash_lid
        )
        create_rubber_hose_tube("Prop_TrashLidHandle", [(-0.14, 0, 0.14), (-0.10, 0, 0.26), (0.10, 0, 0.26), (0.14, 0, 0.14)], radii=0.022, mat=mat_iron, outline=0.006, parent=trash_lid)
        props["barrel"] = trash_can
        props["trash_lid"] = trash_lid
        for bx in (-2.9, 3.1):
            create_loft_mesh(f"Prop_StoolBase_{bx}", [(0.0, 0.24, 0.24, 0, 0), (0.04, 0.12, 0.12, 0, 0)], segments=16, mat=mat_steel, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolPost_{bx}", [(0.03, 0.055, 0.055, 0, 0), (0.72, 0.048, 0.048, 0, 0)], segments=12, mat=mat_brass, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolRing_{bx}", [(0.24, 0.20, 0.20, 0, 0), (0.27, 0.20, 0.20, 0, 0)], segments=18, mat=mat_steel, cap_bottom=False, cap_top=False, loc=(bx, 2.2, 0), parent=stage_root)
            create_loft_mesh(f"Prop_StoolSeat_{bx}", [(0.72, 0.28, 0.28, 0, 0), (0.86, 0.28, 0.28, 0, 0)], segments=20, mat=mat_velvet, loc=(bx, 2.2, 0), parent=stage_root)
        # Grounded 3D mahogany speakeasy bar counter & brass footrail bridging 3D floor to painted bar backdrop!
        mat_mahog = make_toon_material("Stage_MahoganyBar", "#4a2216", rim_tint=(1.0, 0.78, 0.44), rim_strength=0.35)
        _create_box_prop("Prop_BarCounter", (7.6, 0.55, 1.02), (0.0, 3.45, 0.51), mat_mahog, parent=stage_root)
        _create_box_prop("Prop_BarTopTrim", (7.8, 0.68, 0.09), (0.0, 3.42, 1.04), mat_oak, parent=stage_root)
        create_rubber_hose_tube("Prop_BarFootRail", [(-3.7, 3.05, 0.16), (3.7, 3.05, 0.16)], radii=0.028, mat=mat_brass, outline=0.006, parent=stage_root)

    elif boss_id == "charlie":
        # Cast-iron tripod fire-hearth raising the matte hammered copper stockpot cleanly clear of Claude's starting spot & Shot 6 FATALITY stamp!
        create_loft_mesh("Prop_FireRing", [(0.0, 0.88, 0.88, 0, 0), (0.28, 0.82, 0.82, 0, 0)], segments=24, mat=mat_iron, subsurf=0, outline=0.009, loc=(2.18, 0.62, 0.0), parent=stage_root)
        # Organic sculpted flickering 1930s cartoon flame tongues under copper stockpot (varied height/curve, ZERO rigid identical cones!)
        mat_flame = make_emissive_material("Mat_Embers", "#ff6818", 2.4)
        mat_flame_in = make_emissive_material("Mat_EmbersCore", "#ffda54", 2.8)
        for fl_i in range(8):
            fa = (fl_i / 8.0) * math.tau
            fh = 0.24 + (fl_i % 3) * 0.08
            cx_f = 2.18 + math.cos(fa) * 0.65
            cy_f = 0.62 + math.sin(fa) * 0.65
            create_rubber_hose_tube(
                f"Prop_PotFlame_{fl_i}",
                [(cx_f, cy_f, 0.12), (cx_f + math.cos(fa) * 0.06, cy_f + math.sin(fa) * 0.06, 0.12 + fh * 0.55), (cx_f + math.cos(fa + 0.35) * 0.03, cy_f + math.sin(fa + 0.35) * 0.03, 0.12 + fh)],
                radii=[0.075, 0.048, 0.008], mat=mat_flame if fl_i % 2 == 0 else mat_flame_in, outline=0.006, parent=stage_root
            )
        pot = create_empty("Prop_CopperPot", loc=(2.18, 0.62, 0.26), parent=stage_root)
        create_loft_mesh(
            "Prop_CopperPotBody",
            [(0.0, 0.64, 0.64, 0, 0), (0.24, 0.74, 0.74, 0, 0), (0.50, 0.79, 0.79, 0, 0), (0.86, 0.70, 0.70, 0, 0), (0.94, 0.81, 0.81, 0, 0), (0.98, 0.76, 0.76, 0, 0), (0.84, 0.68, 0.68, 0, 0)],
            segments=36, mat=mat_copper, cap_top=False, subsurf=1, outline=0.010, parent=pot
        )
        create_loft_mesh("Prop_PotRimBand", [(0.88, 0.815, 0.815, 0, 0), (0.96, 0.815, 0.815, 0, 0)], segments=36, mat=mat_brass, cap_top=False, cap_bottom=False, subsurf=0, outline=0.007, parent=pot)
        for hx in (-1.0, 1.0):
            create_rubber_hose_tube(
                f"Prop_PotHandle_{hx}",
                [(hx * 0.72, 0, 0.72), (hx * 0.92, 0, 0.78), (hx * 0.92, 0, 0.56), (hx * 0.76, 0, 0.52)],
                radii=0.032, mat=mat_brass, outline=0.007, parent=pot
            )
        mat_broth = make_toon_material("Mat_BoilingBroth", "#c82e14", emission_strength=0.35, rim_tint=(1.0, 0.68, 0.28))
        create_loft_mesh("Prop_PotBroth", [(0.80, 0.68, 0.68, 0, 0), (0.85, 0.68, 0.68, 0, 0)], segments=28, mat=mat_broth, subsurf=0, outline=0.0, parent=pot, ink_target=False)
        bubbles = []
        for bi, (bx, by, br) in enumerate(((-0.28, -0.22, 0.088), (0.30, -0.18, 0.075), (-0.10, -0.34, 0.068), (0.18, 0.24, 0.082))):
            b_obj = create_sculpted_sphere(f"Prop_BrothBubble_{bi}", radius=br, scale=(1.0, 1.0, 0.68), mat=make_toon_material(f"Mat_Bub_{bi}", "#f28a38", emission_strength=0.25), subsurf=0, outline=0.006, loc=(bx, by, 0.86), parent=pot)
            bubbles.append(b_obj)
        # Organic scalloped cel-inked boiling froth & tapered curved broth streams hugging the copper rim (ZERO stiff vertical capsules!)
        boil_over = create_empty("Prop_BrothBoilOver", loc=(0.0, -0.78, 0.88), parent=pot)
        mat_foam = make_toon_material("Mat_BrothFoam", "#f5c268", rim_tint=(1.0, 0.82, 0.45))
        for fi, (fx, fy, fz, fr) in enumerate(((-0.34, 0.05, 0.03, 0.085), (-0.18, 0.01, 0.05, 0.105), (0.02, -0.02, 0.04, 0.115), (0.20, 0.01, 0.05, 0.098), (0.36, 0.06, 0.02, 0.082))):
            create_sculpted_sphere(f"Prop_BrothFoam_{fi}", radius=fr, scale=(1.2, 0.72, 0.76), mat=mat_foam, subsurf=1, outline=0.006, loc=(fx, fy, fz), parent=boil_over)
        for di, (dx, dz_end) in enumerate(((-0.22, -0.34), (0.04, -0.44), (0.26, -0.28))):
            create_rubber_hose_tube(
                f"Prop_BrothStream_{di}",
                [(dx, 0.01, 0.02), (dx * 1.04, -0.02, dz_end * 0.48), (dx * 0.96, -0.01, dz_end)],
                radii=[0.042, 0.026, 0.018], mat=mat_broth, outline=0.006, parent=boil_over
            )
        boil_over.scale = (0.001, 0.001, 0.001)
        # Heavy copper lid resting nearby then rattling crooked behind Claude's rim-draped X-eyed head!
        pot_lid = create_empty("Prop_CopperPotLid", loc=(3.15, 1.05, 0.06), rot=(0.0, 0.0, 0.0), parent=stage_root)
        create_loft_mesh("Prop_PotLidBody", [(0.0, 0.72, 0.72, 0, 0), (0.08, 0.64, 0.64, 0, 0), (0.14, 0.22, 0.22, 0, 0)], segments=28, mat=mat_copper, subsurf=0, outline=0.009, parent=pot_lid)
        create_rubber_hose_tube("Prop_PotLidHandle", [(-0.14, 0, 0.13), (-0.10, 0, 0.26), (0.10, 0, 0.26), (0.14, 0, 0.13)], radii=0.024, mat=mat_brass, outline=0.006, parent=pot_lid)
        props["pot"] = pot
        props["pot_lid"] = pot_lid
        props["boil_over"] = boil_over
        props["bubbles"] = bubbles  # type: ignore[assignment]
        _create_box_prop("Prop_ChopBlock", (0.76, 0.76, 0.82), (-3.25, 1.85, 0.41), mat_oak, rot=(0, 0, 0.22), parent=stage_root)
        # Grounded 3D alley brick curb bridging cobbles into painted brick alley wall!
        mat_brick_curb = make_toon_material("Stage_AlleyCurb", "#484452", rim_tint=(0.68, 0.82, 1.0), rim_strength=0.25)
        _create_box_prop("Prop_AlleyCurb", (9.6, 0.42, 0.38), (0.2, 3.45, 0.19), mat_brick_curb, parent=stage_root)

    elif boss_id == "desi":
        # NOVEL.md:655-665: Wide roof-to-roof taut CLOTHESLINE spanning entire frame (with outer clothespins/laundry so it NEVER reads as a pole brace!)
        for px in (-4.15, 4.15):
            create_loft_mesh(f"Prop_LinePost_{px}", [(0, 0.075, 0.075, 0, 0), (3.40, 0.065, 0.065, 0, 0)], segments=14, mat=mat_steel, loc=(px, 0.25, 0.0), parent=stage_root)
            _create_box_prop(f"Prop_LineCrossbar_{px}", (0.12, 1.10, 0.09), (px, 0.25, 3.30), mat_steel, parent=stage_root)
        wire_intact = create_rubber_hose_tube(
            "Prop_ClotheslineWire",
            [(-4.15, 0.25, 2.75), (-1.40, 0.25, 2.62), (1.40, 0.25, 2.62), (4.15, 0.25, 2.75)],
            radii=0.032, mat=mat_steel, outline=0.010, parent=stage_root
        )
        # Subtle silhouetted socks/towels pinned near far outer ends -> 100% unmistakable rooftop CLOTHESLINE!
        mat_laundry = make_toon_material("Stage_LaundryCloth", "#dfd4be", rim_tint=(0.68, 0.84, 1.0), rim_strength=0.35)
        for lx, lw, lh in ((-3.55, 0.34, 0.44), (-3.05, 0.22, 0.36), (3.25, 0.30, 0.42), (3.70, 0.24, 0.34)):
            _create_box_prop(f"Prop_Laundry_{lx}", (lw, 0.03, lh), (lx, 0.25, 2.70 - lh * 0.52), mat_laundry, rot=(0.0, 0.06, 0.0), parent=wire_intact)
        # Snapped dangling clothesline ends (tucked safely near outer T-posts so ZERO stray wire stub pokes into finale frame corner!)
        wire_snap_l = create_empty("Prop_WireSnapL", loc=(-4.15, 0.25, 2.75), parent=stage_root)
        create_rubber_hose_tube("Prop_SnapSegL", [(0, 0, 0), (0.38, -0.04, -0.42), (0.52, -0.06, -0.82)], radii=0.022, mat=mat_steel, outline=0.008, parent=wire_snap_l)
        wire_snap_l.scale = (0.001, 0.001, 0.001)
        wire_snap_r = create_empty("Prop_WireSnapR", loc=(4.15, 0.25, 2.75), parent=stage_root)
        create_rubber_hose_tube("Prop_SnapSegR", [(0, 0, 0), (-0.38, -0.04, -0.45), (-0.48, -0.06, -0.86)], radii=0.022, mat=mat_steel, outline=0.008, parent=wire_snap_r)
        wire_snap_r.scale = (0.001, 0.001, 0.001)
        # Grounded 3D 5th-story rooftop brick parapet ledge + stone coping grounding tar roof to moonlit skyline!
        mat_parapet = make_toon_material("Stage_RoofParapet", "#484c5c", rim_tint=(0.72, 0.86, 1.0), rim_strength=0.35)
        _create_box_prop("Prop_RoofParapetWall", (10.2, 0.46, 0.62), (0.2, 2.95, 0.31), mat_parapet, parent=stage_root)
        _create_box_prop("Prop_RoofParapetCap", (10.4, 0.56, 0.12), (0.2, 2.95, 0.65), mat_steel, parent=stage_root)
        # Crisp white horizontal 1930s cartoon speed-lines streaking behind Desi during his zip!
        speed_lines = create_empty("Prop_DesiSpeedLines", loc=(0.5, 0.0, -5.0), parent=stage_root)
        mat_spd = make_emissive_material("Mat_DesiSpeedLine", "#fffcf0", strength=4.2)
        for si, (sy, sz, sl) in enumerate(((-0.22, 0.45, 18.0), (-0.18, 0.15, 24.0), (-0.25, -0.15, 20.0), (-0.20, -0.45, 16.0))):
            create_sculpted_sphere(f"Prop_SpeedLine_{si}", radius=0.018, scale=(sl, 0.5, 0.55), mat=mat_spd, subsurf=0, outline=0.0, loc=(-0.75 - si * 0.12, sy, sz), parent=speed_lines, ink_target=False)
        speed_lines.scale = (0.001, 0.001, 0.001)
        # TRUE GRACEFUL CURVED TAPERED 1930s GOLDEN ROOSTER QUILL FEATHER (ZERO stacked-orange-balls caterpillar!)
        mat_tail_f = make_toon_material("Stage_LoneFeather", "#f2a428", rim_tint=(1.0, 0.85, 0.40), rim_strength=0.58)
        mat_quill = make_toon_material("Stage_FeatherQuill", "#5e3010")
        lone_feather = create_empty("Prop_LoneFeather", loc=(1.32, 0.20, -5.0), parent=stage_root)
        create_loft_mesh(
            "Prop_FeatherVane",
            [
                (0.00, 0.012, 0.008, 0.00, 0.0),
                (0.08, 0.068, 0.010, 0.018, 0.0),
                (0.20, 0.092, 0.011, 0.032, 0.0),
                (0.32, 0.072, 0.010, 0.016, 0.0),
                (0.42, 0.036, 0.008, -0.012, 0.0),
                (0.48, 0.006, 0.005, -0.028, 0.0),
            ],
            segments=12, mat=mat_tail_f, subsurf=1, outline=0.0075, parent=lone_feather
        )
        create_rubber_hose_tube("Prop_FeatherQuill", [(0.0, -0.012, -0.08), (0.018, -0.012, 0.14), (0.022, -0.012, 0.30), (-0.018, -0.012, 0.45)], radii=[0.009, 0.007, 0.005, 0.002], mat=mat_quill, outline=0.004, parent=lone_feather)
        lone_feather.scale = (0.001, 0.001, 0.001)
        props["clothesline"] = wire_intact
        props["wire_snap_l"] = wire_snap_l
        props["wire_snap_r"] = wire_snap_r
        props["speed_lines"] = speed_lines
        props["lone_feather"] = lone_feather

    elif boss_id == "tippi":
        # Grounded full-height proscenium velvet curtains pushed cleanly to outer stage wings (height=7.2m -> ZERO floating sawed-off pillar!)
        curtains = []
        for cx in (-4.35, 4.35):
            c_grp = create_empty(f"Prop_CurtainGroup_{cx}", loc=(cx, 2.2, 6.8), parent=stage_root)
            for fi in range(3):
                create_loft_mesh(
                    f"Prop_Curtain_{cx}_{fi}",
                    [(-6.94, 0.44, 0.38, 0, 0), (-6.72, 0.42, 0.36, 0, 0), (-3.6, 0.34, 0.30, 0, 0), (0.0, 0.42, 0.36, 0, 0)],
                    segments=16, mat=mat_velvet, subsurf=1, loc=((fi - 1) * 0.42, fi * 0.14, 0.0), parent=c_grp
                )
                create_loft_mesh(
                    f"Prop_CurtainHem_{cx}_{fi}",
                    [(-6.80, 0.45, 0.40, 0, 0), (-6.66, 0.44, 0.39, 0, 0)],
                    segments=16, mat=mat_brass, subsurf=0, outline=0.007, loc=((fi - 1) * 0.42, fi * 0.14, 0.0), parent=c_grp
                )
            curtains.append(c_grp)
        props["curtains"] = curtains  # type: ignore[assignment]
        # Lone drifting purple-black raven feather for Tippi Shot 6 button gag!
        mat_r_feath = make_toon_material("Stage_RavenFeather", "#483878", rim_tint=(1.0, 0.90, 1.0), rim_strength=0.75)
        lone_rf = create_loft_mesh(
            "Prop_RavenFeather",
            [(0.0, 0.018, 0.008, 0, 0), (0.14, 0.062, 0.010, 0.02, 0), (0.30, 0.048, 0.008, -0.01, 0), (0.40, 0.010, 0.005, 0, 0)],
            segments=10, mat=mat_r_feath, subsurf=0, outline=0.006, loc=(1.38, 0.20, -5.0), parent=stage_root
        )
        lone_rf.scale = (0.001, 0.001, 0.001)
        props["lone_feather"] = lone_rf
        # Warm brass cabaret footlights tucked cleanly off bottom camera crop (ZERO cropped yellow photobomb in Shot 6!)
        mat_foot = make_emissive_material("Mat_Footlight", "#ffd470", strength=2.2)
        for fx in (-2.4, -1.2, 0.0, 1.2, 2.4):
            create_sculpted_sphere(f"Prop_FootHood_{fx}", radius=0.12, scale=(1.15, 0.78, 0.56), mat=mat_brass, loc=(fx, -2.85, 0.04), parent=stage_root)
            create_sculpted_sphere(f"Prop_FootBulb_{fx}", radius=0.052, mat=mat_foot, subsurf=0, outline=0.0, loc=(fx, -2.76, 0.06), parent=stage_root, ink_target=False)

    elif boss_id == "bessie":
        # NOVEL.md:975-1008 ("Chelsea Smile" + "Strike"): Splinterable DJ booth IN THE BOWLING LANE + REAL Art Deco Exit Archway & Shatterable Glass Double-Doors (ZERO freestanding mirror panels!)
        mat_dj_panel = make_toon_material("Stage_DJPanel", tex_path=os.path.join(tex_dir, "bessie_dj_sign.png"), rim_tint=(1.0, 0.94, 0.84))
        mat_dj_top = make_toon_material("Stage_DJTop", "#281628", rim_tint=(1.0, 0.88, 0.95))
        mat_vinyl = make_toon_material("Stage_DJVinyl", "#16141e", spec_step=0.65)
        mat_neon = make_emissive_material("Mat_BallroomNeon", "#ee48ff", strength=3.8)
        mat_glass_door = make_toon_material("Stage_ArtDecoGlass", "#7ae4ee", roughness=0.22, cel_blend=0.98, spec_step=0.18, rim_tint=(1.0, 0.96, 0.88))
        mat_wall_plum = make_toon_material("Stage_ArtDecoWall", "#34183d", rim_tint=(1.0, 0.86, 0.56), rim_strength=0.35)
        mat_door_brass = make_toon_material("Stage_DoorBrass", "#e4aa38", cel_blend=0.98, spec_step=0.15, rim_tint=rim_rgb)

        # Splinterable DJ Booth positioned right in the bowling lane (left & right halves BLAST APART when Bessie rolls through!)
        booth = create_empty("Prop_BessieDJBooth", loc=(1.55, 1.48, 0.0), rot=(0.0, 0.0, -0.06), parent=stage_root)
        dj_left = create_empty("Prop_DJLeftHalf", loc=(-0.58, 0.0, 0.0), parent=booth)
        dj_right = create_empty("Prop_DJRightHalf", loc=(0.58, 0.0, 0.0), parent=booth)
        _create_box_prop("Prop_DJBaseL", (1.16, 0.78, 1.06), (0, 0, 0.53), mat_dj_panel, parent=dj_left)
        _create_box_prop("Prop_DJTopL", (1.22, 0.86, 0.08), (0, 0, 1.10), mat_dj_top, parent=dj_left)
        _create_box_prop("Prop_DJNeonL", (1.18, 0.06, 0.065), (0, -0.44, 1.08), mat_neon, parent=dj_left, ink_target=False)
        create_loft_mesh("Prop_TurntableL", [(1.15, 0.30, 0.30, 0, 0), (1.18, 0.30, 0.30, 0, 0)], segments=24, mat=mat_vinyl, subsurf=0, outline=0.008, loc=(0.0, 0, 0), parent=dj_left)
        _create_box_prop("Prop_DJBaseR", (1.16, 0.78, 1.06), (0, 0, 0.53), mat_dj_panel, parent=dj_right)
        _create_box_prop("Prop_DJTopR", (1.22, 0.86, 0.08), (0, 0, 1.10), mat_dj_top, parent=dj_right)
        _create_box_prop("Prop_DJNeonR", (1.18, 0.06, 0.065), (0, -0.44, 1.08), mat_neon, parent=dj_right, ink_target=False)
        create_loft_mesh("Prop_TurntableR", [(1.15, 0.30, 0.30, 0, 0), (1.18, 0.30, 0.30, 0, 0)], segments=24, mat=mat_vinyl, subsurf=0, outline=0.008, loc=(0.0, 0, 0), parent=dj_right)
        # Wobbling scratched vinyl disc on turntable for Shot 6 DJ booth needle-scratch button gag!
        wobble_vinyl = create_empty("Prop_BoothWobbleVinyl", loc=(0.0, 0.0, 1.22), parent=dj_left)
        create_loft_mesh("Prop_WobbleDisc", [(0.0, 0.30, 0.30, 0, 0), (0.016, 0.30, 0.30, 0, 0)], segments=28, mat=mat_vinyl, subsurf=0, outline=0.008, parent=wobble_vinyl)
        create_sculpted_sphere("Prop_WobbleLabel", radius=0.11, scale=(1.0, 1.0, 0.18), mat=make_toon_material("Stage_WobLabel", "#de243c"), subsurf=0, outline=0.0, loc=(0, 0, 0.016), parent=wobble_vinyl, ink_target=False)

        # REAL FULL-WIDTH ARCHITECTURAL ART DECO BALLROOM EXIT WALL + BRASS SUNBURST ARCH + GLASS DOUBLE-DOORS at y=2.95 (ZERO freestanding floating doorway slab!)
        door_wall = create_empty("Prop_ArtDecoExitArch", loc=(1.55, 2.95, 0.0), parent=stage_root)
        # Solid full-width plum-and-gold architectural flanking walls extending cleanly past frame edges!
        _create_box_prop("Prop_ArchWallWingL", (4.80, 0.34, 4.40), (-3.80, 0.0, 2.20), mat_wall_plum, parent=door_wall)
        _create_box_prop("Prop_ArchWallWingR", (4.80, 0.34, 4.40), (3.80, 0.0, 2.20), mat_wall_plum, parent=door_wall)
        _create_box_prop("Prop_ArchPillarL", (0.58, 0.42, 3.60), (-1.28, -0.04, 1.80), mat_wall_plum, parent=door_wall)
        _create_box_prop("Prop_ArchPillarR", (0.58, 0.42, 3.60), (1.28, -0.04, 1.80), mat_wall_plum, parent=door_wall)
        _create_box_prop("Prop_ArchHeader", (3.20, 0.42, 1.40), (0.0, -0.02, 3.52), mat_wall_plum, parent=door_wall)
        _create_box_prop("Prop_ArchBrassTrimL", (0.10, 0.44, 2.90), (-0.98, -0.04, 1.45), mat_door_brass, parent=door_wall)
        _create_box_prop("Prop_ArchBrassTrimR", (0.10, 0.44, 2.90), (0.98, -0.04, 1.45), mat_door_brass, parent=door_wall)
        _create_box_prop("Prop_ArchBrassLintel", (2.10, 0.46, 0.14), (0.0, -0.04, 2.86), mat_door_brass, parent=door_wall)
        # Gold Art Deco sunburst rays above doors
        for ri in range(5):
            ang_r = (ri - 2) * 0.34
            _create_box_prop(f"Prop_SunRay_{ri}", (0.06, 0.08, 0.56), (math.sin(ang_r) * 0.42, -0.22, 3.16), mat_door_brass, rot=(0, ang_r, 0), parent=door_wall)

        def _build_art_deco_door(name: str, hinge_loc, side_sign: float) -> tuple[bpy.types.Object, bpy.types.Object]:
            dr = create_empty(name, loc=hinge_loc, parent=door_wall)
            cx = side_sign * 0.47
            _create_box_prop(f"{name}_StileIn", (0.08, 0.08, 2.78), (side_sign * 0.04, 0, 1.39), mat_door_brass, parent=dr)
            _create_box_prop(f"{name}_StileOut", (0.08, 0.08, 2.78), (side_sign * 0.90, 0, 1.39), mat_door_brass, parent=dr)
            _create_box_prop(f"{name}_RailTop", (0.94, 0.08, 0.10), (cx, 0, 2.74), mat_door_brass, parent=dr)
            _create_box_prop(f"{name}_RailBot", (0.94, 0.08, 0.16), (cx, 0, 0.08), mat_door_brass, parent=dr)
            _create_box_prop(f"{name}_MidBar", (0.84, 0.06, 0.06), (cx, 0, 1.32), mat_door_brass, parent=dr)
            _create_box_prop(f"{name}_DiagBar", (0.82, 0.05, 0.045), (cx, 0, 2.02), mat_door_brass, rot=(0, side_sign * 0.65, 0), parent=dr)
            # Shatterable Art Deco glass pane (vanishes cleanly on shatter!)
            pane = _create_box_prop(f"{name}_Pane", (0.80, 0.025, 2.52), (cx, 0, 1.40), mat_glass_door, parent=dr)
            return dr, pane

        door_l, pane_l = _build_art_deco_door("Prop_ArtDecoDoorL", (-0.94, 0.0, 0.0), 1.0)
        door_r, pane_r = _build_art_deco_door("Prop_ArtDecoDoorR", (0.94, 0.0, 0.0), -1.0)
        # Cool faceted jagged Art Deco turquoise glass shards strewn across floor past the broken doors (ZERO flat cyan index-card boxes!)
        glass_wreck = create_empty("Prop_GlassDoorWreck", loc=(1.45, 2.35, 0.0), parent=stage_root)
        for gi, (gx, gy, gr, gsc) in enumerate(((-0.68, 0.25, 0.4, 1.15), (0.62, 0.32, -0.6, 1.05), (-0.28, 0.72, 1.1, 0.95), (0.78, -0.12, 0.8, 1.10), (-0.82, -0.25, -0.3, 0.90), (0.24, -0.38, 0.5, 0.85), (-0.42, 0.55, -0.9, 1.0), (0.48, 0.62, 1.3, 1.20))):
            create_loft_mesh(
                f"Prop_GlassShard_{gi}",
                [(0.0, 0.095 * gsc, 0.012, 0, 0), (0.14 * gsc, 0.055 * gsc, 0.010, 0.02, 0), (0.28 * gsc, 0.006, 0.006, -0.01, 0)],
                segments=4, mat=mat_glass_door, subsurf=0, outline=0.006,
                loc=(gx, gy, 0.016), rot=(math.pi / 2.0, 0.03, gr), parent=glass_wreck
            )
        glass_wreck.scale = (0.001, 0.001, 0.001)
        props["dj_booth"] = booth
        props["dj_left"] = dj_left
        props["dj_right"] = dj_right
        props["wobble_vinyl"] = wobble_vinyl
        props["glass_wreck"] = glass_wreck
        props["glass_door_l"] = door_l
        props["glass_door_r"] = door_r
        props["glass_pane_l"] = pane_l
        props["glass_pane_r"] = pane_r

    elif boss_id == "harry":
        # Extra-wide overhead chop-shop steel I-beam gantry + animated winch + 5 COILING STEEL CABLE RINGS (NOVEL.md:1143-1155!)
        _create_box_prop("Prop_GantryBeam", (10.8, 0.38, 0.38), (0.0, 0.05, 4.15), mat_steel, parent=stage_root)
        for px in (-4.95, 4.95):
            _create_box_prop(f"Prop_GantryPillar_{px}", (0.30, 0.30, 4.2), (px, 0.05, 2.10), mat_steel, parent=stage_root)
        winch = create_empty("Prop_WinchHoist", loc=(1.22, -0.10, 4.05), parent=stage_root)
        _create_box_prop("Prop_WinchTrolley", (0.52, 0.46, 0.32), (0, 0, -0.05), mat_brass, parent=winch)
        for ci in range(15):
            create_loft_mesh(
                f"Prop_WinchLink_{ci}",
                [(0.0, 0.068, 0.032, 0, 0), (0.08, 0.072, 0.036, 0, 0), (0.16, 0.068, 0.032, 0, 0)],
                segments=12, mat=mat_iron if ci % 2 == 0 else mat_steel, subsurf=0, outline=0.008,
                loc=(0, 0, -0.22 - ci * 0.13), rot=(0, 0, (ci % 2) * 1.57), parent=winch
            )
        winch_hook = create_rubber_hose_tube(
            "Prop_WinchHook",
            [(0, 0, -2.05), (0, -0.06, -2.26), (0.16, -0.18, -2.42), (0.02, -0.26, -2.56), (-0.18, -0.18, -2.38), (-0.14, -0.12, -2.26)],
            radii=[0.068, 0.064, 0.056, 0.044, 0.028, 0.012], mat=mat_steel, outline=0.010, parent=winch
        )
        # 9 INDIVIDUAL gleaming steel cable coil rings that wrap LOOP BY LOOP around Harry as he spins like a top!
        coils = create_empty("Prop_WinchCoils", loc=(1.28, 0.02, 0.55), parent=stage_root)
        coil_list = []
        for ci in range(9):
            cz = ci * 0.14
            pts_c = [(math.cos(a) * 0.58, math.sin(a) * 0.48, cz + (a / math.tau) * 0.06) for a in [k * math.tau / 18.0 for k in range(19)]]
            c_obj = create_rubber_hose_tube(f"Prop_CableCoil_{ci}", pts_c, radii=0.028, mat=mat_steel, outline=0.0085, parent=coils, cap_round=False)
            c_obj.scale = (0.001, 0.001, 0.001)
            coil_list.append(c_obj)
        # BIG RED INDUSTRIAL WINCH CONTROL LEVER (pushed clear left to x=-2.26 -> ZERO red knob touching Sonny's Shot 6 ear!)
        mat_red_lever = make_toon_material("Stage_WinchRed", "#dc1e26", spec_step=0.25, rim_tint=(1.0, 0.78, 0.45), rim_strength=0.45)
        lever_box = create_empty("Prop_WinchLeverBox", loc=(-2.26, 0.24, 1.02), parent=stage_root)
        _create_box_prop("Prop_WinchBoxPost", (0.14, 0.14, 1.15), (0.0, 0.0, -0.45), mat_iron, parent=lever_box)
        _create_box_prop("Prop_WinchBoxCase", (0.34, 0.28, 0.44), (0.0, 0.0, 0.12), mat_iron, parent=lever_box)
        _create_box_prop("Prop_WinchBoxPlate", (0.24, 0.04, 0.34), (0.0, -0.15, 0.12), mat_brass, parent=lever_box)
        lever_arm = create_empty("Prop_WinchLeverArm", loc=(0.16, -0.02, 0.14), rot=(0.0, -0.65, 0.0), parent=lever_box)
        create_loft_mesh("Prop_LeverShaft", [(0.0, 0.024, 0.024, 0, 0), (0.52, 0.020, 0.020, 0, 0)], segments=12, mat=mat_steel, subsurf=0, outline=0.007, parent=lever_arm)
        create_sculpted_sphere("Prop_LeverKnob", radius=0.088, mat=mat_red_lever, subsurf=1, outline=0.009, loc=(0.0, 0.0, 0.56), parent=lever_arm)
        # Gleaming pointed GOLD TOOTH coin that Sonny flips like a coin in Shot 6 button gag!
        mat_gold_coin = make_toon_material("Stage_GoldToothCoin", "#ffd83c", metallic=0.85, cel_blend=0.52, spec_step=0.90, emission_strength=0.32)
        gold_tooth_coin = create_loft_mesh("Prop_SonnyGoldTooth", [(0.0, 0.045, 0.036, 0, 0), (0.15, 0.008, 0.008, 0, 0)], segments=10, mat=mat_gold_coin, subsurf=0, outline=0.007, loc=(-1.0, 0.0, -5.0), parent=stage_root)
        gold_tooth_coin.scale = (0.001, 0.001, 0.001)
        props["winch"] = winch
        props["winch_hook"] = winch_hook
        props["winch_coils"] = coils
        props["winch_coil_list"] = coil_list  # type: ignore[assignment]
        props["winch_lever"] = lever_arm
        props["gold_tooth_coin"] = gold_tooth_coin
        mat_tire = make_toon_material("Stage_Tire", "#22242a", rim_tint=(1.0, 0.68, 0.28), rim_strength=0.45)
        for tz in (0.16, 0.46):
            create_loft_mesh(f"Prop_Tire_{tz}", [(tz - 0.14, 0.42, 0.42, 0, 0), (tz, 0.46, 0.46, 0, 0), (tz + 0.14, 0.42, 0.42, 0, 0)], segments=24, mat=mat_tire, loc=(-2.9, 1.85, 0), parent=stage_root)
            create_loft_mesh(f"Prop_TireRim_{tz}", [(tz - 0.11, 0.22, 0.22, 0, 0), (tz + 0.15, 0.22, 0.22, 0, 0)], segments=18, mat=mat_steel, loc=(-2.9, 1.85, 0), parent=stage_root)

    elif boss_id == "ivy":
        mat_crate = make_toon_material("Stage_ImportsCrate", tex_path=os.path.join(tex_dir, "crate_imports.png"), rim_tint=(0.45, 0.95, 0.92), rim_strength=0.10)
        _create_box_prop("Prop_CrateL", (1.02, 1.02, 1.02), (-2.55, 1.55, 0.51), mat_crate, rot=(0, 0, 0.24), parent=stage_root)
        _create_box_prop("Prop_CrateR1", (0.98, 0.98, 0.98), (2.85, 1.55, 0.49), mat_crate, rot=(0, 0, -0.28), parent=stage_root)
        _create_box_prop("Prop_CrateR2", (0.76, 0.76, 0.76), (2.92, 1.62, 1.36), mat_crate, rot=(0, 0, 0.18), parent=stage_root)
        # Wide solid oak hero crate platform (1.92m wide solid planks + irregular inked scorch marks — ZERO black oval hole!)
        hero_crate = create_empty("Prop_CrateHeroGroup", loc=(1.42, 0.52, 0.0), rot=(0, 0, -0.05), parent=stage_root)
        _create_box_prop("Prop_CrateHero", (1.96, 1.18, 0.68), (0.0, 0.0, 0.34), mat_crate, parent=hero_crate)
        _create_box_prop("Prop_CrateHeroTop", (2.02, 1.24, 0.06), (0.0, 0.0, 0.71), mat_crate, parent=hero_crate)
        # Ragged inked electrocution scorch char streaks atop solid wood lid (replaces black circular hole!)
        mat_soot_top = make_toon_material("Stage_CrateScorch", "#1d1a22", rim_strength=0.05)
        for sci, (scx, scy, scr, scw, scl) in enumerate(((0.0, 0.0, 0.2, 0.32, 0.68), (-0.28, 0.08, -0.5, 0.16, 0.48), (0.32, -0.10, 0.7, 0.18, 0.44), (0.08, -0.18, 1.1, 0.14, 0.38))):
            _create_box_prop(f"Prop_CrateScorchStreak_{sci}", (scw, scl, 0.015), (scx, scy, 0.746), mat_soot_top, rot=(0.0, 0.0, scr), parent=hero_crate, ink_target=False)
        # NOVEL.md:1237-1247: Wharf-post electrical OUTLET BOX placed cleanly behind/left of hero crate (x=0.32, y=1.32 -> ZERO chin-stab behind Ivy's head!)
        outlet = create_empty("Prop_WharfOutlet", loc=(0.32, 1.32, 0.0), parent=stage_root)
        _create_box_prop("Prop_OutletPost", (0.20, 0.20, 1.18), (0, 0, 0.59), mat_oak, parent=outlet)
        _create_box_prop("Prop_OutletBox", (0.26, 0.16, 0.30), (0, -0.10, 0.96), mat_iron, parent=outlet)
        _create_box_prop("Prop_OutletPlate", (0.20, 0.04, 0.24), (0, -0.19, 0.96), mat_brass, parent=outlet)
        for sx_o in (-0.036, 0.036):
            _create_box_prop(f"Prop_OutletSlot_{sx_o}", (0.018, 0.02, 0.062), (sx_o, -0.21, 0.97), mat_iron, parent=outlet, ink_target=False)
        # Ink-outlined jagged 1930s comic electric starburst + crackling violet-cyan spark bolts (ZERO raw white placeholder sphere!)
        outlet_spark = create_empty("Prop_OutletSpark", loc=(0, -0.24, 0.96), parent=outlet)
        mat_ospk_out = make_emissive_material("Mat_OutletSparkOut", "#b468ff", 2.8)
        mat_ospk_in = make_emissive_material("Mat_OutletSparkIn", "#b8fcff", 3.6)
        for si in range(6):
            sa = (si / 6.0) * math.tau
            create_rubber_hose_tube(
                f"Prop_OutletBolt_{si}",
                [(0.0, 0.0, 0.0), (math.cos(sa) * 0.11, -0.02, math.sin(sa) * 0.11), (math.cos(sa + 0.32) * 0.18, -0.04, math.sin(sa + 0.32) * 0.18), (math.cos(sa - 0.12) * 0.26, -0.05, math.sin(sa - 0.12) * 0.26)],
                radii=[0.014, 0.012, 0.009, 0.003], mat=mat_ospk_in if si % 2 == 0 else mat_ospk_out, outline=0.005, parent=outlet_spark, cap_round=False
            )
        outlet_spark.scale = (0.001, 0.001, 0.001)
        # Scattered white pearls across crate & dock floor after Ivy's electrocution!
        mat_p_drop = make_toon_material("Stage_DroppedPearl", "#fcf8f0", spec_step=0.68)
        dropped_pearls = create_empty("Prop_DroppedPearls", loc=(1.35, 0.20, 0.04), parent=stage_root)
        for pi, (px, py) in enumerate(((-0.52, -0.28), (-0.34, -0.44), (-0.10, -0.32), (0.22, -0.46), (0.48, -0.25), (0.64, -0.38), (-0.25, -0.14), (0.36, -0.12))):
            create_sculpted_sphere(f"Prop_DropPearl_{pi}", radius=0.032, mat=mat_p_drop, subsurf=0, outline=0.005, loc=(px, py, 0.0), parent=dropped_pearls)
        dropped_pearls.scale = (0.001, 0.001, 0.001)
        props["hero_crate"] = hero_crate
        props["outlet"] = outlet
        props["outlet_spark"] = outlet_spark
        props["dropped_pearls"] = dropped_pearls

        mat_lan = make_emissive_material("Mat_WharfLantern", "#46d8cc", strength=1.75)
        for idx_l, (lx, ly, lz_base) in enumerate(((-2.45, 1.48, 1.02), (2.88, 1.56, 1.74))):
            l_root = create_empty(f"Prop_Lantern_{idx_l}", loc=(lx, ly, lz_base), parent=stage_root)
            create_loft_mesh(f"Prop_LanBase_{idx_l}", [(0.0, 0.15, 0.15, 0, 0), (0.06, 0.12, 0.12, 0, 0)], segments=14, mat=mat_brass, subsurf=0, parent=l_root)
            create_sculpted_sphere(f"Prop_LanGlow_{idx_l}", radius=0.105, scale=(0.88, 0.88, 1.18), mat=mat_lan, subsurf=0, outline=0.0, loc=(0, 0, 0.18), parent=l_root, ink_target=False)
            create_loft_mesh(f"Prop_LanCap_{idx_l}", [(0.29, 0.14, 0.14, 0, 0), (0.37, 0.04, 0.04, 0, 0)], segments=14, mat=mat_brass, subsurf=0, parent=l_root)
            for ri in range(4):
                ra = ri * (math.pi / 2.0)
                create_rubber_hose_tube(f"Prop_LanRib_{idx_l}_{ri}", [(math.cos(ra)*0.11, math.sin(ra)*0.11, 0.05), (math.cos(ra)*0.12, math.sin(ra)*0.12, 0.30)], radii=0.012, mat=mat_steel, parent=l_root)

    elif boss_id == "kewpie":
        mat_pin = make_toon_material("Mat_StripedPin", tex_path=os.path.join(tex_dir, "bowling_pin.png"), spec_step=0.40, rim_tint=(0.86, 0.94, 1.0))
        pins: list[bpy.types.Object] = []
        pin_coords = [(2.12, 0.36), (2.40, 0.14), (2.40, 0.58), (2.68, -0.06), (2.68, 0.36), (2.68, 0.78)]
        for idx, (px, py) in enumerate(pin_coords):
            p_obj = create_loft_mesh(
                f"Prop_BowlingPin_{idx}",
                [(0.0, 0.068, 0.068, 0, 0), (0.18, 0.118, 0.118, 0, 0), (0.36, 0.052, 0.052, 0, 0), (0.48, 0.072, 0.072, 0, 0), (0.54, 0.022, 0.022, 0, 0)],
                segments=16, mat=mat_pin, subsurf=1, outline=0.008, loc=(px, py, 0.0), parent=stage_root
            )
            pins.append(p_obj)
        # Hero 7th "STRIKE!" last standing pin that wobbles left-right & topples over in Shot 6!
        last_pin = create_loft_mesh(
            "Prop_LastStandingPin",
            [(0.0, 0.072, 0.072, 0, 0), (0.19, 0.124, 0.124, 0, 0), (0.38, 0.055, 0.055, 0, 0), (0.50, 0.076, 0.076, 0, 0), (0.57, 0.024, 0.024, 0, 0)],
            segments=16, mat=mat_pin, subsurf=1, outline=0.0085, loc=(0.44, 0.14, 0.0), parent=stage_root
        )
        props["pins"] = pins  # type: ignore[assignment]
        props["last_pin"] = last_pin
        # Grounded 3D riveted boiler-room steel curb & overhead brass steam pipe bridging floor to boiler backdrop!
        _create_box_prop("Prop_BoilerCurb", (9.8, 0.42, 0.32), (0.2, 3.25, 0.16), mat_iron, parent=stage_root)
        create_rubber_hose_tube("Prop_BoilerPipeLow", [(-4.4, 3.18, 0.42), (4.4, 3.18, 0.42)], radii=0.085, mat=mat_brass, outline=0.008, parent=stage_root)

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
        max(0.024, fog_lin[0] * 1.10),
        max(0.020, fog_lin[1] * 1.10),
        max(0.030, fog_lin[2] * 1.28),
        1.0,
    )
    w_bg.inputs["Strength"].default_value = 0.18
    wl.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    # --- PER-VENUE PRACTICAL MOTIVATED 50/50 NOIR LIGHTING (UNIQUE POSITIONS PER VENUE, ZERO FLAT FRONT FILL!) ---
    lights: dict[str, bpy.types.Object] = {}

    def add_light(name, ltype, loc, rot, color, energy, size=0.8, spot_deg=54.0, spec=0.16, cast_shadow=False):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.color = color
        ldata.energy = energy
        ldata.use_shadow = cast_shadow
        if hasattr(ldata, "specular_factor"):
            ldata.specular_factor = spec
        if ltype == "SPOT":
            ldata.spot_size = math.radians(spot_deg)
            ldata.spot_blend = 0.35
            ldata.shadow_soft_size = 0.06  # Crisp cast shadows under grounded bodies!
        elif ltype == "AREA":
            ldata.size = size
            ldata.shape = "DISK"
        elif ltype == "POINT":
            ldata.shadow_soft_size = 0.14
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        link_obj(lobj)
        lights[name] = lobj
        return lobj

    palettes = {
        "bertie":  {"key": (1.0, 0.84, 0.56), "rim": (0.28, 0.92, 0.94), "fill": (0.36, 0.72, 0.92), "acc": (1.0, 0.24, 0.18)},
        "charlie": {"key": (0.64, 0.82, 1.0), "rim": (1.0, 0.52, 0.18), "fill": (0.30, 0.52, 0.96), "acc": (1.0, 0.42, 0.12)},
        "desi":    {"key": (0.68, 0.84, 1.0), "rim": (1.0, 0.44, 0.28), "fill": (0.96, 0.70, 0.40), "acc": (1.0, 0.22, 0.22)},
        "tippi":   {"key": (1.0, 0.94, 0.80), "rim": (1.0, 0.92, 0.98), "fill": (0.72, 0.56, 1.0),  "acc": (1.0, 0.84, 0.54)},
        "bessie":  {"key": (1.0, 0.84, 0.96), "rim": (1.0, 0.92, 0.76), "fill": (0.42, 0.88, 1.0),  "acc": (1.0, 0.38, 0.92)},
        "harry":   {"key": (1.0, 0.82, 0.48), "rim": (1.0, 0.72, 0.32), "fill": (0.42, 0.64, 1.0),  "acc": (1.0, 0.52, 0.18)},
        "ivy":     {"key": (0.74, 0.90, 1.0), "rim": (0.76, 0.54, 1.0), "fill": (0.94, 0.76, 0.46), "acc": (0.74, 0.42, 1.0)},
        "kewpie":  {"key": (1.0, 0.76, 0.42), "rim": (0.86, 0.94, 1.0), "fill": (0.48, 0.68, 1.0),  "acc": (1.0, 0.48, 0.14)},
    }
    pal = palettes.get(boss_id, palettes["bertie"])

    # Per-venue motivated key & rim geometry (real dramatic 45-deg noir shadow splits!)
    rig_geom = {
        "bertie":  ((-2.15, -2.05, 4.45), (0.46, -0.44, 0.28), (2.95, 2.35, 3.05), (1.04, 0.0, 2.42)),
        "charlie": ((-2.45, -1.85, 4.70), (0.42, -0.48, 0.24), (2.40, 1.65, 1.65), (1.30, 0.0, 2.55)),
        "desi":    ((2.65, 1.65, 4.55),   (0.54, 0.52, 2.58),  (-2.65, -2.05, 2.65), (0.96, 0.0, -0.78)),
        "tippi":   ((-1.65, -2.45, 4.65), (0.50, -0.34, 0.22), (2.65, 2.45, 3.25), (1.06, 0.0, 2.38)),
        "bessie":  ((-2.10, -2.15, 4.35), (0.48, -0.42, 0.26), (2.60, 2.15, 2.85), (1.08, 0.0, 2.38)),
        "harry":   ((-1.35, -1.45, 4.10), (0.34, -0.34, 0.18), (2.85, 2.35, 3.15), (1.06, 0.0, 2.38)),
        "ivy":     ((-2.35, -1.95, 4.60), (0.44, -0.46, 0.24), (2.75, 2.35, 3.05), (1.04, 0.0, 2.42)),
        "kewpie":  ((-2.05, -2.15, 4.25), (0.48, -0.42, 0.24), (1.85, 2.95, 1.25), (1.42, 0.0, 2.82)),
    }
    k_loc, k_rot, r_loc, r_rot = rig_geom.get(boss_id, rig_geom["bertie"])

    # 1. Crisp 45-degree Off-Axis Noir Key Spot (ONLY shadow-casting light -> ZERO Shadow Buffer Overflow 3386/2048 & 2x faster!)
    add_light("Light_KeySpot", "SPOT", k_loc, k_rot, pal["key"], 1520.0, spot_deg=60.0, spec=0.14, cast_shadow=True)
    # 2. Motivated Rim Spot (strong separation on dark/purple/navy/pink bosses!)
    rim_boost = 2850.0 if boss_id == "bessie" else (2250.0 if boss_id in ("tippi", "harry", "kewpie", "desi") else 1280.0)
    add_light("Light_CrimsonRim", "SPOT", r_loc, r_rot, pal["rim"], rim_boost, spot_deg=68.0, spec=0.22, cast_shadow=False)
    # 3. Cut Side Fill -> true film-noir contrast!
    add_light("Light_CoolFill", "AREA", (-3.8, -2.2, 2.2), (1.20, 0.0, -0.82), pal["fill"], 95.0, size=3.0, spec=0.0, cast_shadow=False)
    # 4. Dynamic Practical Accent Light positioned at each venue's REAL light source!
    acc_loc = {
        "kewpie": (1.45, 2.55, 0.72),   # Fiery rear boiler furnace uplight!
        "bessie": (1.35, 0.72, 1.14),   # Magenta DJ booth neon bar uplight!
        "charlie": (2.18, 0.62, 0.45),  # Glowing copper pot fire-ring embers!
        "tippi": (0.25, -1.75, 0.30),   # Foreground apron theatrical footlight uplight!
        "ivy": (1.25, -0.15, 1.65),     # Tiffany purple-wisteria voltage bounce!
        "harry": (1.28, -0.25, 3.65),   # Overhead garage work cage lamp!
        "desi": (-1.25, -1.65, 1.85),   # Warm apartment window bounce!
    }.get(boss_id, (1.15, -0.35, 1.35))
    acc_energy = {"kewpie": 340.0, "bessie": 320.0, "charlie": 260.0, "tippi": 260.0, "ivy": 140.0, "harry": 220.0}.get(boss_id, 75.0)
    add_light("Light_GoreUnder", "POINT", acc_loc, (0, 0, 0), pal["acc"], acc_energy, spec=0.0, cast_shadow=False)
    # 5. Subtle Rear Horizon Floor Bounce
    add_light("Light_HorizonFill", "AREA", (0.0, 4.2, 2.4), (0.65, 0.0, 3.14), pal["fill"], 140.0, size=6.0, spec=0.0, cast_shadow=False)

    # 6. Smoky 3D Volumetric Spotlight Cones (depth-faded near camera so f2 close-ups stay velvety black!)
    beam_mat_key = make_volumetric_beam_material(f"Mat_VolKey_{boss_id}", pal["key"], alpha=0.095)
    beam_key = create_loft_mesh(
        f"VolBeam_Key_{boss_id}",
        [(0.0, 2.25, 2.25, 0, 0), (4.8, 0.24, 0.24, 0, 0)],
        segments=24, mat=beam_mat_key, cap_bottom=False, cap_top=False, subsurf=0, outline=0.0,
        loc=(-0.25, 0.55, 0.15), rot=(0.12, -0.26, 0.0), parent=stage_root, ink_target=False
    )
    beam_key.visible_shadow = False

    beam_mat_rim = make_volumetric_beam_material(f"Mat_VolRim_{boss_id}", pal["rim"], alpha=0.072)
    beam_rim = create_loft_mesh(
        f"VolBeam_Rim_{boss_id}",
        [(0.0, 1.95, 1.95, 0, 0), (4.4, 0.20, 0.20, 0, 0)],
        segments=24, mat=beam_mat_rim, cap_bottom=False, cap_top=False, subsurf=0, outline=0.0,
        loc=(1.55, 1.15, 0.20), rot=(-0.18, 0.34, 0.0), parent=stage_root, ink_target=False
    )
    beam_rim.visible_shadow = False

    return {"stage": stage_root, "props": props, **lights}
