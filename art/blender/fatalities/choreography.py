"""
8 Bespoke Multi-Beat Mortal Kombat × 1930s Cuphead Kill Choreographies + 2.39:1 Safe-Zone Camera Director.

Every boss executes its canonical `killKind` across the 4 exact WebAudio impact beats
(`106`, `203`, `235`, `265`, collapse `296`, FATALITY stamp `312`) using its signature weapon
AND interactive 3D venue props:
  1. bertie  (bottle_barrel)    — Bottle smash -> rip -> haymaker slam headfirst into oak keg barrel
  2. charlie (cleaver_pot)      — Two-handed overhead cleaver split -> catapult mouse chef -> kick halves into boiling copper pot
  3. desi    (cable_roof)       — Two-handed garrote lash -> yank off slippers -> hoist swinging from rooftop clothesline
  4. tippi   (pole_impale)      — Athletic spear lunge through torso -> lift high in follow-spot -> plant pole vertically into stage
  5. bessie  (vinyl_doors)      — Sidearm whip spinning 78-RPM saw-disc -> delayed torso bisection -> crash across neon DJ booth
  6. harry   (hook_winch)       — Overhead hook slam -> link to gantry winch -> hoist heavy bulldog dangling above garage deck
  7. ivy     (lamp_voltage)     — Overhead Tiffany lamp dunk -> crackling high-voltage Cuphead X-ray skeleton seizure -> charred collapse
  8. kewpie  (launcher_rupture) — Fire spiked bowling ball #1 -> ball #2 -> pressurized belly swell -> PERFECT 300 STRIKE pin explosion!

Runtime safe-zone contract (from web/game/render/fatalities.ts):
  - Top letterbox bar:    y = 0%..10.0%
  - Bottom letterbox bar: y = 89.8%..100%
  - Shot 6 FATALITY stamp: x = 14.6%..85.4%, y = 58.9%..78.1%
All character faces, weapons, and Shot 6 tableau silhouettes are composed cleanly inside these safe zones.
"""

from __future__ import annotations

import math
import bpy
from mathutils import Euler, Vector


def clamp01(v: float) -> float:
    return 0.0 if v <= 0.0 else (1.0 if v >= 1.0 else v)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * clamp01(t)


def ease_out_cubic(t: float) -> float:
    u = 1.0 - clamp01(t)
    return 1.0 - u * u * u


def ease_in_cubic(t: float) -> float:
    u = clamp01(t)
    return u * u * u


def ease_in_out_quad(t: float) -> float:
    u = clamp01(t)
    return 2.0 * u * u if u < 0.5 else 1.0 - ((-2.0 * u + 2.0) ** 2) / 2.0


def eval_warped_time(sf: float, fatal_frames: int = 390) -> float:
    """Matches fatalityDirector.ts evalWarpedTime() bit-for-bit."""
    f = max(0.0, min(float(fatal_frames), sf))
    if f <= 106.0:
        return 0.0
    ticks = 0.0
    if f > 110.0:
        ticks += min(f - 110.0, 86.0) * 0.16
    if f > 196.0:
        end = min(f, 292.0)
        active = end - 196.0
        for a, b in ((203.0, 206.0), (235.0, 238.0), (265.0, 268.0)):
            if end > a:
                active -= min(end, b) - a
        ticks += max(0.0, active) * 0.62
    if f > 292.0:
        ticks += (f - 292.0) * 0.35
    return ticks / 60.0


def _kf_tr(obj: bpy.types.Object, frame: int, loc=None, rot=None, scale=None) -> None:
    if loc is not None:
        obj.location = loc
        obj.keyframe_insert("location", frame=frame)
    if rot is not None:
        obj.rotation_euler = rot
        obj.keyframe_insert("rotation_euler", frame=frame)
    if scale is not None:
        obj.scale = scale
        obj.keyframe_insert("scale", frame=frame)


def aim_camera(
    cam: bpy.types.Object,
    pos: tuple[float, float, float],
    target: tuple[float, float, float],
    roll_rad: float,
    fov_deg: float,
    fstop: float = 5.6,
) -> None:
    cam.location = pos
    direction = Vector(target) - Vector(pos)
    rot_quat = direction.to_track_quat("-Z", "Y")
    roll_q = Euler((0.0, 0.0, roll_rad), "XYZ").to_quaternion()
    cam.rotation_euler = (rot_quat @ roll_q).to_euler("XYZ")

    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24.0
    cam.data.angle_y = math.radians(fov_deg)

    # Clean deep-cinema Cuphead focus (soft scenic bokeh without noisy blurry faces!)
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = max(0.5, direction.length)
    cam.data.dof.aperture_fstop = fstop


