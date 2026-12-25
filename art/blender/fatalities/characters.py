"""
AAA turnaround-faithful, multi-joint articulated 1930s cartoon character rigs for Sonny and all 8 bosses
(matched strictly to art/reference/*-turnaround.jpeg), plus all 8 high-detail interactive kill weapons.

Coordinate convention:
- Each character is authored facing local -Y (front), standing cleanly on Z=0.
- Full articulated hierarchy:
  root -> pelvis -> torso -> chest -> head -> (jaw, eyes/lids/pupils, brows, ears)
  pelvis -> hip_l -> knee_l -> foot_l  &  hip_r -> knee_r -> foot_r  (real footsteps, lunges, collapses!)
  chest -> arm_l -> forearm_l -> hand_l (with wipe_towel!)
  chest -> arm_r -> forearm_r -> hand_r (with boss weapon + projectile/glint!)
"""

from __future__ import annotations

import math
import os
import bpy
from materials import (
    get_ink_outline_material,
    make_blood_material,
    make_bone_material,
    make_emissive_material,
    make_eye_material,
    make_stained_glass_material,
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


def _make_jointed_leg(
    prefix: str,
    side_name: str,
    hip_loc: tuple[float, float, float],
    thigh_len: float,
    shin_len: float,
    radii: tuple[float, float, float],
    mat_leg: bpy.types.Material,
    parent: bpy.types.Object,
    outline: float = 0.009,
) -> tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object]:
    """Creates a 2-segment articulated cartoon leg (hip -> knee -> foot) for real strides & collapses."""
    hip = create_empty(f"{prefix}_Hip_{side_name}", loc=hip_loc, parent=parent)
    create_rubber_hose_tube(
        f"{prefix}_Thigh_{side_name}",
        [(0, 0, 0.03), (0, -0.01, -thigh_len * 0.5), (0, 0, -thigh_len)],
        radii=[radii[0], radii[0] * 0.94, radii[1]],
        mat=mat_leg,
        outline=outline,
        parent=hip,
    )
    knee = create_empty(f"{prefix}_Knee_{side_name}", loc=(0, 0, -thigh_len), parent=hip)
    create_rubber_hose_tube(
        f"{prefix}_Shin_{side_name}",
        [(0, 0, 0.02), (0, 0.01, -shin_len * 0.5), (0, 0, -shin_len)],
        radii=[radii[1], radii[1] * 0.92, radii[2]],
        mat=mat_leg,
        outline=outline,
        parent=knee,
    )
    foot = create_empty(f"{prefix}_Foot_{side_name}", loc=(0, 0, -shin_len), parent=knee)
    return hip, knee, foot


def _make_jointed_arm(
    prefix: str,
    side_name: str,
    shoulder_loc: tuple[float, float, float],
    upper_len: float,
    fore_len: float,
    radii: tuple[float, float, float],
    mat_upper: bpy.types.Material,
    mat_fore: bpy.types.Material,
    parent: bpy.types.Object,
    outline: float = 0.0085,
) -> tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object]:
    """
    Articulated 2-segment arm pointing straight down (-Z) in neutral rest pose so Euler rotations
    behave intuitively & predictably:
      - arm.rotation_euler.x > 0 raises arm FORWARD (-Y)!
      - forearm.rotation_euler.x > 0 bends elbow UP/INWARD toward chest/face!
    """
    arm = create_empty(f"{prefix}_Arm_{side_name}", loc=shoulder_loc, parent=parent)
    create_rubber_hose_tube(
        f"{prefix}_UpperArm_{side_name}",
        [(0, 0, 0.02), (0, 0, -upper_len * 0.5), (0, 0, -upper_len)],
        radii=[radii[0], radii[0] * 0.94, radii[1]],
        mat=mat_upper,
        outline=outline,
        parent=arm,
    )
    forearm = create_empty(f"{prefix}_Forearm_{side_name}", loc=(0, 0, -upper_len), parent=arm)
    create_rubber_hose_tube(
        f"{prefix}_LowerArm_{side_name}",
        [(0, 0, 0.02), (0, 0, -fore_len * 0.5), (0, 0, -fore_len)],
        radii=[radii[1], radii[1] * 0.95, radii[2]],
        mat=mat_fore,
        outline=outline,
        parent=forearm,
    )
    wrist = create_empty(f"{prefix}_Wrist_{side_name}", loc=(0, 0, -fore_len), parent=forearm)
    return arm, forearm, wrist


# ---------------------------------------------------------------------------
# SONNY (Canonical lanky caramel-and-cream 1930s hound, fully articulated!)
# ---------------------------------------------------------------------------

def build_sonny(tex_dir: str, boss_id: str, rim_rgb: tuple[float, float, float]) -> dict[str, bpy.types.Object]:
    mat_fur = make_toon_material("Sonny_Fur", "#cf883e", rim_tint=rim_rgb, rim_strength=0.34)
    mat_muzzle = make_toon_material(
        "Sonny_Muzzle", "#f5e7c6", rim_tint=rim_rgb, rim_strength=0.24, splatter_group="sonny_cheek"
    )
    mat_ear_tip = make_toon_material("Sonny_EarDark", "#5e3318", rim_tint=rim_rgb, rim_strength=0.24)
    mat_shirt = make_toon_material(
        "Sonny_Shirt", tex_path=_tex(tex_dir, "sonny_shirt.png"), rim_tint=rim_rgb, rim_strength=0.28, splatter_group="sonny_body"
    )
    mat_sleeve = make_toon_material(
        "Sonny_SleeveCream", "#f2e5c6", rim_tint=rim_rgb, rim_strength=0.26, splatter_group="sonny_body"
    )
    mat_mouth_in = make_toon_material("Sonny_MouthDark", "#28070c", rim_strength=0.05)
    mat_pants = make_toon_material("Sonny_Pants", "#40434c", rim_tint=rim_rgb, rim_strength=0.28)
    mat_burgundy = make_toon_material("Sonny_Burgundy", "#7c2030", rim_tint=rim_rgb, rim_strength=0.30)
    mat_glove = make_toon_material(
        "Sonny_Glove", "#f7f2e4", rim_tint=rim_rgb, rim_strength=0.28, splatter_group="sonny_body"
    )
    mat_shoe_cream = make_toon_material("Sonny_ShoeCream", "#f2e5c8", rim_tint=rim_rgb, spec_step=0.25)
    mat_nose = make_toon_material("Sonny_Nose", "#141012", rim_tint=(0.95, 0.90, 0.85), rim_strength=0.22, spec_step=0.55)
    mat_sclera = make_eye_material("Sonny_Sclera", "#fffdf5", emissive=0.22)
    mat_pupil = make_eye_material("Sonny_Pupil", "#0b080a", emissive=0.0)
    mat_teeth = make_eye_material("Sonny_Teeth", "#fcf6e8", emissive=0.14)
    mat_tongue = make_toon_material("Sonny_Tongue", "#cf3c48", rim_strength=0.15)
    mat_ink = get_ink_outline_material()

    root = create_empty("Sonny_Root", loc=(-1.45, 0.15, 0.0), rot=(0.0, 0.0, 1.35))
    pelvis = create_empty("Sonny_Pelvis", loc=(0.0, 0.0, 0.78), parent=root)
    torso = create_empty("Sonny_Torso", loc=(0.0, 0.0, 0.06), parent=pelvis)
    chest = create_empty("Sonny_ChestPivot", loc=(0.0, 0.0, 0.28), parent=torso)

    # Articulated 2-segment legs + oxblood-and-cream saddle shoes
    hip_l, knee_l, foot_l = _make_jointed_leg("Sonny", "L", (-0.14, 0.0, 0.0), 0.36, 0.36, (0.095, 0.082, 0.074), mat_pants, pelvis)
    hip_r, knee_r, foot_r = _make_jointed_leg("Sonny", "R", (0.14, 0.0, 0.0), 0.36, 0.36, (0.095, 0.082, 0.074), mat_pants, pelvis)
    for sn, ft in (("L", foot_l), ("R", foot_r)):
        create_sculpted_sphere(
            f"Sonny_Shoe_{sn}", radius=0.11, scale=(0.92, 1.72, 0.56), mat=mat_shoe_cream,
            loc=(0.0, -0.07, -0.02), parent=ft
        )
        create_sculpted_sphere(
            f"Sonny_ShoeSaddle_{sn}", radius=0.096, scale=(1.02, 0.72, 0.62), mat=mat_burgundy,
            loc=(0.0, -0.03, -0.005), parent=ft
        )

    # Charcoal slacks hips
    create_loft_mesh(
        "Sonny_Hips",
        [
            (-0.08, 0.21, 0.165, 0, 0),
            (0.02, 0.23, 0.175, 0, 0),
            (0.11, 0.20, 0.155, 0, 0),
        ],
        segments=24, mat=mat_pants, subsurf=2, outline=0.009, parent=pelvis
    )

    # Frayed burgundy towel hanging from rear hip pocket like a tail + hound tail
    towel_hip = create_rubber_hose_tube(
        "Sonny_HipTowel",
        [(0.12, 0.14, 0.05), (0.20, 0.28, -0.06), (0.25, 0.38, -0.25), (0.21, 0.44, -0.40)],
        radii=[0.042, 0.068, 0.085, 0.028], mat=mat_burgundy, outline=0.008, parent=pelvis
    )
    tail = create_rubber_hose_tube(
        "Sonny_Tail",
        [(0.0, 0.16, -0.02), (0.0, 0.30, -0.14), (-0.02, 0.40, -0.28)],
        radii=[0.044, 0.034, 0.015], mat=mat_fur, outline=0.008, parent=pelvis
    )

    # Seamless bowling shirt torso (with fixed left-to-right "Sonny" script & suspenders!)
    create_loft_mesh(
        "Sonny_ShirtTorso",
        [
            (-0.01, 0.195, 0.15, 0, 0),
            (0.14, 0.225, 0.17, 0, -0.01),
            (0.32, 0.245, 0.18, 0, -0.01),
            (0.49, 0.235, 0.17, 0, 0.0),
            (0.58, 0.135, 0.12, 0, 0.0),
        ],
        segments=28, mat=mat_shirt, subsurf=2, outline=0.0095, parent=torso
    )

    # Sculpted neck + maroon bowling camp collar (shortened & grounded cleanly — zero loose bandana!)
    create_loft_mesh(
        "Sonny_Neck",
        [
            (0.22, 0.095, 0.092, 0, 0),
            (0.32, 0.078, 0.080, 0, -0.01),
            (0.42, 0.084, 0.084, 0, -0.01),
        ],
        segments=20, mat=mat_fur, subsurf=1, outline=0.0085, parent=chest
    )
    create_loft_mesh(
        "Sonny_CampCollar",
        [
            (0.22, 0.145, 0.132, 0, 0),
            (0.29, 0.132, 0.120, 0, -0.01),
        ],
        segments=20, mat=mat_burgundy, subsurf=1, outline=0.007, parent=chest
    )

    # --- HEAD (Turnaround-faithful caramel hound with elongated cream muzzle, droopy jowls & murderous snarl!) ---
    head = create_empty("Sonny_Head", loc=(0.0, -0.02, 0.43), parent=chest)

    create_loft_mesh(
        "Sonny_Cranium",
        [
            (-0.04, 0.135, 0.145, 0, 0.02),
            (0.06, 0.175, 0.185, 0, 0.01),
            (0.19, 0.188, 0.195, 0, 0.01),
            (0.31, 0.158, 0.168, 0, 0.02),
            (0.38, 0.095, 0.105, 0, 0.02),
        ],
        segments=26, mat=mat_fur, subsurf=2, outline=0.0095, parent=head
    )

    # Sculpted elongated cream hound snout (matches sonny-color-turnaround.jpeg profile — NOT a Snoopy ball!)
    create_loft_mesh(
        "Sonny_SnoutBridge",
        [
            (0.00, 0.125, 0.088, 0, 0.0),
            (0.14, 0.118, 0.084, 0, 0.008),
            (0.28, 0.098, 0.074, 0, 0.016),
            (0.38, 0.068, 0.056, 0, 0.022),
        ],
        segments=22, mat=mat_muzzle, subsurf=2, outline=0.009,
        loc=(0.0, -0.10, 0.085), rot=(math.pi / 2 + 0.05, 0.0, 0.0), parent=head
    )
    # Classic 1930s droopy curved hound cheek jowls
    for side_n, cx in (("L", -0.108), ("R", 0.108)):
        create_sculpted_sphere(
            f"Sonny_Cheek_{side_n}", radius=0.092, scale=(0.95, 1.25, 0.84), mat=mat_muzzle,
            subsurf=1, outline=0.006, loc=(cx, -0.18, 0.065), parent=head
        )
        # Signature freckle/whisker dots on snout sides
        for wi, (wy, wz) in enumerate(((-0.28, 0.075), (-0.33, 0.062), (-0.31, 0.092))):
            create_sculpted_sphere(
                f"Sonny_Freckle_{side_n}_{wi}", radius=0.009, mat=mat_ink, subsurf=0, outline=0.0,
                loc=(cx * 0.92, wy, wz), parent=head, ink_target=False
            )

    # Big glossy black hound nose perched proudly at snout tip
    create_sculpted_sphere(
        "Sonny_Nose", radius=0.068, scale=(1.18, 0.88, 0.78), mat=mat_nose,
        subsurf=1, outline=0.007, loc=(0.0, -0.495, 0.118), parent=head
    )

    # Recessed dark mouth interior + sharp upper canine snarl row
    create_sculpted_sphere(
        "Sonny_MouthCavity", radius=0.095, scale=(0.86, 1.22, 0.56), mat=mat_mouth_in,
        subsurf=1, outline=0.0, loc=(0.0, -0.24, 0.025), parent=head, ink_target=False
    )
    for ti, tx in enumerate((-0.076, -0.040, 0.0, 0.040, 0.076)):
        is_fang = abs(tx) > 0.06
        create_sculpted_sphere(
            f"Sonny_Tooth_{ti}", radius=0.019 if is_fang else 0.016,
            scale=(0.75, 0.65, 1.65 if is_fang else 1.15), mat=mat_teeth, subsurf=0, outline=0.004,
            loc=(tx, -0.36 + abs(tx) * 0.55, 0.018), parent=head, ink_target=False
        )

    # Articulated Lower Jaw + Tongue
    jaw = create_empty("Sonny_Jaw", loc=(0.0, -0.12, 0.02), parent=head)
    create_sculpted_sphere(
        "Sonny_LowerJaw", radius=0.102, scale=(0.84, 1.38, 0.42), mat=mat_muzzle,
        subsurf=1, outline=0.0085, loc=(0.0, -0.14, -0.032), parent=jaw
    )
    create_sculpted_sphere(
        "Sonny_Tongue", radius=0.052, scale=(0.90, 1.28, 0.30), mat=mat_tongue,
        subsurf=1, outline=0.0, loc=(0.0, -0.15, 0.002), parent=jaw, ink_target=False
    )

    # Expressive heavy-lidded cartoon eyes (larger, vivid, closely spaced like turnaround!)
    eye_l = create_cartoon_eye(
        "Sonny_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.078, lid_droop=0.32, loc=(-0.068, -0.172, 0.212), parent=head
    )
    eye_r = create_cartoon_eye(
        "Sonny_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.078, lid_droop=0.32, loc=(0.068, -0.172, 0.212), parent=head
    )
    # Bold visible crimson cheek blood-slash decal on Sonny's cheek (wipes cleanly away during Shot 6 towel-wipe!)
    mat_cheek_blood = make_blood_material("Sonny_CheekBloodStreak", dark=False)
    cheek_blood = create_empty("Sonny_CheekBlood", loc=(-0.135, -0.25, 0.085), parent=head)
    for bi, (bx, by, bz, bs) in enumerate(((0.0, 0.0, 0.0, (0.55, 1.35, 0.48)), (-0.012, -0.045, 0.018, (0.42, 0.95, 0.36)), (-0.008, 0.038, -0.022, (0.48, 0.85, 0.34)))):
        create_sculpted_sphere(
            f"Sonny_CheekSplat_{bi}", radius=0.032, scale=bs, mat=mat_cheek_blood,
            subsurf=0, outline=0.0, loc=(bx, by, bz), parent=cheek_blood, ink_target=False
        )
    cheek_blood.scale = (0.001, 0.001, 0.001)

    # Thick matte 1930s ink eyebrows (ZERO glossy nose specular, clearly proud of brow ridge!)
    brow_l = create_sculpted_sphere(
        "Sonny_BrowL", radius=0.026, scale=(3.0, 0.85, 0.78), mat=mat_ink, subsurf=0, outline=0.0,
        loc=(-0.076, -0.226, 0.304), rot=(0.0, 0.22, 0.14), parent=head, ink_target=False
    )
    brow_r = create_sculpted_sphere(
        "Sonny_BrowR", radius=0.026, scale=(3.0, 0.85, 0.78), mat=mat_ink, subsurf=0, outline=0.0,
        loc=(0.076, -0.226, 0.304), rot=(0.0, -0.22, -0.14), parent=head, ink_target=False
    )

    # Floppy teardrop hound ears with dark brown outer patch
    ears = []
    for side_n, sx in (("L", -0.172), ("R", 0.172)):
        ear_pivot = create_empty(f"Sonny_EarPivot_{side_n}", loc=(sx, 0.02, 0.26), parent=head)
        ear_rings = [
            (-0.48, 0.044, 0.026, sx * 0.30, 0.02),
            (-0.34, 0.076, 0.044, sx * 0.44, 0.03),
            (-0.18, 0.070, 0.044, sx * 0.40, 0.02),
            (-0.04, 0.048, 0.038, sx * 0.18, 0.01),
            (0.02, 0.026, 0.026, 0.0, 0.0),
        ]
        create_loft_mesh(
            f"Sonny_Ear_{side_n}", ear_rings, segments=20, mat=mat_ear_tip, subsurf=2, outline=0.0085, parent=ear_pivot
        )
        ears.append(ear_pivot)

    # --- ARTICULATED 2-SEGMENT ARMS (Integrated tapered bowling sleeves — NO floating ball shoulders!) ---
    arm_r, forearm_r, wrist_r = _make_jointed_arm(
        "Sonny", "R", (0.24, -0.01, 0.18), 0.34, 0.34, (0.048, 0.042, 0.038), mat_fur, mat_fur, chest
    )
    arm_l, forearm_l, wrist_l = _make_jointed_arm(
        "Sonny", "L", (-0.24, -0.01, 0.18), 0.34, 0.34, (0.048, 0.042, 0.038), mat_fur, mat_fur, chest
    )
    for sn, ap in (("R", arm_r), ("L", arm_l)):
        # Smooth tapered bowling shirt short-sleeve + burgundy cuff hugging upper arm
        create_loft_mesh(
            f"Sonny_Sleeve_{sn}",
            [
                (-0.16, 0.078, 0.078, 0, 0),
                (-0.08, 0.095, 0.092, 0, 0),
                (0.02, 0.088, 0.085, 0, 0),
                (0.06, 0.055, 0.055, 0, 0),
            ],
            segments=20, mat=mat_sleeve, subsurf=1, outline=0.0085, parent=ap
        )
        create_loft_mesh(
            f"Sonny_SleeveCuff_{sn}",
            [(-0.175, 0.083, 0.083, 0, 0), (-0.145, 0.084, 0.084, 0, 0)],
            segments=20, mat=mat_burgundy, subsurf=0, outline=0.006, parent=ap
        )

    # Closed-finger 4-fingered white cartoon gloves at wrists (orient fingers along -Z rest so wrist/forearm works naturally!)
    hand_r = create_cartoon_glove(
        "Sonny_HandR", mat_glove, mat_ink, side=1, scale=1.08, fist=0.88,
        loc=(0.0, 0.0, -0.02), rot=(math.pi, 0.0, 0.0), parent=wrist_r
    )
    hand_l = create_cartoon_glove(
        "Sonny_HandL", mat_glove, mat_ink, side=-1, scale=1.04, fist=0.35,
        loc=(0.0, 0.0, -0.02), rot=(math.pi, 0.0, 0.0), parent=wrist_l
    )

    # Folded light-parchment & burgundy-trimmed frayed wipe rag (clearly readable cloth — NOT a bloody red mitten!)
    mat_rag = make_toon_material("Sonny_WipeRag", "#f2e2c0", rim_tint=rim_rgb, rim_strength=0.25, splatter_group="sonny_body")
    wipe_towel = create_empty("Sonny_WipeTowel", loc=(0.0, -0.05, 0.11), parent=hand_l)
    create_loft_mesh(
        "Sonny_WipeRagCloth",
        [
            (-0.18, 0.088, 0.016, 0.0, 0.0),
            (-0.08, 0.112, 0.020, 0.01, -0.01),
            (0.04, 0.095, 0.024, -0.01, 0.0),
            (0.14, 0.052, 0.018, 0.0, 0.01),
        ],
        segments=16, mat=mat_rag, subsurf=1, outline=0.007, parent=wipe_towel
    )
    create_loft_mesh(
        "Sonny_WipeRagTrim",
        [(-0.18, 0.090, 0.018, 0, 0), (-0.13, 0.096, 0.020, 0, 0)],
        segments=14, mat=mat_burgundy, subsurf=0, outline=0.005, parent=wipe_towel
    )
    wipe_towel.scale = (0.001, 0.001, 0.001)

    # Boss-specific signature kill weapon attached to Sonny's right glove (plus world-space projectile/glint helpers!)
    weapon_bundle = build_weapon(boss_id, tex_dir, rim_rgb, parent=hand_r)

    return {
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "chest": chest,
        "head": head,
        "jaw": jaw,
        "eye_l_lid": eye_l["lid"],
        "eye_r_lid": eye_r["lid"],
        "eye_l_pupil": eye_l["pupil"],
        "eye_r_pupil": eye_r["pupil"],
        "brow_l": brow_l,
        "brow_r": brow_r,
        "ear_l": ears[0],
        "ear_r": ears[1],
        "hip_l": hip_l,
        "knee_l": knee_l,
        "foot_l": foot_l,
        "hip_r": hip_r,
        "knee_r": knee_r,
        "foot_r": foot_r,
        "arm_r": arm_r,
        "forearm_r": forearm_r,
        "wrist_r": wrist_r,
        "hand_r": hand_r,
        "arm_l": arm_l,
        "forearm_l": forearm_l,
        "wrist_l": wrist_l,
        "hand_l": hand_l,
        "hip_towel": towel_hip,
        "wipe_towel": wipe_towel,
        "cheek_blood": cheek_blood,
        "tail": tail,
        **weapon_bundle,
    }


