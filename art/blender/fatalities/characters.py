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

    # Separate caramel hound tail (left-back) & frayed burgundy-and-cream striped bar towel hanging from right hip pocket!
    mat_wipe_rag = make_toon_material(
        "Sonny_WipeRag", tex_path=_tex(tex_dir, "sonny_wipe_rag.png"), rim_tint=rim_rgb, rim_strength=0.26
    )
    towel_hip = create_rubber_hose_tube(
        "Sonny_HipTowel",
        [(0.16, 0.14, 0.05), (0.24, 0.25, -0.08), (0.29, 0.34, -0.26), (0.26, 0.38, -0.42)],
        radii=[0.042, 0.068, 0.082, 0.030], mat=mat_wipe_rag, outline=0.008, parent=pelvis
    )
    tail = create_rubber_hose_tube(
        "Sonny_Tail",
        [(-0.08, 0.16, -0.02), (-0.16, 0.32, -0.10), (-0.22, 0.44, -0.22)],
        radii=[0.044, 0.034, 0.015], mat=mat_fur, outline=0.008, parent=pelvis
    )

    # Seamless bowling shirt torso (centered "Sonny" script & open camp-collar V-neck!)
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
    # Signature slipping suspender strap hugging Sonny's shoulder/torso cleanly (ZERO floating rigid hoop!)
    create_rubber_hose_tube(
        "Sonny_SlipSuspender",
        [(-0.15, -0.15, 0.14), (-0.21, -0.05, 0.24), (-0.22, 0.10, 0.22), (-0.15, 0.15, 0.12)],
        radii=0.015, mat=mat_burgundy, outline=0.005, parent=torso
    )

    # Sculpted neck + open turned-down burgundy bowling camp-collar wings (ZERO solid V-bandana!)
    create_loft_mesh(
        "Sonny_Neck",
        [
            (0.22, 0.095, 0.092, 0, 0),
            (0.32, 0.078, 0.080, 0, -0.01),
            (0.42, 0.084, 0.084, 0, -0.01),
        ],
        segments=20, mat=mat_fur, subsurf=1, outline=0.0085, parent=chest
    )
    for sn, sx in (("L", -1.0), ("R", 1.0)):
        create_sculpted_sphere(
            f"Sonny_CollarWing_{sn}", radius=0.082, scale=(1.12, 0.65, 0.42), mat=mat_burgundy,
            subsurf=1, outline=0.006, loc=(sx * 0.115, -0.075, 0.255), rot=(0.25, sx * 0.35, -sx * 0.45), parent=chest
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
        # Signature freckle/whisker dots + 5-o'clock jowl stubble stipples (GDD.md:34!)
        for wi, (wy, wz) in enumerate(((-0.28, 0.075), (-0.33, 0.062), (-0.31, 0.092), (-0.23, 0.036), (-0.19, 0.046))):
            create_sculpted_sphere(
                f"Sonny_Freckle_{side_n}_{wi}", radius=0.0085, mat=mat_ink, subsurf=0, outline=0.0,
                loc=(cx * 0.94, wy, wz), parent=head, ink_target=False
            )

    # Big glossy black hound nose perched proudly at snout tip
    create_sculpted_sphere(
        "Sonny_Nose", radius=0.068, scale=(1.18, 0.88, 0.78), mat=mat_nose,
        subsurf=1, outline=0.007, loc=(0.0, -0.495, 0.118), parent=head
    )

    # Recessed dark mouth interior + tucked upper canine snarl row (one chipped right canine — GDD.md:35!)
    # Positioned slightly recessed (-0.31) so closed-mouth Shot 6 reads as a cool 1930s hound smirk, NOT an underbite!
    snarl_teeth = create_empty("Sonny_SnarlTeeth", parent=head)
    create_sculpted_sphere(
        "Sonny_MouthCavity", radius=0.092, scale=(0.86, 1.15, 0.50), mat=mat_mouth_in,
        subsurf=1, outline=0.0, loc=(0.0, -0.23, 0.025), parent=head, ink_target=False
    )
    for ti, tx in enumerate((-0.072, -0.036, 0.0, 0.036, 0.072)):
        is_fang = abs(tx) > 0.06
        is_chipped = (ti == 4)  # Signature chipped canine tooth (GDD.md:35)
        create_sculpted_sphere(
            f"Sonny_Tooth_{ti}", radius=0.017 if is_fang else 0.014,
            scale=(0.75, 0.65, 1.15 if is_chipped else (1.50 if is_fang else 1.05)), mat=mat_teeth, subsurf=0, outline=0.0035,
            loc=(tx, -0.32 + abs(tx) * 0.55, 0.024), parent=snarl_teeth, ink_target=False
        )
    # Single signature chipped fang that stays visible even in Sonny's smug closed-mouth grin!
    create_sculpted_sphere(
        "Sonny_SmirkFang", radius=0.016, scale=(0.72, 0.60, 1.12), mat=mat_teeth, subsurf=0, outline=0.0035,
        loc=(0.074, -0.30, 0.028), parent=head, ink_target=False
    )

    # Articulated Lower Jaw + Tongue (tighter integrated hound chin — zero floating tongue-paddle!)
    jaw = create_empty("Sonny_Jaw", loc=(0.0, -0.10, 0.032), parent=head)
    create_sculpted_sphere(
        "Sonny_LowerJaw", radius=0.098, scale=(0.94, 1.32, 0.48), mat=mat_muzzle,
        subsurf=1, outline=0.0085, loc=(0.0, -0.13, -0.022), parent=jaw
    )
    create_sculpted_sphere(
        "Sonny_Tongue", radius=0.048, scale=(0.88, 1.18, 0.28), mat=mat_tongue,
        subsurf=1, outline=0.0, loc=(0.0, -0.14, 0.008), parent=jaw, ink_target=False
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

    # TRUE TIGHT CLOSED-FIST 4-fingered white cartoon gloves gripping every weapon handle & wipe rag!
    hand_r = create_cartoon_glove(
        "Sonny_HandR", mat_glove, mat_ink, side=1, scale=1.08, fist=0.95,
        loc=(0.0, 0.0, -0.02), rot=(math.pi, 0.0, 0.0), parent=wrist_r
    )
    hand_l = create_cartoon_glove(
        "Sonny_HandL", mat_glove, mat_ink, side=-1, scale=1.04, fist=0.85,
        loc=(0.0, 0.0, -0.02), rot=(math.pi, 0.0, 0.0), parent=wrist_l
    )

    # Soft draped frayed burgundy ball-shining towel hanging cleanly from Sonny's left glove (GDD.md:27)
    wipe_towel = create_empty("Sonny_WipeTowel", loc=(0.0, -0.04, 0.12), parent=hand_l)
    create_loft_mesh(
        "Sonny_WipeRagCloth",
        [
            (-0.02, 0.046, 0.026, 0.0, 0.0),
            (0.08, 0.088, 0.022, 0.01, -0.015),
            (0.22, 0.105, 0.020, -0.01, -0.025),
            (0.36, 0.112, 0.016, 0.01, -0.010),
            (0.42, 0.092, 0.012, 0.0, 0.0),
        ],
        segments=18, mat=mat_wipe_rag, subsurf=1, outline=0.008, parent=wipe_towel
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
        "snarl_teeth": snarl_teeth,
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
        # Authentic gleaming glass champagne bottle (curved shoulders, gold foil neck, vintage label, specular glass stripe — NOT a green rocket!)
        mat_glass = make_toon_material(
            "Mat_EmeraldBottle", "#2d9c54", roughness=0.08, metallic=0.14, cel_blend=0.58,
            spec_step=0.88, rim_tint=(0.72, 1.0, 0.78), rim_strength=0.65
        )
        mat_label_champ = make_toon_material("Mat_ChampLabel", "#f6ebd0", rim_tint=rim_rgb)
        create_loft_mesh(
            "Weapon_Bottle",
            [
                (-0.08, 0.036, 0.036, 0, 0),
                (0.14, 0.040, 0.040, 0, 0),
                (0.24, 0.068, 0.068, 0, 0),
                (0.34, 0.118, 0.118, 0, 0),
                (0.66, 0.118, 0.118, 0, 0),
                (0.70, 0.104, 0.104, 0, 0),
            ],
            segments=24, mat=mat_glass, subsurf=1, outline=0.009, parent=w_root
        )
        create_loft_mesh(
            "Weapon_BottleFoil",
            [(-0.08, 0.040, 0.040, 0, 0), (0.14, 0.044, 0.044, 0, 0)],
            segments=20, mat=mat_brass, subsurf=0, outline=0.006, parent=w_root
        )
        create_loft_mesh(
            "Weapon_BottleLabel",
            [(0.38, 0.122, 0.122, 0, 0), (0.56, 0.122, 0.122, 0, 0)],
            segments=24, mat=mat_label_champ, cap_top=False, cap_bottom=False, subsurf=0, outline=0.004, parent=w_root
        )
        # Crisp painted 1930s white glass highlight streak hugging the upper champagne bottle shoulder!
        create_loft_mesh(
            "Weapon_BottleGlare",
            [(0.34, 0.012, 0.008, -0.078, -0.068), (0.64, 0.010, 0.008, -0.078, -0.068)],
            segments=8, mat=make_emissive_material("Mat_GlassStreak", "#f2fff4", 2.2), subsurf=0, outline=0.0, parent=w_root, ink_target=False
        )
        # Hand-gripped broken bottle neck parented directly to hand_r (same mount as w_root -> stays visible when whole bottle hides!)
        broken_neck_hand = create_empty("Weapon_BrokenNeckHand", loc=(0.0, -0.02, 0.13), parent=parent)
        create_loft_mesh("BrokenHand_Foil", [(-0.08, 0.040, 0.040, 0, 0), (0.12, 0.044, 0.044, 0, 0)], segments=18, mat=mat_brass, subsurf=0, outline=0.006, parent=broken_neck_hand)
        create_loft_mesh("BrokenHand_Glass", [(0.12, 0.044, 0.044, 0, 0), (0.24, 0.072, 0.072, 0, 0)], segments=18, mat=mat_glass, subsurf=0, outline=0.007, parent=broken_neck_hand)
        for si, ang in enumerate((0.0, 1.5, 3.1, 4.7)):
            create_loft_mesh(f"BrokenHand_Tooth_{si}", [(0.22, 0.024, 0.010, 0, 0), (0.36 + (si % 2) * 0.05, 0.004, 0.004, 0, 0)], segments=6, mat=mat_glass, subsurf=0, outline=0.004, loc=(math.cos(ang)*0.055, math.sin(ang)*0.055, 0), rot=(0, 0, ang), parent=broken_neck_hand)
        broken_neck_hand.scale = (0.001, 0.001, 0.001)
        extra_w["broken_neck_hand"] = broken_neck_hand
        # Separate world-space broken bottle neck prop for the toss into trash can!
        broken_neck = create_empty("Prop_BrokenBottleNeck", loc=(0.0, 0.0, -5.0))
        create_loft_mesh("BrokenNeck_Foil", [(-0.08, 0.040, 0.040, 0, 0), (0.12, 0.044, 0.044, 0, 0)], segments=18, mat=mat_brass, subsurf=0, outline=0.006, parent=broken_neck)
        create_loft_mesh("BrokenNeck_Glass", [(0.12, 0.044, 0.044, 0, 0), (0.24, 0.072, 0.072, 0, 0)], segments=18, mat=mat_glass, subsurf=0, outline=0.007, parent=broken_neck)
        for si, ang in enumerate((0.0, 1.5, 3.1, 4.7)):
            create_loft_mesh(f"BrokenNeck_Tooth_{si}", [(0.22, 0.024, 0.010, 0, 0), (0.36 + (si % 2) * 0.05, 0.004, 0.004, 0, 0)], segments=6, mat=mat_glass, subsurf=0, outline=0.004, loc=(math.cos(ang)*0.055, math.sin(ang)*0.055, 0), rot=(0, 0, ang), parent=broken_neck)
        broken_neck.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = broken_neck
        # Flying glinting gold tooth popped out of Bertie's mouth on bottle smash (NOVEL-AUDIT.md!)
        fly_tooth = create_sculpted_sphere("Prop_BertieFlyingTooth", radius=0.036, scale=(0.85, 0.72, 1.38), mat=mat_brass, subsurf=1, outline=0.006, loc=(0, 0, -5.0))
        fly_tooth.scale = (0.001, 0.001, 0.001)
        extra_w["flying_tooth"] = fly_tooth
        glint.location = (0.08, -0.12, 0.52)

    elif boss_id == "charlie":
        # Massive gleaming steel butcher cleaver with chunky riveted walnut handle gripped inside Sonny's fist!
        create_loft_mesh(
            "Weapon_CleaverHandle",
            [(-0.22, 0.044, 0.036, 0, 0), (0.14, 0.048, 0.038, 0, 0)],
            segments=16, mat=mat_wood, subsurf=1, outline=0.009, parent=w_root
        )
        for rz in (-0.10, 0.04):
            create_sculpted_sphere(f"Weapon_CleaverRivet_{rz}", radius=0.014, scale=(1.2, 1.0, 1.0), mat=mat_brass, subsurf=0, outline=0.0, loc=(0.0, 0.0, rz), parent=w_root, ink_target=False)
        create_loft_mesh(
            "Weapon_CleaverBlade",
            [
                (0.12, 0.016, 0.17, 0, -0.06),
                (0.44, 0.016, 0.24, 0, -0.09),
                (0.78, 0.014, 0.26, 0, -0.10),
                (0.82, 0.007, 0.22, 0, -0.08),
            ],
            segments=12, mat=mat_steel, subsurf=0, outline=0.010, parent=w_root
        )
        create_sculpted_sphere(
            "Weapon_CleaverHole", radius=0.028, scale=(0.6, 1.0, 1.0),
            mat=get_ink_outline_material(), subsurf=0, outline=0.0, loc=(0.0, -0.24, 0.70), parent=w_root, ink_target=False
        )
        glint.location = (0.04, -0.24, 0.56)

    elif boss_id == "desi":
        # NOVEL.md:605,639-665: SHARPENED WIRE COAT HANGER (classic triangular wire frame + curved top hook — ZERO garrote!)
        def _build_coat_hanger(prefix: str, p: bpy.types.Object | None) -> bpy.types.Object:
            h_root = create_empty(prefix, parent=p)
            # Triangular wire hanger body
            create_rubber_hose_tube(
                f"{prefix}_Tri",
                [(0.0, 0.0, 0.28), (-0.34, 0.0, 0.04), (0.34, 0.0, 0.04), (0.0, 0.0, 0.28)],
                radii=0.016, mat=mat_steel, outline=0.007, parent=h_root, cap_round=False
            )
            # Twisted neck + unmistakable curved top metal HOOK!
            create_rubber_hose_tube(
                f"{prefix}_Hook",
                [(0.0, 0.0, 0.26), (0.0, 0.0, 0.42), (0.08, 0.0, 0.52), (0.14, 0.0, 0.48), (0.11, 0.0, 0.39)],
                radii=[0.018, 0.016, 0.015, 0.014, 0.008], mat=mat_steel, outline=0.007, parent=h_root
            )
            return h_root

        ch_hand = _build_coat_hanger("Weapon_CoatHanger", w_root)
        ch_hand.location = (0.0, 0.0, 0.08)
        # Rotate 90 deg around Z so the triangular wire coat hanger + curved top hook face BROADSIDE 100% to camera!
        ch_hand.rotation_euler = (0.0, 0.0, math.pi / 2.0)
        # World-space coat hanger sticking visibly out of Desi's beak/mouth in Shots 4..6!
        ch_mouth = _build_coat_hanger("Prop_MouthCoatHanger", None)
        ch_mouth.location = (0.0, 0.0, -5.0)
        ch_mouth.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = ch_mouth
        glint.location = (0.08, -0.06, 0.48)

    elif boss_id == "tippi":
        # NOVEL.md:815-836 ("Tooth to Tailbone"): Heavy ripped-free BLUNT CHROME DANCE POLE with floor flange collar (ZERO spear tip!)
        create_loft_mesh(
            "Weapon_Pole",
            [
                (-0.68, 0.048, 0.048, 0, 0),
                (1.42, 0.048, 0.048, 0, 0),
                (1.48, 0.046, 0.046, 0, 0),
            ],
            segments=20, mat=mat_steel, subsurf=0, outline=0.0095, parent=w_root
        )
        # Heavy circular chrome dance-pole mounting flange ripped from stage floor!
        create_loft_mesh("Weapon_PoleFlange", [(-0.70, 0.17, 0.17, 0, 0), (-0.64, 0.17, 0.17, 0, 0)], segments=24, mat=mat_steel, subsurf=0, outline=0.008, parent=w_root)
        create_loft_mesh("Weapon_PoleCollar", [(1.12, 0.064, 0.064, 0, 0), (1.22, 0.064, 0.064, 0, 0)], segments=20, mat=mat_brass, subsurf=0, outline=0.007, parent=w_root)
        # World-space planted blunt chrome dance pole with matching floor flange!
        planted_pole = create_empty("Prop_PlantedPole", loc=(1.38, 0.32, 0.0))
        create_loft_mesh("PlantedPole_Flange", [(0.0, 0.24, 0.24, 0, 0), (0.06, 0.20, 0.20, 0, 0)], segments=24, mat=mat_steel, subsurf=0, outline=0.009, parent=planted_pole)
        create_loft_mesh(
            "PlantedPole_Shaft",
            [(0.04, 0.052, 0.052, 0, 0), (2.58, 0.052, 0.052, 0, 0), (2.64, 0.048, 0.048, 0, 0)],
            segments=20, mat=mat_steel, subsurf=0, outline=0.0095, parent=planted_pole
        )
        create_loft_mesh("PlantedPole_Collar", [(2.36, 0.066, 0.066, 0, 0), (2.48, 0.066, 0.066, 0, 0)], segments=20, mat=mat_brass, subsurf=0, outline=0.007, parent=planted_pole)
        planted_pole.scale = (0.001, 0.001, 0.001)
        extra_w["planted_pole"] = planted_pole
        glint.location = (0.0, -0.06, 1.24)

    elif boss_id == "bessie":
        # NOVEL.md:945,975-986: Classic 12-inch grooved black VINYL LP (crimson center label, ZERO sea-mine spikes!) + gleaming brass FRONT-DOOR KEY!
        mat_vinyl = make_toon_material("Mat_VinylDisc", "#161420", roughness=0.12, spec_step=0.72, rim_tint=(1.0, 0.90, 0.80))
        mat_label = make_toon_material("Mat_VinylLabel", "#e0243c", rim_tint=rim_rgb)

        def _build_vinyl_disc(prefix: str, p: bpy.types.Object | None) -> bpy.types.Object:
            v_root = create_empty(prefix, parent=p)
            create_loft_mesh(
                f"{prefix}_Disc",
                [(0.0, 0.34, 0.34, 0, 0), (0.018, 0.34, 0.34, 0, 0)],
                segments=36, mat=mat_vinyl, subsurf=0, outline=0.009, rot=(math.pi / 2, 0, 0), parent=v_root
            )
            # Subtle silver groove sheen ring + crimson center label + spindle hole
            create_loft_mesh(
                f"{prefix}_GrooveRing",
                [(0.0, 0.25, 0.25, 0, 0), (0.020, 0.25, 0.25, 0, 0)],
                segments=32, mat=make_toon_material(f"Mat_{prefix}_Grv", "#2c2838", spec_step=0.8),
                cap_top=False, cap_bottom=False, subsurf=0, outline=0.0, rot=(math.pi / 2, 0, 0), parent=v_root, ink_target=False
            )
            create_sculpted_sphere(
                f"{prefix}_Label", radius=0.125, scale=(1.0, 0.24, 1.0), mat=mat_label,
                subsurf=0, outline=0.006, parent=v_root
            )
            create_sculpted_sphere(
                f"{prefix}_Hole", radius=0.024, scale=(1.0, 0.40, 1.0), mat=get_ink_outline_material(),
                subsurf=0, outline=0.0, parent=v_root, ink_target=False
            )
            return v_root

        v_hand = _build_vinyl_disc("Weapon_VinylHand", w_root)
        v_hand.location = (0.0, -0.02, 0.32)
        v_proj = _build_vinyl_disc("Weapon_VinylThrown", None)
        v_proj.location = (0.0, 0.0, -5.0)
        v_proj.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = v_proj
        # Gleaming brass FRONT-DOOR KEY (pops out of Bessie's mouth with bright glint star & Sonny flips/pockets it!)
        door_key = create_empty("Prop_FrontDoorKey", loc=(0.0, 0.0, -5.0))
        create_rubber_hose_tube("Key_Bow", [(-0.08, 0, 0), (0, 0, 0.08), (0.08, 0, 0), (0, 0, -0.08), (-0.08, 0, 0)], radii=0.022, mat=mat_brass, outline=0.007, parent=door_key, cap_round=False)
        create_loft_mesh("Key_Shaft", [(0.07, 0.018, 0.018, 0, 0), (0.32, 0.016, 0.016, 0, 0)], segments=12, mat=mat_brass, subsurf=0, outline=0.007, rot=(0, math.pi / 2, 0), parent=door_key)
        for kx in (0.22, 0.29):
            create_loft_mesh(f"Key_Tooth_{kx}", [(0.0, 0.014, 0.014, 0, 0), (0.075, 0.012, 0.012, 0, 0)], segments=8, mat=mat_brass, subsurf=0, outline=0.005, loc=(kx, 0, -0.075), parent=door_key)
        key_glint = create_empty("Prop_KeyGlint", loc=(0.14, -0.04, 0.04), parent=door_key)
        for rot_z in (0.0, math.pi / 2):
            create_sculpted_sphere(f"KeyGlintRay_{rot_z:.1f}", radius=0.016, scale=(8.0, 0.5, 0.5), mat=mat_glint, subsurf=0, outline=0.0, rot=(0, rot_z, 0), parent=key_glint, ink_target=False)
        key_glint.scale = (0.001, 0.001, 0.001)
        door_key.scale = (0.001, 0.001, 0.001)
        extra_w["door_key"] = door_key
        extra_w["key_glint"] = key_glint
        glint.location = (0.14, -0.06, 0.44)

    elif boss_id == "harry":
        # Heavy curved forged-iron steel garage TOW HOOK + linked chain (CHOP SHOP CHOP — never a white pipe!)
        create_rubber_hose_tube(
            "Weapon_TowHook",
            [(0.0, 0.0, -0.06), (0.0, 0.0, 0.30), (0.22, -0.06, 0.56), (0.06, -0.14, 0.78), (-0.18, -0.10, 0.64), (-0.12, -0.08, 0.52)],
            radii=[0.056, 0.052, 0.048, 0.036, 0.022, 0.010], mat=mat_dark_steel, outline=0.010, parent=w_root
        )
        for ci in range(4):
            create_sculpted_sphere(
                f"Weapon_ChainLink_{ci}", radius=0.048, scale=(0.6, 1.0, 1.35), mat=mat_steel,
                subsurf=0, outline=0.006, loc=(0.0, 0.0, -0.08 - ci * 0.09), rot=(0, 0, (ci % 2) * 1.57), parent=w_root
            )
        glint.location = (0.18, -0.10, 0.66)

    elif boss_id == "ivy":
        # NOVEL.md:1219-1249: Authentic Art Nouveau purple-wisteria Tiffany lamp + power cord & 2-prong brass plug!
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
            segments=24, mat=mat_tiffany, subsurf=0, outline=0.010, parent=w_root
        )
        # World-space smashed purple-wisteria Tiffany lampshade (glowing during electrocution, flickers & pops out in Shot 6!)
        mat_shade_glow = make_stained_glass_material("Mat_TiffanyShadeLive", _tex(tex_dir, "tiffany_lamp.png"), strength=2.4)
        smashed_shade = create_loft_mesh(
            "Prop_SmashedTiffanyShade",
            [(0.0, 0.30, 0.30, 0, 0), (0.14, 0.25, 0.25, 0, 0), (0.26, 0.11, 0.11, 0, 0), (0.32, 0.03, 0.03, 0, 0)],
            segments=24, mat=mat_shade_glow, subsurf=0, outline=0.010, loc=(1.1, -0.05, -5.0)
        )
        smashed_shade.scale = (0.001, 0.001, 0.001)
        # Visible black electrical power cord running from Ivy to the wharf outlet box!
        power_cord = create_rubber_hose_tube(
            "Prop_LampPowerCord",
            [(0.24, 0.42, 0.94), (0.52, 0.30, 0.62), (0.88, 0.16, 0.85), (1.18, 0.05, 1.38)],
            radii=0.018, mat=mat_dark_steel, outline=0.006, parent=None
        )
        power_cord.scale = (0.001, 0.001, 0.001)
        extra_w["weapon_proj"] = smashed_shade
        extra_w["power_cord"] = power_cord
        extra_w["shade_mat"] = mat_shade_glow  # type: ignore[assignment]
        glint.location = (0.14, -0.22, 0.54)

    elif boss_id == "kewpie":
        # Heavy 1930s brass-trimmed cartoon Bowling Ball Launcher cannon (flared brass bell, breech collar, wooden handle & sight — ZERO plain grey stovepipe!)
        create_loft_mesh(
            "Weapon_LauncherBarrel",
            [
                (-0.24, 0.135, 0.135, 0, 0),
                (0.06, 0.155, 0.155, 0, 0),
                (0.42, 0.145, 0.145, 0, 0),
                (0.74, 0.175, 0.175, 0, 0),
                (0.88, 0.225, 0.225, 0, 0),
            ],
            segments=24, mat=mat_dark_steel, subsurf=0, outline=0.010, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherRing",
            [(0.78, 0.222, 0.222, 0, 0), (0.90, 0.238, 0.238, 0, 0)],
            segments=24, mat=mat_brass, subsurf=0, outline=0.008, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherMidBand",
            [(0.26, 0.162, 0.162, 0, 0), (0.36, 0.162, 0.162, 0, 0)],
            segments=24, mat=mat_brass, subsurf=0, outline=0.007, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherBreech",
            [(-0.28, 0.148, 0.148, 0, 0), (-0.18, 0.148, 0.148, 0, 0)],
            segments=20, mat=mat_brass, subsurf=0, outline=0.007, parent=w_root
        )
        create_loft_mesh(
            "Weapon_LauncherStock",
            [(-0.22, 0.048, 0.056, 0, 0), (-0.02, 0.054, 0.064, 0, 0)],
            segments=12, mat=mat_wood, subsurf=0, outline=0.007, loc=(0.0, 0.14, 0.02), rot=(0.45, 0, 0), parent=w_root
        )
        mat_bball = make_toon_material("Mat_SpikedBowlingBall", "#1a1e28", spec_step=0.72, rim_tint=(0.86, 0.94, 1.0))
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
        """HUGE bold 1930s cartoon dead X-eyes fully engulfing eyeballs on crisp cream sclera (ZERO yellow eyeball poke-through!)."""
        x_root = create_empty(f"Boss_{boss_id}_XEyes", parent=head)
        for sn, (ex, ey, ez) in (("L", el_loc), ("R", er_loc)):
            create_sculpted_sphere(
                f"Boss_{boss_id}_XBg_{sn}", radius=r_eye * 1.18, scale=(1.04, 0.88, 1.16),
                mat=mat_sclera, subsurf=0, outline=0.008, loc=(ex, ey - r_eye * 0.28, ez),
                parent=x_root, ink_target=True
            )
            for ri, rot_y in enumerate((0.78, -0.78)):
                create_sculpted_sphere(
                    f"Boss_{boss_id}_XBar_{sn}_{ri}", radius=r_eye * 0.30, scale=(1.08, 0.70, 5.2),
                    mat=mat_ink, subsurf=0, outline=0.0, loc=(ex, ey - r_eye * 1.24, ez),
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
            create_sculpted_sphere(f"Bertie_HandPaw_{sn}", radius=0.140, scale=(1.12, 0.85, 1.25), mat=mat_fur, loc=(0, 0, -0.06), parent=wr)
            create_sculpted_sphere(f"Bertie_PawPad_{sn}", radius=0.075, scale=(1.0, 0.45, 1.05), mat=mat_muzzle, subsurf=0, outline=0.0, loc=(0, -0.09, -0.06), parent=wr, ink_target=False)
            for ci, cx in enumerate((-0.072, 0.0, 0.072)):
                create_sculpted_sphere(f"Bertie_Finger_{sn}_{ci}", radius=0.038, scale=(0.9, 0.8, 1.45), mat=mat_fur, subsurf=0, outline=0.005, loc=(cx, -0.02, -0.17), parent=wr)

        # Larger expressive grizzly head (1.16x scale) + big round bear ears + COOL GREY muzzle!
        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Bertie_Skull", radius=0.355, scale=(1.10, 1.02, 1.02), mat=mat_fur, subsurf=2, outline=0.010, loc=(0, 0, 0.16), parent=head)
        for sn, ex in (("L", -0.27), ("R", 0.27)):
            create_sculpted_sphere(f"Bertie_Ear_{sn}", radius=0.112, scale=(0.96, 0.56, 0.96), mat=mat_fur, loc=(ex, 0.02, 0.42), parent=head)
            create_sculpted_sphere(f"Bertie_CheekTuft_{sn}", radius=0.125, scale=(1.15, 0.72, 0.85), mat=mat_fur, loc=(ex * 1.12, -0.06, 0.07), parent=head)
        create_sculpted_sphere("Bertie_Muzzle", radius=0.165, scale=(1.15, 1.22, 0.78), mat=mat_muzzle, subsurf=2, outline=0.009, loc=(0, -0.25, 0.10), parent=head)
        create_sculpted_sphere("Bertie_Nose", radius=0.072, scale=(1.28, 0.82, 0.74), mat=mat_black, loc=(0, -0.43, 0.15), parent=head)
        create_sculpted_sphere("Bertie_MouthCavity", radius=0.125, scale=(1.02, 0.95, 0.78), mat=mat_mouth_in, subsurf=1, outline=0.0, loc=(0, -0.24, 0.02), parent=head, ink_target=False)
        for sn, bx, brot in (("L", -0.11, -0.32), ("R", 0.11, 0.32)):
            create_sculpted_sphere(f"Bertie_Brow_{sn}", radius=0.026, scale=(2.6, 0.8, 0.8), mat=mat_black, subsurf=0, outline=0.0, loc=(bx, -0.29, 0.33), rot=(0, brot, 0), parent=head, ink_target=False)
        jaw.location = (0.0, -0.18, 0.02)
        create_sculpted_sphere("Bertie_LowerJaw", radius=0.125, scale=(1.02, 1.18, 0.48), mat=mat_muzzle, loc=(0, -0.12, -0.05), parent=jaw)
        # Signature glinting GOLD TOOTH (GDD.md:127, bertie-turnaround.jpeg!) + dead lolling tongue!
        for ti, tx in enumerate((-0.072, -0.025, 0.025, 0.072)):
            t_mat = mat_gold if ti == 2 else mat_teeth
            create_sculpted_sphere(f"Bertie_Tooth_{ti}", radius=0.020, scale=(0.8, 0.7, 1.5), mat=t_mat, outline=0.004, loc=(tx, -0.20, -0.01), parent=jaw, ink_target=False)
        b_tongue = create_sculpted_sphere("Bertie_DeadTongue", radius=0.052, scale=(1.0, 1.55, 0.34), mat=make_toon_material("Bertie_Tongue", "#cf3848"), subsurf=1, outline=0.006, loc=(0.04, -0.24, -0.03), rot=(0.25, 0.0, -0.25), parent=jaw)
        b_tongue.scale = (0.001, 0.001, 0.001)
        extra["dead_tongue"] = b_tongue
        eye_l = create_cartoon_eye("Bertie_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.080, lid_droop=0.06, loc=(-0.108, -0.26, 0.24), parent=head)
        eye_r = create_cartoon_eye("Bertie_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.080, lid_droop=0.06, loc=(0.108, -0.26, 0.24), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.108, -0.26, 0.24), (0.108, -0.26, 0.24), 0.080)

    elif boss_id == "charlie":
        # NOVEL.md:297-303,445 + GDD.md:143-169: Giant fire-engine-red crab Claude with EIGHT (8!) jointed walking legs,
        # flowing blonde wig, mouth bubbles, miniature eyestalk REINS, butcher's twine bundle + tiny field mouse Charlie with CHAPLIN TOOTHBRUSH MUSTACHE!
        mat_shell = make_toon_material("Charlie_Shell", tex_path=_tex(tex_dir, "charlie_shell.png"), spec_step=0.0, rim_tint=(1.0, 0.72, 0.45), rim_strength=0.42)
        mat_claw = make_toon_material("Charlie_Claw", "#f07222", spec_step=0.0, rim_tint=rim_rgb, rim_strength=0.38)
        mat_wig = make_toon_material("Charlie_Wig", "#f6d66a", rim_tint=(1.0, 0.92, 0.65), rim_strength=0.30)
        mat_mouse = make_toon_material("Charlie_Mouse", "#9a9692", rim_tint=(0.85, 0.92, 1.0), rim_strength=0.35)
        mat_ear_in = make_toon_material("Charlie_EarPink", "#e8a4aa")
        mat_tux = make_toon_material("Charlie_Tux", "#221e28", rim_tint=(0.75, 0.85, 1.0), rim_strength=0.35)
        mat_toque = make_toon_material("Charlie_Toque", "#fcf8f0", rim_tint=(0.85, 0.92, 1.0), rim_strength=0.30)
        mat_meat = make_toon_material("Charlie_CrabMeat", "#f4dec4", rim_tint=(0.95, 0.25, 0.25), rim_strength=0.35)
        mat_twine = make_toon_material("Charlie_Twine", "#e8d6a8", rim_tint=rim_rgb)

        pelvis.location = (0.0, 0.0, 0.68)
        # ALL EIGHT (8!) properly jointed crab walking legs (4 per side matching NOVEL.md:297 & charlie-turnaround.jpeg!)
        for side_s, h_grp in ((-1.0, hip_l), (1.0, hip_r)):
            h_grp.location = (side_s * 0.40, 0.0, 0.02)
            for li, ly in enumerate((-0.27, -0.09, 0.09, 0.27)):
                create_rubber_hose_tube(
                    f"Crab_Leg_{side_s}_{li}",
                    [(0, ly, 0.02), (side_s * 0.34, ly, 0.08), (side_s * 0.52, ly - 0.03, -0.24), (side_s * 0.40, ly - 0.06, -0.66)],
                    radii=[0.056, 0.050, 0.040, 0.018], mat=mat_shell, outline=0.0085, parent=h_grp
                )

        # Butcher's twine leg bundle + RIM-DRAPED CRACKED CARAPACE & TWO BOLD X-EYED EYESTALKS + COOKED CLAW GRIPPING WHITE FLAG (ZERO hidden face or floating flag!)
        twine_bundle = create_empty("Crab_BoundLegsPot", loc=(2.18, 0.62, 1.12))
        for li in range(8):
            ang_l = (li / 8.0) * math.tau
            create_rubber_hose_tube(
                f"Crab_BoundLeg_{li}",
                [(math.cos(ang_l)*0.12, math.sin(ang_l)*0.12, -0.05),
                 (math.cos(ang_l)*0.16, math.sin(ang_l)*0.16, 0.28),
                 (math.cos(ang_l)*0.30, math.sin(ang_l)*0.26, 0.58 + (li % 2) * 0.10)],
                radii=[0.048, 0.042, 0.018], mat=mat_shell, outline=0.008, parent=twine_bundle
            )
        # Thick butcher's twine bow tied around the 8 bound legs!
        for tz in (0.16, 0.22, 0.28):
            create_loft_mesh(f"Crab_TwineLoop_{tz}", [(tz, 0.24, 0.24, 0, 0), (tz + 0.035, 0.24, 0.24, 0, 0)], segments=20, mat=mat_twine, subsurf=0, outline=0.006, parent=twine_bundle)
        # Claude's cracked red shell edge + TWO LONG CURVED CRAB EYESTALKS ARCHING UP OVER THE BRASS RIM holding bold X-eyes (NEVER pasted stickers on pot wall!)
        create_sculpted_sphere("Crab_RimCarapace", radius=0.34, scale=(1.15, 0.82, 0.52), mat=mat_shell, subsurf=1, outline=0.010, loc=(-0.05, -0.46, 0.08), parent=twine_bundle)
        for sn, ex in (("L", -0.22), ("R", 0.16)):
            create_rubber_hose_tube(
                f"Crab_RimStalk_{sn}",
                [(ex, -0.42, 0.08), (ex * 1.08, -0.68, 0.24), (ex * 1.16, -0.88, 0.06), (ex * 1.18, -0.92, -0.04)],
                radii=[0.044, 0.038, 0.034, 0.030], mat=mat_shell, outline=0.0085, parent=twine_bundle
            )
            create_sculpted_sphere(f"Crab_RimEyeCup_{sn}", radius=0.118, scale=(1.04, 0.96, 1.12), mat=mat_shell, subsurf=0, outline=0.008, loc=(ex * 1.18, -0.88, -0.04), parent=twine_bundle)
            create_sculpted_sphere(f"Crab_RimEyeBg_{sn}", radius=0.110, scale=(1.0, 0.92, 1.08), mat=mat_sclera, subsurf=0, outline=0.009, loc=(ex * 1.18, -0.95, -0.04), parent=twine_bundle)
            for ri, rot_y in enumerate((0.78, -0.78)):
                create_sculpted_sphere(
                    f"Crab_RimXBar_{sn}_{ri}", radius=0.032, scale=(1.08, 0.72, 5.2),
                    mat=mat_ink, subsurf=0, outline=0.0, loc=(ex * 1.18, -1.07, -0.04),
                    rot=(0.0, rot_y, 0.0), parent=twine_bundle, ink_target=False
                )
        # Cooked orange crab claw reaching up-right out of pot rim & PHYSICALLY GRIPPING the tiny white surrender flag (bold unmistakable pincer silhouette!)
        white_flag = create_empty("Crab_WhiteFlag", loc=(0.48, -0.24, 0.22), parent=twine_bundle)
        create_rubber_hose_tube("Flag_ClawArm", [(-0.22, 0.08, -0.24), (-0.06, 0.02, -0.06), (0.02, -0.02, 0.04)], radii=[0.082, 0.072, 0.062], mat=mat_claw, outline=0.009, parent=white_flag)
        create_sculpted_sphere("Flag_ClawPincerA", radius=0.105, scale=(1.35, 0.78, 0.85), mat=mat_claw, subsurf=1, outline=0.009, loc=(0.05, -0.02, 0.08), parent=white_flag)
        create_sculpted_sphere("Flag_ClawPincerB", radius=0.084, scale=(1.22, 0.72, 0.74), mat=mat_claw, subsurf=1, outline=0.008, loc=(0.05, -0.02, -0.04), parent=white_flag)
        create_loft_mesh("Flag_Stick", [(-0.04, 0.014, 0.014, 0, 0), (0.58, 0.011, 0.011, 0, 0)], segments=8, mat=mat_twine, subsurf=0, outline=0.005, loc=(0.08, -0.02, 0.0), parent=white_flag)
        create_loft_mesh("Flag_Cloth", [(0.30, 0.012, 0.20, 0.17, 0), (0.56, 0.012, 0.20, 0.17, 0)], segments=8, mat=mat_toque, subsurf=0, outline=0.007, loc=(0.08, -0.02, 0.0), parent=white_flag)
        twine_bundle.scale = (0.001, 0.001, 0.001)
        extra["twine_bundle"] = twine_bundle
        extra["white_flag"] = white_flag

        # Split-capable crimson crab carapace (left half & right half cleave apart cleanly on cleaver hit!)
        crab_left = create_empty("Crab_HalfL", loc=(0, 0, 0.16), parent=upper_chest)
        crab_right = create_empty("Crab_HalfR", loc=(0, 0, 0.16), parent=upper_chest)
        create_sculpted_sphere("Crab_ShellL", radius=0.50, scale=(0.92, 0.92, 0.60), mat=mat_shell, subsurf=2, outline=0.010, loc=(-0.22, 0, 0), parent=crab_left)
        create_sculpted_sphere("Crab_ShellR", radius=0.50, scale=(0.92, 0.92, 0.60), mat=mat_shell, subsurf=2, outline=0.010, loc=(0.22, 0, 0), parent=crab_right)
        crab_core = create_sculpted_sphere("Crab_CrackedInterior", radius=0.32, scale=(1.1, 0.85, 0.62), mat=mat_meat, subsurf=1, outline=0.007, loc=(0, -0.02, 0.16), parent=upper_chest)
        crab_core.scale = (0.001, 0.001, 0.001)
        extra["crab_left"] = crab_left
        extra["crab_right"] = crab_right
        extra["crab_core"] = crab_core

        # Flowing wavy sculpted golden blonde wig strands
        for wi, (x0, y0, z0, x1, y1, z1, x2, y2, z2) in enumerate([
            (-0.46, 0.04, 0.36, -0.30, 0.16, 0.48, -0.05, 0.28, 0.38),
            (-0.20, 0.02, 0.44, 0.06, 0.14, 0.52, 0.36, 0.24, 0.36),
            (0.08, 0.04, 0.42, 0.36, 0.16, 0.46, 0.68, 0.26, 0.26),
            (0.28, 0.06, 0.38, 0.58, 0.20, 0.38, 0.84, 0.30, 0.18),
            (-0.36, -0.06, 0.32, -0.14, 0.02, 0.44, 0.18, 0.08, 0.40),
        ]):
            create_rubber_hose_tube(
                f"Crab_WigStrand_{wi}", [(x0, y0, z0), (x1, y1, z1), (x2, y2, z2)],
                radii=[0.115, 0.135, 0.045], mat=mat_wig, outline=0.0085, parent=upper_chest
            )

        # Articulated giant snapping 2-piece SERRATED orange pincer claws!
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Crab", "L", (-0.64, -0.06, 0.18), 0.32, 0.32, (0.085, 0.09, 0.10), mat_shell, mat_shell, crab_left)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Crab", "R", (0.64, -0.06, 0.18), 0.32, 0.32, (0.085, 0.09, 0.10), mat_shell, mat_shell, crab_right)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_rubber_hose_tube(f"Crab_PincerTop_{sn}", [(0, 0.02, -0.04), (0, -0.18, 0.02), (0, -0.36, -0.08)], radii=[0.11, 0.125, 0.024], mat=mat_claw, outline=0.009, parent=wr)
            create_rubber_hose_tube(f"Crab_PincerBot_{sn}", [(0, 0.02, -0.14), (0, -0.16, -0.24), (0, -0.32, -0.14)], radii=[0.088, 0.095, 0.020], mat=mat_claw, outline=0.0085, parent=wr)
            for si, sy in enumerate((-0.14, -0.22)):
                create_sculpted_sphere(f"Crab_ClawTooth_{sn}_{si}", radius=0.024, scale=(0.8, 0.8, 1.4), mat=mat_teeth, subsurf=0, outline=0.004, loc=(0, sy, -0.09), parent=wr, ink_target=False)

        # Tall stalked googly crab eyes + foaming mouth bubbles (GDD.md:153!) + MINIATURE REINS to Chef Charlie!
        head.location = (0.0, -0.26, 0.32)
        for sn, sx in (("L", -0.22), ("R", 0.22)):
            create_rubber_hose_tube(f"Crab_Stalk_{sn}", [(sx, 0.06, 0.0), (sx * 1.18, -0.06, 0.38)], radii=[0.040, 0.032], mat=mat_shell, outline=0.008, parent=head)
        eye_l = create_cartoon_eye("Charlie_EyeL", mat_sclera, mat_pupil, mat_shell, radius=0.102, lid_droop=0.0, loc=(-0.25, -0.08, 0.42), parent=head)
        eye_r = create_cartoon_eye("Charlie_EyeR", mat_sclera, mat_pupil, mat_shell, radius=0.102, lid_droop=0.0, loc=(0.25, -0.08, 0.42), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.25, -0.08, 0.42), (0.25, -0.08, 0.42), 0.102)
        # Miniature leather reins connecting crab eyestalks up to mouse chef (NOVEL.md:303, charlie-turnaround.jpeg!)
        reins = create_empty("Crab_Reins", parent=head)
        for sx in (-1.0, 1.0):
            create_rubber_hose_tube(f"Crab_Rein_{sx}", [(sx * 0.22, -0.04, 0.24), (sx * 0.14, 0.06, 0.34), (sx * 0.06, 0.18, 0.42)], radii=0.012, mat=mat_twine, outline=0.004, parent=reins)
        extra["reins"] = reins
        jaw.location = (0.0, -0.18, -0.14)
        create_sculpted_sphere("Crab_MouthDark", radius=0.16, scale=(1.35, 0.55, 0.52), mat=make_toon_material("Crab_MouthIn", "#280508"), subsurf=0, outline=0.006, loc=(0, -0.02, 0), parent=jaw, ink_target=False)
        for ti, tx in enumerate((-0.12, -0.06, 0.0, 0.06, 0.12)):
            create_sculpted_sphere(f"Crab_Tooth_{ti}", radius=0.026, scale=(0.85, 0.6, 1.25), mat=mat_teeth, outline=0.004, loc=(tx, -0.09, 0.02), parent=jaw, ink_target=False)
        for bi, (bx, bz, br) in enumerate(((-0.18, 0.03, 0.032), (0.19, 0.01, 0.028), (-0.15, -0.05, 0.022))):
            create_sculpted_sphere(f"Crab_MouthBubble_{bi}", radius=br, mat=mat_toque, subsurf=0, outline=0.004, loc=(bx, -0.11, bz), parent=jaw, ink_target=False)

        # PROMINENT tiny field mouse Chef Charlie with rectangular CHARLIE CHAPLIN TOOTHBRUSH MUSTACHE (NOVEL.md:301, GDD.md:159!)
        chef = create_empty("Charlie_MouseChef", loc=(0.0, -0.04, 0.56), parent=upper_chest)
        chef.scale = (1.22, 1.22, 1.22)
        create_loft_mesh("Chef_TuxBody", [(0.0, 0.12, 0.11, 0, 0), (0.16, 0.15, 0.13, 0, 0), (0.30, 0.11, 0.10, 0, 0)], segments=18, mat=mat_tux, subsurf=1, outline=0.008, parent=chef)
        create_sculpted_sphere("Chef_ShirtFront", radius=0.082, scale=(0.75, 0.45, 1.25), mat=mat_toque, subsurf=0, outline=0.0, loc=(0, -0.11, 0.19), parent=chef, ink_target=False)
        create_sculpted_sphere("Chef_BowTie", radius=0.036, scale=(1.45, 0.45, 0.75), mat=make_toon_material("Chef_RedBow", "#d6222c"), subsurf=0, outline=0.0, loc=(0, -0.14, 0.27), parent=chef, ink_target=False)
        create_sculpted_sphere("Chef_Head", radius=0.165, scale=(1.0, 1.15, 0.96), mat=mat_mouse, subsurf=1, outline=0.009, loc=(0, -0.02, 0.44), parent=chef)
        create_sculpted_sphere("Chef_Snout", radius=0.075, scale=(0.95, 1.35, 0.85), mat=mat_mouse, subsurf=1, outline=0.007, loc=(0, -0.18, 0.42), parent=chef)
        create_sculpted_sphere("Chef_Nose", radius=0.032, mat=mat_tux, subsurf=0, outline=0.0, loc=(0, -0.27, 0.44), parent=chef, ink_target=False)
        # Rectangular Charlie Chaplin toothbrush mustache (NO curled French handlebar or wooden spoon!)
        create_sculpted_sphere("Chef_ChaplinStache", radius=0.030, scale=(1.35, 0.48, 0.72), mat=mat_tux, subsurf=0, outline=0.0, loc=(0.0, -0.26, 0.39), parent=chef, ink_target=False)
        # Expressive frightened mouse eyes
        for ex in (-0.065, 0.065):
            create_sculpted_sphere(f"Chef_Eye_{ex}", radius=0.032, scale=(0.9, 0.6, 1.2), mat=mat_sclera, subsurf=0, outline=0.004, loc=(ex, -0.16, 0.49), parent=chef, ink_target=False)
            create_sculpted_sphere(f"Chef_Pupil_{ex}", radius=0.015, mat=mat_pupil, subsurf=0, outline=0.0, loc=(ex, -0.19, 0.49), parent=chef, ink_target=False)
        for ex in (-0.15, 0.15):
            create_sculpted_sphere(f"Chef_Ear_{ex}", radius=0.105, scale=(1.0, 0.35, 1.0), mat=mat_mouse, outline=0.008, loc=(ex, 0.02, 0.56), parent=chef)
            create_sculpted_sphere(f"Chef_EarIn_{ex}", radius=0.068, scale=(1.0, 0.35, 1.0), mat=mat_ear_in, outline=0.0, loc=(ex, -0.01, 0.56), parent=chef, ink_target=False)
        create_loft_mesh("Chef_ToqueBand", [(0.56, 0.12, 0.12, 0, 0), (0.72, 0.14, 0.14, 0, 0)], segments=18, mat=mat_toque, subsurf=0, outline=0.008, parent=chef)
        for tx, ty in ((-0.08, 0.0), (0.08, 0.0), (0.0, -0.07), (0.0, 0.07)):
            create_sculpted_sphere(f"Chef_ToquePuff_{tx}_{ty}", radius=0.11, mat=mat_toque, subsurf=1, outline=0.007, loc=(tx, ty, 0.78), parent=chef)
        extra["chef"] = chef
        # Separate world-space panicked flour-dusted mouse peeking clearly right of hearth with flat-lit flour face (ZERO Two-Face 50/50 split!) & bold rectangular Chaplin toothbrush mustache!
        mat_surv_flour = make_toon_material("Charlie_MouseFlour", "#f6f0e4", shadow_tint=(0.82, 0.80, 0.84), rim_tint=(1.0, 0.88, 0.70), rim_strength=0.28)
        chef_survivor = create_empty("Charlie_MouseSurvivor", loc=(3.28, 0.22, 0.06))
        create_loft_mesh("Surv_Body", [(0.0, 0.11, 0.10, 0, 0), (0.26, 0.11, 0.10, 0, 0)], segments=14, mat=mat_surv_flour, subsurf=1, outline=0.008, parent=chef_survivor)
        create_sculpted_sphere("Surv_Head", radius=0.155, scale=(1.0, 1.12, 0.96), mat=mat_surv_flour, subsurf=1, outline=0.008, loc=(0, -0.02, 0.40), parent=chef_survivor)
        create_sculpted_sphere("Surv_Nose", radius=0.024, mat=mat_tux, subsurf=0, outline=0.0, loc=(0, -0.205, 0.415), parent=chef_survivor, ink_target=False)
        # Crisp rectangular black Charlie Chaplin toothbrush mustache directly beneath nose (ZERO O-mouth look!)
        create_loft_mesh("Surv_ChaplinStache", [(-0.018, 0.044, 0.020, 0, 0), (0.018, 0.044, 0.020, 0, 0)], segments=4, mat=mat_tux, subsurf=0, outline=0.0, loc=(0, -0.212, 0.355), rot=(0, 0, 0.785), parent=chef_survivor, ink_target=False)
        for ex in (-0.062, 0.062):
            create_sculpted_sphere(f"Surv_Eye_{ex}", radius=0.034, mat=mat_sclera, subsurf=0, outline=0.004, loc=(ex, -0.15, 0.45), parent=chef_survivor, ink_target=False)
            create_sculpted_sphere(f"Surv_Pup_{ex}", radius=0.015, mat=mat_pupil, subsurf=0, outline=0.0, loc=(ex, -0.18, 0.45), parent=chef_survivor, ink_target=False)
            create_sculpted_sphere(f"Surv_Ear_{ex}", radius=0.105, scale=(1.0, 0.35, 1.0), mat=mat_mouse, outline=0.007, loc=(ex * 2.3, 0.02, 0.52), parent=chef_survivor)
            create_sculpted_sphere(f"Surv_EarIn_{ex}", radius=0.068, scale=(1.0, 0.35, 1.0), mat=mat_ear_in, outline=0.0, loc=(ex * 2.3, -0.01, 0.52), parent=chef_survivor, ink_target=False)
        create_loft_mesh("Surv_Toque", [(0.52, 0.11, 0.11, 0, 0), (0.68, 0.15, 0.15, 0, 0)], segments=14, mat=mat_surv_flour, subsurf=1, outline=0.008, parent=chef_survivor)
        chef_survivor.scale = (0.001, 0.001, 0.001)
        extra["chef_survivor"] = chef_survivor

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
        # Prominent curved sharp ivory-gold rooster LEG SPURS jutting unmistakably off both yellow shins (GDD.md:183!)
        mat_spur = make_toon_material("Desi_SpurIvory", "#fff2c6", rim_tint=rim_rgb, rim_strength=0.45)
        for sn, kn in (("L", knee_l), ("R", knee_r)):
            create_loft_mesh(
                f"Desi_Spur_{sn}",
                [(0.0, 0.038, 0.032, 0, 0), (0.11, 0.026, 0.022, 0, 0.025), (0.24, 0.008, 0.008, 0, 0.06)],
                segments=10, mat=mat_spur, subsurf=0, outline=0.0085, loc=(0.0, 0.03, -0.18), rot=(-1.18, 0, 0), parent=kn
            )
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

        # Articulated sweeping curved rooster tail plumes anchored to tail_root (folds FLAT onto tar roof when Desi dies — ZERO 90-deg vertical broom tail!)
        tail_root = create_empty("Desi_TailRoot", loc=(0.0, 0.24, 0.06), parent=torso)
        for ti in range(5):
            offset = (ti - 2.0) * 0.068
            create_rubber_hose_tube(
                f"Desi_TailPlume_{ti}",
                [(offset * 0.5, 0.01, 0.0), (offset * 1.2, 0.38, 0.10 - abs(ti - 2) * 0.04), (offset * 1.8, 0.72, -0.28 - abs(ti - 2) * 0.05)],
                radii=[0.038, 0.072, 0.014], mat=mat_tail, outline=0.0085, parent=tail_root
            )
        extra["tail_root"] = tail_root

        arm_l, forearm_l, wrist_l = _make_jointed_arm("Desi", "L", (-0.34, 0, 0.34), 0.30, 0.30, (0.095, 0.085, 0.075), mat_robe_plain, mat_robe_plain, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Desi", "R", (0.34, 0, 0.34), 0.30, 0.30, (0.095, 0.085, 0.075), mat_robe_plain, mat_robe_plain, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_loft_mesh(f"Desi_Cuff_{sn}", [(0.02, 0.084, 0.084, 0, 0), (0.09, 0.086, 0.086, 0, 0)], segments=16, mat=mat_gold, subsurf=0, outline=0.006, parent=wr)
            create_sculpted_sphere(f"Desi_Hand_{sn}", radius=0.088, scale=(0.95, 0.80, 1.2), mat=mat_plumage, loc=(0, 0, -0.05), parent=wr)

        # Sleek flat-lying emerald hackle collar + sculpted head + tall 4-lobe red comb + BOLD curled black beak mustache!
        head.location = (0.0, -0.02, 0.54)
        for hi in range(6):
            ha = (hi / 6.0) * math.tau
            create_loft_mesh(f"Desi_Hackle_{hi}", [(0, 0.036, 0.020, 0, 0), (0.12, 0.010, 0.010, 0, 0)], segments=8, mat=mat_plumage, loc=(math.cos(ha) * 0.13, math.sin(ha) * 0.11, -0.08), rot=(math.pi - 0.12, 0, ha), parent=head)
        create_loft_mesh("Desi_NeckHead", [(-0.10, 0.145, 0.145, 0, 0), (0.12, 0.16, 0.17, 0, -0.02), (0.29, 0.145, 0.155, 0, -0.02)], segments=22, mat=mat_plumage, subsurf=2, outline=0.009, parent=head)
        for ci, (cy, cz, cr) in enumerate([(-0.09, 0.40, 0.082), (0.02, 0.46, 0.092), (0.13, 0.43, 0.082), (0.22, 0.35, 0.070)]):
            create_sculpted_sphere(f"Desi_Comb_{ci}", radius=cr, scale=(0.45, 0.96, 1.35), mat=mat_comb, loc=(0, cy, cz), parent=head)
        create_sculpted_sphere("Desi_Wattle", radius=0.072, scale=(0.76, 0.72, 1.40), mat=mat_comb, loc=(0, -0.17, 0.02), parent=head)
        create_loft_mesh("Desi_UpperBeak", [(0, 0.080, 0.068, 0, 0), (0.28, 0.012, 0.012, 0, -0.035)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.18, 0, 0), loc=(0, -0.14, 0.18), parent=head)
        # BOLD curled black Latin-machismo mustache sweeping unmistakably across Desi's beak (GDD.md:197, desi-turnaround.jpeg!)
        for mx in (-1.0, 1.0):
            create_rubber_hose_tube(
                f"Desi_BeakStache_{mx}",
                [(mx * 0.03, -0.22, 0.165), (mx * 0.13, -0.25, 0.155), (mx * 0.23, -0.22, 0.175), (mx * 0.27, -0.19, 0.22)],
                radii=[0.022, 0.019, 0.013, 0.006], mat=mat_ink, outline=0.0, parent=head, ink_target=False
            )
        jaw.location = (0.0, -0.14, 0.13)
        create_loft_mesh("Desi_LowerBeak", [(0, 0.058, 0.046, 0, 0), (0.22, 0.010, 0.010, 0, 0.02)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.15, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Desi_EyeL", mat_sclera, mat_pupil, mat_plumage, radius=0.070, lid_droop=0.10, loc=(-0.10, -0.14, 0.23), parent=head)
        eye_r = create_cartoon_eye("Desi_EyeR", mat_sclera, mat_pupil, mat_plumage, radius=0.070, lid_droop=0.10, loc=(0.10, -0.14, 0.23), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.10, -0.14, 0.23), (0.10, -0.14, 0.23), 0.070)
        # Head-parented sharpened wire coat hanger oriented UPRIGHT BROADSIDE to camera when Desi lies face-down (classic triangular frame + hook protrude unmistakably from open yellow beak!)
        mat_h_steel = make_toon_material("Desi_BeakHangerSteel", "#dce4ec", metallic=0.88, cel_blend=0.58, spec_step=0.72, rim_tint=rim_rgb)
        beak_hanger = create_empty("Desi_BeakHanger", loc=(0.0, -0.34, 0.14), rot=(1.42, 0.20, 0.18), parent=head)
        create_rubber_hose_tube("BeakHanger_Tri", [(0.0, 0.0, 0.28), (-0.34, 0.0, 0.02), (0.34, 0.0, 0.02), (0.0, 0.0, 0.28)], radii=0.018, mat=mat_h_steel, outline=0.007, parent=beak_hanger, cap_round=False)
        create_rubber_hose_tube("BeakHanger_Hook", [(0.0, 0.0, 0.26), (0.0, 0.0, 0.44), (0.09, 0.0, 0.54), (0.16, 0.0, 0.49), (0.12, 0.0, 0.39)], radii=[0.020, 0.018, 0.016, 0.015, 0.008], mat=mat_h_steel, outline=0.007, parent=beak_hanger)
        beak_hanger.scale = (0.001, 0.001, 0.001)
        extra["beak_hanger"] = beak_hanger

    elif boss_id == "tippi":
        # Sleek midnight-violet cabaret raven — hourglass continuous corset, tilted MINI cabaret hat, stiletto boots,
        # silver opera-glove claws, beauty mark mole, raven tail feathers, & cleanly droopable wings!
        mat_plum = make_toon_material("Tippi_Plumage", "#463876", rim_tint=(1.0, 0.92, 0.98), rim_strength=1.05, shadow_tint=(0.30, 0.22, 0.44))
        mat_wing = make_toon_material("Tippi_Wing", "#32285a", rim_tint=(1.0, 0.90, 0.98), rim_strength=1.10, shadow_tint=(0.26, 0.18, 0.40))
        mat_corset = make_toon_material("Tippi_Corset", tex_path=_tex(tex_dir, "tippi_corset.png"), spec_step=0.0, rim_tint=(1.0, 0.88, 0.96), rim_strength=0.92, splatter_group="boss_blood")
        mat_boot = make_toon_material("Tippi_Boot", "#2c243c", spec_step=0.0, rim_tint=(1.0, 0.90, 0.96), rim_strength=0.92)
        mat_beak = make_toon_material("Tippi_Beak", "#f4c236", rim_tint=(1.0, 0.92, 0.55), rim_strength=0.42)
        mat_claw_silver = make_toon_material("Tippi_SilverClaw", "#e2eaf2", metallic=0.88, cel_blend=0.55, spec_step=0.78)

        hip_l, knee_l, foot_l = _make_jointed_leg("Tippi", "L", (-0.13, 0, 0.04), 0.40, 0.42, (0.102, 0.068, 0.040), mat_boot, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Tippi", "R", (0.13, 0, 0.04), 0.40, 0.42, (0.102, 0.068, 0.040), mat_boot, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Tippi_BootToe_{sn}", radius=0.068, scale=(0.72, 1.90, 0.46), mat=mat_boot, loc=(0, -0.09, -0.01), parent=ft)
            create_loft_mesh(f"Tippi_Stiletto_{sn}", [(0.0, 0.012, 0.012, 0, 0), (0.11, 0.024, 0.024, 0, 0)], segments=8, mat=mat_boot, subsurf=0, loc=(0, 0.045, -0.08), parent=ft)

        # ONE CONTINUOUS dramatically cinched hourglass cabaret corset + layered raven tail feathers!
        create_loft_mesh(
            "Tippi_HourglassCorset",
            [
                (-0.14, 0.30, 0.24, 0, 0),
                (0.06, 0.27, 0.22, 0, 0),
                (0.28, 0.132, 0.118, 0, 0),
                (0.46, 0.22, 0.18, 0, -0.02),
                (0.64, 0.31, 0.25, 0, -0.05),
                (0.80, 0.20, 0.16, 0, 0),
            ],
            segments=28, mat=mat_corset, subsurf=2, outline=0.009, parent=torso
        )
        for ti in range(5):
            tx = (ti - 2.0) * 0.06
            create_rubber_hose_tube(f"Tippi_Tail_{ti}", [(tx * 0.5, 0.20, 0.04), (tx * 1.4, 0.46, -0.18), (tx * 2.0, 0.62, -0.44)], radii=[0.038, 0.048, 0.012], mat=mat_wing, outline=0.006, parent=torso)

        # Long opera-gloved arms with pointed SILVER METAL CLAW TIPS (GDD.md:220, tippi-turnaround.jpeg!)
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Tippi", "L", (-0.24, -0.02, 0.34), 0.30, 0.30, (0.054, 0.046, 0.038), mat_plum, mat_boot, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Tippi", "R", (0.24, -0.02, 0.34), 0.30, 0.30, (0.054, 0.046, 0.038), mat_plum, mat_boot, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            for ci, cx in enumerate((-0.03, 0.0, 0.03)):
                create_loft_mesh(f"Tippi_Claw_{sn}_{ci}", [(0, 0.010, 0.010, 0, 0), (0.08, 0.003, 0.003, 0, 0)], segments=6, mat=mat_claw_silver, subsurf=0, outline=0.003, loc=(cx, -0.02, -0.04), rot=(math.pi, 0, 0), parent=wr)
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

        # Connected raven neck + crests + MINI top hat + beauty mark mole below left eye (GDD.md:229!)
        head.location = (0.0, -0.02, 0.54)
        create_loft_mesh("Tippi_Neck", [(-0.18, 0.095, 0.095, 0, 0), (0.02, 0.085, 0.085, 0, 0)], segments=16, mat=mat_plum, subsurf=1, outline=0.008, parent=head)
        create_sculpted_sphere("Tippi_Skull", radius=0.19, scale=(0.96, 1.08, 1.12), mat=mat_plum, subsurf=2, outline=0.0095, loc=(0, 0, 0.14), parent=head)
        for sx in (-0.14, 0.14):
            create_loft_mesh(f"Tippi_Crest_{sx}", [(0, 0.052, 0.036, 0, 0), (0.22, 0.008, 0.008, 0, 0)], segments=10, mat=mat_plum, loc=(sx, 0.06, 0.25), rot=(-0.25, sx * 1.4, 0), parent=head)
        top_hat = create_loft_mesh("Tippi_TopHat", [(0, 0.105, 0.105, 0, 0), (0.022, 0.062, 0.062, 0, 0), (0.125, 0.072, 0.072, 0, 0)], segments=20, mat=mat_boot, loc=(0.08, -0.01, 0.31), rot=(-0.08, 0.36, 0.0), parent=head)
        extra["top_hat"] = top_hat
        top_hat_floor = create_loft_mesh("Tippi_TopHatFloor", [(0, 0.105, 0.105, 0, 0), (0.022, 0.062, 0.062, 0, 0), (0.125, 0.072, 0.072, 0, 0)], segments=20, mat=mat_boot, loc=(1.95, 0.15, 0.06), rot=(1.62, 0.35, 0.45))
        top_hat_floor.scale = (0.001, 0.001, 0.001)
        extra["top_hat_floor"] = top_hat_floor
        create_loft_mesh("Tippi_UpperBeak", [(0, 0.070, 0.060, 0, 0), (0.26, 0.010, 0.010, 0, -0.025)], segments=14, mat=mat_beak, rot=(math.pi / 2 + 0.08, 0, 0), loc=(0, -0.16, 0.15), parent=head)
        jaw.location = (0.0, -0.15, 0.11)
        create_loft_mesh("Tippi_LowerBeak", [(0, 0.048, 0.038, 0, 0), (0.18, 0.008, 0.008, 0, 0.01)], segments=12, mat=mat_beak, rot=(math.pi / 2 - 0.06, 0, 0), parent=jaw)
        eye_l = create_cartoon_eye("Tippi_EyeL", mat_yellow_eye, mat_pupil, mat_plum, radius=0.068, lid_droop=0.22, slit_pupil=True, loc=(-0.095, -0.16, 0.20), parent=head)
        eye_r = create_cartoon_eye("Tippi_EyeR", mat_yellow_eye, mat_pupil, mat_plum, radius=0.068, lid_droop=0.22, slit_pupil=True, loc=(0.095, -0.16, 0.20), parent=head)
        create_sculpted_sphere("Tippi_BeautyMole", radius=0.012, mat=mat_ink, subsurf=0, outline=0.0, loc=(-0.135, -0.17, 0.13), parent=head, ink_target=False)
        for sx in (-1.0, 1.0):
            create_rubber_hose_tube(f"Tippi_Lash_{sx}", [(sx * 0.12, -0.19, 0.22), (sx * 0.18, -0.17, 0.25)], radii=[0.012, 0.004], mat=mat_ink, outline=0.0, parent=head, ink_target=False)
        extra["x_eyes"] = _add_x_eyes((-0.095, -0.16, 0.20), (0.095, -0.16, 0.20), 0.068)
        impale_collar = create_empty("Tippi_ImpaleWound", loc=(0.0, -0.21, 0.56), parent=torso)
        create_sculpted_sphere("Tippi_WoundCore", radius=0.062, scale=(1.1, 0.18, 1.15), mat=make_blood_material("Tippi_DarkBlood", dark=True), subsurf=0, outline=0.004, parent=impale_collar, ink_target=False)
        for di, (dx, dz, dh) in enumerate(((-0.025, -0.09, 0.11), (0.022, -0.12, 0.14))):
            create_sculpted_sphere(f"Tippi_WoundDrip_{di}", radius=0.018, scale=(0.8, 0.25, dh / 0.018), mat=mat_blood, subsurf=0, outline=0.0, loc=(dx, -0.01, dz), parent=impale_collar, ink_target=False)
        impale_collar.scale = (0.001, 0.001, 0.001)
        extra["impale_collar"] = impale_collar

    elif boss_id == "bessie":
        # Strong warm-white/champagne rim separating sleek black cat + purple dress cleanly from plum ballroom floor!
        mat_cat = make_toon_material("Bessie_Fur", "#2e2840", rim_tint=(1.0, 0.96, 0.86), rim_strength=1.52, shadow_tint=(0.28, 0.22, 0.40))
        mat_ear_in = make_toon_material("Bessie_EarIn", "#6e568c")
        mat_dress_top = make_toon_material("Bessie_DressTopMat", tex_path=_tex(tex_dir, "bessie_dress.png"), spec_step=0.0, rim_tint=(1.0, 0.90, 0.80), rim_strength=0.90, splatter_group="boss_blood")
        mat_dress_skirt = make_toon_material("Bessie_DressSkirtMat", tex_path=_tex(tex_dir, "bessie_dress_plain.png"), spec_step=0.0, rim_tint=(1.0, 0.90, 0.80), rim_strength=0.90, splatter_group="boss_blood")
        mat_boot = make_toon_material("Bessie_Boot", "#602886", spec_step=0.0, rim_tint=(1.0, 0.90, 0.80), rim_strength=0.78)
        mat_hp = make_toon_material("Bessie_Headphones", "#cfd6e0", metallic=0.80, cel_blend=0.62, spec_step=0.65)

        hip_l, knee_l, foot_l = _make_jointed_leg("Bessie", "L", (-0.13, 0, 0.04), 0.38, 0.38, (0.076, 0.064, 0.068), mat_cat, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Bessie", "R", (0.13, 0, 0.04), 0.38, 0.38, (0.076, 0.064, 0.068), mat_cat, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_loft_mesh(f"Bessie_BootCuff_{sn}", [(-0.04, 0.088, 0.125, 0, -0.03), (0.08, 0.080, 0.090, 0, -0.01), (0.20, 0.076, 0.076, 0, 0)], segments=18, mat=mat_boot, subsurf=1, outline=0.008, parent=ft)

        create_loft_mesh("Bessie_DressSkirt", [(-0.22, 0.36, 0.28, 0, 0), (0.04, 0.25, 0.20, 0, 0), (0.42, 0.195, 0.165, 0, 0)], segments=26, mat=mat_dress_skirt, subsurf=2, outline=0.009, parent=torso)
        create_loft_mesh("Bessie_DressTop", [(-0.10, 0.198, 0.168, 0, 0), (0.16, 0.27, 0.22, 0, -0.02), (0.40, 0.18, 0.15, 0, 0)], segments=26, mat=mat_dress_top, subsurf=2, outline=0.009, parent=upper_chest)
        create_rubber_hose_tube("Bessie_Tail", [(0, 0.18, -0.02), (0.20, 0.48, 0.14), (0.36, 0.56, 0.46), (0.20, 0.48, 0.62)], radii=[0.040, 0.038, 0.035, 0.026], mat=mat_cat, outline=0.0085, parent=torso)

        arm_l, forearm_l, wrist_l = _make_jointed_arm("Bessie", "L", (-0.25, 0, 0.34), 0.30, 0.30, (0.052, 0.045, 0.038), mat_cat, mat_cat, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Bessie", "R", (0.25, 0, 0.34), 0.30, 0.30, (0.052, 0.045, 0.038), mat_cat, mat_cat, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Bessie_Paw_{sn}", radius=0.062, scale=(0.95, 0.72, 1.25), mat=mat_cat, loc=(0, 0, -0.04), parent=wr)

        head.location = (0.0, -0.02, 0.52)
        create_loft_mesh("Bessie_Neck", [(-0.18, 0.095, 0.090, 0, 0), (0.02, 0.075, 0.075, 0, 0)], segments=18, mat=mat_cat, subsurf=1, outline=0.008, parent=head)
        create_sculpted_sphere("Bessie_Skull", radius=0.225, scale=(1.18, 0.96, 0.94), mat=mat_cat, subsurf=2, outline=0.0095, loc=(0, 0, 0.14), parent=head)
        for sn, sx in (("L", -0.18), ("R", 0.18)):
            create_loft_mesh(f"Bessie_Ear_{sn}", [(0, 0.095, 0.062, 0, 0), (0.28, 0.012, 0.012, 0, 0)], segments=14, mat=mat_cat, loc=(sx, 0.0, 0.26), rot=(0, sx * 0.75, 0), parent=head)
            create_loft_mesh(f"Bessie_EarIn_{sn}", [(0.02, 0.055, 0.032, 0, 0), (0.22, 0.008, 0.008, 0, 0)], segments=10, mat=mat_ear_in, outline=0.0, loc=(sx, -0.025, 0.27), rot=(0, sx * 0.75, 0), parent=head, ink_target=False)
            for wz in (0.08, 0.12):
                create_rubber_hose_tube(f"Bessie_Whisker_{sn}_{wz}", [(sx * 0.9, -0.18, wz), (sx * 1.95, -0.14, wz + (wz - 0.10) * 1.2)], radii=0.007, mat=mat_ink, outline=0.0, parent=head, ink_target=False)
        hp_root = create_empty("Bessie_HeadphonesRoot", parent=head)
        create_rubber_hose_tube("Bessie_HPBand", [(-0.27, 0, 0.16), (-0.19, 0, 0.40), (0.0, 0, 0.46), (0.19, 0, 0.40), (0.27, 0, 0.16)], radii=0.030, mat=mat_hp, outline=0.007, parent=hp_root)
        for hx in (-0.27, 0.27):
            create_sculpted_sphere(f"Bessie_HPEar_{hx}", radius=0.10, scale=(0.48, 1.05, 1.15), mat=mat_hp, loc=(hx, 0, 0.15), parent=hp_root)
        extra["headphones"] = hp_root
        # Detached headphones thrown onto the floor during crash (so they NEVER confuse with the vinyl LP!)
        hp_floor = create_empty("Bessie_HeadphonesFloor", loc=(1.10, 2.20, -5.0))
        create_rubber_hose_tube("Bessie_HPBandF", [(-0.26, 0, 0.14), (-0.18, 0, 0.36), (0.0, 0, 0.42), (0.18, 0, 0.36), (0.26, 0, 0.14)], radii=0.028, mat=mat_hp, outline=0.007, parent=hp_floor)
        for hx in (-0.26, 0.26):
            create_sculpted_sphere(f"Bessie_HPEarF_{hx}", radius=0.095, scale=(0.48, 1.05, 1.15), mat=mat_hp, loc=(hx, 0, 0.14), parent=hp_floor)
        hp_floor.scale = (0.001, 0.001, 0.001)
        extra["headphones_floor"] = hp_floor
        create_sculpted_sphere("Bessie_Nose", radius=0.028, scale=(1.2, 0.8, 0.8), mat=make_toon_material("Bessie_PinkNose", "#f084a4"), outline=0.004, loc=(0, -0.22, 0.11), parent=head, ink_target=False)
        jaw.location = (0.0, -0.16, 0.03)
        create_sculpted_sphere("Bessie_Mouth", radius=0.055, scale=(1.25, 0.65, 0.55), mat=make_toon_material("Bessie_Lips", "#c84868"), loc=(0, -0.05, 0), parent=jaw)
        # NOVEL.md:979-986 ("THE CHELSEA SMILE"): Contoured crimson ear-to-ear cheek slash hugging Bessie's cat face silhouette cleanly (ZERO protruding oversized red clown plate!)
        mat_chelsea_red = make_emissive_material("Bessie_ChelseaRed", "#dc1626", strength=1.35)
        chelsea = create_empty("Bessie_ChelseaSmile", loc=(0.0, -0.19, 0.062), parent=head)
        create_rubber_hose_tube(
            "Bessie_ChelseaGash",
            [(-0.21, 0.09, 0.055), (-0.12, -0.015, 0.008), (0.0, -0.04, -0.018), (0.12, -0.015, 0.008), (0.21, 0.09, 0.055)],
            radii=[0.014, 0.026, 0.034, 0.026, 0.014], mat=mat_chelsea_red, outline=0.007, parent=chelsea
        )
        for ti, tx in enumerate((-0.11, -0.055, 0.0, 0.055, 0.11)):
            create_sculpted_sphere(f"Bessie_ChelseaTooth_{ti}", radius=0.016, scale=(0.85, 0.50, 1.20), mat=mat_teeth, subsurf=0, outline=0.0035, loc=(tx, -0.062 + abs(tx)*0.24, 0.004), parent=chelsea, ink_target=False)
        chelsea.scale = (0.001, 0.001, 0.001)
        extra["chelsea_smile"] = chelsea
        eye_l = create_cartoon_eye("Bessie_EyeL", mat_yellow_eye, mat_pupil, mat_cat, radius=0.086, lid_droop=0.18, slit_pupil=True, loc=(-0.10, -0.19, 0.17), parent=head)
        eye_r = create_cartoon_eye("Bessie_EyeR", mat_yellow_eye, mat_pupil, mat_cat, radius=0.086, lid_droop=0.18, slit_pupil=True, loc=(0.10, -0.19, 0.17), parent=head)
        for sx in (-1.0, 1.0):
            create_rubber_hose_tube(f"Bessie_Lash_{sx}", [(sx * 0.14, -0.22, 0.20), (sx * 0.21, -0.20, 0.24)], radii=[0.013, 0.004], mat=mat_ink, outline=0.0, parent=head, ink_target=False)
        extra["x_eyes"] = _add_x_eyes((-0.10, -0.19, 0.17), (0.10, -0.19, 0.17), 0.086)

    elif boss_id == "harry":
        # NOVEL.md:1067,1129-1156 + GDD.md:289-299: Spotted bulldog with FACIAL SCAR, POINTED GOLD TEETH,
        # + 4 HORIZONTAL DELI-MEAT / POKER-CHIP SLICE DISCS & GLOWING SLICE LINES for "THE HOOK" winch-cable delayed split!
        mat_fur = make_toon_material("Harry_Fur", tex_path=_tex(tex_dir, "harry_fur.png"), rim_tint=(1.0, 0.74, 0.34), rim_strength=0.58)
        mat_jowl = make_toon_material("Harry_Jowl", "#eed8b0", rim_tint=(1.0, 0.74, 0.34), rim_strength=0.40)
        mat_cov = make_toon_material("Harry_Coveralls", tex_path=_tex(tex_dir, "harry_coveralls.png"), rim_tint=(1.0, 0.74, 0.34), rim_strength=0.72, splatter_group="boss_blood")
        mat_cov_plain = make_toon_material("Harry_CovPlain", tex_path=_tex(tex_dir, "harry_coveralls_plain.png"), rim_tint=(1.0, 0.74, 0.34), rim_strength=0.72, splatter_group="boss_blood")
        mat_cap = make_toon_material("Harry_Cap", "#92262e", rim_tint=(1.0, 0.74, 0.34), rim_strength=0.46)
        mat_stache = make_toon_material("Harry_Stache", "#1a161c", rim_tint=(0.90, 0.76, 0.54), rim_strength=0.44)
        mat_leather = make_toon_material("Harry_Leather", "#684226", rim_tint=rim_rgb)
        mat_wrench = make_toon_material("Harry_Wrench", "#cfd8e2", metallic=0.82, cel_blend=0.60, spec_step=0.65)
        mat_gold_tooth = make_toon_material("Harry_GoldTooth", "#ffd838", metallic=0.86, cel_blend=0.48, spec_step=0.92, emission_strength=0.38)
        mat_slice_meat = make_toon_material("Harry_SliceMeat", tex_path=_tex(tex_dir, "harry_slice_meat.png"), rim_tint=(1.0, 0.65, 0.30), rim_strength=0.42)
        mat_chip_red = make_toon_material("Harry_ChipRedRim", "#b81826", rim_tint=(1.0, 0.72, 0.35), rim_strength=0.48)
        mat_scar = make_toon_material("Harry_ScarMat", "#8a1822", rim_strength=0.10)

        hip_l, knee_l, foot_l = _make_jointed_leg("Harry", "L", (-0.23, 0, 0.04), 0.36, 0.36, (0.165, 0.145, 0.13), mat_cov_plain, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Harry", "R", (0.23, 0, 0.04), 0.36, 0.36, (0.165, 0.145, 0.13), mat_cov_plain, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Harry_Boot_{sn}", radius=0.14, scale=(1.08, 1.50, 0.70), mat=mat_stache, loc=(0, -0.09, -0.02), parent=ft)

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
        for px in (-0.48, 0.48):
            create_sculpted_sphere(f"Harry_Pouch_{px}", radius=0.13, scale=(0.82, 0.95, 1.25), mat=mat_leather, loc=(px, -0.18, 0.14), parent=torso)
            create_loft_mesh(f"Harry_BeltWrench_{px}", [(0, 0.024, 0.016, 0, 0), (0.24, 0.036, 0.016, 0, 0)], segments=10, mat=mat_wrench, subsurf=0, outline=0.006, loc=(px, -0.20, 0.24), rot=(0, px * 0.4, 0), parent=torso)

        arm_l, forearm_l, wrist_l = _make_jointed_arm("Harry", "L", (-0.54, 0, 0.32), 0.34, 0.34, (0.145, 0.13, 0.115), mat_cov_plain, mat_fur, upper_chest, outline=0.0095)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Harry", "R", (0.54, 0, 0.32), 0.34, 0.34, (0.145, 0.13, 0.115), mat_cov_plain, mat_fur, upper_chest, outline=0.0095)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Harry_Fist_{sn}", radius=0.13, scale=(1.05, 0.95, 1.15), mat=mat_fur, loc=(0, 0, -0.06), parent=wr)

        head.location = (0.0, -0.04, 0.56)
        create_sculpted_sphere("Harry_Skull", radius=0.29, scale=(1.18, 1.06, 0.96), mat=mat_fur, subsurf=2, outline=0.010, loc=(0, 0, 0.12), parent=head)
        create_sculpted_sphere("Harry_SnoutBridge", radius=0.115, scale=(1.15, 1.15, 0.72), mat=mat_fur, subsurf=1, outline=0.007, loc=(0, -0.26, 0.12), parent=head)
        create_sculpted_sphere("Harry_Nose", radius=0.068, scale=(1.25, 0.85, 0.72), mat=mat_stache, subsurf=1, outline=0.006, loc=(0, -0.37, 0.12), parent=head)
        # Sleek facial SCAR recessed cleanly on Harry's right cheek/jowl BELOW the eye (NEVER crossing/piercing his left X-eye!)
        create_rubber_hose_tube(
            "Harry_FaceScar",
            [(0.11, -0.32, 0.13), (0.17, -0.29, 0.07), (0.21, -0.25, 0.02)],
            radii=[0.009, 0.012, 0.007], mat=mat_scar, outline=0.004, parent=head
        )
        for st_i, (sx_s, sy_s, sz_s) in enumerate(((0.13, -0.315, 0.11), (0.17, -0.295, 0.07), (0.20, -0.265, 0.04))):
            create_sculpted_sphere(f"Harry_ScarStitch_{st_i}", radius=0.008, scale=(2.2, 0.45, 0.55), mat=mat_ink, subsurf=0, outline=0.0, loc=(sx_s, sy_s, sz_s), rot=(0, -0.55, 0), parent=head, ink_target=False)
        for sx in (-0.11, 0.11):
            create_sculpted_sphere(f"Harry_Brow_{sx}", radius=0.032, scale=(2.8, 0.85, 0.85), mat=mat_stache, subsurf=0, outline=0.0, loc=(sx, -0.29, 0.28), rot=(0, -sx * 2.2, 0), parent=head, ink_target=False)
        for sx in (-0.28, 0.28):
            create_loft_mesh(f"Harry_Ear_{sx}", [(-0.18, 0.062, 0.036, 0, 0), (0.0, 0.088, 0.052, 0, 0)], segments=12, mat=mat_fur, subsurf=1, loc=(sx, -0.02, 0.24), rot=(0.15, sx * 0.8, 0), parent=head)
        for sx in (-0.145, 0.145):
            create_sculpted_sphere(f"Harry_Jowl_{sx}", radius=0.132, scale=(1.02, 1.04, 1.14), mat=make_toon_material("Harry_WarmJowl", "#dcae76", rim_tint=rim_rgb, rim_strength=0.32), loc=(sx, -0.24, 0.01), parent=head)
            create_rubber_hose_tube(
                f"Harry_Stache_{sx}",
                [(0, -0.34, 0.08), (sx * 1.55, -0.35, 0.04), (sx * 2.65, -0.26, 0.08), (sx * 2.90, -0.22, 0.20)],
                radii=[0.046, 0.056, 0.038, 0.015], mat=mat_stache, outline=0.008, parent=head
            )
        cap_root = create_empty("Harry_CapRoot", loc=(0, 0.02, 0.30), parent=head)
        create_sculpted_sphere("Harry_CapDome", radius=0.22, scale=(1.08, 1.10, 0.72), mat=mat_cap, loc=(0, 0, 0), parent=cap_root)
        create_sculpted_sphere("Harry_CapBrim", radius=0.20, scale=(1.08, 1.32, 0.16), mat=mat_cap, loc=(0, 0.24, -0.05), parent=cap_root)
        extra["cap"] = cap_root
        cap_floor = create_empty("Harry_CapFloor", loc=(1.98, -0.18, 0.10), rot=(2.85, 0.25, 0.40))
        create_sculpted_sphere("Harry_CapFloorDome", radius=0.22, scale=(1.08, 1.10, 0.72), mat=mat_cap, loc=(0, 0, 0), parent=cap_floor)
        create_sculpted_sphere("Harry_CapFloorBrim", radius=0.20, scale=(1.08, 1.32, 0.16), mat=mat_cap, loc=(0, 0.24, -0.05), parent=cap_floor)
        cap_floor.scale = (0.001, 0.001, 0.001)
        extra["cap_floor"] = cap_floor
        jaw.location = (0.0, -0.21, -0.02)
        create_sculpted_sphere("Harry_Underbite", radius=0.140, scale=(1.18, 0.98, 0.56), mat=mat_jowl, loc=(0, -0.08, -0.04), parent=jaw)
        # PROMINENT UPWARD-CURVED BULLDOG UNDERBITE GOLD TEETH (pointing UP from lower jaw, ZERO walrus fangs!)
        for tx in (-0.105, -0.036, 0.036, 0.105):
            h_tooth = 0.115 if abs(tx) > 0.06 else 0.072
            create_loft_mesh(f"Harry_GoldTusk_{tx}", [(0, 0.028, 0.028, 0, 0), (h_tooth, 0.006, 0.006, 0, 0)], segments=10, mat=mat_gold_tooth, outline=0.005, loc=(tx, -0.185, -0.01), parent=jaw)
        eye_l = create_cartoon_eye("Harry_EyeL", mat_sclera, mat_pupil, mat_fur, radius=0.075, lid_droop=0.18, loc=(-0.105, -0.26, 0.21), parent=head)
        eye_r = create_cartoon_eye("Harry_EyeR", mat_sclera, mat_pupil, mat_fur, radius=0.075, lid_droop=0.18, loc=(0.105, -0.26, 0.21), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.105, -0.26, 0.21), (0.105, -0.26, 0.21), 0.075)
        hook_wound = create_empty("Harry_HookWound", loc=(0.0, -0.43, 0.70), parent=torso)
        create_sculpted_sphere("Harry_WoundCore", radius=0.068, scale=(1.2, 0.16, 1.0), mat=make_blood_material("Harry_DarkBlood", dark=True), subsurf=0, outline=0.004, parent=hook_wound, ink_target=False)
        hook_wound.scale = (0.001, 0.001, 0.001)
        extra["hook_wound"] = hook_wound

        # BLOODY CURVED FORGED-STEEL TOW-HOOK TIP BURSTING OUT HARRY'S BACK/SPINE (for Reverse-Angle Shot 4A-Rev!)
        back_exit_hook = create_empty("Harry_BackExitHook", loc=(0.0, 0.36, 0.66), parent=torso)
        create_rubber_hose_tube(
            "Harry_BackHookTip",
            [(0.0, -0.08, 0.0), (0.0, 0.24, 0.04), (0.04, 0.44, 0.22), (0.02, 0.40, 0.42), (-0.02, 0.28, 0.46)],
            radii=[0.062, 0.056, 0.044, 0.028, 0.010], mat=mat_wrench, outline=0.010, parent=back_exit_hook
        )
        create_rubber_hose_tube(
            "Harry_BackHookBlood",
            [(0.0, 0.22, 0.04), (0.04, 0.44, 0.22), (0.02, 0.41, 0.40)],
            radii=[0.048, 0.038, 0.016], mat=mat_blood, outline=0.007, parent=back_exit_hook
        )
        create_sculpted_sphere("Harry_BackExitWound", radius=0.14, scale=(1.15, 0.25, 1.15), mat=mat_blood, subsurf=0, outline=0.008, loc=(0.0, 0.04, 0.0), parent=back_exit_hook)
        back_exit_hook.scale = (0.001, 0.001, 0.001)
        extra["back_exit_hook"] = back_exit_hook

        # Sleek razor-thin 1930s comic HORIZONTAL SLICE FLASHES hugging Harry's silhouette width (ZERO rigid thick laser grid!)
        slice_lines = create_empty("Harry_SliceLines", loc=(1.28, -0.38, 0.95))
        mat_sline = make_emissive_material("Mat_SliceLineFlash", "#fffbe0", strength=4.8)
        for si in range(10):
            sz = -0.36 + si * 0.115
            create_sculpted_sphere(f"Harry_SliceLine_{si}", radius=0.012, scale=(18.0, 0.3, 0.32), mat=mat_sline, subsurf=0, outline=0.0, loc=(0, 0, sz), rot=(0, (si - 4.5) * 0.025, 0), parent=slice_lines, ink_target=False)
        slice_lines.scale = (0.001, 0.001, 0.001)
        extra["slice_lines"] = slice_lines

        # 10 THIN, EVEN BLOODY POKER-CHIP DISCS + X-EYED HEAD TOP CHIP (NOVEL.md:1155, R4B panel 11/11!)
        # Each chip is dh=0.068m thin with vivid crimson rim, meat/spine cross-section & alternating overalls/belt band!
        slice_discs = []
        for ci in range(10):
            dname = f"Harry_Chip_{ci:02d}"
            drad = 0.46 + (0.04 if 4 <= ci <= 7 else 0.0)
            dh = 0.068
            dmat = mat_leather if ci in (3, 4) else (mat_cov if ci == 7 else mat_cov_plain)
            d_root = create_empty(dname, loc=(1.35, 0.10, -5.0))
            # Thin outer overalls/belt cylinder + bold crimson meat edge stripes so EVERY stacked chip reads thin & bloody!
            create_loft_mesh(f"{dname}_Band", [(0.0, drad, drad * 0.88, 0, 0), (dh * 0.58, drad, drad * 0.88, 0, 0)], segments=24, mat=dmat, cap_top=False, subsurf=0, outline=0.008, parent=d_root)
            create_loft_mesh(f"{dname}_RedRim", [(dh * 0.55, drad * 0.99, drad * 0.87, 0, 0), (dh, drad * 0.98, drad * 0.86, 0, 0)], segments=24, mat=mat_chip_red, cap_top=False, subsurf=0, outline=0.007, parent=d_root)
            # Crisp red-meat + prominent central white spine vertebra ring + marrow dot cross-section!
            create_sculpted_sphere(f"{dname}_MeatTop", radius=drad * 0.96, scale=(1.0, 0.88, 0.032), mat=mat_slice_meat, subsurf=0, outline=0.006, loc=(0, 0, dh), parent=d_root)
            create_sculpted_sphere(f"{dname}_SpineBone", radius=0.145, scale=(1.08, 0.96, 0.18), mat=mat_bone, subsurf=0, outline=0.007, loc=(0, 0.04, dh + 0.010), parent=d_root)
            create_sculpted_sphere(f"{dname}_Marrow", radius=0.050, scale=(1.0, 0.95, 0.24), mat=mat_chip_red, subsurf=0, outline=0.0, loc=(0, 0.04, dh + 0.018), parent=d_root, ink_target=False)
            # Iconic white/red "HARRY" chest patch strip on Chip #6 & brass belt buckle on Chip #4!
            if ci == 6:
                create_sculpted_sphere(f"{dname}_Patch", radius=0.11, scale=(1.25, 0.18, 0.34), mat=mat_sclera, subsurf=0, outline=0.005, loc=(0.14, -drad * 0.88, dh * 0.42), parent=d_root)
            elif ci == 4:
                create_sculpted_sphere(f"{dname}_Buckle", radius=0.075, scale=(1.15, 0.22, 0.44), mat=mat_gold_tooth, subsurf=0, outline=0.005, loc=(0.0, -drad * 0.89, dh * 0.42), parent=d_root)
            d_root.scale = (0.001, 0.001, 0.001)
            slice_discs.append(d_root)
        # Chip #10 (top): Harry's severed X-eyed bulldog head disc (bold cheek scar, upward pointed GOLD bulldog underbite tusks, lolling tongue!)
        head_disc = create_empty("Harry_DiscHead", loc=(1.35, 0.10, -5.0))
        create_sculpted_sphere("HDisc_NeckMeat", radius=0.30, scale=(1.0, 0.9, 0.14), mat=mat_slice_meat, subsurf=0, outline=0.008, loc=(0, 0, 0.02), parent=head_disc)
        create_sculpted_sphere("HDisc_Skull", radius=0.28, scale=(1.18, 1.06, 0.96), mat=mat_fur, subsurf=2, outline=0.010, loc=(0, 0, 0.25), parent=head_disc)
        create_sculpted_sphere("HDisc_Nose", radius=0.066, scale=(1.25, 0.85, 0.72), mat=mat_stache, subsurf=1, outline=0.006, loc=(0, -0.35, 0.25), parent=head_disc)
        # Bold crimson stitched facial scar clearly proud on Harry's right cheek below X-eye (100% readable in finale!)
        create_rubber_hose_tube("HDisc_Scar", [(0.11, -0.34, 0.28), (0.19, -0.31, 0.21), (0.24, -0.26, 0.15)], radii=[0.013, 0.017, 0.010], mat=mat_scar, outline=0.005, parent=head_disc)
        for st_i, (sx_s, sy_s, sz_s) in enumerate(((0.13, -0.345, 0.26), (0.18, -0.320, 0.21), (0.22, -0.280, 0.17))):
            create_sculpted_sphere(f"HDisc_ScarStitch_{st_i}", radius=0.011, scale=(2.3, 0.50, 0.60), mat=mat_ink, subsurf=0, outline=0.0, loc=(sx_s, sy_s, sz_s), rot=(0, -0.55, 0), parent=head_disc, ink_target=False)
        for sx in (-0.145, 0.145):
            create_sculpted_sphere(f"HDisc_Jowl_{sx}", radius=0.128, scale=(1.02, 1.04, 1.12), mat=mat_jowl, loc=(sx, -0.23, 0.14), parent=head_disc)
            create_rubber_hose_tube(f"HDisc_Stache_{sx}", [(0, -0.33, 0.21), (sx * 1.55, -0.34, 0.16), (sx * 2.55, -0.25, 0.14), (sx * 2.80, -0.22, 0.23)], radii=[0.045, 0.054, 0.036, 0.014], mat=mat_stache, outline=0.008, parent=head_disc)
            create_sculpted_sphere(f"HDisc_Eye_{sx}", radius=0.078, scale=(0.90, 0.65, 1.20), mat=mat_sclera, subsurf=1, outline=0.008, loc=(sx * 0.72, -0.25, 0.34), parent=head_disc)
            for ri, rot_y in enumerate((0.78, -0.78)):
                create_sculpted_sphere(f"HDisc_X_{sx}_{ri}", radius=0.024, scale=(1.05, 0.55, 4.9), mat=mat_ink, subsurf=0, outline=0.0, loc=(sx * 0.72, -0.34, 0.34), rot=(0.0, rot_y, 0.0), parent=head_disc, ink_target=False)
        # Lolling red tongue + prominent UPWARD-CURVED bulldog underbite GOLD tusks proud in front of lower jaw!
        create_sculpted_sphere("HDisc_Tongue", radius=0.052, scale=(1.0, 1.45, 0.36), mat=make_toon_material("Harry_Tongue", "#cf3848"), subsurf=1, outline=0.006, loc=(0.05, -0.32, 0.08), rot=(0.25, 0, -0.25), parent=head_disc)
        for tx in (-0.115, -0.042, 0.042, 0.115):
            h_t = 0.145 if abs(tx) > 0.06 else 0.095
            create_loft_mesh(f"HDisc_GoldTooth_{tx}", [(0, 0.032, 0.032, 0, 0), (h_t, 0.006, 0.006, 0, 0)], segments=8, mat=mat_gold_tooth, outline=0.006, loc=(tx, -0.355, 0.11), rot=(-0.18, 0, 0), parent=head_disc)
        head_disc.scale = (0.001, 0.001, 0.001)
        slice_discs.append(head_disc)
        extra["slice_discs"] = slice_discs  # type: ignore[assignment]

    elif boss_id == "ivy":
        # Aristocratic great-horned owl with SOLID CONNECTED FEATHERED NECK, heart facial disc,
        # floor-length draped silver gown + plush boa hem, 3-tier pearls, CONNECTED spotted wings & opera gloves,
        # PLUS 1930s Cuphead X-Ray Skeleton overlay for high-voltage electrocution!
        mat_owl = make_toon_material("Ivy_Feathers", tex_path=_tex(tex_dir, "ivy_feathers.png"), rim_tint=(0.48, 0.96, 0.92), rim_strength=0.42, char_group="ivy_char")
        mat_face_disc = make_toon_material("Ivy_FaceDisc", "#efe2c4", rim_tint=(0.48, 0.96, 0.92), rim_strength=0.28, char_group="ivy_char")
        mat_gown = make_toon_material("Ivy_Gown", "#a4a6b2", rim_tint=(0.55, 0.95, 0.95), rim_strength=0.45, splatter_group="boss_blood", char_group="ivy_char")
        mat_boa = make_toon_material("Ivy_Boa", "#7c7e8c", rim_tint=(0.55, 0.95, 0.95), rim_strength=0.42, char_group="ivy_char")
        mat_pearl = make_toon_material("Ivy_Pearl", "#fcf8f0", spec_step=0.68, rim_tint=(0.75, 0.95, 1.0), rim_strength=0.35)
        mat_beak = make_toon_material("Ivy_Beak", "#747882")
        mat_glove = make_toon_material("Ivy_OperaGlove", "#f2eee6", rim_tint=(0.55, 0.95, 0.95))

        pelvis.location = (0.0, 0.0, 0.88)
        # Graceful continuous MERMAID-FLARE silver evening gown with plush fur ruffle hem (NO pinched ring or cupcake sphere ring!)
        create_loft_mesh(
            "Ivy_GownSkirt",
            [(-0.88, 0.52, 0.40, 0, 0), (-0.70, 0.42, 0.33, 0, 0), (-0.42, 0.24, 0.20, 0, 0), (0.04, 0.25, 0.21, 0, 0), (0.34, 0.175, 0.155, 0, 0), (0.58, 0.28, 0.22, 0, -0.02), (0.82, 0.21, 0.17, 0, 0)],
            segments=30, mat=mat_gown, subsurf=2, outline=0.0095, parent=torso
        )
        create_loft_mesh(
            "Ivy_FurHemBand",
            [(-0.90, 0.54, 0.42, 0, 0), (-0.82, 0.56, 0.44, 0, 0), (-0.74, 0.48, 0.37, 0, 0)],
            segments=30, mat=mat_boa, subsurf=1, outline=0.0085, parent=torso
        )
        # Layered 2-tier white pearl necklace
        for tier, (z_off, rad_p) in enumerate(((0.36, 0.24), (0.26, 0.26))):
            for pi in range(11):
                ang = (pi / 10.0 - 0.5) * 1.9
                create_sculpted_sphere(
                    f"Ivy_Pearl_{tier}_{pi}", radius=0.026, mat=mat_pearl, subsurf=0, outline=0.004,
                    loc=(math.sin(ang) * rad_p, -math.cos(ang) * rad_p, z_off - math.cos(ang) * 0.08), parent=upper_chest
                )

        # CONNECTED spotted owl wings anchored gracefully to upper_chest + white opera-gloved sculpted hands!
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Ivy", "L", (-0.26, 0.0, 0.36), 0.32, 0.32, (0.072, 0.062, 0.044), mat_owl, mat_glove, upper_chest)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Ivy", "R", (0.26, 0.0, 0.36), 0.32, 0.32, (0.072, 0.062, 0.044), mat_owl, mat_glove, upper_chest)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Ivy_GloveHand_{sn}", radius=0.056, scale=(0.9, 0.65, 1.35), mat=mat_glove, loc=(0, 0, -0.05), parent=wr)
        ivy_wings = []
        for sn, sx in (("L", -1.0), ("R", 1.0)):
            wing_p = create_empty(f"Ivy_WingRoot_{sn}", loc=(sx * 0.22, 0.12, 0.34), parent=upper_chest)
            ivy_wings.append(wing_p)
            create_sculpted_sphere(f"Ivy_WingShoulder_{sn}", radius=0.11, scale=(1.1, 0.85, 0.90), mat=mat_owl, loc=(0, 0.0, 0.0), parent=wing_p)
            for fi in range(6):
                create_rubber_hose_tube(
                    f"Ivy_Wing_{sn}_{fi}",
                    [(0, 0.0, 0.0), (sx * (0.38 + fi * 0.07), 0.18, 0.02 - fi * 0.09), (sx * (0.70 + fi * 0.06), 0.28, -0.22 - fi * 0.11)],
                    radii=[0.056, 0.072, 0.015], mat=mat_owl, outline=0.008, parent=wing_p
                )
        extra["wings"] = ivy_wings  # type: ignore[assignment]

        # SOLID CONNECTED OWL NECK + owl skull + heart facial disc + horned tufts + silver pillbox hat!
        head.location = (0.0, -0.02, 0.54)
        create_loft_mesh("Ivy_Neck", [(-0.18, 0.135, 0.125, 0, 0), (0.04, 0.125, 0.115, 0, 0)], segments=18, mat=mat_owl, subsurf=1, outline=0.0085, parent=head)
        create_sculpted_sphere("Ivy_Head", radius=0.235, scale=(1.14, 0.96, 0.98), mat=mat_owl, subsurf=2, outline=0.0095, loc=(0, 0, 0.15), parent=head)
        create_sculpted_sphere("Ivy_FaceDisc", radius=0.19, scale=(1.12, 0.42, 0.92), mat=mat_face_disc, subsurf=1, outline=0.006, loc=(0, -0.15, 0.15), parent=head)
        for sx in (-0.19, 0.19):
            create_loft_mesh(f"Ivy_Tuft_{sx}", [(0, 0.060, 0.042, 0, 0), (0.28, 0.010, 0.010, 0, 0)], segments=10, mat=mat_owl, loc=(sx, 0, 0.28), rot=(0, sx * 1.4, 0), parent=head)
        create_loft_mesh("Ivy_Pillbox", [(0, 0.125, 0.125, 0, 0), (0.12, 0.115, 0.115, 0, 0)], segments=18, mat=mat_gown, loc=(0.04, 0.0, 0.34), rot=(0, 0.18, 0), parent=head)
        # Tiny netted lace veil trailing off Ivy's pillbox hat (GDD.md:319, ivy-turnaround.jpeg!)
        for vi in range(4):
            create_rubber_hose_tube(f"Ivy_HatVeil_{vi}", [(0.11, 0.04, 0.38 - vi * 0.015), (0.24, 0.09, 0.33 - vi * 0.028), (0.30, 0.13, 0.22 - vi * 0.03)], radii=0.007, mat=mat_ink, outline=0.0, parent=head, ink_target=False)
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
        # KEWPIE (Portly pink pig kingpin: cool steel-white rim separating pink from warm brown boiler room,
        # mustard "KEWPIE" shirt ALWAYS clearly visible in front — NEVER clipped by TuxBack white box!)
        mat_skin = make_toon_material("Kewpie_Skin", "#f6b2ba", rim_tint=(0.86, 0.94, 1.0), rim_strength=0.68)
        mat_cheek = make_toon_material("Kewpie_Cheek", "#ea6e80")
        mat_shirt = make_toon_material("Kewpie_Shirt", tex_path=_tex(tex_dir, "kewpie_shirt.png"), rim_tint=(0.88, 0.94, 1.0), rim_strength=0.45, splatter_group="boss_blood")
        mat_tux = make_toon_material("Kewpie_Tux", "#f5eedf", rim_tint=(0.86, 0.94, 1.0), rim_strength=0.45, splatter_group="boss_blood")
        mat_hair = make_toon_material("Kewpie_Hair", "#18141c", spec_step=0.62, rim_tint=(0.85, 0.92, 1.0), rim_strength=0.45)
        mat_ring = make_toon_material("Kewpie_EmeraldRing", "#28c888", spec_step=0.72)

        hip_l, knee_l, foot_l = _make_jointed_leg("Kewpie", "L", (-0.23, 0, 0.04), 0.35, 0.35, (0.165, 0.14, 0.115), mat_skin, pelvis)
        hip_r, knee_r, foot_r = _make_jointed_leg("Kewpie", "R", (0.23, 0, 0.04), 0.35, 0.35, (0.165, 0.14, 0.115), mat_skin, pelvis)
        for sn, ft in (("L", foot_l), ("R", foot_r)):
            create_sculpted_sphere(f"Kewpie_Hoof_{sn}", radius=0.115, scale=(1.0, 1.40, 0.65), mat=mat_hair, loc=(0, -0.07, -0.02), parent=ft)

        # Inflatable portly belly in mustard "KEWPIE" shirt (parented to torso — lapels/jacket stay cleanly on back/sides!)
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

        # Open cream tuxedo back/lapels parented to tux_group so they cleanly hide during extreme inflation (ZERO white-spike clipping!)
        mat_bow = make_toon_material("Kewpie_BowTie", "#a8182a", rim_tint=rim_rgb)
        tux_group = create_empty("Kewpie_TuxGroup", parent=belly)
        create_loft_mesh(
            "Kewpie_TuxBack",
            [(-0.16, 0.38, 0.28, 0, 0.22), (0.14, 0.46, 0.32, 0, 0.24), (0.54, 0.38, 0.26, 0, 0.20)],
            segments=20, mat=mat_tux, subsurf=1, outline=0.008, parent=tux_group
        )
        for sn, sx in (("L", -1.0), ("R", 1.0)):
            create_loft_mesh(
                f"Kewpie_Lapel_{sn}",
                [(0.16, 0.068, 0.026, 0, 0), (0.56, 0.098, 0.032, 0, 0)],
                segments=10, mat=mat_tux, subsurf=0, outline=0.006, loc=(sx * 0.28, -0.44, 0.0), rot=(0, -sx * 0.26, 0), parent=tux_group
            )
            create_sculpted_sphere(f"Kewpie_BowWing_{sn}", radius=0.072, scale=(1.2, 0.45, 0.72), mat=mat_bow, subsurf=0, outline=0.005, loc=(sx * 0.075, -0.42, 0.58), rot=(0, sx * 0.22, 0), parent=torso)
        extra["tux_group"] = tux_group
        # Flat ragged shredded-mustard-shirt burst tatters & thin dark-crimson tear (ZERO round red rubber dome cap!)
        rupture_cavity = create_empty("Kewpie_RuptureCavity", loc=(0.0, -0.20, 0.22), parent=torso)
        create_sculpted_sphere("Kewpie_BlownGut", radius=0.16, scale=(1.30, 0.06, 0.58), mat=make_blood_material("Kewpie_BlownBlood", dark=True), subsurf=0, outline=0.008, parent=rupture_cavity)
        for ri, (rx, rz, rrot) in enumerate(((-0.20, 0.12, 0.42), (0.20, 0.12, -0.42), (-0.24, -0.04, 1.32), (0.24, -0.04, -1.32), (0.0, 0.16, 0.05), (0.0, -0.14, 0.08))):
            create_loft_mesh(
                f"Kewpie_ShredTatter_{ri}",
                [(0.0, 0.068, 0.008, 0, 0), (0.11, 0.038, 0.006, 0.015, 0), (0.19, 0.006, 0.004, -0.01, 0)],
                segments=6, mat=mat_shirt, subsurf=0, outline=0.006, loc=(rx, -0.02, rz), rot=(0.0, rrot, 0.0), parent=rupture_cavity
            )
        rupture_cavity.scale = (0.001, 0.001, 0.001)
        extra["rupture_cavity"] = rupture_cavity

        # Curled pink pig tail
        create_rubber_hose_tube("Kewpie_Tail", [(0, 0.46, 0.18), (0.14, 0.64, 0.24), (0.05, 0.74, 0.36), (0.18, 0.70, 0.28)], radii=0.030, mat=mat_skin, outline=0.007, parent=torso)

        upper_chest.location = (0.0, 0.0, 0.56)
        arm_l, forearm_l, wrist_l = _make_jointed_arm("Kewpie", "L", (-0.58, 0, 0.14), 0.32, 0.30, (0.14, 0.125, 0.105), mat_tux, mat_skin, upper_chest, outline=0.0095)
        arm_r, forearm_r, wrist_r = _make_jointed_arm("Kewpie", "R", (0.58, 0, 0.14), 0.32, 0.30, (0.14, 0.125, 0.105), mat_tux, mat_skin, upper_chest, outline=0.0095)
        for sn, wr in (("L", wrist_l), ("R", wrist_r)):
            create_sculpted_sphere(f"Kewpie_Hand_{sn}", radius=0.115, mat=mat_skin, loc=(0, 0, -0.05), parent=wr)
            create_sculpted_sphere(f"Kewpie_Ring_{sn}", radius=0.034, mat=mat_ring, subsurf=0, outline=0.004, loc=(0.05, -0.08, -0.08), parent=wr)

        head.location = (0.0, -0.04, 0.14)
        create_sculpted_sphere("Kewpie_Skull", radius=0.31, scale=(1.14, 1.04, 0.96), mat=mat_skin, subsurf=2, outline=0.010, loc=(0, 0, 0.14), parent=head)
        create_sculpted_sphere("Kewpie_HairCap", radius=0.265, scale=(1.04, 1.10, 0.60), mat=mat_hair, loc=(0, 0.02, 0.34), parent=head)
        for sn, sx in (("L", -0.26), ("R", 0.26)):
            create_sculpted_sphere(f"Kewpie_Ear_{sn}", radius=0.105, scale=(0.95, 0.45, 0.85), mat=mat_skin, loc=(sx, -0.02, 0.30), rot=(0.2, sx * 0.8, 0), parent=head)
            create_sculpted_sphere(f"Kewpie_Cheek_{sn}", radius=0.085, scale=(1.18, 0.48, 0.88), mat=mat_cheek, outline=0.0, loc=(sx * 0.68, -0.28, 0.09), parent=head, ink_target=False)
        create_sculpted_sphere("Kewpie_Snout", radius=0.118, scale=(1.18, 0.95, 0.86), mat=mat_skin, subsurf=1, outline=0.009, loc=(0, -0.33, 0.12), parent=head)
        for nx in (-0.044, 0.044):
            create_sculpted_sphere(f"Kewpie_Nostril_{nx}", radius=0.024, scale=(0.8, 0.5, 1.25), mat=mat_hair, outline=0.0, loc=(nx, -0.43, 0.13), parent=head, ink_target=False)
        jaw.location = (0.0, -0.20, 0.02)
        create_sculpted_sphere("Kewpie_Jaw", radius=0.125, scale=(1.12, 0.96, 0.52), mat=mat_skin, loc=(0, -0.08, -0.05), parent=jaw)
        k_tongue = create_sculpted_sphere("Kewpie_DeadTongue", radius=0.055, scale=(1.0, 1.55, 0.36), mat=make_toon_material("Kewpie_Tongue", "#cf3848"), subsurf=1, outline=0.006, loc=(0.05, -0.18, -0.02), rot=(0.25, 0, -0.25), parent=jaw)
        k_tongue.scale = (0.001, 0.001, 0.001)
        extra["dead_tongue"] = k_tongue
        eye_l = create_cartoon_eye("Kewpie_EyeL", mat_sclera, mat_pupil, mat_skin, radius=0.076, lid_droop=0.14, loc=(-0.108, -0.28, 0.22), parent=head)
        eye_r = create_cartoon_eye("Kewpie_EyeR", mat_sclera, mat_pupil, mat_skin, radius=0.076, lid_droop=0.14, loc=(0.108, -0.28, 0.22), parent=head)
        extra["x_eyes"] = _add_x_eyes((-0.108, -0.28, 0.22), (0.108, -0.28, 0.22), 0.076)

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
