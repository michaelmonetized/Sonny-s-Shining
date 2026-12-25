"""
Round 3 AAA: 8 Bespoke Multi-Beat Mortal Kombat × 1930s Cuphead Kill Choreographies + Per-Boss Camera Director.

Every boss executes its canonical `killKind` across the 4 exact WebAudio impact beats
(`106`, `203`, `235`, `265`, collapse `296`, FATALITY stamp `312`) using its signature weapon
AND interactive 3D venue props, with:
- Distinct per-boss camera shot plans across ALL shots (1, 2A, 2B, 3, 4, 5A, 5B, 5C, 6)
- Visible gripping weapon-to-wound contact on Beats 1–2 (ZERO two-palm belly shoves!)
- Active multi-phase Beat 1 slow-mo (hitstop -> weapon wrench -> boss squash/recoil -> wind-up)
- Contrasting hero-reverse Shot 5A cutting across axis to break jump cuts
- Crisp 6-tick hitstop holds with camera punch + decaying shake
- Unmistakable dead-boss poses (X-eyes, slumped necks/limbs, visible gantry hook/chain, clothesline noose,
  sternum impale, DJ-booth bisected torso, grounded fallen hats/slippers)
- Real Shot 6 cheek blood-streak wipe with folded light cloth rag & contrapposto stance,
  strictly composed inside the 2.39:1 letterbox (y=10..90%) & clear of the FATALITY stamp (y=58.9..78.1%).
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

    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = max(0.5, direction.length)
    cam.data.dof.aperture_fstop = fstop


def _impact_shake(f: float, beats=(106.0, 203.0, 235.0, 265.0)) -> tuple[float, float, float]:
    """Subtle decaying camera punch (dx, dz, dfov) right after each hitstop release!"""
    for b in beats:
        dt = f - b
        if 0.0 <= dt < 12.0:
            if dt < 6.0:
                return (0.0, 0.0, -2.8)
            decay = math.exp(-(dt - 6.0) * 0.45)
            dx = math.sin(dt * 3.1) * 0.032 * decay
            dz = math.cos(dt * 2.7) * 0.028 * decay
            return (dx, dz, -1.8 * decay)
    return (0.0, 0.0, 0.0)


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
    """Evaluates and keyframes the complete per-boss Round 3 AAA shot, rig pose, props, lights & gore."""
    f = max(0.0, min(float(fatal_frames), sf))
    warped = eval_warped_time(f, fatal_frames)
    props = stage.get("props", {})

    # --- Default Rig State ---
    s_pos = [-1.45, 0.14, 0.0]
    s_yaw = 1.38
    s_pelvis_z = 0.78
    s_pelvis_scale = (1.0, 1.0, 1.0)
    s_torso_rot = [0.0, 0.0, 0.0]
    s_chest_rot = [0.0, 0.0, 0.0]
    s_head_rot = [0.0, 0.0, 0.0]
    s_snarl = 0.25
    s_hip_l, s_knee_l = [-0.14, 0.0, 0.0], [0.24, 0.0, 0.0]
    s_hip_r, s_knee_r = [0.16, 0.0, 0.0], [0.22, 0.0, 0.0]
    s_arm_r, s_fore_r = [-0.65, 0.0, 0.0], [-0.45, 0.0, 0.0]
    s_arm_l, s_fore_l = [-0.35, 0.15, 0.0], [-0.55, 0.0, 0.0]
    s_wipe = 0.0
    weapon_scale = (1.0, 1.0, 1.0)
    glint_scale = 0.001

    # Boss default pose
    b_pos = [1.18, -0.05, 0.0]
    b_rot = [0.0, 0.0, -1.38]
    b_pelvis_z = 0.80 if boss_id not in ("charlie", "ivy") else (0.68 if boss_id == "charlie" else 0.88)
    b_pelvis_scale = (1.0, 1.0, 1.0)
    b_torso_rot = [0.0, 0.0, 0.0]
    b_upper_loc = [0.0, 0.0, 0.40 if boss_id != "kewpie" else 0.56]
    b_upper_rot = [0.0, 0.0, 0.0]
    b_head_rot = [0.0, 0.0, 0.0]
    b_terror = 0.20
    b_dead = False
    b_arm_l, b_fore_l = [-0.40, 0.0, 0.15], [-0.50, 0.0, 0.0]
    b_arm_r, b_fore_r = [-0.40, 0.0, -0.15], [-0.50, 0.0, 0.0]
    b_hip_l, b_knee_l = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
    b_hip_r, b_knee_r = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]

    # Lighting & Gore defaults
    key_e = 1380.0
    rim_e = 1520.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 1080.0
    gore_e = 42.0
    wound_origin = (1.08, -0.05, 1.38)
    pool_origin = (1.35, 0.18)
    pool_radius = 0.001 if f < 108.0 else lerp(0.42, 2.05, ease_out_cubic((f - 108.0) / 185.0))
    splash_strength = 0.0
    splatter_body = 0.0 if f < 106.0 else clamp01((f - 106.0) / 55.0)
    splatter_cheek = 0.0 if f < 112.0 else (clamp01((f - 112.0) / 36.0) if f < 312.0 else max(0.0, 1.0 - (f - 312.0) / 34.0))
    splatter_boss = 0.0 if f < 106.0 else clamp01((f - 106.0) / 36.0)
    puff_origin = None
    puff_strength = 0.0

    boss_face_z = {
        "bertie": 1.88, "charlie": 1.56, "desi": 1.88, "tippi": 1.84,
        "bessie": 1.80, "harry": 1.84, "ivy": 1.92, "kewpie": 1.82,
    }.get(boss_id, 1.84)

    # Zero-key world-space impact/death props before contact so Blender NEVER leaks them early!
    if f < 106.0:
        for k_hide in ("planted_pole", "weapon_proj", "muzzle_flame"):
            if k_hide in sonny:
                _kf_tr(sonny[k_hide], frame, loc=(0.0, 0.0, -6.0), scale=(0.001, 0.001, 0.001))
        for k_hide in ("rupture_flash", "xray_skeleton", "crab_core", "cut_cap", "impale_collar", "hook_wound", "dropped_slippers", "top_hat_floor", "cap_floor"):
            if k_hide in boss["extra"]:
                _kf_tr(boss["extra"][k_hide], frame, scale=(0.001, 0.001, 0.001))
        if "noose" in props:
            _kf_tr(props["noose"], frame, scale=(0.001, 0.001, 0.001))
        if "foot_slippers" in boss["extra"]:
            for sl in boss["extra"]["foot_slippers"]:
                _kf_tr(sl, frame, scale=(1.0, 1.0, 1.0))

    # =====================================================================
    # ACTS 1–3 (Shots 1, 2A, 2B, 3) — PER-BOSS CAMERA PLANS & SIGNATURE STANCES!
    # =====================================================================
    if f < 42.0:
        # SHOT 1 (0..42): Athletic stride push-in with distinct per-boss camera height, lens & Sonny weapon carry!
        t = ease_out_cubic(f / 42.0)
        stride = math.sin(t * math.pi * 2.0)
        s_pos = [lerp(-1.95, -1.24, t), 0.14, abs(stride) * 0.045]
        s_pelvis_z = 0.78 - abs(stride) * 0.03
        s_hip_l = [-0.15 - stride * 0.42, 0.0, 0.0]
        s_knee_l = [0.22 + max(0.0, stride) * 0.45, 0.0, 0.0]
        s_hip_r = [-0.15 + stride * 0.42, 0.0, 0.0]
        s_knee_r = [0.22 + max(0.0, -stride) * 0.45, 0.0, 0.0]
        s_torso_rot = [0.14 + t * 0.10, 0.0, -0.10 * stride]
        s_chest_rot = [0.06, 0.0, 0.12 * stride]
        s_snarl = lerp(0.20, 0.58, t)

        # Bespoke weapon carry stance per boss (NO copy-pasted idle hold!)
        if boss_id == "charlie":
            s_arm_r, s_fore_r = [lerp(-1.85, -2.35, t), 0.18, 0.0], [-0.45, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.75, -0.25, 0.25], [-0.95, 0.0, 0.0]
        elif boss_id == "kewpie":
            # Launcher hoisted heroically on Sonny's right shoulder!
            s_arm_r, s_fore_r = [-1.75, 0.20, 0.10], [-0.65, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.45, -0.45, 0.45], [-0.65, 0.0, 0.0]
        elif boss_id == "tippi":
            # Fencing en-garde spear poise!
            s_arm_r, s_fore_r = [-1.35, 0.15, 0.0], [-0.20, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.15, -0.55, 0.42], [-0.60, 0.0, 0.0]
        elif boss_id == "bessie":
            # Spinning vinyl cocked back sidearm ready to whip!
            s_arm_r, s_fore_r = [-0.85, -0.55, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.95, 0.25, 0.0], [-0.65, 0.0, 0.0]
        elif boss_id == "ivy":
            # Tiffany lamp brandished overhead!
            s_arm_r, s_fore_r = [lerp(-1.55, -2.15, t), 0.10, 0.0], [-0.40, 0.0, 0.0]
            s_arm_l, s_fore_l = [lerp(-1.45, -1.95, t), -0.35, 0.25], [-0.45, 0.0, 0.0]
        elif boss_id == "desi":
            # Garrote stretched taut between both gloves!
            s_arm_r, s_fore_r = [-1.38, 0.12, 0.0], [-0.30, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.32, -0.32, 0.25], [-0.35, 0.0, 0.0]
        elif boss_id == "harry":
            # Heavy steel hook slung menacingly low & swinging!
            s_arm_r, s_fore_r = [-0.65 - t * 0.45, 0.18, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.55, 0.22, 0.0], [-0.85, 0.0, 0.0]
        else:
            # Bertie: jagged emerald bottle thrust forward aggressively!
            s_arm_r, s_fore_r = [lerp(-1.10, -1.52, t), 0.0, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.75, 0.18, 0.0], [-0.95, 0.0, 0.0]

        b_terror = lerp(0.15, 0.42, t)
        b_arm_l, b_fore_l = [-0.95 - t * 0.35, -0.25, 0.20], [-0.85, 0.0, 0.0]
        b_arm_r, b_fore_r = [-0.95 - t * 0.35, 0.25, -0.20], [-0.85, 0.0, 0.0]

        # Per-boss tailored Shot 1 framing!
        s1_plans = {
            "bertie":  ((-2.6, -4.9, 0.88), (-1.4, -3.5, 1.32), 48.0, 40.0, -0.09),
            "charlie": ((-1.8, -5.2, 1.65), (-0.9, -3.6, 1.48), 46.0, 38.0, -0.04),
            "desi":    ((-2.5, -5.0, 0.85), (-1.2, -3.7, 1.55), 50.0, 42.0, -0.08),
            "tippi":   ((-2.1, -5.2, 0.78), (-1.1, -3.6, 1.25), 48.0, 40.0, 0.06),
            "bessie":  ((-1.6, -4.8, 1.35), (-0.8, -3.5, 1.42), 46.0, 38.0, -0.07),
            "harry":   ((-2.7, -5.1, 0.92), (-1.5, -3.7, 1.36), 48.0, 40.0, -0.06),
            "ivy":     ((-1.9, -5.2, 1.15), (-1.0, -3.7, 1.52), 46.0, 39.0, 0.05),
            "kewpie":  ((-2.4, -5.1, 0.96), (-1.3, -3.6, 1.34), 48.0, 41.0, -0.08),
        }
        p0, p1, f0, f1, rl0 = s1_plans[boss_id]
        cam_pos = (lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t), lerp(p0[2], p1[2], t))
        cam_look = (lerp(0.05, 0.20, t), 0.08, lerp(1.26, 1.36, t))
        fov = lerp(f0, f1, t)
        roll = lerp(rl0, rl0 * 0.4, t)
        fstop = 6.3

    elif f < 56.0:
        # SHOT 2A (42..56): Per-boss tailored Sonny snarl CU — DISTINCT angle, roll, lens & expression per venue!
        t = ease_out_cubic((f - 42.0) / 14.0)
        s_pos = [-1.20, 0.14, 0.0]
        s_torso_rot = [0.16, 0.0, 0.0]
        s_snarl = lerp(0.55, 1.0, t)
        s_arm_r, s_fore_r = [-0.72, 0.15, 0.0], [-0.45, 0.0, 0.0]
        # Per-boss unique Shot 2A framing & head tilt (distinct Dutch/low/high angles per venue!)
        s2a_plans = {
            "bertie":  (1.14, (-0.08, 0.0, -0.12), (0.36, -1.62, 1.28), (0.14, -1.36, 1.38), 35.0, 29.0, 0.12),
            "charlie": (1.26, (0.12, 0.0, -0.16),  (0.10, -1.78, 1.98), (-0.06, -1.48, 1.88), 36.0, 30.0, -0.10),
            "desi":    (1.08, (-0.12, 0.0, 0.10),  (0.45, -1.52, 1.24), (0.20, -1.30, 1.36), 37.0, 31.0, 0.14),
            "tippi":   (1.28, (0.06, 0.0, -0.14),  (-0.22, -1.68, 1.32), (-0.32, -1.42, 1.44), 34.0, 28.0, -0.12),
            "bessie":  (1.10, (-0.04, 0.0, 0.15),  (0.40, -1.66, 1.86), (0.18, -1.40, 1.76), 35.0, 30.0, 0.11),
            "harry":   (1.30, (-0.10, 0.0, -0.08), (0.16, -1.72, 1.22), (-0.04, -1.44, 1.34), 36.0, 30.0, -0.13),
            "ivy":     (1.18, (0.10, 0.0, -0.14),  (0.44, -1.58, 1.92), (0.20, -1.34, 1.80), 35.0, 29.0, 0.09),
            "kewpie":  (1.22, (-0.06, 0.0, 0.12),  (-0.04, -1.64, 1.34), (-0.18, -1.38, 1.46), 36.0, 30.0, -0.11),
        }
        syaw, hrot, c0, c1, fv0, fv1, rl = s2a_plans[boss_id]
        s_yaw = syaw
        s_head_rot = [hrot[0] + t * 0.07, hrot[1], hrot[2]]
        cam_pos = (lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t))
        cam_look = (-0.98, 0.10, 1.56)
        fov = lerp(fv0, fv1, t)
        roll = rl
        fstop = 4.0
        key_e = 1480.0

    elif f < 72.0:
        # SHOT 2B (56..72): Hero Weapon Macro Insert — pulled back 14% so Sonny's eyes stay BELOW y=16% and glint sits dead-center-right!
        t = ease_out_cubic((f - 56.0) / 16.0)
        s_pos = [-1.18, 0.14, 0.0]
        s_yaw = 1.36
        s_snarl = 1.0
        # Angle weapon cleanly across middle-right safe zone (NEVER clipping top-right corner!)
        s_arm_r = [-1.38 - t * 0.16, -0.06, 0.0]
        s_fore_r = [-0.22, 0.0, 0.0]
        s_arm_l = [-1.12, -0.42, 0.35] if boss_id in ("desi", "tippi", "kewpie", "charlie") else [-0.62, 0.18, 0.0]
        s_fore_l = [-0.55, 0.0, 0.0]
        glint_scale = max(0.001, math.sin(t * math.pi) * 1.38)

        w_look_x = -0.18 if boss_id in ("tippi", "kewpie") else -0.34
        w_look_z = 1.46 if boss_id in ("charlie", "ivy", "harry") else 1.38
        cam_pos = (lerp(0.74, 0.56, t), lerp(-2.02, -1.72, t), lerp(1.40, 1.46, t))
        cam_look = (w_look_x, 0.06, w_look_z)
        fov = lerp(42.0, 36.0, t)
        roll = -0.06 if boss_id not in ("tippi", "bessie") else 0.06
        fstop = 4.2
        key_e = 1520.0

    elif f < 106.0:
        # SHOT 3 (72..106): AMPLIFIED TRUE VERTIGO DOLLY-ZOOM (60° -> 24°) + BESPOKE PER-BOSS TERROR ACTING!
        t = ease_in_out_quad((f - 72.0) / 34.0)
        fov = lerp(60.0, 24.0, t)
        base_tan = math.tan(math.radians(60.0) / 2.0)
        cur_tan = math.tan(math.radians(fov) / 2.0)
        dist = 1.58 * (base_tan / cur_tan)
        cam_dir = Vector((-0.60, -0.80, 0.03)).normalized()
        look_pt = Vector((1.10, -0.05, boss_face_z - 0.05))
        c_pt = look_pt + cam_dir * dist
        cam_pos = (c_pt.x, c_pt.y, c_pt.z)
        cam_look = (look_pt.x, look_pt.y, look_pt.z)
        roll = lerp(0.03, 0.10, t)
        fstop = 4.5

        b_rot = [0.0, 0.0, -1.18]
        b_terror = lerp(0.45, 1.0, t)
        b_head_rot = [-0.08 - t * 0.14, 0.0, 0.0]

        # Unique per-boss terror acting (NO shared raised-arms template!)
        if boss_id == "charlie":
            b_arm_l, b_fore_l = [-1.85 - t * 0.45, 0.25, 0.35], [-1.15, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.85 - t * 0.45, -0.25, -0.35], [-1.15, 0.0, 0.0]
        elif boss_id == "desi":
            # Clutches silk collar & shrinks back!
            b_arm_l, b_fore_l = [-1.25, 0.55, 0.35], [-1.55, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.25, -0.55, -0.35], [-1.55, 0.0, 0.0]
            b_torso_rot = [-0.14 * t, 0.0, 0.0]
        elif boss_id == "tippi":
            # Wraps arms & flares wings defensively!
            b_arm_l, b_fore_l = [-1.35, 0.45, 0.45], [-1.20, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.55, -0.35, -0.25], [-0.85, 0.0, 0.0]
        elif boss_id == "bessie":
            # Hands fly up clutching her studio headphones!
            b_arm_l, b_fore_l = [-2.05, -0.35, 0.25], [-1.35, 0.0, 0.0]
            b_arm_r, b_fore_r = [-2.05, 0.35, -0.25], [-1.35, 0.0, 0.0]
        elif boss_id == "kewpie":
            # Backs up clutching his mustard belly!
            b_pos = [1.18 + t * 0.18, -0.05, 0.0]
            b_arm_l, b_fore_l = [-0.95, 0.45, 0.35], [-1.25, 0.0, 0.0]
            b_arm_r, b_fore_r = [-0.95, -0.45, -0.35], [-1.25, 0.0, 0.0]
        else:
            b_arm_l, b_fore_l = [-1.45 - t * 0.65, -0.35, 0.25], [-0.95, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.45 - t * 0.65, 0.35, -0.25], [-0.95, 0.0, 0.0]

        # Sonny coils into massive squash-and-stretch anticipation wind-up!
        antic = ease_in_cubic(max(0.0, (t - 0.35) / 0.65))
        s_pos = [lerp(-1.18, -1.52, antic), 0.14, 0.0]
        s_pelvis_z = lerp(0.78, 0.66, antic)
        s_pelvis_scale = (1.0 + antic * 0.10, 1.0 + antic * 0.10, 1.0 - antic * 0.10)
        s_torso_rot = [-0.30 * antic, 0.0, 0.48 * antic]
        s_chest_rot = [-0.14 * antic, 0.0, 0.28 * antic]
        s_hip_l, s_knee_l = [-0.55 * antic, 0, 0], [0.85 * antic, 0, 0]
        s_hip_r, s_knee_r = [0.40 * antic, 0, 0], [0.55 * antic, 0, 0]
        s_arm_r, s_fore_r = [lerp(-1.55, -2.65, antic), 0.25 * antic, 0.0], [-0.55, 0, 0]

    # =====================================================================
    # ACTS 4–6 (Shots 4, 5A, 5B, 5C, 6): 8 BESPOKE MORTAL KOMBAT KILL STORIES!
    # =====================================================================
    else:
        # 6-tick crisp hitstops at 106..112, 203..208, 235..240, 265..270!
        p4 = ease_out_cubic(max(0.0, (f - 112.0) / 84.0)) if f < 196.0 else 1.0
        p5a = ease_out_cubic(max(0.0, (f - 208.0) / 20.0)) if f < 228.0 else (1.0 if f >= 228.0 else 0.0)
        p5b = ease_out_cubic(max(0.0, (f - 240.0) / 18.0)) if f < 258.0 else (1.0 if f >= 258.0 else 0.0)
        p5c = ease_out_cubic(max(0.0, (f - 270.0) / 22.0)) if f < 292.0 else (1.0 if f >= 292.0 else 0.0)
        p6 = ease_in_out_quad(max(0.0, (f - 292.0) / max(1.0, fatal_frames - 292.0))) if f >= 292.0 else 0.0

        # Active multi-phase Beat 1 wrench & boss squash-stretch impulse (breaks the Round 2 1.5s freeze!)
        b1_hit = math.exp(-max(0.0, f - 106.0) * 0.16)
        b1_wrench = math.sin(p4 * math.pi)
        b_pelvis_scale = (1.0 + 0.14 * b1_hit, 1.0 + 0.14 * b1_hit, 1.0 - 0.12 * b1_hit)

        s_snarl = 1.0 if f < 292.0 else 0.12
        b_terror = 1.0 if f < 265.0 else 0.15
        b_dead = f >= 265.0

        # Athletic lunge base with animated spine twist!
        s_pelvis_z = 0.72
        s_hip_l, s_knee_l = [-0.66, 0.0, 0.0], [0.86, 0.0, 0.0]
        s_hip_r, s_knee_r = [0.50, 0.0, 0.0], [0.24, 0.0, 0.0]
        s_torso_rot = [0.30, 0.0, -0.24 - 0.16 * b1_wrench]
        s_chest_rot = [0.10, 0.0, -0.18 - 0.20 * b1_wrench]

        # ---------------- 1. BERTIE: LAST CALL (bottle_barrel) ----------------
        if boss_id == "bertie":
            barrel = props.get("barrel")
            if f < 196.0:
                # BEAT 1: Sonny stays back at x=-0.52 so JAGGED EMERALD BOTTLE visibly plunges & twists into Bertie's chest!
                s_pos = [lerp(-0.56, -0.34, p4), 0.14, 0.0]
                s_arm_r = [-1.52 - 0.25 * b1_wrench, 0.18 * b1_wrench, 0.0]
                s_fore_r = [-0.14 - 0.20 * b1_wrench, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.65, 0.35, 0.0], [-0.95, 0.0, 0.0]
                b_pos = [lerp(1.16, 1.42, p4), -0.02, 0.0]
                b_torso_rot = [-0.22 - p4 * 0.28 - 0.12 * b1_wrench, 0.0, 0.18 * p4]
                b_head_rot = [-0.20 - p4 * 0.22, 0.0, 0.0]
                b_arm_l, b_fore_l = [-1.85 - 0.35 * b1_wrench, -0.55, 0.35], [-0.65, 0.0, 0.0]
                b_arm_r, b_fore_r = [-1.85 - 0.35 * b1_wrench, 0.55, -0.35], [-0.65, 0.0, 0.0]
                wound_origin = (b_pos[0] - 0.34, -0.04, 1.42)
                splash_strength = lerp(0.65, 1.15, p4)
                # Low worm's-eye speakeasy push-in keeping BOTH faces + green bottle 100% inside 2.39:1!
                ang = lerp(-0.34, 0.28, p4)
                rad = lerp(3.75, 3.25, p4)
                cam_pos = (0.42 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.12, 1.42, p4))
                cam_look = (0.58, 0.0, 1.48)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.08, -0.13, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse from screen-left!): Sonny rips bottle upward across Bertie's vest!
                s_pos = [-0.30, 0.14, 0.0]
                s_torso_rot = [0.22 - p5a * 0.32, 0.0, -0.35 + p5a * 0.55]
                s_arm_r, s_fore_r = [lerp(-1.45, -2.55, p5a), 0.14, 0.0], [-0.18, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.55, 0.30, 0.0], [-0.85, 0.0, 0.0]
                b_pos = [lerp(1.42, 1.62, p5a), 0.12, 0.0]
                b_torso_rot = [-0.42 - p5a * 0.22, 0.0, 0.22]
                b_arm_l, b_arm_r = [-2.35, -0.55, 0.3], [-2.35, 0.55, -0.3]
                wound_origin = (b_pos[0] - 0.22, 0.08, 1.56)
                splash_strength = 1.15
                cam_pos = (lerp(-1.55, -1.20, p5a), lerp(-2.95, -2.55, p5a), lerp(0.95, 1.18, p5a))
                cam_look = (0.78, 0.08, 1.54)
                fov = 40.0
                roll = 0.10
            elif f < 258.0:
                # BEAT 3: High 3/4 dynamic crane — Sonny haymakers Bertie soaring toward the oak barrel!
                s_pos = [lerp(-0.15, 0.25, p5b), 0.14, 0.0]
                s_torso_rot = [0.38, 0.0, -0.45]
                s_arm_l, s_fore_l = [-1.68, -0.25, 0.0], [-0.15, 0.0, 0.0]
                s_arm_r, s_fore_r = [-0.45, 0.25, 0.0], [-0.55, 0.0, 0.0]
                b_pos = [lerp(1.62, 1.92, p5b), lerp(0.12, 0.55, p5b), math.sin(p5b * math.pi) * 0.55]
                b_rot = [lerp(0.0, -1.10, p5b), 0.0, -1.38]
                wound_origin = (b_pos[0], b_pos[1], 1.25)
                splash_strength = 1.0
                cam_pos = (lerp(-0.35, 0.22, p5b), lerp(-3.95, -3.45, p5b), lerp(2.85, 2.48, p5b))
                cam_look = (1.28, 0.34, 1.18)
                fov = 44.0
                roll = -0.14
            elif f < 292.0:
                # BEAT 4 CLIMAX: Bertie CRUSHES headfirst into textured oak barrel (arms tucked in, furry bear paws kicking UP!)
                s_pos = [-1.65, 0.14, 0.0]
                b_pos = [1.92, 0.55, lerp(1.78, 1.48, p5c)]
                b_rot = [-2.95, 0.14 * p5c, -1.38]
                b_arm_l, b_arm_r = [-0.15, 0.15, 0.25], [-0.15, -0.15, -0.25]
                b_hip_l, b_hip_r = [-0.25, 0.0, 0.22], [-0.20, 0.0, -0.22]
                if barrel:
                    _kf_tr(barrel, frame, loc=(1.92, 0.55, 0.0), rot=(0.08 * p5c, 0.12 * p5c, 0.0), scale=(1.0 + 0.14 * p5c, 1.0 + 0.14 * p5c, 1.0 - 0.08 * p5c))
                wound_origin = (1.92, 0.55, 1.15)
                splash_strength = 1.05
                cam_pos = (lerp(1.25, 1.05, p5c), lerp(-2.75, -2.35, p5c), lerp(1.52, 1.44, p5c))
                cam_look = (1.92, 0.55, 1.24)
                fov = 38.0
                roll = -0.12
            else:
                b_pos = [1.92, 0.55, 1.46]
                b_rot = [-2.95, 0.14, -1.38]
                b_arm_l, b_arm_r = [-0.12, 0.15, 0.25], [-0.12, -0.15, -0.25]
                b_hip_l, b_hip_r = [-0.22, 0.0, 0.20], [-0.18, 0.0, -0.20]
                if barrel:
                    _kf_tr(barrel, frame, loc=(1.92, 0.55, 0.0), rot=(0.10, 0.12, 0.0), scale=(1.12, 1.12, 0.92))
                pool_origin = (1.68, 0.38)

        # ---------------- 2. CHARLIE: SPECIAL OF THE DAY (cleaver_pot) ----------------
        elif boss_id == "charlie":
            pot = props.get("pot")
            chef = boss["extra"].get("chef")
            crab_l = boss["extra"].get("crab_left")
            crab_r = boss["extra"].get("crab_right")
            crab_core = boss["extra"].get("crab_core")
            puff_origin = (1.95, 0.42, 0.96)
            puff_strength = 0.72 if f < 235.0 else 1.25

            if f < 196.0:
                # BEAT 1: Overhead butcher cleaver VISIBLY CLEAVING Claude's carapace (Sonny at x=-0.52 so blade shines!)
                s_pos = [lerp(-0.56, -0.36, p4), 0.14, 0.0]
                chop_t = ease_out_cubic(min(1.0, p4 * 2.8))
                s_arm_r, s_fore_r = [lerp(-2.55, -1.28, chop_t) - 0.18 * b1_wrench, 0.0, 0.0], [-0.22, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-2.35, -1.18, chop_t), -0.35, 0.35], [-0.35, 0.0, 0.0]
                b_pos = [1.14, -0.05, 0.0]
                b_pelvis_z = 0.68 - 0.10 * p4
                if crab_l and crab_r and crab_core:
                    _kf_tr(crab_l, frame, loc=(-0.18 * p4, 0.0, 0.16), rot=(0.0, -0.34 * p4, 0.0))
                    _kf_tr(crab_r, frame, loc=(0.18 * p4, 0.0, 0.16), rot=(0.0, 0.34 * p4, 0.0))
                    _kf_tr(crab_core, frame, scale=(0.2 + 0.92 * p4, 0.2 + 0.92 * p4, 0.2 + 0.92 * p4))
                if chef:
                    _kf_tr(chef, frame, loc=(0.32 * p4, 0.12 * p4, 0.56 + math.sin(p4 * math.pi * 0.85) * 1.15), rot=(p4 * 4.8, p4 * 3.0, 0.0))
                wound_origin = (1.02, -0.05, 1.22)
                splash_strength = lerp(0.60, 1.10, p4)
                ang = lerp(-0.32, 0.34, p4)
                rad = lerp(3.65, 3.15, p4)
                cam_pos = (0.46 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.55, 1.85, p4))
                cam_look = (0.68, -0.02, 1.32)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse!): Cleaver wrenches wide splitting Claude!
                s_pos = [-0.28, 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.45, -0.35 * p5a, 0.0], [-0.22, 0.0, 0.0]
                b_pos = [lerp(1.14, 1.48, p5a), 0.12, 0.0]
                if crab_l and crab_r and crab_core:
                    _kf_tr(crab_l, frame, loc=(-0.22 - 0.15 * p5a, 0, 0.16), rot=(0, -0.42 - 0.22 * p5a, 0))
                    _kf_tr(crab_r, frame, loc=(0.22 + 0.15 * p5a, 0, 0.16), rot=(0, 0.42 + 0.22 * p5a, 0))
                    _kf_tr(crab_core, frame, scale=(1.12, 1.12, 1.12))
                if chef:
                    _kf_tr(chef, frame, loc=(0.48, 0.20, lerp(1.45, 1.05, p5a)), rot=(5.2 + p5a * 2.4, 3.2, 0.0))
                wound_origin = (b_pos[0], 0.05, 1.20)
                splash_strength = 1.10
                cam_pos = (lerp(-1.45, -1.05, p5a), lerp(-2.85, -2.45, p5a), lerp(1.18, 1.38, p5a))
                cam_look = (0.85, 0.05, 1.28)
                fov = 40.0
                roll = 0.09
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Sonny boots cleaved Claude into the riveted steaming copper pot!
                s_pos = [lerp(-0.12, 0.35, p5b), 0.14, 0.0]
                s_hip_r, s_knee_r = [-1.25 * p5b, 0.0, 0.0], [0.20, 0.0, 0.0]
                b_pos = [lerp(1.48, 1.95, p5b), lerp(0.12, 0.42, p5b), math.sin(p5b * math.pi) * 0.80 + 0.22 * p5b]
                b_rot = [lerp(0.0, -2.4, p5b), 0.0, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.12, 0.05, lerp(1.05, 0.78, p5b)), rot=(8.2, 4.0, 0.0))
                wound_origin = (1.95, 0.42, 1.10)
                splash_strength = 1.05
                cam_pos = (lerp(-0.25, 0.32, p5b), lerp(-3.95, -3.45, p5b), lerp(2.85, 2.42, p5b))
                cam_look = (1.42, 0.28, 1.08)
                fov = 44.0
                roll = -0.14
            elif f < 292.0:
                # BEAT 4 CLIMAX: Top-down 3/4 plate shot on copper pot (Sonny clear of left edge!)
                s_pos = [-1.65, 0.14, 0.0]
                b_pos = [1.95, 0.42, lerp(1.66, 1.38, p5c)]
                b_rot = [-2.85, 0.18, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.0, -0.22, -0.22 + (1.0 - p5c) * 0.30), rot=(2.85, 0.22, 0.0))
                if pot:
                    _kf_tr(pot, frame, loc=(1.95, 0.42, 0.0), scale=(1.0 + 0.07 * math.sin(p5c * math.pi), 1.0 + 0.07 * math.sin(p5c * math.pi), 1.0))
                wound_origin = (1.95, 0.42, 1.12)
                splash_strength = 1.0
                cam_pos = (lerp(1.18, 0.98, p5c), lerp(-2.55, -2.20, p5c), lerp(1.92, 1.78, p5c))
                cam_look = (1.95, 0.42, 1.14)
                fov = 38.0
                roll = -0.10
            else:
                b_pos = [1.95, 0.42, 1.38]
                b_rot = [-2.85, 0.18, -1.38]
                if chef:
                    _kf_tr(chef, frame, loc=(0.0, -0.22, -0.26), rot=(2.85, 0.26, 0.0))
                pool_origin = (1.68, 0.34)

        # ---------------- 3. DESI: LINE DRY (cable_roof) ----------------
        elif boss_id == "desi":
            noose = props.get("noose")
            foot_slippers = boss["extra"].get("foot_slippers", [])
            dropped_slippers = boss["extra"].get("dropped_slippers")
            if f < 196.0:
                # BEAT 1: Sonny steps back & whips gleaming steel garrote taut around Desi's NECK (both faces 100% in frame!)
                s_pos = [lerp(-0.48, -0.28, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.76 - 0.16 * b1_wrench, 0.18, 0.0], [-0.22, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.72 - 0.16 * b1_wrench, -0.28, 0.22], [-0.28, 0.0, 0.0]
                b_pos = [lerp(1.14, 1.32, p4), 0.02, p4 * 0.22]
                b_torso_rot = [-0.24 * p4, 0.0, 0.20 * p4]
                b_head_rot = [-0.26 * p4, 0.0, 0.0]
                # Keep Desi's arms splayed outward so they NEVER clip his beak!
                b_arm_l, b_fore_l = [-1.45, -0.78, 0.45], [-0.45, 0.0, 0.0]
                b_arm_r, b_fore_r = [-1.45, 0.78, -0.45], [-0.45, 0.0, 0.0]
                if noose:
                    _kf_tr(noose, frame, scale=(0.001, 0.001, 0.001))
                wound_origin = (b_pos[0] - 0.08, 0.0, 1.56 + p4 * 0.20)
                splash_strength = lerp(0.55, 1.05, p4)
                ang = lerp(-0.34, 0.30, p4)
                rad = lerp(3.80, 3.28, p4)
                cam_pos = (0.45 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.48, 1.72, p4))
                cam_look = (0.65, 0.0, 1.56)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse!): Sonny braces & yanks Desi high off his pointed teal slippers!
                s_pos = [-0.45 - 0.12 * p5a, 0.14, 0.0]
                s_torso_rot = [-0.26 * p5a, 0.0, 0.25]
                s_arm_r, s_arm_l = [-2.25, 0.12, 0.0], [-2.18, -0.22, 0.22]
                b_pos = [1.32, 0.22, lerp(0.22, 0.92, p5a)]
                b_rot = [0.20 * p5a, 0.28 * p5a, -1.25 + p5a * 0.65]
                b_hip_l, b_hip_r = [0.35, 0, 0], [-0.28, 0, 0]
                b_knee_l, b_knee_r = [0.55, 0, 0], [0.45, 0, 0]
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.32, 0.22, 0.06), scale=(1.0, 1.0, 1.0))
                if noose:
                    _kf_tr(noose, frame, scale=(0.001, 0.001, 0.001))
                wound_origin = (1.32, 0.22, 1.65 + 0.65 * p5a)
                splash_strength = 1.05
                cam_pos = (lerp(-1.55, -1.15, p5a), lerp(-3.10, -2.75, p5a), lerp(1.12, 1.48, p5a))
                cam_look = (0.85, 0.16, 1.72)
                fov = 42.0
                roll = 0.09
            elif f < 258.0:
                # BEAT 3: High rooftop drone crane following the clothesline hoist — VISIBLE STEEL NOOSE SNAPS ON!
                s_pos = [-0.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.32, 0.28, 0.06), scale=(1.0, 1.0, 1.0))
                if noose:
                    _kf_tr(noose, frame, loc=(1.32, 0.30, 2.58), scale=(1.0, 1.0, 1.0))
                b_pos = [1.32, 0.30, 0.72]
                b_rot = [0.22, 0.28 * math.sin(p5b * math.pi), -0.68]
                b_head_rot = [0.48, 0.25, 0.0]
                b_hip_l, b_hip_r = [-0.28, 0, 0], [0.22, 0, 0]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.52, 0, 0]
                wound_origin = (1.32, 0.30, 2.08)
                splash_strength = 0.90
                cam_pos = (lerp(-0.35, 0.25, p5b), lerp(-4.25, -3.75, p5b), lerp(2.55, 2.25, p5b))
                cam_look = (1.15, 0.26, 1.76)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: Crisp ECU — X-eyed Desi swinging limp on visible clothesline noose (head 100% inside 2.39:1!)
                s_pos = [-1.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.32, 0.28, 0.06), scale=(1.0, 1.0, 1.0))
                sway = math.sin(p5c * math.pi * 1.5) * 0.12
                if noose:
                    _kf_tr(noose, frame, loc=(1.32 + sway * 0.18, 0.30, 2.58), rot=(0.0, sway, 0.0), scale=(1.0, 1.0, 1.0))
                b_pos = [1.32 + sway * 0.22, 0.30, 0.68]
                b_rot = [0.26, sway, -0.58]
                b_torso_rot = [0.22, 0.0, 0.0]
                b_head_rot = [0.64, 0.28, 0.0]
                b_arm_l, b_arm_r = [-0.08, 0.08, 0.18], [-0.08, -0.08, -0.18]
                b_hip_l, b_hip_r = [-0.32, 0, 0], [0.20, 0, 0]
                b_knee_l, b_knee_r = [0.64, 0, 0], [0.58, 0, 0]
                wound_origin = (1.32, 0.30, 2.04)
                splash_strength = 0.85
                cam_pos = (lerp(0.85, 0.65, p5c), lerp(-3.15, -2.75, p5c), lerp(1.62, 1.56, p5c))
                cam_look = (1.32, 0.30, 1.76)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: X-eyed Desi swinging gently from VISIBLE noose, empty slippers sitting on roof below!
                weapon_scale = (0.001, 0.001, 0.001)
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.32, 0.28, 0.06), scale=(1.0, 1.0, 1.0))
                sway = math.sin(p6 * math.pi * 2.0) * 0.08
                if noose:
                    _kf_tr(noose, frame, loc=(1.32 + sway * 0.14, 0.30, 2.58), rot=(0.0, sway, 0.0), scale=(1.0, 1.0, 1.0))
                b_pos = [1.32 + sway * 0.18, 0.30, 0.66]
                b_rot = [0.24, sway, -0.62]
                b_torso_rot = [0.24, 0.0, 0.0]
                b_head_rot = [0.66, 0.28, 0.0]
                b_arm_l, b_arm_r = [-0.08, 0, 0.16], [-0.08, 0, -0.16]
                b_hip_l, b_hip_r = [-0.30, 0, 0], [0.18, 0, 0]
                b_knee_l, b_knee_r = [0.62, 0, 0], [0.56, 0, 0]
                pool_origin = (1.32, 0.26)

        # ---------------- 4. TIPPI: LAST DANCE (pole_impale) ----------------
        elif boss_id == "tippi":
            planted = sonny.get("planted_pole")
            top_hat = boss["extra"].get("top_hat")
            top_hat_floor = boss["extra"].get("top_hat_floor")
            impale_collar = boss["extra"].get("impale_collar")
            wings = boss["extra"].get("wings", [])
            if f < 292.0 and top_hat_floor:
                _kf_tr(top_hat_floor, frame, scale=(0.001, 0.001, 0.001))
            if f < 196.0:
                # BEAT 1: Athletic jousting lunge — gleaming chrome spear drives VISIBLY through Tippi's corset!
                s_pos = [lerp(-0.68, -0.42, p4), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.54 - 0.12 * b1_wrench, 0.0, 0.0], [-0.08, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.48, -0.35, 0.32], [-0.25, 0.0, 0.0]
                b_pos = [lerp(1.16, 1.38, p4), -0.02, p4 * 0.16]
                b_torso_rot = [-0.28 * p4, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.05, -0.65, 0.35], [-2.05, 0.65, -0.35]
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.0, 1.0, 1.0))
                if top_hat:
                    _kf_tr(top_hat, frame, loc=(0.08, -0.01, 0.31), rot=(-0.08, 0.36, 0.0))
                wound_origin = (b_pos[0] + 0.06, -0.02, 1.38 + p4 * 0.14)
                splash_strength = lerp(0.55, 1.10, p4)
                ang = lerp(-0.34, 0.32, p4)
                rad = lerp(3.75, 3.20, p4)
                cam_pos = (0.48 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.38, 1.62, p4))
                cam_look = (0.68, -0.02, 1.48)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse!): Low Broadway angle — Sonny hefts skewered Tippi high into spotlight!
                s_pos = [-0.32, 0.14, 0.0]
                s_torso_rot = [-0.22 * p5a, 0.0, 0.0]
                s_arm_r, s_fore_r = [lerp(-1.54, -2.35, p5a), 0.0, 0.0], [-0.10, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-1.48, -2.25, p5a), -0.35, 0.32], [-0.20, 0.0, 0.0]
                b_pos = [1.32, 0.06, lerp(0.16, 0.88, p5a)]
                b_torso_rot = [-0.38, 0.0, 0.0]
                b_arm_l, b_arm_r = [-2.25, -0.85, 0.35], [-2.25, 0.85, -0.35]
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.1, 1.1, 1.1))
                wound_origin = (1.32, 0.06, 1.42 + 0.72 * p5a)
                splash_strength = 1.10
                cam_pos = (lerp(-1.55, -1.15, p5a), lerp(-3.05, -2.65, p5a), lerp(0.92, 1.22, p5a))
                cam_look = (0.88, 0.04, 1.68)
                fov = 42.0
                roll = 0.09
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Sonny slams chrome pole vertically into the cabaret stage!
                s_pos = [lerp(-0.22, -0.45, p5b), 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.45, 0.0, 0.0], [-0.25, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                b_pos = [1.38, 0.32, lerp(0.88, 0.48, p5b)]
                b_rot = [0.18 * p5b, 0.0, -0.88]
                b_arm_l, b_arm_r = [-1.65, -0.85, 0.3], [-1.65, 0.85, -0.3]
                wound_origin = (1.38, 0.32, 1.56)
                splash_strength = 1.05
                cam_pos = (lerp(-0.35, 0.25, p5b), lerp(-4.05, -3.55, p5b), lerp(2.75, 2.32, p5b))
                cam_look = (1.25, 0.24, 1.52)
                fov = 44.0
                roll = -0.13
            elif f < 292.0:
                # BEAT 4 CLIMAX: Upward vertical tilt — Tippi skewered DEAD-CENTER on chrome pole, head slumped, hat tumbling!
                s_pos = [-1.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.2, 1.2, 1.2))
                b_pos = [1.38, 0.32, lerp(0.48, 0.42, p5c)]
                b_rot = [0.28, 0.0, -0.78]
                b_torso_rot = [0.32 * p5c, 0.0, 0.0]
                b_head_rot = [0.62 * p5c, 0.24 * p5c, 0.0]
                b_hip_l, b_hip_r = [-0.25 * p5c, 0, 0], [0.18 * p5c, 0, 0]
                b_knee_l, b_knee_r = [0.55 * p5c, 0, 0], [0.48 * p5c, 0, 0]
                for w_obj in wings:
                    _kf_tr(w_obj, frame, rot=(0.45 * p5c, 0.0, 0.0))
                if top_hat:
                    _kf_tr(top_hat, frame, loc=(0.08 + 0.62 * p5c, -0.30 * p5c, 0.31 - 1.45 * p5c), rot=(p5c * 3.2, 0.36 + p5c * 2.2, 0.0))
                wound_origin = (1.38, 0.32, 1.54)
                splash_strength = 0.90
                cam_pos = (lerp(0.85, 0.65, p5c), lerp(-3.15, -2.70, p5c), lerp(1.38, 1.52, p5c))
                cam_look = (1.38, 0.32, 1.56)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: X-eyed Tippi slumped dead-center ON vertical chrome pole, wings drooped, mini hat ON FLOOR!
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.2, 1.2, 1.2))
                b_pos = [1.38, 0.32, 0.42]
                b_rot = [0.30, 0.0, -0.78]
                b_torso_rot = [0.36, 0.0, 0.0]
                b_head_rot = [0.68, 0.26, 0.0]
                b_arm_l, b_arm_r = [-0.22, -0.55, 0.25], [-0.22, 0.55, -0.25]
                b_hip_l, b_hip_r = [-0.26, 0, 0], [0.20, 0, 0]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.50, 0, 0]
                for w_obj in wings:
                    _kf_tr(w_obj, frame, rot=(0.55, 0.0, 0.0))
                if top_hat:
                    _kf_tr(top_hat, frame, scale=(0.001, 0.001, 0.001))
                if top_hat_floor:
                    _kf_tr(top_hat_floor, frame, loc=(1.95, 0.15, 0.06), rot=(1.62, 0.35, 0.45), scale=(1.0, 1.0, 1.0))
                pool_origin = (1.38, 0.28)

        # ---------------- 5. BESSIE: FINAL SPIN (vinyl_doors) ----------------
        elif boss_id == "bessie":
            v_proj = sonny.get("weapon_proj")
            cut_cap = boss["extra"].get("cut_cap")
            if f < 196.0:
                # BEAT 1: FIXED 180° EYELINE! Sonny faces right (+X) whipping spinning 78-RPM saw-disc straight THROUGH Bessie's waist!
                s_pos = [-0.62, 0.14, 0.0]
                s_yaw = 1.38
                whip = min(1.0, p4 * 2.5)
                s_torso_rot = [0.20, 0.0, lerp(0.55, -0.55, whip)]
                s_arm_r, s_fore_r = [-1.45, lerp(-0.55, 0.72, whip), 0.0], [-0.15, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.65, 0.30, 0.0], [-0.85, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    # Spinning disc slices CLEANLY through Bessie's waist at x=1.18!
                    _kf_tr(v_proj, frame, loc=(lerp(0.55, 1.48, p4), lerp(0.02, 0.28, p4), 1.22), rot=(0.0, 0.0, sf * 1.8), scale=(1.15, 1.15, 1.15))
                if cut_cap:
                    _kf_tr(cut_cap, frame, scale=(1.0, 1.0, 1.0) if p4 > 0.35 else (0.001, 0.001, 0.001))
                b_pos = [1.18, 0.05, 0.0]
                b_rot = [0.0, 0.0, -1.24]  # Facing Sonny cleanly (ZERO back-to-camera eyeline break!)
                b_torso_rot = [-0.18 * p4, 0.0, 0.0]
                b_upper_loc = [0.08 * p4, 0.05 * p4, 0.40]
                b_arm_l, b_arm_r = [-1.85, -0.55, 0.25], [-1.85, 0.55, -0.25]
                wound_origin = (1.18, 0.05, 1.22)
                splash_strength = lerp(0.60, 1.15, p4)
                ang = lerp(-0.36, 0.24, p4)
                rad = lerp(3.75, 3.20, p4)
                cam_pos = (0.38 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.38, 1.54, p4))
                cam_look = (0.62, 0.06, 1.42)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse!): Clean delayed waist BISECTION as spinning vinyl embeds in neon DJ booth!
                s_pos = [-0.62, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.82, 1.08, 1.16), rot=(0.24, 0.18, sf * 0.9), scale=(1.15, 1.15, 1.15))
                if cut_cap:
                    _kf_tr(cut_cap, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.22, 0.22, 0.0]
                b_rot = [0.0, 0.0, -0.85]
                b_upper_loc = [lerp(0.08, 0.18, p5a), lerp(0.05, 0.42, p5a), lerp(0.40, 0.44, p5a)]
                b_upper_rot = [0.22 * p5a, 0.32 * p5a, 0.18 * p5a]
                wound_origin = (1.28, 0.25, 1.24)
                splash_strength = 1.15
                cam_pos = (lerp(-1.45, -1.05, p5a), lerp(-2.95, -2.55, p5a), lerp(1.18, 1.38, p5a))
                cam_look = (1.05, 0.25, 1.42)
                fov = 40.0
                roll = 0.09
            elif f < 258.0:
                # BEAT 3: High 3/4 view — Bessie's bisected upper torso tumbles squarely ONTO THE NEON DJ BOOTH DECK!
                s_pos = [-0.85, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.82, 1.08, 1.16), rot=(0.24, 0.18, 1.2), scale=(1.15, 1.15, 1.15))
                if cut_cap:
                    _kf_tr(cut_cap, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.35, 0.56, 0.0]
                b_rot = [0.0, 0.0, -0.32]
                b_hip_l, b_hip_r = [-0.45 * p5b, 0, 0], [-0.35 * p5b, 0, 0]
                b_knee_l, b_knee_r = [0.85 * p5b, 0, 0], [0.75 * p5b, 0, 0]
                b_upper_loc = [0.12, lerp(0.42, 0.72, p5b), lerp(0.44, 0.34, p5b)]
                b_upper_rot = [-0.55 * p5b, 0.25 * p5b, 0.20]
                wound_origin = (1.38, 0.92, 1.24)
                splash_strength = 1.05
                cam_pos = (lerp(-0.30, 0.28, p5b), lerp(-3.85, -3.35, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.32, 0.95, 1.26)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: Tight neon ECU on Bessie's X-eyed bisected upper torso perched ON TOP of DJ booth facing camera!
                s_pos = [-1.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.76, 1.12, 1.18), rot=(0.24, 0.18, 1.2), scale=(1.15, 1.15, 1.15))
                if cut_cap:
                    _kf_tr(cut_cap, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.35, 0.62, 0.0]
                b_rot = [0.0, 0.0, -0.22]
                b_pelvis_z = 0.56
                b_hip_l, b_hip_r = [-0.85, 0, 0], [-0.75, 0, 0]
                b_knee_l, b_knee_r = [1.35, 0, 0], [1.25, 0, 0]
                # Perched squarely on top of z=1.10 DJ counter facing 3/4 toward camera!
                b_upper_loc = [0.18, 0.66, 0.58]
                b_upper_rot = [0.35, 0.18, 0.12]
                b_head_rot = [0.35, 0.24, 0.0]
                b_arm_l, b_arm_r = [-0.65, -0.55, 0.3], [-0.65, 0.55, -0.3]
                wound_origin = (1.42, 1.18, 1.26)
                splash_strength = 0.85
                cam_pos = (lerp(1.05, 0.85, p5c), lerp(-2.35, -1.95, p5c), lerp(1.72, 1.62, p5c))
                cam_look = (1.42, 1.24, 1.48)
                fov = 38.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: X-eyed Bessie upper torso centered ON TOP of glowing neon DJ booth, lower legs offset right so sign reads 100%!
                weapon_scale = (0.001, 0.001, 0.001)
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.74, 1.12, 1.18), rot=(0.24, 0.18, 1.2), scale=(1.15, 1.15, 1.15))
                if cut_cap:
                    _kf_tr(cut_cap, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.95, 0.62, 0.0]
                b_rot = [0.0, 0.0, -0.22]
                b_pelvis_z = 0.56
                b_hip_l, b_hip_r = [-0.85, 0, 0], [-0.75, 0, 0]
                b_knee_l, b_knee_r = [1.35, 0, 0], [1.25, 0, 0]
                b_upper_loc = [-0.46, 0.72, 0.58]
                b_upper_rot = [0.38, 0.20, 0.12]
                b_head_rot = [0.42, 0.26, 0.0]
                b_arm_l, b_arm_r = [-0.55, -0.60, 0.3], [-0.55, 0.60, -0.3]
                pool_origin = (1.42, 0.42)

        # ---------------- 6. HARRY: CHOP SHOP CHOP (hook_winch) ----------------
        elif boss_id == "harry":
            winch = props.get("winch")
            cap = boss["extra"].get("cap")
            cap_floor = boss["extra"].get("cap_floor")
            hook_wound = boss["extra"].get("hook_wound")
            puff_origin = (1.28, 0.05, 1.55)
            puff_strength = 0.0 if f < 196.0 else 0.72
            if f < 292.0 and cap_floor:
                _kf_tr(cap_floor, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                # BEAT 1: Sonny steps back at x=-0.54 so HEAVY STEEL TOW-HOOK visibly slams & hooks Harry's chest!
                s_pos = [lerp(-0.58, -0.38, p4), 0.14, 0.0]
                s_arm_r = [-1.52 - 0.22 * b1_wrench, 0.15 * b1_wrench, 0.0]
                s_fore_r = [-0.15 - 0.18 * b1_wrench, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.72, 0.28, 0.0], [-0.90, 0.0, 0.0]
                b_pos = [lerp(1.18, 1.30, p4), 0.02, 0.0]
                b_torso_rot = [-0.26 * p4, 0.0, 0.16 * p4]
                b_arm_l, b_arm_r = [-1.75, -0.65, 0.35], [-1.75, 0.65, -0.35]
                if hook_wound:
                    _kf_tr(hook_wound, frame, scale=(1.0, 1.0, 1.0))
                if cap:
                    _kf_tr(cap, frame, loc=(0, 0.02, 0.30), rot=(0, 0, 0))
                wound_origin = (b_pos[0] - 0.24, 0.02, 1.38)
                splash_strength = lerp(0.55, 1.10, p4)
                ang = lerp(-0.34, 0.30, p4)
                rad = lerp(3.80, 3.25, p4)
                cam_pos = (0.45 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.40, 1.66, p4))
                cam_look = (0.68, 0.02, 1.48)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse!): Overhead winch chain & visible steel hook HOIST Harry aloft!
                s_pos = [-0.55, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.95, 0, 0], [-1.85, -0.25, 0.25]
                weapon_scale = (0.001, 0.001, 0.001)
                hoist_z = lerp(0.0, 0.82, p5a)
                if winch:
                    # Keep winch hook tip cleanly embedded at Harry's chest height (~1.38 + hoist_z)!
                    _kf_tr(winch, frame, loc=(1.28, 0.02, 3.55 + hoist_z))
                if hook_wound:
                    _kf_tr(hook_wound, frame, scale=(1.15, 1.15, 1.15))
                b_pos = [1.28, 0.02, hoist_z]
                b_rot = [0.22 * p5a, 0.14 * p5a, -1.10]
                b_hip_l, b_hip_r = [-0.32, 0, 0], [0.24, 0, 0]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.52, 0, 0]
                wound_origin = (1.28, 0.02, 1.38 + hoist_z)
                splash_strength = 1.10
                cam_pos = (lerp(-1.55, -1.15, p5a), lerp(-3.15, -2.75, p5a), lerp(1.12, 1.48, p5a))
                cam_look = (0.95, 0.02, 1.56 + hoist_z * 0.55)
                fov = 42.0
                roll = 0.09
            elif f < 258.0:
                # BEAT 3: Pendulum camera riding the winch hoist — Harry swings heavy on taut steel chain!
                s_pos = [-0.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                hoist_z = lerp(0.82, 0.96, p5b)
                sway = math.sin(p5b * math.pi * 2.0) * 0.16
                if winch:
                    _kf_tr(winch, frame, loc=(1.28 + sway * 0.15, 0.02, 3.55 + hoist_z))
                if hook_wound:
                    _kf_tr(hook_wound, frame, scale=(1.15, 1.15, 1.15))
                b_pos = [1.28 + sway * 0.22, 0.02, hoist_z]
                b_rot = [0.26, sway, -0.95]
                b_hip_l, b_hip_r = [-0.38, 0, 0], [0.22, 0, 0]
                b_knee_l, b_knee_r = [0.65, 0, 0], [0.55, 0, 0]
                wound_origin = (b_pos[0], 0.02, 1.42 + hoist_z)
                splash_strength = 1.0
                cam_pos = (lerp(-0.30, 0.30, p5b), lerp(-4.15, -3.65, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.18, 0.02, 1.88)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: Chain jerks hard — slumped X-eyed Harry hangs from VISIBLE steel hook, red cap tumbles off (head 100% in safe zone!)
                s_pos = [-1.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if winch:
                    # Hook tip sits at winch.z - 2.15 -> 3.92 - 2.15 = 1.77 right into Harry's upper chest collar!
                    _kf_tr(winch, frame, loc=(1.28, -0.10, 3.92))
                if hook_wound:
                    _kf_tr(hook_wound, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.28, 0.02, 0.58]
                b_rot = [0.24, 0.10, -0.72]
                b_torso_rot = [0.34 * p5c, 0.0, 0.0]
                b_head_rot = [0.58 * p5c, 0.22 * p5c, 0.0]
                b_arm_l, b_arm_r = [-0.10, 0.08, 0.18], [-0.10, -0.08, -0.18]
                b_hip_l, b_hip_r = [-0.42, 0, 0], [-0.30, 0, 0]
                b_knee_l, b_knee_r = [0.68, 0, 0], [0.62, 0, 0]
                if cap:
                    _kf_tr(cap, frame, loc=(0.55 * p5c, -0.35 * p5c, 0.30 - 1.75 * p5c), rot=(p5c * 3.5, p5c * 2.4, 0.0))
                wound_origin = (1.28, -0.12, 1.88)
                splash_strength = 0.85
                cam_pos = (lerp(0.88, 0.68, p5c), lerp(-3.65, -3.25, p5c), lerp(1.66, 1.60, p5c))
                cam_look = (1.28, 0.02, 1.76)
                fov = 44.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Slumped X-eyed Harry hangs heavy & limp from VISIBLE steel hook + chain, red cap ON GARAGE FLOOR!
                weapon_scale = (0.001, 0.001, 0.001)
                sway = math.sin(p6 * math.pi * 2.0) * 0.06
                if winch:
                    _kf_tr(winch, frame, loc=(1.32 + sway * 0.15, -0.06, 3.88))
                if hook_wound:
                    _kf_tr(hook_wound, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.32 + sway * 0.18, 0.08, 0.56]
                b_rot = [0.24, sway, -0.68]
                b_torso_rot = [0.38, 0.0, 0.0]
                b_head_rot = [0.62, 0.24, 0.0]
                b_arm_l, b_arm_r = [-0.08, 0.06, 0.18], [-0.08, -0.06, -0.18]
                b_hip_l, b_hip_r = [-0.45, 0, 0], [-0.32, 0, 0]
                b_knee_l, b_knee_r = [0.72, 0, 0], [0.64, 0, 0]
                if cap:
                    _kf_tr(cap, frame, scale=(0.001, 0.001, 0.001))
                if cap_floor:
                    _kf_tr(cap_floor, frame, loc=(1.96, -0.16, 0.10), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))
                pool_origin = (1.32, 0.08)

        # ---------------- 7. IVY: LIGHTS OUT (lamp_voltage) ----------------
        elif boss_id == "ivy":
            smashed_shade = sonny.get("weapon_proj")
            xray = boss["extra"].get("xray_skeleton")
            puff_origin = (1.22, 0.08, 1.55)
            puff_strength = 0.0 if f < 196.0 else (1.05 if f < 292.0 else 0.65)

            # 2 crisp WCAG-safe Cuphead X-ray owl skeleton silhouette pulses (sf 203..211 and 235..243 -> <= 1.5Hz, 0 flashes/s!)
            xray_on = (203.0 <= f <= 212.0) or (235.0 <= f <= 244.0)
            if xray:
                _kf_tr(xray, frame, scale=(1.06, 1.06, 1.06) if xray_on else (0.001, 0.001, 0.001))

            if f < 196.0:
                # BEAT 1: Overhead Tiffany lamp SMASH onto Ivy (keep shade tilted slightly back so Ivy's terrified eyes still peek out!)
                s_pos = [lerp(-0.56, -0.34, p4), 0.14, 0.0]
                smash = min(1.0, p4 * 2.8)
                s_arm_r, s_fore_r = [lerp(-2.55, -1.58, smash), 0.0, 0.0], [-0.18, 0.0, 0.0]
                s_arm_l, s_fore_l = [lerp(-2.45, -1.52, smash), -0.32, 0.28], [-0.25, 0.0, 0.0]
                weapon_scale = (0.001, 0.001, 0.001) if p4 > 0.22 else (1.0, 1.0, 1.0)
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.16, -0.02, 2.02 - 0.08 * p4), rot=(0.45, 0.24, 0.35), scale=(1.12, 1.12, 1.12) if p4 > 0.18 else (0.001, 0.001, 0.001))
                b_pos = [1.16, -0.02, 0.0]
                b_pelvis_z = 0.88 - 0.10 * p4
                b_arm_l, b_arm_r = [-2.05, -0.65, 0.3], [-2.05, 0.65, -0.3]
                wound_origin = (1.16, -0.02, 1.88)
                splash_strength = lerp(0.45, 0.95, p4)
                gore_e = 190.0
                ang = lerp(-0.34, 0.30, p4)
                rad = lerp(3.85, 3.25, p4)
                cam_pos = (0.46 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.52, 1.76, p4))
                cam_look = (0.72, -0.02, 1.62)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Locked-off 65mm profile X-ray electrocution beat!): Glowing white owl skeleton pops against black silhouette!
                s_pos = [-0.72, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                jolt = math.sin(f * 0.75) * 0.045
                b_pos = [1.18 + jolt, 0.0, abs(jolt) * 0.3]
                b_rot = [0.0, 0.0, -0.45]  # Angled 3/4 toward camera so FULL X-ray ribcage + owl skull read unmistakably!
                b_torso_rot = [-0.16 + jolt * 1.4, jolt * 1.2, 0.0]
                b_arm_l, b_arm_r = [-2.15, -0.85, 0.35], [-2.15, 0.85, -0.35]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], 0.0, 1.98), rot=(0.42 + jolt, 0.25, 0.4), scale=(1.12, 1.12, 1.12))
                wound_origin = (b_pos[0], 0.0, 1.65)
                splash_strength = 0.72
                gore_e = 280.0
                cam_pos = (lerp(-1.25, -0.95, p5a), lerp(-3.25, -2.95, p5a), lerp(1.42, 1.48, p5a))
                cam_look = (1.12, 0.0, 1.56)
                fov = 38.0
                roll = 0.06
            elif f < 258.0:
                # BEAT 3: High 3/4 wharf view — second voltage surge + X-ray skeleton pulse + billowing cartoon smoke!
                s_pos = [-0.85, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                jolt = math.cos(f * 0.72) * 0.045
                b_pos = [1.22 + jolt, 0.05, 0.0]
                b_rot = [0.0, 0.0, -0.55]
                b_torso_rot = [-0.24, jolt * 1.4, 0.0]
                b_arm_l, b_arm_r = [-2.05, -0.95, 0.25], [-2.05, 0.95, -0.25]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], 0.05, 1.96), rot=(0.45, 0.18, 0.6), scale=(1.12, 1.12, 1.12))
                wound_origin = (b_pos[0], 0.05, 1.56)
                splash_strength = 0.78
                gore_e = 290.0
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.05, -3.55, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.16, 0.05, 1.48)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: Crisp final voltage pop (clamped velocity so Ivy's X-eyed face stays RAZOR-SHARP!)
                s_pos = [-1.75, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [lerp(1.22, 1.42, p5c), lerp(0.05, 0.45, p5c), lerp(0.10, 0.72, p5c)]
                b_rot = [-1.25 * p5c, 0.16 * p5c, -0.95]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.42 + 0.52 * p5c, 0.10, lerp(1.92, 0.56, p5c)), rot=(p5c * 2.2, p5c * 1.4, 0.6), scale=(1.12, 1.12, 1.12))
                wound_origin = (1.36, 0.28, 1.42)
                splash_strength = 0.85
                gore_e = 220.0
                cam_pos = (lerp(0.85, 0.68, p5c), lerp(-2.95, -2.55, p5c), lerp(1.62, 1.54, p5c))
                cam_look = (1.36, 0.30, 1.38)
                fov = 40.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Charred smoking X-eyed Ivy collapsed ON TOP OF `Prop_CrateHero` (cleanly ABOVE FATALITY stamp!)
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [1.42, 0.45, 0.72]
                b_rot = [-1.42, 0.16, -1.02]
                b_arm_l, b_arm_r = [-0.45, -0.75, 0.2], [-0.45, 0.75, -0.2]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(1.92, 0.14, 0.56), rot=(1.85, 0.65, 0.4), scale=(1.12, 1.12, 1.12))
                pool_origin = (1.42, 0.32)

        # ---------------- 8. KEWPIE: PERFECT 300 (launcher_rupture) ----------------
        else:
            bball = sonny.get("weapon_proj")
            m_flame = sonny.get("muzzle_flame")
            belly = boss["extra"].get("belly")
            r_flash = boss["extra"].get("rupture_flash")
            pins = props.get("pins", [])
            puff_origin = (1.35, 0.10, 1.28)
            if f >= 228.0 and m_flame:
                _kf_tr(m_flame, frame, scale=(0.001, 0.001, 0.001))
            if (f >= 292.0 or f < 258.0) and r_flash:
                _kf_tr(r_flash, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                # BEAT 1: Sonny stands cleanly back at x=-1.28 firing spiked bowling ball across the gap (ZERO cannon clipping into Kewpie!)
                recoil = math.exp(-max(0.0, f - 106.0) * 0.14) * 0.32
                s_pos = [-1.22 - recoil, 0.14, 0.0]
                s_torso_rot = [-0.22 * recoil, 0.0, 0.0]
                s_arm_r, s_fore_r = [-1.42 - recoil * 0.30, 0.0, 0.0], [-0.15, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.35 - recoil * 0.30, -0.38, 0.35], [-0.30, 0.0, 0.0]
                if m_flame:
                    fl = max(0.001, (1.0 - min(1.0, (f - 106.0) / 14.0)) * 1.45)
                    _kf_tr(m_flame, frame, scale=(fl, fl, fl))
                ball_t = min(1.0, (f - 106.0) / 14.0)
                if bball:
                    _kf_tr(bball, frame, loc=(lerp(-0.10, 1.08, ball_t), -0.02, 1.18), rot=(ball_t * 6.0, 0.0, 0.0),
                           scale=(1.08, 1.08, 1.08) if ball_t < 0.96 else (0.001, 0.001, 0.001))
                swell = lerp(1.0, 1.36, ease_out_cubic(max(0.0, (f - 114.0) / 82.0)))
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.08, 0.96 + (swell - 1.0) * 0.50))
                b_pos = [lerp(1.18, 1.34, p4), 0.0, 0.0]
                b_torso_rot = [-0.22 * p4, 0.0, 0.0]
                # Keep Kewpie's arms wide so his face & rosy cheeks NEVER disappear behind his hands!
                b_arm_l, b_arm_r = [-1.35, -0.75, 0.35], [-1.35, 0.75, -0.35]
                wound_origin = (b_pos[0] - 0.24, 0.0, 1.20)
                splash_strength = lerp(0.55, 1.0, p4)
                puff_strength = 0.85
                ang = lerp(-0.34, 0.28, p4)
                rad = lerp(3.95, 3.45, p4)
                cam_pos = (0.28 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.38, 1.58, p4))
                cam_look = (0.52, 0.0, 1.38)
                fov = lerp(42.0, 36.0, p4)
                roll = lerp(-0.07, -0.12, p4)
            elif f < 228.0:
                # BEAT 2 (Contrasting Hero Reverse down launcher line!): Ball #2 blast — Kewpie swells HUGE!
                recoil = math.exp(-max(0.0, f - 203.0) * 0.18) * 0.28
                s_pos = [-1.22 - recoil, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.45, 0.0, 0.0], [-1.38, -0.38, 0.35]
                if m_flame:
                    fl = max(0.001, (1.0 - min(1.0, abs(f - 203.0) / 8.0)) * 1.35) if f >= 202.0 else 0.001
                    _kf_tr(m_flame, frame, scale=(fl, fl, fl))
                swell = lerp(1.36, 1.66, p5a)
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.10, 1.10 + p5a * 0.22))
                b_pos = [1.38, 0.02, 0.0]
                b_torso_rot = [-0.26, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.55, -0.85, 0.35], [-1.55, 0.85, -0.35]
                wound_origin = (1.18, 0.0, 1.24)
                splash_strength = 0.95
                puff_strength = 1.05
                cam_pos = (lerp(-1.85, -1.45, p5a), lerp(-2.75, -2.45, p5a), lerp(1.24, 1.38, p5a))
                cam_look = (0.95, 0.02, 1.42)
                fov = 42.0
                roll = 0.08
            elif f < 258.0:
                # BEAT 3: High 3/4 boiler-room angle — Kewpie wobbles at maximum critical pressure!
                s_pos = [-1.25, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.40, 0.0, 0.0], [-1.35, -0.35, 0.35]
                wob = math.sin(f * 0.9) * 0.09
                if belly:
                    _kf_tr(belly, frame, scale=(1.70 + wob, 1.82 - wob, 1.34 + wob * 0.5))
                b_pos = [1.40, 0.05, 0.0]
                b_torso_rot = [-0.18, wob * 0.6, 0.0]
                b_arm_l, b_arm_r = [-1.45, -0.85, 0.35], [-1.45, 0.85, -0.35]
                wound_origin = (1.40, 0.05, 1.30)
                splash_strength = 0.80
                puff_strength = 1.25
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.15, -3.65, p5b), lerp(2.75, 2.38, p5b))
                cam_look = (1.35, 0.12, 1.36)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: PERFECT 300 STRIKE RUPTURE! Spiked ball blasts cleanly through ALL 6 PINS (sharp readable frame!)
                s_pos = [-1.75, 0.14, 0.0]
                if belly:
                    _kf_tr(belly, frame, scale=(lerp(1.75, 0.58, min(1.0, p5c * 2.5)), lerp(1.85, 0.45, min(1.0, p5c * 2.5)), lerp(1.36, 0.62, min(1.0, p5c * 2.5))))
                if r_flash:
                    rf = max(0.001, math.sin(min(1.0, p5c * 2.2) * math.pi) * 2.1)
                    _kf_tr(r_flash, frame, scale=(rf, rf, rf))
                if bball:
                    _kf_tr(bball, frame, loc=(lerp(1.42, 2.75, p5c), lerp(0.10, 0.45, p5c), 0.24), rot=(0, p5c * 6.0, 0), scale=(1.15, 1.15, 1.15))
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    _kf_tr(
                        pin, frame,
                        loc=(2.12 + (idx // 2) * 0.28 + math.cos(ang_p) * p5c * 1.15,
                             0.36 + math.sin(ang_p) * p5c * 1.35,
                             math.sin(p5c * math.pi) * (0.62 + (idx % 3) * 0.20) + 0.11 * p5c),
                        rot=(p5c * (2.2 + idx * 0.4), p5c * (1.5 - idx * 0.3), idx * 0.7),
                    )
                b_pos = [1.45, 0.15, 0.0]
                b_rot = [-1.18 * p5c, 0.16 * p5c, -1.20]
                wound_origin = (1.45, 0.15, 1.25)
                splash_strength = 1.15
                puff_strength = 1.35
                cam_pos = (lerp(0.78, 0.58, p5c), lerp(-3.15, -2.75, p5c), lerp(1.56, 1.48, p5c))
                cam_look = (1.72, 0.22, 1.24)
                fov = 40.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Deflated X-eyed Kewpie upstage amidst scattered pins & smoking spiked ball (ABOVE stamp!)
                if belly:
                    _kf_tr(belly, frame, scale=(0.58, 0.45, 0.62))
                if bball:
                    _kf_tr(bball, frame, loc=(2.48, 0.68, 0.20), rot=(0, 6.5, 0), scale=(1.15, 1.15, 1.15))
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    _kf_tr(pin, frame, loc=(2.12 + (idx // 2) * 0.28 + math.cos(ang_p) * 1.15, 0.58 + math.sin(ang_p) * 1.10, 0.11), rot=(1.55, 0.4 * idx, idx * 0.7))
                b_pos = [1.52, 0.75, 0.34]
                b_rot = [-1.46, 0.18, -1.18]
                pool_origin = (1.52, 0.62)

        # =====================================================================
        # SHOT 6 HERO FINALE TABLEAU (sf >= 292): REAL CHEEK WIPE + PER-BOSS COMPOSITION + STAMP SAFE ZONE!
        # =====================================================================
        if f >= 292.0:
            # Contrapposto hero stance (bent knees, hip shift, varied per-boss mark!)
            s6_marks = {
                "bertie":  (-1.18, 0.34, 0.58, (-0.52, -4.85, 1.26), (0.28, 0.32, 0.94), 42.0),
                "charlie": (-1.15, 0.30, 0.64, (-0.42, -4.75, 1.38), (0.32, 0.28, 0.92), 42.0),
                "desi":    (-1.22, 0.32, 0.56, (-0.58, -4.95, 1.18), (0.20, 0.24, 1.24), 44.0),
                "tippi":   (-1.20, 0.34, 0.62, (-0.48, -4.85, 1.16), (0.22, 0.24, 1.22), 44.0),
                "bessie":  (-1.18, 0.28, 0.54, (-0.45, -4.80, 1.28), (0.26, 0.55, 1.06), 42.0),
                "harry":   (-1.22, 0.32, 0.60, (-0.55, -4.95, 1.22), (0.18, 0.12, 1.26), 44.0),
                "ivy":     (-1.18, 0.34, 0.62, (-0.48, -4.85, 1.24), (0.26, 0.34, 1.04), 42.0),
                "kewpie":  (-1.22, 0.30, 0.58, (-0.52, -4.90, 1.28), (0.28, 0.45, 0.98), 42.0),
            }
            sx_t, sy_t, syaw_t, c6_end, lk6_end, fov6 = s6_marks[boss_id]
            s_pos = [lerp(-0.62, sx_t, ease_out_cubic(min(1.0, p6 * 1.4))), sy_t, 0.0]
            s_yaw = syaw_t
            s_pelvis_z = 0.76
            # Relaxed contrapposto bent knees (NEVER locked straight mannequins!)
            s_hip_l, s_knee_l = [-0.22, 0.0, 0.0], [0.34, 0.0, 0.0]
            s_hip_r, s_knee_r = [0.16, 0.0, 0.0], [0.22, 0.0, 0.0]
            s_torso_rot = [-0.04, 0.05, 0.0]
            s_chest_rot = [0.0, -0.06, 0.0]
            s_head_rot = [-0.06, 0.0, -0.14]

            if boss_id == "kewpie":
                # Cannon slung cleanly LOW at Sonny's right side angled down-right (ZERO collision with head or towel hand!)
                s_arm_r, s_fore_r = [-0.36, 0.42, 0.25], [-0.45, 0.0, 0.0]
            else:
                s_arm_r, s_fore_r = [-0.26, 0.16, 0.0], [-0.36, 0.0, 0.0]

            # REAL MULTI-STAGE CHEEK TOWEL WIPE:
            # 294..308: reach to pocket & draw folded light cloth rag up
            # 308..356: sweep wide 0.55 rad arc across cheek twice (visibly wiping cheek blood clean!)
            # 356..390: hold smug cool pose with rag resting cleanly off cheek
            if f < 306.0:
                draw_t = clamp01((f - 294.0) / 12.0)
                s_wipe = draw_t
                s_arm_l = [lerp(-0.15, -1.12, draw_t), lerp(0.10, 0.30, draw_t), lerp(0.0, 0.22, draw_t)]
                s_fore_l = [lerp(-0.45, -1.36, draw_t), lerp(0.0, 0.36, draw_t), 0.0]
            elif f < 358.0:
                s_wipe = 1.0
                wt = (f - 306.0) / 52.0
                sweep = math.sin(wt * math.pi * 4.0) * 0.42
                s_arm_l = [-1.14 + sweep * 0.22, 0.30, 0.24 + sweep * 0.48]
                s_fore_l = [-1.38 + sweep * 0.16, 0.36, -0.12 + sweep * 0.52]
            else:
                s_wipe = 1.0
                settle = ease_out_cubic((f - 358.0) / 28.0)
                s_arm_l = [lerp(-1.14, -0.82, settle), 0.26, lerp(0.24, 0.10, settle)]
                s_fore_l = [lerp(-1.38, -0.95, settle), 0.22, 0.0]

            splash_strength = max(0.0, 1.0 - (f - 292.0) / 16.0)
            key_e = lerp(1420.0, 1520.0, p6)
            rim_e = (1620.0 if boss_id in ("tippi", "bessie", "harry", "desi") else 1240.0)
            gore_e = 65.0

            cam_pos = (lerp(c6_end[0] + 0.28, c6_end[0], p6), lerp(c6_end[1] + 0.65, c6_end[1], p6), lerp(c6_end[2] - 0.12, c6_end[2], p6))
            cam_look = (lerp(lk6_end[0] + 0.10, lk6_end[0], p6), lk6_end[1], lerp(lk6_end[2] + 0.08, lk6_end[2], p6))
            fov = lerp(fov6 - 2.0, fov6, p6)
            roll = lerp(0.025, 0.0, p6)
            fstop = 6.3

    # Apply subtle impact camera punch & shake on beat hits!
    sh_dx, sh_dz, sh_dfov = _impact_shake(f)
    cam_pos_final = (cam_pos[0] + sh_dx, cam_pos[1], cam_pos[2] + sh_dz)
    fov_final = max(20.0, fov + sh_dfov)

    # =====================================================================
    # APPLY ALL KEYFRAMES (CAMERA, SONNY, BOSS, LIGHTS, GORE)
    # =====================================================================
    aim_camera(cam, cam_pos_final, cam_look, roll, fov_final, fstop=fstop if "fstop" in locals() else 5.6)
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
    ear_swing = math.sin(f * 0.16) * 0.14 + (0.30 if 106.0 <= f < 292.0 else 0.0)
    _kf_tr(sonny["ear_l"], frame, rot=(ear_swing, 0.14, 0.0))
    _kf_tr(sonny["ear_r"], frame, rot=(ear_swing, -0.14, 0.0))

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
    _kf_tr(sonny["wipe_towel"], frame, scale=(1.12, 1.12, 1.12) if s_wipe > 0.05 else (0.001, 0.001, 0.001))
    _kf_tr(sonny["hip_towel"], frame, scale=(0.001, 0.001, 0.001) if s_wipe > 0.05 else (1.0, 1.0, 1.0))
    if "cheek_blood" in sonny:
        cb_s = max(0.001, splatter_cheek * 1.15)
        _kf_tr(sonny["cheek_blood"], frame, scale=(cb_s, cb_s, cb_s))

    # Boss keyframes
    _kf_tr(boss["root"], frame, loc=b_pos, rot=b_rot)
    _kf_tr(boss["pelvis"], frame, loc=(0.0, 0.0, b_pelvis_z), scale=b_pelvis_scale)
    _kf_tr(boss["torso"], frame, rot=b_torso_rot)
    _kf_tr(boss["upper_chest"], frame, loc=b_upper_loc, rot=b_upper_rot)
    _kf_tr(boss["head"], frame, rot=b_head_rot)
    _kf_tr(boss["jaw"], frame, rot=(0.06 + b_terror * 0.56 + (0.28 if b_dead else 0.0), 0.0, 0.0))
    for lid in (boss["eye_l_lid"], boss["eye_r_lid"]):
        _kf_tr(lid, frame, rot=(0.55 if b_dead else max(-0.55, 0.16 - b_terror * 0.70), 0.0, 0.0))
    p_sc = 0.001 if b_dead else lerp(1.0, 0.58, b_terror)
    for pup in (boss["eye_l_pupil"], boss["eye_r_pupil"]):
        _kf_tr(pup, frame, scale=(p_sc, p_sc, p_sc))
    if "x_eyes" in boss["extra"]:
        _kf_tr(boss["extra"]["x_eyes"], frame, scale=(1.0, 1.0, 1.0) if b_dead else (0.001, 0.001, 0.001))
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