def eval_and_apply_frame(
    frame: int,
    sf: float,
    boss_id: str,
    fatal_frames: int,
    cam: bpy.types.Object,
    sonny: dict[str, bpy.types.Object],
    boss: dict[str, bpy.types.Object],
    stage: dict[str, bpy.types.Object],
    gore,
) -> None:
    """Evaluates and keyframes the complete per-boss AAA shot, rig pose, props, lights & gore at 60Hz tick `sf`."""
    f = max(0.0, min(float(fatal_frames), sf))
    warped = eval_warped_time(f, fatal_frames)
    props = stage.get("props", {})

    # --- Default Rig State ---
    # Arm convention: negative X swings arm FORWARD (-Y) and UP overhead!
    s_pos = [-1.45, 0.14, 0.0]
    s_yaw = 1.38
    s_pelvis_z = 0.78
    s_pelvis_scale = (1.0, 1.0, 1.0)
    s_torso_rot = [0.0, 0.0, 0.0]
    s_chest_rot = [0.0, 0.0, 0.0]
    s_head_rot = [0.0, 0.0, 0.0]
    s_snarl = 0.25
    # Legs: hip_l/r (X>0 lifts thigh forward -Y? Check: R_x(-a)*(0,0,-1) = (0, -sin(a), -cos(a)) -> NEGATIVE X lifts leg FORWARD!)
    # Knee bends backward (+Y) via POSITIVE X!
    s_hip_l, s_knee_l = [-0.12, 0.0, 0.0], [0.22, 0.0, 0.0]
    s_hip_r, s_knee_r = [0.16, 0.0, 0.0], [0.20, 0.0, 0.0]
    s_arm_r, s_fore_r = [-0.65, 0.0, 0.0], [-0.45, 0.0, 0.0]
    s_arm_l, s_fore_l = [-0.35, 0.15, 0.0], [-0.55, 0.0, 0.0]
    s_wipe = 0.0
    weapon_scale = (1.0, 1.0, 1.0)
    glint_scale = 0.001

    # Boss default pose
    b_pos = [1.12, -0.05, 0.0]
    b_rot = [0.0, 0.0, -1.38]
    b_pelvis_z = 0.80 if boss_id not in ("charlie", "ivy") else (0.68 if boss_id == "charlie" else 0.88)
    b_torso_rot = [0.0, 0.0, 0.0]
    b_upper_loc = [0.0, 0.0, 0.40 if boss_id != "kewpie" else 0.56]
    b_upper_rot = [0.0, 0.0, 0.0]
    b_head_rot = [0.0, 0.0, 0.0]
    b_terror = 0.20
    b_arm_l, b_fore_l = [-0.40, 0.0, 0.15], [-0.50, 0.0, 0.0]
    b_arm_r, b_fore_r = [-0.40, 0.0, -0.15], [-0.50, 0.0, 0.0]
    b_hip_l, b_knee_l = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
    b_hip_r, b_knee_r = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]

    # Lighting & Gore defaults
    key_e = 1080.0
    rim_e = 1280.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 920.0
    gore_e = 35.0
    wound_origin = (1.02, -0.05, 1.32)
    pool_origin = (1.25, 0.04)
    pool_radius = 0.001 if f < 108.0 else lerp(0.45, 2.35, ease_out_cubic((f - 108.0) / 185.0))
    splash_strength = 0.0
    splatter_body = 0.0 if f < 106.0 else clamp01((f - 106.0) / 55.0)
    splatter_cheek = 0.0 if f < 112.0 else (clamp01((f - 112.0) / 45.0) if f < 312.0 else max(0.0, 1.0 - (f - 312.0) / 34.0))
    splatter_boss = 0.0 if f < 106.0 else clamp01((f - 106.0) / 36.0)
    puff_origin = None
    puff_strength = 0.0

    # Boss head look height for Shot 3 Vertigo dolly-zoom
    boss_face_z = {
        "bertie": 1.88, "charlie": 1.56, "desi": 1.88, "tippi": 1.84,
        "bessie": 1.80, "harry": 1.84, "ivy": 1.92, "kewpie": 1.82,
    }.get(boss_id, 1.84)

    # CRITICAL: Zero-key all world-space impact/projectile props on frames < 106 so Blender NEVER
    # linearly interpolates them visible during Shots 1..3!
    if f < 106.0:
        for k_hide in ("planted_pole", "weapon_proj", "muzzle_flame"):
            if k_hide in sonny:
                _kf_tr(sonny[k_hide], frame, loc=(0.0, 0.0, -6.0), scale=(0.001, 0.001, 0.001))
        for k_hide in ("rupture_flash", "xray_skeleton", "crab_core"):
            if k_hide in boss["extra"]:
                _kf_tr(boss["extra"][k_hide], frame, scale=(0.001, 0.001, 0.001))

    # =====================================================================
    # SHARED ACTS 1–3 (Shots 1, 2A, 2B, 3) WITH BESPOKE WEAPON STANCES & SAFE ZONES!
    # =====================================================================
    if f < 42.0:
        # SHOT 1 (0..42): Athletic stride push-in establishing Sonny vs Boss inside the dressed venue!
        t = ease_out_cubic(f / 42.0)
        stride = math.sin(t * math.pi * 2.0)
        s_pos = [lerp(-1.92, -1.22, t), 0.14, abs(stride) * 0.045]
        s_pelvis_z = 0.78 - abs(stride) * 0.03
        s_hip_l = [-0.15 - stride * 0.42, 0.0, 0.0]
        s_knee_l = [0.22 + max(0.0, stride) * 0.45, 0.0, 0.0]
        s_hip_r = [-0.15 + stride * 0.42, 0.0, 0.0]
        s_knee_r = [0.22 + max(0.0, -stride) * 0.45, 0.0, 0.0]
        s_torso_rot = [0.14 + t * 0.10, 0.0, -0.10 * stride]
        s_snarl = lerp(0.20, 0.55, t)
        # Signature ready stance per weapon!
        if boss_id in ("charlie", "ivy"):
            s_arm_r, s_fore_r = [lerp(-1.35, -2.05, t), 0.15, 0.0], [-0.45, 0.0, 0.0]
            s_arm_l, s_fore_l = [lerp(-1.25, -1.85, t), -0.35, 0.25], [-0.45, 0.0, 0.0]
        elif boss_id == "kewpie":
            s_arm_r, s_fore_r = [-1.15, 0.12, 0.0], [-0.40, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.10, -0.45, 0.40], [-0.55, 0.0, 0.0]
        elif boss_id == "tippi":
            s_arm_r, s_fore_r = [-1.25, 0.05, 0.0], [-0.30, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.15, -0.40, 0.35], [-0.50, 0.0, 0.0]
        else:
            s_arm_r, s_fore_r = [lerp(-0.95, -1.42, t), 0.0, 0.0], [-0.40, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.55, 0.10, 0.0], [-0.75, 0.0, 0.0]
        # Boss reactive defensive guard!
        b_terror = lerp(0.15, 0.38, t)
        b_arm_l, b_fore_l = [-0.95 - t * 0.35, -0.25, 0.20], [-0.85, 0.0, 0.0]
        b_arm_r, b_fore_r = [-0.95 - t * 0.35, 0.25, -0.20], [-0.85, 0.0, 0.0]

        cam_pos = (lerp(-2.45, -1.35, t), lerp(-5.05, -3.45, t), lerp(1.05, 1.38, t))
        cam_look = (lerp(0.05, 0.22, t), 0.05, lerp(1.32, 1.42, t))
        fov = lerp(48.0, 40.0, t)
        roll = lerp(-0.08, -0.04, t)
        fstop = 6.3

    elif f < 56.0:
        # SHOT 2A (42..56): Sonny murderous snarl CU — CORRECT EYELINE looking screen-right (+X) & 2.39:1 SAFE ZONE!
        t = ease_out_cubic((f - 42.0) / 14.0)
        s_pos = [-1.20, 0.14, 0.0]
        s_yaw = 1.18  # Looking screen-right (+X) directly at Boss!
        s_torso_rot = [0.18, 0.0, 0.0]
        s_head_rot = [-0.04 + t * 0.08, 0.0, -0.06]
        s_snarl = lerp(0.55, 1.0, t)
        s_arm_r, s_fore_r = [-1.45, 0.0, 0.0], [-0.35, 0.0, 0.0]
        # Framed so ears & furrowed brows sit at y=16%..82% (ZERO top letterbox clipping!)
        cam_pos = (lerp(0.28, 0.10, t), lerp(-1.58, -1.34, t), lerp(1.66, 1.68, t))
        cam_look = (-0.98, 0.10, 1.66)
        fov = lerp(34.0, 29.0, t)
        roll = 0.05
        fstop = 4.0
        key_e = 1200.0

    elif f < 72.0:
        # SHOT 2B (56..72): Hero Weapon Macro Insert — FULL weapon diagonal in 2.39:1 safe zone + sparkling glint!
        t = ease_out_cubic((f - 56.0) / 16.0)
        s_pos = [-1.18, 0.14, 0.0]
        s_yaw = 1.38
        s_snarl = 1.0
        # Raise weapon proudly into center frame for dramatic glint beat!
        s_arm_r = [-1.52 - t * 0.22, -0.10, 0.0]
        s_fore_r = [-0.20, 0.0, 0.0]
        s_arm_l = [-1.15, -0.45, 0.35] if boss_id in ("desi", "tippi", "kewpie", "charlie") else [-0.45, 0.0, 0.0]
        s_fore_l = [-0.45, 0.0, 0.0]
        # Smooth cartoon star glint pulse across mid-shot
        glint_scale = max(0.001, math.sin(t * math.pi) * 1.45)

        # Weapon tip sits cleanly around world (-0.20, 0.08, 1.35)
        w_look_x = -0.12 if boss_id in ("tippi", "kewpie") else -0.32
        w_look_z = 1.48 if boss_id in ("charlie", "ivy", "harry") else 1.34
        cam_pos = (lerp(0.62, 0.42, t), lerp(-1.72, -1.42, t), lerp(1.36, 1.44, t))
        cam_look = (w_look_x, 0.06, w_look_z)
        fov = lerp(38.0, 32.0, t)
        roll = -0.07
        fstop = 4.0
        key_e = 1280.0

    elif f < 106.0:
        # SHOT 3 (72..106): TRUE VERTIGO DOLLY-ZOOM on terrified Boss looking screen-left at Sonny!
        # Camera DOLLIES BACK as FOV NARROWS (52° -> 28°) keeping Boss face constant size while background warps!
        t = ease_in_out_quad((f - 72.0) / 34.0)
        fov = lerp(52.0, 28.0, t)
        # Constant projected height: dist proportional to 1 / tan(fov/2)
        base_tan = math.tan(math.radians(52.0) / 2.0)
        cur_tan = math.tan(math.radians(fov) / 2.0)
        dist = 1.72 * (base_tan / cur_tan)
        # Aim from slightly screen-left so Boss looks left toward Sonny!
        cam_dir = Vector((-0.62, -0.78, 0.04)).normalized()
        look_pt = Vector((1.05, -0.05, boss_face_z))
        c_pt = look_pt + cam_dir * dist
        cam_pos = (c_pt.x, c_pt.y, c_pt.z)
        cam_look = (look_pt.x, look_pt.y, look_pt.z)
        roll = lerp(0.03, 0.09, t)
        fstop = 4.5

        b_yaw = -1.16  # Looking screen-left toward Sonny!
        b_rot = [0.0, 0.0, b_yaw]
        b_terror = lerp(0.45, 1.0, t)
        b_head_rot = [-0.08 - t * 0.14, 0.0, 0.0]
        b_arm_l, b_fore_l = [-1.45 - t * 0.65, -0.35, 0.25], [-0.95, 0.0, 0.0]
        b_arm_r, b_fore_r = [-1.45 - t * 0.65, 0.35, -0.25], [-0.95, 0.0, 0.0]

        # Sonny coils into massive ANTICIPATION wind-up in the second half of Shot 3!
        antic = ease_in_cubic(max(0.0, (t - 0.35) / 0.65))
        s_pos = [lerp(-1.18, -1.48, antic), 0.14, 0.0]
        s_pelvis_z = lerp(0.78, 0.68, antic)
        s_pelvis_scale = (1.0 + antic * 0.08, 1.0 + antic * 0.08, 1.0 - antic * 0.08)
        s_torso_rot = [-0.28 * antic, 0.0, 0.45 * antic]
        s_hip_l, s_knee_l = [-0.55 * antic, 0, 0], [0.85 * antic, 0, 0]
        s_hip_r, s_knee_r = [0.40 * antic, 0, 0], [0.55 * antic, 0, 0]
        s_arm_r, s_fore_r = [lerp(-1.55, -2.65, antic), 0.25 * antic, 0.0], [-0.55, 0, 0]

    # =====================================================================
    # ACTS 4–6 (Shots 4, 5A, 5B, 5C, 6): 8 BESPOKE MORTAL KOMBAT KILL STORIES!
    # =====================================================================
    else:
        # Phase progress helpers aligned to the 4 audio beats:
        # Beat 1 (Shot 4):  sf 106..196  (hitstop 106..110, slow-mo orbit 110..196)
        # Beat 2 (Shot 5A): sf 196..228  (impact hitstop 203..206)
        # Beat 3 (Shot 5B): sf 228..258  (impact hitstop 235..238)
        # Beat 4 (Shot 5C): sf 258..292  (climax hitstop 265..268)
        # Finale (Shot 6):  sf 292..390  (collapse 296, FATALITY stamp 312)
        p4 = ease_out_cubic(max(0.0, (f - 110.0) / 86.0)) if f < 196.0 else 1.0
        p5a = ease_out_cubic(max(0.0, (f - 203.0) / 25.0)) if f < 228.0 else (1.0 if f >= 228.0 else 0.0)
        p5b = ease_out_cubic(max(0.0, (f - 235.0) / 23.0)) if f < 258.0 else (1.0 if f >= 258.0 else 0.0)
        p5c = ease_out_cubic(max(0.0, (f - 265.0) / 27.0)) if f < 292.0 else (1.0 if f >= 292.0 else 0.0)
        p6 = ease_in_out_quad(max(0.0, (f - 292.0) / max(1.0, fatal_frames - 292.0))) if f >= 292.0 else 0.0

        s_snarl = 0.95 if f < 292.0 else 0.10
        b_terror = 1.0 if f < 292.0 else 0.25

        # Athletic lunge base for Sonny during strike beats (planted bent front knee, stretched back leg!)
        s_pelvis_z = 0.72
        s_hip_l, s_knee_l = [-0.68, 0.0, 0.0], [0.88, 0.0, 0.0]
        s_hip_r, s_knee_r = [0.52, 0.0, 0.0], [0.25, 0.0, 0.0]
        s_torso_rot = [0.34, 0.0, -0.25]

        # ---------------- 1. BERTIE: LAST CALL (bottle_barrel) ----------------
        if boss_id == "bertie":
            barrel = props.get("barrel")
            if f < 196.0:
                # BEAT 1: Sonny lunges & jams jagged emerald bottle straight into Bertie's chest/jaw!
                s_pos = [lerp(-0.22, -0.05, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.62 - p4 * 0.15, 0.0, 0.0], [-0.15, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.15, -0.20, 0.0], [-0.45, 0.0, 0.0]
                b_pos = [lerp(1.08, 1.32, p4), -0.05, 0.0]
                b_torso_rot = [-0.28 - p4 * 0.34, 0.0, 0.14 * p4]
                b_head_rot = [-0.35 - p4 * 0.25, 0.0, 0.0]
                b_arm_l, b_fore_l = [-2.0 - p4 * 0.4, -0.45, 0.35], [-0.55, 0.0, 0.0]
                b_arm_r, b_fore_r = [-2.0 - p4 * 0.4, 0.45, -0.35], [-0.55, 0.0, 0.0]
                wound_origin = (b_pos[0] - 0.18, -0.06, 1.48)
                splash_strength = lerp(0.55, 1.15, p4)
                # Push-in bullet-time orbital arc around the emerald bottle impact!
                ang = lerp(-0.42, 0.36, p4)
                rad = lerp(3.05, 2.52, p4)
                cam_pos = (0.58 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.38, 1.62, p4))
                cam_look = (0.72, -0.04, 1.42)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Sonny rips the bottle upward across Bertie's vest!
                s_pos = [0.02, 0.14, 0.0]
                s_torso_rot = [0.22 - p5a * 0.30, 0.0, -0.35 + p5a * 0.55]
                s_arm_r, s_fore_r = [lerp(-1.55, -2.55, p5a), 0.12, 0.0], [-0.20, 0.0, 0.0]
                b_pos = [lerp(1.32, 1.54, p5a), 0.05, 0.0]
                b_torso_rot = [-0.55 - p5a * 0.25, 0.0, 0.22]
                b_arm_l, b_arm_r = [-2.55, -0.5, 0.3], [-2.55, 0.5, -0.3]
                wound_origin = (b_pos[0] - 0.12, 0.02, 1.58)
                splash_strength = 1.15
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.65, -2.25, p5a), lerp(1.02, 1.24, p5a))
                cam_look = (0.85, 0.0, 1.48)
                fov = 38.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 dynamic angle — Sonny winds up and launches Bertie flying into the oak barrel!
                s_pos = [lerp(0.05, 0.35, p5b), 0.14, 0.0]
                s_torso_rot = [0.42, 0.0, -0.45]
                s_arm_l, s_fore_l = [-1.68, -0.25, 0.0], [-0.15, 0.0, 0.0]
                s_arm_r, s_fore_r = [-0.45, 0.25, 0.0], [-0.55, 0.0, 0.0]
                b_pos = [lerp(1.54, 1.92, p5b), lerp(0.05, 0.38, p5b), math.sin(p5b * math.pi) * 0.55]
                b_rot = [lerp(0.0, -1.10, p5b), 0.0, -1.38]
                wound_origin = (b_pos[0], b_pos[1], 1.25)
                splash_strength = 1.0
                cam_pos = (lerp(-0.45, 0.15, p5b), lerp(-3.55, -3.05, p5b), lerp(2.85, 2.45, p5b))
                cam_look = (1.35, 0.22, 1.05)
                fov = 44.0
                roll = -0.16
            elif f < 292.0:
                # BEAT 4 CLIMAX: Bertie CRUSHES headfirst into the riveted speakeasy oak barrel (furry bear paws sticking UP!)
                s_pos = [0.22, 0.14, 0.0]
                b_pos = [1.92, 0.38, lerp(1.95, 1.62, p5c)]
                b_rot = [-2.85, 0.18 * p5c, -1.38]
                b_hip_l, b_hip_r = [-0.25, 0.0, 0.22], [-0.20, 0.0, -0.22]
                if barrel:
                    _kf_tr(barrel, frame, loc=(1.92, 0.38, 0.0), rot=(0.10 * p5c, 0.14 * p5c, 0.0), scale=(1.0 + 0.16 * p5c, 1.0 + 0.16 * p5c, 1.0 - 0.10 * p5c))
                wound_origin = (1.92, 0.38, 1.15)
                splash_strength = 1.10
                cam_pos = (lerp(0.95, 0.72, p5c), lerp(-2.45, -2.05, p5c), lerp(1.52, 1.44, p5c))
                cam_look = (1.88, 0.35, 1.24)
                fov = 36.0
                roll = -0.16
            else:
                # SHOT 6 FINALE: Bertie jammed upside-down in smashed barrel (paws sticking hilariously out top!)
                b_pos = [1.92, 0.38, 1.60]
                b_rot = [-2.85, 0.18, -1.38]
                b_hip_l, b_hip_r = [-0.22, 0.0, 0.20], [-0.18, 0.0, -0.20]
                if barrel:
                    _kf_tr(barrel, frame, loc=(1.92, 0.38, 0.0), rot=(0.12, 0.14, 0.0), scale=(1.14, 1.14, 0.90))
                pool_origin = (1.62, 0.22)

        # ---------------- 2. CHARLIE: SPECIAL OF THE DAY (cleaver_pot) ----------------
        elif boss_id == "charlie":
            pot = props.get("pot")
            chef = boss["extra"].get("chef")
            crab_l = boss["extra"].get("crab_left")
            crab_r = boss["extra"].get("crab_right")
            crab_core = boss["extra"].get("crab_core")
            puff_origin = (1.95, 0.25, 0.92)
            puff_strength = 0.75 if f < 235.0 else 1.45

            if f < 196.0:
                # BEAT 1: Overhead TWO-HANDED butcher cleaver CRASHING DOWN splitting Claude's carapace!
                s_pos = [lerp(-0.22, -0.05, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [lerp(-2.55, -1.18, ease_out_cubic(min(1.0, p4 * 3.5))), 0.0, 0.0], [-0.25, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-2.45, -1.12, ease_out_cubic(min(1.0, p4 * 3.5))), -0.35, 0.35], [-0.35, 0.0, 0.0]
                b_pos = [1.10, -0.05, 0.0]
                b_pelvis_z = 0.68 - 0.12 * p4
                if crab_l and crab_r and crab_core:
                    _kf_tr(crab_l, frame, loc=(-0.18 * p4, 0.0, 0.16), rot=(0.0, -0.35 * p4, 0.0))
                    _kf_tr(crab_r, frame, loc=(0.18 * p4, 0.0, 0.16), rot=(0.0, 0.35 * p4, 0.0))
                    _kf_tr(crab_core, frame, scale=(0.2 + 0.95 * p4, 0.2 + 0.95 * p4, 0.2 + 0.95 * p4))
                if chef:
                    # Catapult mouse chef Charlie high into the air spinning!
                    _kf_tr(chef, frame, loc=(0.35 * p4, 0.15 * p4, 0.56 + math.sin(p4 * math.pi * 0.85) * 1.45), rot=(p4 * 5.2, p4 * 3.4, 0.0))
                wound_origin = (1.05, -0.05, 1.25)
                splash_strength = lerp(0.55, 1.15, p4)
                ang = lerp(-0.38, 0.38, p4)
                rad = lerp(3.10, 2.55, p4)
                cam_pos = (0.62 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.42, 1.65, p4))
                cam_look = (0.78, -0.04, 1.32)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Cleaver wrenches sideways splitting Claude wide open!
                s_pos = [0.02, 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.45, -0.35 * p5a, 0.0], [-0.25, 0.0, 0.0]
                b_pos = [lerp(1.10, 1.45, p5a), 0.05, 0.0]
                if crab_l and crab_r and crab_core:
                    _kf_tr(crab_l, frame, loc=(-0.24 - 0.15 * p5a, 0, 0.16), rot=(0, -0.45 - 0.25 * p5a, 0))
                    _kf_tr(crab_r, frame, loc=(0.24 + 0.15 * p5a, 0, 0.16), rot=(0, 0.45 + 0.25 * p5a, 0))
                    _kf_tr(crab_core, frame, scale=(1.15, 1.15, 1.15))
                if chef:
                    _kf_tr(chef, frame, loc=(0.55, 0.22, lerp(1.65, 1.15, p5a)), rot=(5.5 + p5a * 3.0, 3.8, 0.0))
                wound_origin = (b_pos[0], 0.0, 1.22)
                splash_strength = 1.15
                cam_pos = (lerp(1.78, 1.48, p5a), lerp(-2.55, -2.18, p5a), lerp(1.08, 1.32, p5a))
                cam_look = (0.95, 0.0, 1.28)
                fov = 38.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Sonny boots cleaved Claude straight into the steaming copper pot!
                s_pos = [lerp(0.05, 0.42, p5b), 0.14, 0.0]
                s_hip_r, s_knee_r = [-1.25 * p5b, 0.0, 0.0], [0.20, 0.0, 0.0]
                b_pos = [lerp(1.45, 1.95, p5b), lerp(0.05, 0.25, p5b), math.sin(p5b * math.pi) * 0.85 + 0.25 * p5b]
                b_rot = [lerp(0.0, -2.4, p5b), 0.0, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.12, 0.05, lerp(1.15, 0.85, p5b)), rot=(8.5, 4.2, 0.0))
                wound_origin = (1.95, 0.25, 1.10)
                splash_strength = 1.15
                cam_pos = (lerp(-0.35, 0.25, p5b), lerp(-3.65, -3.15, p5b), lerp(2.85, 2.38, p5b))
                cam_look = (1.42, 0.18, 1.05)
                fov = 44.0
                roll = -0.16
            elif f < 292.0:
                # BEAT 4 CLIMAX: ECU on steaming copper pot as Claude splashes in claws-up & chef lands on top!
                s_pos = [0.22, 0.14, 0.0]
                b_pos = [1.95, 0.25, lerp(1.68, 1.38, p5c)]
                b_rot = [-2.85, 0.18, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.0, -0.18, -0.28 + (1.0 - p5c) * 0.35), rot=(2.85, 0.25, 0.0))
                if pot:
                    _kf_tr(pot, frame, loc=(1.95, 0.25, 0.0), scale=(1.0 + 0.08 * math.sin(p5c * math.pi), 1.0 + 0.08 * math.sin(p5c * math.pi), 1.0))
                wound_origin = (1.95, 0.25, 1.08)
                splash_strength = 1.05
                cam_pos = (lerp(0.92, 0.68, p5c), lerp(-2.55, -2.15, p5c), lerp(1.58, 1.48, p5c))
                cam_look = (1.92, 0.25, 1.16)
                fov = 36.0
                roll = -0.16
            else:
                # SHOT 6 FINALE: Claude legs/claws sticking dramatically UP out of steaming copper pot!
                b_pos = [1.95, 0.25, 1.36]
                b_rot = [-2.85, 0.18, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.0, -0.18, -0.32), rot=(2.85, 0.32, 0.0))
                pool_origin = (1.65, 0.20)

        # ---------------- 3. DESI: LINE DRY (cable_roof) ----------------
        elif boss_id == "desi":
            if f < 196.0:
                # BEAT 1: Sonny whips taut steel cable TWO-HANDED around Desi's torso/neck — exploding gold feathers!
                s_pos = [lerp(-0.18, 0.05, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.72, 0.12, 0.0], [-0.25, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.68, -0.22, 0.20], [-0.30, 0.0, 0.0]
                b_pos = [lerp(1.08, 1.25, p4), 0.0, p4 * 0.22]
                b_torso_rot = [-0.32 * p4, 0.0, 0.25 * p4]
                b_head_rot = [-0.45 * p4, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.2, -0.5, 0.2], [-2.2, 0.5, -0.2]
                wound_origin = (b_pos[0] - 0.05, 0.0, 1.55 + p4 * 0.22)
                splash_strength = lerp(0.55, 1.15, p4)
                ang = lerp(-0.38, 0.36, p4)
                rad = lerp(3.05, 2.55, p4)
                cam_pos = (0.58 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.42, 1.66, p4))
                cam_look = (0.78, 0.0, 1.55)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Sonny braces boots & YANKS Desi high off his pointed teal slippers!
                s_pos = [-0.25 - 0.15 * p5a, 0.14, 0.0]
                s_torso_rot = [-0.28 * p5a, 0.0, 0.25]
                s_arm_r, s_arm_l = [-2.25, 0.1, 0.0], [-2.20, -0.2, 0.2]
                b_pos = [1.22, 0.12, lerp(0.22, 1.15, p5a)]
                b_rot = [0.22 * p5a, 0.35 * p5a, -1.38 + p5a * 0.8]
                b_hip_l, b_hip_r = [0.35, 0, 0], [-0.25, 0, 0]
                wound_origin = (1.22, 0.12, 1.50 + 0.90 * p5a)
                splash_strength = 1.10
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.75, -2.35, p5a), lerp(1.15, 1.48, p5a))
                cam_look = (0.95, 0.08, 1.75)
                fov = 40.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 rooftop angle — Desi whips up onto the overhead steel clothesline wire!
                s_pos = [-0.35, 0.14, 0.0]
                b_pos = [1.18, 0.25, lerp(0.75, 0.92, p5b)]
                b_rot = [0.15, 0.35 * math.sin(p5b * math.pi), -1.38 + p5b * 1.1]
                b_head_rot = [-0.45, 0.25, 0.0]
                wound_origin = (1.18, 0.25, 1.95)
                splash_strength = 0.95
                cam_pos = (lerp(-0.45, 0.15, p5b), lerp(-3.95, -3.45, p5b), lerp(2.65, 2.25, p5b))
                cam_look = (1.05, 0.20, 1.72)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: Upward ECU — Desi strung up swaying on the clothesline (full head & comb inside 2.39:1!)
                s_pos = [-0.45, 0.14, 0.0]
                sway = math.sin(p5c * math.pi * 2.0) * 0.16
                b_pos = [1.18 + sway * 0.22, 0.25, 0.78]
                b_rot = [0.22, sway, -0.65]
                b_head_rot = [0.48, 0.28, 0.0]
                b_arm_l, b_arm_r = [-0.15, 0.1, 0.2], [-0.15, -0.1, -0.2]
                wound_origin = (1.18, 0.25, 1.95)
                splash_strength = 1.05
                cam_pos = (lerp(0.55, 0.32, p5c), lerp(-2.75, -2.35, p5c), lerp(1.42, 1.35, p5c))
                cam_look = (1.18, 0.25, 1.72)
                fov = 40.0
                roll = -0.14
            else:
                # SHOT 6 FINALE: Desi hanging limp swaying gently from rooftop clothesline (head & slippers 100% in safe zone!)
                sway = math.sin(p6 * math.pi * 2.0) * 0.08
                b_pos = [1.35 + sway * 0.2, 0.26, 0.68]
                b_rot = [0.16, sway, -0.75]
                b_head_rot = [0.55, 0.25, 0.0]
                b_arm_l, b_arm_r = [-0.10, 0, 0.15], [-0.10, 0, -0.15]
                pool_origin = (1.35, 0.22)

        # ---------------- 4. TIPPI: LAST DANCE (pole_impale) ----------------
        elif boss_id == "tippi":
            planted = sonny.get("planted_pole")
            top_hat = boss["extra"].get("top_hat")
            if f < 196.0:
                # BEAT 1: Athletic jousting lunge — chrome pole drives straight THROUGH Tippi's corset center-mass!
                s_pos = [lerp(-0.35, -0.05, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.58, 0.0, 0.0], [-0.08, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.52, -0.35, 0.32], [-0.25, 0.0, 0.0]
                b_pos = [lerp(1.08, 1.30, p4), -0.04, p4 * 0.18]
                b_torso_rot = [-0.35 * p4, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.25, -0.65, 0.35], [-2.25, 0.65, -0.35]
                wound_origin = (b_pos[0] + 0.08, -0.04, 1.38 + p4 * 0.18)
                splash_strength = lerp(0.55, 1.15, p4)
                ang = lerp(-0.42, 0.38, p4)
                rad = lerp(3.15, 2.55, p4)
                cam_pos = (0.58 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.40, 1.64, p4))
                cam_look = (0.85, -0.04, 1.44)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Low heroic angle — Sonny HEFTS Tippi high into the air skewered on the chrome pole!
                s_pos = [0.05, 0.14, 0.0]
                s_torso_rot = [-0.20 * p5a, 0.0, 0.0]
                s_arm_r, s_fore_r = [lerp(-1.58, -2.35, p5a), 0.0, 0.0], [-0.10, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-1.52, -2.25, p5a), -0.35, 0.32], [-0.20, 0.0, 0.0]
                b_pos = [1.22, -0.04, lerp(0.18, 1.05, p5a)]
                b_torso_rot = [-0.45, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.45, -0.85, 0.35], [-2.45, 0.85, -0.35]
                wound_origin = (1.22, -0.04, 1.48 + 0.85 * p5a)
                splash_strength = 1.15
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.75, -2.35, p5a), lerp(0.95, 1.25, p5a))
                cam_look = (0.95, -0.04, 1.72)
                fov = 40.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Sonny slams the chrome pole vertically into the cabaret stage!
                s_pos = [lerp(0.05, -0.18, p5b), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.45, 0.0, 0.0], [-0.25, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.25, -0.04, 0.0), scale=(1.0, 1.0, 1.0))
                b_pos = [1.25, -0.04, lerp(1.05, 0.55, p5b)]
                b_rot = [0.22 * p5b, 0.0, -1.05]
                b_arm_l, b_arm_r = [-1.85, -0.95, 0.3], [-1.85, 0.95, -0.3]
                wound_origin = (1.25, -0.04, 1.65)
                splash_strength = 1.15
                cam_pos = (lerp(-0.45, 0.15, p5b), lerp(-3.65, -3.15, p5b), lerp(2.75, 2.30, p5b))
                cam_look = (1.15, -0.04, 1.48)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: Upward ECU — Tippi skewered high on the gleaming chrome pole (head inside 2.39:1!)
                s_pos = [-0.35, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.25, -0.04, 0.0), scale=(1.0, 1.0, 1.0))
                b_pos = [1.25, -0.04, lerp(0.55, 0.42, p5c)]
                b_rot = [0.22, 0.0, -0.92]
                b_head_rot = [0.45 * p5c, 0.22 * p5c, 0.0]
                if top_hat:
                    _kf_tr(top_hat, frame, loc=(0.06 + 0.55 * p5c, -0.25 * p5c, 0.30 - 0.95 * p5c), rot=(p5c * 3.5, 0.26 + p5c * 2.4, 0.0))
                wound_origin = (1.25, -0.04, 1.58)
                splash_strength = 1.05
                cam_pos = (lerp(0.65, 0.42, p5c), lerp(-2.75, -2.32, p5c), lerp(1.52, 1.46, p5c))
                cam_look = (1.25, -0.04, 1.66)
                fov = 40.0
                roll = -0.14
            else:
                # SHOT 6 FINALE: Tippi dramatically impaled upright on vertical chrome pole in golden spotlight!
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.35, 0.05, 0.0), scale=(1.0, 1.0, 1.0))
                b_pos = [1.35, 0.05, 0.42]
                b_rot = [0.28, 0.0, -0.88]
                b_head_rot = [0.58, 0.25, 0.0]
                b_arm_l, b_arm_r = [-0.35, -0.65, 0.25], [-0.35, 0.65, -0.25]
                pool_origin = (1.35, 0.05)

        # ---------------- 5. BESSIE: FINAL SPIN (vinyl_doors) ----------------
        elif boss_id == "bessie":
            v_proj = sonny.get("weapon_proj")
            if f < 196.0:
                # BEAT 1: Sonny whips & HURLS the spinning 78-RPM vinyl saw-disc straight across Bessie's waist!
                s_pos = [-0.45, 0.14, 0.0]
                s_torso_rot = [0.22, 0.0, lerp(0.55, -0.65, min(1.0, p4 * 3.0))]
                s_arm_r, s_fore_r = [-1.52, lerp(-0.55, 0.85, min(1.0, p4 * 3.0)), 0.0], [-0.15, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(lerp(0.25, 1.55, p4), lerp(0.05, 0.42, p4), 1.24), rot=(0.0, 0.0, sf * 1.8), scale=(1.15, 1.15, 1.15))
                b_pos = [1.12, -0.05, 0.0]
                b_torso_rot = [-0.20 * p4, 0.0, 0.0]
                b_upper_loc = [0.06 * p4, 0.04 * p4, 0.40]
                wound_origin = (1.12, -0.05, 1.24)
                splash_strength = lerp(0.55, 1.20, p4)
                ang = lerp(-0.40, 0.36, p4)
                rad = lerp(3.15, 2.55, p4)
                cam_pos = (0.60 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.36, 1.56, p4))
                cam_look = (0.95, 0.0, 1.32)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Clean anime/MK delayed waist BISECTION — upper torso slides sideways as disc embeds in DJ booth!
                s_pos = [-0.45, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(1.38, 0.85, 1.08), rot=(0.18, 0.0, sf * 0.9), scale=(1.15, 1.15, 1.15))
                b_pos = [1.12, -0.05, 0.0]
                b_upper_loc = [lerp(0.06, 0.38, p5a), lerp(0.04, 0.32, p5a), lerp(0.40, 0.32, p5a)]
                b_upper_rot = [0.25 * p5a, 0.42 * p5a, 0.25 * p5a]
                wound_origin = (1.18, 0.05, 1.24)
                splash_strength = 1.20
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.65, -2.20, p5a), lerp(1.12, 1.34, p5a))
                cam_look = (1.15, 0.05, 1.36)
                fov = 38.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Bessie's bisected upper half tumbles onto the glowing neon DJ booth!
                s_pos = [-0.55, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(1.38, 0.85, 1.08), rot=(0.18, 0.0, 1.2), scale=(1.15, 1.15, 1.15))
                b_pos = [1.18, 0.12, 0.0]
                b_upper_loc = [lerp(0.38, 0.45, p5b), lerp(0.32, 0.95, p5b), lerp(0.32, 0.38, p5b)]
                b_upper_rot = [-1.25 * p5b, 0.45, 0.55]
                wound_origin = (1.28, 0.38, 1.22)
                splash_strength = 1.10
                cam_pos = (lerp(-0.40, 0.20, p5b), lerp(-3.65, -3.15, p5b), lerp(2.75, 2.30, p5b))
                cam_look = (1.25, 0.45, 1.18)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: Tight neon ECU on Bessie's bisected upper torso sprawled atop glowing DJ booth!
                s_pos = [-0.65, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(1.10, 0.98, 1.18), rot=(0.25, 0.18, 1.2), scale=(1.15, 1.15, 1.15))
                b_pos = [1.35, 0.25, 0.0]
                b_rot = [-1.42 * p5c, 0.0, -1.38]
                b_upper_loc = [0.28, 0.95, 1.12]
                b_upper_rot = [-1.35, 0.35, 0.45]
                wound_origin = (1.42, 0.95, 1.28)
                splash_strength = 1.05
                cam_pos = (lerp(0.85, 0.62, p5c), lerp(-2.35, -1.95, p5c), lerp(1.56, 1.48, p5c))
                cam_look = (1.38, 1.05, 1.22)
                fov = 36.0
                roll = -0.14
            else:
                # SHOT 6 FINALE: Bessie's upper torso sprawled clearly on top of glowing neon DJ booth!
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.82, 1.05, 1.18), rot=(0.25, 0.18, 1.2), scale=(1.15, 1.15, 1.15))
                b_pos = [1.42, 0.22, 0.32]
                b_rot = [-1.48, 0.0, -1.38]
                b_upper_loc = [0.18, 0.88, 1.05]
                b_upper_rot = [-1.32, 0.32, 0.42]
                pool_origin = (1.28, 0.25)

        # ---------------- 6. HARRY: CHOP SHOP CHOP (hook_winch) ----------------
        elif boss_id == "harry":
            winch = props.get("winch")
            cap = boss["extra"].get("cap")
            puff_origin = (1.22, 0.0, 1.45)
            puff_strength = 0.0 if f < 196.0 else 0.75

            if f < 196.0:
                # BEAT 1: Huge two-handed tow-hook SLAM deep into Harry's coverall chest!
                s_pos = [lerp(-0.22, -0.02, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.62, 0.0, 0.0], [-0.15, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.45, -0.35, 0.30], [-0.30, 0.0, 0.0]
                b_pos = [lerp(1.12, 1.24, p4), -0.02, 0.0]
                b_torso_rot = [-0.32 * p4, 0.0, 0.18 * p4]
                b_arm_l, b_arm_r = [-2.15, -0.5, 0.3], [-2.15, 0.5, -0.3]
                wound_origin = (b_pos[0] - 0.12, -0.02, 1.38)
                splash_strength = lerp(0.55, 1.15, p4)
                ang = lerp(-0.40, 0.36, p4)
                rad = lerp(3.10, 2.55, p4)
                cam_pos = (0.58 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.38, 1.62, p4))
                cam_look = (0.85, -0.02, 1.40)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: Overhead winch chain engages & violently HOISTS heavy bulldog Harry off his work boots!
                s_pos = [-0.35, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.95, 0, 0], [-1.85, -0.25, 0.25]
                weapon_scale = (0.001, 0.001, 0.001)
                hoist_z = lerp(0.0, 0.92, p5a)
                if winch:
                    _kf_tr(winch, frame, loc=(1.22, -0.02, 3.55 + hoist_z * 0.55))
                b_pos = [1.22, -0.02, hoist_z]
                b_rot = [0.22 * p5a, 0.15 * p5a, -1.25]
                b_hip_l, b_hip_r = [0.32, 0, 0], [-0.28, 0, 0]
                wound_origin = (1.22, -0.02, 1.38 + hoist_z)
                splash_strength = 1.15
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.75, -2.35, p5a), lerp(1.05, 1.42, p5a))
                cam_look = (1.05, -0.02, 1.55 + hoist_z * 0.6)
                fov = 40.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 garage view — Harry swings aloft on the taut steel winch chain!
                s_pos = [-0.55, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                hoist_z = lerp(0.92, 1.18, p5b)
                if winch:
                    _kf_tr(winch, frame, loc=(1.22, -0.02, 3.55 + hoist_z * 0.55))
                b_pos = [1.22 + math.sin(p5b * math.pi * 2.0) * 0.18, -0.02, hoist_z]
                b_rot = [0.28, math.sin(p5b * math.pi * 2.0) * 0.22, -1.15]
                wound_origin = (b_pos[0], -0.02, 1.42 + hoist_z)
                splash_strength = 1.10
                cam_pos = (lerp(-0.45, 0.15, p5b), lerp(-3.75, -3.25, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.12, -0.02, 1.85)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: Chain jerks hard — coveralls rip, red trucker cap flies off (Harry's face 100% in safe zone!)
                s_pos = [-0.65, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if winch:
                    _kf_tr(winch, frame, loc=(1.22, -0.02, 3.82))
                b_pos = [1.22, -0.02, 0.68]
                b_rot = [0.22, 0.12, -0.95]
                b_head_rot = [0.35 * p5c, 0.22 * p5c, 0.0]
                if cap:
                    _kf_tr(cap, frame, loc=(0.45 * p5c, -0.35 * p5c, 0.30 - 0.85 * p5c), rot=(p5c * 3.8, p5c * 2.6, 0.0))
                wound_origin = (1.22, -0.02, 1.98)
                splash_strength = 1.05
                cam_pos = (lerp(0.65, 0.42, p5c), lerp(-2.85, -2.42, p5c), lerp(1.62, 1.56, p5c))
                cam_look = (1.22, -0.02, 1.88)
                fov = 40.0
                roll = -0.14
            else:
                # SHOT 6 FINALE: Heavy bulldog Harry dangles limp from overhead winch chain (100% inside 2.39:1 safe zone!)
                weapon_scale = (0.001, 0.001, 0.001)
                sway = math.sin(p6 * math.pi * 2.0) * 0.07
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, 0.02, 3.68))
                b_pos = [1.28 + sway * 0.2, 0.02, 0.56]
                b_rot = [0.18, sway, -0.92]
                b_head_rot = [0.42, 0.20, 0.0]
                b_arm_l, b_arm_r = [-0.15, 0, 0.15], [-0.15, 0, -0.15]
                pool_origin = (1.28, 0.02)

        # ---------------- 7. IVY: LIGHTS OUT (lamp_voltage) ----------------
        elif boss_id == "ivy":
            smashed_shade = sonny.get("weapon_proj")
            xray = boss["extra"].get("xray_skeleton")
            puff_origin = (1.18, -0.04, 1.55)
            puff_strength = 0.0 if f < 196.0 else (1.15 if f < 292.0 else 0.72)

            # WCAG-safe smooth <=2Hz Cuphead X-ray skeleton pulse during electrocution (Shots 5A..5C)!
            xray_on = (196.0 <= f < 288.0) and (math.sin(f * 0.16) > 0.15)
            if xray:
                _kf_tr(xray, frame, scale=(1.05, 1.05, 1.05) if xray_on else (0.001, 0.001, 0.001))

            if f < 196.0:
                # BEAT 1: Overhead TWO-HANDED Tiffany lamp SMASH straight down onto Ivy's head!
                s_pos = [lerp(-0.22, -0.02, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [lerp(-2.55, -1.68, min(1.0, p4 * 3.0)), 0.0, 0.0], [-0.20, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-2.45, -1.62, min(1.0, p4 * 3.0)), -0.30, 0.28], [-0.25, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001) if p4 > 0.18 else (1.0, 1.0, 1.0)
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.12, -0.05, 1.88 - 0.10 * p4), rot=(0.25, 0.22, 0.35), scale=(1.15, 1.15, 1.15) if p4 > 0.15 else (0.001, 0.001, 0.001))
                b_pos = [1.12, -0.05, 0.0]
                b_pelvis_z = 0.88 - 0.10 * p4
                b_arm_l, b_arm_r = [-2.15, -0.65, 0.3], [-2.15, 0.65, -0.3]
                wound_origin = (1.12, -0.05, 1.85)
                splash_strength = lerp(0.45, 1.0, p4)
                gore_e = 180.0
                ang = lerp(-0.40, 0.36, p4)
                rad = lerp(3.15, 2.55, p4)
                cam_pos = (0.58 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.52, 1.75, p4))
                cam_look = (0.88, -0.05, 1.65)
                fov = lerp(40.0, 34.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: HIGH-VOLTAGE ELECTROCUTION seizure + crackling cyan bolts + X-ray skeleton!
                s_pos = [-0.52, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                jolt = math.sin(f * 0.9) * 0.08
                b_pos = [1.15 + jolt, -0.05, abs(jolt) * 0.5]
                b_torso_rot = [-0.22 + jolt * 2.0, jolt * 1.8, 0.0]
                b_arm_l, b_arm_r = [-2.35, -0.85, 0.35], [-2.35, 0.85, -0.35]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], -0.05, 1.82), rot=(0.25 + jolt, 0.25 - jolt, 0.4), scale=(1.15, 1.15, 1.15))
                wound_origin = (b_pos[0], -0.05, 1.65)
                splash_strength = 0.85
                gore_e = 260.0
                cam_pos = (lerp(1.85, 1.55, p5a), lerp(-2.75, -2.30, p5a), lerp(1.18, 1.42, p5a))
                cam_look = (1.12, -0.05, 1.55)
                fov = 38.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 wharf view — voltage surges down gown & feathered wings as smoke billows!
                s_pos = [-0.65, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                jolt = math.cos(f * 0.85) * 0.07
                b_pos = [1.18 + jolt, -0.05, 0.0]
                b_torso_rot = [-0.32, jolt * 2.2, 0.0]
                b_arm_l, b_arm_r = [-2.15, -0.95, 0.25], [-2.15, 0.95, -0.25]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], -0.05, 1.80), rot=(0.35, 0.18, 0.6), scale=(1.15, 1.15, 1.15))
                wound_origin = (b_pos[0], -0.05, 1.55)
                splash_strength = 0.90
                gore_e = 280.0
                cam_pos = (lerp(-0.40, 0.18, p5b), lerp(-3.65, -3.15, p5b), lerp(2.75, 2.30, p5b))
                cam_look = (1.12, -0.05, 1.45)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: Final voltage pop — Tiffany shade blasts off & Ivy collapses smoking!
                s_pos = [-0.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [1.22, -0.05, 0.0]
                b_rot = [-1.15 * p5c, 0.20 * p5c, -1.25]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.22 + 0.65 * p5c, -0.32 * p5c, lerp(1.80, 0.18, p5c)), rot=(p5c * 2.5, p5c * 1.8, 0.6), scale=(1.15, 1.15, 1.15))
                wound_origin = (1.22, -0.05, 1.42)
                splash_strength = 1.20
                gore_e = 220.0
                cam_pos = (lerp(0.65, 0.42, p5c), lerp(-2.35, -1.92, p5c), lerp(1.52, 1.42, p5c))
                cam_look = (1.22, -0.05, 1.38)
                fov = 34.0
                roll = -0.16
            else:
                # SHOT 6 FINALE: Charred smoking Ivy collapsed beside crooked shattered Tiffany shade & pearls!
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [1.38, 0.05, 0.34]
                b_rot = [-1.45, 0.20, -1.18]
                b_arm_l, b_arm_r = [-0.45, -0.75, 0.2], [-0.45, 0.75, -0.2]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.88, -0.35, 0.16), rot=(1.95, 0.65, 0.4), scale=(1.15, 1.15, 1.15))
                pool_origin = (1.38, 0.05)

        # ---------------- 8. KEWPIE: PERFECT 300 (launcher_rupture) ----------------
        else:
            bball = sonny.get("weapon_proj")
            m_flame = sonny.get("muzzle_flame")
            belly = boss["extra"].get("belly")
            r_flash = boss["extra"].get("rupture_flash")
            pins = props.get("pins", [])
            puff_origin = (1.25, -0.05, 1.25)
            # Also hide Kewpie's muzzle flame cleanly after Shot 5A
            if f >= 228.0 and m_flame:
                _kf_tr(m_flame, frame, scale=(0.001, 0.001, 0.001))
            if f >= 292.0 and r_flash:
                _kf_tr(r_flash, frame, scale=(0.001, 0.001, 0.001))
            if f < 258.0 and r_flash:
                _kf_tr(r_flash, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                # BEAT 1: Sonny braces cannon TWO-HANDED with recoil kickback & FIRES SPIKED BOWLING BALL #1 INTO KEWPIE'S GUT!
                recoil = math.exp(-max(0.0, f - 106.0) * 0.14) * 0.38
                s_pos = [-0.95 - recoil, 0.14, 0.0]
                s_torso_rot = [-0.25 * recoil, 0.0, 0.0]
                s_arm_r, s_fore_r = [-1.42 - recoil * 0.35, 0.0, 0.0], [-0.15, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.35 - recoil * 0.35, -0.38, 0.35], [-0.30, 0.0, 0.0]
                if m_flame:
                    fl = max(0.001, (1.0 - min(1.0, (f - 106.0) / 14.0)) * 1.45)
                    _kf_tr(m_flame, frame, scale=(fl, fl, fl))
                # Spiked bowling ball blasts across the gap and embeds deep into Kewpie's belly!
                ball_t = min(1.0, (f - 106.0) / 16.0)
                if bball:
                    _kf_tr(bball, frame, loc=(lerp(0.15, 1.10, ball_t), -0.04, 1.18), rot=(ball_t * 8.0, 0.0, 0.0),
                           scale=(1.05, 1.05, 1.05) if ball_t < 0.95 else (0.001, 0.001, 0.001))
                swell = lerp(1.0, 1.38, ease_out_cubic(max(0.0, (f - 114.0) / 82.0)))
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.08, 0.96 + (swell - 1.0) * 0.55))
                b_pos = [lerp(1.12, 1.28, p4), -0.05, 0.0]
                b_torso_rot = [-0.24 * p4, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.85, -0.55, 0.25], [-1.85, 0.55, -0.25]
                wound_origin = (b_pos[0] - 0.18, -0.05, 1.22)
                splash_strength = lerp(0.55, 1.05, p4)
                puff_strength = 0.85
                ang = lerp(-0.38, 0.36, p4)
                rad = lerp(3.45, 2.85, p4)
                cam_pos = (0.35 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.36, 1.56, p4))
                cam_look = (0.62, -0.05, 1.30)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.08, -0.14, p4)
            elif f < 228.0:
                # BEAT 2: BALL #2 BLAST! Kewpie swells HUGE under massive internal pressure!
                recoil = math.exp(-max(0.0, f - 203.0) * 0.18) * 0.32
                s_pos = [-0.95 - recoil, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.45, 0.0, 0.0], [-1.38, -0.38, 0.35]
                if m_flame:
                    fl = max(0.001, (1.0 - min(1.0, abs(f - 203.0) / 8.0)) * 1.35) if f >= 202.0 else 0.001
                    _kf_tr(m_flame, frame, scale=(fl, fl, fl))
                swell = lerp(1.38, 1.72, p5a)
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.12, 1.12 + p5a * 0.25))
                b_pos = [1.32, -0.05, 0.0]
                b_torso_rot = [-0.30, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.25, -0.75, 0.3], [-2.25, 0.75, -0.3]
                wound_origin = (1.18, -0.05, 1.25)
                splash_strength = 1.05
                puff_strength = 1.15
                cam_pos = (lerp(1.95, 1.65, p5a), lerp(-2.95, -2.50, p5a), lerp(1.12, 1.36, p5a))
                cam_look = (0.95, -0.05, 1.36)
                fov = 40.0
                roll = -0.14
            elif f < 258.0:
                # BEAT 3: High 3/4 boiler-room angle — Kewpie wobbles at maximum critical pressure!
                s_pos = [-1.05, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.40, 0.0, 0.0], [-1.35, -0.35, 0.35]
                wob = math.sin(f * 1.1) * 0.12
                if belly:
                    _kf_tr(belly, frame, scale=(1.78 + wob, 1.92 - wob, 1.42 + wob * 0.6))
                b_pos = [1.35, -0.05, 0.0]
                b_torso_rot = [-0.22, wob * 0.8, 0.0]
                wound_origin = (1.35, -0.05, 1.30)
                splash_strength = 0.85
                puff_strength = 1.45
                cam_pos = (lerp(-0.35, 0.20, p5b), lerp(-3.85, -3.35, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.28, 0.05, 1.30)
                fov = 44.0
                roll = -0.15
            elif f < 292.0:
                # BEAT 4 CLIMAX: PERFECT 300 STRIKE RUPTURE! Belly explodes, spiked bowling ball blasts through ALL 6 PINS!
                s_pos = [-1.05, 0.14, 0.0]
                if belly:
                    _kf_tr(belly, frame, scale=(lerp(1.85, 0.58, min(1.0, p5c * 3.0)), lerp(1.95, 0.45, min(1.0, p5c * 3.0)), lerp(1.42, 0.62, min(1.0, p5c * 3.0))))
                if r_flash:
                    rf = max(0.001, math.sin(min(1.0, p5c * 2.5) * math.pi) * 2.4)
                    _kf_tr(r_flash, frame, scale=(rf, rf, rf))
                if bball:
                    _kf_tr(bball, frame, loc=(lerp(1.35, 2.65, p5c), lerp(-0.05, 0.35, p5c), 0.24), rot=(0, p5c * 10.0, 0), scale=(1.15, 1.15, 1.15))
                # Scatter all 6 striped bowling pins in a dramatic PERFECT 300 STRIKE!
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    _kf_tr(
                        pin, frame,
                        loc=(1.82 + (idx // 2) * 0.30 + math.cos(ang_p) * p5c * 1.45,
                             0.30 + math.sin(ang_p) * p5c * 1.65,
                             math.sin(p5c * math.pi) * (0.75 + (idx % 3) * 0.25) + 0.12 * p5c),
                        rot=(p5c * (2.5 + idx * 0.6), p5c * (1.8 - idx * 0.4), idx * 0.7),
                    )
                b_pos = [1.35, -0.05, 0.0]
                b_rot = [-1.25 * p5c, 0.18 * p5c, -1.35]
                wound_origin = (1.35, -0.05, 1.25)
                splash_strength = 1.45
                puff_strength = 1.60
                cam_pos = (lerp(0.65, 0.38, p5c), lerp(-2.65, -2.25, p5c), lerp(1.52, 1.42, p5c))
                cam_look = (1.58, 0.12, 1.20)
                fov = 38.0
                roll = -0.16
            else:
                # SHOT 6 FINALE: Deflated Kewpie sprawled amidst scattered striped pins & smoking spiked bowling ball!
                if belly:
                    _kf_tr(belly, frame, scale=(0.58, 0.45, 0.62))
                if bball:
                    _kf_tr(bball, frame, loc=(2.42, 0.28, 0.20), rot=(0, 10.5, 0), scale=(1.15, 1.15, 1.15))
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    _kf_tr(pin, frame, loc=(1.82 + (idx // 2) * 0.30 + math.cos(ang_p) * 1.45, 0.30 + math.sin(ang_p) * 1.65, 0.11), rot=(1.55, 0.4 * idx, idx * 0.7))
                b_pos = [1.45, 0.08, 0.34]
                b_rot = [-1.48, 0.18, -1.28]
                pool_origin = (1.45, 0.08)

        # =====================================================================
        # SHOT 6 HERO FINALE TABLEAU (sf >= 292): WORKING CHEEK TOWEL WIPE + STAMP SAFE ZONE!
        # =====================================================================
        if f >= 292.0:
            # Sonny relaxes foreground-left, facing 3/4 toward camera, genuinely raising left forearm & frayed burgundy
            # towel ACROSS HIS CHEEK/SNOUT (negative X swings arm forward -Y and bends elbow up to face!)
            s_pos = [lerp(-0.55, -1.12, ease_out_cubic(min(1.0, p6 * 1.4))), 0.32, 0.0]
            s_yaw = 0.62  # Heroic 3/4 camera turn!
            s_pelvis_z = 0.78
            s_hip_l, s_knee_l = [-0.08, 0.0, 0.0], [0.14, 0.0, 0.0]
            s_hip_r, s_knee_r = [0.10, 0.0, 0.0], [0.14, 0.0, 0.0]
            s_torso_rot = [-0.04, 0.0, 0.0]
            s_head_rot = [-0.08, 0.0, -0.14]
            # Right weapon arm drops relaxed & cool at his side (or launcher resting over shoulder for Kewpie!)
            if boss_id == "kewpie":
                s_arm_r, s_fore_r = [-2.25, 0.18, 0.0], [-0.95, 0.0, 0.0]
            else:
                s_arm_r, s_fore_r = [-0.28, 0.12, 0.0], [-0.35, 0.0, 0.0]

            # REAL WORKING CHEEK TOWEL WIPE!
            s_wipe = clamp01((f - 300.0) / 38.0)
            if s_wipe > 0.01:
                wipe_osc = math.sin(s_wipe * math.pi * 2.5) * 0.22
                # Negative X raises upper arm forward & up toward chin; negative forearm X bends hand straight to cheek!
                s_arm_l = [-1.18 + wipe_osc * 0.15, 0.32, 0.25 + wipe_osc * 0.35]
                s_fore_l = [-1.42, 0.38, -0.15 + wipe_osc * 0.4]
            else:
                s_arm_l, s_fore_l = [-0.45, 0.15, 0.0], [-0.55, 0.0, 0.0]

            splash_strength = max(0.0, 1.0 - (f - 292.0) / 20.0)
            # Heroically BRIGHTENED lighting for finale tableau (never fading to dark!)
            key_e = lerp(1180.0, 1260.0, p6)
            rim_e = (1380.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 1080.0)
            gore_e = 65.0

            # Compose Shot 6 camera so Sonny (left) + Boss kill aftermath (right) sit CLEANLY in y = 14%..58%
            # (ABOVE the runtime FATALITY stamp at y = 59%..78%) with the crimson pool anchoring below!
            look_z = 1.25 if boss_id in ("desi", "tippi", "harry") else 0.96
            cam_pos = (lerp(-0.25, -0.58, p6), lerp(-3.65, -4.55, p6), lerp(1.32, 1.56, p6))
            cam_look = (lerp(0.32, 0.18, p6), 0.12, lerp(look_z, look_z - 0.12, p6))
            fov = lerp(42.0, 44.0, p6)
            roll = lerp(0.03, 0.0, p6)
            fstop = 6.3

    # =====================================================================
    # APPLY ALL KEYFRAMES (CAMERA, SONNY, BOSS, LIGHTS, GORE)
    # =====================================================================
    aim_camera(cam, cam_pos, cam_look, roll, fov, fstop=fstop if 'fstop' in locals() else 5.6)
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    cam.data.keyframe_insert("lens", frame=frame)
    cam.data.dof.keyframe_insert("focus_distance", frame=frame)
    cam.data.dof.keyframe_insert("aperture_fstop", frame=frame)

    # Sonny keyframes
    _kf_tr(sonny["root"], frame, loc=s_pos, rot=(0.0, 0.0, s_yaw))
    _kf_tr(sonny["pelvis"], frame, loc=(0.0, 0.0, s_pelvis_z), scale=s_pelvis_scale)
    _kf_tr(sonny["torso"], frame, rot=s_torso_rot)
    _kf_tr(sonny["chest"], frame, rot=s_chest_rot)
    _kf_tr(sonny["head"], frame, rot=s_head_rot)
    _kf_tr(sonny["jaw"], frame, rot=(0.05 + s_snarl * 0.44, 0.0, 0.0))
    for lid in (sonny["eye_l_lid"], sonny["eye_r_lid"]):
        _kf_tr(lid, frame, rot=(0.24 + s_snarl * 0.30, 0.0, 0.0))
    _kf_tr(sonny["brow_l"], frame, rot=(0.0, 0.18 + s_snarl * 0.42, 0.14))
    _kf_tr(sonny["brow_r"], frame, rot=(0.0, -(0.18 + s_snarl * 0.42), -0.14))
    ear_swing = math.sin(f * 0.16) * 0.12 + (0.28 if 106.0 <= f < 292.0 else 0.0)
    _kf_tr(sonny["ear_l"], frame, rot=(ear_swing, 0.12, 0.0))
    _kf_tr(sonny["ear_r"], frame, rot=(ear_swing, -0.12, 0.0))

    _kf_tr(sonny["hip_l"], frame, rot=s_hip_l)
    _kf_tr(sonny["knee_l"], frame, rot=s_knee_l)
    _kf_tr(sonny["hip_r"], frame, rot=s_hip_r)
    _kf_tr(sonny["knee_r"], frame, rot=s_knee_r)
    _kf_tr(sonny["arm_r"], frame, rot=s_arm_r)
    _kf_tr(sonny["forearm_r"], frame, rot=s_fore_r)
    _kf_tr(sonny["arm_l"], frame, rot=s_arm_l)
    _kf_tr(sonny["forearm_l"], frame, rot=s_fore_l)
    _kf_tr(sonny["weapon"], frame, scale=weapon_scale)
    _kf_tr(sonny["weapon_glint"], frame, scale=(glint_scale, glint_scale, glint_scale), rot=(0.0, f * 0.18, 0.0))
    _kf_tr(sonny["wipe_towel"], frame, scale=(1.15, 1.15, 1.15) if s_wipe > 0.01 else (0.001, 0.001, 0.001))
    _kf_tr(sonny["hip_towel"], frame, scale=(0.001, 0.001, 0.001) if s_wipe > 0.01 else (1.0, 1.0, 1.0))

    # Boss keyframes
    _kf_tr(boss["root"], frame, loc=b_pos, rot=b_rot)
    _kf_tr(boss["pelvis"], frame, loc=(0.0, 0.0, b_pelvis_z))
    _kf_tr(boss["torso"], frame, rot=b_torso_rot)
    _kf_tr(boss["upper_chest"], frame, loc=b_upper_loc, rot=b_upper_rot)
    _kf_tr(boss["head"], frame, rot=b_head_rot)
    _kf_tr(boss["jaw"], frame, rot=(0.06 + b_terror * 0.56, 0.0, 0.0))
    for lid in (boss["eye_l_lid"], boss["eye_r_lid"]):
        _kf_tr(lid, frame, rot=(max(-0.55, 0.16 - b_terror * 0.70), 0.0, 0.0))
    p_sc = lerp(1.0, 0.58, b_terror)
    for pup in (boss["eye_l_pupil"], boss["eye_r_pupil"]):
        _kf_tr(pup, frame, scale=(p_sc, p_sc, p_sc))
    _kf_tr(boss["hip_l"], frame, rot=b_hip_l)
    _kf_tr(boss["knee_l"], frame, rot=b_knee_l)
    _kf_tr(boss["hip_r"], frame, rot=b_hip_r)
    _kf_tr(boss["knee_r"], frame, rot=b_knee_r)
    _kf_tr(boss["arm_l"], frame, rot=b_arm_l)
    _kf_tr(boss["forearm_l"], frame, rot=b_fore_l)
    _kf_tr(boss["arm_r"], frame, rot=b_arm_r)
    _kf_tr(boss["forearm_r"], frame, rot=b_fore_r)

    # Lights
    for lname, val in (("Light_KeySpot", key_e), ("Light_CrimsonRim", rim_e), ("Light_GoreUnder", gore_e)):
        if lname in stage:
            stage[lname].data.energy = val
            stage[lname].data.keyframe_insert("energy", frame=frame)

    # Gore & Boss VFX
    gore.keyframe_at(
        frame=frame,
        sf=f,
        warped_sec=warped,
        origin=wound_origin,
        pool_origin=pool_origin,
        pool_radius=pool_radius,
        splash_strength=splash_strength,
        splatter_body=splatter_body,
        splatter_cheek=splatter_cheek,
        splatter_boss=splatter_boss,
        puff_origin=puff_origin,
        puff_strength=puff_strength,
    )
