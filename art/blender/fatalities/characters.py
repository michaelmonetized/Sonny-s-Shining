"""
Expressive, turnaround-faithful 3D 1930s cartoon character rigs for Sonny and all 8 bosses
(matched to art/reference/*-turnaround.jpeg), plus all 8 boss-specific fatality kill weapons.

Coordinate convention:
- Each character is authored facing local -Y (front), standing on Z=0.
- Root rotation_z = +1.35 rad turns Sonny toward +X (boss) with a slight heroic turn to camera.
- Root rotation_z = -1.35 rad turns Boss toward -X (Sonny) with a slight dramatic turn to camera.
"""

from __future__ import annotations

import math
import os
import bpy
from materials import (
    get_ink_outline_material,
    hex_to_linear,
    make_blood_material,
    make_bone_material,
    make_emissive_material,
    make_eye_material,
    make_toon_material,
)
from mesh_utils import (
    create_cartoon_eye,
    create_cartoon_glove,
    create_empty,
    create_loft_mesh,
    create_rubber_hose_tube,
    create_sculpted_sphere,
)


def _tex(tex_dir: str, name: str) -> str:
    return os.path.join(tex_dir, name)


# ---------------------------------------------------------------------------
# SONNY (Lanky caramel-and-cream hound, bowling shirt, suspenders, gloves, frayed towel)
# ---------------------------------------------------------------------------