def build_weapon(
    boss_id: str,
    tex_dir: str,
    rim_rgb: tuple[float, float, float],
    parent: bpy.types.Object,
) -> dict[str, bpy.types.Object]:
    """Builds the hero 3D kill weapon + metallic glint star + world-space projectile (for thrown/fired kills!)."""
    # Mounted in hand_r (+Z is along glove fingers, which points forward when arm_r is raised!)
    w_root = create_empty(f"Weapon_{boss_id}", loc=(0.0, -0.02, 0.13), parent=parent)
    mat_steel = make_toon_material(
        "Mat_WeaponSteel", "#dce4ec", roughness=0.18, metallic=0.88, cel_blend=0.58, spec_step=0.72,
        rim_tint=rim_rgb, splatter_group="weapon_blood"
    )
    mat_dark_steel = make_toon_material(
        "Mat_WeaponDarkSteel", "#2f3640", roughness=0.28, metallic=0.82, cel_blend=0.62, spec_step=0.50, rim_tint=rim_rgb
    )
    mat_brass = make_toon_material(
        "Mat_WeaponBrass", "#e8b43e", roughness=0.22, metallic=0.84, cel_blend=0.58, spec_step=0.68, rim_tint=rim_rgb
    )
    mat_wood = make_toon_material("Mat_WeaponWood", "#663c1e", rim_tint=rim_rgb)
    mat_blood = make_blood_material()
    mat_glint = make_emissive_material("Mat_WeaponGlint", "#fff9e0", strength=5.5)

    # 4-point cartoon anime/1930s glint star on the weapon (flashes smoothly in Shot 2B!)
    glint = create_empty(f"WeaponGlint_{boss_id}", loc=(0.0, -0.08, 0.44), parent=w_root)
    for rot_z in (0.0, math.pi / 2):
        create_sculpted_sphere(
            f"GlintRay_{boss_id}_{rot_z:.1f}", radius=0.015, scale=(7.5, 0.6, 0.6),
            mat=mat_glint, subsurf=0, outline=0.0, rot=(0, rot_z, 0), parent=glint, ink_target=False
        )
    glint.scale = (0.001, 0.001, 0.001)

    extra_w: dict[str, bpy.types.Object] = {"weapon": w_root, "weapon_glint": glint}

    if boss_id == "bertie":
        # Jagged shattered emerald champagne bottle (LAST CALL)
        mat_glass = make_toon_material(
            "Mat_EmeraldBottle", "#228c3e", roughness=0.10, metallic=0.08, cel_blend=0.65,
            spec_step=0.75, rim_tint=(0.45, 1.0, 0.55)
        )
        create_loft_mesh(
            "Weapon_Bottle",
            [
                (-0.10, 0.038, 0.038, 0, 0),
                (0.12, 0.044, 0.044, 0, 0),
                (0.24, 0.118, 0.118, 0, 0),
                (0.46, 0.124, 0.124, 0, 0),
                (0.58, 0.102, 0.068, 0.02, 0),
                (0.70, 0.022, 0.014, 0.04, 0),
            ],
            segments=20, mat=mat_glass, subsurf=1, outline=0.009, parent=w_root
        )
        create_loft_mesh(
            "Weapon_BottleFoil",
            [(-0.04, 0.046, 0.046, 0, 0), (0.11, 0.048, 0.048, 0, 0)],
            segments=18, mat=mat_brass, subsurf=0, outline=0.006, parent=w_root
        )
        for si, ang in enumerate((0.0, 1.25, 2.5, 3.8, 5.1)):
            create_loft_mesh(
                f"Weapon_Shard_{si}",
                [(0.44, 0.040, 0.014, 0, 0), (0.68 + (si % 2) * 0.09, 0.006, 0.004, 0, 0)],
                segments=8, mat=mat_glass if si % 2 == 0 else mat_blood, subsurf=0, outline=0.005,
                loc=(math.cos(ang) * 0.088, math.sin(ang) * 0.088, 0.0), rot=(0, 0, ang), parent=w_root
            )
        glint.location = (0.08, -0.10, 0.56)

    elif boss_id == "charlie":
        # Massive gleaming steel butcher cleaver (SPECIAL OF THE DAY)
        create_loft_mesh(
            "Weapon_CleaverHandle",
            [(-0.18, 0.036, 0.028, 0, 0), (0.14, 0.040, 0.030, 0, 0)],
            segments=14, mat=mat_wood, subsurf=1, outline=0.008, parent=w_root
        )
        create_loft_mesh(
            "Weapon_CleaverBlade",
            [
                (0.12, 0.013, 0.16, 0, -0.06),
                (0.44, 0.013, 0.22, 0, -0.09),
                (0.76, 0.011, 0.24, 0, -0.10),
                (0.80, 0.006, 0.20, 0, -0.08),
            ],
            segments=12, mat=mat_steel, subsurf=0, outline=0.009, parent=w_root
        )
        # Hanging hole in cleaver blade corner
        create_sculpted_sphere(
            "Weapon_CleaverHole", radius=0.028, scale=(0.6, 1.0, 1.0),
            mat=get_ink_outline_material(), subsurf=0, outline=0.0, loc=(0.0, -0.22, 0.68), parent=w_root, ink_target=False
        )
        glint.location = (0.04, -0.22, 0.54)

    elif boss_id == "desi":
        # Taut gleaming razor clothesline cable + twin brass handles (LINE DRY)
        create_rubber_hose_tube(
            "Weapon_CableLoop",
            [(-0.36, 0.0, 0.02), (-0.22, -0.22, 0.24), (0.0, -0.34, 0.44), (0.22, -0.22, 0.24), (0.36, 0.0, 0.02)],
            radii=0.018, mat=mat_steel, outline=0.006, parent=w_root
        )
        for hx in (-0.36, 0.36):
            create_loft_mesh(
                f"Weapon_CableGrip_{hx}",
                [(-0.08, 0.035, 0.035, 0, 0), (0.08, 0.035, 0.035, 0, 0)],
                segments=14, mat=mat_brass, subsurf=0, outline=0.007, loc=(hx, 0.0, 0.02), parent=w_root
            )
        glint.location = (0.0, -0.34, 0.44)

    elif boss_id == "tippi":
        # Long gleaming chrome cabaret spear-pole (LAST DANCE)
        create_loft_mesh(
            "Weapon_Pole",
            [
                (-0.65, 0.038, 0.038, 0, 0),
                (0.95, 0.038, 0.038, 0, 0),
                (1.18, 0.056, 0.056, 0, 0),
                (1.52, 0.006, 0.006, 0, 0),
            ],
            segments=18, mat=mat_steel, subsurf=0, outline=0.009, parent=w_root
        )
        create_loft_mesh(
            "Weapon_PoleCollar",
            [(0.92, 0.055, 0.055, 0, 0), (1.02, 0.055, 0.055, 0, 0)],
            segments=18, mat=mat_brass, subsurf=0, outline=0.007, parent=w_root
        )
        # World-space planted pole for Shots 5C & 6 (impaling Tippi upright into stage!)
        planted_pole = create_empty("Prop_PlantedPole", loc=(1.15, -0.05, 0.0))
        create_loft_mesh(
            "PlantedPole_Shaft",
            [(0.0, 0.040, 0.040, 0, 0), (2.45, 0.040, 0.040, 0, 0), (2.78, 0.006, 0.006, 0, 0)],
            segments=18, mat=mat_steel, subsurf=0, outline=0.009, parent=planted_pole
        )
        planted_pole.scale = (0.001, 0.001, 0.001)
        extra_w["planted_pole"] = planted_pole
        glint.location = (0.0, -0.06, 1.24)

    elif boss_id == "bessie":
        # Jagged shattered 78-RPM black vinyl saw disc with crimson center label (FINAL SPIN)
        mat_vinyl = make_toon_material("Mat_VinylDisc", "#1a1824", roughness=0.14, spec_step=0.65, rim_tint=(0.95, 0.35, 1.0))
        mat_label = make_toon_material("Mat_VinylLabel", "#de243c", rim_tint=rim_rgb)

        def _build_vinyl_disc(prefix: str, p: bpy.types.Object) -> bpy.types.Object:
            v_root = create_empty(prefix, parent=p)
            create_loft_mesh(
                f"{prefix}_Disc",
                [(0.0, 0.36, 0.36, 0, 0), (0.022, 0.36, 0.36, 0, 0)],
                segments=32, mat=mat_vinyl, subsurf=0, outline=0.009, rot=(math.pi / 2, 0, 0), parent=v_root
            )
            create_sculpted_sphere(
                f"{prefix}_Label", radius=0.12, scale=(1.0, 0.24, 1.0), mat=mat_label,
                subsurf=0, outline=0.006, parent=v_root
            )
            # Jagged saw-teeth shards around rim
            for si in range(8):
                a = si * (math.tau / 8.0)
                create_loft_mesh(
                    f"{prefix}_Tooth_{si}",
                    [(0.0, 0.035, 0.012, 0, 0), (0.09, 0.005, 0.005, 0, 0)],
                    segments=6, mat=mat_vinyl, subsurf=0, outline=0.004,
                    loc=(math.cos(a) * 0.34, 0.0, math.sin(a) * 0.34), rot=(0, -a + math.pi / 2, 0), parent=v_root
                )
            return v_root

        v_hand = _build_vinyl_disc("Weapon_VinylHand", w_root)
        v_hand.location = (0.0, -0.02, 0.34)
        # Separate world-space thrown/spinning vinyl saw-disc for Shots 4..6!
        v_proj = _build_vinyl_disc("Weapon_VinylThrown", None)
        v_proj.location = (0.0, 0.0, -5.0)
        v_proj.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = v_proj
        glint.location = (0.14, -0.06, 0.48)

    elif boss_id == "harry":
        # Heavy curved steel garage tow-hook + linked chain (CHOP SHOP CHOP)
        create_rubber_hose_tube(
            "Weapon_TowHook",
            [(0.0, 0.0, -0.04), (0.0, 0.0, 0.34), (0.16, -0.06, 0.58), (0.04, -0.14, 0.78), (-0.14, -0.10, 0.66)],
            radii=[0.050, 0.048, 0.044, 0.034, 0.012], mat=mat_steel, outline=0.009, parent=w_root
        )
        for ci in range(4):
            create_sculpted_sphere(
                f"Weapon_ChainLink_{ci}", radius=0.048, scale=(0.6, 1.0, 1.35), mat=mat_dark_steel,
                subsurf=0, outline=0.006, loc=(0.0, 0.0, -0.08 - ci * 0.09), rot=(0, 0, (ci % 2) * 1.57), parent=w_root
            )
        glint.location = (0.14, -0.10, 0.66)

    elif boss_id == "ivy":
        # Authentic leaded stained-glass Tiffany lamp + brass stem (LIGHTS OUT)
        mat_tiffany = make_stained_glass_material("Mat_TiffanyStainedGlass", _tex(tex_dir, "tiffany_lamp.png"), strength=2.2)
        create_loft_mesh(
            "Weapon_LampStem",
            [(-0.16, 0.032, 0.032, 0, 0), (0.48, 0.028, 0.028, 0, 0)],
            segments=16, mat=mat_brass, subsurf=0, outline=0.008, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LampBase",
            [(-0.20, 0.095, 0.095, 0, 0), (-0.14, 0.055, 0.055, 0, 0)],
            segments=16, mat=mat_brass, subsurf=0, outline=0.008, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LampShade",
            [
                (0.40, 0.28, 0.28, 0, 0),
                (0.52, 0.24, 0.24, 0, 0),
                (0.64, 0.12, 0.12, 0, 0),
                (0.70, 0.03, 0.03, 0, 0),
            ],
            segments=20, mat=mat_tiffany, subsurf=0, outline=0.010, parent=w_root
        )
        # World-space smashed lamp shade jammed crooked over Ivy's head/floor in Shots 4..6!
        smashed_shade = create_loft_mesh(
            "Prop_SmashedTiffanyShade",
            [(0.0, 0.30, 0.30, 0, 0), (0.14, 0.25, 0.25, 0, 0), (0.26, 0.11, 0.11, 0, 0), (0.32, 0.03, 0.03, 0, 0)],
            segments=20, mat=mat_tiffany, subsurf=0, outline=0.010, loc=(1.1, -0.05, -5.0)
        )
        smashed_shade.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = smashed_shade
        glint.location = (0.14, -0.22, 0.54)

    elif boss_id == "kewpie":
        # Heavy smoking steel Bowling Ball Launcher cannon + SPIKED BOWLING BALL projectile + muzzle flame!
        create_loft_mesh(
            "Weapon_LauncherBarrel",
            [
                (-0.24, 0.14, 0.14, 0, 0),
                (0.42, 0.16, 0.16, 0, 0),
                (0.84, 0.185, 0.185, 0, 0),
                (0.94, 0.205, 0.205, 0, 0),
            ],
            segments=24, mat=mat_dark_steel, subsurf=0, outline=0.010, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherRing",
            [(0.84, 0.208, 0.208, 0, 0), (0.95, 0.218, 0.218, 0, 0)],
            segments=24, mat=mat_brass, subsurf=0, outline=0.008, parent=w_root
        )
        # World-space SPIKED BLACK BOWLING BALL projectile (matches kewpie-turnaround.jpeg!)
        mat_bball = make_toon_material("Mat_SpikedBowlingBall", "#1a1e28", spec_step=0.72, rim_tint=(1.0, 0.55, 0.20))
        bball = create_empty("Prop_SpikedBowlingBall", loc=(0.0, 0.0, -5.0))
        create_sculpted_sphere("Bball_Core", radius=0.18, mat=mat_bball, subsurf=1, outline=0.009, parent=bball)
        for sx, sy, sz in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.7, 0.7, 0), (-0.7, 0.7, 0)]:
            v_len = math.sqrt(sx * sx + sy * sy + sz * sz)
            nx, ny, nz = sx / v_len, sy / v_len, sz / v_len
            create_sculpted_sphere(
                f"Bball_Spike_{sx}_{sy}_{sz}", radius=0.036, scale=(0.8, 0.8, 2.2), mat=mat_steel,
                subsurf=0, outline=0.005, loc=(nx * 0.19, ny * 0.19, nz * 0.19), parent=bball
            )
        bball.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = bball

        # Cartoon orange-gold muzzle blast cone
        mat_blast = make_emissive_material("Mat_MuzzleBlast", "#ffaa28", strength=6.0)
        m_flame = create_loft_mesh(
            "Weapon_MuzzleFlame",
            [(0.95, 0.12, 0.12, 0, 0), (1.28, 0.34, 0.34, 0, 0), (1.62, 0.04, 0.04, 0, 0)],
            segments=14, mat=mat_blast, subsurf=0, outline=0.0, parent=w_root, ink_target=False
        )
        m_flame.scale = (0.001, 0.001, 0.001)
        extra_w["muzzle_flame"] = m_flame
        glint.location = (0.0, -0.18, 0.90)

    return extra_w


