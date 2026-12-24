"""
Master Blender 5.1.2 scene builder & renderer for Sonny's Shining 3D Cuphead-Noir fatalities.

Single source of truth: reads art/blender/fatalities/timeline.json exported from TypeScript.
Produces clean, grain-free, shake-free, text-free, strobe-free 1280x720 @ 30fps PNG frames
(196 frames = 6.533s) and optionally saves the .blend file into art/blender/fatalities/_build/.

Usage:
  blender -b --factory-startup -P art/blender/fatalities/build_fatality.py -- --boss bertie --preview-stills
  blender -b --factory-startup -P art/blender/fatalities/build_fatality.py -- --boss bertie --render --save-blend
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from characters import build_boss, build_sonny
from gore import GoreSystem
from materials import hex_to_linear
from stages import build_stage


def clamp01(v: float) -> float:
    return 0.0 if v <= 0.0 else (1.0 if v >= 1.0 else v)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def ease_out_cubic(t: float) -> float:
    u = 1.0 - clamp01(t)
    return 1.0 - u * u * u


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


def boss_seed(boss_id: str) -> int:
    return {
        "bertie": 101,
        "charlie": 211,
        "desi": 307,
        "tippi": 409,
        "bessie": 503,
        "harry": 607,
        "ivy": 701,
        "kewpie": 809,
    }.get(boss_id, 101)


def aim_camera(cam: bpy.types.Object, pos: tuple[float, float, float], target: tuple[float, float, float], roll_rad: float, fov_deg: float) -> None:
    """Positions and orients Blender camera cleanly at target with roll and vertical FOV."""
    cam.location = pos
    direction = Vector(target) - Vector(pos)
    rot_quat = direction.to_track_quat("-Z", "Y")
    roll_q = Euler((0.0, 0.0, roll_rad), "XYZ").to_quaternion()
    cam.rotation_euler = (rot_quat @ roll_q).to_euler("XYZ")

    # Set exact vertical FOV (16:9 sensor fit vertical)
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24.0
    cam.data.angle_y = math.radians(fov_deg)

    # Smooth Depth of Field locked onto exact subject distance
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = max(0.5, direction.length)
    cam.data.dof.aperture_fstop = 2.8 if fov_deg < 42.0 else 4.5


def eval_shot_state(sf: float, boss_id: str, fatal_frames: int = 390) -> dict:
    """
    Evaluates the 6-shot theatrical choreography at 60Hz sim tick `sf` (0..390).
    Shake-free & strobe-free (runtime CSS handles user-scaled camera shake & film grain).
    """
    f = max(0.0, min(float(fatal_frames), sf))
    warped = eval_warped_time(f, fatal_frames)

    # Default character & lighting baselines
    sonny_x = -1.35
    sonny_y = 0.12
    sonny_attack = 0.0
    sonny_snarl = 0.25
    sonny_towel = 0.0

    boss_x = 1.05
    boss_y = -0.05
    boss_recoil = 0.0
    boss_terror = 0.15
    boss_trauma = 0.0
    boss_collapse = 0.0
    boss_swell = 0.0

    key_e = 920.0
    rim_e = 780.0
    gore_e = 15.0

    if f < 42.0:
        # SHOT 1 (0..42): Heroic low Dutch push-in establishing Sonny vs Boss inside the venue
        t = ease_out_cubic(f / 42.0)
        cam_pos = (lerp(-2.35, -1.55, t), lerp(-4.95, -3.55, t), lerp(0.95, 1.32, t))
        cam_look = (lerp(-0.05, 0.15, t), 0.05, lerp(1.25, 1.38, t))
        fov = lerp(52.0, 44.0, t)
        roll = lerp(-0.10, -0.05, t)
        sonny_x = lerp(-1.85, -1.25, t)
        sonny_attack = lerp(0.05, 0.26, t)
        sonny_snarl = lerp(0.2, 0.5, t)
        boss_terror = 0.25
    elif f < 56.0:
        # SHOT 2A (42..56): Tight 85mm telephoto close-up on Sonny's cold murderous snarl!
        t = ease_out_cubic((f - 42.0) / 14.0)
        sonny_x = -1.25
        sonny_attack = 0.30
        sonny_snarl = lerp(0.55, 1.0, t)
        cam_pos = (lerp(0.18, -0.08, t), lerp(-1.32, -1.06, t), lerp(1.66, 1.69, t))
        cam_look = (-1.12, 0.08, 1.62)
        fov = lerp(31.0, 26.0, t)
        roll = 0.06
        key_e = 1050.0
        rim_e = 960.0
    elif f < 72.0:
        # SHOT 2B (56..72): Snappy macro close-up locking straight onto Sonny's gloved hand & signature kill weapon!
        t = ease_out_cubic((f - 56.0) / 16.0)
        sonny_x = -1.20
        sonny_attack = lerp(0.32, 0.56, t)
        sonny_snarl = 1.0
        cam_pos = (lerp(0.55, 0.30, t), lerp(-1.45, -1.15, t), lerp(1.06, 1.12, t))
        cam_look = (-0.36, 0.05, 1.00)
        fov = lerp(35.0, 28.0, t)
        roll = -0.09
        key_e = 1150.0
        rim_e = 1040.0
    elif f < 106.0:
        # SHOT 3 (72..106): Hard 180° reverse close-up on terrified Boss + Vertigo dolly-zoom!
        t = ease_in_out_quad((f - 72.0) / 34.0)
        lunge = ease_in_out_quad(max(0.0, (t - 0.52) / 0.48))
        sonny_x = lerp(-1.15, -0.18, lunge)
        sonny_attack = lerp(0.58, 0.94, max(0.0, (t - 0.45) / 0.55))
        boss_x = 1.05
        boss_terror = lerp(0.45, 1.0, t)
        boss_recoil = lerp(0.0, 0.16, t)
        if boss_id == "kewpie":
            boss_swell = lerp(0.0, 0.25, max(0.0, (t - 0.6) / 0.4))
        cam_pos = (lerp(-0.48, -0.18, t), lerp(-1.72, -1.22, t), lerp(1.62, 1.82, t))
        cam_look = (0.98, -0.06, 1.72 if boss_id != "charlie" else 1.42)
        fov = lerp(46.0, 28.0, t)
        roll = lerp(0.05, 0.11, t)
    elif f < 196.0:
        # SHOT 4 (106..196): 4f hitstop -> 0.16x ultra slow-mo 38° bullet-time orbital arc & arterial eruption!
        orbit = ease_out_cubic(max(0.0, (f - 109.0) / 87.0))
        ang = lerp(-0.36, 0.30, orbit)
        rad = lerp(2.85, 3.35, orbit)
        cam_pos = (0.45 + math.sin(ang) * rad, -math.cos(ang) * rad, lerp(1.42, 1.78, orbit))
        cam_look = (0.68, -0.04, 1.38)
        fov = lerp(36.0, 42.0, orbit)
        roll = lerp(-0.12, 0.08, orbit)
        sonny_x = lerp(-0.12, 0.04, orbit)
        sonny_attack = 1.0
        sonny_snarl = 0.92
        boss_x = lerp(1.05, 1.32, orbit)
        boss_terror = 1.0
        boss_recoil = lerp(0.45, 0.85, orbit)
        boss_trauma = lerp(0.35, 0.72, orbit)
        if boss_id == "kewpie":
            boss_swell = lerp(0.30, 0.65, orbit)
        key_e = 1120.0
        rim_e = 1280.0
        gore_e = 210.0
    elif f < 228.0:
        # SHOT 5A (196..228): Low Dutch hero carnage quick-cut!
        lf = f - 196.0
        push = ease_out_cubic(max(0.0, (lf - 7.0) / 25.0))
        cam_pos = (lerp(-1.15, -0.72, push), lerp(-2.95, -2.45, push), lerp(0.68, 0.94, push))
        cam_look = (0.95, -0.05, 1.34)
        fov = 42.0
        roll = -0.14
        sonny_x = lerp(0.02, 0.18, push)
        sonny_attack = 1.0
        sonny_snarl = 0.95
        boss_x = lerp(1.30, 1.48, push)
        boss_terror = 1.0
        boss_recoil = lerp(0.74, 0.94, push)
        boss_trauma = lerp(0.72, 0.86, push)
        if boss_id == "kewpie":
            boss_swell = lerp(0.65, 0.92, push)
        key_e = 1080.0
        rim_e = 1200.0
        gore_e = 240.0
    elif f < 258.0:
        # SHOT 5B (228..258): High overhead god's-eye crane showing expanding radial blood pool & splatter!
        lf = f - 228.0
        drop = ease_out_cubic(max(0.0, (lf - 7.0) / 23.0))
        cam_pos = (lerp(0.55, 0.82, drop), lerp(-1.85, -1.48, drop), lerp(4.85, 3.85, drop))
        cam_look = (0.95, -0.05, 0.55)
        fov = 56.0
        roll = 0.06
        sonny_x = 0.12
        sonny_attack = 1.0
        sonny_snarl = 0.9
        boss_x = lerp(1.44, 1.56, drop)
        boss_terror = 1.0
        boss_recoil = 0.96
        boss_trauma = lerp(0.86, 0.94, drop)
        if boss_id == "kewpie":
            boss_swell = lerp(0.92, 1.0, drop)
        key_e = 1080.0
        rim_e = 1180.0
        gore_e = 260.0
    elif f < 292.0:
        # SHOT 5C (258..292): Extreme close-up climax rupture / cleave / impale showing exposed broken ribs & spray!
        lf = f - 258.0
        burst = ease_out_cubic(max(0.0, (lf - 7.0) / 27.0))
        cam_pos = (lerp(0.32, 0.12, burst), lerp(-1.95, -2.35, burst), lerp(1.62, 1.54, burst))
        cam_look = (1.18, -0.04, 1.44)
        fov = 34.0
        roll = 0.11
        sonny_x = 0.08
        sonny_attack = 1.0
        sonny_snarl = 0.9
        boss_x = 1.54
        boss_terror = 1.0
        boss_recoil = 1.0
        boss_trauma = lerp(0.94, 1.0, burst)
        boss_collapse = lerp(0.0, 0.30, burst)
        if boss_id == "kewpie":
            boss_swell = 1.0 if burst < 0.15 else 0.0
        key_e = 1180.0
        rim_e = 1360.0
        gore_e = 290.0
    else:
        # SHOT 6 (292..390): Eerie slow crane pull-back over gleaming crimson pool, Sonny towel wipe & boss sprawled!
        t = ease_in_out_quad((f - 292.0) / max(1.0, fatal_frames - 292.0))
        cam_pos = (lerp(-0.45, -1.05, t), lerp(-3.15, -5.65, t), lerp(1.45, 2.75, t))
        cam_look = (lerp(0.85, 0.25, t), 0.0, lerp(0.82, 1.02, t))
        fov = lerp(40.0, 45.0, t)
        roll = lerp(0.05, -0.02, t)
        sonny_x = lerp(-0.10, -1.18, ease_out_cubic(min(1.0, t * 1.45)))
        sonny_y = 0.28
        sonny_attack = 0.0
        sonny_snarl = 0.12
        sonny_towel = clamp01((f - 304.0) / 36.0)
        boss_x = 1.56
        boss_terror = 0.35
        boss_recoil = 1.0
        boss_trauma = 1.0
        boss_collapse = lerp(0.40, 1.0, ease_out_cubic(min(1.0, t * 2.1)))
        key_e = lerp(1020.0, 760.0, t)
        rim_e = lerp(1120.0, 860.0, t)
        gore_e = lerp(220.0, 120.0, t)

    # Expanding mirror-glossy floor blood pool
    pool_radius = 0.001 if f < 108.0 else lerp(0.38, 2.55, ease_out_cubic(clamp01((f - 108.0) / 210.0)))
    # Arterial spray ribbons peak in Shot 4 & Shot 5
    if f < 106.0:
        ribbon_strength = 0.0
    elif f < 196.0:
        ribbon_strength = ease_out_cubic(clamp01((f - 106.0) / 24.0))
    elif f < 292.0:
        ribbon_strength = 0.96
    else:
        ribbon_strength = max(0.0, 1.0 - (f - 292.0) / 26.0)

    return {
        "sf": f,
        "warped": warped,
        "cam_pos": cam_pos,
        "cam_look": cam_look,
        "fov": fov,
        "roll": roll,
        "sonny_x": sonny_x,
        "sonny_y": sonny_y,
        "sonny_attack": sonny_attack,
        "sonny_snarl": sonny_snarl,
        "sonny_towel": sonny_towel,
        "boss_x": boss_x,
        "boss_y": boss_y,
        "boss_recoil": boss_recoil,
        "boss_terror": boss_terror,
        "boss_trauma": boss_trauma,
        "boss_collapse": boss_collapse,
        "boss_swell": boss_swell,
        "pool_radius": pool_radius,
        "ribbon_strength": ribbon_strength,
        "key_e": key_e,
        "rim_e": rim_e,
        "gore_e": gore_e,
    }


def apply_and_keyframe_frame(
    frame: int,
    st: dict,
    boss_id: str,
    cam: bpy.types.Object,
    sonny: dict[str, bpy.types.Object],
    boss: dict[str, bpy.types.Object],
    lights: dict[str, bpy.types.Object],
    gore: GoreSystem,
) -> None:
    # 1. Camera
    aim_camera(cam, st["cam_pos"], st["cam_look"], st["roll"], st["fov"])
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    cam.data.keyframe_insert("lens", frame=frame)
    cam.data.dof.keyframe_insert("focus_distance", frame=frame)
    cam.data.dof.keyframe_insert("aperture_fstop", frame=frame)

    # 2. Sonny animation (lean-in, aggressive snarl brows/eyelids/jaw, floppy ear swing, strike lunge, Shot 6 towel wipe!)
    atk = st["sonny_attack"]
    snarl = st["sonny_snarl"]
    wipe = st["sonny_towel"]

    sonny["root"].location = (st["sonny_x"], st["sonny_y"], 0.0)
    # Slight turn toward camera in Shot 2A & Shot 6 so his face/snarl/wipe reads heroically!
    s_yaw = 1.05 if (42.0 <= st["sf"] < 56.0) else (0.72 if st["sf"] >= 292.0 else 1.32)
    sonny["root"].rotation_euler = (0.0, 0.0, s_yaw)
    sonny["root"].keyframe_insert("location", frame=frame)
    sonny["root"].keyframe_insert("rotation_euler", frame=frame)

    # Torso forward lunge during strike
    sonny["torso"].rotation_euler = (atk * 0.34, 0.0, -atk * 0.22)
    sonny["torso"].keyframe_insert("rotation_euler", frame=frame)

    # Head snarl tilt & jaw open
    sonny["head"].rotation_euler = (-0.08 + snarl * 0.14 - wipe * 0.15, 0.0, -0.10 if st["sf"] >= 292.0 else 0.0)
    sonny["head"].keyframe_insert("rotation_euler", frame=frame)
    sonny["jaw"].rotation_euler = (0.06 + snarl * 0.42, 0.0, 0.0)
    sonny["jaw"].keyframe_insert("rotation_euler", frame=frame)

    # Heavy eyelids & aggressively furrowed V-brows on snarl
    for lid in (sonny["eye_l_lid"], sonny["eye_r_lid"]):
        lid.rotation_euler = (0.34 + snarl * 0.34, 0.0, 0.0)
        lid.keyframe_insert("rotation_euler", frame=frame)
    sonny["brow_l"].rotation_euler = (0.0, 0.16 + snarl * 0.45, 0.15)
    sonny["brow_r"].rotation_euler = (0.0, -(0.16 + snarl * 0.45), -0.15)
    sonny["brow_l"].keyframe_insert("rotation_euler", frame=frame)
    sonny["brow_r"].keyframe_insert("rotation_euler", frame=frame)

    # Floppy ears follow-through swing
    ear_swing = math.sin(st["sf"] * 0.18) * 0.10 + atk * 0.36
    sonny["ear_l"].rotation_euler = (ear_swing, 0.12 + atk * 0.18, 0.0)
    sonny["ear_r"].rotation_euler = (ear_swing, -(0.12 + atk * 0.18), 0.0)
    sonny["ear_l"].keyframe_insert("rotation_euler", frame=frame)
    sonny["ear_r"].keyframe_insert("rotation_euler", frame=frame)

    # Right weapon arm: raises cleanly during Shot 1-2B, then thrusts HORIZONTALLY straight into Boss chest!
    if atk < 0.60:
        t_w = atk / 0.60
        arm_rx = lerp(0.15, 0.35, t_w)
        arm_rz = lerp(0.12, -0.22, t_w)
    else:
        t_s = (atk - 0.60) / 0.40
        arm_rx = lerp(0.35, 0.02, ease_out_cubic(t_s))
        arm_rz = lerp(-0.22, 0.18, ease_out_cubic(t_s))
    sonny["arm_r"].rotation_euler = (arm_rx, 0.0, arm_rz)
    sonny["arm_r"].keyframe_insert("rotation_euler", frame=frame)

    # Left arm: heroic ready stance, then lifts frayed burgundy towel UP to wipe cheek in Shot 6!
    if wipe > 0.01:
        wipe_osc = math.sin(wipe * math.pi * 2.5) * 0.18
        sonny["arm_l"].rotation_euler = (1.58 + wipe_osc * 0.22, -0.35, -0.58 + wipe_osc)
        sonny["wipe_towel"].scale = (1.1, 1.1, 1.1)
        sonny["hip_towel"].scale = (0.001, 0.001, 0.001)
    else:
        sonny["arm_l"].rotation_euler = (-0.18 - atk * 0.22, 0.0, -0.14)
        sonny["wipe_towel"].scale = (0.001, 0.001, 0.001)
        sonny["hip_towel"].scale = (1.0, 1.0, 1.0)
    sonny["arm_l"].keyframe_insert("rotation_euler", frame=frame)
    sonny["wipe_towel"].keyframe_insert("scale", frame=frame)
    sonny["hip_towel"].keyframe_insert("scale", frame=frame)

    # 3. Boss animation (bulging terror eyes, screaming jaw, violent knockback, chest trauma/rib exposure & collapse!)
    recoil = st["boss_recoil"]
    terror = st["boss_terror"]
    trauma = st["boss_trauma"]
    collapse = st["boss_collapse"]
    swell = st["boss_swell"]

    # Collapse topples Boss FLAT ONTO THEIR BACK cleanly in front of stage props on the crimson blood pool!
    boss["root"].location = (st["boss_x"] + collapse * 0.18, st["boss_y"] - collapse * 0.22, collapse * 0.38)
    b_yaw = -1.05 if (72.0 <= st["sf"] < 106.0) else -1.34
    boss["root"].rotation_euler = (-collapse * 1.48, collapse * 0.22, b_yaw)
    boss["root"].keyframe_insert("location", frame=frame)
    boss["root"].keyframe_insert("rotation_euler", frame=frame)

    # Violent knockback lean on torso & upper chest split/rupture
    boss["torso"].rotation_euler = (-recoil * 0.48, 0.0, recoil * 0.18)
    boss["torso"].keyframe_insert("rotation_euler", frame=frame)

    # Upper chest wrenches backward & splits open on trauma to reveal glistening broken ribcage!
    boss["upper_chest"].location = (0.0, trauma * 0.16, 0.42 + trauma * 0.12)
    boss["upper_chest"].rotation_euler = (-trauma * 0.45, trauma * 0.18, 0.0)
    boss["upper_chest"].keyframe_insert("location", frame=frame)
    boss["upper_chest"].keyframe_insert("rotation_euler", frame=frame)

    # Exposed ribcage pops visibly out of the ruptured chest cavity on impact (sf >= 106)!
    rib_s = 0.001 if trauma < 0.2 else lerp(0.75, 1.38, min(1.0, (trauma - 0.2) / 0.5))
    boss["ribcage"].scale = (rib_s, rib_s, rib_s)
    boss["ribcage"].keyframe_insert("scale", frame=frame)

    # Kewpie belly inflation & explosive rupture!
    if boss_id == "kewpie" and "belly" in boss["extra"]:
        b_obj = boss["extra"]["belly"]
        if st["sf"] >= 262.0 and swell <= 0.01:
            # POP! Ruptured!
            b_obj.scale = (0.42, 0.35, 0.42)
        else:
            b_obj.scale = (1.12 + swell * 0.55, 1.05 + swell * 0.62, 0.96 + swell * 0.45)
        b_obj.keyframe_insert("scale", frame=frame)

    # Chef Charlie mouse gets blasted flying up & off Claude's wig on impact!
    if boss_id == "charlie" and "chef" in boss["extra"]:
        chef = boss["extra"]["chef"]
        fly = max(0.0, trauma - 0.25)
        chef.location = (fly * 0.65, fly * 0.85, 0.62 + math.sin(min(1.0, fly * 1.4) * math.pi) * 1.15 - collapse * 0.9)
        chef.rotation_euler = (fly * 4.5, fly * 3.2, 0.0)
        chef.keyframe_insert("location", frame=frame)
        chef.keyframe_insert("rotation_euler", frame=frame)

    # Boss face: wide-open terrified eyelids, pinpoint shrunken pupils, screaming jaw!
    boss["head"].rotation_euler = (-0.12 - recoil * 0.32, 0.0, 0.0)
    boss["head"].keyframe_insert("rotation_euler", frame=frame)
    boss["jaw"].rotation_euler = (0.08 + terror * 0.58, 0.0, 0.0)
    boss["jaw"].keyframe_insert("rotation_euler", frame=frame)
    for lid in (boss["eye_l_lid"], boss["eye_r_lid"]):
        lid.rotation_euler = (max(-0.55, 0.18 - terror * 0.72), 0.0, 0.0)
        lid.keyframe_insert("rotation_euler", frame=frame)
    p_sc = lerp(1.0, 0.62, terror)  # classic 1930s cartoon terror pinpoint pupils!
    for pup in (boss["eye_l_pupil"], boss["eye_r_pupil"]):
        pup.scale = (p_sc, p_sc, p_sc)
        pup.keyframe_insert("scale", frame=frame)

    # Boss arms flail upward in terror and knockback
    boss["arm_l"].rotation_euler = (0.55 + terror * 0.95 + recoil * 0.65, -0.35 - recoil * 0.45, -0.25)
    boss["arm_r"].rotation_euler = (0.55 + terror * 0.95 + recoil * 0.65, 0.35 + recoil * 0.45, 0.25)
    boss["arm_l"].keyframe_insert("rotation_euler", frame=frame)
    boss["arm_r"].keyframe_insert("rotation_euler", frame=frame)

    # 4. Lights (smooth dramatic lighting curve — zero harsh strobe flashes!)
    lights["Light_KeySpot"].data.energy = st["key_e"]
    lights["Light_CrimsonRim"].data.energy = st["rim_e"]
    lights["Light_GoreUnder"].data.energy = st["gore_e"]
    lights["Light_KeySpot"].data.keyframe_insert("energy", frame=frame)
    lights["Light_CrimsonRim"].data.keyframe_insert("energy", frame=frame)
    lights["Light_GoreUnder"].data.keyframe_insert("energy", frame=frame)

    # 5. Gore eruption centered cleanly on the boss's chest wound!
    wound_origin = (st["boss_x"] - 0.12, st["boss_y"] - 0.12, 1.42 - collapse * 0.46)
    gore.keyframe_at(
        frame=frame,
        sf=st["sf"],
        warped_sec=st["warped"],
        origin=wound_origin,
        pool_radius=st["pool_radius"],
        ribbon_strength=st["ribbon_strength"],
    )


def configure_render(scene: bpy.types.Scene, width: int, height: int, fps: int, samples: int, use_motion_blur: bool) -> None:
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 15

    # EEVEE 5.1 cinema quality settings (tuned for crisp 1930s cel+glossy look & fast Apple M1 Pro GPU!)
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_shadows = True
    scene.eevee.shadow_ray_count = 1
    scene.eevee.shadow_step_count = 4
    scene.eevee.use_raytracing = True

    # Droplets already carry directional velocity-stretch geometry; keep motion blur controlled explicitly
    scene.render.use_motion_blur = use_motion_blur
    scene.render.motion_blur_shutter = 0.35
    scene.render.motion_blur_position = "START"

    # Hollywood AgX filmic color management (punchy noir contrast, velvety shadows, deep wet crimson)
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = -0.15
    scene.view_settings.gamma = 1.0


def set_cut_interpolation_constant(cam: bpy.types.Object, cut_frames: set[int]) -> None:
    """Forces CONSTANT interpolation on camera & lens keys right before hard cuts so motion blur never smears cuts!"""
    for target in (cam, cam.data):
        if not target.animation_data or not target.animation_data.action:
            continue
        action = target.animation_data.action
        fcurves = []
        if hasattr(action, "fcurves"):
            fcurves = list(action.fcurves)
        elif hasattr(action, "layers"):
            for layer in action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        fcurves.extend(bag.fcurves)
        for fc in fcurves:
            for kp in fc.keyframe_points:
                f_int = int(round(kp.co.x))
                if (f_int + 1) in cut_frames:
                    kp.interpolation = "CONSTANT"


def main() -> None:
    # Assert Blender 5.1+ for reproducibility
    assert bpy.app.version >= (5, 1, 0), f"Expected Blender >= 5.1.0, got {bpy.app.version}"

    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--boss", required=True, help="Boss ID (bertie, charlie, desi, tippi, bessie, harry, ivy, kewpie)")
    parser.add_argument("--preview-stills", action="store_true", help="Render 6 key hero frames only for rapid QA")
    parser.add_argument("--render", action="store_true", help="Render full 196-frame sequence")
    parser.add_argument("--save-blend", action="store_true", help="Save .blend file to _build/")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--samples", type=int, default=24)
    parser.add_argument("--frame-start", type=int, default=0, help="First frame to render (inclusive, 0-based)")
    parser.add_argument("--frame-end", type=int, default=-1, help="Last frame to render (inclusive, -1 = total_frames-1)")
    parser.add_argument("--skip-existing", action="store_true", help="Skip frames whose output PNG already exists")
    parser.add_argument("--out-dir", default="", help="Override output frames directory")
    args = parser.parse_args(argv)

    with open(os.path.join(SCRIPT_DIR, "timeline.json"), "r", encoding="utf-8") as fh:
        manifest = json.load(fh)

    boss_meta = next((b for b in manifest["bosses"] if b["id"] == args.boss), None)
    if not boss_meta:
        raise SystemExit(f"Unknown boss id: {args.boss}")

    build_dir = os.path.join(SCRIPT_DIR, "_build")
    tex_dir = os.path.join(build_dir, "textures")
    os.makedirs(build_dir, exist_ok=True)
    if not os.path.exists(os.path.join(tex_dir, "sonny_shirt.png")):
        raise SystemExit(f"Missing generated textures in {tex_dir}; run web/scripts/generate-fatality-textures.ts first.")

    # Reset clean scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    fps = int(manifest["fps"])
    total_frames = int(manifest["renderFrames"])
    fatal_frames = int(manifest["fatalFrames"])
    render_start = max(0, args.frame_start)
    render_end = min(total_frames - 1, args.frame_end if args.frame_end >= 0 else total_frames - 1)
    if render_start > render_end:
        raise SystemExit(f"Invalid frame range: {render_start}..{render_end}")
    scene.frame_start = render_start
    scene.frame_end = render_end

    rim_rgb = hex_to_linear(boss_meta["rimHex"])[:3]
    backdrop_abs = os.path.join(REPO_ROOT, boss_meta["backdropPath"])

    # Build stage, characters, camera & gore
    lights = build_stage(args.boss, backdrop_abs, tex_dir, boss_meta["rimHex"], boss_meta["fogHex"])
    sonny = build_sonny(tex_dir, args.boss, rim_rgb)
    boss = build_boss(args.boss, tex_dir, rim_rgb)
    gore = GoreSystem(args.boss, boss_meta["debrisHex"], rim_rgb, boss_seed(args.boss))

    cam_data = bpy.data.cameras.new("Camera_Fatality")
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam = bpy.data.objects.new("Camera_Fatality", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Compute exact shot cut frames in 30fps space
    cut_frames = {int(round(s["startSf"] / 2.0)) for s in manifest["shots"] if s["startSf"] > 0}

    # For chunked renders (without --save-blend / --preview-stills), only keyframe the chunk
    # plus a 2-frame pad on each side so motion blur & cut interpolation are bit-for-bit identical
    # while cutting build time and memory by ~10x per chunk.
    if args.render and not args.save_blend and not args.preview_stills:
        kf_start = max(0, render_start - 2)
        kf_end = min(total_frames - 1, render_end + 2)
    else:
        kf_start = 0
        kf_end = total_frames - 1

    t_build = time.time()
    for frame in range(kf_start, kf_end + 1):
        sf = min(float(fatal_frames), frame * 2.0)
        st = eval_shot_state(sf, args.boss, fatal_frames)
        apply_and_keyframe_frame(frame, st, args.boss, cam, sonny, boss, lights, gore)

    set_cut_interpolation_constant(cam, cut_frames)
    configure_render(scene, args.width, args.height, fps, args.samples, use_motion_blur=False)
    print(f"[{args.boss}] Scene built & keyframed ({kf_start}..{kf_end}) in {time.time() - t_build:.2f}s", flush=True)

    if args.save_blend:
        blend_path = os.path.join(build_dir, f"{args.boss}_fatality.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
        print(f"[{args.boss}] Saved {blend_path}")

    if args.preview_stills:
        still_dir = args.out_dir or os.path.join(build_dir, "stills", args.boss)
        os.makedirs(still_dir, exist_ok=True)
        # 6 key shots: Push-in, Sonny Snarl CU, Boss Terror, Slow-mo Impact & Gore, Crane Pool, Finale Towel Wipe
        hero_frames = [
            (12, "shot1_pushin"),
            (25, "shot2a_sonny_snarl"),
            (32, "shot2b_weapon_glint"),
            (45, "shot3_boss_terror"),
            (72, "shot4_impact_gore"),
            (122, "shot5b_crane_pool"),
            (138, "shot5c_climax_ecu"),
            (176, "shot6_finale_wipe"),
        ]
        t0 = time.time()
        for fr, label in hero_frames:
            scene.frame_set(fr)
            out_p = os.path.join(still_dir, f"{label}_f{fr:03d}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[{args.boss}] Rendered still {out_p}")
        print(f"[{args.boss}] Rendered {len(hero_frames)} hero stills in {time.time() - t0:.2f}s")

    elif args.render:
        out_dir = args.out_dir or os.path.join(build_dir, "frames", args.boss)
        os.makedirs(out_dir, exist_ok=True)
        t0 = time.time()
        scene.frame_start = render_start
        scene.frame_end = render_end
        scene.render.filepath = os.path.join(out_dir, "frame_")
        scene.render.use_file_extension = True
        scene.render.use_overwrite = not args.skip_existing
        scene.render.use_placeholder = False
        bpy.ops.render.render(animation=True)
        total_t = time.time() - t0
        n_chunk = render_end - render_start + 1
        print(
            f"[{args.boss}] CHUNK {render_start:04d}..{render_end:04d} COMPLETE: {n_chunk} frames in {total_t:.1f}s ({total_t / max(1, n_chunk):.2f}s/frame)",
            flush=True,
        )


if __name__ == "__main__":
    main()