def build_sonny(tex_dir: str, boss_id: str, rim_rgb: tuple[float, float, float]) -> dict[str, bpy.types.Object]:
    mat_fur = make_toon_material("Sonny_Fur", "#c9853e", roughness=0.58, rim_tint=rim_rgb, rim_strength=0.28)
    mat_muzzle = make_toon_material("Sonny_Muzzle", "#f5e7c8", roughness=0.52, rim_tint=rim_rgb, rim_strength=0.22)
    mat_ear_tip = make_toon_material("Sonny_EarDark", "#5a321a", roughness=0.62, rim_tint=rim_rgb, rim_strength=0.18)
    mat_shirt = make_toon_material(
        "Sonny_Shirt", tex_path=_tex(tex_dir, "sonny_shirt.png"), roughness=0.62, rim_tint=rim_rgb, rim_strength=0.24
    )
    mat_sleeve = make_toon_material("Sonny_SleeveCream", "#f2e7ce", roughness=0.60, rim_tint=rim_rgb, rim_strength=0.22)
    mat_mouth_in = make_toon_material("Sonny_MouthDark", "#2a080d", roughness=0.55, cel_blend=0.8)
    mat_pants = make_toon_material("Sonny_Pants", "#3e4046", roughness=0.68, rim_tint=rim_rgb, rim_strength=0.20)
    mat_burgundy = make_toon_material("Sonny_Burgundy", "#76202e", roughness=0.56, rim_tint=rim_rgb, rim_strength=0.26)
    mat_glove = make_toon_material("Sonny_Glove", "#f6f1e4", roughness=0.42, rim_tint=rim_rgb, rim_strength=0.25)
    mat_shoe_cream = make_toon_material("Sonny_ShoeCream", "#f2e6cc", roughness=0.36, coat_weight=0.35, rim_tint=rim_rgb)
    mat_nose = make_toon_material("Sonny_Nose", "#120e0f", roughness=0.12, coat_weight=0.95, cel_blend=0.25)
    mat_sclera = make_eye_material("Sonny_Sclera", "#fcf9f0", emissive=0.14)
    mat_pupil = make_eye_material("Sonny_Pupil", "#0b0809", emissive=0.0)
    mat_teeth = make_eye_material("Sonny_Teeth", "#fbf5e6", emissive=0.06)
    mat_tongue = make_toon_material("Sonny_Tongue", "#c43844", roughness=0.28, coat_weight=0.5)
    mat_ink = get_ink_outline_material()

    root = create_empty("Sonny_Root", loc=(-1.65, 0.25, 0.0), rot=(0.0, 0.0, 1.32))
    pelvis = create_empty("Sonny_Pelvis", loc=(0.0, 0.0, 0.78), parent=root)
    torso = create_empty("Sonny_TorsoPivot", loc=(0.0, 0.0, 0.06), parent=pelvis)

    # Legs (rubber-hose charcoal slacks + oxblood/cream saddle shoes)
    for side_name, sx in (("L", -0.15), ("R", 0.15)):
        leg_pts = [
            (sx, 0.0, 0.02),
            (sx * 1.15, -0.06 if side_name == "R" else 0.05, -0.34),
            (sx * 1.08, -0.04 if side_name == "R" else 0.08, -0.68),
        ]
        create_rubber_hose_tube(
            f"Sonny_Leg_{side_name}", leg_pts, radii=[0.095, 0.082, 0.075], mat=mat_pants, outline=0.015, parent=pelvis
        )
        # Saddle shoe (cream vamp + burgundy saddle + dark sole)
        shoe_loc = (sx * 1.08, -0.10 if side_name == "R" else 0.02, -0.72)
        create_sculpted_sphere(
            f"Sonny_Shoe_{side_name}", radius=0.11, scale=(0.95, 1.65, 0.58), mat=mat_shoe_cream, loc=shoe_loc, parent=pelvis
        )
        create_sculpted_sphere(
            f"Sonny_ShoeSaddle_{side_name}",
            radius=0.095,
            scale=(1.02, 0.72, 0.62),
            mat=mat_burgundy,
            loc=(shoe_loc[0], shoe_loc[1] + 0.03, shoe_loc[2] + 0.015),
            parent=pelvis,
        )

    # Pelvis / Slacks upper hips
    create_loft_mesh(
        "Sonny_Hips",
        [
            (-0.08, 0.22, 0.17, 0, 0),
            (0.02, 0.24, 0.18, 0, 0),
            (0.11, 0.21, 0.16, 0, 0),
        ],
        segments=22,
        mat=mat_pants,
        subsurf=2,
        outline=0.016,
        parent=pelvis,
    )

    # Frayed burgundy towel hanging from rear hip pocket like a tail!
    towel_hip = create_rubber_hose_tube(
        "Sonny_HipTowel",
        [(0.12, 0.14, 0.05), (0.20, 0.28, -0.05), (0.24, 0.36, -0.24), (0.20, 0.42, -0.38)],
        radii=[0.045, 0.068, 0.085, 0.03],
        mat=mat_burgundy,
        outline=0.012,
        parent=pelvis,
    )
    # Hound tail peeking out behind
    create_rubber_hose_tube(
        "Sonny_Tail",
        [(0.0, 0.16, -0.02), (0.0, 0.30, -0.14), (-0.02, 0.38, -0.26)],
        radii=[0.045, 0.035, 0.016],
        mat=mat_fur,
        outline=0.011,
        parent=pelvis,
    )

    # Bowling shirt torso (lanky pear shape with clean front UV for "Sonny" script & suspenders)
    create_loft_mesh(
        "Sonny_Chest",
        [
            (0.00, 0.20, 0.155, 0, 0),
            (0.14, 0.23, 0.175, 0, -0.01),
            (0.32, 0.25, 0.185, 0, -0.01),
            (0.49, 0.24, 0.175, 0, 0.0),
            (0.58, 0.14, 0.125, 0, 0.0),
        ],
        segments=26,
        mat=mat_shirt,
        subsurf=2,
        outline=0.016,
        parent=torso,
    )

    # Neck
    create_loft_mesh(
        "Sonny_Neck",
        [
            (0.56, 0.095, 0.095, 0, 0),
            (0.68, 0.082, 0.085, 0, -0.01),
            (0.75, 0.088, 0.088, 0, -0.01),
        ],
        segments=18,
        mat=mat_fur,
        subsurf=1,
        outline=0.012,
        parent=torso,
    )

    # --- HEAD (Expressive hound cranium, heavy brows, elongated cream muzzle, glossy black nose, articulated jaw!) ---
    head = create_empty("Sonny_Head", loc=(0.0, -0.02, 0.78), parent=torso)

    # Cranium (caramel fur dome tapering nicely to cheeks)
    create_loft_mesh(
        "Sonny_Cranium",
        [
            (-0.04, 0.14, 0.15, 0, 0.02),
            (0.06, 0.18, 0.19, 0, 0.01),
            (0.19, 0.195, 0.20, 0, 0.01),
            (0.30, 0.165, 0.175, 0, 0.02),
            (0.37, 0.10, 0.11, 0, 0.02),
        ],
        segments=24,
        mat=mat_fur,
        subsurf=2,
        outline=0.016,
        parent=head,
    )

    # Elongated sculpted cream hound muzzle protruding along -Y
    create_sculpted_sphere(
        "Sonny_MuzzleUpper",
        radius=0.14,
        scale=(0.96, 1.55, 0.68),
        mat=mat_muzzle,
        subsurf=2,
        outline=0.015,
        loc=(0.0, -0.25, 0.085),
        rot=(0.08, 0.0, 0.0),
        parent=head,
    )
    # Sculpted rounded muzzle cheeks (gives Sonny that classic 1930s grin/snarl curve!)
    for side_n, cx in (("L", -0.105), ("R", 0.105)):
        create_sculpted_sphere(
            f"Sonny_Cheek_{side_n}",
            radius=0.085,
            scale=(1.05, 1.12, 0.85),
            mat=mat_muzzle,
            subsurf=1,
            outline=0.012,
            loc=(cx, -0.15, 0.065),
            parent=head,
        )

    # Big shiny black hound nose at tip of snout
    create_sculpted_sphere(
        "Sonny_Nose",
        radius=0.068,
        scale=(1.15, 0.88, 0.82),
        mat=mat_nose,
        subsurf=1,
        outline=0.011,
        loc=(0.0, -0.455, 0.125),
        parent=head,
    )

    # Upper canine teeth row (visible when Sonny snarls!)
    for ti, tx in enumerate((-0.075, -0.04, 0.0, 0.04, 0.075)):
        is_fang = abs(tx) > 0.06
        create_sculpted_sphere(
            f"Sonny_Tooth_{ti}",
            radius=0.018 if is_fang else 0.016,
            scale=(0.75, 0.65, 1.55 if is_fang else 1.15),
            mat=mat_teeth,
            subsurf=0,
            outline=0.005,
            loc=(tx, -0.34 + abs(tx) * 0.55, 0.018),
            parent=head,
        )

    # Recessed dark mouth interior so Sonny's open snarl has real depth!
    create_sculpted_sphere(
        "Sonny_MouthCavity",
        radius=0.095,
        scale=(0.82, 1.15, 0.55),
        mat=mat_mouth_in,
        subsurf=1,
        outline=0.0,
        loc=(0.0, -0.22, 0.03),
        parent=head,
    )

    # Articulated Lower Jaw + Tongue
    jaw = create_empty("Sonny_Jaw", loc=(0.0, -0.11, 0.02), parent=head)
    create_sculpted_sphere(
        "Sonny_LowerJaw",
        radius=0.102,
        scale=(0.86, 1.32, 0.44),
        mat=mat_muzzle,
        subsurf=1,
        outline=0.013,
        loc=(0.0, -0.13, -0.035),
        parent=jaw,
    )
    create_sculpted_sphere(
        "Sonny_Tongue",
        radius=0.052,
        scale=(0.92, 1.25, 0.32),
        mat=mat_tongue,
        subsurf=1,
        outline=0.0,
        loc=(0.0, -0.14, 0.002),
        parent=jaw,
    )

    # Expressive heavy-lidded cartoon eyes (slightly angled forward on snout bridge)
    eye_l = create_cartoon_eye(
        "Sonny_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.074, lid_droop=0.38, loc=(-0.068, -0.175, 0.205), parent=head
    )
    eye_r = create_cartoon_eye(
        "Sonny_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.074, lid_droop=0.38, loc=(0.068, -0.175, 0.205), parent=head
    )

    # Thick expressive black cartoon eyebrows (furrow aggressively in Shot 2A snarl!)
    brow_l = create_sculpted_sphere(
        "Sonny_BrowL", radius=0.025, scale=(2.8, 0.85, 0.85), mat=mat_nose, subsurf=0, outline=0.0,
        loc=(-0.078, -0.215, 0.295), rot=(0.0, 0.16, 0.15), parent=head
    )
    brow_r = create_sculpted_sphere(
        "Sonny_BrowR", radius=0.025, scale=(2.8, 0.85, 0.85), mat=mat_nose, subsurf=0, outline=0.0,
        loc=(0.078, -0.215, 0.295), rot=(0.0, -0.16, -0.15), parent=head
    )

    # Smooth sculpted teardrop floppy hound ears (rounded tips, dark patches — zero flat tube caps!)
    ears = []
    for side_n, sx in (("L", -0.175), ("R", 0.175)):
        ear_pivot = create_empty(f"Sonny_EarPivot_{side_n}", loc=(sx, 0.03, 0.25), parent=head)
        ear_rings = [
            (-0.46, 0.042, 0.026, sx * 0.32, 0.02),
            (-0.34, 0.072, 0.042, sx * 0.46, 0.03),
            (-0.18, 0.068, 0.044, sx * 0.42, 0.02),
            (-0.04, 0.046, 0.038, sx * 0.18, 0.01),
            (0.02, 0.026, 0.026, 0.0, 0.0),
        ]
        create_loft_mesh(
            f"Sonny_Ear_{side_n}", ear_rings, segments=18, mat=mat_ear_tip, subsurf=2, outline=0.012, parent=ear_pivot
        )
        ears.append(ear_pivot)

    # --- ARMS (Clean cream sleeves + burgundy cuffs + lanky caramel rubber-hose arms + 4-fingered white gloves) ---
    arm_r_pivot = create_empty("Sonny_ArmR", loc=(0.24, -0.02, 0.44), parent=torso)
    create_sculpted_sphere(
        "Sonny_SleeveR", radius=0.105, scale=(1.15, 0.95, 0.92), mat=mat_sleeve, subsurf=1, outline=0.012,
        loc=(0.04, -0.02, 0.0), parent=arm_r_pivot
    )
    create_sculpted_sphere(
        "Sonny_SleeveCuffR", radius=0.088, scale=(0.45, 0.98, 0.98), mat=mat_burgundy, subsurf=0, outline=0.008,
        loc=(0.13, -0.04, -0.02), parent=arm_r_pivot
    )
    create_rubber_hose_tube(
        "Sonny_ForearmR",
        [(0.06, -0.02, 0.0), (0.14, -0.26, -0.08), (0.04, -0.58, -0.02)],
        radii=[0.044, 0.040, 0.038],
        mat=mat_fur,
        outline=0.012,
        parent=arm_r_pivot,
    )
    hand_r = create_cartoon_glove(
        "Sonny_HandR", mat_glove, mat_ink, side=1, scale=1.08, fist=0.85,
        loc=(0.04, -0.60, -0.02), rot=(math.pi / 2, 0.0, 0.0), parent=arm_r_pivot
    )

    arm_l_pivot = create_empty("Sonny_ArmL", loc=(-0.24, -0.02, 0.44), parent=torso)
    create_sculpted_sphere(
        "Sonny_SleeveL", radius=0.105, scale=(1.15, 0.95, 0.92), mat=mat_sleeve, subsurf=1, outline=0.012,
        loc=(-0.04, -0.02, 0.0), parent=arm_l_pivot
    )
    create_sculpted_sphere(
        "Sonny_SleeveCuffL", radius=0.088, scale=(0.45, 0.98, 0.98), mat=mat_burgundy, subsurf=0, outline=0.008,
        loc=(-0.13, -0.04, -0.02), parent=arm_l_pivot
    )
    create_rubber_hose_tube(
        "Sonny_ForearmL",
        [(-0.06, -0.02, 0.0), (-0.18, -0.14, -0.20), (-0.12, -0.34, -0.30)],
        radii=[0.044, 0.040, 0.038],
        mat=mat_fur,
        outline=0.012,
        parent=arm_l_pivot,
    )
    hand_l = create_cartoon_glove(
        "Sonny_HandL", mat_glove, mat_ink, side=-1, scale=1.02, fist=0.35,
        loc=(-0.12, -0.36, -0.30), rot=(1.35, 0.0, 0.25), parent=arm_l_pivot
    )
    # Towel held in left hand during Shot 6 cheek wipe (hidden until Shot 6!)
    wipe_towel = create_sculpted_sphere(
        "Sonny_WipeTowel", radius=0.095, scale=(0.85, 0.55, 1.35), mat=mat_burgundy,
        subsurf=1, outline=0.010, loc=(0.0, -0.06, 0.08), parent=hand_l
    )
    wipe_towel.scale = (0.001, 0.001, 0.001)

    # --- BOSS-SPECIFIC KILL WEAPON ATTACHED TO SONNY'S RIGHT GLOVE ---
    weapon = build_weapon(boss_id, rim_rgb, parent=hand_r)

    return {
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "head": head,
        "jaw": jaw,
        "eye_l_lid": eye_l["lid"],
        "eye_r_lid": eye_r["lid"],
        "brow_l": brow_l,
        "brow_r": brow_r,
        "ear_l": ears[0],
        "ear_r": ears[1],
        "arm_r": arm_r_pivot,
        "arm_l": arm_l_pivot,
        "hand_r": hand_r,
        "hand_l": hand_l,
        "weapon": weapon,
        "hip_towel": towel_hip,
        "wipe_towel": wipe_towel,
    }