# ---------------------------------------------------------------------------
# ALL 8 BOSSES (Turnaround-faithful sculpted silhouettes, connected limbs/necks, boss-specific trauma!)
# ---------------------------------------------------------------------------

def build_boss(boss_id: str, tex_dir: str, rim_rgb: tuple[float, float, float]) -> dict[str, bpy.types.Object]:
    """
    Returns an articulated boss rig dictionary with full joint handles:
    root, pelvis, torso, upper_chest, head, jaw,
    hip_l, knee_l, hip_r, knee_r, arm_l, forearm_l, arm_r, forearm_r,
    eye_l_lid, eye_r_lid, eye_l_pupil, eye_r_pupil, extra
    """
    root = create_empty(f"Boss_{boss_id}_Root", loc=(1.10, -0.05, 0.0), rot=(0.0, 0.0, -1.35))
    pelvis = create_empty(f"Boss_{boss_id}_Pelvis", loc=(0.0, 0.0, 0.80), parent=root)
    torso = create_empty(f"Boss_{boss_id}_Torso", loc=(0.0, 0.0, 0.0), parent=pelvis)
    upper_chest = create_empty(f"Boss_{boss_id}_UpperChest", loc=(0.0, 0.0, 0.40), parent=torso)

    mat_sclera = make_eye_material(f"{boss_id}_Sclera", "#fffdf5", emissive=0.26)
    mat_yellow_eye = make_eye_material(f"{boss_id}_YellowEye", "#ffd83e", emissive=0.48)
    mat_pupil = make_eye_material(f"{boss_id}_Pupil", "#0b080a", emissive=0.0)
    mat_teeth = make_eye_material(f"{boss_id}_Teeth", "#faf2df", emissive=0.14)
    mat_blood = make_blood_material()
    mat_bone = make_bone_material()
    mat_ink = get_ink_outline_material()

    extra: dict[str, bpy.types.Object] = {}
    head = create_empty(f"Boss_{boss_id}_Head", loc=(0.0, -0.03, 0.56), parent=upper_chest)
    jaw = create_empty(f"Boss_{boss_id}_Jaw", loc=(0.0, -0.14, -0.02), parent=head)

    def _add_x_eyes(el_loc: tuple[float, float, float], er_loc: tuple[float, float, float], r_eye: float) -> bpy.types.Object:
        """Crisp 1930s cartoon dead X-eyes overlay that snaps ON at death/finale so dead bosses read unmistakably DEAD!"""
        x_root = create_empty(f"Boss_{boss_id}_XEyes", parent=head)
        for sn, (ex, ey, ez) in (("L", el_loc), ("R", er_loc)):
            for ri, rot_y in enumerate((0.78, -0.78)):
                create_sculpted_sphere(
                    f"Boss_{boss_id}_XBar_{sn}_{ri}", radius=r_eye * 0.22, scale=(0.9, 0.5, 4.6),
                    mat=mat_ink, subsurf=0, outline=0.0, loc=(ex, ey - r_eye * 0.85, ez),
                    rot=(0.0, rot_y, 0.0), parent=x_root, ink_target=False
                )
        x_root.scale = (0.001, 0.001, 0.001)
        return x_root

    # Default dummy joint handles (replaced per boss with real articulated legs/arms!)
    hip_l = create_empty(f"Boss_{boss_id}_HipL", loc=(-0.18, 0, 0), parent=pelvis)
    knee_l = create_empty(f"Boss_{boss_id}_KneeL", loc=(0, 0, -0.36), parent=hip_l)
    hip_r = create_empty(f"Boss_{boss_id}_HipR", loc=(0.18, 0, 0), parent=pelvis)
    knee_r = create_empty(f"Boss_{boss_id}_KneeR", loc=(0, 0, -0.36), parent=hip_r)
    arm_l = create_empty(f"Boss_{boss_id}_ArmL", loc=(-0.44, 0, 0.30), parent=upper_chest)
    forearm_l = create_empty(f"Boss_{boss_id}_ForearmL", loc=(0, 0, -0.30), parent=arm_l)
    arm_r = create_empty(f"Boss_{boss_id}_ArmR", loc=(0.44, 0, 0.30), parent=upper_chest)
    forearm_r = create_empty(f"Boss_{boss_id}_ForearmR", loc=(0, 0, -0.30), parent=arm_r)

    if boss_id == "bertie":
        # Hulking grizzly bartender: warm brown fur, COOL GREY muzzle, rolled white shirt sleeves + gold bands,
        # muscular brown bear forearms & clawed paws, black pinstripe vest, bow tie, draped cream apron!
        mat_fur = make_toon_material("Bertie_Fur", "#683822", rim_tint=rim_rgb, rim_strength=0.38, splatter_group="boss_blood")
        mat_muzzle = make_toon_material("Bertie_Muzzle", "#a5aab2", rim_tint=rim_rgb, rim_strength=0.25, splatter_group="boss_blood")
        mat_vest = make_toon_material("Bertie_Vest", tex_path=_tex(tex_dir, "bertie_vest.png"), rim_tint=rim_rgb, rim_strength=0.35, splatter_group="boss_blood")
        mat_apron = make_toon_material("Bertie_Apron", "#f0e5cc", rim_tint=rim_rgb, rim_strength=0.26, splatter_group="boss_blood")
        mat_shirt = make_toon_material("Bertie_Shirt", "#f5edd8", rim_tint=rim_rgb, rim_strength=0.24, splatter_group="boss_blood")
        mat_gold = make_toon_material("Bertie_Gold", "#e8b43c", metallic=0.80, cel_blend=0.60, spec_step=0.65)
        mat_black = make_toon_material("Bertie_Black", "#1c1822", rim_tint=rim_rgb, rim_strength=0.30, spec_step=0.35)
        mat_mouth_in = make_toon_material("Bertie_MouthDark", "#2a070c", rim_strength=0.05)

        hip_l, knee_l, foot_l = _make_jointed_leg("Bertie", "L", (-0.23, 0, 0.04), 0.36, 0.36, (0.17, 0.15, 0.13), mat_fur, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Bertie", "R", (0.23, 0, 0.04), 0.36, 0.36, (0.17, 0.15, 0.13), mat_fur, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Bertie_Paw_{sn}", radius=0.145, scale=(1.12, 1.50, 0.56), mat=mat_fur, loc=(0, -0.08, -0.02), parent=ft)
            for ci, cx in enumerate((-0.075, 0.0, 0.075)):
                create_loft_mesh(f"Bertie_FootClaw_{sn}_{ci}", [(0, 0.02, 0.02, 0, 0), (0.07, 0.004, 0.004, 0, 0)],
                                 segments=8, mat=mat_gold, subsurf=0, outline=0.004, loc=(cx, -0.22, -0.04), rot=(math.pi / 2, 0, 0), parent=ft)

        # Draped cream apron smoothly flowing over bear hips (NO marshmallow snowman seam!)
        create_loft_mesh(
            "Bertie_ApronSkirt",
            [
                (-0.32, 0.52, 0.42, 0, -0.02),
                (-0.04, 0.53, 0.44, 0, -0.03),
                (0.24, 0.51, 0.43, 0, -0.03),
                (0.42, 0.48, 0.40, 0, -0.02),
            ],
            segments=28, mat=mat_apron, subsurf=2, outline=0.010, parent=torso
        )
        # Burly pinstripe vest upper chest
        create_loft_mesh(
            "Bertie_UpperTorso",
            [
                (-0.06, 0.49, 0.41, 0, -0.02),
                (0.14, 0.55, 0.44, 0, -0.03),
                (0.38, 0.50, 0.40, 0, -0.01),
                (0.52, 0.32, 0.26, 0, 0.0),
            ],
            segments=28, mat=mat_vest, subsurf=2, outline=0.010, parent=upper_chest
        )
        # Tied apron bow at back waist
        for bx, brot in ((-0.12, 0.25), (0.12, -0.25)):
            create_sculpted_sphere(f"Bertie_ApronTie_{bx}", radius=0.09, scale=(1.2, 0.45, 0.75), mat=mat_apron, loc=(bx, 0.42, 0.36), rot=(0, brot, 0), parent=torso)
        # Black bow tie
        for bx, brot in ((-0.095, 0.22), (0.095, -0.22)):
            create_sculpted_sphere(f"Bertie_Bow_{bx}", radius=0.088, scale=(1.22, 0.48, 0.76), mat=mat_black, loc=(bx, -0.36, 0.46), rot=(0, brot, 0), parent=upper_chest)

        # Articulated muscular bear arms: rolled white dress shirt upper sleeves + gold sleeve bands + BARE BROWN FUR forearms + clawed paws!
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Bertie", "L", (-0.52, -0.02, 0.36), 0.34, 0.36, (0.155, 0.135, 0.115), mat_shirt, mat_fur, upper_chest, outline=0.0095)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Bertie", "R", (0.52, -0.02, 0.36), 0.34, 0.36, (0.155, 0.135, 0.115), mat_shirt, mat_fur, upper_chest, outline=0.0095)
        for sn, ap, wr in (("L", arm_l, wrist_l), ("R", arm_r, wrist_r)):
            create_loft_mesh(f"Bertie_GoldBand_{sn}", [(-0.24, 0.155, 0.155, 0, 0), (-0.19, 0.155, 0.155, 0, 0)],
                             segments=20, mat=mat_gold, subsurf=0, outline=0.006, parent=ap)
            create_sculpted_sphere(f"Bertie_HandPaw_{sn}", radius=0.135, scale=(1.10, 0.82, 1.25), mat=mat_fur, loc=(0, 0, -0.06), parent=wr)
            for ci, cx in enumerate((-0.07, 0.0, 0.07)):
                create_loft_mesh(f"Bertie_Claw_{sn}_{ci}", [(0, 0.018, 0.018, 0, 0), (0.065, 0.004, 0.004, 0, 0)],
                                 segments=8, mat=mat_gold, subsurf=0, outline=0.004, loc=(cx, -0.04, -0.18), rot=(math.pi, 0, 0), parent=wr)

        # Shaggy grizzly head + round ears + COOL GREY muzzle + dark mouth cavity + expressive brows
        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Bertie_Skull", radius=0.31, scale=(1.10, 1.02, 1.02), mat=mat_fur, subsurf=2, outline=0.010, loc=(0, 0, 0.15), parent=head)
        for sn, ex in (("L", -0.23), ("R", 0.23)):
            create_sculpted_sphere(f"Bertie_Ear_{sn}", radius=0.092, scale=(0.95, 0.55, 0.95), mat=mat_fur, loc=(ex, 0.02, 0.37), parent=head)
            create_sculpted_sphere(f"Bertie_CheekTuft_{sn}", radius=0.11, scale=(1.15, 0.72, 0.85), mat=mat_fur, loc=(ex * 1.15, -0.06, 0.07), parent=head)
        create_sculpted_sphere("Bertie_Muzzle", radius=0.165, scale=(1.15, 1.22, 0.78), mat=mat_muzzle, subsurf=2, outline=0.009, loc=(0, -0.25, 0.10), parent=head)
        create_sculpted_sphere("Bertie_Nose", radius=0.072, scale=(1.28, 0.82, 0.74), mat=mat_black, loc=(0, -0.43, 0.15), parent=head)
        create_sculpted_sphere("Bertie_MouthCavity", radius=0.125, scale=(1.02, 0.95, 0.78), mat=mat_mouth_in, subsurf=1, outline=0.0, loc=(0, -0.24, 0.02), parent=head, ink_target=False)
        for sn, bx, brot in (("L", -0.11, -0.32), ("R", 0.11, 0.32)):
            create_sculpted_sphere(f"Bertie_Brow_{sn}", radius=0.026, scale=(2.6, 0.8, 0.8), mat=mat_black, subsurf=0, outline=0.0, loc=(bx, -0.29, 0.33), rot=(0, brot, 0), parent=head, ink_target=False)
        jaw.location = (0.0, -0.18, 0.02)
        create_sculpted_sphere("Bertie_LowerJaw", radius=0.125, scale=(1.02, 1.18, 0.48), mat=mat_muzzle, loc=(0, -0.12, -0.05), parent=jaw)
        for ti, tx in enumerate((-0.072, -0.025, 0.025, 0.072)):
            create_sculpted_sphere(f"Bertie_Tooth_{ti}", radius=0.020, scale=(0.8, 0.7, 1.5), mat=mat_teeth, outline=0.004, loc=(tx, -0.20, -0.01), parent=jaw, ink_target=False)
        eye_l = create_cartoon_eye("Bertie_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.080, lid_droop=0.06, loc=(-0.108, -0.26, 0.24), parent=head)
        eye_r = create_cartoon_eye("Bertie_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.080, lid_droop=0.06, loc=(0.108, -0.26, 0.24), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.108, -0.26, 0.24), (0.108, -0.26, 0.24), 0.080)

    elif boss_id == "charlie":
        # Giant crimson crab Claude with MATTE shell (zero plastic sheen!), golden blonde wig, 6 jointed crab legs,
        # giant serrated orange claws + PROMINENT grey mouse chef Charlie with mustache, tuxedo, spoon & pleated toque!
        mat_shell = make_toon_material("Charlie_Shell", tex_path=_tex(tex_dir, "charlie_shell.png"), spec_step=0.0, rim_tint=(1.0, 0.72, 0.45), rim_strength=0.42)
        mat_claw = make_toon_material("Charlie_Claw", "#f07222", spec_step=0.0, rim_tint=rim_rgb, rim_strength=0.38)
        mat_wig = make_toon_material("Charlie_Wig", "#f6d66a", rim_tint=(1.0, 0.92, 0.65), rim_strength=0.30)
        mat_mouse = make_toon_material("Charlie_Mouse", "#9a9692", rim_tint=(0.85, 0.92, 1.0), rim_strength=0.35)
        mat_ear_in = make_toon_material("Charlie_EarPink", "#e8a4aa")
        mat_tux = make_toon_material("Charlie_Tux", "#221e28", rim_tint=(0.75, 0.85, 1.0), rim_strength=0.35)
        mat_toque = make_toon_material("Charlie_Toque", "#fcf8f0", rim_tint=(0.85, 0.92, 1.0), rim_strength=0.30)
        mat_meat = make_toon_material("Charlie_CrabMeat", "#f4dec4", rim_tint=(0.95, 0.25, 0.25), rim_strength=0.35)

        pelvis.location = (0.0, 0.0, 0.68)
        # 6 properly jointed angled crab legs
        for side_s, h_grp in ((-1.0, hip_l), (1.0, hip_r)):
            h_grp.location = (side_s * 0.40, 0.0, 0.02)
            for li, ly in enumerate((-0.20, 0.0, 0.20)):
                create_rubber_hose_tube(
                    f"Crab_Leg_{side_s}_{li}",
                    [(0, ly, 0.02), (side_s * 0.36, ly, 0.08), (side_s * 0.56, ly - 0.04, -0.24), (side_s * 0.44, ly - 0.08, -0.66)],
                    radii=[0.064, 0.058, 0.046, 0.022], mat=mat_shell, outline=0.009, parent=h_grp
                )

        # Split-capable crimson crab carapace (left half & right half cleave apart cleanly on cleaver hit!)
        crab_left = create_empty("Crab_HalfL", loc=(0, 0, 0.16), parent=upper_chest)
        crab_right = create_empty("Crab_HalfR", loc=(0, 0, 0.16), parent=upper_chest)
        create_sculpted_sphere("Crab_ShellL", radius=0.50, scale=(0.92, 0.92, 0.60), mat=mat_shell, subsurf=2, outline=0.010, loc=(-0.22, 0, 0), parent=crab_left)
        create_sculpted_sphere("Crab_ShellR", radius=0.50, scale=(0.92, 0.92, 0.60), mat=mat_shell, subsurf=2, outline=0.010, loc=(0.22, 0, 0), parent=crab_right)
        # Steaming cracked white crab-meat interior (NOT mammalian ribs!)
        crab_core = create_sculpted_sphere("Crab_CrackedInterior", radius=0.32, scale=(1.1, 0.85, 0.62), mat=mat_meat, subsurf=1, outline=0.007, loc=(0, -0.02, 0.16), parent=upper_chest)
        crab_core.scale = (0.001, 0.001, 0.001)
        extra["crab_left"] = crab_left
        extra["crab_right"] = crab_right
        extra["crab_core"] = crab_core

        # Flowing sculpted golden blonde wig sweeping dramatically across crab carapace
        for wi, (wx, wy, wz, sc) in enumerate([
            (-0.42, 0.04, 0.36, (1.1, 1.0, 0.65)),
            (-0.14, 0.06, 0.42, (1.2, 1.1, 0.68)),
            (0.18, 0.06, 0.42, (1.2, 1.1, 0.68)),
            (0.46, 0.14, 0.34, (1.3, 1.0, 0.62)),
            (0.72, 0.24, 0.26, (1.1, 0.8, 0.50)),
        ]):
            create_sculpted_sphere(f"Crab_WigLock_{wi}", radius=0.20, scale=sc, mat=mat_wig, subsurf=1, outline=0.009, loc=(wx, wy, wz), parent=upper_chest)

        # Articulated giant snapping orange pincer arms
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Crab", "L", (-0.64, -0.06, 0.18), 0.32, 0.32, (0.085, 0.09, 0.10), mat_shell, mat_shell, crab_left)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Crab", "R", (0.64, -0.06, 0.18), 0.32, 0.32, (0.085, 0.09, 0.10), mat_shell, mat_shell, crab_right)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Crab_PincerTop_{sn}", radius=0.18, scale=(0.86, 1.55, 0.72), mat=mat_claw, loc=(0, -0.14, -0.10), parent=wr)
            create_sculpted_sphere(f"Crab_PincerBot_{sn}", radius=0.145, scale=(0.80, 1.32, 0.56), mat=mat_claw, loc=(0, -0.12, -0.22), parent=wr)

        # Tall stalked googly crab eyes + properly anchored toothy mouth inside crab face
        head.location = (0.0, -0.26, 0.32)
        for sn, sx in (("L", -0.22), ("R", 0.22)):
            create_rubber_hose_tube(f"Crab_Stalk_{sn}", [(sx, 0.06, 0.0), (sx * 1.18, -0.06, 0.38)], radii=[0.040, 0.032], mat=mat_shell, outline=0.008, parent=head)
        eye_l = create_cartoon_eye("Charlie_EyeL", mat_sclera, mat_pupil, mat_shell, radius=0.102, lid_droop=0.0, loc=(-0.25, -0.08, 0.42), parent=head)
        eye_r = create_cartoon_eye("Charlie_EyeR", mat_sclera, mat_pupil, mat_shell, radius=0.102, lid_droop=0.0, loc=(0.25, -0.08, 0.42), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.25, -0.08, 0.42), (0.25, -0.08, 0.42), 0.102)
        jaw.location = (0.0, -0.18, -0.14)
        create_sculpted_sphere("Crab_MouthDark", radius=0.16, scale=(1.35, 0.55, 0.52), mat=make_toon_material("Crab_MouthIn", "#280508"), subsurf=0, outline=0.006, loc=(0, -0.02, 0), parent=jaw, ink_target=False)
        for ti, tx in enumerate((-0.12, -0.06, 0.0, 0.06, 0.12)):
            create_sculpted_sphere(f"Crab_Tooth_{ti}", radius=0.026, scale=(0.85, 0.6, 1.25), mat=mat_teeth, outline=0.004, loc=(tx, -0.09, 0.02), parent=jaw, ink_target=False)

        # PROMINENT, HIGHLY READABLE tiny mouse chef Charlie riding atop the blonde wig!
        chef = create_empty("Charlie_MouseChef", loc=(0.0, -0.04, 0.56), parent=upper_chest)
        create_loft_mesh("Chef_TuxBody", [(0.0, 0.12, 0.11, 0, 0), (0.16, 0.15, 0.13, 0, 0), (0.30, 0.11, 0.10, 0, 0)], segments=18, mat=mat_tux, subsurf=1, outline=0.008, parent=chef)
        create_sculpted_sphere("Chef_Head", radius=0.165, scale=(1.0, 1.15, 0.96), mat=mat_mouse, subsurf=1, outline=0.009, loc=(0, -0.02, 0.44), parent=chef)
        create_sculpted_sphere("Chef_Snout", radius=0.075, scale=(0.95, 1.35, 0.85), mat=mat_mouse, subsurf=1, outline=0.007, loc=(0, -0.18, 0.42), parent=chef)
        create_sculpted_sphere("Chef_Nose", radius=0.032, mat=mat_tux, subsurf=0, outline=0.0, loc=(0, -0.27, 0.44), parent=chef, ink_target=False)
        # Dapper curled chef mustache + tiny wooden tasting spoon!
        for mx in (-1.0, 1.0):
            create_rubber_hose_tube(f"Chef_Stache_{mx}", [(0, -0.25, 0.40), (mx * 0.08, -0.24, 0.39), (mx * 0.14, -0.21, 0.42)], radii=[0.016, 0.014, 0.006], mat=mat_tux, outline=0.0, parent=chef, ink_target=False)
        create_loft_mesh("Chef_Spoon", [(0.0, 0.012, 0.012, 0, 0), (0.26, 0.012, 0.012, 0, 0), (0.33, 0.042, 0.016, 0, 0)], segments=10, mat=make_toon_material("Chef_Wood", "#8a5a32"), subsurf=0, loc=(0.16, -0.10, 0.16), rot=(0.3, -0.4, 0), parent=chef)
        for ex in (-0.15, 0.15):
            create_sculpted_sphere(f"Chef_Ear_{ex}", radius=0.105, scale=(1.0, 0.35, 1.0), mat=mat_mouse, outline=0.008, loc=(ex, 0.02, 0.56), parent=chef)
            create_sculpted_sphere(f"Chef_EarIn_{ex}", radius=0.068, scale=(1.0, 0.35, 1.0), mat=mat_ear_in, outline=0.0, loc=(ex, -0.01, 0.56), parent=chef, ink_target=False)
        # Tall puffy pleated white chef's toque (instantly iconic silhouette!)
        create_loft_mesh("Chef_ToqueBand", [(0.56, 0.12, 0.12, 0, 0), (0.72, 0.14, 0.14, 0, 0)], segments=18, mat=mat_toque, subsurf=0, outline=0.008, parent=chef)
        for tx, ty in ((-0.08, 0.0), (0.08, 0.0), (0.0, -0.07), (0.0, 0.07)):
            create_sculpted_sphere(f"Chef_ToquePuff_{tx}_{ty}", radius=0.11, mat=mat_toque, subsurf=1, outline=0.007, loc=(tx, ty, 0.78), parent=chef)
        extra["chef"] = chef

    elif boss_id == "desi":
        # Theatrical dark-emerald rooster in teal silk smoking robe with SINGLE chest "DDD." monogram (plain silk on skirt & sleeves!)
        mat_plumage = make_toon_material("Desi_Plumage", "#22463c", rim_tint=(0.45, 0.94, 0.90), rim_strength=0.65)
        mat_robe = make_toon_material("Desi_Robe", tex_path=_tex(tex_dir, "desi_robe.png"), rim_tint=rim_rgb, rim_strength=0.45, splatter_group="boss_blood")
        mat_robe_plain = make_toon_material("Desi_RobePlain", tex_path=_tex(tex_dir, "desi_robe_plain.png"), rim_tint=rim_rgb, rim_strength=0.45, splatter_group="boss_blood")
        mat_gold = make_toon_material("Desi_Gold", "#f0be3c", rim_tint=rim_rgb, rim_strength=0.35)
        mat_comb = make_toon_material("Desi_Comb", "#e42428", rim_tint=(1.0, 0.45, 0.38), rim_strength=0.40)
        mat_beak = make_toon_material("Desi_Beak", "#f2bc34", rim_tint=rim_rgb, rim_strength=0.32)
        mat_tail = make_toon_material("Desi_Tail", "#dc8620", rim_tint=(1.0, 0.65, 0.25), rim_strength=0.40)
        mat_slipper = make_toon_material("Desi_Slipper", "#1a7a88", rim_tint=rim_rgb, rim_strength=0.36)

        hip_l, knee_l, foot_l = _make_jointed_leg("Desi", "L", (-0.16, 0, 0.04), 0.36, 0.36, (0.050, 0.040, 0.036), mat_beak, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Desi", "R", (0.16, 0, 0.04), 0.36, 0.36, (0.050, 0.040, 0.036), mat_beak, pelvis)
        foot_slippers = []
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            sl_root = create_empty(f"Desi_FootSlipper_{sn}", parent=ft)
            create_sculpted_sphere(f"Desi_Slipper_{sn}", radius=0.095, scale=(0.86, 1.80, 0.54), mat=mat_slipper, loc=(0, -0.09, -0.02), parent=sl_root)
            create_rubber_hose_tube(f"Desi_SlipperCurl_{sn}", [(0, -0.22, -0.02), (0, -0.32, 0.04), (0, -0.28, 0.12)], radii=[0.04, 0.028, 0.012], mat=mat_slipper, outline=0.007, parent=sl_root)
            foot_slippers.append(sl_root)
        extra["foot_slippers"] = foot_slippers  # type: ignore[assignment]
        # World-space empty pointed teal slippers left behind on rooftop deck when Desi is hoisted!
        dropped_slippers = create_empty("Desi_DroppedSlippers", loc=(1.32, 0.28, 0.05))
        for si, (sx, sy, srot) in enumerate(((-0.18, -0.04, 0.35), (0.20, 0.06, -0.45))):
            create_sculpted_sphere(f"Desi_DropSlip_{si}", radius=0.095, scale=(0.86, 1.80, 0.54), mat=mat_slipper, loc=(sx, sy, 0.0), rot=(0, 0, srot), parent=dropped_slippers)
            create_rubber_hose_tube(f"Desi_DropCurl_{si}", [(sx, sy - 0.14, 0.0), (sx, sy - 0.24, 0.06), (sx, sy - 0.20, 0.14)], radii=[0.04, 0.028, 0.012], mat=mat_slipper, outline=0.007, parent=dropped_slippers)
        dropped_slippers.scale = (0.001, 0.001, 0.001)
        extra["dropped_slippers"] = dropped_slippers

        # Flowing teal silk smoking robe (plain silk skirt + chest with SINGLE "DDD." monogram!)
        create_loft_mesh(
            "Desi_RobeSkirt",
            [(-0.28, 0.40, 0.32, 0, 0), (0.04, 0.31, 0.25, 0, 0), (0.42, 0.30, 0.24, 0, 0)],
            segments=26, mat=mat_robe_plain, subsurf=2, outline=0.0095, parent=torso
        )
        create_loft_mesh(
            "Desi_RobeChest",
            [(-0.12, 0.30, 0.24, 0, 0), (0.18, 0.36, 0.28, 0, -0.02), (0.44, 0.29, 0.23, 0, 0)],
            segments=26, mat=mat_robe, subsurf=2, outline=0.0095, parent=upper_chest
        )
        # Hanging tied gold sash ends
        for sx in (-0.08, 0.08):
            create_rubber_hose_tube(f"Desi_SashEnd_{sx}", [(sx, -0.26, 0.34), (sx * 1.5, -0.30, 0.12), (sx * 1.8, -0.31, -0.10)], radii=[0.036, 0.044, 0.032], mat=mat_gold, outline=0.007, parent=torso)

        # Dramatic fan of 7 sweeping gold-to-rust rooster tail plumes!
        for ti in range(7):
            offset = (ti - 3.0) * 0.065
            tz = 0.28 - abs(ti - 3) * 0.05
            create_rubber_hose_tube(
                f"Desi_TailPlume_{ti}",
                [(0, 0.24, tz), (offset * 1.4, 0.64, tz + 0.32), (offset * 2.2, 0.98, tz - 0.16)],
                radii=[0.042, 0.090, 0.014], mat=mat_tail, outline=0.0085, parent=torso
            )

        arm_l, forearm_l, wrist_l = _make_jointed_arm("Desi", "L", (-0.34, 0, 0.34), 0.30, 0.30, (0.095, 0.085, 0.075), mat_robe_plain, mat_robe_plain, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Desi", "R", (0.34, 0, 0.34), 0.30, 0.30, (0.095, 0.085, 0.075), mat_robe_plain, mat_robe_plain, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_loft_mesh(f"Desi_Cuff_{sn}", [(0.02, 0.084, 0.084, 0, 0), (0.09, 0.086, 0.086, 0, 0)], segments=16, mat=mat_gold, subsurf=0, outline=0.006, parent=wr)
            create_sculpted_sphere(f"Desi_Hand_{sn}", radius=0.088, scale=(0.95, 0.80, 1.2), mat=mat_plumage, loc=(0, 0, -0.05), parent=wr)

        # Rooster neck + sculpted head + tall 4-lobe red comb + red wattle + sharp curved yellow beak
        head.location = (0.0, -0.02, 0.54)
        create_loft_mesh("Desi_NeckHead", [(-0.10, 0.145, 0.145, 0, 0), (0.12, 0.16, 0.17, 0, -0.02), (0.29, 0.145, 0.155, 0, -0.02)], segments=22, mat=mat_plumage, subsurf=2, outline=0.009, parent=head)
        for ci, (cy, cz, cr) in enumerate([(-0.09, 0.40, 0.082), (0.02, 0.46, 0.092), (0.13, 0.43, 0.082), (0.22, 0.35, 0.070)]):
            create_sculpted_sphere(f"Desi_Comb_{ci}", radius=cr, scale=(0.45, 0.96, 1.35), mat=mat_comb, loc=(0, cy, cz), parent=head)
        create_sculpted_sphere("Desi_Wattle", radius=0.072, scale=(0.76, 0.72, 1.40), mat=mat_comb, loc=(0, -0.17, 0.02), parent=head)
        create_loft_mesh("Desi_UpperBeak", [(0, 0.080, 0.068, 0, 0), (0.28, 0.012, 0.012, 0, -0.035)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.18, 0, 0), loc=(0, -0.14, 0.18), parent=head)
        jaw.location = (0.0, -0.14, 0.13)
        create_loft_mesh("Desi_LowerBeak", [(0, 0.058, 0.046, 0, 0), (0.22, 0.010, 0.010, 0, 0.02)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.15, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Desi_EyeL", mat_sclera, mat_pupil, mat_comb, radius=0.070, lid_droop=0.10, loc=(-0.10, -0.14, 0.23), parent=head)
        eye_r = create_cartoon_eye("Desi_EyeR", mat_sclera, mat_pupil, mat_comb, radius=0.070, lid_droop=0.10, loc=(0.10, -0.14, 0.23), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.10, -0.14, 0.23), (0.10, -0.14, 0.23), 0.070)

    elif boss_id == "tippi":
        # Sleek midnight-violet cabaret raven — hourglass continuous corset, tilted MINI cabaret hat, stiletto boots, 8 layered wing primaries!
        mat_plum = make_toon_material("Tippi_Plumage", "#3f3268", rim_tint=(0.94, 0.62, 1.0), rim_strength=0.92, shadow_tint=(0.30, 0.22, 0.44))
        mat_wing = make_toon_material("Tippi_Wing", "#2e2452", rim_tint=(0.94, 0.60, 1.0), rim_strength=0.98, shadow_tint=(0.26, 0.18, 0.40))
        mat_corset = make_toon_material("Tippi_Corset", tex_path=_tex(tex_dir, "tippi_corset.png"), spec_step=0.0, rim_tint=(0.96, 0.52, 1.0), rim_strength=0.82, splatter_group="boss_blood")
        mat_boot = make_toon_material("Tippi_Boot", "#2c243c", spec_step=0.45, rim_tint=(0.90, 0.62, 1.0), rim_strength=0.78)
        mat_beak = make_toon_material("Tippi_Beak", "#f4c236", rim_tint=(1.0, 0.85, 0.45), rim_strength=0.38)

        hip_l, knee_l, foot_l = _make_jointed_leg("Tippi", "L", (-0.13, 0, 0.04), 0.40, 0.42, (0.098, 0.068, 0.042), mat_boot, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Tippi", "R", (0.13, 0, 0.04), 0.40, 0.42, (0.098, 0.068, 0.042), mat_boot, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            # Sleek pointed stiletto cabaret boots with distinct spiked heel!
            create_sculpted_sphere(f"Tippi_BootToe_{sn}", radius=0.068, scale=(0.72, 1.85, 0.48), mat=mat_boot, loc=(0, -0.09, -0.01), parent=ft)
            create_loft_mesh(f"Tippi_Stiletto_{sn}", [(0.0, 0.012, 0.012, 0, 0), (0.09, 0.022, 0.022, 0, 0)], segments=8, mat=mat_boot, subsurf=0, loc=(0, 0.045, -0.06), parent=ft)

        # ONE CONTINUOUS sculpted hourglass cabaret corset (dramatically cinched waist, ZERO waist-split seam!)
        create_loft_mesh(
            "Tippi_HourglassCorset",
            [
                (-0.14, 0.28, 0.23, 0, 0),
                (0.06, 0.25, 0.20, 0, 0),
                (0.26, 0.145, 0.125, 0, 0),
                (0.46, 0.21, 0.17, 0, -0.02),
                (0.64, 0.29, 0.23, 0, -0.04),
                (0.80, 0.20, 0.16, 0, 0),
            ],
            segments=28, mat=mat_corset, subsurf=2, outline=0.009, parent=torso
        )

        # Long opera-gloved arms + 8 layered overlapping raven wing primaries (anchored cleanly to upper_chest!)
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Tippi", "L", (-0.24, -0.02, 0.34), 0.30, 0.30, (0.054, 0.046, 0.038), mat_plum, mat_boot, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Tippi", "R", (0.24, -0.02, 0.34), 0.30, 0.30, (0.054, 0.046, 0.038), mat_plum, mat_boot, upper_chest)
        wing_roots = []
        for sn, sx in (("L", -1.0), ("R", 1.0)):
            wing_p = create_empty(f"Tippi_WingRoot_{sn}", loc=(sx * 0.20, 0.14, 0.32), parent=upper_chest)
            wing_roots.append(wing_p)
            for fi in range(8):
                create_rubber_hose_tube(
                    f"Tippi_WingFeather_{sn}_{fi}",
                    [(0, 0.0, 0.02 - fi * 0.02), (sx * (0.44 + fi * 0.075), 0.20 + fi * 0.02, 0.18 - fi * 0.085), (sx * (0.82 + fi * 0.065), 0.30 + fi * 0.03, -0.06 - fi * 0.12)],
                    radii=[0.048, 0.066, 0.010], mat=mat_wing, outline=0.007, parent=wing_p
                )
        extra["wings"] = wing_roots  # type: ignore[assignment]

        # Connected raven neck + head feather crests + TINY TILTED MINI CABARET TOP HAT + sleek beak + yellow slit eyes
        head.location = (0.0, -0.02, 0.54)
        create_loft_mesh("Tippi_Neck", [(-0.18, 0.095, 0.095, 0, 0), (0.02, 0.085, 0.085, 0, 0)], segments=16, mat=mat_plum, subsurf=1, outline=0.008, parent=head)
        create_sculpted_sphere("Tippi_Skull", radius=0.19, scale=(0.96, 1.08, 1.12), mat=mat_plum, subsurf=2, outline=0.0095, loc=(0, 0, 0.14), parent=head)
        for sx in (-0.14, 0.14):
            create_loft_mesh(f"Tippi_Crest_{sx}", [(0, 0.052, 0.036, 0, 0), (0.22, 0.008, 0.008, 0, 0)], segments=10, mat=mat_plum, loc=(sx, 0.06, 0.25), rot=(-0.25, sx * 1.4, 0), parent=head)
        # Authentic jaunty MINI top hat (0.45x height, tilted cleanly on crown — NOT a giant stovepipe!)
        top_hat = create_loft_mesh("Tippi_TopHat", [(0, 0.105, 0.105, 0, 0), (0.022, 0.062, 0.062, 0, 0), (0.125, 0.072, 0.072, 0, 0)], segments=20, mat=mat_boot, loc=(0.08, -0.01, 0.31), rot=(-0.08, 0.36, 0.0), parent=head)
        extra["top_hat"] = top_hat
        # Grounded floor hat prop (snaps ON in Shot 6 so fallen hat rests squarely on stage floor!)
        top_hat_floor = create_loft_mesh("Tippi_TopHatFloor", [(0, 0.105, 0.105, 0, 0), (0.022, 0.062, 0.062, 0, 0), (0.125, 0.072, 0.072, 0, 0)], segments=20, mat=mat_boot, loc=(1.95, 0.15, 0.06), rot=(1.62, 0.35, 0.45))
        top_hat_floor.scale = (0.001, 0.001, 0.001)
        extra["top_hat_floor"] = top_hat_floor
        create_loft_mesh("Tippi_UpperBeak", [(0, 0.070, 0.060, 0, 0), (0.26, 0.010, 0.010, 0, -0.025)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.08, 0, 0), loc=(0, -0.16, 0.15), parent=head)
        jaw.location = (0.0, -0.15, 0.11)
        create_loft_mesh("Tippi_LowerBeak", [(0, 0.048, 0.038, 0, 0), (0.18, 0.008, 0.008, 0, 0.01)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.06, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Tippi_EyeL", mat_yellow_eye, mat_pupil, mat_plum, radius=0.068, lid_droop=0.18, slit_pupil=True, loc=(-0.095, -0.16, 0.20), parent=head)
        eye_r = create_cartoon_eye("Tippi_EyeR", mat_yellow_eye, mat_pupil, mat_plum, radius=0.068, lid_droop=0.18, slit_pupil=True, loc=(0.095, -0.16, 0.20), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.095, -0.16, 0.20), (0.095, -0.16, 0.20), 0.068)
        # Crimson impale wound collar on Tippi's sternum (snaps ON when impaled on pole!)
        impale_collar = create_sculpted_sphere("Tippi_ImpaleWound", radius=0.11, scale=(1.1, 1.35, 0.72), mat=mat_blood, subsurf=0, outline=0.005, loc=(0, -0.14, 0.48), parent=torso, ink_target=True)
        impale_collar.scale = (0.001, 0.001, 0.001)
        extra["impale_collar"] = impale_collar

    elif boss_id == "bessie":
        # Sleek charcoal-plum black cat DJ with strong neon magenta rim, seamless overlapping sequined dress,
        # anatomical dark-crimson bisection cut-cap, studio headphones & curled tail!
        mat_cat = make_toon_material("Bessie_Fur", "#2a253a", rim_tint=(1.0, 0.44, 1.0), rim_strength=0.92, shadow_tint=(0.26, 0.20, 0.38))
        mat_ear_in = make_toon_material("Bessie_EarIn", "#6e568c")
        mat_dress = make_toon_material("Bessie_Dress", tex_path=_tex(tex_dir, "bessie_dress.png"), spec_step=0.0, rim_tint=(1.0, 0.45, 0.98), rim_strength=0.68, splatter_group="boss_blood")
        mat_boot = make_toon_material("Bessie_Boot", "#602886", spec_step=0.42, rim_tint=(1.0, 0.48, 1.0), rim_strength=0.62)
        mat_hp = make_toon_material("Bessie_Headphones", "#cfd6e0", metallic=0.80, cel_blend=0.62, spec_step=0.65)

        hip_l, knee_l, foot_l = _make_jointed_leg("Bessie", "L", (-0.13, 0, 0.04), 0.38, 0.38, (0.076, 0.064, 0.068), mat_cat, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Bessie", "R", (0.13, 0, 0.04), 0.38, 0.38, (0.076, 0.064, 0.068), mat_cat, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Bessie_Boot_{sn}", radius=0.105, scale=(0.95, 1.50, 1.05), mat=mat_boot, loc=(0, -0.06, 0.02), parent=ft)

        # Seamless overlapping sequined mini-dress (overlaps cleanly at waist so ZERO gap while intact; reveals crimson cut-cap when bisected!)
        create_loft_mesh("Bessie_DressSkirt", [(-0.20, 0.32, 0.25, 0, 0), (0.06, 0.23, 0.19, 0, 0), (0.42, 0.205, 0.175, 0, 0)], segments=26, mat=mat_dress, subsurf=2, outline=0.009, parent=torso)
        create_loft_mesh("Bessie_DressTop", [(-0.10, 0.208, 0.178, 0, 0), (0.16, 0.26, 0.21, 0, -0.02), (0.40, 0.18, 0.15, 0, 0)], segments=26, mat=mat_dress, subsurf=2, outline=0.009, parent=upper_chest)
        # Crimson anatomical bisection cut-caps (hidden while intact, snap ON at bisection!)
        cut_cap = create_sculpted_sphere("Bessie_CutCapLower", radius=0.19, scale=(1.0, 0.85, 0.22), mat=mat_blood, subsurf=0, outline=0.0, loc=(0, 0, 0.42), parent=torso, ink_target=False)
        cut_cap.scale = (0.001, 0.001, 0.001)
        extra["cut_cap"] = cut_cap
        # Curled black cat tail
        create_rubber_hose_tube("Bessie_Tail", [(0, 0.18, -0.02), (0.20, 0.48, 0.14), (0.36, 0.56, 0.46), (0.20, 0.48, 0.62)], radii=[0.040, 0.038, 0.035, 0.026], mat=mat_cat, outline=0.0085, parent=torso)

        # Articulated sleek black cat arms + feline paws
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Bessie", "L", (-0.25, 0, 0.34), 0.30, 0.30, (0.052, 0.045, 0.038), mat_cat, mat_cat, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Bessie", "R", (0.25, 0, 0.34), 0.30, 0.30, (0.052, 0.045, 0.038), mat_cat, mat_cat, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Bessie_Paw_{sn}", radius=0.062, scale=(0.95, 0.72, 1.25), mat=mat_cat, loc=(0, 0, -0.04), parent=wr)

        # SOLID CONNECTED NECK + expressive cat head + LARGE pointed ears + studio headphones!
        head.location = (0.0, -0.02, 0.52)
        create_loft_mesh("Bessie_Neck", [(-0.18, 0.095, 0.090, 0, 0), (0.02, 0.075, 0.075, 0, 0)], segments=18, mat=mat_cat, subsurf=1, outline=0.008, parent=head)
        create_sculpted_sphere("Bessie_Skull", radius=0.225, scale=(1.18, 0.96, 0.94), mat=mat_cat, subsurf=2, outline=0.0095, loc=(0, 0, 0.14), parent=head)
        # Sculpted feline cheeks & whiskers
        for sn, sx in (("L", -0.18), ("R", 0.18)):
            create_loft_mesh(f"Bessie_Ear_{sn}", [(0, 0.095, 0.062, 0, 0), (0.28, 0.012, 0.012, 0, 0)], segments=14, mat=mat_cat, loc=(sx, 0.0, 0.26), rot=(0, sx * 0.75, 0), parent=head)
            create_loft_mesh(f"Bessie_EarIn_{sn}", [(0.02, 0.055, 0.032, 0, 0), (0.22, 0.008, 0.008, 0, 0)], segments=10, mat=mat_ear_in, outline=0.0, loc=(sx, -0.025, 0.27), rot=(0, sx * 0.75, 0), parent=head, ink_target=False)
            for wz in (0.08, 0.12):
                create_rubber_hose_tube(f"Bessie_Whisker_{sn}_{wz}", [(sx * 0.9, -0.18, wz), (sx * 1.95, -0.14, wz + (wz - 0.10) * 1.2)], radii=0.007, mat=mat_ink, outline=0.0, parent=head, ink_target=False)
        create_rubber_hose_tube("Bessie_HPBand", [(-0.27, 0, 0.16), (-0.19, 0, 0.40), (0.0, 0, 0.46), (0.19, 0, 0.40), (0.27, 0, 0.16)], radii=0.030, mat=mat_hp, outline=0.007, parent=head)
        for hx in (-0.27, 0.27):
            create_sculpted_sphere(f"Bessie_HPEar_{hx}", radius=0.10, scale=(0.48, 1.05, 1.15), mat=mat_hp, loc=(hx, 0, 0.15), parent=head)
        create_sculpted_sphere("Bessie_Nose", radius=0.028, scale=(1.2, 0.8, 0.8), mat=make_toon_material("Bessie_PinkNose", "#f084a4"), outline=0.004, loc=(0, -0.22, 0.11), parent=head, ink_target=False)
        jaw.location = (0.0, -0.16, 0.03)
        create_sculpted_sphere("Bessie_Mouth", radius=0.055, scale=(1.25, 0.65, 0.55), mat=make_toon_material("Bessie_Lips", "#c84868"), loc=(0, -0.05, 0), parent=jaw)
        eye_l = create_cartoon_eye("Bessie_EyeL", mat_yellow_eye, mat_pupil, mat_cat, radius=0.086, lid_droop=0.12, slit_pupil=True, loc=(-0.10, -0.19, 0.17), parent=head)
        eye_r = create_cartoon_eye("Bessie_EyeR", mat_yellow_eye, mat_pupil, mat_cat, radius=0.086, lid_droop=0.12, slit_pupil=True, loc=(0.10, -0.19, 0.17), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.10, -0.19, 0.17), (0.10, -0.19, 0.17), 0.086)

    elif boss_id == "harry":
        # Stocky spotted bulldog mechanic — SEPARATE plain navy limbs (ZERO "YRRAH" sleeve/leg bleed!), floppy ears,
        # huge black handlebar mustache, backwards red cap, stained "HARRY" coveralls + leather tool belt!
        mat_fur = make_toon_material("Harry_Fur", tex_path=_tex(tex_dir, "harry_fur.png"), rim_tint=rim_rgb, rim_strength=0.45)
        mat_jowl = make_toon_material("Harry_Jowl", "#eed8b0", rim_tint=rim_rgb, rim_strength=0.32)
        mat_cov = make_toon_material("Harry_Coveralls", tex_path=_tex(tex_dir, "harry_coveralls.png"), rim_tint=(1.0, 0.68, 0.38), rim_strength=0.58, splatter_group="boss_blood")
        mat_cov_plain = make_toon_material("Harry_CovPlain", tex_path=_tex(tex_dir, "harry_coveralls_plain.png"), rim_tint=(1.0, 0.68, 0.38), rim_strength=0.58, splatter_group="boss_blood")
        mat_cap = make_toon_material("Harry_Cap", "#92262e", rim_tint=rim_rgb, rim_strength=0.40)
        mat_stache = make_toon_material("Harry_Stache", "#1a161c", rim_tint=(0.85, 0.72, 0.58), rim_strength=0.38)
        mat_leather = make_toon_material("Harry_Leather", "#684226", rim_tint=rim_rgb)
        mat_wrench = make_toon_material("Harry_Wrench", "#cfd8e2", metallic=0.82, cel_blend=0.60, spec_step=0.65)

        hip_l, knee_l, foot_l = _make_jointed_leg("Harry", "L", (-0.23, 0, 0.04), 0.36, 0.36, (0.165, 0.145, 0.13), mat_cov_plain, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Harry", "R", (0.23, 0, 0.04), 0.36, 0.36, (0.165, 0.145, 0.13), mat_cov_plain, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Harry_Boot_{sn}", radius=0.14, scale=(1.08, 1.50, 0.70), mat=mat_stache, loc=(0, -0.09, -0.02), parent=ft)

        # Unified barrel-chested bulldog coveralls (torso ONLY uses harry_coveralls.png with crisp "HARRY" chest patch!)
        create_loft_mesh(
            "Harry_CoverallTorso",
            [
                (-0.18, 0.45, 0.38, 0, 0),
                (0.12, 0.54, 0.46, 0, -0.05),
                (0.42, 0.53, 0.44, 0, -0.04),
                (0.68, 0.52, 0.42, 0, -0.02),
                (0.88, 0.38, 0.30, 0, 0),
            ],
            segments=28, mat=mat_cov, subsurf=2, outline=0.010, parent=torso
        )
        # 3D leather tool pouches + steel wrenches on hip belt
        for px in (-0.48, 0.48):
            create_sculpted_sphere(f"Harry_Pouch_{px}", radius=0.13, scale=(0.82, 0.95, 1.25), mat=mat_leather, loc=(px, -0.18, 0.14), parent=torso)
            create_loft_mesh(f"Harry_BeltWrench_{px}", [(0, 0.024, 0.016, 0, 0), (0.24, 0.036, 0.016, 0, 0)], segments=10, mat=mat_wrench, subsurf=0, outline=0.006, loc=(px, -0.20, 0.24), rot=(0, px * 0.4, 0), parent=torso)

        arm_l, forearm_l, wrist_l = _make_jointed_arm("Harry", "L", (-0.54, 0, 0.32), 0.34, 0.34, (0.145, 0.13, 0.115), mat_cov_plain, mat_fur, upper_chest, outline=0.0095)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Harry", "R", (0.54, 0, 0.32), 0.34, 0.34, (0.145, 0.13, 0.115), mat_cov_plain, mat_fur, upper_chest, outline=0.0095)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Harry_Fist_{sn}", radius=0.13, scale=(1.05, 0.95, 1.15), mat=mat_fur, loc=(0, 0, -0.06), parent=wr)

        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Harry_Skull", radius=0.29, scale=(1.18, 1.06, 0.96), mat=mat_fur, subsurf=2, outline=0.010, loc=(0, 0, 0.12), parent=head)
        for sx in (-0.28, 0.28):
            # Floppy bulldog ears framing head silhouette!
            create_loft_mesh(f"Harry_Ear_{sx}", [(-0.16, 0.055, 0.032, 0, 0), (0.0, 0.082, 0.048, 0, 0)], segments=12, mat=mat_fur, subsurf=1, loc=(sx, -0.02, 0.24), rot=(0.15, sx * 0.8, 0), parent=head)
        for sx in (-0.16, 0.16):
            create_sculpted_sphere(f"Harry_Jowl_{sx}", radius=0.155, scale=(1.06, 1.10, 1.22), mat=mat_jowl, loc=(sx, -0.24, 0.01), parent=head)
            create_rubber_hose_tube(
                f"Harry_Stache_{sx}",
                [(0, -0.34, 0.09), (sx * 1.48, -0.35, 0.05), (sx * 2.60, -0.26, 0.09), (sx * 2.85, -0.22, 0.21)],
                radii=[0.048, 0.058, 0.040, 0.016], mat=mat_stache, outline=0.008, parent=head
            )
        cap_root = create_empty("Harry_CapRoot", loc=(0, 0.02, 0.30), parent=head)
        create_sculpted_sphere("Harry_CapDome", radius=0.22, scale=(1.06, 1.08, 0.72), mat=mat_cap, loc=(0, 0, 0), parent=cap_root)
        create_sculpted_sphere("Harry_CapBrim", radius=0.17, scale=(1.06, 1.16, 0.16), mat=mat_cap, loc=(0, 0.20, -0.05), parent=cap_root)
        extra["cap"] = cap_root
        # Grounded floor cap prop (snaps ON in Shot 6 so Harry's knocked red cap sits flat on garage floor!)
        cap_floor = create_empty("Harry_CapFloor", loc=(1.98, -0.18, 0.10), rot=(2.85, 0.25, 0.40))
        create_sculpted_sphere("Harry_CapFloorDome", radius=0.22, scale=(1.06, 1.08, 0.72), mat=mat_cap, loc=(0, 0, 0), parent=cap_floor)
        create_sculpted_sphere("Harry_CapFloorBrim", radius=0.17, scale=(1.06, 1.16, 0.16), mat=mat_cap, loc=(0, 0.20, -0.05), parent=cap_floor)
        cap_floor.scale = (0.001, 0.001, 0.001)
        extra["cap_floor"] = cap_floor
        jaw.location = (0.0, -0.21, -0.02)
        create_sculpted_sphere("Harry_Underbite", radius=0.140, scale=(1.18, 0.98, 0.56), mat=mat_jowl, loc=(0, -0.08, -0.04), parent=jaw)
        for tx in (-0.095, 0.095):
            create_loft_mesh(f"Harry_Tusk_{tx}", [(0, 0.028, 0.028, 0, 0), (0.105, 0.006, 0.006, 0, 0)], segments=10, mat=mat_teeth, loc=(tx, -0.15, 0.0), parent=jaw)
        eye_l = create_cartoon_eye("Harry_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.075, lid_droop=0.18, loc=(-0.105, -0.26, 0.21), parent=head)
        eye_r = create_cartoon_eye("Harry_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.075, lid_droop=0.18, loc=(0.105, -0.26, 0.21), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.105, -0.26, 0.21), (0.105, -0.26, 0.21), 0.075)
        # Tight crimson hook-entry wound ring just above HARRY chest patch (NOT a giant red clown-nose ball!)
        hook_wound = create_sculpted_sphere("Harry_HookWound", radius=0.072, scale=(1.15, 0.35, 0.85), mat=mat_blood, subsurf=0, outline=0.004, loc=(0.0, -0.43, 0.68), parent=torso, ink_target=False)
        hook_wound.scale = (0.001, 0.001, 0.001)
        extra["hook_wound"] = hook_wound

    elif boss_id == "ivy":
        # Aristocratic great-horned owl with SOLID CONNECTED FEATHERED NECK, heart facial disc,
        # floor-length draped silver gown + plush boa hem, 3-tier pearls, CONNECTED spotted wings & opera gloves,
        # PLUS 1930s Cuphead X-Ray Skeleton overlay for high-voltage electrocution!
        mat_owl = make_toon_material("Ivy_Feathers", tex_path=_tex(tex_dir, "ivy_feathers.png"), rim_tint=(0.48, 0.96, 0.92), rim_strength=0.42)
        mat_face_disc = make_toon_material("Ivy_FaceDisc", "#efe2c4", rim_tint=(0.48, 0.96, 0.92), rim_strength=0.28)
        mat_gown = make_toon_material("Ivy_Gown", "#a4a6b2", rim_tint=(0.55, 0.95, 0.95), rim_strength=0.45, splatter_group="boss_blood")
        mat_boa = make_toon_material("Ivy_Boa", "#7c7e8c", rim_tint=(0.55, 0.95, 0.95), rim_strength=0.42)
        mat_pearl = make_toon_material("Ivy_Pearl", "#fcf8f0", spec_step=0.68, rim_tint=(0.75, 0.95, 1.0), rim_strength=0.35)
        mat_beak = make_toon_material("Ivy_Beak", "#747882")
        mat_glove = make_toon_material("Ivy_OperaGlove", "#f2eee6", rim_tint=(0.55, 0.95, 0.95))

        pelvis.location = (0.0, 0.0, 0.88)
        # Draped floor-length silver evening gown with plush feathered boa hem (NOT a smooth grey bowling pin!)
        create_loft_mesh(
            "Ivy_GownSkirt",
            [(-0.86, 0.46, 0.36, 0, 0), (-0.48, 0.33, 0.27, 0, 0), (0.04, 0.27, 0.23, 0, 0), (0.36, 0.21, 0.18, 0, 0)],
            segments=28, mat=mat_gown, subsurf=2, outline=0.0095, parent=torso
        )
        # Sculpted plush feathered boa puffs ringing bottom hem!
        for bi in range(12):
            a = bi * (math.tau / 12.0)
            create_sculpted_sphere(f"Ivy_HemBoa_{bi}", radius=0.11, scale=(1.1, 1.1, 0.78), mat=mat_boa, subsurf=1, outline=0.007, loc=(math.cos(a) * 0.42, math.sin(a) * 0.34, -0.82), parent=torso)

        create_loft_mesh(
            "Ivy_GownBodice",
            [(-0.08, 0.21, 0.18, 0, 0), (0.18, 0.28, 0.22, 0, -0.02), (0.44, 0.22, 0.18, 0, 0)],
            segments=26, mat=mat_gown, subsurf=2, outline=0.0095, parent=upper_chest
        )
        # Layered 2-tier white pearl necklace
        for tier, (z_off, rad_p) in enumerate(((0.36, 0.24), (0.26, 0.26))):
            for pi in range(11):
                ang = (pi / 10.0 - 0.5) * 1.9
                create_sculpted_sphere(
                    f"Ivy_Pearl_{tier}_{pi}", radius=0.028, mat=mat_pearl, subsurf=0, outline=0.004,
                    loc=(math.sin(ang) * rad_p, -math.cos(ang) * rad_p, z_off - math.cos(ang) * 0.08), parent=upper_chest
                )

        # CONNECTED spotted owl wings anchored gracefully to upper_chest + white opera-gloved arms!
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Ivy", "L", (-0.26, 0.0, 0.36), 0.32, 0.32, (0.072, 0.062, 0.044), mat_owl, mat_glove, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Ivy", "R", (0.26, 0.0, 0.36), 0.32, 0.32, (0.072, 0.062, 0.044), mat_owl, mat_glove, upper_chest)
        for sn, sx in (("L", -1.0), ("R", 1.0)):
            wing_p = create_empty(f"Ivy_WingRoot_{sn}", loc=(sx * 0.22, 0.12, 0.34), parent=upper_chest)
            create_sculpted_sphere(f"Ivy_WingShoulder_{sn}", radius=0.11, scale=(1.1, 0.85, 0.90), mat=mat_owl, loc=(0, 0.0, 0.0), parent=wing_p)
            for fi in range(6):
                create_rubber_hose_tube(
                    f"Ivy_Wing_{sn}_{fi}",
                    [(0, 0.0, 0.0), (sx * (0.38 + fi * 0.07), 0.18, 0.02 - fi * 0.09), (sx * (0.70 + fi * 0.06), 0.28, -0.22 - fi * 0.11)],
                    radii=[0.056, 0.072, 0.015], mat=mat_owl, outline=0.008, parent=wing_p
                )

        # SOLID CONNECTED OWL NECK + owl skull + heart facial disc + horned tufts + silver pillbox hat!
        head.location = (0.0, -0.02, 0.54)
        create_loft_mesh("Ivy_Neck", [(-0.18, 0.135, 0.125, 0, 0), (0.04, 0.125, 0.115, 0, 0)], segments=18, mat=mat_owl, subsurf=1, outline=0.0085, parent=head)
        create_sculpted_sphere("Ivy_Head", radius=0.235, scale=(1.14, 0.96, 0.98), mat=mat_owl, subsurf=2, outline=0.0095, loc=(0, 0, 0.15), parent=head)
        create_sculpted_sphere("Ivy_FaceDisc", radius=0.19, scale=(1.12, 0.42, 0.92), mat=mat_face_disc, subsurf=1, outline=0.006, loc=(0, -0.15, 0.15), parent=head)
        for sx in (-0.19, 0.19):
            create_loft_mesh(f"Ivy_Tuft_{sx}", [(0, 0.060, 0.042, 0, 0), (0.28, 0.010, 0.010, 0, 0)], segments=10, mat=mat_owl, loc=(sx, 0, 0.28), rot=(0, sx * 1.4, 0), parent=head)
        create_loft_mesh("Ivy_Pillbox", [(0, 0.125, 0.125, 0, 0), (0.12, 0.115, 0.115, 0, 0)], segments=18, mat=mat_gown, loc=(0.04, 0.0, 0.34), rot=(0, 0.18, 0), parent=head)
        create_loft_mesh("Ivy_Beak", [(0, 0.058, 0.058, 0, 0), (0.16, 0.010, 0.010, 0, -0.04)], segments=12, mat=mat_beak, rot=(math.pi / 2 + 0.35, 0, 0), loc=(0, -0.22, 0.12), parent=head)
        jaw.location = (0.0, -0.20, 0.06)
        create_sculpted_sphere("Ivy_Jaw", radius=0.044, mat=mat_beak, loc=(0, -0.04, 0), parent=jaw)
        eye_l = create_cartoon_eye("Ivy_EyeL", mat_yellow_eye, mat_pupil, mat_owl, radius=0.096, lid_droop=0.10, loc=(-0.108, -0.20, 0.19), parent=head)
        eye_r = create_cartoon_eye("Ivy_EyeR", mat_yellow_eye, mat_pupil, mat_owl, radius=0.096, lid_droop=0.10, loc=(0.108, -0.20, 0.19), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.108, -0.20, 0.19), (0.108, -0.20, 0.19), 0.096)

        # FULL HIGH-CONTRAST 1930s CUPHEAD X-RAY OWL SKELETON + JET-BLACK SILHOUETTE SHELL!
        mat_xray_bone = make_emissive_material("Mat_XrayBone", "#eefcff", strength=4.4)
        mat_xray_dark = make_emissive_material("Mat_XraySilhouette", "#04060c", strength=1.0)
        xray = create_empty("Ivy_XraySkeleton", loc=(0.0, -0.04, 0.0), parent=torso)
        # Black silhouette backdrop shell cleanly BEHIND white bones so every rib, skull & wing bone pops 100%!
        create_loft_mesh("Xray_DarkGown", [(-0.84, 0.48, 0.32, 0, 0.08), (0.04, 0.30, 0.24, 0, 0.08), (0.78, 0.30, 0.24, 0, 0.08), (1.16, 0.26, 0.22, 0, 0.08)], segments=20, mat=mat_xray_dark, subsurf=1, outline=0.0, parent=xray, ink_target=False)
        # Owl skull with dark hollow eye sockets + spine + 5 curved ribs + pelvis + articulated wing bones IN FRONT!
        create_sculpted_sphere("Xray_Skull", radius=0.21, scale=(1.08, 0.55, 1.04), mat=mat_xray_bone, subsurf=0, outline=0.0, loc=(0, -0.22, 1.12), parent=xray, ink_target=False)
        for ex in (-0.085, 0.085):
            create_sculpted_sphere(f"Xray_Socket_{ex}", radius=0.058, scale=(1.0, 0.5, 1.1), mat=mat_xray_dark, subsurf=0, outline=0.0, loc=(ex, -0.33, 1.14), parent=xray, ink_target=False)
        create_rubber_hose_tube("Xray_Spine", [(0, -0.20, 0.94), (0, -0.20, -0.52)], radii=0.036, mat=mat_xray_bone, outline=0.0, parent=xray, ink_target=False)
        for rz in (0.78, 0.64, 0.50, 0.36, 0.22):
            create_rubber_hose_tube(f"Xray_Rib_{rz}", [(-0.24, -0.22, rz), (0, -0.26, rz + 0.02), (0.24, -0.22, rz)], radii=0.024, mat=mat_xray_bone, outline=0.0, parent=xray, ink_target=False)
        create_sculpted_sphere("Xray_Pelvis", radius=0.15, scale=(1.45, 0.45, 0.72), mat=mat_xray_bone, subsurf=0, outline=0.0, loc=(0, -0.22, 0.04), parent=xray, ink_target=False)
        for wx in (-1.0, 1.0):
            create_rubber_hose_tube(f"Xray_WingBone_{wx}", [(wx * 0.18, -0.16, 0.76), (wx * 0.52, -0.04, 0.72), (wx * 0.88, 0.10, 0.50)], radii=[0.026, 0.022, 0.016], mat=mat_xray_bone, outline=0.0, parent=xray, ink_target=False)
        xray.scale = (0.001, 0.001, 0.001)
        extra["xray_skeleton"] = xray

    else:
        # KEWPIE (Portly pink pig kingpin: slick pompadour, rosy cheeks, mustard "KEWPIE" shirt,
        # SLEEK TAILORED OPEN-FRONT CREAM TUXEDO COAT hugging sides cleanly — NO floating cotton puffs!)
        mat_skin = make_toon_material("Kewpie_Skin", "#f6b2ba", rim_tint=(1.0, 0.52, 0.25), rim_strength=0.42)
        mat_cheek = make_toon_material("Kewpie_Cheek", "#ea6e80")
        mat_shirt = make_toon_material("Kewpie_Shirt", tex_path=_tex(tex_dir, "kewpie_shirt.png"), rim_tint=(1.0, 0.58, 0.22), rim_strength=0.38, splatter_group="boss_blood")
        mat_tux = make_toon_material("Kewpie_Tux", "#f5eedf", rim_tint=(1.0, 0.58, 0.25), rim_strength=0.36, splatter_group="boss_blood")
        mat_hair = make_toon_material("Kewpie_Hair", "#18141c", spec_step=0.62, rim_tint=(0.85, 0.65, 0.55), rim_strength=0.36)
        mat_ring = make_toon_material("Kewpie_EmeraldRing", "#28c888", spec_step=0.72)

        hip_l, knee_l, foot_l = _make_jointed_leg("Kewpie", "L", (-0.23, 0, 0.04), 0.35, 0.35, (0.165, 0.14, 0.115), mat_skin, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Kewpie", "R", (0.23, 0, 0.04), 0.35, 0.35, (0.165, 0.14, 0.115), mat_skin, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Kewpie_Hoof_{sn}", radius=0.115, scale=(1.0, 1.40, 0.65), mat=mat_hair, loc=(0, -0.07, -0.02), parent=ft)

        # Inflatable portly belly in mustard "KEWPIE" shirt
        belly = create_loft_mesh(
            "Kewpie_Belly",
            [
                (-0.18, 0.44, 0.38, 0, -0.02),
                (0.08, 0.56, 0.50, 0, -0.07),
                (0.36, 0.54, 0.48, 0, -0.05),
                (0.62, 0.44, 0.38, 0, -0.02),
            ],
            segments=28, mat=mat_shirt, subsurf=2, outline=0.010, parent=torso
        )
        extra["belly"] = belly

        # Sleek tailored open-front cream tuxedo coat hugging Kewpie's back & flanks cleanly (NOT lumpy floating clouds!)
        for sn, sx in (("L", -1.0), ("R", 1.0)):
            create_loft_mesh(
                f"Kewpie_TuxPanel_{sn}",
                [
                    (-0.16, 0.16, 0.36, sx * 0.44, 0.08),
                    (0.16, 0.19, 0.42, sx * 0.48, 0.06),
                    (0.56, 0.18, 0.34, sx * 0.40, 0.04),
                ],
                segments=18, mat=mat_tux, subsurf=1, outline=0.008, parent=torso
            )
            create_loft_mesh(
                f"Kewpie_Lapel_{sn}",
                [(0.18, 0.075, 0.032, 0, 0), (0.58, 0.11, 0.040, 0, 0)],
                segments=10, mat=mat_tux, subsurf=0, outline=0.006, loc=(sx * 0.28, -0.42, 0.0), rot=(0, -sx * 0.22, 0), parent=torso
            )

        # Curled pink pig tail
        create_rubber_hose_tube("Kewpie_Tail", [(0, 0.46, 0.18), (0.14, 0.64, 0.24), (0.05, 0.74, 0.36), (0.18, 0.70, 0.28)], radii=0.030, mat=mat_skin, outline=0.007, parent=torso)

        upper_chest.location = (0.0, 0.0, 0.56)
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Kewpie", "L", (-0.58, 0, 0.14), 0.32, 0.30, (0.14, 0.125, 0.105), mat_tux, mat_skin, upper_chest, outline=0.0095)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Kewpie", "R", (0.58, 0, 0.14), 0.32, 0.30, (0.14, 0.125, 0.105), mat_tux, mat_skin, upper_chest, outline=0.0095)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Kewpie_Hand_{sn}", radius=0.115, mat=mat_skin, loc=(0, 0, -0.05), parent=wr)
            create_sculpted_sphere(f"Kewpie_Ring_{sn}", radius=0.032, mat=mat_ring, subsurf=0, outline=0.004, loc=(0.05, -0.08, -0.08), parent=wr)

        head.location = (0.0, -0.04, 0.14)
        create_sculpted_sphere("Kewpie_Skull", radius=0.31, scale=(1.14, 1.04, 0.96), mat=mat_skin, subsurf=2, outline=0.010, loc=(0, 0, 0.14), parent=head)
        create_sculpted_sphere("Kewpie_HairCap", radius=0.265, scale=(1.04, 1.10, 0.60), mat=mat_hair, loc=(0, 0.02, 0.34), parent=head)
        for sn, sx in (("L", -0.26), ("R", 0.26)):
            create_sculpted_sphere(f"Kewpie_Ear_{sn}", radius=0.105, scale=(0.95, 0.45, 0.85), mat=mat_skin, loc=(sx, -0.02, 0.30), rot=(0.2, sx * 0.8, 0), parent=head)
            create_sculpted_sphere(f"Kewpie_Cheek_{sn}", radius=0.080, scale=(1.12, 0.45, 0.85), mat=mat_cheek, outline=0.0, loc=(sx * 0.68, -0.28, 0.09), parent=head, ink_target=False)
        create_sculpted_sphere("Kewpie_Snout", radius=0.118, scale=(1.18, 0.95, 0.86), mat=mat_skin, subsurf=1, outline=0.009, loc=(0, -0.33, 0.12), parent=head)
        for nx in (-0.044, 0.044):
            create_sculpted_sphere(f"Kewpie_Nostril_{nx}", radius=0.024, scale=(0.8, 0.5, 1.25), mat=mat_hair, outline=0.0, loc=(nx, -0.43, 0.13), parent=head, ink_target=False)
        jaw.location = (0.0, -0.20, 0.02)
        create_sculpted_sphere("Kewpie_Jaw", radius=0.125, scale=(1.12, 0.96, 0.52), mat=mat_skin, loc=(0, -0.08, -0.05), parent=jaw)
        eye_l = create_cartoon_eye("Kewpie_EyeL", mat_sclera, mat_pupil, mat_skin, radius=0.076, lid_droop=0.14, loc=(-0.108, -0.28, 0.22), parent=head)
        eye_r = create_cartoon_eye("Kewpie_EyeR", mat_sclera, mat_pupil, mat_skin, radius=0.076, lid_droop=0.14, loc=(0.108, -0.28, 0.22), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.108, -0.28, 0.22), (0.108, -0.28, 0.22), 0.076)

        # Pressurized rupture burst flash sphere inside Kewpie's gut
        burst_flash = create_sculpted_sphere("Kewpie_RuptureFlash", radius=0.45, mat=make_emissive_material("Mat_KewpieBurst", "#ff3828", 4.5), subsurf=0, outline=0.0, loc=(0, -0.08, 0.26), parent=torso, ink_target=False)
        burst_flash.scale = (0.001, 0.001, 0.001)
        extra["rupture_flash"] = burst_flash

    return {
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "upper_chest": upper_chest,
        "head": head,
        "jaw": jaw,
        "hip_l": hip_l,
        "knee_l": knee_l,
        "hip_r": hip_r,
        "knee_r": knee_r,
        "arm_l": arm_l,
        "forearm_l": forearm_l,
        "arm_r": arm_r,
        "forearm_r": forearm_r,
        "eye_l_lid": eye_l["lid"],
        "eye_r_lid": eye_r["lid"],
        "eye_l_pupil": eye_l["pupil"],
        "eye_r_pupil": eye_r["pupil"],
        "extra": extra,
    }