def build_weapon(boss_id: str, rim_rgb: tuple[float, float, float], parent: bpy.types.Object) -> bpy.types.Object:
    """Builds the iconic high-detail 3D kill weapon for each boss's signature fatality."""
    w_root = create_empty(f"Weapon_{boss_id}", loc=(0.0, 0.0, 0.14), parent=parent)
    mat_steel = make_toon_material(
        "Mat_WeaponSteel", "#cfd8e0", roughness=0.16, metallic=0.92, cel_blend=0.22, coat_weight=0.75, rim_tint=rim_rgb
    )
    mat_dark_steel = make_toon_material(
        "Mat_WeaponDarkSteel", "#2a3038", roughness=0.25, metallic=0.88, cel_blend=0.25, rim_tint=rim_rgb
    )
    mat_brass = make_toon_material(
        "Mat_WeaponBrass", "#dfa83a", roughness=0.22, metallic=0.88, cel_blend=0.28, rim_tint=rim_rgb
    )
    mat_wood = make_toon_material("Mat_WeaponWood", "#5e361c", roughness=0.58, rim_tint=rim_rgb)
    mat_blood = make_blood_material()

    if boss_id == "bertie":
        # Jagged shattered emerald champagne bottle (LAST CALL)
        mat_glass = make_toon_material(
            "Mat_EmeraldBottle", "#1e7a34", roughness=0.08, metallic=0.1, cel_blend=0.25, coat_weight=1.0, rim_tint=rim_rgb
        )
        create_loft_mesh(
            "Weapon_Bottle",
            [
                (-0.08, 0.036, 0.036, 0, 0),
                (0.12, 0.042, 0.042, 0, 0),
                (0.24, 0.115, 0.115, 0, 0),
                (0.42, 0.122, 0.122, 0, 0),
                (0.56, 0.095, 0.045, 0.03, 0),
                (0.68, 0.025, 0.012, 0.05, 0),
            ],
            segments=18, mat=mat_glass, subsurf=1, outline=0.011, parent=w_root
        )
        # Gold foil neck wrap & blood-tipped jagged shards
        create_loft_mesh(
            "Weapon_BottleFoil",
            [(-0.02, 0.043, 0.043, 0, 0), (0.10, 0.046, 0.046, 0, 0)],
            segments=16, mat=mat_brass, subsurf=0, outline=0.008, parent=w_root
        )
        for si, ang in enumerate((0.0, 1.4, 2.7, 4.1, 5.2)):
            create_loft_mesh(
                f"Weapon_Shard_{si}",
                [(0.40, 0.038, 0.012, 0, 0), (0.64 + (si % 2) * 0.08, 0.006, 0.004, 0, 0)],
                segments=8, mat=mat_glass if si % 2 == 0 else mat_blood, subsurf=0, outline=0.006,
                loc=(math.cos(ang) * 0.085, math.sin(ang) * 0.085, 0.0), rot=(0, 0, ang), parent=w_root
            )

    elif boss_id == "charlie":
        # Massive gleaming steel butcher cleaver (SPECIAL OF THE DAY)
        create_loft_mesh(
            "Weapon_CleaverHandle",
            [(-0.14, 0.034, 0.026, 0, 0), (0.12, 0.038, 0.028, 0, 0)],
            segments=14, mat=mat_wood, subsurf=1, outline=0.009, parent=w_root
        )
        create_loft_mesh(
            "Weapon_CleaverBlade",
            [
                (0.10, 0.012, 0.14, 0, -0.05),
                (0.38, 0.012, 0.19, 0, -0.07),
                (0.68, 0.010, 0.21, 0, -0.08),
                (0.72, 0.006, 0.18, 0, -0.07),
            ],
            segments=12, mat=mat_steel, subsurf=0, outline=0.011, parent=w_root
        )
        # Blood-red razor edge gleam
        create_sculpted_sphere(
            "Weapon_CleaverEdge", radius=0.018, scale=(0.45, 0.65, 16.0), mat=mat_blood,
            subsurf=0, outline=0.0, loc=(0.0, -0.25, 0.42), parent=w_root
        )

    elif boss_id == "desi":
        # Taut coiled razor clothesline steel cable + brass handles (LINE DRY)
        create_rubber_hose_tube(
            "Weapon_CableLoop",
            [(-0.32, 0.0, 0.02), (-0.18, -0.22, 0.24), (0.0, -0.34, 0.44), (0.22, -0.20, 0.26), (0.34, 0.02, 0.05)],
            radii=0.016, mat=mat_steel, outline=0.007, parent=w_root
        )
        for hx in (-0.32, 0.34):
            create_sculpted_sphere(
                f"Weapon_CableGrip_{hx}", radius=0.048, scale=(0.8, 0.8, 1.4), mat=mat_brass,
                loc=(hx, 0.0, 0.04), parent=w_root
            )

    elif boss_id == "tippi":
        # Gleaming chrome cabaret spotlight pole with sharpened spear finial (LAST DANCE)
        create_loft_mesh(
            "Weapon_Pole",
            [
                (-0.45, 0.036, 0.036, 0, 0),
                (0.85, 0.036, 0.036, 0, 0),
                (1.12, 0.052, 0.052, 0, 0),
                (1.38, 0.006, 0.006, 0, 0),
            ],
            segments=18, mat=mat_steel, subsurf=0, outline=0.011, parent=w_root
        )

    elif boss_id == "bessie":
        # Jagged shattered 78-RPM black vinyl saw disc with crimson center label (FINAL SPIN)
        mat_vinyl = make_toon_material("Mat_VinylDisc", "#131218", roughness=0.14, coat_weight=0.95, cel_blend=0.25)
        mat_label = make_toon_material("Mat_VinylLabel", "#d4263a", roughness=0.4)
        create_loft_mesh(
            "Weapon_VinylDisc",
            [
                (0.0, 0.32, 0.32, 0, 0),
                (0.018, 0.32, 0.32, 0, 0),
            ],
            segments=28, mat=mat_vinyl, subsurf=0, outline=0.012, loc=(0.0, -0.02, 0.32), rot=(math.pi / 2, 0, 0), parent=w_root
        )
        create_sculpted_sphere(
            "Weapon_VinylLabel", radius=0.105, scale=(1.0, 0.22, 1.0), mat=mat_label,
            subsurf=0, outline=0.0, loc=(0.0, -0.02, 0.32), parent=w_root
        )

    elif boss_id == "harry":
        # Heavy serrated steel garage tow-hook & linked chain (CHOP SHOP CHOP)
        create_rubber_hose_tube(
            "Weapon_TowHook",
            [(0.0, 0.0, 0.0), (0.0, 0.0, 0.34), (0.14, -0.06, 0.56), (0.04, -0.14, 0.72), (-0.12, -0.10, 0.62)],
            radii=[0.048, 0.046, 0.042, 0.032, 0.012], mat=mat_steel, outline=0.012, parent=w_root
        )
        for ci in range(4):
            create_sculpted_sphere(
                f"Weapon_ChainLink_{ci}", radius=0.048, scale=(0.6, 1.0, 1.35), mat=mat_dark_steel,
                subsurf=0, outline=0.008, loc=(0.0, 0.0, -0.08 - ci * 0.09), rot=(0, 0, (ci % 2) * 1.57), parent=w_root
            )

    elif boss_id == "ivy":
        # Live jagged brass & glowing stained-glass Tiffany lamp (LIGHTS OUT)
        mat_tiffany = make_emissive_material("Mat_TiffanyGlow", "#4ce0c8", strength=4.2)
        create_loft_mesh(
            "Weapon_LampStem",
            [(-0.12, 0.028, 0.028, 0, 0), (0.44, 0.026, 0.026, 0, 0)],
            segments=14, mat=mat_brass, subsurf=0, outline=0.009, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LampShade",
            [
                (0.38, 0.24, 0.24, 0, 0),
                (0.50, 0.21, 0.21, 0, 0),
                (0.60, 0.09, 0.09, 0, 0),
                (0.66, 0.02, 0.02, 0, 0),
            ],
            segments=16, mat=mat_tiffany, subsurf=0, outline=0.012, parent=w_root
        )

    elif boss_id == "kewpie":
        # Heavy smoking steel Bowling Ball Launcher cannon with brass muzzle ring (PERFECT 300)
        create_loft_mesh(
            "Weapon_LauncherBarrel",
            [
                (-0.18, 0.135, 0.135, 0, 0),
                (0.45, 0.155, 0.155, 0, 0),
                (0.84, 0.175, 0.175, 0, 0),
                (0.92, 0.195, 0.195, 0, 0),
            ],
            segments=22, mat=mat_dark_steel, subsurf=0, outline=0.014, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherRing",
            [(0.82, 0.195, 0.195, 0, 0), (0.93, 0.205, 0.205, 0, 0)],
            segments=22, mat=mat_brass, subsurf=0, outline=0.010, parent=w_root
        )
        # Black bowling ball peeking out of the muzzle
        create_sculpted_sphere(
            "Weapon_LauncherBall", radius=0.145, mat=make_toon_material("Mat_BowlingBall", "#12141a", roughness=0.08, coat_weight=1.0),
            subsurf=1, outline=0.009, loc=(0.0, 0.0, 0.88), parent=w_root
        )

    return w_root


# ---------------------------------------------------------------------------
# ALL 8 BOSSES (Turnaround-faithful sculpted rigs with terror eyes, jaw, trauma split & collapse)
# ---------------------------------------------------------------------------

def build_boss(boss_id: str, tex_dir: str, rim_rgb: tuple[float, float, float]) -> dict[str, bpy.types.Object]:
    """
    Returns an articulated boss rig dictionary with uniform animation handles:
    root, pelvis, torso, upper_chest (splits/ruptures on trauma!), head, jaw,
    eye_l_lid, eye_r_lid, eye_l_pupil, eye_r_pupil, arm_l, arm_r, ribcage_anchor, extra
    """
    root = create_empty(f"Boss_{boss_id}_Root", loc=(1.05, -0.05, 0.0), rot=(0.0, 0.0, -1.34))
    pelvis = create_empty(f"Boss_{boss_id}_Pelvis", loc=(0.0, 0.0, 0.82), parent=root)
    torso = create_empty(f"Boss_{boss_id}_Torso", loc=(0.0, 0.0, 0.0), parent=pelvis)
    upper_chest = create_empty(f"Boss_{boss_id}_UpperChest", loc=(0.0, 0.0, 0.42), parent=torso)

    mat_sclera = make_eye_material(f"{boss_id}_Sclera", "#fffdf5", emissive=0.18)
    mat_yellow_eye = make_eye_material(f"{boss_id}_YellowEye", "#ffd43b", emissive=0.45)
    mat_pupil = make_eye_material(f"{boss_id}_Pupil", "#0a0708", emissive=0.0)
    mat_teeth = make_eye_material(f"{boss_id}_Teeth", "#f8f0dc", emissive=0.08)
    mat_blood = make_blood_material()
    mat_bone = make_bone_material()
    mat_ink = get_ink_outline_material()

    # Exposed sculpted ribcage hidden inside chest until impact trauma!
    rib_anchor = create_empty(f"Boss_{boss_id}_Ribcage", loc=(0.0, -0.18, 0.10), parent=upper_chest)
    for ri, rz in enumerate((-0.14, -0.04, 0.06, 0.16)):
        for side_s in (-1.0, 1.0):
            pts = [
                (0.0, 0.08, rz),
                (side_s * 0.16, -0.02, rz + 0.02),
                (side_s * 0.22, -0.16, rz - 0.01),
                (side_s * 0.10, -0.22, rz - 0.02),
            ]
            create_rubber_hose_tube(
                f"Boss_{boss_id}_Rib_{ri}_{'L' if side_s < 0 else 'R'}",
                pts, radii=[0.024, 0.028, 0.024, 0.014], mat=mat_bone, outline=0.008, parent=rib_anchor
            )
    # Wet pulsing crimson heart/cavity core inside ribs
    create_sculpted_sphere(
        f"Boss_{boss_id}_WoundCore", radius=0.18, scale=(1.1, 0.85, 1.25), mat=mat_blood,
        subsurf=1, outline=0.0, loc=(0.0, -0.02, 0.02), parent=rib_anchor
    )
    rib_anchor.scale = (0.001, 0.001, 0.001)

    extra: dict[str, bpy.types.Object] = {}
    head = create_empty(f"Boss_{boss_id}_Head", loc=(0.0, -0.04, 0.60), parent=upper_chest)
    jaw = create_empty(f"Boss_{boss_id}_Jaw", loc=(0.0, -0.14, -0.04), parent=head)
    arm_l = create_empty(f"Boss_{boss_id}_ArmL", loc=(-0.46, 0.0, 0.30), parent=upper_chest)
    arm_r = create_empty(f"Boss_{boss_id}_ArmR", loc=(0.46, 0.0, 0.30), parent=upper_chest)

    if boss_id == "bertie":
        # Heavy grizzly bear bartender: brown fur, grey muzzle, pinstripe vest, bowtie, REAL cream apron, raised bear arms!
        mat_fur = make_toon_material("Bertie_Fur", "#582f1c", roughness=0.65, rim_tint=rim_rgb, rim_strength=0.32)
        mat_muzzle = make_toon_material("Bertie_Muzzle", "#aba59d", roughness=0.58, rim_tint=rim_rgb, rim_strength=0.22)
        mat_vest = make_toon_material("Bertie_Vest", tex_path=_tex(tex_dir, "bertie_vest.png"), roughness=0.58, rim_tint=rim_rgb)
        mat_apron = make_toon_material("Bertie_Apron", "#f0e6d0", roughness=0.62, rim_tint=rim_rgb, rim_strength=0.25)
        mat_shirt = make_toon_material("Bertie_Shirt", "#f3ebd6", roughness=0.55, rim_tint=rim_rgb)
        mat_gold = make_toon_material("Bertie_Gold", "#e0aa36", roughness=0.26, metallic=0.82, cel_blend=0.32)
        mat_black = make_toon_material("Bertie_Black", "#121014", roughness=0.38, coat_weight=0.45)
        mat_mouth_in = make_toon_material("Bertie_MouthDark", "#24060a", roughness=0.6, cel_blend=0.8)

        # Bear legs & clawed paws
        for sn, sx in (("L", -0.22), ("R", 0.22)):
            create_rubber_hose_tube(
                f"Bertie_Leg_{sn}", [(sx, 0, 0.05), (sx * 1.1, -0.02, -0.40), (sx * 1.15, -0.05, -0.74)],
                radii=[0.16, 0.14, 0.13], mat=mat_fur, outline=0.016, parent=pelvis
            )
            create_sculpted_sphere(
                f"Bertie_Paw_{sn}", radius=0.14, scale=(1.1, 1.45, 0.55), mat=mat_fur,
                loc=(sx * 1.15, -0.14, -0.76), parent=pelvis
            )
        # Draped cream bartender apron wrapping lower belly (NOT a second striped ball!)
        create_loft_mesh(
            "Bertie_ApronSkirt",
            [
                (-0.34, 0.52, 0.44, 0, -0.03),
                (-0.08, 0.54, 0.46, 0, -0.04),
                (0.22, 0.53, 0.45, 0, -0.04),
                (0.42, 0.49, 0.41, 0, -0.02),
            ],
            segments=28, mat=mat_apron, subsurf=2, outline=0.017, parent=torso
        )
        # Seamless burly upper chest in black pinstripe vest flowing smoothly from the apron waist!
        create_loft_mesh(
            "Bertie_UpperTorso",
            [
                (-0.06, 0.50, 0.42, 0, -0.03),
                (0.14, 0.54, 0.44, 0, -0.03),
                (0.36, 0.48, 0.40, 0, -0.01),
                (0.50, 0.30, 0.25, 0, 0.0),
            ],
            segments=28, mat=mat_vest, subsurf=2, outline=0.017, parent=upper_chest
        )
        # Apron waist tie sash
        create_loft_mesh(
            "Bertie_ApronSash",
            [(0.38, 0.525, 0.445, 0, -0.03), (0.45, 0.525, 0.445, 0, -0.03)],
            segments=26, mat=mat_apron, subsurf=0, outline=0.010, parent=torso
        )
        # Classic black bow tie
        for bx, brot in ((-0.09, 0.22), (0.09, -0.22)):
            create_sculpted_sphere(
                f"Bertie_Bow_{bx}", radius=0.082, scale=(1.2, 0.45, 0.72), mat=mat_black,
                loc=(bx, -0.36, 0.45), rot=(0, brot, 0), parent=upper_chest
            )
        # Massive burly rolled-sleeve bear arms reaching FORWARD defensively!
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.48, -0.04, 0.32)
            create_sculpted_sphere(
                f"Bertie_Shoulder_{sn}", radius=0.175, scale=(1.05, 1.05, 1.1), mat=mat_shirt, loc=(0, 0, 0), parent=arm_p
            )
            create_sculpted_sphere(
                f"Bertie_GoldBand_{sn}", radius=0.15, scale=(1.02, 1.02, 0.22), mat=mat_gold, loc=(sx * 0.04, -0.10, -0.12), parent=arm_p
            )
            create_rubber_hose_tube(
                f"Bertie_Arm_{sn}", [(0, -0.04, -0.06), (sx * 0.14, -0.30, -0.18), (sx * 0.06, -0.56, -0.08)],
                radii=[0.125, 0.115, 0.105], mat=mat_fur, outline=0.015, parent=arm_p
            )
            create_sculpted_sphere(
                f"Bertie_Hand_{sn}", radius=0.12, scale=(1.05, 1.15, 0.88), mat=mat_fur,
                loc=(sx * 0.06, -0.62, -0.08), parent=arm_p
            )
        # Grizzly head + round bear ears + grey muzzle + dark mouth cavity + expressive brows & terror eyes!
        head.location = (0.0, -0.04, 0.58)
        create_sculpted_sphere("Bertie_Skull", radius=0.30, scale=(1.08, 1.02, 1.04), mat=mat_fur, subsurf=2, outline=0.017, loc=(0, 0, 0.14), parent=head)
        for sn, ex in (("L", -0.22), ("R", 0.22)):
            create_sculpted_sphere(f"Bertie_Ear_{sn}", radius=0.09, scale=(0.95, 0.55, 0.95), mat=mat_fur, loc=(ex, 0.02, 0.36), parent=head)
        create_sculpted_sphere("Bertie_Muzzle", radius=0.16, scale=(1.14, 1.18, 0.78), mat=mat_muzzle, subsurf=2, outline=0.014, loc=(0, -0.24, 0.10), parent=head)
        create_sculpted_sphere("Bertie_Nose", radius=0.072, scale=(1.25, 0.82, 0.76), mat=mat_black, loc=(0, -0.41, 0.15), parent=head)
        # Recessed dark mouth interior so screaming jaw looks deep and horrifying!
        create_sculpted_sphere("Bertie_MouthCavity", radius=0.125, scale=(1.02, 0.95, 0.78), mat=mat_mouth_in, subsurf=1, outline=0.0, loc=(0, -0.24, 0.02), parent=head)
        # Terrified arched black eyebrows
        for sn, bx, brot in (("L", -0.105, -0.35), ("R", 0.105, 0.35)):
            create_sculpted_sphere(
                f"Bertie_Brow_{sn}", radius=0.024, scale=(2.5, 0.8, 0.8), mat=mat_black, subsurf=0, outline=0.0,
                loc=(bx, -0.28, 0.32), rot=(0.0, brot, 0.0), parent=head
            )
        # Screaming jaw & fangs
        jaw.location = (0.0, -0.18, 0.02)
        create_sculpted_sphere("Bertie_LowerJaw", radius=0.125, scale=(1.02, 1.15, 0.50), mat=mat_muzzle, loc=(0, -0.11, -0.05), parent=jaw)
        for ti, tx in enumerate((-0.07, -0.025, 0.025, 0.07)):
            create_sculpted_sphere(f"Bertie_Tooth_{ti}", radius=0.019, scale=(0.8, 0.7, 1.45), mat=mat_teeth, outline=0.005, loc=(tx, -0.19, -0.01), parent=jaw)
        eye_l = create_cartoon_eye("Bertie_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.078, lid_droop=0.04, loc=(-0.105, -0.25, 0.23), parent=head)
        eye_r = create_cartoon_eye("Bertie_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.078, lid_droop=0.04, loc=(0.105, -0.25, 0.23), parent=head)

    elif boss_id == "charlie":
        # Giant crimson crab Claude with flowing blonde wig & stalked googly eyes + tiny mouse chef Charlie on top!
        mat_shell = make_toon_material("Charlie_Shell", tex_path=_tex(tex_dir, "charlie_shell.png"), roughness=0.24, coat_weight=0.65, rim_tint=rim_rgb)
        mat_claw = make_toon_material("Charlie_Claw", "#ea6c20", roughness=0.28, coat_weight=0.5, rim_tint=rim_rgb)
        mat_wig = make_toon_material("Charlie_Wig", "#f2cf66", roughness=0.52, rim_tint=rim_rgb)
        mat_mouse = make_toon_material("Charlie_Mouse", "#8d8a86", roughness=0.6, rim_tint=rim_rgb)
        mat_tux = make_toon_material("Charlie_Tux", "#161418", roughness=0.45)
        mat_toque = make_toon_material("Charlie_Toque", "#faf6ee", roughness=0.5)

        pelvis.location = (0.0, 0.0, 0.72)
        # 6 jointed crab legs
        for side_s in (-1.0, 1.0):
            for li, ly in enumerate((-0.18, 0.02, 0.22)):
                create_rubber_hose_tube(
                    f"Crab_Leg_{side_s}_{li}",
                    [(side_s * 0.42, ly, 0.04), (side_s * 0.72, ly, -0.18), (side_s * 0.64, ly - 0.05, -0.68)],
                    radii=[0.068, 0.055, 0.028], mat=mat_shell, outline=0.014, parent=pelvis
                )
        # Wide flattened crimson crab carapace
        create_sculpted_sphere("Crab_LowerBody", radius=0.52, scale=(1.22, 0.92, 0.56), mat=mat_shell, subsurf=2, outline=0.018, loc=(0, 0, 0.16), parent=torso)
        upper_chest.location = (0.0, 0.0, 0.24)
        create_sculpted_sphere("Crab_UpperCarapace", radius=0.56, scale=(1.28, 0.96, 0.52), mat=mat_shell, subsurf=2, outline=0.019, loc=(0, 0, 0.16), parent=upper_chest)
        # Flowing golden blonde wig waves across top of crab!
        for wi, (wx, wy, wz, ws) in enumerate([(-0.36, 0.05, 0.42, 1.0), (0.0, 0.08, 0.46, 1.25), (0.36, 0.05, 0.42, 1.0), (0.56, 0.18, 0.34, 0.95)]):
            create_sculpted_sphere(f"Crab_WigWave_{wi}", radius=0.22 * ws, scale=(1.25, 1.1, 0.68), mat=mat_wig, subsurf=1, outline=0.015, loc=(wx, wy, wz), parent=upper_chest)
        # Giant snapping orange pincers
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.62, -0.10, 0.18)
            create_rubber_hose_tube(f"Crab_Arm_{sn}", [(0, 0, 0), (sx * 0.18, -0.22, 0.18), (sx * 0.16, -0.42, 0.32)], radii=[0.08, 0.09, 0.11], mat=mat_shell, outline=0.014, parent=arm_p)
            create_sculpted_sphere(f"Crab_PincerTop_{sn}", radius=0.17, scale=(0.85, 1.55, 0.72), mat=mat_claw, loc=(sx * 0.14, -0.58, 0.39), parent=arm_p)
            create_sculpted_sphere(f"Crab_PincerBot_{sn}", radius=0.14, scale=(0.78, 1.35, 0.58), mat=mat_claw, loc=(sx * 0.14, -0.56, 0.25), parent=arm_p)
        # Stalked googly crab eyes + grinning toothy crab mouth
        head.location = (0.0, -0.28, 0.32)
        for sn, sx in (("L", -0.20), ("R", 0.20)):
            create_rubber_hose_tube(f"Crab_Stalk_{sn}", [(sx, 0.06, 0.02), (sx * 1.15, -0.06, 0.34)], radii=[0.036, 0.030], mat=mat_shell, outline=0.010, parent=head)
        eye_l = create_cartoon_eye("Charlie_EyeL", mat_sclera, mat_pupil, mat_shell, radius=0.095, lid_droop=0.0, loc=(-0.23, -0.08, 0.38), parent=head)
        eye_r = create_cartoon_eye("Charlie_EyeR", mat_sclera, mat_pupil, mat_shell, radius=0.095, lid_droop=0.0, loc=(0.23, -0.08, 0.38), parent=head)
        jaw.location = (0.0, -0.26, -0.14)
        for ti, tx in enumerate((-0.14, -0.07, 0.0, 0.07, 0.14)):
            create_sculpted_sphere(f"Crab_Tooth_{ti}", radius=0.028, scale=(0.8, 0.6, 1.3), mat=mat_teeth, outline=0.006, loc=(tx, -0.06, 0.0), parent=jaw)
        # Tiny grey mouse chef Charlie perched on top of the wig!
        chef = create_empty("Charlie_MouseChef", loc=(0.0, 0.0, 0.62), parent=upper_chest)
        create_sculpted_sphere("Chef_Body", radius=0.13, scale=(0.9, 0.85, 1.3), mat=mat_tux, loc=(0, 0, 0.14), parent=chef)
        create_sculpted_sphere("Chef_Head", radius=0.125, scale=(1.0, 1.1, 0.95), mat=mat_mouse, loc=(0, -0.02, 0.34), parent=chef)
        for ex in (-0.11, 0.11):
            create_sculpted_sphere(f"Chef_Ear_{ex}", radius=0.075, scale=(1.0, 0.35, 1.0), mat=mat_mouse, loc=(ex, 0.02, 0.44), parent=chef)
        create_sculpted_sphere("Chef_Toque", radius=0.12, scale=(1.1, 1.0, 1.35), mat=mat_toque, loc=(0, 0.0, 0.56), parent=chef)
        extra["chef"] = chef

    elif boss_id == "desi":
        # Theatrical dark-plumage rooster in teal silk smoking robe with gold "DDD." monogram, scalloped red comb & golden tail
        mat_plumage = make_toon_material("Desi_Plumage", "#162d26", roughness=0.52, rim_tint=rim_rgb, rim_strength=0.35)
        mat_robe = make_toon_material("Desi_Robe", tex_path=_tex(tex_dir, "desi_robe.png"), roughness=0.45, coat_weight=0.25, rim_tint=rim_rgb)
        mat_comb = make_toon_material("Desi_Comb", "#dc2224", roughness=0.38, rim_tint=rim_rgb)
        mat_beak = make_toon_material("Desi_Beak", "#ebb632", roughness=0.32, rim_tint=rim_rgb)
        mat_tail = make_toon_material("Desi_Tail", "#d68220", roughness=0.46, rim_tint=rim_rgb)
        mat_slipper = make_toon_material("Desi_Slipper", "#166d7a", roughness=0.42)

        for sn, sx in (("L", -0.17), ("R", 0.17)):
            create_rubber_hose_tube(f"Desi_Leg_{sn}", [(sx, 0, 0.06), (sx, 0.04, -0.36), (sx, -0.02, -0.76)], radii=[0.046, 0.036, 0.034], mat=mat_beak, outline=0.011, parent=pelvis)
            create_sculpted_sphere(f"Desi_Slipper_{sn}", radius=0.095, scale=(0.85, 1.75, 0.52), mat=mat_slipper, loc=(sx, -0.12, -0.78), parent=pelvis)
        create_loft_mesh(
            "Desi_RobeSkirt",
            [(-0.22, 0.38, 0.30, 0, 0), (0.04, 0.30, 0.24, 0, 0), (0.34, 0.28, 0.22, 0, 0)],
            segments=24, mat=mat_robe, subsurf=2, outline=0.017, parent=torso
        )
        create_loft_mesh(
            "Desi_RobeChest",
            [(-0.08, 0.28, 0.22, 0, 0), (0.18, 0.34, 0.26, 0, -0.02), (0.44, 0.28, 0.22, 0, 0)],
            segments=24, mat=mat_robe, subsurf=2, outline=0.017, parent=upper_chest
        )
        # Sweeping golden rooster tail plumes behind robe
        for ti, tz in enumerate((0.28, 0.18, 0.06, -0.04)):
            create_rubber_hose_tube(
                f"Desi_TailPlume_{ti}",
                [(0, 0.22, tz), (0.04 * (ti - 1.5), 0.58, tz + 0.22), (0.06 * (ti - 1.5), 0.86, tz - 0.14)],
                radii=[0.04, 0.085, 0.015], mat=mat_tail, outline=0.011, parent=torso
            )
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.32, 0, 0.34)
            create_rubber_hose_tube(f"Desi_Arm_{sn}", [(0, 0, 0), (sx * 0.22, -0.14, -0.16), (sx * 0.28, -0.34, -0.08)], radii=[0.095, 0.085, 0.075], mat=mat_robe, outline=0.014, parent=arm_p)
            create_sculpted_sphere(f"Desi_Hand_{sn}", radius=0.085, mat=mat_plumage, loc=(sx * 0.28, -0.40, -0.08), parent=arm_p)
        head.location = (0.0, -0.02, 0.56)
        create_loft_mesh("Desi_NeckHead", [(-0.08, 0.13, 0.13, 0, 0), (0.12, 0.15, 0.16, 0, -0.02), (0.28, 0.14, 0.15, 0, -0.02)], segments=20, mat=mat_plumage, subsurf=2, outline=0.015, parent=head)
        # Tall scalloped red rooster comb + hanging red wattle
        for ci, (cy, cz, cr) in enumerate([(-0.08, 0.38, 0.075), (0.02, 0.43, 0.085), (0.12, 0.40, 0.075), (0.20, 0.33, 0.065)]):
            create_sculpted_sphere(f"Desi_Comb_{ci}", radius=cr, scale=(0.45, 0.95, 1.3), mat=mat_comb, loc=(0, cy, cz), parent=head)
        create_sculpted_sphere("Desi_Wattle", radius=0.068, scale=(0.75, 0.72, 1.35), mat=mat_comb, loc=(0, -0.16, 0.02), parent=head)
        # Sharp curved yellow rooster beak
        create_loft_mesh("Desi_UpperBeak", [(0, 0.075, 0.065, 0, 0), (0.24, 0.012, 0.012, 0, -0.03)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.18, 0, 0), loc=(0, -0.13, 0.18), parent=head)
        jaw.location = (0.0, -0.13, 0.13)
        create_loft_mesh("Desi_LowerBeak", [(0, 0.055, 0.045, 0, 0), (0.19, 0.01, 0.01, 0, 0.02)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.15, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Desi_EyeL", mat_sclera, mat_pupil, mat_comb, radius=0.066, lid_droop=0.12, loc=(-0.095, -0.13, 0.22), parent=head)
        eye_r = create_cartoon_eye("Desi_EyeR", mat_sclera, mat_pupil, mat_comb, radius=0.066, lid_droop=0.12, loc=(0.095, -0.13, 0.22), parent=head)

    elif boss_id == "tippi":
        # Midnight-purple cabaret raven in buckled leather corset, tiny top hat, thigh boots & dramatic feathered wings
        mat_plum = make_toon_material("Tippi_Plumage", "#221a38", roughness=0.44, rim_tint=rim_rgb, rim_strength=0.35)
        mat_corset = make_toon_material("Tippi_Corset", tex_path=_tex(tex_dir, "tippi_corset.png"), roughness=0.22, coat_weight=0.75, rim_tint=rim_rgb)
        mat_boot = make_toon_material("Tippi_Boot", "#15121a", roughness=0.18, coat_weight=0.85, rim_tint=rim_rgb)
        mat_beak = make_toon_material("Tippi_Beak", "#ebb834", roughness=0.28)

        for sn, sx in (("L", -0.14), ("R", 0.14)):
            create_rubber_hose_tube(f"Tippi_BootLeg_{sn}", [(sx, 0, 0.04), (sx * 1.05, -0.05, -0.38), (sx * 1.02, 0.02, -0.78)], radii=[0.088, 0.064, 0.045], mat=mat_boot, outline=0.013, parent=pelvis)
            create_sculpted_sphere(f"Tippi_Heel_{sn}", radius=0.07, scale=(0.75, 1.5, 0.55), mat=mat_boot, loc=(sx * 1.02, -0.08, -0.79), parent=pelvis)
        create_loft_mesh("Tippi_Hips", [(-0.10, 0.24, 0.19, 0, 0), (0.14, 0.19, 0.16, 0, 0), (0.36, 0.21, 0.17, 0, 0)], segments=24, mat=mat_corset, subsurf=2, outline=0.015, parent=torso)
        create_loft_mesh("Tippi_CorsetUpper", [(-0.08, 0.19, 0.16, 0, 0), (0.16, 0.26, 0.21, 0, -0.03), (0.38, 0.22, 0.17, 0, 0)], segments=24, mat=mat_corset, subsurf=2, outline=0.015, parent=upper_chest)
        # Dramatic feathered wings extending from shoulders
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.24, 0.06, 0.30)
            for fi in range(5):
                create_rubber_hose_tube(
                    f"Tippi_WingFeather_{sn}_{fi}",
                    [(0, 0, 0), (sx * (0.45 + fi * 0.10), 0.10, 0.12 - fi * 0.10), (sx * (0.78 + fi * 0.08), 0.14, -0.08 - fi * 0.14)],
                    radii=[0.055, 0.072, 0.014], mat=mat_plum, outline=0.011, parent=arm_p
                )
        head.location = (0.0, -0.02, 0.54)
        create_sculpted_sphere("Tippi_Skull", radius=0.18, scale=(0.95, 1.05, 1.12), mat=mat_plum, subsurf=2, outline=0.015, loc=(0, 0, 0.14), parent=head)
        # Tiny tilted cabaret top hat
        create_loft_mesh("Tippi_TopHat", [(0, 0.14, 0.14, 0, 0), (0.03, 0.085, 0.085, 0, 0), (0.20, 0.095, 0.095, 0, 0)], segments=18, mat=mat_boot, loc=(0.05, 0.0, 0.30), rot=(0.0, 0.24, 0.0), parent=head)
        create_loft_mesh("Tippi_UpperBeak", [(0, 0.07, 0.06, 0, 0), (0.26, 0.01, 0.01, 0, -0.04)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.15, 0, 0), loc=(0, -0.15, 0.14), parent=head)
        jaw.location = (0.0, -0.14, 0.09)
        create_loft_mesh("Tippi_LowerBeak", [(0, 0.05, 0.04, 0, 0), (0.20, 0.008, 0.008, 0, 0.02)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.12, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Tippi_EyeL", mat_yellow_eye, mat_pupil, mat_plum, radius=0.064, lid_droop=0.22, loc=(-0.09, -0.15, 0.19), parent=head)
        eye_r = create_cartoon_eye("Tippi_EyeR", mat_yellow_eye, mat_pupil, mat_plum, radius=0.064, lid_droop=0.22, loc=(0.09, -0.15, 0.19), parent=head)

    elif boss_id == "bessie":
        # Sleek black cat DJ with purple sequined dress, white heart chest tuft, golden cat eyes, headphones & curly tail
        mat_cat = make_toon_material("Bessie_Fur", "#16141d", roughness=0.42, rim_tint=rim_rgb, rim_strength=0.38)
        mat_dress = make_toon_material("Bessie_Dress", tex_path=_tex(tex_dir, "bessie_dress.png"), roughness=0.24, metallic=0.35, coat_weight=0.65, rim_tint=rim_rgb)
        mat_boot = make_toon_material("Bessie_Boot", "#4a1c68", roughness=0.24, coat_weight=0.75)
        mat_hp = make_toon_material("Bessie_Headphones", "#bfc6ce", roughness=0.22, metallic=0.85, cel_blend=0.3)

        for sn, sx in (("L", -0.14), ("R", 0.14)):
            create_rubber_hose_tube(f"Bessie_Leg_{sn}", [(sx, 0, 0.04), (sx, -0.02, -0.40), (sx, 0.0, -0.76)], radii=[0.072, 0.062, 0.065], mat=mat_cat, outline=0.013, parent=pelvis)
            create_sculpted_sphere(f"Bessie_Boot_{sn}", radius=0.095, scale=(0.95, 1.45, 0.95), mat=mat_boot, loc=(sx, -0.07, -0.74), parent=pelvis)
        create_loft_mesh("Bessie_DressSkirt", [(-0.18, 0.30, 0.24, 0, 0), (0.08, 0.22, 0.18, 0, 0), (0.34, 0.20, 0.17, 0, 0)], segments=24, mat=mat_dress, subsurf=2, outline=0.015, parent=torso)
        create_loft_mesh("Bessie_DressTop", [(-0.08, 0.20, 0.17, 0, 0), (0.16, 0.26, 0.21, 0, -0.02), (0.38, 0.20, 0.17, 0, 0)], segments=24, mat=mat_dress, subsurf=2, outline=0.015, parent=upper_chest)
        # Curled black cat tail
        create_rubber_hose_tube("Bessie_Tail", [(0, 0.18, -0.04), (0.18, 0.44, 0.12), (0.32, 0.52, 0.42), (0.18, 0.46, 0.56)], radii=[0.038, 0.036, 0.034, 0.026], mat=mat_cat, outline=0.011, parent=torso)
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.24, 0, 0.32)
            create_rubber_hose_tube(f"Bessie_Arm_{sn}", [(0, 0, 0), (sx * 0.18, -0.16, -0.14), (sx * 0.22, -0.36, -0.08)], radii=[0.048, 0.042, 0.038], mat=mat_cat, outline=0.012, parent=arm_p)
        head.location = (0.0, -0.02, 0.54)
        create_sculpted_sphere("Bessie_Skull", radius=0.22, scale=(1.14, 0.96, 0.94), mat=mat_cat, subsurf=2, outline=0.016, loc=(0, 0, 0.14), parent=head)
        # Pointed cat ears
        for sn, sx in (("L", -0.16), ("R", 0.16)):
            create_loft_mesh(f"Bessie_Ear_{sn}", [(0, 0.085, 0.055, 0, 0), (0.24, 0.012, 0.012, 0, 0)], segments=12, mat=mat_cat, loc=(sx, 0, 0.26), rot=(0, sx * 0.9, 0), parent=head)
        # Studio DJ headphones
        create_rubber_hose_tube("Bessie_HPBand", [(-0.26, 0, 0.16), (-0.18, 0, 0.38), (0.0, 0, 0.44), (0.18, 0, 0.38), (0.26, 0, 0.16)], radii=0.028, mat=mat_hp, outline=0.008, parent=head)
        for hx in (-0.26, 0.26):
            create_sculpted_sphere(f"Bessie_HPEar_{hx}", radius=0.095, scale=(0.45, 1.0, 1.1), mat=mat_hp, loc=(hx, 0, 0.15), parent=head)
        jaw.location = (0.0, -0.16, 0.03)
        create_sculpted_sphere("Bessie_Mouth", radius=0.065, scale=(1.2, 0.7, 0.6), mat=make_toon_material("Bessie_Pink", "#d86484"), loc=(0, -0.05, 0), parent=jaw)
        eye_l = create_cartoon_eye("Bessie_EyeL", mat_yellow_eye, mat_pupil, mat_cat, radius=0.082, lid_droop=0.14, loc=(-0.095, -0.18, 0.16), parent=head)
        eye_r = create_cartoon_eye("Bessie_EyeR", mat_yellow_eye, mat_pupil, mat_cat, radius=0.082, lid_droop=0.14, loc=(0.095, -0.18, 0.16), parent=head)

    elif boss_id == "harry":
        # Stocky spotted bulldog mechanic, huge black handlebar mustache, navy coveralls ("HARRY"), backwards burgundy cap
        mat_fur = make_toon_material("Harry_Fur", tex_path=_tex(tex_dir, "harry_fur.png"), roughness=0.62, rim_tint=rim_rgb)
        mat_jowl = make_toon_material("Harry_Jowl", "#e8d2a8", roughness=0.58, rim_tint=rim_rgb)
        mat_cov = make_toon_material("Harry_Coveralls", tex_path=_tex(tex_dir, "harry_coveralls.png"), roughness=0.65, rim_tint=rim_rgb)
        mat_cap = make_toon_material("Harry_Cap", "#7e2228", roughness=0.55, rim_tint=rim_rgb)
        mat_stache = make_toon_material("Harry_Stache", "#100e10", roughness=0.35, coat_weight=0.35)

        for sn, sx in (("L", -0.22), ("R", 0.22)):
            create_rubber_hose_tube(f"Harry_Leg_{sn}", [(sx, 0, 0.05), (sx * 1.1, 0, -0.38), (sx * 1.12, -0.02, -0.74)], radii=[0.16, 0.14, 0.13], mat=mat_cov, outline=0.017, parent=pelvis)
            create_sculpted_sphere(f"Harry_Boot_{sn}", radius=0.135, scale=(1.05, 1.45, 0.68), mat=mat_stache, loc=(sx * 1.12, -0.12, -0.76), parent=pelvis)
        create_loft_mesh("Harry_Belly", [(-0.16, 0.45, 0.38, 0, 0), (0.14, 0.54, 0.46, 0, -0.05), (0.44, 0.50, 0.42, 0, -0.02)], segments=26, mat=mat_cov, subsurf=2, outline=0.019, parent=torso)
        create_loft_mesh("Harry_Chest", [(-0.04, 0.48, 0.40, 0, -0.02), (0.22, 0.52, 0.42, 0, -0.02), (0.46, 0.40, 0.32, 0, 0)], segments=26, mat=mat_cov, subsurf=2, outline=0.019, parent=upper_chest)
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.50, 0, 0.30)
            create_rubber_hose_tube(f"Harry_Arm_{sn}", [(0, 0, 0), (sx * 0.18, -0.16, -0.24), (sx * 0.14, -0.38, -0.34)], radii=[0.13, 0.12, 0.11], mat=mat_fur, outline=0.016, parent=arm_p)
        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Harry_Skull", radius=0.28, scale=(1.15, 1.04, 0.96), mat=mat_fur, subsurf=2, outline=0.018, loc=(0, 0, 0.12), parent=head)
        # Huge bulldog jowls & handlebar mustache!
        for sx in (-0.15, 0.15):
            create_sculpted_sphere(f"Harry_Jowl_{sx}", radius=0.14, scale=(1.0, 1.05, 1.15), mat=mat_jowl, loc=(sx, -0.22, 0.02), parent=head)
            create_rubber_hose_tube(
                f"Harry_Stache_{sx}",
                [(0, -0.32, 0.09), (sx * 1.4, -0.33, 0.05), (sx * 2.5, -0.26, 0.08), (sx * 2.7, -0.22, 0.18)],
                radii=[0.042, 0.054, 0.036, 0.016], mat=mat_stache, outline=0.010, parent=head
            )
        # Backwards burgundy trucker cap
        create_sculpted_sphere("Harry_CapDome", radius=0.21, scale=(1.05, 1.08, 0.72), mat=mat_cap, loc=(0, 0.02, 0.30), parent=head)
        create_sculpted_sphere("Harry_CapBrim", radius=0.16, scale=(1.05, 1.15, 0.16), mat=mat_cap, loc=(0, 0.22, 0.25), parent=head)
        jaw.location = (0.0, -0.20, -0.02)
        create_sculpted_sphere("Harry_Underbite", radius=0.13, scale=(1.15, 0.95, 0.55), mat=mat_jowl, loc=(0, -0.08, -0.04), parent=jaw)
        for tx in (-0.09, 0.09):
            create_loft_mesh(f"Harry_Tusk_{tx}", [(0, 0.026, 0.026, 0, 0), (0.09, 0.005, 0.005, 0, 0)], segments=10, mat=mat_teeth, loc=(tx, -0.14, 0.0), parent=jaw)
        eye_l = create_cartoon_eye("Harry_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.072, lid_droop=0.22, loc=(-0.10, -0.25, 0.20), parent=head)
        eye_r = create_cartoon_eye("Harry_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.072, lid_droop=0.22, loc=(0.10, -0.25, 0.20), parent=head)

    elif boss_id == "ivy":
        # Aristocratic great-horned owl in floor-length silver gown, feathered hem, layered pearls, pillbox veil & spotted wings
        mat_owl = make_toon_material("Ivy_Feathers", tex_path=_tex(tex_dir, "ivy_feathers.png"), roughness=0.58, rim_tint=rim_rgb)
        mat_gown = make_toon_material("Ivy_Gown", "#9c9da6", roughness=0.38, coat_weight=0.35, rim_tint=rim_rgb)
        mat_pearl = make_toon_material("Ivy_Pearl", "#faf6ef", roughness=0.12, coat_weight=0.95, cel_blend=0.25)
        mat_beak = make_toon_material("Ivy_Beak", "#74767e", roughness=0.35)

        pelvis.location = (0.0, 0.0, 0.88)
        create_loft_mesh(
            "Ivy_GownSkirt",
            [(-0.86, 0.44, 0.36, 0, 0), (-0.42, 0.32, 0.26, 0, 0), (0.06, 0.26, 0.22, 0, 0), (0.36, 0.22, 0.18, 0, 0)],
            segments=26, mat=mat_gown, subsurf=2, outline=0.017, parent=torso
        )
        create_loft_mesh(
            "Ivy_GownBodice",
            [(-0.08, 0.22, 0.18, 0, 0), (0.18, 0.28, 0.22, 0, -0.02), (0.42, 0.24, 0.19, 0, 0)],
            segments=26, mat=mat_gown, subsurf=2, outline=0.016, parent=upper_chest
        )
        # Layered white pearl necklace across upper bodice
        for pi in range(11):
            ang = (pi / 10.0 - 0.5) * 1.9
            create_sculpted_sphere(
                f"Ivy_Pearl_{pi}", radius=0.032, mat=mat_pearl, subsurf=0, outline=0.006,
                loc=(math.sin(ang) * 0.24, -math.cos(ang) * 0.23, 0.34 - math.cos(ang) * 0.08), parent=upper_chest
            )
        # Spotted owl wings
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.28, 0.06, 0.34)
            for fi in range(4):
                create_rubber_hose_tube(
                    f"Ivy_Wing_{sn}_{fi}",
                    [(0, 0, 0), (sx * (0.44 + fi * 0.09), 0.08, 0.06 - fi * 0.11), (sx * (0.76 + fi * 0.06), 0.12, -0.18 - fi * 0.12)],
                    radii=[0.06, 0.08, 0.018], mat=mat_owl, outline=0.012, parent=arm_p
                )
        head.location = (0.0, -0.02, 0.56)
        create_sculpted_sphere("Ivy_Head", radius=0.23, scale=(1.12, 0.96, 0.98), mat=mat_owl, subsurf=2, outline=0.016, loc=(0, 0, 0.14), parent=head)
        # Horned owl ear tufts + silver pillbox hat
        for sx in (-0.18, 0.18):
            create_loft_mesh(f"Ivy_Tuft_{sx}", [(0, 0.055, 0.04, 0, 0), (0.24, 0.01, 0.01, 0, 0)], segments=10, mat=mat_owl, loc=(sx, 0, 0.28), rot=(0, sx * 1.4, 0), parent=head)
        create_loft_mesh("Ivy_Pillbox", [(0, 0.12, 0.12, 0, 0), (0.11, 0.11, 0.11, 0, 0)], segments=18, mat=mat_gown, loc=(0.04, 0.0, 0.33), rot=(0, 0.18, 0), parent=head)
        create_loft_mesh("Ivy_Beak", [(0, 0.055, 0.055, 0, 0), (0.15, 0.01, 0.01, 0, -0.04)], segments=12, mat=mat_beak, rot=(math.pi / 2 + 0.35, 0, 0), loc=(0, -0.20, 0.12), parent=head)
        jaw.location = (0.0, -0.18, 0.06)
        create_sculpted_sphere("Ivy_Jaw", radius=0.04, mat=mat_beak, loc=(0, -0.04, 0), parent=jaw)
        eye_l = create_cartoon_eye("Ivy_EyeL", mat_yellow_eye, mat_pupil, mat_owl, radius=0.095, lid_droop=0.12, loc=(-0.105, -0.19, 0.18), parent=head)
        eye_r = create_cartoon_eye("Ivy_EyeR", mat_yellow_eye, mat_pupil, mat_owl, radius=0.095, lid_droop=0.12, loc=(0.105, -0.19, 0.18), parent=head)

    else:
        # KEWPIE (Round pink pig kingpin: slick black hair, rosy cheeks, pink snout, mustard "KEWPIE" shirt + ripped cream tux!)
        mat_skin = make_toon_material("Kewpie_Skin", "#f4aeb6", roughness=0.48, rim_tint=rim_rgb, rim_strength=0.30)
        mat_cheek = make_toon_material("Kewpie_Cheek", "#e66c7c", roughness=0.45)
        mat_shirt = make_toon_material("Kewpie_Shirt", tex_path=_tex(tex_dir, "kewpie_shirt.png"), roughness=0.52, rim_tint=rim_rgb)
        mat_shirt_plain = make_toon_material("Kewpie_ShirtPlain", "#d9a426", roughness=0.52, rim_tint=rim_rgb)
        mat_tux = make_toon_material("Kewpie_Tux", "#f4ede0", roughness=0.48, rim_tint=rim_rgb)
        mat_hair = make_toon_material("Kewpie_Hair", "#121016", roughness=0.14, coat_weight=0.95, cel_blend=0.3)

        for sn, sx in (("L", -0.22), ("R", 0.22)):
            create_rubber_hose_tube(f"Kewpie_Leg_{sn}", [(sx, 0, 0.04), (sx * 1.1, 0, -0.36), (sx * 1.12, -0.02, -0.72)], radii=[0.16, 0.135, 0.11], mat=mat_skin, outline=0.017, parent=pelvis)
            create_sculpted_sphere(f"Kewpie_Hoof_{sn}", radius=0.11, scale=(1.0, 1.35, 0.65), mat=mat_hair, loc=(sx * 1.12, -0.10, -0.76), parent=pelvis)
        # Round inflatable pig belly in mustard KEWPIE bowling shirt + ripped cream tuxedo!
        belly = create_sculpted_sphere(
            "Kewpie_Belly", radius=0.58, scale=(1.12, 1.05, 0.96), mat=mat_shirt, subsurf=2, outline=0.020, loc=(0, -0.04, 0.34), parent=torso
        )
        extra["belly"] = belly
        upper_chest.location = (0.0, 0.0, 0.44)
        create_sculpted_sphere("Kewpie_UpperTorso", radius=0.44, scale=(1.12, 0.94, 0.80), mat=mat_shirt_plain, subsurf=2, outline=0.018, loc=(0, -0.02, 0.18), parent=upper_chest)
        # Curled pink pig tail
        create_rubber_hose_tube("Kewpie_Tail", [(0, 0.48, 0.16), (0.12, 0.64, 0.22), (0.04, 0.72, 0.32), (0.16, 0.70, 0.26)], radii=0.028, mat=mat_skin, outline=0.009, parent=torso)
        for sn, arm_p, sx in (("L", arm_l, -1.0), ("R", arm_r, 1.0)):
            arm_p.location = (sx * 0.56, 0, 0.24)
            create_rubber_hose_tube(f"Kewpie_Arm_{sn}", [(0, 0, 0), (sx * 0.18, -0.16, -0.22), (sx * 0.14, -0.36, -0.32)], radii=[0.13, 0.115, 0.10], mat=mat_tux, outline=0.016, parent=arm_p)
            create_sculpted_sphere(f"Kewpie_Hand_{sn}", radius=0.11, mat=mat_skin, loc=(sx * 0.14, -0.42, -0.32), parent=arm_p)
        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Kewpie_Skull", radius=0.31, scale=(1.12, 1.04, 0.96), mat=mat_skin, subsurf=2, outline=0.018, loc=(0, 0, 0.14), parent=head)
        # Slicked-back black pompadour hair + floppy pig ears
        create_sculpted_sphere("Kewpie_HairCap", radius=0.26, scale=(1.04, 1.08, 0.58), mat=mat_hair, loc=(0, 0.02, 0.34), parent=head)
        for sn, sx in (("L", -0.26), ("R", 0.26)):
            create_sculpted_sphere(f"Kewpie_Ear_{sn}", radius=0.10, scale=(0.95, 0.45, 0.85), mat=mat_skin, loc=(sx, -0.02, 0.30), rot=(0.2, sx * 0.8, 0), parent=head)
            create_sculpted_sphere(f"Kewpie_Cheek_{sn}", radius=0.075, scale=(1.1, 0.45, 0.85), mat=mat_cheek, outline=0.0, loc=(sx * 0.68, -0.27, 0.09), parent=head)
        # Iconic upturned pink pig snout with dark nostrils
        create_sculpted_sphere("Kewpie_Snout", radius=0.115, scale=(1.15, 0.95, 0.85), mat=mat_skin, subsurf=1, outline=0.013, loc=(0, -0.32, 0.12), parent=head)
        for nx in (-0.042, 0.042):
            create_sculpted_sphere(f"Kewpie_Nostril_{nx}", radius=0.022, scale=(0.8, 0.5, 1.25), mat=mat_hair, outline=0.0, loc=(nx, -0.42, 0.13), parent=head)
        jaw.location = (0.0, -0.20, 0.02)
        create_sculpted_sphere("Kewpie_Jaw", radius=0.12, scale=(1.1, 0.95, 0.52), mat=mat_skin, loc=(0, -0.08, -0.05), parent=jaw)
        eye_l = create_cartoon_eye("Kewpie_EyeL", mat_sclera, mat_pupil, mat_skin, radius=0.074, lid_droop=0.14, loc=(-0.105, -0.27, 0.22), parent=head)
        eye_r = create_cartoon_eye("Kewpie_EyeR", mat_sclera, mat_pupil, mat_skin, radius=0.074, lid_droop=0.14, loc=(0.105, -0.27, 0.22), parent=head)

    return {
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "upper_chest": upper_chest,
        "head": head,
        "jaw": jaw,
        "eye_l_lid": eye_l["lid"],
        "eye_r_lid": eye_r["lid"],
        "eye_l_pupil": eye_l["pupil"],
        "eye_r_pupil": eye_r["pupil"],
        "arm_l": arm_l,
        "arm_r": arm_r,
        "ribcage": rib_anchor,
        "extra": extra,
    }
