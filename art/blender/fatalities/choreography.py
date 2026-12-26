"""
Round 4B AAA: 8 Novel-Accurate Multi-Beat Mortal Kombat x 1930s Cuphead Kill Choreographies + Per-Boss Camera Director.

Resolves 100% of NOVEL-AUDIT.md deviations AND Outside-Panel Round 3 findings:
- Novel-accurate weapons, venues, anatomical trauma, and kill choreography for all 8 bosses:
  1. bertie:  Glass champagne bottle smashed square on FOREHEAD -> broken neck -> jammed & folded dead
              inside dented galvanized metal TRASH CAN -> lid clangs crooked onto X-eyed head & rocks.
  2. charlie: Butcher cleaver splits Claude -> hoisted & slammed HEADFIRST into boiling copper stockpot ->
              boiling orange-red broth spill-over, 8 twine-tied legs above rim, terrified Chaplin-mustached
              chef peeking by handle, pot lid clangs/rattles + white flag waves from claw.
  3. desi:    Sharpened WIRE COAT HANGER jammed into beak -> hooked onto overhead clothesline -> zips
              across losing golden feathers -> clothesline SNAPS -> animated plummet, squash & bounce
              GROUNDED on tar roof with bent coat hanger jutting from X-eyed beak + lone drifting feather.
  4. tippi:   Heavy CHROME DANCE POLE driven "Tooth to Tailbone" -> Sonny vaults & plants pole into
              cabaret floor (shaft quivers, velvet curtains swing) -> gravity slide down shaft with
              limp DOWNWARD-drooping wings, lolled X-eyed head, vertical blood drip & drifting raven feather.
  5. bessie:  12" black vinyl LP carved into Bessie's mouth ("CHELSEA SMILE") popping out gleaming brass
              FRONT-DOOR KEY -> flung onto turntable -> Bessie tucked into human bowling ball & hurled
              through Art Deco turquoise glass doors -> grounded limp X-eyed sprawl IN FRONT OF DJ booth ->
              turntable vinyl wobbles to needle-scratch halt while Sonny flips/catches the brass door key.
  6. harry:   Unobstructed front-3/4 forged tow-hook chest strike -> winch hoists & SPINS Harry tight in
              5 steel cable coils -> whip-yank & glowing white-gold horizontal SLICE LINES (delayed split!) ->
              4 deli-meat/spine cross-section DISCS tumble into staggered stack -> X-eyed bulldog head disc
              slowly slides off the top and plops onto the garage floor!
  7. ivy:     Bronze Tiffany lamp base jammed into beak (pearls scatter!) + purple-wisteria stained-glass
              shade smashed onto crown -> cord plugged into wharf outlet -> dual Cuphead X-ray owl skeleton
              strobes -> animated teeter, knee-fold, grounded crash & bounce atop 1.92m IMPORTS crate lid
              (shade lands last, charred soot halo, ZERO red blood lake!) -> shade flickers twice & pops out!
  8. kewpie:  Bowling-ball launcher blasts spiked bowling ball into mouth -> 1-frame squash & drawn comic
              starburst -> staged extreme 2.12x balloon over-inflation -> KABOOM rupture revealing blown
              cavity & shredded mustard shirt -> grounded limp X-eyed sprawl on low boiler grate ->
              standalone 7th pin wobbles & topples ("STRIKE!") while fallen pins keep gently rolling!
- Shared craft upgrades:
  - 3-frame anticipation wind-up before Beats 2/3/4 + crisp 2-3f hitstops + squash-and-stretch.
  - Irregular blood/broth/scorch pools stay strictly ZERO until AFTER contact/fall.
  - Clean smug Shot 6 Sonny (hides snarl teeth for fang-smirk), 8 kill-specific Sonny Shot 6 reactions,
    lively secondary motion + set-specific button gags running all the way into the fr=188..195 iris-out!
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
    """Matches fatalityDirector.ts evalWarpedTime() closely while respecting crisp hitstop holds."""
    f = max(0.0, min(float(fatal_frames), sf))
    if f <= 106.0:
        return 0.0
    ticks = 0.0
    if f > 112.0:
        ticks += min(f - 112.0, 84.0) * 0.18
    if f > 196.0:
        end = min(f, 292.0)
        active = end - 196.0
        for a, b in ((202.0, 208.0), (236.0, 242.0), (266.0, 272.0)):
            if end > a:
                active -= min(end, b) - a
        ticks += max(0.0, active) * 0.66
    if f > 292.0:
        ticks += (f - 292.0) * 0.40
    return ticks / 60.0


def _kf_tr(obj: bpy.types.Object | None, frame: int, loc=None, rot=None, scale=None) -> None:
    if obj is None:
        return
    if loc is not None:
        obj.location = loc
        obj.keyframe_insert("location", frame=frame)
    if rot is not None:
        obj.rotation_euler = rot
        obj.keyframe_insert("rotation_euler", frame=frame)
    if scale is not None:
        obj.scale = scale
        obj.keyframe_insert("scale", frame=frame)


def _kf_emission_strength(mat: bpy.types.Material | None, frame: int, strength: float) -> None:
    if mat is None or not mat.use_nodes or not mat.node_tree:
        return
    for node in mat.node_tree.nodes:
        if node.type == "EMISSION":
            node.inputs["Strength"].default_value = strength
            node.inputs["Strength"].keyframe_insert("default_value", frame=frame)
            return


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


def _impact_shake(f: float, beats=(106.0, 202.0, 236.0, 266.0)) -> tuple[float, float, float]:
    """Crisp -5.0 deg snap-zoom on 2-3f hitstop + decaying cartoon recoil shake on release!"""
    for b in beats:
        dt = f - b
        if 0.0 <= dt < 14.0:
            if dt < 6.0:
                return (0.0, 0.0, -5.0 if dt < 2.0 else -2.8)
            decay = math.exp(-(dt - 6.0) * 0.42)
            dx = math.sin(dt * 3.1) * 0.038 * decay
            dz = math.cos(dt * 2.7) * 0.034 * decay
            return (dx, dz, -2.0 * decay)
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
    """Evaluates and keyframes the complete per-boss Round 4B novel-accurate shot, rig pose, props, lights & gore."""
    f = max(0.0, min(float(fatal_frames), sf))
    warped = eval_warped_time(f, fatal_frames)
    props = stage.get("props", {})

    # --- Default Sonny Rig State ---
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

    # --- Default Boss Rig State ---
    # Start Claude cleanly LEFT of the copper stockpot (x=0.62 vs pot at x=2.18) -> ZERO pre-slam crab-in-pot clipping!
    b_pos = [0.62, -0.22, 0.0] if boss_id == "charlie" else [1.18, -0.05, 0.0]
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

    # --- Lighting & Gore defaults ---
    # Blood/broth/scorch pools stay strictly ZERO until after each boss's actual contact/fall!
    key_e = 1480.0
    rim_e = 1780.0 if boss_id in ("tippi", "bessie", "harry", "desi", "kewpie") else 1280.0
    gore_e = {"kewpie": 310.0, "bessie": 320.0, "charlie": 260.0, "tippi": 220.0, "ivy": 95.0, "harry": 195.0}.get(boss_id, 85.0)
    wound_origin = (1.08, -0.05, 1.40)
    pool_origin = (1.35, 0.18)

    pool_start_sf = {
        "bertie": 238.0,    # Blood seeps out ONLY AFTER Bertie is slammed into the trash can!
        "charlie": 240.0,   # Broth spill-over only AFTER dunk!
        "desi": 274.0,      # Blood pool only AFTER roof splat!
        "tippi": 244.0,     # Blood drips down pole into pool AFTER plant!
        "bessie": 272.0,    # Pool only AFTER bowling crash!
        "harry": 274.0,     # Pool only AFTER deli-meat discs land!
        "ivy": 238.0,       # Charred soot halo only AFTER peak voltage!
        "kewpie": 268.0,    # Splatter pool only AFTER pop!
    }.get(boss_id, 240.0)
    if f < pool_start_sf:
        pool_radius = 0.001
    else:
        pool_radius = lerp(0.32, 1.85, ease_out_cubic((f - pool_start_sf) / max(32.0, 340.0 - pool_start_sf)))

    splash_strength = 0.0
    # Zero red blood splatter decals on charred/electrocuted Ivy!
    if boss_id == "ivy":
        splatter_body = 0.0
        splatter_cheek = 0.0
        splatter_boss = 0.0
    else:
        splatter_body = 0.0 if f < 108.0 else clamp01((f - 108.0) / 55.0)
        splatter_cheek = 0.0 if f < 114.0 else (clamp01((f - 114.0) / 32.0) if f < 316.0 else max(0.0, 1.0 - (f - 316.0) / 18.0))
        splatter_boss = 0.0 if f < 108.0 else clamp01((f - 108.0) / 38.0)

    puff_origin = None
    puff_strength = 0.0

    boss_face_z = {
        "bertie": 1.92, "charlie": 1.56, "desi": 1.88, "tippi": 1.84,
        "bessie": 1.80, "harry": 1.84, "ivy": 1.92, "kewpie": 1.82,
    }.get(boss_id, 1.84)

    # --- Pre-impact prop resets (strictly hidden before contact!) ---
    if f < 106.0:
        for k_hide in ("planted_pole", "weapon_proj", "broken_neck_hand", "flying_tooth", "door_key", "key_glint", "power_cord"):
            if k_hide in sonny:
                _kf_tr(sonny[k_hide], frame, loc=(0.0, 0.0, -6.0) if k_hide != "broken_neck_hand" else (0.0, -0.02, 0.13), scale=(0.001, 0.001, 0.001))
        for k_hide in (
            "xray_skeleton", "crab_core", "impale_collar", "hook_wound", "back_exit_hook",
            "dropped_slippers", "top_hat_floor", "cap_floor", "headphones_floor", "twine_bundle",
            "white_flag", "chef_survivor", "chelsea_smile", "slice_lines", "beak_hanger",
            "rupture_cavity", "dead_tongue",
        ):
            if k_hide in boss["extra"]:
                _kf_tr(boss["extra"][k_hide], frame, scale=(0.001, 0.001, 0.001))
        if "tail_root" in boss["extra"]:
            _kf_tr(boss["extra"]["tail_root"], frame, rot=(0.0, 0.0, 0.0))
        if "tux_group" in boss["extra"]:
            _kf_tr(boss["extra"]["tux_group"], frame, scale=(1.0, 1.0, 1.0))
        if boss_id == "ivy" and "wings" in boss["extra"]:
            for w_o in boss["extra"]["wings"]:
                _kf_tr(w_o, frame, rot=(0.0, 0.0, 0.0))
        for sd in boss["extra"].get("slice_discs", []):
            _kf_tr(sd, frame, loc=(1.35, 0.10, -6.0), scale=(0.001, 0.001, 0.001))
        for k_hide in ("boil_over", "wire_snap_l", "wire_snap_r", "speed_lines", "lone_feather", "glass_wreck", "winch_coils", "gold_tooth_coin", "outlet_spark", "dropped_pearls"):
            if k_hide in props:
                _kf_tr(props[k_hide], frame, scale=(0.001, 0.001, 0.001))
        for wc in props.get("winch_coil_list", []):
            _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
        if "winch_lever" in props:
            _kf_tr(props["winch_lever"], frame, rot=(0.0, -0.65, 0.0))
        if "clothesline" in props:
            _kf_tr(props["clothesline"], frame, scale=(1.0, 1.0, 1.0))
        if "foot_slippers" in boss["extra"]:
            for sl in boss["extra"]["foot_slippers"]:
                _kf_tr(sl, frame, scale=(1.0, 1.0, 1.0))
        if "headphones" in boss["extra"]:
            _kf_tr(boss["extra"]["headphones"], frame, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if "reins" in boss["extra"]:
            _kf_tr(boss["extra"]["reins"], frame, scale=(1.0, 1.0, 1.0))
        if "chef" in boss["extra"]:
            _kf_tr(boss["extra"]["chef"], frame, loc=(0.0, 0.0, 0.56), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if "trash_lid" in props:
            _kf_tr(props["trash_lid"], frame, loc=(2.58, 0.12, 0.08), rot=(0.0, 0.18, 0.2), scale=(1.0, 1.0, 1.0))
        if "pot_lid" in props:
            _kf_tr(props["pot_lid"], frame, loc=(2.95, 0.95, 0.06), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if "dj_booth" in props:
            _kf_tr(props["dj_booth"], frame, loc=(1.55, 1.48, 0.0), rot=(0.0, 0.0, -0.06))
        if "dj_left" in props:
            _kf_tr(props["dj_left"], frame, loc=(-0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
        if "dj_right" in props:
            _kf_tr(props["dj_right"], frame, loc=(0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
        if "glass_door_l" in props:
            _kf_tr(props["glass_door_l"], frame, rot=(0.0, 0.0, 0.0))
        if "glass_door_r" in props:
            _kf_tr(props["glass_door_r"], frame, rot=(0.0, 0.0, 0.0))
        if "glass_pane_l" in props:
            _kf_tr(props["glass_pane_l"], frame, scale=(1.0, 1.0, 1.0))
        if "glass_pane_r" in props:
            _kf_tr(props["glass_pane_r"], frame, scale=(1.0, 1.0, 1.0))
        if "last_pin" in props:
            _kf_tr(props["last_pin"], frame, loc=(0.44, 0.14, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if boss_id == "kewpie" and "belly" in boss["extra"]:
            # Start Kewpie at normal belly size in Shots 1..3 so rapid-fire balloon inflation (0.84 -> 2.18x) reads dramatically!
            _kf_tr(boss["extra"]["belly"], frame, scale=(0.84, 0.84, 0.88))
        if "shade_mat" in sonny:
            _kf_emission_strength(sonny["shade_mat"], frame, 2.2)

    # =====================================================================
    # ACTS 1-3 (Shots 1, 2A, 2B, 3) — BESPOKE PER-BOSS CAMERA SIGNATURES
    # =====================================================================
    if f < 42.0:
        # SHOT 1 (0..42): Unique per-boss establishing angle, height, lens & weapon carry!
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

        if boss_id == "charlie":
            s_arm_r, s_fore_r = [lerp(-1.85, -2.35, t), 0.18, 0.0], [-0.45, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.75, -0.25, 0.25], [-0.95, 0.0, 0.0]
        elif boss_id == "kewpie":
            s_arm_r, s_fore_r = [-1.75, 0.20, 0.10], [-0.65, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.45, -0.45, 0.45], [-0.65, 0.0, 0.0]
        elif boss_id == "tippi":
            s_arm_r, s_fore_r = [-1.35, 0.15, 0.0], [-0.20, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.15, -0.55, 0.42], [-0.60, 0.0, 0.0]
        elif boss_id == "bessie":
            s_arm_r, s_fore_r = [-0.85, -0.55, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.95, 0.25, 0.0], [-0.65, 0.0, 0.0]
        elif boss_id == "ivy":
            s_arm_r, s_fore_r = [lerp(-1.55, -2.15, t), 0.10, 0.0], [-0.40, 0.0, 0.0]
            s_arm_l, s_fore_l = [lerp(-1.45, -1.95, t), -0.35, 0.25], [-0.45, 0.0, 0.0]
        elif boss_id == "desi":
            s_arm_r, s_fore_r = [-1.38, 0.12, 0.0], [-0.30, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.85, 0.20, 0.0], [-0.85, 0.0, 0.0]
        elif boss_id == "harry":
            s_arm_r, s_fore_r = [-0.65 - t * 0.45, 0.18, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.55, 0.22, 0.0], [-0.85, 0.0, 0.0]
        else:
            s_arm_r, s_fore_r = [lerp(-1.10, -1.52, t), 0.0, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.75, 0.18, 0.0], [-0.95, 0.0, 0.0]

        b_terror = lerp(0.15, 0.42, t)
        b_arm_l, b_fore_l = [-0.95 - t * 0.35, -0.25, 0.20], [-0.85, 0.0, 0.0]
        b_arm_r, b_fore_r = [-0.95 - t * 0.35, 0.25, -0.20], [-0.85, 0.0, 0.0]

        s1_plans = {
            "bertie":  ((-2.85, -4.75, 0.68), (-1.45, -3.65, 1.24), 52.0, 44.0, -0.14),
            "charlie": ((-1.10, -5.30, 2.35), (-0.45, -3.70, 1.72), 44.0, 36.0, 0.06),
            "desi":    ((0.45, -5.45, 2.45),  (-0.35, -3.85, 1.55), 48.0, 40.0, -0.12),
            "tippi":   ((-2.50, -4.90, 0.56), (-1.20, -3.55, 1.15), 50.0, 40.0, 0.11),
            "bessie":  ((0.85, -4.90, 1.55),  (-0.35, -3.60, 1.38), 46.0, 38.0, -0.10),
            "harry":   ((-3.10, -4.55, 0.72), (-1.65, -3.50, 1.28), 52.0, 42.0, -0.09),
            "ivy":     ((-1.40, -5.35, 1.95), (-0.75, -3.80, 1.48), 44.0, 37.0, 0.09),
            "kewpie":  ((-2.65, -4.85, 0.68), (-1.35, -3.55, 1.24), 52.0, 42.0, -0.13),
        }
        p0, p1, f0, f1, rl0 = s1_plans[boss_id]
        cam_pos = (lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t), lerp(p0[2], p1[2], t))
        cam_look = (lerp(0.05, 0.22, t), 0.10, lerp(1.24, 1.34, t))
        fov = lerp(f0, f1, t)
        roll = lerp(rl0, rl0 * 0.45, t)
        fstop = 6.3

    elif f < 56.0:
        # SHOT 2A (42..56): COMPLETELY BESPOKE per-boss Sonny acting & framing (breaks the shared CU template!)
        t = ease_out_cubic((f - 42.0) / 14.0)
        s_pos = [-1.20, 0.14, 0.0]
        s_snarl = lerp(0.55, 1.0, t)
        if boss_id == "harry":
            # Worm's-eye right-3/4: wider lens so heavy forged steel tow-hook stays cleanly INSIDE bottom frame!
            s_yaw = 0.68
            s_torso_rot = [-0.04, 0.0, -0.14 + t * 0.18]
            s_head_rot = [0.02, 0.0, -0.14]
            s_arm_r, s_fore_r = [-1.18 + t * 0.14, 0.34, 0.0], [-0.45, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.48, -0.25, 0.18], [-0.65, 0.0, 0.0]
            cam_pos = (lerp(-0.04, -0.22, t), lerp(-2.28, -1.98, t), lerp(1.06, 1.18, t))
            cam_look = (-1.04, 0.10, 1.40)
            fov = lerp(46.0, 40.0, t)
            roll = -0.14
        elif boss_id == "desi":
            # Crisp front-3/4 rooftop close-up: Sonny snarling cleanly toward camera holding the gleaming triangular wire coat hanger UP in frame beside his snarl!
            s_yaw = 0.64
            s_torso_rot = [0.14, 0.0, -0.10]
            s_head_rot = [-0.06, 0.0, -0.14]
            s_arm_r, s_fore_r = [-1.42, 0.18, 0.0], [-0.46, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.85, -0.30, 0.20], [-0.65, 0.0, 0.0]
            cam_pos = (lerp(0.22, 0.02, t), lerp(-2.06, -1.78, t), lerp(1.76, 1.66, t))
            cam_look = (-0.98, 0.12, 1.48)
            fov = lerp(40.0, 35.0, t)
            roll = 0.12
        elif boss_id == "bessie":
            # Dramatic 3/4 ECU: Sonny holds the grooved 12" black vinyl LP clearly in frame at chest/shoulder right while his grinning chipped-fang snarl reads 100% CLEAR!
            s_yaw = 0.56
            s_torso_rot = [0.06, 0.0, 0.08]
            s_head_rot = [-0.04, 0.0, -0.12]
            s_arm_r, s_fore_r = [-1.24, -0.24, 0.14], [-0.52, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.42, 0.28, 0.0], [-0.72, 0.0, 0.0]
            cam_pos = (lerp(-0.04, -0.22, t), lerp(-2.12, -1.84, t), lerp(1.58, 1.54, t))
            cam_look = (-1.02, 0.10, 1.48)
            fov = lerp(38.0, 33.0, t)
            roll = 0.10
        elif boss_id == "bertie":
            # Low bar-top angle with generous 2.39:1 top headroom so emerald champagne bottle NEVER clips top frame edge!
            s_yaw = 1.05
            s_torso_rot = [-0.04, 0.0, -0.22]
            s_head_rot = [-0.08, 0.0, -0.12]
            s_arm_r, s_fore_r = [-1.92, 0.22, 0.0], [-0.38, 0.0, 0.0]
            s_arm_l, s_fore_l = [-0.75, 0.35, 0.0], [-0.88, 0.0, 0.0]
            cam_pos = (lerp(0.38, 0.18, t), lerp(-2.05, -1.78, t), lerp(1.06, 1.18, t))
            cam_look = (-1.02, 0.12, 1.56)
            fov = lerp(46.0, 40.0, t)
            roll = 0.16
        elif boss_id == "charlie":
            # High alley dutch: Sonny rests gleaming butcher cleaver blade flat against left palm!
            s_yaw = 0.85
            s_torso_rot = [0.14, 0.0, 0.08]
            s_head_rot = [0.16, 0.0, -0.15]
            s_arm_r, s_fore_r = [-1.35, 0.22, 0.0], [-0.85, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.25, -0.35, 0.28], [-0.95, 0.0, 0.0]
            cam_pos = (lerp(0.18, 0.02, t), lerp(-2.05, -1.78, t), lerp(2.38, 2.22, t))
            cam_look = (-1.02, 0.12, 1.52)
            fov = lerp(32.0, 27.0, t)
            roll = -0.22
        elif boss_id == "tippi":
            # Cabaret apron low reverse: Sonny grips heavy chrome dance pole diagonally across chest in two hands!
            s_yaw = 1.44
            s_torso_rot = [0.06, 0.0, -0.18]
            s_head_rot = [0.04, 0.0, -0.22]
            s_arm_r, s_fore_r = [-1.42, 0.15, 0.0], [-0.35, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.28, -0.45, 0.35], [-0.65, 0.0, 0.0]
            cam_pos = (lerp(-0.55, -0.62, t), lerp(-1.95, -1.68, t), lerp(1.06, 1.18, t))
            cam_look = (-0.98, 0.12, 1.54)
            fov = lerp(36.0, 30.0, t)
            roll = -0.24
        elif boss_id == "ivy":
            # Dockside 3/4 high: Sonny lifts glowing purple-wisteria Tiffany lamp up into frame!
            s_yaw = 1.18
            s_torso_rot = [0.12, 0.0, -0.14]
            s_head_rot = [0.12, 0.0, -0.14]
            s_arm_r, s_fore_r = [-1.88, 0.12, 0.0], [-0.45, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.52, -0.35, 0.28], [-0.65, 0.0, 0.0]
            cam_pos = (lerp(0.52, 0.32, t), lerp(-2.02, -1.75, t), lerp(2.22, 2.08, t))
            cam_look = (-0.98, 0.12, 1.56)
            fov = lerp(34.0, 28.0, t)
            roll = 0.18
        else:
            # Kewpie: Barrel-level low angle pulled wider so launcher muzzle stays 100% INSIDE upper-right frame!
            s_yaw = 1.28
            s_torso_rot = [0.08, 0.0, -0.08]
            s_head_rot = [0.02, 0.0, 0.12]
            s_arm_r, s_fore_r = [-1.62, 0.12, 0.0], [-0.25, 0.0, 0.0]
            s_arm_l, s_fore_l = [-1.52, -0.42, 0.35], [-0.42, 0.0, 0.0]
            cam_pos = (lerp(-0.08, -0.22, t), lerp(-2.12, -1.85, t), lerp(1.12, 1.24, t))
            cam_look = (-0.82, 0.12, 1.48)
            fov = lerp(46.0, 40.0, t)
            roll = -0.20
        fstop = 4.0
        key_e = 1520.0

    elif f < 72.0:
        # SHOT 2B (56..72): Clean signature weapon hero insert with bright glint!
        t = ease_out_cubic((f - 56.0) / 16.0)
        s_pos = [-1.24, 0.14, 0.0]
        s_yaw = 1.38
        s_snarl = 1.0
        b_pos = [2.65, 0.25, 0.0]
        s_arm_r = [-1.36 - t * 0.14, -0.05, 0.0]
        s_fore_r = [-0.20, 0.0, 0.0]
        s_arm_l = [-1.10, -0.42, 0.35] if boss_id in ("tippi", "kewpie", "charlie") else [-0.62, 0.18, 0.0]
        s_fore_l = [-0.55, 0.0, 0.0]
        glint_scale = max(0.001, math.sin(t * math.pi) * 1.45)

        w_look_x = -0.32 if boss_id in ("tippi", "kewpie") else -0.46
        w_look_z = 1.32 if boss_id in ("charlie", "ivy", "harry") else 1.26
        cam_pos = (lerp(0.68, 0.48, t), lerp(-2.55, -2.20, t), lerp(1.32, 1.40, t))
        cam_look = (w_look_x, 0.08, w_look_z)
        fov = lerp(46.0, 40.0, t)
        roll = -0.10 if boss_id not in ("tippi", "bessie", "ivy") else 0.10
        fstop = 4.2
        key_e = 1560.0

    elif f < 106.0:
        # SHOT 3 (72..106): Bespoke Vertigo dolly-zoom terror shot (Sonny cleanly out of frustum)
        t = ease_in_out_quad((f - 72.0) / 34.0)
        s3_dirs = {
            "bertie":  ((-0.68, -0.73, -0.14), 62.0, 24.0, 0.12),
            "charlie": ((-0.35, -0.88, 0.28),  58.0, 24.0, -0.10),
            "desi":    ((-0.78, -0.60, -0.16), 62.0, 25.0, 0.14),
            "tippi":   ((-0.42, -0.90, -0.18), 60.0, 24.0, -0.12),
            "bessie":  ((-0.62, -0.76, 0.18),  60.0, 25.0, 0.11),
            "harry":   ((-0.74, -0.66, -0.12), 62.0, 24.0, -0.13),
            "ivy":     ((-0.38, -0.90, 0.14),  58.0, 23.0, 0.09),
            "kewpie":  ((-0.70, -0.70, -0.16), 62.0, 25.0, -0.11),
        }
        cdir_t, fv_a, fv_b, rl_end = s3_dirs[boss_id]
        fov = lerp(fv_a, fv_b, t)
        base_tan = math.tan(math.radians(fv_a) / 2.0)
        cur_tan = math.tan(math.radians(fov) / 2.0)
        dist = 1.72 * (base_tan / cur_tan)
        cam_dir = Vector(cdir_t).normalized()
        look_pt = Vector((1.12, -0.05, boss_face_z - 0.10))
        c_pt = look_pt + cam_dir * dist
        cam_pos = (c_pt.x, c_pt.y, max(0.55, c_pt.z))
        cam_look = (look_pt.x, look_pt.y, look_pt.z)
        roll = lerp(rl_end * 0.25, rl_end, t)
        fstop = 4.5

        b_rot = [0.0, 0.0, -1.12]
        b_terror = lerp(0.45, 1.0, t)
        b_head_rot = [-0.08 - t * 0.14, 0.0, 0.0]

        if boss_id == "bertie":
            b_arm_l, b_fore_l = [-0.85, -0.65, 0.40], [-0.95, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.45, 0.55, -0.35], [-0.45, 0.0, 0.0]
            b_torso_rot = [-0.14 * t, 0.0, 0.18 * t]
        elif boss_id == "charlie":
            b_arm_l, b_fore_l = [-1.95 - t * 0.35, -0.55, 0.45], [-0.85, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.95 - t * 0.35, 0.55, -0.45], [-0.85, 0.0, 0.0]
        elif boss_id == "desi":
            b_arm_l, b_fore_l = [-1.45, -0.85, 0.55], [-0.65, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.45, 0.85, -0.55], [-0.65, 0.0, 0.0]
            b_torso_rot = [-0.16 * t, 0.0, -0.12 * t]
        elif boss_id == "tippi":
            b_arm_l, b_fore_l = [-1.25, 0.55, 0.45], [-1.35, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.55, -0.45, -0.25], [-0.95, 0.0, 0.0]
        elif boss_id == "bessie":
            b_arm_l, b_fore_l = [-2.05, -0.35, 0.25], [-1.35, 0.0, 0.0]
            b_arm_r, b_fore_r = [-2.05, 0.35, -0.25], [-1.35, 0.0, 0.0]
        elif boss_id == "harry":
            b_arm_l, b_fore_l = [-1.15, -0.45, 0.35], [-1.15, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.55, 0.45, -0.35], [-0.75, 0.0, 0.0]
        elif boss_id == "ivy":
            b_arm_l, b_fore_l = [-1.65, -0.65, 0.45], [-0.65, 0.0, 0.0]
            b_arm_r, b_fore_r = [-1.65, 0.65, -0.45], [-0.65, 0.0, 0.0]
        else:
            b_pos = [1.18 + t * 0.16, -0.05, 0.0]
            b_arm_l, b_fore_l = [-0.85, 0.55, 0.35], [-1.35, 0.0, 0.0]
            b_arm_r, b_fore_r = [-0.85, -0.55, -0.35], [-1.35, 0.0, 0.0]

        s_pos = [-3.40, 0.55, 0.0]
        weapon_scale = (0.001, 0.001, 0.001)

    # =====================================================================
    # ACTS 4-6 (Shots 4A, 4B, 5A, 5B, 5C, 6): 8 NOVEL-ACCURATE FATALITIES!
    # =====================================================================
    else:
        # Anticipation ramps (3 frames before Beats 2/3/4) + crisp 2-3f hitstops + snap release!
        ant_a = clamp01((f - 196.0) / 6.0) if 196.0 <= f < 202.0 else 0.0
        ant_b = clamp01((f - 230.0) / 6.0) if 230.0 <= f < 236.0 else 0.0
        ant_c = clamp01((f - 260.0) / 6.0) if 260.0 <= f < 266.0 else 0.0

        p4_a = ease_out_cubic(max(0.0, (f - 112.0) / 40.0)) if f < 152.0 else 1.0
        p4_b = ease_out_cubic(max(0.0, (f - 152.0) / 44.0)) if (152.0 <= f < 196.0) else (1.0 if f >= 196.0 else 0.0)
        p5a = ease_out_cubic(max(0.0, (f - 206.0) / 24.0)) if f < 230.0 else (1.0 if f >= 230.0 else 0.0)
        p5b = ease_out_cubic(max(0.0, (f - 240.0) / 20.0)) if f < 260.0 else (1.0 if f >= 260.0 else 0.0)
        p5c = ease_out_cubic(max(0.0, (f - 270.0) / 22.0)) if f < 292.0 else (1.0 if f >= 292.0 else 0.0)
        p6 = ease_in_out_quad(max(0.0, (f - 292.0) / max(1.0, fatal_frames - 292.0))) if f >= 292.0 else 0.0

        # Readable squash-and-stretch impulse on beat contact
        b1_hit = math.exp(-max(0.0, f - 106.0) * 0.14)
        b_pelvis_scale = (1.0 + 0.18 * b1_hit, 1.0 + 0.18 * b1_hit, 1.0 - 0.16 * b1_hit)

        s_snarl = 1.0 if f < 292.0 else 0.10
        b_terror = 1.0 if f < 266.0 else 0.12
        b_dead = f >= 264.0

        s_pelvis_z = 0.72
        s_hip_l, s_knee_l = [-0.66, 0.0, 0.0], [0.86, 0.0, 0.0]
        s_hip_r, s_knee_r = [0.50, 0.0, 0.0], [0.24, 0.0, 0.0]
        s_torso_rot = [0.28, 0.0, -0.24 + 0.36 * p4_b]
        s_chest_rot = [0.10, 0.0, -0.18 + 0.32 * p4_b]

        # =================================================================
        # 1. BERTIE: LAST CALL (NOVEL.md:274-303 — Champagne bottle FOREHEAD SMASH -> Metal TRASH CAN!)
        # =================================================================
        if boss_id == "bertie":
            trash_can = props.get("barrel")
            trash_lid = props.get("trash_lid")
            broken_neck = sonny.get("weapon_proj")
            broken_hand = sonny.get("broken_neck_hand")
            fly_tooth = sonny.get("flying_tooth")

            if f >= 152.0 and broken_hand:
                _kf_tr(broken_hand, frame, scale=(0.001, 0.001, 0.001))
            if f >= 152.0 and fly_tooth:
                _kf_tr(fly_tooth, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                if trash_can:
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if trash_lid:
                    _kf_tr(trash_lid, frame, loc=(2.78, 0.12, 0.08), rot=(0.0, 0.18, 0.2), scale=(1.0, 1.0, 1.0))
                if f < 152.0:
                    # 4A: Champagne bottle SMASHES SQUARE ONTO BERTIE'S FOREHEAD (arms wide so forehead contact is 100% CLEAR!), hand grips broken neck & GOLD TOOTH pops flying!
                    s_pos = [lerp(-0.44, -0.22, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.10, 0.0, -0.22]
                    s_arm_r = [-2.22 + 0.28 * p4_a, 0.12 * p4_a, 0.0]
                    s_fore_r = [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.45, 0.20], [-1.25, 0.0, 0.0]
                    # Swap whole bottle -> hand-gripped broken bottle neck right after forehead smash (f56/sf=112 shows intact bottle contact!)
                    smashed = f >= 114.0
                    weapon_scale = (0.001, 0.001, 0.001) if smashed else (1.0, 1.0, 1.0)
                    if broken_hand:
                        _kf_tr(broken_hand, frame, scale=(1.12, 1.12, 1.12) if smashed else (0.001, 0.001, 0.001))
                    if broken_neck:
                        _kf_tr(broken_neck, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    if fly_tooth:
                        if smashed:
                            tt_f = clamp01((f - 114.0) / 34.0)
                            _kf_tr(fly_tooth, frame, loc=(lerp(1.06, 2.28, tt_f), lerp(-0.18, -0.55, tt_f), 1.82 + math.sin(tt_f * math.pi) * 0.56 - tt_f * 0.45), rot=(tt_f * 12.0, tt_f * 8.0, 0.0), scale=(1.35, 1.35, 1.35))
                        else:
                            _kf_tr(fly_tooth, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    b_pos = [lerp(1.16, 1.44, p4_a), -0.02, 0.0]
                    b_torso_rot = [-0.24 - 0.26 * p4_a, 0.0, 0.18 * p4_a]
                    b_head_rot = [-0.36 - 0.18 * p4_a, 0.12 * p4_a, 0.0]
                    # Flung WIDE to sides so paws NEVER block the bottle-to-forehead impact!
                    b_arm_l, b_fore_l = [-1.05, -1.15, 0.45], [-0.35, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-1.05, 1.15, -0.45], [-0.35, 0.0, 0.0]
                    wound_origin = (b_pos[0] - 0.18, -0.08, 1.94)
                    splash_strength = 0.92
                    cam_pos = (lerp(0.08, 0.44, p4_a), lerp(-3.35, -2.95, p4_a), lerp(1.62, 1.78, p4_a))
                    cam_look = (0.72, -0.02, 1.84)
                    fov = lerp(42.0, 38.0, p4_a)
                    roll = lerp(-0.08, -0.12, p4_a)
                else:
                    # 4B (HARD CUT at sf=152!): Sonny tosses broken neck aside & grabs dazed Bertie by the vest!
                    weapon_scale = (0.001, 0.001, 0.001)
                    if broken_neck:
                        _kf_tr(broken_neck, frame, loc=(lerp(0.55, -0.20, p4_b), 0.12, lerp(1.65, 0.08, ease_in_cubic(p4_b))), rot=(p4_b * 5.2, 1.15, p4_b * 3.0), scale=(1.1, 1.1, 1.1))
                    s_pos = [lerp(-0.24, 0.18, p4_b), 0.14, 0.0]
                    s_arm_r, s_fore_r = [-1.52, 0.10, 0.0], [-0.35, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.52, -0.15, 0.0], [-0.35, 0.0, 0.0]
                    b_pos = [lerp(1.44, 1.66, p4_b), 0.12, 0.0]
                    b_torso_rot = [-0.46, 0.14 * math.sin(f * 0.4), 0.24]
                    b_head_rot = [-0.32, 0.18, 0.0]
                    b_arm_l, b_fore_l = [-1.55, -0.85, 0.45], [-0.65, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-1.55, 0.85, -0.45], [-0.65, 0.0, 0.0]
                    wound_origin = (b_pos[0] - 0.15, 0.05, 1.84)
                    splash_strength = 0.85
                    cam_pos = (lerp(1.48, 1.18, p4_b), lerp(-4.15, -3.85, p4_b), lerp(1.68, 1.56, p4_b))
                    cam_look = (0.72, 0.06, 1.64)
                    fov = 44.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Anticipation wind-up -> Sonny hoists & SLAMS Bertie onto the galvanized metal trash can rim (accordion squash + can bulge!)
                weapon_scale = (0.001, 0.001, 0.001)
                if broken_neck:
                    _kf_tr(broken_neck, frame, loc=(-0.22, 0.14, 0.08), rot=(5.2, 1.15, 3.0), scale=(1.1, 1.1, 1.1))
                s_pos = [lerp(0.18, 0.56, p5a) - ant_a * 0.18, 0.14, 0.0]
                s_torso_rot = [0.22 - ant_a * 0.35 + p5a * 0.25, 0.0, -0.35]
                s_arm_r, s_fore_r = [-2.25 + p5a * 0.75, 0.15, 0.0], [-0.25, 0.0, 0.0]
                s_arm_l, s_fore_l = [-2.15 + p5a * 0.75, -0.20, 0.0], [-0.25, 0.0, 0.0]
                # TRUE OVER-THE-RIM HOIST & ACCORDION DROP: lifts Bertie cleanly ABOVE z=1.26 metal rim BEFORE dropping inside (ZERO apron/leg-through-can-wall clip!)
                b_pos = [lerp(1.66, 1.92, p5a), lerp(0.12, 0.55, p5a), lerp(0.45, 1.32, math.sin(p5a * math.pi * 0.65)) if p5a < 0.72 else lerp(1.32, 0.62, (p5a - 0.72) / 0.28)]
                b_rot = [0.52 * p5a, 0.14 * p5a, -1.05]
                b_torso_rot = [0.48 * p5a, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.55 * p5a, 0.18 * p5a, 0.0], [-1.55 * p5a, -0.18 * p5a, 0.0]
                b_knee_l, b_knee_r = [2.15 * p5a, 0.0, 0.0], [2.15 * p5a, 0.0, 0.0]
                sq = math.exp(-max(0.0, f - 202.0) * 0.22) if f >= 202.0 else 0.0
                b_pelvis_scale = (lerp(0.88, 0.64, p5a) + 0.14 * sq, lerp(0.84, 0.60, p5a) + 0.14 * sq, lerp(0.96, 0.84, p5a) - 0.16 * sq)
                if trash_can:
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.0, 0.05 * sq, 0.0), scale=(1.0 + 0.18 * sq, 1.0 + 0.18 * sq, 1.0 - 0.10 * sq))
                wound_origin = (1.92, 0.55, 1.44)
                splash_strength = 1.08
                cam_pos = (lerp(-1.65, -1.25, p5a), lerp(-3.55, -3.15, p5a), lerp(1.18, 1.42, p5a))
                cam_look = (1.15, 0.28, 1.44)
                fov = 44.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: Second crushing slam jamming Bertie DEEP into the dented metal trash can!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [lerp(0.56, 0.32, p5b) - ant_b * 0.12, 0.14, 0.0]
                s_torso_rot = [0.36 - ant_b * 0.28, 0.0, -0.40]
                s_arm_l, s_fore_l = [-1.85 + p5b * 0.55, -0.20, 0.0], [-0.20, 0.0, 0.0]
                s_arm_r, s_fore_r = [-1.85 + p5b * 0.55, 0.20, 0.0], [-0.20, 0.0, 0.0]
                b_pos = [1.92, 0.56, lerp(0.52, -0.04, p5b)]
                b_pelvis_z = lerp(0.80, 0.52, p5b)
                b_pelvis_scale = (lerp(1.0, 0.72, p5b), lerp(1.0, 0.68, p5b), lerp(1.0, 0.86, p5b))
                b_rot = [0.10, 0.06 * p5b, -0.68]
                b_hip_l, b_knee_l = [-1.62 * p5b, 0.0, 0.0], [2.20 * p5b, 0.0, 0.0]
                b_hip_r, b_knee_r = [-1.62 * p5b, 0.0, 0.0], [2.20 * p5b, 0.0, 0.0]
                sq = math.exp(-max(0.0, f - 236.0) * 0.20) if f >= 236.0 else 0.0
                if trash_can:
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.06 * sq, 0.10 * sq, 0.0), scale=(1.0 + 0.16 * sq, 1.0 + 0.16 * sq, 1.0 - 0.09 * sq))
                wound_origin = (1.92, 0.55, 1.38)
                splash_strength = 1.05
                cam_pos = (lerp(-0.35, 0.25, p5b), lerp(-4.25, -3.75, p5b), lerp(2.85, 2.45, p5b))
                cam_look = (1.42, 0.38, 1.34)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: Bertie crammed 100% INSIDE dented galvanized trash can — ONLY battered X-eyed head, ears, lolling tongue & limp paws over rolled steel rim!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.55, 0.14, 0.0]
                sq = math.exp(-max(0.0, f - 266.0) * 0.20) if f >= 266.0 else 0.0
                b_pos = [1.92, 0.58, -0.04 - 0.05 * sq]
                b_pelvis_z = 0.52
                b_pelvis_scale = (0.72, 0.68, 0.86)
                b_rot = [0.06, 0.08, -0.42]
                b_torso_rot = [0.12, 0.08, 0.0]
                b_head_rot = [0.36, 0.26, -0.12]
                # Limp clawed bear arms flopped cleanly OVER the front rolled steel rim; legs tucked tight INSIDE can!
                b_arm_l, b_fore_l = [-1.42, -0.45, 0.25], [-0.45, 0.0, 0.0]
                b_arm_r, b_fore_r = [-1.42, 0.45, -0.25], [-0.45, 0.0, 0.0]
                b_hip_l, b_knee_l = [-1.65, 0.0, 0.0], [2.25, 0.0, 0.0]
                b_hip_r, b_knee_r = [-1.65, 0.0, 0.0], [2.25, 0.0, 0.0]
                if trash_can:
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.04, 0.06 + 0.06 * sq, 0.0), scale=(1.10, 1.10, 0.94))
                if trash_lid:
                    lt = ease_out_cubic(p5c)
                    _kf_tr(trash_lid, frame, loc=(lerp(2.78, 1.96, lt), lerp(0.12, 0.54, lt), lerp(0.08, 2.35, lt)), rot=(0.35 * lt, 0.18 + lt * 1.4, 0.2), scale=(1.0, 1.0, 1.0))
                wound_origin = (1.92, 0.48, 1.38)
                splash_strength = 0.92
                cam_pos = (lerp(1.18, 0.96, p5c), lerp(-3.15, -2.75, p5c), lerp(1.56, 1.46, p5c))
                cam_look = (1.88, 0.52, 1.36)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Bertie crammed inside grounded dented galvanized trash can, metal lid settled PHYSICALLY crooked on skull/rim (z=1.70, ZERO hovering air gap or ear slice!), broken bottle neck tossed cleanly INTO the open can!
                weapon_scale = (0.001, 0.001, 0.001)
                if broken_neck:
                    if f < 312.0:
                        _kf_tr(broken_neck, frame, loc=(-0.72, 0.04, 1.18), rot=(0.45, 0.85, 0.3), scale=(1.12, 1.12, 1.12))
                    elif f < 342.0:
                        tt = (f - 312.0) / 30.0
                        _kf_tr(broken_neck, frame, loc=(lerp(-0.72, 1.88, tt), lerp(0.04, 0.50, tt), lerp(1.18, 1.28, tt) + math.sin(tt * math.pi) * 0.58), rot=(tt * 6.5, tt * 4.2, 0.6), scale=(1.12, 1.12, 1.12))
                    else:
                        # Drops cleanly INSIDE the open trash can rim!
                        dt = clamp01((f - 342.0) / 8.0)
                        _kf_tr(broken_neck, frame, loc=(1.88, 0.50, lerp(1.28, 0.62, ease_in_cubic(dt))), rot=(6.5 + dt * 1.4, 4.2, 0.6), scale=(1.0, 1.0, 1.0))
                b_pos = [1.92, 0.56, 0.14]
                b_pelvis_z = 0.52
                b_pelvis_scale = (0.72, 0.66, 0.86)
                b_rot = [0.06, 0.08, -0.35]
                b_torso_rot = [0.10, 0.06, 0.0]
                lid_hit = math.exp(-max(0.0, f - 318.0) * 0.18) if f >= 318.0 else 0.0
                b_head_rot = [0.22 + 0.14 * lid_hit, 0.22, -0.10]
                b_arm_l, b_fore_l = [-1.42, -0.45, 0.25], [-0.48, 0.0, 0.0]
                b_arm_r, b_fore_r = [-1.42, 0.45, -0.25], [-0.48, 0.0, 0.0]
                b_hip_l, b_knee_l = [-1.65, 0.0, 0.0], [2.25, 0.0, 0.0]
                b_hip_r, b_knee_r = [-1.65, 0.0, 0.0], [2.25, 0.0, 0.0]
                if trash_can:
                    can_wob = math.sin(max(0.0, f - 318.0) * 0.35) * 0.04 * math.exp(-max(0.0, f - 318.0) * 0.035)
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.04, 0.06 + can_wob, 0.0), scale=(1.10, 1.10, 0.94))
                if trash_lid:
                    if f < 318.0:
                        drop_t = ease_in_cubic((f - 292.0) / 26.0)
                        _kf_tr(trash_lid, frame, loc=(1.94, 0.58, lerp(2.28, 1.71, drop_t)), rot=(-0.18, lerp(-0.82, -0.30, drop_t), 0.22), scale=(1.0, 1.0, 1.0))
                    else:
                        dt = f - 318.0
                        rock = math.sin(dt * 0.45) * 0.10 * math.exp(-dt * 0.025)
                        bounce_z = abs(math.sin(dt * 0.45)) * 0.04 * math.exp(-dt * 0.05)
                        # Rests FLUSH crooked right atop Bertie's bear skull/crown (z=1.71 -> ZERO hover, ZERO ear clip!)
                        _kf_tr(trash_lid, frame, loc=(1.94, 0.58, 1.71 + bounce_z), rot=(-0.18 + rock * 0.32, -0.30 + rock, 0.22), scale=(1.0, 1.0, 1.0))
                pool_origin = (1.88, 0.48)

        # =================================================================
        # 2. CHARLIE: SPECIAL OF THE DAY (NOVEL.md:505-512 — Cleaver -> Bound Headfirst into Boiling Pot + Surviving Chef!)
        # =================================================================
        elif boss_id == "charlie":
            pot = props.get("pot")
            pot_lid = props.get("pot_lid")
            boil_over = props.get("boil_over")
            bubbles = props.get("bubbles", [])
            chef = boss["extra"].get("chef")
            chef_surv = boss["extra"].get("chef_survivor")
            reins = boss["extra"].get("reins")
            twine = boss["extra"].get("twine_bundle")
            wflag = boss["extra"].get("white_flag")
            crab_l = boss["extra"].get("crab_left")
            crab_r = boss["extra"].get("crab_right")
            crab_core = boss["extra"].get("crab_core")
            puff_origin = (2.18, 0.62, 1.24)
            puff_strength = 0.72 if f < 236.0 else 1.25

            # Continuous lively boiling broth bubbles all the way through fr=195!
            for bi, b_obj in enumerate(bubbles):
                bp = (math.sin(f * 0.34 + bi * 1.7) * 0.5 + 0.5)
                sc_b = 0.55 + bp * 0.85
                _kf_tr(b_obj, frame, loc=(b_obj.location[0], b_obj.location[1], 0.85 + bp * 0.06), scale=(sc_b, sc_b, sc_b * 0.72))

            if f < 196.0:
                if boil_over:
                    _kf_tr(boil_over, frame, scale=(0.001, 0.001, 0.001))
                if twine:
                    _kf_tr(twine, frame, scale=(0.001, 0.001, 0.001))
                if wflag:
                    _kf_tr(wflag, frame, scale=(0.001, 0.001, 0.001))
                if chef_surv:
                    _kf_tr(chef_surv, frame, scale=(0.001, 0.001, 0.001))
                if reins:
                    _kf_tr(reins, frame, scale=(0.001, 0.001, 0.001) if f >= 112.0 else (1.0, 1.0, 1.0))

                if f < 152.0:
                    # 4A: TIGHT PUNCH-IN — Claude cleanly LEFT of copper stockpot (ZERO crab-through-pot clip!) & wider top headroom above mouse chef hat!
                    s_pos = [lerp(-0.92, -0.74, p4_a), 0.14, 0.0]
                    chop_t = ease_out_cubic(min(1.0, p4_a * 2.6))
                    s_arm_r, s_fore_r = [lerp(-2.08, -1.52, chop_t), -0.16, 0.0], [-0.14, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.45, 0.25], [-1.25, 0.0, 0.0]
                    b_pos = [0.68, -0.18, 0.0]
                    b_rot = [0.0, 0.0, -0.58]
                    b_head_rot = [0.30 * p4_a, 0.0, 0.0]
                    b_pelvis_z = 0.68 - 0.10 * p4_a
                    if crab_l and crab_r and crab_core:
                        _kf_tr(crab_l, frame, loc=(-0.18 * p4_a, 0.0, 0.16), rot=(0.0, -0.34 * p4_a, 0.0))
                        _kf_tr(crab_r, frame, loc=(0.18 * p4_a, 0.0, 0.16), rot=(0.0, 0.34 * p4_a, 0.0))
                        _kf_tr(crab_core, frame, scale=(0.2 + 0.90 * p4_a, 0.2 + 0.90 * p4_a, 0.2 + 0.90 * p4_a))
                    if chef:
                        _kf_tr(chef, frame, loc=(0.24 * p4_a, 0.08 * p4_a, 0.56 + math.sin(p4_a * math.pi * 0.7) * 0.46), rot=(p4_a * 2.2, p4_a * 1.4, 0.0), scale=(1.0, 1.0, 1.0))
                    wound_origin = (0.52, -0.18, 1.24)
                    splash_strength = 0.92
                    cam_pos = (lerp(-0.22, 0.18, p4_a), lerp(-3.75, -3.45, p4_a), lerp(1.78, 1.94, p4_a))
                    cam_look = (0.36, -0.10, 1.44)
                    fov = lerp(44.0, 40.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny yanks cleaver high & launches flour-dusted chef spinning (still cleanly LEFT of copper stockpot!)
                    s_pos = [lerp(-0.74, -0.92, p4_b), 0.14, 0.0]
                    s_arm_r, s_fore_r = [lerp(-1.58, -2.42, p4_b), -0.18 * p4_b, 0.0], [-0.25, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.65, 0.38, 0.0], [-1.15, 0.0, 0.0]
                    b_pos = [lerp(0.68, 0.88, p4_b), -0.10, 0.0]
                    b_rot = [0.0, 0.0, -0.82]
                    if crab_l and crab_r and crab_core:
                        _kf_tr(crab_l, frame, loc=(-0.20 - 0.14 * p4_b, 0.0, 0.16), rot=(0.0, -0.40 - 0.20 * p4_b, 0.0))
                        _kf_tr(crab_r, frame, loc=(0.20 + 0.14 * p4_b, 0.0, 0.16), rot=(0.0, 0.40 + 0.20 * p4_b, 0.0))
                        _kf_tr(crab_core, frame, scale=(1.12, 1.12, 1.12))
                    if chef:
                        _kf_tr(chef, frame, loc=(0.35 + 0.45 * p4_b, 0.12, lerp(1.02, 0.72, p4_b)), rot=(3.2 + p4_b * 1.8, 1.8, 0.0), scale=(1.0, 1.0, 1.0))
                    wound_origin = (b_pos[0] - 0.10, 0.02, 1.24)
                    splash_strength = 1.15
                    cam_pos = (lerp(1.25, 0.98, p4_b), lerp(-4.15, -3.85, p4_b), lerp(1.92, 1.76, p4_b))
                    cam_look = (0.58, 0.02, 1.44)
                    fov = 45.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: VISIBLE BUTCHER'S TWINE LEG-BINDING & OVERHEAD HOIST! Sonny cinches all 8 crab legs tight & hoists Claude HIGH ABOVE the boiling copper pot!
                if reins:
                    _kf_tr(reins, frame, scale=(0.001, 0.001, 0.001))
                if chef:
                    _kf_tr(chef, frame, scale=(0.001, 0.001, 0.001))
                if chef_surv:
                    _kf_tr(chef_surv, frame, loc=(3.28, 0.22, 0.06), rot=(0.0, 0.0, -0.65), scale=(0.88, 0.88, 0.88))
                s_pos = [-0.28 - ant_a * 0.14, 0.14, 0.0]
                s_arm_r, s_fore_r = [-2.25 - ant_a * 0.25, -0.25 * p5a, 0.0], [-0.15, 0.0, 0.0]
                b_pos = [lerp(0.92, 2.08, p5a), lerp(-0.10, 0.56, p5a), lerp(0.15, 1.48, p5a)]
                b_rot = [lerp(0.0, -1.65, p5a), 0.0, -0.82]
                # Pull all 8 jointed legs tight together into a butcher's-twine ponytail bundle!
                b_hip_l, b_hip_r = [0.0, 0.95 * p5a, 0.0], [0.0, -0.95 * p5a, 0.0]
                wound_origin = (b_pos[0], 0.15, 1.68)
                splash_strength = 0.72
                cam_pos = (lerp(-1.25, -0.85, p5a), lerp(-3.85, -3.55, p5a), lerp(1.52, 1.78, p5a))
                cam_look = (1.35, 0.28, 1.56)
                fov = 46.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: HEADFIRST DUNK INTO BOILING STOCKPOT — massive broth splash & boil-over!
                s_pos = [lerp(-0.12, 0.36, p5b), 0.14, 0.0]
                s_hip_r, s_knee_r = [-1.25 * p5b, 0.0, 0.0], [0.20, 0.0, 0.0]
                b_pos = [lerp(1.88, 2.18, p5b), lerp(0.44, 0.62, p5b), lerp(0.62, 1.56, p5b) + math.sin(p5b * math.pi) * 0.48]
                b_rot = [lerp(-0.95, -2.65, p5b), 0.14 * p5b, -1.15]
                b_hip_l, b_hip_r = [0.0, 0.92 * p5b, 0.0], [0.0, -0.92 * p5b, 0.0]
                if boil_over and f >= 242.0:
                    bt = clamp01((f - 242.0) / 14.0)
                    _kf_tr(boil_over, frame, scale=(1.0, 1.0, bt))
                if pot:
                    sq = math.exp(-max(0.0, f - 236.0) * 0.22) if f >= 236.0 else 0.0
                    _kf_tr(pot, frame, loc=(2.18, 0.62, 0.26), scale=(1.0 + 0.10 * sq, 1.0 + 0.10 * sq, 1.0 - 0.05 * sq))
                wound_origin = (2.18, 0.62, 1.38)
                splash_strength = 1.15
                cam_pos = (lerp(-0.15, 0.42, p5b), lerp(-4.25, -3.75, p5b), lerp(3.05, 2.65, p5b))
                cam_look = (1.62, 0.42, 1.38)
                fov = 44.0
                roll = -0.14
            elif f < 292.0:
                # BEAT 4 CLIMAX: Boiled crab seated HEADFIRST in tight copper pot — rim-draped X-eyed eyestalks + twine-tied bundle cleanly visible above rim!
                s_pos = [-2.65, 0.14, 0.0]
                b_pos = [2.18, 0.62, lerp(1.62, 1.24, p5c)]
                b_rot = [-2.65, 0.14, -1.15]
                _kf_tr(boss["hip_l"], frame, scale=(0.001, 0.001, 0.001))
                _kf_tr(boss["hip_r"], frame, scale=(0.001, 0.001, 0.001))
                if twine:
                    _kf_tr(twine, frame, scale=(1.0, 1.0, 1.0))
                if boil_over:
                    _kf_tr(boil_over, frame, scale=(1.0, 1.0, 1.0))
                if chef:
                    _kf_tr(chef, frame, scale=(0.001, 0.001, 0.001))
                if chef_surv:
                    sh = math.sin(f * 0.75) * 0.03
                    _kf_tr(chef_surv, frame, loc=(3.08 + sh, 0.42, 0.08), rot=(0.0, sh * 2.0, -0.52), scale=(0.86, 0.86, 0.86))
                if pot:
                    _kf_tr(pot, frame, loc=(2.18, 0.62, 0.26), scale=(1.0 + 0.05 * math.sin(p5c * math.pi), 1.0 + 0.05 * math.sin(p5c * math.pi), 1.0))
                if pot_lid:
                    lt = ease_out_cubic(p5c)
                    _kf_tr(pot_lid, frame, loc=(lerp(3.15, 1.44, lt), lerp(1.05, 0.84, lt), lerp(0.06, 1.98, lt)), rot=(0.20 * lt, -0.78 * lt, 0.18 * lt), scale=(1.0, 1.0, 1.0))
                wound_origin = (2.18, 0.62, 1.38)
                splash_strength = 0.95
                cam_pos = (lerp(1.25, 1.05, p5c), lerp(-2.95, -2.55, p5c), lerp(2.26, 2.08, p5c))
                cam_look = (2.12, 0.56, 1.44)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Claude's cracked shell & TWO BOLD X-EYED EYESTALKS draped OVER FRONT COPPER RIM + 8 twine-tied legs + cooked claw GRIPPING white surrender flag + far-left tilted lid!
                b_pos = [2.18, 0.62, 0.92]
                b_rot = [-2.65, 0.14, -1.15]
                _kf_tr(boss["hip_l"], frame, scale=(0.001, 0.001, 0.001))
                _kf_tr(boss["hip_r"], frame, scale=(0.001, 0.001, 0.001))
                if twine:
                    tw_j = math.sin(f * 0.28) * 0.05 * math.exp(-max(0.0, f - 292.0) * 0.03)
                    _kf_tr(twine, frame, rot=(tw_j, -tw_j * 0.6, 0.0), scale=(1.0, 1.0, 1.0))
                if boil_over:
                    _kf_tr(boil_over, frame, scale=(1.0, 1.0, 1.0))
                if chef:
                    _kf_tr(chef, frame, scale=(0.001, 0.001, 0.001))
                if chef_surv:
                    sh = math.sin(f * 0.72) * 0.03
                    # Cleared cleanly RIGHT of the hearth flames & pot edge (ZERO clipping into hearth!)
                    _kf_tr(chef_surv, frame, loc=(3.32 + sh, 0.18, 0.06), rot=(0.0, sh * 2.2, -0.45), scale=(0.86, 0.86, 0.86))
                if pot_lid:
                    if f < 316.0:
                        dt = ease_in_cubic((f - 292.0) / 24.0)
                        _kf_tr(pot_lid, frame, loc=(1.42, 0.74, lerp(1.78, 1.28, dt)), rot=(0.14, -0.58, 0.20), scale=(1.0, 1.0, 1.0))
                    else:
                        rat = abs(math.sin((f - 316.0) * 0.48))
                        # Seated solidly lower-left clear of the 8 twine-tied legs & rising steam!
                        _kf_tr(pot_lid, frame, loc=(1.42, 0.74, 1.28 + rat * 0.040), rot=(0.14 + rat * 0.05, -0.58 - rat * 0.07, 0.20), scale=(1.0, 1.0, 1.0))
                if wflag:
                    if f >= 312.0:
                        ft = ease_out_cubic(min(1.0, (f - 312.0) / 14.0))
                        wave = math.sin(f * 0.26) * 0.22
                        # Stays anchored inside twine_bundle at cooked claw mount (0.48, -0.24, 0.22) — ZERO floating stick!
                        _kf_tr(wflag, frame, loc=(0.48, -0.24, 0.22), rot=(0.0, wave, 0.0), scale=(ft, ft, ft))
                    else:
                        _kf_tr(wflag, frame, scale=(0.001, 0.001, 0.001))
                pool_origin = (1.88, 0.52)

        # =================================================================
        # 3. DESI: LINE DRY (Round 4C — Punch-in Hanger INTO Open Beak -> Hook onto Taut Clothesline -> 1s Side-Tracking ZIP + Speed Lines -> SNAP + Coyote Hang -> FLAT FACE-DOWN SPLAT + Bold X-Eyes + Lone Feather!)
        # =================================================================
        elif boss_id == "desi":
            clothesline = props.get("clothesline")
            snap_l = props.get("wire_snap_l")
            snap_r = props.get("wire_snap_r")
            speed_lines = props.get("speed_lines")
            lone_feather = props.get("lone_feather")
            mouth_hanger = sonny.get("weapon_proj")
            beak_hanger = boss["extra"].get("beak_hanger")
            tail_root = boss["extra"].get("tail_root")
            foot_slippers = boss["extra"].get("foot_slippers", [])
            dropped_slippers = boss["extra"].get("dropped_slippers")

            if tail_root and f < 282.0:
                _kf_tr(tail_root, frame, rot=(0.0, 0.0, 0.0))
            if beak_hanger and f < 282.0:
                _kf_tr(beak_hanger, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(1.0, 1.0, 1.0))
                if snap_l:
                    _kf_tr(snap_l, frame, scale=(0.001, 0.001, 0.001))
                if snap_r:
                    _kf_tr(snap_r, frame, scale=(0.001, 0.001, 0.001))
                if speed_lines:
                    _kf_tr(speed_lines, frame, scale=(0.001, 0.001, 0.001))
                if lone_feather:
                    _kf_tr(lone_feather, frame, scale=(0.001, 0.001, 0.001))

                if f < 146.0:
                    # 4A: TIGHT PUNCH-IN INSERT! Desi's arms thrown WIDE BACK so green sleeves NEVER block Sonny's glove driving the wire coat hanger STRAIGHT INTO Desi's wide-open yellow beak!
                    pt = ease_out_cubic(clamp01((f - 112.0) / 34.0))
                    s_pos = [lerp(-0.18, -0.02, pt), 0.14, 0.0]
                    s_torso_rot = [0.12, 0.0, -0.22]
                    s_arm_r, s_fore_r = [-1.85, 0.12, 0.0], [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.75, 0.35, 0.20], [-1.05, 0.0, 0.0]
                    stuck = f >= 112.0
                    weapon_scale = (0.001, 0.001, 0.001) if stuck else (1.18, 1.18, 1.18)
                    b_pos = [lerp(1.10, 1.22, pt), 0.06, pt * 0.06]
                    b_rot = [0.0, 0.0, -1.28]
                    b_terror = 1.0
                    b_torso_rot = [-0.14 * pt, 0.0, 0.10 * pt]
                    b_head_rot = [-0.18 * pt, 0.0, 0.0]
                    # Thrown WIDE BACK so Desi's sleeves NEVER touch Sonny's nose or block the beak-shove!
                    b_arm_l, b_fore_l = [-0.65, -1.35, 0.55], [-0.35, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-0.65, 1.35, -0.55], [-0.35, 0.0, 0.0]
                    if mouth_hanger:
                        if stuck:
                            # Sharp triangular hanger driven squarely INTO Desi's wide-open yellow beak right at Sonny's gripping fist!
                            _kf_tr(mouth_hanger, frame, loc=(b_pos[0] - 0.34, -0.04, 1.56 + pt * 0.04), rot=(0.15, 0.20, -0.35), scale=(1.18, 1.18, 1.18))
                        else:
                            _kf_tr(mouth_hanger, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    wound_origin = (b_pos[0] - 0.24, 0.02, 1.66)
                    splash_strength = 0.55
                    cam_pos = (lerp(0.24, 0.46, pt), lerp(-2.85, -2.55, pt), lerp(1.72, 1.80, pt))
                    cam_look = (0.74, 0.04, 1.72)
                    fov = lerp(38.0, 34.0, pt)
                    roll = -0.10
                else:
                    # 4B (HARD CUT fr=73!): Hook CATCHES onto taut edge-to-edge overhead clothesline! Slippers kick off!
                    ht = ease_out_cubic(clamp01((f - 146.0) / 50.0))
                    weapon_scale = (0.001, 0.001, 0.001)
                    s_pos = [lerp(-0.42, -0.92, ht), 0.14, 0.0]
                    s_torso_rot = [-0.22 * ht, 0.0, 0.24]
                    s_arm_r, s_fore_r = [-2.42, 0.12, 0.0], [-0.10, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-2.22, -0.20, 0.22], [-0.18, 0.0, 0.0]
                    b_pos = [lerp(0.95, -0.55, ht), 0.25, lerp(0.18, 0.68, ht)]
                    b_rot = [0.08, 0.10 * ht, -0.82]
                    b_head_rot = [-0.28, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.85, -0.85, 0.45], [-1.85, 0.85, -0.45]
                    b_hip_l, b_hip_r = [0.45, 0, 0], [-0.38, 0, 0]
                    b_knee_l, b_knee_r = [0.65, 0, 0], [0.55, 0, 0]
                    if mouth_hanger:
                        # Curved metal hanger hook visibly CATCHES over the taut wire at z=2.62!
                        _kf_tr(mouth_hanger, frame, loc=(b_pos[0], 0.25, 2.24 + ht * 0.10), rot=(0.0, 0.0, -0.15), scale=(1.22, 1.22, 1.22))
                    for sl in foot_slippers:
                        _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001) if ht > 0.35 else (1.0, 1.0, 1.0))
                    if dropped_slippers:
                        _kf_tr(dropped_slippers, frame, loc=(-0.35, 0.22, 0.06), scale=(1.0, 1.0, 1.0) if ht > 0.35 else (0.001, 0.001, 0.001))
                    wound_origin = (b_pos[0], 0.25, 2.24)
                    splash_strength = 0.55
                    cam_pos = (lerp(-0.15, -0.55, ht), lerp(-4.25, -3.95, ht), lerp(2.05, 2.25, ht))
                    cam_look = (lerp(0.45, -0.35, ht), 0.25, 2.20)
                    fov = 42.0
                    roll = 0.08
            elif f < 256.0:
                # BEATS 2-3 (1.0 FULL SECOND!): SIDE-TRACKING ZIP ACROSS THE ROOFTOP CLOTHESLINE with white speed lines & dangling spurred legs!
                zt = clamp01((f - 196.0) / 60.0)
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-1.85, 0.14, 0.0]
                s_torso_rot = [0.24, 0.0, -0.45]
                s_arm_r, s_arm_l = [-1.65, 0.25, 0.0], [-1.55, -0.25, 0.0]
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(-0.35, 0.22, 0.06), scale=(1.0, 1.0, 1.0))
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(1.0, 1.0, 1.0))
                # Real high-speed lateral zip across frame: x = -0.65 -> +2.15!
                zip_x = lerp(-0.65, 2.15, ease_in_out_quad(zt))
                sag_z = math.sin(zt * math.pi) * 0.16
                kick = math.sin(f * 1.4)
                b_pos = [zip_x, 0.25, 0.72 - sag_z]
                # Leaning forward/trailing cleanly with momentum!
                b_rot = [0.16, -0.52 * math.sin(zt * math.pi), -0.32]
                b_pelvis_scale = (1.16, 0.92, 0.94)  # Cartoon speed stretch!
                b_arm_l, b_arm_r = [-2.05, -0.92, 0.35], [-2.05, 0.92, -0.35]
                b_hip_l, b_hip_r = [0.55 * kick, 0, 0], [-0.55 * kick, 0, 0]
                b_knee_l, b_knee_r = [0.75, 0, 0], [0.75, 0, 0]
                if mouth_hanger:
                    _kf_tr(mouth_hanger, frame, loc=(zip_x + 0.05, 0.25, 2.26 - sag_z), rot=(0.0, -0.28 * math.sin(zt * math.pi), 0.0), scale=(1.22, 1.22, 1.22))
                if speed_lines:
                    _kf_tr(speed_lines, frame, loc=(zip_x - 0.15, 0.10, 1.72 - sag_z), scale=(1.15, 1.0, 1.0))
                wound_origin = (zip_x, 0.25, 2.02 - sag_z)
                splash_strength = 0.55
                # Side-tracking camera pans smoothly alongside zipping Desi!
                cam_pos = (zip_x - 0.45, -4.45, 2.05)
                cam_look = (zip_x + 0.15, 0.25, 1.78)
                fov = 44.0
                roll = -0.09
            elif f < 292.0:
                # BEAT 4 CLIMAX (HARD CUT fr=128!): CLOTHESLINE SNAPS (white flash + hitstop) -> 3f Coyote Look-Down Hang -> HARD PLUMMET -> FLAT FACE-DOWN PANCAKE SPLAT!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.65, 0.14, 0.0]
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(0.55, 0.18, 0.06), scale=(1.0, 1.0, 1.0))
                if speed_lines:
                    _kf_tr(speed_lines, frame, scale=(0.001, 0.001, 0.001))
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(0.001, 0.001, 0.001))
                whip_w = math.sin((f - 256.0) * 0.52) * 0.55 * math.exp(-max(0.0, f - 256.0) * 0.06)
                if snap_l:
                    _kf_tr(snap_l, frame, rot=(0.0, whip_w, 0.0), scale=(1.0, 1.0, 1.0))
                if snap_r:
                    _kf_tr(snap_r, frame, rot=(0.0, -whip_w, 0.0), scale=(1.0, 1.0, 1.0))

                if f < 260.0:
                    # Crisp 2-frame SNAP hitstop (256..260) before immediate ON-CAMERA plummet!
                    b_dead = False
                    b_terror = 1.0
                    b_pos = [1.85, 0.25, 0.22]
                    b_rot = [0.22, -0.15, -0.35]
                    b_head_rot = [0.52, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-2.15, -1.05, 0.35], [-2.15, 1.05, -0.35]
                    if mouth_hanger:
                        _kf_tr(mouth_hanger, frame, loc=(1.78, 0.10, 1.72), rot=(0.15, 0.25, -0.35), scale=(1.22, 1.22, 1.22))
                    cam_pos = (0.65, -4.85, 1.68)
                    cam_look = (1.65, 0.25, 1.18)
                elif f < 270.0:
                    # ON-CAMERA HARD FAST PLUMMET (f130..f135 -> T12 f134 captures dramatic face-down crash tumble!)
                    ft = ease_in_cubic((f - 260.0) / 10.0)
                    b_dead = ft > 0.65
                    b_pos = [lerp(1.85, 1.64, ft), 0.28, lerp(0.22, 0.15, ft)]
                    b_rot = [lerp(0.22, 1.52, ft), 0.0, lerp(-0.35, -1.32, ft)]
                    b_pelvis_scale = (0.86, 0.86, 1.26)
                    b_arm_l, b_arm_r = [-1.85, -1.15, 0.25], [-1.85, 1.15, -0.25]
                    if mouth_hanger:
                        _kf_tr(mouth_hanger, frame, loc=(b_pos[0] - 0.12, 0.18, lerp(1.72, 0.24, ft)), rot=(1.35, 0.25, -0.28), scale=(1.22, 1.22, 1.22))
                    cam_pos = (0.75, -4.25, lerp(1.62, 1.12, ft))
                    cam_look = (1.58, 0.28, lerp(1.10, 0.38, ft))
                else:
                    # ON-CAMERA FLAT FACE-DOWN PANCAKE SQUASH SPLAT + starburst (sf=270..292) + BOTH yellow legs 100% FLAT HORIZONTAL (ZERO vertical kickstand!)
                    b_dead = True
                    bt = clamp01((f - 270.0) / 14.0)
                    sq = math.exp(-(f - 270.0) * 0.24)
                    bnc = math.sin(bt * math.pi) * 0.12 * (1.0 - bt * 0.5)
                    b_pos = [1.72, 0.32, 0.15 + bnc]
                    b_rot = [1.52, 0.0, -1.42]
                    b_pelvis_scale = (1.16 + 0.26 * sq, 1.14 + 0.22 * sq, 0.62 - 0.18 * sq)
                    b_head_rot = [-0.35, 0.15, 1.15]
                    b_arm_l, b_arm_r = [-0.25, -1.25, 0.35], [-0.25, 1.25, -0.35]
                    b_hip_l, b_hip_r = [0.0, 0.16, 0.0], [0.0, -0.16, 0.0]
                    b_knee_l, b_knee_r = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
                    if tail_root:
                        _kf_tr(tail_root, frame, rot=(-1.28, 0.0, 0.0))
                    if mouth_hanger:
                        _kf_tr(mouth_hanger, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    if beak_hanger:
                        _kf_tr(beak_hanger, frame, scale=(1.22, 1.22, 1.22))
                    cam_pos = (0.78, -3.35, 1.12)
                    cam_look = (1.18, 0.18, 0.36)
                wound_origin = (1.42, 0.18, 0.32)
                splash_strength = 0.85 if f >= 270.0 else 0.35
                fov = 48.0
                roll = -0.07
            else:
                # SHOT 6 FINALE: FLAT FACE-DOWN SQUASHED CORPSE on tar roof (tail folded FLAT on roof, head turned 3/4 to camera with HUGE BOLD INKED X-EYES, coat hanger jutting STRAIGHT OUT OF BEAK, ONE lone golden feather see-sawing down!)
                weapon_scale = (0.001, 0.001, 0.001)
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(2.35, 0.45, 0.06), scale=(1.0, 1.0, 1.0))
                if speed_lines:
                    _kf_tr(speed_lines, frame, scale=(0.001, 0.001, 0.001))
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(0.001, 0.001, 0.001))
                twang = math.sin((f - 312.0) * 0.42) * 0.22 * math.exp(-max(0.0, f - 312.0) * 0.04) if f >= 312.0 else 0.0
                sw_w = math.sin(f * 0.14) * 0.10 + twang
                if snap_l:
                    _kf_tr(snap_l, frame, rot=(0.0, sw_w, 0.0), scale=(1.0, 1.0, 1.0))
                if snap_r:
                    _kf_tr(snap_r, frame, rot=(0.0, -sw_w * 0.5, 0.0), scale=(1.0, 1.0, 1.0))

                # FLAT FACE-DOWN SPLAT across rooftop (tail AND BOTH yellow legs 100% HORIZONTALLY FLAT on tar roof — ZERO vertical kickstand leg!)
                b_pos = [1.62, 0.30, 0.15]
                b_rot = [1.52, 0.0, -1.42]
                b_pelvis_scale = (1.16, 1.14, 0.62)
                b_torso_rot = [0.06, 0.0, 0.0]
                b_head_rot = [-0.35, 0.15, 1.15]
                b_arm_l, b_arm_r = [-0.25, -1.25, 0.35], [-0.25, 1.25, -0.35]
                # Twist both yellow feet sideways flat along tar roof (ZERO vertical foot/kickstand!)
                b_hip_l, b_hip_r = [0.22, 0.16, 1.35], [0.22, -0.16, -1.35]
                b_knee_l, b_knee_r = [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
                if tail_root:
                    _kf_tr(tail_root, frame, rot=(-1.28, 0.0, 0.0))
                if mouth_hanger:
                    _kf_tr(mouth_hanger, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                if beak_hanger:
                    _kf_tr(beak_hanger, frame, scale=(1.18, 1.18, 1.18))
                if lone_feather:
                    ft = clamp01((f - 296.0) / 70.0)
                    seesaw = math.sin(ft * math.pi * 4.0) * (1.0 - ft * 0.72)
                    fx = 0.72 + seesaw * 0.34
                    fz = lerp(2.15, 0.42, ft)
                    # Broadside to camera so the graceful curved golden rooster quill plume reads unmistakably!
                    _kf_tr(lone_feather, frame, loc=(fx, 0.05, fz), rot=(0.15 + seesaw * 0.25, 0.65 + seesaw * 0.45, 0.15), scale=(0.95, 0.95, 0.95))
                pool_origin = (1.15, 0.20)

        # =================================================================
        # 4. TIPPI: TOOTH TO TAILBONE (NOVEL.md:815-836 — Chrome Dance Pole -> Plant -> Gravity Slide + Limp DOWNWARD Wings + Drifting Feather!)
        # =================================================================
        elif boss_id == "tippi":
            planted = sonny.get("planted_pole")
            top_hat = boss["extra"].get("top_hat")
            top_hat_floor = boss["extra"].get("top_hat_floor")
            impale_collar = boss["extra"].get("impale_collar")
            wings = boss["extra"].get("wings", [])
            curtains = props.get("curtains", [])
            lone_feather = props.get("lone_feather")

            if f < 292.0 and top_hat_floor:
                _kf_tr(top_hat_floor, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and lone_feather:
                _kf_tr(lone_feather, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                for ci, c_obj in enumerate(curtains):
                    _kf_tr(c_obj, frame, rot=(0.0, 0.0, 0.0))
                if f < 152.0:
                    # 4A: TIGHT PUNCH-IN "TOOTH TO TAILBONE"! Heavy blunt chrome dance pole drives STRAIGHT INTO TIPPI'S WIDE-OPEN YELLOW BEAK!
                    s_pos = [lerp(-0.36, -0.18, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.10, 0.0, -0.18]
                    s_arm_r, s_fore_r = [-2.26, 0.0, 0.0], [-0.02, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-2.16, -0.30, 0.28], [-0.10, 0.0, 0.0]
                    b_pos = [lerp(1.12, 1.32, p4_a), -0.02, p4_a * 0.14]
                    b_rot = [0.0, 0.0, -1.25]
                    b_torso_rot = [-0.22 * p4_a, 0.0, 0.0]
                    b_head_rot = [-0.28 * p4_a, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.95, -0.65, 0.35], [-1.95, 0.65, -0.35]
                    if impale_collar:
                        _kf_tr(impale_collar, frame, scale=(1.0, 1.0, 1.0))
                    if top_hat:
                        _kf_tr(top_hat, frame, loc=(0.08, -0.01, 0.31), rot=(-0.08, 0.36, 0.0), scale=(1.0, 1.0, 1.0))
                    for wi, w_obj in enumerate(wings):
                        sgn = -1.0 if wi == 0 else 1.0
                        _kf_tr(w_obj, frame, rot=(0.0, sgn * (-0.25 * p4_a), 0.0))
                    wound_origin = (b_pos[0] - 0.16, -0.04, 1.78 + p4_a * 0.10)
                    splash_strength = 0.88
                    cam_pos = (lerp(0.18, 0.48, p4_a), lerp(-3.15, -2.75, p4_a), lerp(1.62, 1.76, p4_a))
                    cam_look = (0.82, -0.02, 1.74)
                    fov = lerp(38.0, 34.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny keeps heavy chrome dance pole driven squarely at BEAK/NECK height as he vaults Tippi skyward!
                    s_pos = [lerp(-0.34, -0.18, p4_b), 0.14, 0.0]
                    s_arm_r, s_fore_r = [lerp(-2.14, -2.30, p4_b), 0.0, 0.0], [-0.04, 0.0, 0.0]
                    s_arm_l, s_fore_l = [lerp(-2.06, -2.22, p4_b), -0.30, 0.28], [-0.14, 0.0, 0.0]
                    b_pos = [1.36, 0.02, lerp(0.14, 0.48, p4_b)]
                    b_torso_rot = [-0.26 - 0.16 * p4_b, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-2.15, -0.80, 0.35], [-2.15, 0.80, -0.35]
                    if impale_collar:
                        _kf_tr(impale_collar, frame, scale=(1.1, 1.1, 1.1))
                    wound_origin = (1.36, 0.02, 1.78 + 0.32 * p4_b)
                    splash_strength = 1.12
                    cam_pos = (lerp(1.52, 1.18, p4_b), lerp(-4.15, -3.85, p4_b), lerp(1.64, 1.54, p4_b))
                    cam_look = (0.72, 0.0, 1.76)
                    fov = 44.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Pole punches out tailbone, lifting Tippi high off her 8-inch heels (ZERO duplicate pole!)
                weapon_scale = (0.001, 0.001, 0.001)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.16, lerp(0.18, 0.45, p5a)), rot=(0.0, 0.06, 0.0), scale=(1.0, 1.0, 1.0))
                s_pos = [-0.32 - ant_a * 0.12, 0.14, 0.0]
                s_torso_rot = [-0.14, 0.0, -0.18]
                s_arm_r, s_arm_l = [-2.35, 0.0, 0.0], [-2.28, -0.30, 0.28]
                b_pos = [1.38, 0.16, lerp(0.62, 0.96, p5a)]
                b_rot = [0.06, 0.0, -0.95]
                b_hip_l, b_hip_r = [0.28, 0, 0], [-0.22, 0, 0]
                b_knee_l, b_knee_r = [0.55, 0, 0], [0.48, 0, 0]
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                wound_origin = (1.38, 0.16, 1.88)
                splash_strength = 1.08
                cam_pos = (lerp(-1.65, -1.25, p5a), lerp(-3.35, -2.95, p5a), lerp(1.22, 1.60, p5a))
                cam_look = (0.92, 0.12, 1.84)
                fov = 44.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: Sonny JAMS the chrome dance pole hard into the cabaret stage floor (curtains swing, shaft quivers)!
                s_pos = [lerp(-0.22, -0.68, p5b), 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                quiv = math.sin((f - 236.0) * 1.1) * 0.045 * math.exp(-max(0.0, f - 236.0) * 0.10)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), rot=(0.0, quiv, 0.0), scale=(1.0, 1.0, 1.0))
                for ci, c_obj in enumerate(curtains):
                    sgn = -1.0 if ci == 0 else 1.0
                    _kf_tr(c_obj, frame, rot=(0.0, sgn * math.sin((f - 236.0) * 0.25) * 0.14, 0.0))
                b_pos = [1.38, 0.32, 0.92]
                b_rot = [0.06, quiv, -0.78]
                b_head_rot = [0.28 * p5b, 0.12 * p5b, 0.0]
                for wi, w_obj in enumerate(wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_obj, frame, rot=(0.12 * p5b, sgn * (0.55 * p5b), 0.0))
                if top_hat:
                    hat_t = ease_out_cubic(p5b)
                    _kf_tr(top_hat, frame, loc=(0.08 + 0.52 * hat_t, -0.25 * hat_t, 0.31 - 1.25 * hat_t), rot=(hat_t * 2.8, 0.36 + hat_t * 1.9, 0.0))
                wound_origin = (1.38, 0.32, 1.88)
                splash_strength = 1.02
                cam_pos = (lerp(0.25, 0.42, p5b), lerp(-5.35, -4.95, p5b), lerp(2.45, 2.25, p5b))
                cam_look = (1.38, 0.32, 1.92)
                fov = 50.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: ON-CAMERA GRAVITY SLIDE DOWN THE CHROME POLE (starts sf=254 so T12 f134 shows Tippi mid-slide with X-eyes & drooping wings, ZERO Sonny photobomb!)
                s_pos = [-4.25, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                b_dead = True
                slide_t = ease_in_cubic(clamp01((f - 254.0) / 24.0))
                sq = math.exp(-max(0.0, f - 278.0) * 0.28) if f >= 278.0 else 0.0
                quiv = math.sin((f - 278.0) * 1.2) * 0.032 * sq
                if planted:
                    _kf_tr(planted, frame, loc=(1.40, 0.28, 0.0), rot=(0.04, quiv, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                b_pos = [1.40, 0.28, lerp(0.86, -0.46, slide_t)]
                b_pelvis_scale = (1.0 + 0.26 * sq, 1.0 + 0.26 * sq, 1.0 - 0.26 * sq)
                b_rot = [0.18 * slide_t, 0.10 * slide_t + quiv, -0.32]
                b_torso_rot = [0.22 * slide_t, 0.08 * slide_t, 0.0]
                # Keep head angled clearly toward camera so chrome pole pierces right behind/through open yellow beak!
                b_head_rot = [-0.14 * slide_t, 0.20 * slide_t, -0.14 * slide_t]
                b_arm_l, b_fore_l = [-1.05, -0.68, 0.35], [-0.28, 0.0, 0.0]
                b_arm_r, b_fore_r = [-1.05, 0.68, -0.35], [-0.28, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.52 * slide_t, 0.42 * slide_t, 0.26 * slide_t], [-1.45 * slide_t, -0.46 * slide_t, -0.26 * slide_t]
                b_knee_l, b_knee_r = [0.35 * slide_t, 0, 0], [0.48 * slide_t, 0, 0]
                for wi, w_obj in enumerate(wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_obj, frame, rot=(0.75 * slide_t, sgn * lerp(0.55, 1.15, slide_t), -sgn * 0.20))
                if top_hat:
                    _kf_tr(top_hat, frame, scale=(0.001, 0.001, 0.001))
                if top_hat_floor:
                    _kf_tr(top_hat_floor, frame, loc=(2.18, 0.06, 0.08), rot=(1.62, 0.35, 0.45), scale=(1.12, 1.12, 1.12))
                wound_origin = (1.40, 0.28, lerp(1.78, 0.78, slide_t))
                splash_strength = 0.85
                cam_pos = (lerp(0.62, 0.55, p5c), lerp(-5.25, -4.45, p5c), lerp(1.92, 1.52, p5c))
                cam_look = (1.38, 0.32, 1.24)
                fov = 52.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Tippi CRUMPLED LIMP DIRECTLY SKEWERED ON CHROME DANCE POLE (pole passes straight through beak/torso at 1.40, 0.28, BOTH wings drooped limp downward, mini top hat visible on floor!)
                weapon_scale = (0.001, 0.001, 0.001)
                quiv = math.sin((f - 292.0) * 0.35) * 0.014 * math.exp(-(f - 292.0) * 0.03)
                if planted:
                    _kf_tr(planted, frame, loc=(1.40, 0.28, 0.0), rot=(0.04, quiv, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                for ci, c_obj in enumerate(curtains):
                    sgn = -1.0 if ci == 0 else 1.0
                    _kf_tr(c_obj, frame, rot=(0.0, sgn * math.sin(f * 0.09) * 0.05, 0.0))
                b_pos = [1.40, 0.28, -0.46]
                b_rot = [0.18, 0.10 + quiv, -0.32]
                b_torso_rot = [0.22, 0.08, 0.0]
                b_head_rot = [-0.14, 0.20, -0.14]
                b_arm_l, b_fore_l = [-0.72, -0.82, 0.32], [-0.42, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.72, 0.82, -0.32], [-0.42, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.52, 0.42, 0.26], [-1.45, -0.46, -0.26]
                b_knee_l, b_knee_r = [0.35, 0, 0], [0.48, 0, 0]
                # Droop BOTH wings cleanly downward toward floorboards (ZERO rigid 90-deg horizontal rear wing!)
                for wi, w_obj in enumerate(wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_obj, frame, rot=(0.75, sgn * (1.15 + math.sin(f * 0.12) * 0.03), -sgn * 0.20))
                if top_hat:
                    _kf_tr(top_hat, frame, scale=(0.001, 0.001, 0.001))
                if top_hat_floor:
                    _kf_tr(top_hat_floor, frame, loc=(2.18, 0.06, 0.08), rot=(1.62, 0.35, 0.45), scale=(1.12, 1.12, 1.12))
                if lone_feather:
                    ft = clamp01((f - 296.0) / 72.0)
                    seesaw = math.sin(ft * math.pi * 4.0) * (1.0 - ft * 0.65)
                    fx = 1.44 + seesaw * 0.28
                    fz = lerp(2.15, 0.38, ft)
                    _kf_tr(lone_feather, frame, loc=(fx, 0.10, fz), rot=(1.05 + seesaw * 0.4, seesaw * 0.45, ft * 1.4), scale=(1.32, 1.32, 1.32))
                wound_origin = (1.38, 0.32, 0.72)
                pool_origin = (1.38, 0.28)

        # =================================================================
        # 5. BESSIE: CHELSEA SMILE + STRIKE (Round 4C — Side CU 12" Vinyl Edge-First into Mouth + Ear-to-Ear Slice -> Dedicated Key Pop & Catch Beat -> Fold & Bowl THROUGH Splintering DJ Booth AND Real Art-Deco Glass Doors -> Bold X-Eyes + Lit Smile + Warm-White Rim!)
        # =================================================================
        elif boss_id == "bessie":
            v_proj = sonny.get("weapon_proj")
            door_key = sonny.get("door_key")
            key_glint = sonny.get("key_glint")
            chelsea = boss["extra"].get("chelsea_smile")
            headphones = boss["extra"].get("headphones")
            hp_floor = boss["extra"].get("headphones_floor")
            dj_booth = props.get("dj_booth")
            dj_left = props.get("dj_left")
            dj_right = props.get("dj_right")
            wobble_vinyl = props.get("wobble_vinyl")
            glass_wreck = props.get("glass_wreck")
            glass_dl = props.get("glass_door_l")
            glass_dr = props.get("glass_door_r")
            pane_l = props.get("glass_pane_l")
            pane_r = props.get("glass_pane_r")

            if f < 196.0:
                if dj_booth:
                    _kf_tr(dj_booth, frame, loc=(1.55, 1.48, 0.0), rot=(0.0, 0.0, -0.06))
                if dj_left:
                    _kf_tr(dj_left, frame, loc=(-0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
                if dj_right:
                    _kf_tr(dj_right, frame, loc=(0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, 0.0))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, 0.0))
                if pane_l:
                    _kf_tr(pane_l, frame, scale=(1.0, 1.0, 1.0))
                if pane_r:
                    _kf_tr(pane_r, frame, scale=(1.0, 1.0, 1.0))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(0.001, 0.001, 0.001))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.0, 0.0, f * 0.4))

                if f < 152.0:
                    # 4A: SIDE-ANGLE CLOSE-UP! Black 12" grooved vinyl LP (crimson label visible!) slides EDGE-FIRST into Bessie's wide-open mouth -> ear-to-ear Chelsea Smile slice + white impact frame + 3f hitstop!
                    st = ease_out_cubic(clamp01((f - 110.0) / 42.0))
                    s_pos = [lerp(-0.28, -0.12, st), 0.08, 0.0]
                    s_torso_rot = [0.14, 0.0, lerp(0.28, -0.34, min(1.0, st * 2.0))]
                    s_arm_r, s_fore_r = [-1.98, lerp(-0.32, 0.30, min(1.0, st * 2.0)), 0.0], [-0.10, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.35, 0.0], [-1.05, 0.0, 0.0]
                    lodged = f >= 110.0
                    weapon_scale = (0.001, 0.001, 0.001) if lodged else (1.08, 1.08, 1.08)
                    if chelsea:
                        _kf_tr(chelsea, frame, scale=(1.12, 1.12, 1.12) if lodged else (0.001, 0.001, 0.001))
                    # Knock silver headphones cleanly off her head on impact so they NEVER confuse with the vinyl!
                    if headphones:
                        _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001) if lodged else (1.0, 1.0, 1.0))
                    if hp_floor:
                        _kf_tr(hp_floor, frame, loc=(1.85, 0.45, 0.08), rot=(1.45, 0.3, 0.6), scale=(1.0, 1.0, 1.0) if lodged else (0.001, 0.001, 0.001))
                    b_pos = [lerp(1.10, 1.24, st), 0.05, 0.0]
                    b_rot = [0.0, 0.0, -0.95]
                    if v_proj:
                        if lodged:
                            # Classic 12" LP tilted slightly toward camera so black grooves + crimson label read 100% clearly EDGE-FIRST in her mouth!
                            _kf_tr(v_proj, frame, loc=(b_pos[0] - 0.22, -0.14, 1.66), rot=(1.18, 0.14, 0.22 + st * 0.25), scale=(1.04, 1.04, 1.04))
                        else:
                            _kf_tr(v_proj, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    if door_key:
                        _kf_tr(door_key, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    if key_glint:
                        _kf_tr(key_glint, frame, scale=(0.001, 0.001, 0.001))
                    b_torso_rot = [-0.20 * st, 0.0, 0.12 * st]
                    b_head_rot = [-0.24 * st, 0.0, 0.0]
                    # Arms thrown WIDE BACK so black arms NEVER clip the grooved 12" vinyl LP or create black-on-black soup!
                    b_arm_l, b_arm_r = [-0.85, -1.25, 0.45], [-0.85, 1.25, -0.45]
                    wound_origin = (b_pos[0] - 0.18, -0.06, 1.66)
                    splash_strength = 0.55
                    cam_pos = (lerp(0.32, 0.56, st), lerp(-2.55, -2.25, st), lerp(1.66, 1.72, st))
                    cam_look = (0.86, -0.04, 1.66)
                    fov = lerp(36.0, 32.0, st)
                    roll = -0.08
                else:
                    # 4B (HARD CUT fr=76!): DEDICATED KEY POP & CATCH BEAT! Brass key pops OUT of Bessie's mouth -> spins with bright ping glint -> Sonny snatches it!
                    kt = clamp01((f - 152.0) / 44.0)
                    weapon_scale = (0.001, 0.001, 0.001)
                    if headphones:
                        _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001))
                    if hp_floor:
                        _kf_tr(hp_floor, frame, loc=(1.85, 0.45, 0.08), rot=(1.45, 0.3, 0.6), scale=(1.0, 1.0, 1.0))
                    if chelsea:
                        _kf_tr(chelsea, frame, scale=(1.15, 1.15, 1.15))
                    # Record drops to side as key pops out of her gaping Chelsea smile!
                    if v_proj:
                        _kf_tr(v_proj, frame, loc=(lerp(1.02, 1.55, kt), lerp(-0.14, 0.55, kt), lerp(1.66, 0.12, ease_in_cubic(kt))), rot=(1.18 + kt * 3.0, 0.2, 0.4), scale=(1.0, 1.0, 1.0))
                    if door_key:
                        if kt < 0.72:
                            at = kt / 0.72
                            kx = lerp(1.06, -0.02, at)
                            kz = lerp(1.64, 1.56, at) + math.sin(at * math.pi) * 0.62
                            _kf_tr(door_key, frame, loc=(kx, -0.16, kz), rot=(at * math.tau * 2.5, at * 3.2, 0.3), scale=(1.65, 1.65, 1.65))
                        else:
                            # Sonny snatches the gleaming brass key cleanly in front of his left glove (NEVER covering his eyes!)
                            _kf_tr(door_key, frame, loc=(-0.02, -0.16, 1.52), rot=(0.2, 0.1, 0.45), scale=(1.65, 1.65, 1.65))
                    if key_glint:
                        gl_s = math.sin(clamp01((kt - 0.18) / 0.42) * math.pi) * 1.95 if 0.18 <= kt <= 0.60 else 0.001
                        _kf_tr(key_glint, frame, scale=(max(0.001, gl_s), max(0.001, gl_s), max(0.001, gl_s)), rot=(0, f * 0.25, 0))
                    s_pos = [-0.52, 0.08, 0.0]
                    s_arm_l, s_fore_l = [-1.72, -0.18, 0.22], [-0.32, 0.0, 0.0]
                    s_arm_r, s_fore_r = [-0.65, 0.28, 0.0], [-0.65, 0.0, 0.0]
                    b_pos = [1.24, 0.05, 0.0]
                    b_rot = [0.0, 0.0, -0.78]
                    b_torso_rot = [-0.22, 0.12 * kt, 0.0]
                    b_arm_l, b_arm_r = [-1.85, 0.45, 0.35], [-1.85, -0.45, -0.35]
                    wound_origin = (1.16, -0.02, 1.66)
                    splash_strength = 0.45
                    cam_pos = (lerp(0.65, 0.18, kt), lerp(-2.85, -2.65, kt), lerp(1.76, 1.72, kt))
                    cam_look = (lerp(0.88, 0.24, kt), -0.08, 1.68)
                    fov = 38.0
                    roll = 0.08
            elif f < 228.0:
                # BEAT 2: Sonny SQUASHES & FOLDS Bessie into a tight human BOWLING BALL & pulls back into classic bowler backswing!
                bt2 = clamp01((f - 196.0) / 32.0)
                weapon_scale = (0.001, 0.001, 0.001)
                if headphones:
                    _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001))
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.15, 1.15, 1.15))
                if door_key:
                    _kf_tr(door_key, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                if key_glint:
                    _kf_tr(key_glint, frame, scale=(0.001, 0.001, 0.001))
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(1.55, 0.55, 0.12), rot=(1.57, 0.0, 0.4), scale=(1.0, 1.0, 1.0))
                if dj_booth:
                    _kf_tr(dj_booth, frame, loc=(1.55, 1.48, 0.0), rot=(0.0, 0.0, -0.06))
                if dj_left:
                    _kf_tr(dj_left, frame, loc=(-0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
                if dj_right:
                    _kf_tr(dj_right, frame, loc=(0.58, 0.0, 0.0), rot=(0.0, 0.0, 0.0))
                s_pos = [lerp(0.62, 0.96, bt2), lerp(-0.55, -0.85, bt2), 0.0]
                s_yaw = 0.08  # Aimed straight down the ballroom lane toward DJ booth + Art Deco doors!
                s_torso_rot = [0.46, 0.0, lerp(-0.22, 0.52, bt2)]
                s_arm_r, s_arm_l = [-0.65 - bt2 * 1.15, 0.25, 0.0], [-1.35, -0.35, 0.0]
                # Bessie folded tightly into a compact bowling-ball sphere in Sonny's grip!
                b_pos = [lerp(1.18, 1.38, bt2), lerp(-0.15, -0.68, bt2), lerp(0.24, 0.46, bt2)]
                b_pelvis_z = 0.42
                b_pelvis_scale = (1.16, 1.16, 0.62)
                b_rot = [0.45, 0.0, -0.35]
                b_torso_rot = [1.05, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.55, 0, 0], [-1.55, 0, 0]
                b_knee_l, b_knee_r = [2.20, 0, 0], [2.20, 0, 0]
                b_arm_l, b_arm_r = [-0.55, 0.65, 0.35], [-0.55, -0.65, -0.35]
                wound_origin = (b_pos[0], b_pos[1], 0.65)
                splash_strength = 0.45
                cam_pos = (lerp(-0.45, -0.15, bt2), lerp(-3.85, -4.05, bt2), lerp(1.42, 1.56, bt2))
                cam_look = (1.28, 0.35, 0.85)
                fov = 48.0
                roll = 0.09
            elif f < 264.0:
                # BEAT 3 (HARD CUT fr=114!): BOWLING STRIKE ROLL ACROSS CHECKERBOARD -> SMASHES THROUGH SPLINTERING DJ BOOTH (white flash + hitstop fr=122)!
                rt = clamp01((f - 228.0) / 36.0)
                weapon_scale = (0.001, 0.001, 0.001)
                if headphones:
                    _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001))
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.15, 1.15, 1.15))
                # Keep Sonny cleanly camera-left in bowler follow-through so he NEVER photobombs Bessie's bowling roll!
                s_pos = [-0.62, lerp(-0.85, -0.25, min(1.0, rt * 2.0)), 0.0]
                s_yaw = 0.72
                s_torso_rot = [0.38, 0.0, -0.45]
                s_arm_r, s_arm_l = [-2.25, 0.15, 0.0], [-0.65, -0.45, 0.0]
                # Roll rapidly straight down lane (y = -0.35 -> +2.75) tightly curled as a tumbling BOWLING BALL (riding cleanly ABOVE checkerboard tiles, NEVER upright or floor-sunk!)
                roll_y = lerp(-0.35, 2.75, rt)
                b_pos = [1.55, roll_y, 0.64]
                b_pelvis_z = 0.42
                b_pelvis_scale = (1.15, 1.15, 0.58)
                b_rot = [0.65 + rt * math.tau * 2.5, 0.35, 0.0]
                b_torso_rot = [0.95, 0.0, 0.0]
                b_head_rot = [0.65, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.85, 0.75, 0.40], [-1.85, -0.75, -0.40]
                b_hip_l, b_hip_r = [-1.55, 0, 0], [-1.55, 0, 0]
                b_knee_l, b_knee_r = [2.20, 0, 0], [2.20, 0, 0]
                # DJ booth SPLINTERS & BLASTS APART wide left and right as Bessie hits y=1.48 (sf >= 244)!
                if f >= 244.0:
                    sp = ease_out_cubic(clamp01((f - 244.0) / 20.0))
                    if dj_left:
                        _kf_tr(dj_left, frame, loc=(-0.58 - 1.95 * sp, 1.10 * sp, 0.18 * math.sin(sp * math.pi)), rot=(0.25 * sp, -0.58 * sp, 0.95 * sp))
                    if dj_right:
                        _kf_tr(dj_right, frame, loc=(0.58 + 1.95 * sp, 1.10 * sp, 0.22 * math.sin(sp * math.pi)), rot=(0.25 * sp, 0.62 * sp, -0.95 * sp))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.24 * math.sin(f * 0.6), 0.12, f * 1.4))
                wound_origin = (1.55, roll_y, 0.65)
                splash_strength = 0.0  # Keep bowling-ball silhouette 100% crisp (ZERO flat red chest spike fans!)
                # Clean unobstructed follow camera pulled wider so tucked rolling Bessie NEVER crops off bottom!
                cam_pos = (lerp(0.12, 0.65, rt), lerp(-3.15, -1.05, rt), lerp(1.42, 1.62, rt))
                cam_look = (1.55, roll_y + 0.35, 0.78)
                fov = 50.0
                roll = -0.10
            elif f < 292.0:
                # BEAT 4 CLIMAX (HARD CUT fr=132!): EXPLODING THROUGH THE REAL ART-DECO GLASS DOUBLE-DOORS!
                st4 = ease_out_cubic(clamp01((f - 266.0) / 26.0))
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.65, 0.14, 0.0]
                if headphones:
                    _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001))
                if hp_floor:
                    _kf_tr(hp_floor, frame, loc=(2.32, 2.75, 0.08), rot=(1.45, 0.3, 0.6), scale=(1.0, 1.0, 1.0))
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.18, 1.18, 1.18))
                if dj_left:
                    _kf_tr(dj_left, frame, loc=(-2.55, 1.15, 0.0), rot=(0.25, -0.58, 0.95))
                if dj_right:
                    _kf_tr(dj_right, frame, loc=(2.55, 1.15, 0.0), rot=(0.25, 0.62, -0.95))
                if pane_l:
                    _kf_tr(pane_l, frame, scale=(0.001, 0.001, 0.001))
                if pane_r:
                    _kf_tr(pane_r, frame, scale=(0.001, 0.001, 0.001))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(1.25, 1.25, 1.25))
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, lerp(0.0, -1.62, st4)))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, lerp(0.0, 1.62, st4)))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.24 * math.sin(f * 0.55), 0.12 * math.cos(f * 0.4), f * 0.65))

                bounce = math.sin(st4 * math.pi) * 0.34
                b_pos = [1.45, lerp(2.15, 2.55, st4), 0.24 + bounce]
                b_pelvis_z = 0.72
                b_rot = [0.62, -1.24, -0.22]
                b_torso_rot = [-0.08, 0.0, 0.0]
                b_head_rot = [-0.28, -0.14, -0.14]
                b_arm_l, b_fore_l = [-0.65, -0.82, 0.35], [-0.35, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.55, 0.82, -0.35], [-0.35, 0.0, 0.0]
                b_hip_l, b_hip_r = [-0.32, 0.22, 0.15], [0.18, -0.24, -0.15]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.42, 0, 0]
                if v_proj:
                    # _build_vinyl_disc has rot=(pi/2,0,0) baked in, so rot=(pi/2, 0, 0.55) lays it 100% FLAT HORIZONTALLY on the checkerboard floor!
                    _kf_tr(v_proj, frame, loc=(0.82, 2.05, 0.03), rot=(math.pi / 2.0, 0.0, 0.55), scale=(1.02, 1.02, 1.02))
                wound_origin = (1.55, 2.95, 0.95)
                splash_strength = 1.15
                cam_pos = (lerp(0.68, 0.52, st4), lerp(-1.25, -0.55, st4), lerp(1.62, 1.42, st4))
                cam_look = (1.45, 2.35, 0.78)
                fov = 50.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: 100% UNOBSTRUCTED flat limp Bessie in front of full-width shattered Art Deco glass archway (ZERO twin intact booths, ZERO floor spoon hp_floor, ZERO door firefly!), grooved LP cleanly beside her crimson Chelsea Smile + Sonny flipping smaller brass key!
                weapon_scale = (0.001, 0.001, 0.001)
                if headphones:
                    _kf_tr(headphones, frame, scale=(0.001, 0.001, 0.001))
                if hp_floor:
                    _kf_tr(hp_floor, frame, loc=(2.25, 2.65, -5.0), scale=(0.001, 0.001, 0.001))
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.08, 1.08, 1.08))
                # Hide dj_left completely off-stage; tilt dj_right visibly smashed & splintered on stage-right (NEVER two intact symmetric booths!)
                if dj_left:
                    _kf_tr(dj_left, frame, loc=(-9.50, 4.20, -4.0), rot=(0.0, 0.0, 0.95), scale=(0.001, 0.001, 0.001))
                if dj_right:
                    _kf_tr(dj_right, frame, loc=(3.05, 1.92, 0.16), rot=(0.24, 0.42, -0.92), scale=(1.0, 1.0, 1.0))
                if pane_l:
                    _kf_tr(pane_l, frame, scale=(0.001, 0.001, 0.001))
                if pane_r:
                    _kf_tr(pane_r, frame, scale=(0.001, 0.001, 0.001))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(1.25, 1.25, 1.25))
                d_sway = math.sin(f * 0.14) * 0.10
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, -1.62 + d_sway))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, 1.62 - d_sway))
                if wobble_vinyl:
                    slow = max(0.0, 1.0 - (f - 292.0) / 84.0)
                    w_ang = (f - 292.0) * 0.48 * (0.35 + 0.65 * slow)
                    _kf_tr(wobble_vinyl, frame, rot=(0.24 * math.sin(f * 0.35) * (0.25 + 0.75 * slow), 0.14 * math.cos(f * 0.28) * slow, w_ang))

                # Bessie collapsed limp FLAT UNOBSTRUCTED foreground-right (grounded boots, ZERO hovering rear boot!)
                b_pos = [1.55, 1.88, 0.14]
                b_pelvis_z = 0.64
                b_rot = [0.42, -1.46, -0.22]
                b_torso_rot = [-0.08, 0.0, 0.0]
                b_head_rot = [-0.22, -0.14, -0.14]
                b_arm_l, b_fore_l = [-0.65, -0.82, 0.35], [-0.35, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.55, 0.82, -0.35], [-0.35, 0.0, 0.0]
                b_hip_l, b_hip_r = [0.02, 0.18, 0.08], [0.02, -0.18, -0.08]
                b_knee_l, b_knee_r = [0.14, 0, 0], [0.12, 0, 0]
                if v_proj:
                    # 100% FLAT HORIZONTAL vinyl LP cleanly visible beside Bessie's crimson Chelsea Smile (zero belly overlap!)
                    _kf_tr(v_proj, frame, loc=(0.86, 1.28, 0.03), rot=(math.pi / 2.0, 0.0, 0.45), scale=(1.02, 1.02, 1.02))
                if door_key:
                    if f < 312.0:
                        _kf_tr(door_key, frame, loc=(-0.66, 0.06, 1.18), rot=(0.3, 0.2, 0.5), scale=(1.12, 1.12, 1.12))
                    elif f < 358.0:
                        ft = (f - 312.0) / 46.0
                        arc = math.sin(ft * math.pi) * 0.44
                        _kf_tr(door_key, frame, loc=(-0.66, 0.06, 1.18 + arc), rot=(ft * math.tau * 3.0, 0.25, 0.5), scale=(1.15, 1.15, 1.15))
                    else:
                        _kf_tr(door_key, frame, loc=(-0.66, 0.06, 1.16), rot=(0.3, 0.2, 0.5), scale=(1.12, 1.12, 1.12))
                if key_glint:
                    gs = 1.45 if (324.0 <= f <= 338.0) else 0.001
                    _kf_tr(key_glint, frame, scale=(gs, gs, gs), rot=(0, f * 0.22, 0))
                pool_origin = (1.32, 1.78)

        # =================================================================
        # 6. HARRY: CHOP SHOP CHOP (Round 4C — Profile Hook into Chest -> REVERSE-ANGLE Bloody Hook Tip Out Spine -> Red Winch Lever Pull Insert -> 1.03s Lift & Spin Like a Top + 9 Loop-by-Loop Tightening Coils -> Whip-Yank Split -> 10 THIN BLOODY POKER CHIPS + Rolling Chips + Sonny Gold-Tooth Coin Flip!)
        # =================================================================
        elif boss_id == "harry":
            winch = props.get("winch")
            winch_coils = props.get("winch_coils")
            coil_list = props.get("winch_coil_list", [])
            winch_lever = props.get("winch_lever")
            gold_coin = props.get("gold_tooth_coin")
            cap = boss["extra"].get("cap")
            cap_floor = boss["extra"].get("cap_floor")
            hook_wound = boss["extra"].get("hook_wound")
            back_exit_hook = boss["extra"].get("back_exit_hook")
            slice_lines = boss["extra"].get("slice_lines")
            slice_discs = boss["extra"].get("slice_discs", [])
            puff_origin = (1.28, 0.05, 1.55)
            puff_strength = 0.0 if (f < 196.0 or f >= 278.0) else 0.65

            if f < 272.0:
                for sd in slice_discs:
                    _kf_tr(sd, frame, loc=(1.35, 0.10, -6.0), scale=(0.001, 0.001, 0.001))
            if f < 256.0 and slice_lines:
                _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and cap_floor:
                _kf_tr(cap_floor, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and gold_coin:
                _kf_tr(gold_coin, frame, loc=(-1.0, 0.0, -5.0), scale=(0.001, 0.001, 0.001))

            if f < 136.0:
                # 4A (sf=106..136): LOW PROFILE PUNCH-IN! Sonny drives heavy forged tow hook STRAIGHT INTO HARRY'S CHEST (white flash + 3f hitstop)!
                ht1 = ease_out_cubic(clamp01((f - 112.0) / 24.0))
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.10, 4.95), rot=(0.0, 0.0, 0.0))
                if winch_lever:
                    _kf_tr(winch_lever, frame, rot=(0.0, -0.65, 0.0))
                if back_exit_hook:
                    _kf_tr(back_exit_hook, frame, scale=(0.001, 0.001, 0.001))
                for wc in coil_list:
                    _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                s_pos = [lerp(-0.24, -0.06, ht1), 0.14, 0.0]
                s_torso_rot = [0.16, 0.0, -0.22]
                s_arm_r, s_fore_r = [-2.02, 0.06, 0.0], [-0.04, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.85, 0.42, 0.20], [-1.20, 0.0, 0.0]
                weapon_scale = (1.18, 1.18, 1.18)
                b_pos = [lerp(1.16, 1.28, ht1), 0.02, 0.0]
                b_rot = [0.0, 0.0, -0.85]
                b_torso_rot = [-0.24 * ht1, 0.0, 0.12 * ht1]
                b_arm_l, b_arm_r = [-1.65, -1.05, 0.55], [-1.65, 1.05, -0.55]  # Arms thrown wide so chest hook is 100% UNOBSTRUCTED!
                if hook_wound:
                    # Hide flat red clown-button sticker so the gleaming steel tow-hook chest impale reads 100% cleanly!
                    _kf_tr(hook_wound, frame, scale=(0.001, 0.001, 0.001))
                if cap:
                    _kf_tr(cap, frame, loc=(0, 0.02, 0.30), rot=(0, 0, 0), scale=(1.0, 1.0, 1.0))
                wound_origin = (b_pos[0] - 0.24, -0.14, 1.46)
                splash_strength = 0.85
                cam_pos = (lerp(0.18, 0.42, ht1), lerp(-2.75, -2.42, ht1), lerp(1.18, 1.32, ht1))
                cam_look = (0.76, -0.04, 1.46)
                fov = lerp(38.0, 34.0, ht1)
                roll = -0.10
            elif f < 166.0:
                # 4A-REVERSE (HARD CUT fr=68!, sf=136..166): REVERSE ANGLE BEHIND HARRY'S SPINE! Curved BLOODY HOOK TIP bursts straight OUT OF HIS BACK + white flash + 3f hitstop!
                rt_b = ease_out_cubic(clamp01((f - 142.0) / 24.0))
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.10, 4.95), rot=(0.0, 0.0, 0.0))
                if winch_lever:
                    _kf_tr(winch_lever, frame, rot=(0.0, -0.65, 0.0))
                for wc in coil_list:
                    _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                s_pos = [-0.08, 0.14, 0.0]
                weapon_scale = (1.15, 1.15, 1.15)
                b_pos = [1.28, 0.02, 0.0]
                # Rotate Harry so his BACK/SPINE faces camera 3/4 cleanly while bloody hook tip erupts out his spine!
                b_rot = [0.0, 0.0, 2.22]
                b_torso_rot = [-0.26, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.75, -1.05, 0.55], [-1.75, 1.05, -0.55]
                if back_exit_hook:
                    hs = lerp(0.55, 1.28, ease_out_cubic(clamp01((f - 136.0) / 8.0)))
                    _kf_tr(back_exit_hook, frame, scale=(hs, hs, hs))
                wound_origin = (1.02, -0.34, 1.46)
                splash_strength = 1.25  # Dramatic arterial burst out the spine!
                cam_pos = (lerp(0.68, 0.48, rt_b), lerp(-2.75, -2.42, rt_b), lerp(1.56, 1.52, rt_b))
                cam_look = (1.18, -0.22, 1.46)
                fov = lerp(42.0, 38.0, rt_b)
                roll = 0.12
            elif f < 196.0:
                # 4B-INSERT (HARD CUT fr=83!, sf=166..196): SEPARATE INSERT OF SONNY YANKING THE BIG RED WINCH LEVER DOWNWARD (generous 2.39:1 eye headroom!)
                lt = ease_out_cubic(clamp01((f - 170.0) / 22.0))
                weapon_scale = (0.001, 0.001, 0.001)
                if back_exit_hook:
                    _kf_tr(back_exit_hook, frame, scale=(0.001, 0.001, 0.001))
                for wc in coil_list:
                    _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                # Sonny stands right beside the industrial lever box (-2.26, 0.24, 1.02) and YANKS the red lever hard down!
                s_pos = [-1.72, 0.18, 0.0]
                s_yaw = -1.45
                s_torso_rot = [0.22 * lt, 0.0, 0.18 * lt]
                s_arm_r, s_fore_r = [lerp(-2.25, -1.15, lt), 0.12, 0.0], [lerp(-0.25, -0.55, lt), 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.65, 0.25, 0.0], [-0.85, 0.0, 0.0]
                if winch_lever:
                    _kf_tr(winch_lever, frame, rot=(0.0, lerp(-0.65, 0.88, lt), 0.0))
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.10, lerp(4.95, 3.85, lt)), rot=(0.0, 0.0, 0.0))
                b_pos = [1.28, 0.02, 0.0]
                b_rot = [0.0, 0.0, -0.78]
                wound_origin = (-2.08, 0.20, 1.35)
                splash_strength = 0.0
                cam_pos = (lerp(-1.95, -1.80, lt), lerp(-2.35, -2.08, lt), lerp(1.56, 1.38, lt))
                cam_look = (-2.04, 0.20, 1.32)
                fov = 40.0
                roll = -0.11
            elif f < 258.0:
                # BEATS 2-3 (1.03 FULL SECONDS!, sf=196..258): WINCH LIFTS HARRY 0.68m OFF FLOOR & SPINS HIM LIKE A TOP (Sonny cleanly off-frame left -> ZERO T09 photobomb!)
                st_spin = clamp01((f - 196.0) / 62.0)
                weapon_scale = (0.001, 0.001, 0.001)
                if back_exit_hook:
                    _kf_tr(back_exit_hook, frame, scale=(1.15, 1.15, 1.15))
                if winch_lever:
                    _kf_tr(winch_lever, frame, rot=(0.0, 0.88, 0.0))
                s_pos = [-3.65, 0.18, 0.0]
                s_yaw = 1.32
                s_arm_r, s_arm_l = [-1.45, 0.22, 0.0], [-0.85, -0.25, 0.25]
                # Lift Harry 0.68m OFF the garage floor & SPIN violently like a top!
                lift_z = lerp(0.14, 0.68, ease_out_cubic(min(1.0, st_spin * 2.4)))
                spin_angle = (st_spin ** 1.25) * math.tau * 6.5
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.02, 3.85 + lift_z * 0.42), rot=(0.0, 0.0, spin_angle))
                if winch_coils:
                    _kf_tr(winch_coils, frame, loc=(1.28, 0.02, 0.45 + lift_z), rot=(0.0, 0.0, -spin_angle * 0.7), scale=(1.0, 1.0, 1.0))
                # 9 individual cable loops appear LOOP BY LOOP from bottom to top and visibly CINCH TIGHTER!
                for ci, wc in enumerate(coil_list):
                    c_start = ci * 0.075
                    if st_spin < c_start:
                        _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                    else:
                        ct = clamp01((st_spin - c_start) / max(0.12, 1.0 - c_start))
                        rad_c = lerp(1.32, 0.74, ease_in_out_quad(ct))
                        _kf_tr(wc, frame, scale=(rad_c, rad_c, 1.0))
                if cap:
                    cap_t = ease_out_cubic(min(1.0, st_spin * 2.2))
                    _kf_tr(cap, frame, loc=(0.65 * cap_t, -0.35 * cap_t, 0.30 - 1.95 * cap_t), rot=(cap_t * 4.5, cap_t * 3.0, 0.0))
                b_pos = [1.28, 0.02, lift_z]
                b_rot = [0.08 * math.sin(spin_angle * 0.5), 0.08 * math.cos(spin_angle * 0.5), -0.72 + spin_angle]
                # Cinched hourglass compression as cable tightens!
                cinch = lerp(1.0, 0.78, st_spin)
                b_pelvis_scale = (cinch, cinch, lerp(1.0, 1.14, st_spin))
                b_arm_l, b_arm_r = [-0.55, 0.55, 0.25], [-0.55, -0.55, -0.25]
                b_hip_l, b_hip_r = [0.24, 0.15, 0], [-0.24, -0.15, 0]
                wound_origin = (1.28, -0.04, 1.15 + lift_z)
                splash_strength = 0.85
                # Dynamic orbiting camera sweeping around spinning Harry with generous 2.39:1 top headroom (ZERO head crop!)
                orb_a = lerp(-0.52, 0.38, st_spin)
                cam_pos = (1.28 + math.sin(orb_a) * 4.05, -math.cos(orb_a) * 4.05, lerp(1.52, 2.08, st_spin))
                cam_look = (1.28, 0.02, 1.48 + lift_z * 0.42)
                fov = 48.0
                roll = lerp(0.08, -0.10, st_spin)
            elif f < 292.0:
                # BEAT 4 CLIMAX (HARD CUT fr=129!): WHIP-YANK SNAP (white flash + 3f hitstop + 10 slice lines) -> 10 THIN BLOODY POKER CHIPS + X-EYED HEAD CASCADE!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.65, 0.14, 0.0]
                if back_exit_hook:
                    _kf_tr(back_exit_hook, frame, scale=(0.001, 0.001, 0.001))
                if cap:
                    _kf_tr(cap, frame, scale=(0.001, 0.001, 0.001))
                if cap_floor:
                    _kf_tr(cap_floor, frame, loc=(2.22, -0.16, 0.10), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))

                if f < 264.0:
                    # Crisp 3-frame delayed-split laser slice flash hold (sf=258..264) before immediate ON-CAMERA poker-chip cascade!
                    b_dead = False
                    b_terror = 1.0
                    for wc in coil_list:
                        _kf_tr(wc, frame, scale=(0.72, 0.72, 1.0) if f < 262.0 else (0.001, 0.001, 0.001))
                    if winch:
                        _kf_tr(winch, frame, loc=(1.28, -0.02, 4.32), rot=(0.0, 0.0, 0.0))
                    if slice_lines:
                        _kf_tr(slice_lines, frame, loc=(1.28, -0.38, 1.12), scale=(1.15, 1.0, 1.15))
                    jit = math.sin(f * 2.8) * 0.020
                    b_pos = [1.28 + jit, 0.02, 0.42]
                    b_rot = [0.0, 0.0, -0.32]
                    b_pelvis_scale = (0.82, 0.82, 1.12)
                    b_arm_l, b_arm_r = [-1.55, -0.75, 0.25], [-1.55, 0.75, -0.25]
                    wound_origin = (1.28, -0.04, 1.24)
                    splash_strength = 0.95
                    cam_pos = (0.35, -4.45, 1.56)
                    cam_look = (1.28, 0.02, 1.46)
                    fov_override = 48.0
                else:
                    fov_override = 46.0
                    # ON-CAMERA HORIZONTAL SLICE SHIFT & POKER-CHIP CASCADE (starts sf=264 -> T12 f134 captures chips mid-tumble with generous head headroom!)
                    b_dead = True
                    if slice_lines:
                        _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
                    for wc in coil_list:
                        _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                    if winch:
                        _kf_tr(winch, frame, loc=(1.32, -0.10, 4.28), rot=(0.0, math.sin(f * 0.18) * 0.12, 0.0))
                    b_pos = [1.28, 0.02, -8.0]
                    sq = math.exp(-max(0.0, f - 280.0) * 0.28) if f >= 280.0 else 0.0
                    for di, sd in enumerate(slice_discs):
                        dt_d = ease_in_cubic(clamp01((f - (264.0 + di * 0.8)) / 10.0))
                        if di < 10:
                            z_st = 0.36 + di * 0.12
                            z_en = 0.02 + di * 0.070
                            stag_x = 1.44 + math.sin(di * 1.9) * 0.045 + (0.28 * (1.0 - dt_d) * (1.0 if di % 2 == 0 else -1.0))
                            stag_y = 0.18 + math.cos(di * 2.3) * 0.035
                            _kf_tr(
                                sd, frame,
                                loc=(lerp(1.28, stag_x, dt_d), lerp(0.02, stag_y, dt_d), lerp(z_st, z_en, dt_d)),
                                rot=(0.02 * math.sin(di), 0.02 * math.cos(di), -0.25 + di * 0.18),
                                scale=(1.0 + 0.10 * sq, 1.0 + 0.10 * sq, 1.0 - 0.10 * sq),
                            )
                        else:
                            # Chip #10: X-eyed bulldog head sits cleanly atop the 10-chip stack!
                            _kf_tr(
                                sd, frame,
                                loc=(lerp(1.28, 1.45, dt_d), lerp(0.02, 0.17, dt_d), lerp(1.68, 0.72, dt_d)),
                                rot=(0.06 * dt_d, 0.08 * dt_d, -0.32),
                                scale=(1.12, 1.12, 1.12),
                            )
                    wound_origin = (1.44, 0.16, 0.62)
                    splash_strength = 0.95
                    cam_pos = (0.58, -3.85, 1.42)
                    cam_look = (1.42, 0.16, 0.92)
                fov = fov_override
                roll = -0.08
            else:
                # SHOT 6 FINALE: 10 THIN BLOODY POKER-CHIP STACK + X-EYED HEAD SLIDES OFF + EMPTY OVERHEAD HOOK SWINGING + CAP CLEANLY SEPARATED ON FLOOR + SONNY FLIPS GOLD TOOTH COIN!
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [1.28, 0.02, -8.0]
                if slice_lines:
                    _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
                for wc in coil_list:
                    _kf_tr(wc, frame, scale=(0.001, 0.001, 0.001))
                if winch:
                    # Empty forged steel winch hook visibly swinging high over the stack!
                    _kf_tr(winch, frame, loc=(1.42, -0.06, 4.38), rot=(0.0, math.sin(f * 0.14) * 0.16, 0.0))
                if cap_floor:
                    # Cleanly separated onto garage floor BEHIND-RIGHT of discs (ZERO cap-in-disc merge!)
                    _kf_tr(cap_floor, frame, loc=(2.68, 0.64, 0.08), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))

                # Bottom 7 thin chips stay stacked cleanly; top 3 chips (7,8,9) slide off & ROLL across floor!
                for di in range(min(10, len(slice_discs))):
                    sd = slice_discs[di]
                    base_x = 1.44 + math.sin(di * 1.9) * 0.045
                    base_y = 0.18 + math.cos(di * 2.3) * 0.035
                    base_z = 0.02 + di * 0.070
                    if di < 7:
                        _kf_tr(sd, frame, loc=(base_x, base_y, base_z), rot=(0.02 * math.sin(di), 0.02 * math.cos(di), -0.25 + di * 0.18), scale=(1.04, 1.04, 1.04))
                    else:
                        # Chips 7, 8, 9 slide off the stack & roll playfully across garage floor (keeps tail alive!)
                        r_off = (di - 7) * 8.0
                        rt_c = clamp01((f - (304.0 + r_off)) / 52.0)
                        dir_x = -1.0 if di == 8 else 1.0
                        if rt_c <= 0.0:
                            _kf_tr(sd, frame, loc=(base_x, base_y, base_z), rot=(0.0, 0.0, -0.25 + di * 0.18), scale=(1.04, 1.04, 1.04))
                        elif rt_c < 0.35:
                            ft_c = rt_c / 0.35
                            _kf_tr(sd, frame, loc=(base_x + dir_x * 0.42 * ft_c, base_y - 0.18 * ft_c, lerp(base_z, 0.03, ft_c * ft_c)), rot=(ft_c * 0.35, dir_x * ft_c * 0.45, -0.25), scale=(1.04, 1.04, 1.04))
                        else:
                            sl_c = (rt_c - 0.35) / 0.65
                            _kf_tr(sd, frame, loc=(base_x + dir_x * (0.42 + 0.62 * ease_out_cubic(sl_c)), base_y - 0.18 - 0.28 * sl_c, 0.03), rot=(0.02, 0.02, -0.25 + sl_c * 2.8), scale=(1.04, 1.04, 1.04))

                # Top Chip #10: X-eyed bulldog head (scar + glinting pointed gold teeth!) slides off top & plops onto floor!
                if len(slice_discs) >= 11:
                    hd = slice_discs[10]
                    if f < 302.0:
                        _kf_tr(hd, frame, loc=(1.45, 0.17, 0.72), rot=(0.06, 0.08, -0.32), scale=(1.12, 1.12, 1.12))
                    elif f < 336.0:
                        st = ease_in_cubic((f - 302.0) / 34.0)
                        _kf_tr(
                            hd, frame,
                            loc=(lerp(1.45, 0.84, st), lerp(0.17, -0.08, st), lerp(0.72, 0.16, st * st)),
                            rot=(lerp(0.06, 0.24, st), lerp(0.08, -0.62, st), -0.32 + st * 0.25),
                            scale=(1.12, 1.12, 1.12),
                        )
                    else:
                        dt = f - 336.0
                        sq = math.exp(-dt * 0.26)
                        bnc = abs(math.sin(dt * 0.42)) * 0.12 * math.exp(-dt * 0.08)
                        _kf_tr(
                            hd, frame,
                            loc=(0.84 - min(0.12, dt * 0.004), -0.08, 0.16 + bnc),
                            rot=(0.22, -0.40 + 0.12 * sq, -0.08),
                            scale=(1.12 * (1.0 + 0.16 * sq), 1.12 * (1.0 + 0.16 * sq), 1.12 * (1.0 - 0.16 * sq)),
                        )
                # Hide stray floating yellow gold_coin (ZERO floating cone artifact by Sonny's shoulder!)
                if gold_coin:
                    _kf_tr(gold_coin, frame, loc=(-1.0, 0.0, -5.0), scale=(0.001, 0.001, 0.001))
                if winch_lever:
                    _kf_tr(winch_lever, frame, rot=(0.0, 0.88, 0.0))
                pool_origin = (1.38, 0.16)

        # =================================================================
        # 7. IVY: LIGHTS OUT (NOVEL.md:1219-1249 — Tiffany Lamp in beak + Purple-Wisteria Shade -> Wharf Outlet -> Dual X-Ray Strobes -> Animated Crate Collapse -> Bulb Flicker-Out!)
        # =================================================================
        elif boss_id == "ivy":
            smashed_shade = sonny.get("weapon_proj")
            power_cord = sonny.get("power_cord")
            shade_mat = sonny.get("shade_mat")
            xray = boss["extra"].get("xray_skeleton")
            hero_crate = props.get("hero_crate")
            outlet_spark = props.get("outlet_spark")
            dropped_pearls = props.get("dropped_pearls")
            ivy_wings = boss["extra"].get("wings", [])
            if f < 260.0:
                for w_o in ivy_wings:
                    _kf_tr(w_o, frame, rot=(0.0, 0.0, 0.0))

            # Smoke wisps strictly ABOVE Ivy's crown (gentle post-electrocution curl in Shot 6!)
            if f < 200.0:
                puff_origin = (1.28, 0.14, 2.28)
                puff_strength = 0.0
            elif f < 292.0:
                puff_origin = (1.28, 0.14, 2.22)
                puff_strength = 1.05
            else:
                # Aim curling inked cartoon smoke wisps right off Sonny's raised scorched right gloved fingers!
                puff_origin = (-0.72, 0.26, 1.54)
                puff_strength = 0.62

            # 2 crisp WCAG-safe Cuphead X-ray owl skeleton strobe pulses!
            xray_on = (202.0 <= f <= 210.0) or (236.0 <= f <= 244.0)
            if xray:
                _kf_tr(xray, frame, scale=(1.06, 1.06, 1.06) if xray_on else (0.001, 0.001, 0.001))

            # ZERO red blood splashes on Ivy!
            splash_strength = 0.0

            if f < 196.0:
                if power_cord:
                    _kf_tr(power_cord, frame, scale=(0.001, 0.001, 0.001))
                if outlet_spark:
                    _kf_tr(outlet_spark, frame, scale=(0.001, 0.001, 0.001))
                if dropped_pearls:
                    _kf_tr(dropped_pearls, frame, scale=(1.0, 1.0, 1.0) if f >= 114.0 else (0.001, 0.001, 0.001))
                if shade_mat:
                    _kf_emission_strength(shade_mat, frame, 2.4)

                if f < 152.0:
                    # 4A: TIGHT PUNCH-IN — Sonny jams bronze Tiffany lamp base into Ivy's open beak & slams purple-wisteria shade onto crown (pearls scatter)!
                    s_pos = [lerp(-0.34, -0.18, p4_a), 0.14, 0.0]
                    smash = min(1.0, p4_a * 2.4)
                    s_arm_r, s_fore_r = [lerp(-2.45, -1.68, smash), 0.0, 0.0], [-0.14, 0.0, 0.0]
                    s_arm_l, s_fore_l = [lerp(-2.35, -1.60, smash), -0.30, 0.26], [-0.22, 0.0, 0.0]
                    weapon_scale = (0.001, 0.001, 0.001) if p4_a > 0.35 else (1.0, 1.0, 1.0)
                    if smashed_shade:
                        _kf_tr(smashed_shade, frame, loc=(1.16, -0.02, 2.04 - 0.06 * p4_a), rot=(0.45, 0.24, 0.35), scale=(1.12, 1.12, 1.12) if p4_a > 0.30 else (0.001, 0.001, 0.001))
                    b_pos = [1.16, -0.02, 0.0]
                    b_pelvis_z = 0.88 - 0.08 * p4_a
                    b_arm_l, b_arm_r = [-1.95, -0.65, 0.3], [-1.95, 0.65, -0.3]
                    wound_origin = (1.16, -0.02, 1.92)
                    gore_e = 260.0
                    cam_pos = (lerp(0.15, 0.48, p4_a), lerp(-3.15, -2.75, p4_a), lerp(1.66, 1.84, p4_a))
                    cam_look = (0.82, -0.02, 1.76)
                    fov = lerp(38.0, 34.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: DEDICATED PLUG-IN INSERT! Sonny shoves black lamp power cord straight into sparking wharf-post outlet box!
                    s_pos = [lerp(-0.28, -0.44, p4_b), 0.18, 0.0]
                    s_torso_rot = [0.24, 0.0, 0.22]
                    s_arm_r, s_fore_r = [-1.45, 0.25, 0.0], [-0.45, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.35, -0.20, 0.35], [-0.65, 0.0, 0.0]
                    weapon_scale = (0.001, 0.001, 0.001)
                    if power_cord:
                        _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                    if outlet_spark:
                        sp_p = 1.45 if p4_b > 0.45 else 0.001
                        _kf_tr(outlet_spark, frame, scale=(sp_p, sp_p, sp_p))
                    if smashed_shade:
                        _kf_tr(smashed_shade, frame, loc=(1.16, -0.02, 1.98), rot=(0.45, 0.24, 0.35 + p4_b * 0.4), scale=(1.12, 1.12, 1.12))
                    b_pos = [1.16, -0.02, 0.0]
                    b_rot = [0.0, 0.0, lerp(-1.38, -0.68, p4_b)]
                    b_torso_rot = [-0.20, 0.12 * math.sin(f * 0.8), 0.0]
                    b_arm_l, b_arm_r = [-2.15, -0.85, 0.35], [-2.15, 0.85, -0.35]
                    wound_origin = (0.24, 0.38, 0.96)
                    gore_e = 420.0
                    cam_pos = (lerp(-0.32, -0.14, p4_b), lerp(-2.95, -2.65, p4_b), lerp(1.42, 1.28, p4_b))
                    cam_look = (0.68, 0.24, 1.32)
                    fov = 44.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: HIGH-VOLTAGE X-RAY STROBE #1 + purple-wisteria stained-glass blazing!
                s_pos = [-0.72, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if power_cord:
                    _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if outlet_spark:
                    sp_s = 1.25 if xray_on else 0.45
                    _kf_tr(outlet_spark, frame, scale=(sp_s, sp_s, sp_s))
                if shade_mat:
                    _kf_emission_strength(shade_mat, frame, 4.2 if xray_on else 3.2)
                jolt = math.sin(f * 0.75) * 0.045
                b_pos = [1.18 + jolt, 0.0, abs(jolt) * 0.3]
                b_rot = [0.0, 0.0, -0.45]
                b_torso_rot = [-0.16 + jolt * 1.4, jolt * 1.2, 0.0]
                b_arm_l, b_arm_r = [-2.15, -0.85, 0.35], [-2.15, 0.85, -0.35]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], 0.0, 1.98), rot=(0.42 + jolt, 0.25, 0.4), scale=(1.12, 1.12, 1.12))
                wound_origin = (b_pos[0], 0.0, 1.65)
                key_e = 920.0 if xray_on else 1480.0
                gore_e = 540.0 if xray_on else 280.0
                cam_pos = (lerp(-1.25, -0.95, p5a), lerp(-3.45, -3.15, p5a), lerp(1.48, 1.54, p5a))
                cam_look = (1.12, 0.0, 1.60)
                fov = 40.0
                roll = 0.06
            elif f < 260.0:
                # BEAT 3: PEAK VOLTAGE X-RAY STROBE #2 + transformer blowout spark!
                s_pos = [-0.85, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if power_cord:
                    _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if outlet_spark:
                    sp_s = 1.65 if xray_on else 0.55
                    _kf_tr(outlet_spark, frame, scale=(sp_s, sp_s, sp_s))
                if shade_mat:
                    _kf_emission_strength(shade_mat, frame, 4.6 if xray_on else 3.0)
                jolt = math.cos(f * 0.72) * 0.045
                b_pos = [1.22 + jolt, 0.05, 0.0]
                b_rot = [0.0, 0.0, -0.55]
                b_torso_rot = [-0.24, jolt * 1.4, 0.0]
                b_arm_l, b_arm_r = [-2.05, -0.95, 0.25], [-2.05, 0.95, -0.25]
                if smashed_shade:
                    _kf_tr(smashed_shade, frame, loc=(b_pos[0], 0.05, 1.96), rot=(0.45, 0.18, 0.6), scale=(1.12, 1.12, 1.12))
                wound_origin = (b_pos[0], 0.05, 1.56)
                key_e = 920.0 if xray_on else 1480.0
                gore_e = 540.0 if xray_on else 290.0
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.25, -3.75, p5b), lerp(2.85, 2.45, p5b))
                cam_look = (1.16, 0.05, 1.54)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: ANIMATED FALL INTO/ONTO CRATE! Teeter (260..272) -> Knee-fold & crash grounded onto 1.92m crate lid (272..284) -> Shade lands LAST!
                s_pos = [-2.55, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if power_cord:
                    _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if outlet_spark:
                    _kf_tr(outlet_spark, frame, scale=(0.001, 0.001, 0.001))
                if shade_mat:
                    _kf_emission_strength(shade_mat, frame, 2.4)

                # Animated ON-CAMERA collapse onto crate lid (sf=260..274 -> T12 f134 shows articulated knee-fold & crash!)
                if f < 266.0:
                    tt = clamp01((f - 260.0) / 6.0)
                    b_pos = [lerp(1.22, 1.44, tt), lerp(0.05, 0.36, tt), lerp(0.0, 0.45, tt)]
                    b_rot = [0.08 * tt, lerp(0.0, -0.65, tt), lerp(-0.55, 0.0, tt)]
                    b_knee_l, b_knee_r = [0.75 * tt, 0, 0], [0.75 * tt, 0, 0]
                elif f < 276.0:
                    ft = ease_in_cubic((f - 266.0) / 10.0)
                    b_pos = [lerp(1.44, 1.56, ft), lerp(0.36, 0.52, ft), lerp(0.45, 0.96, ft)]
                    b_rot = [lerp(0.08, 0.22, ft), lerp(-0.65, -1.48, ft), lerp(0.0, 0.04, ft)]
                else:
                    bt = clamp01((f - 276.0) / 10.0)
                    sq = math.exp(-(f - 276.0) * 0.28)
                    bnc = math.sin(bt * math.pi) * 0.10
                    b_pos = [1.56, 0.52, 0.96 + bnc]
                    b_rot = [0.22, -1.48, 0.04]
                    b_pelvis_scale = (1.0 + 0.18 * sq, 1.0 + 0.18 * sq, 1.0 - 0.18 * sq)
                    if hero_crate:
                        _kf_tr(hero_crate, frame, loc=(1.42, 0.52, 0.0), rot=(0.0, 0.03 * sq, -0.05), scale=(1.0 + 0.04 * sq, 1.0 + 0.04 * sq, 1.0 - 0.04 * sq))

                # Purple-wisteria Tiffany lampshade tumbles & lands LAST right beside Ivy's X-eyed head!
                if smashed_shade:
                    sh_t = ease_out_cubic(clamp01((f - 274.0) / 22.0))
                    sh_arc = math.sin(sh_t * math.pi) * 0.42
                    _kf_tr(
                        smashed_shade, frame,
                        loc=(lerp(1.22, 0.78, sh_t), lerp(0.05, 0.34, sh_t), lerp(1.94, 0.78, sh_t) + sh_arc),
                        rot=(lerp(0.45, 1.72, sh_t), lerp(0.18, -0.45, sh_t), 0.4),
                        scale=(1.12, 1.12, 1.12),
                    )
                wound_origin = (1.36, 0.34, 1.32)
                gore_e = 220.0
                cam_pos = (lerp(0.85, 0.68, p5c), lerp(-3.65, -3.20, p5c), lerp(1.68, 1.56, p5c))
                cam_look = (1.36, 0.36, 1.24)
                fov = 44.0
                roll = -0.09
            else:
                # SHOT 6 FINALE: Charred soot-darkened X-eyed Ivy CENTERED SOLIDLY ON TOP OF 2.02m wooden IMPORTS crate lid (ZERO cantilevered head, ZERO gown-through-wood clip, ZERO outlet post chin stab, arms spread WIDE apart killing white dog-bone!)
                weapon_scale = (0.001, 0.001, 0.001)
                if power_cord:
                    _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if hero_crate:
                    _kf_tr(hero_crate, frame, loc=(1.42, 0.52, 0.0), rot=(0.0, 0.0, -0.05), scale=(1.0, 1.0, 1.0))
                if dropped_pearls:
                    _kf_tr(dropped_pearls, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.78, 0.52, 0.96]
                b_rot = [0.22, -1.48, -0.04]
                b_torso_rot = [0.14, 0.08, 0.0]
                b_head_rot = [-0.18, -0.22, -0.18]
                # Spread BOTH white opera-gloved arms WIDE apart limp (100% KILLS the white dog-bone X on chest!)
                b_arm_l, b_fore_l = [-0.35, -1.18, 0.45], [-0.45, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.35, 1.18, -0.45], [-0.45, 0.0, 0.0]
                # Droop mottled wings gently resting on crate top
                for wi, w_o in enumerate(ivy_wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_o, frame, rot=(0.42, sgn * 1.12, -sgn * 0.25))
                if smashed_shade:
                    rock = math.sin((f - 292.0) * 0.24) * 0.06 * math.exp(-(f - 292.0) * 0.04)
                    # Upright-tilted 3/4 flared Art Nouveau purple-wisteria bell profile (ZERO flat sea-urchin top view!)
                    _kf_tr(smashed_shade, frame, loc=(0.56, -0.18, 0.24), rot=(0.45 + rock, -0.32, 0.35), scale=(1.15, 1.15, 1.15))
                # BUTTON GAG: Tiffany bulb flickers twice (sf=308..336) and POPS OUT dead by f168 (ZERO white glow at f176!)
                if shade_mat:
                    if f < 308.0:
                        em = 2.4
                    elif f < 316.0:
                        em = 0.30
                    elif f < 326.0:
                        em = 2.2
                    elif f < 332.0:
                        em = 2.9  # Final surge pop!
                    else:
                        em = 0.28  # Dead purple-wisteria glass panels still readable (ZERO black charcoal blob!)
                    _kf_emission_strength(shade_mat, frame, em)
                if outlet_spark:
                    pop_on = 326.0 <= f <= 332.0
                    _kf_tr(outlet_spark, frame, scale=(1.25, 1.25, 1.25) if pop_on else (0.001, 0.001, 0.001))
                pool_origin = (1.42, 0.38)

        # =================================================================
        # 8. KEWPIE: PERFECT 300 (NOVEL.md:1428-1458 — Launcher -> Squash Impact -> 2.12x Over-Inflation -> KABOOM Pop + Rupture Cavity -> Grounded Sprawl + 7th Pin "STRIKE!" Topple!)
        # =================================================================
        else:
            bball = sonny.get("weapon_proj")
            belly = boss["extra"].get("belly")
            tux_group = boss["extra"].get("tux_group")
            rupture_cavity = boss["extra"].get("rupture_cavity")
            pins = props.get("pins", [])
            last_pin = props.get("last_pin")
            puff_origin = (1.45, 0.20, 1.34)

            if tux_group:
                # Hide white tuxedo back/lapels once belly inflates past 1.35x (ZERO white spike clipping during balloon swell!)
                _kf_tr(tux_group, frame, scale=(0.001, 0.001, 0.001) if f >= 145.0 else (1.0, 1.0, 1.0))

            if f < 266.0 and rupture_cavity:
                _kf_tr(rupture_cavity, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and last_pin:
                _kf_tr(last_pin, frame, loc=(0.44, 0.14, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))

            if f < 196.0:
                recoil = math.exp(-max(0.0, f - 106.0) * 0.14) * 0.32
                if f < 152.0:
                    # 4A: LAUNCHER BARREL JAMMED RIGHT UP TO KEWPIE'S WIDE-OPEN MOUTH! Fires Ball #1 straight down his gullet -> 1-frame squash impact + white flash + drawn starburst!
                    s_pos = [-0.42 - recoil * 0.65, 0.14, 0.0]
                    s_torso_rot = [0.06 - 0.16 * recoil, 0.0, 0.0]
                    s_arm_r, s_fore_r = [-2.12 - recoil * 0.15, 0.0, 0.0], [-0.06, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-2.06 - recoil * 0.15, -0.34, 0.32], [-0.18, 0.0, 0.0]
                    ball_t = min(1.0, (f - 106.0) / 10.0)
                    if bball:
                        _kf_tr(
                            bball, frame,
                            loc=(lerp(0.42, 1.08, ball_t), -0.04, 1.66),
                            rot=(ball_t * 6.0, 0.0, 0.0),
                            scale=(1.18, 1.18, 1.18) if ball_t < 0.96 else (0.001, 0.001, 0.001),
                        )
                    # Hold 1 dramatic squash frame around mouth-gullet contact (sf=116..122) then swell from normal belly (0.84 -> 1.48x)!
                    if 116.0 <= f <= 122.0:
                        swell_x, swell_y, swell_z = 0.84, 1.34, 1.22
                    else:
                        sw = lerp(0.86, 1.48, ease_out_cubic(max(0.0, (f - 122.0) / 30.0)))
                        swell_x, swell_y, swell_z = sw, sw * 1.08, 0.94 + (sw - 0.86) * 0.42
                    if belly:
                        _kf_tr(belly, frame, scale=(swell_x, swell_y, swell_z))
                    b_pos = [lerp(1.16, 1.32, p4_a), 0.0, 0.0]
                    b_torso_rot = [-0.20 * p4_a, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.35, -0.75, 0.35], [-1.35, 0.75, -0.35]
                    wound_origin = (b_pos[0] - 0.28, -0.04, 1.66)
                    splash_strength = 0.82
                    puff_strength = 0.85
                    cam_pos = (lerp(0.05, 0.48, p4_a), lerp(-3.35, -2.95, p4_a), lerp(1.52, 1.68, p4_a))
                    cam_look = (0.68, 0.0, 1.56)
                    fov = lerp(42.0, 38.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Reaction punch-in on wobbling inflated gut while Sonny reloads launcher!
                    s_pos = [-1.42, 0.14, 0.0]
                    s_arm_r, s_fore_r = [-1.52, 0.08, 0.0], [-0.22, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.44, -0.38, 0.35], [-0.32, 0.0, 0.0]
                    if bball:
                        _kf_tr(bball, frame, loc=(0.0, 0.0, -5.0), scale=(0.001, 0.001, 0.001))
                    swell = lerp(1.44, 1.62, p4_b)
                    if belly:
                        _kf_tr(belly, frame, scale=(swell, swell * 1.10, 1.14))
                    b_pos = [lerp(1.34, 1.42, p4_b), 0.02, 0.0]
                    b_torso_rot = [-0.24, 0.12 * math.sin(f * 0.7), 0.0]
                    b_arm_l, b_arm_r = [-1.55, -0.82, 0.35], [-1.55, 0.82, -0.35]
                    wound_origin = (b_pos[0] - 0.30, 0.02, 1.24)
                    splash_strength = 0.90
                    puff_strength = 0.95
                    cam_pos = (lerp(1.62, 1.32, p4_b), lerp(-3.75, -3.45, p4_b), lerp(1.66, 1.54, p4_b))
                    cam_look = (0.85, 0.02, 1.48)
                    fov = 42.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Rapid-fire Balls #2 & #3 — KEEP LAUNCHER AIMED STRAIGHT AT KEWPIE'S MOUTH (not belly!) while belly inflates to 1.84x!
                recoil = math.exp(-max(0.0, f - 202.0) * 0.18) * 0.28
                s_pos = [-0.95 - recoil, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.98, 0.0, 0.0], [-1.90, -0.34, 0.32]
                swell = lerp(1.62, 1.84, p5a)
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.12, 1.22))
                b_pos = [1.38, 0.02, 0.08 * p5a]
                b_torso_rot = [-0.22, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.45, -1.05, 0.45], [-1.45, 1.05, -0.45]
                b_hip_l, b_hip_r = [-0.22, 0.32, 0.25], [-0.22, -0.32, -0.25]
                wound_origin = (1.12, 0.0, 1.62)
                splash_strength = 0.90
                puff_strength = 1.10
                cam_pos = (lerp(-1.45, -1.15, p5a), lerp(-3.65, -3.35, p5a), lerp(1.38, 1.52, p5a))
                cam_look = (0.72, 0.02, 1.48)
                fov = 46.0
                roll = 0.09
            elif f < 260.0:
                # BEAT 3: EXTREME BALLOON OVER-INFLATION (2.14x!) with mouth-level cannon aim & generous top headroom!
                s_pos = [-1.05, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.95, 0.0, 0.0], [-1.88, -0.34, 0.32]
                wob = math.sin(f * 1.1) * 0.10
                sw3 = lerp(1.86, 2.14, p5b)
                if belly:
                    _kf_tr(belly, frame, scale=(sw3 + wob, sw3 * 1.08 - wob, 1.32))
                b_pos = [1.40, 0.05, 0.14]
                b_torso_rot = [-0.18, wob * 0.7, 0.0]
                b_arm_l, b_arm_r = [-1.35, -1.18, 0.50], [-1.35, 1.18, -0.50]
                wound_origin = (1.40, 0.05, 1.32)
                splash_strength = 0.75
                puff_strength = 1.35
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.75, -4.25, p5b), lerp(2.92, 2.58, p5b))
                cam_look = (1.35, 0.12, 1.52)
                fov = 50.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: KABOOM POP! Drawn comic starburst (gore.py), belly snaps deflated, rupture cavity appears, ball & 6 pins blast across deck, Kewpie falls & bounces grounded onto low boiler grate!
                rup = ease_out_cubic(clamp01((f - 266.0) / 14.0))
                s_pos = [-2.55, 0.14, 0.0]
                if belly:
                    _kf_tr(belly, frame, scale=(lerp(2.12, 0.56, rup), lerp(2.22, 0.44, rup), lerp(1.32, 0.58, rup)))
                if rupture_cavity:
                    _kf_tr(rupture_cavity, frame, scale=(1.0, 1.0, 1.0) if f >= 266.0 else (0.001, 0.001, 0.001))
                if bball:
                    _kf_tr(
                        bball, frame,
                        loc=(lerp(1.42, 2.42, rup), lerp(0.10, 0.42, rup), 0.24 + math.sin(rup * math.pi) * 0.44),
                        rot=(0, rup * 7.0, 0),
                        scale=(1.22, 1.22, 1.22),
                    )
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    _kf_tr(
                        pin, frame,
                        loc=(
                            2.12 + (idx // 2) * 0.24 + math.cos(ang_p) * rup * 1.05,
                            0.36 + math.sin(ang_p) * rup * 1.15,
                            math.sin(rup * math.pi) * (0.82 + (idx % 3) * 0.20) + 0.14 * rup,
                        ),
                        rot=(rup * (2.2 + idx * 0.4), rup * (1.5 - idx * 0.3), idx * 0.7),
                    )
                # Animated fall + squash bounce onto low boiler grate (deck z=0.18 -> center z=0.38)
                bnc = math.sin(rup * math.pi) * 0.24
                b_pos = [lerp(1.45, 1.76, rup), lerp(0.15, 0.64, rup), 0.38 + bnc]
                b_rot = [0.28 * rup, -1.42 * rup, lerp(-0.92, 0.26, rup)]
                b_arm_l, b_arm_r = [-0.65, -0.88, 0.45], [-0.55, 0.88, -0.45]
                b_hip_l, b_hip_r = [-0.28, 0.35, 0.22], [0.22, -0.35, -0.22]
                wound_origin = (1.52, 0.25, 1.14)
                splash_strength = 1.18
                puff_strength = 1.35
                cam_pos = (lerp(0.85, 0.62, p5c), lerp(-3.85, -3.35, p5c), lerp(1.56, 1.42, p5c))
                cam_look = (1.68, 0.34, 1.04)
                fov = 44.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: FLAT DEFLATED PANCAKE X-eyed Kewpie sprawl on low boiler grate (flat shredded mustard shirt, BOTH pink legs & arms 100% FLAT on deck — ZERO levitating 45-deg limbs!)
                if belly:
                    _kf_tr(belly, frame, scale=(1.12, 0.20, 0.72))
                if rupture_cavity:
                    _kf_tr(rupture_cavity, frame, scale=(1.08, 1.08, 1.08))
                if bball:
                    roll_t = (f - 292.0) / 98.0
                    _kf_tr(bball, frame, loc=(2.42 + roll_t * 0.28, 0.42 + roll_t * 0.14, 0.28), rot=(0, 7.0 + roll_t * 3.0, 0), scale=(1.18, 1.18, 1.18))
                for idx, pin in enumerate(pins):
                    ang_p = (idx - 2.5) * 0.52
                    r_roll = (f - 292.0) * 0.018 * (1.0 if idx % 2 == 0 else -1.0)
                    _kf_tr(
                        pin, frame,
                        loc=(
                            2.02 + (idx // 2) * 0.20 + math.cos(ang_p) * 0.62 + r_roll * 0.12,
                            0.68 + math.sin(ang_p) * 0.52,
                            0.24,
                        ),
                        rot=(1.55, 0.4 * idx + r_roll, idx * 0.7),
                    )
                if last_pin:
                    # Placed in open space between Sonny & Kewpie and falls AWAY LEFT (rot=-1.54 -> NEVER overlaps Kewpie's X-eyed face!)
                    if f < 304.0:
                        _kf_tr(last_pin, frame, loc=(-0.28, -0.42, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.05, 1.05, 1.05))
                    elif f < 346.0:
                        wt = (f - 304.0) / 42.0
                        wob_p = math.sin(wt * math.pi * 5.0) * (0.16 + 0.28 * wt)
                        _kf_tr(last_pin, frame, loc=(-0.28, -0.42, 0.0), rot=(0.0, wob_p, 0.0), scale=(1.05, 1.05, 1.05))
                    else:
                        ft = ease_in_cubic(clamp01((f - 346.0) / 14.0))
                        bnc = math.sin(clamp01((f - 360.0) / 10.0) * math.pi) * 0.12 if f >= 360.0 else 0.0
                        _kf_tr(last_pin, frame, loc=(-0.28 - 0.16 * ft, -0.42, 0.06 * ft + bnc * 0.4), rot=(0.0, lerp(-0.32, -1.54 + bnc, ft), -0.15 * ft), scale=(1.05, 1.05, 1.05))
                puff_origin = (1.58, 0.48, 0.56)
                puff_strength = 0.55

                b_pos = [1.82, 0.56, 0.15]
                b_rot = [0.12, -1.56, -0.12]
                b_head_rot = [-0.18, -0.22, -0.18]
                # Drop BOTH arms & legs 100% FLAT HORIZONTAL onto the steel deck (ZERO 45-deg airborne limbs!)
                b_arm_l, b_fore_l = [0.0, -0.88, 0.08], [-0.14, 0.0, 0.0]
                b_arm_r, b_fore_r = [0.0, 0.88, -0.08], [-0.14, 0.0, 0.0]
                b_hip_l, b_hip_r = [0.0, 0.16, 0.0], [0.0, -0.16, 0.0]
                b_knee_l, b_knee_r = [0.05, 0.0, 0.0], [0.05, 0.0, 0.0]
                pool_origin = (1.46, 0.46)

        # =================================================================
        # SHOT 6 HERO FINALE TABLEAU (sf >= 292):
        # - 8 KILL-SPECIFIC Sonny reactions (NOT the same idle end pose!)
        # - Snarl teeth hidden so Sonny flashes his clean smug hound fang-grin!
        # - Medium two-shot keeps Sonny's head BIG & ALL 8 corpses unmistakably dead & clear of y=59..78% stamp!
        # =================================================================
        if f >= 292.0:
            # 8 COMPLETELY BESPOKE SHOT 6 CAMERA COMPOSITIONS (generous 2.39:1 feet/brow margin & live subtle dolly push!)
            # (sx, sy, syaw, cam_end, look_end, fov6, roll6)
            s6_marks = {
                "bertie":  (-1.08, 0.36, 0.56, (-0.42, -5.05, 1.12), (0.36, 0.44, 1.04), 41.0, -0.05),
                "charlie": (-0.98, 0.28, 0.66, (0.28, -4.85, 1.78),  (0.62, 0.48, 1.02), 41.0, 0.05),
                "desi":    (-1.02, 0.28, 0.62, (-0.18, -4.35, 1.12), (0.42, 0.26, 0.78), 42.0, -0.06),
                "tippi":   (-1.12, 0.36, 0.82, (-0.36, -4.95, 1.16), (0.34, 0.32, 1.18), 43.0, 0.04),
                "bessie":  (-1.06, 0.24, 0.48, (-0.22, -3.95, 1.24), (0.38, 1.35, 0.96), 43.0, -0.04),
                "harry":   (-0.82, 0.24, 0.64, (-0.08, -4.45, 1.12), (0.40, 0.14, 0.86), 42.0, -0.06),
                "ivy":     (-1.26, 0.32, 0.56, (0.10, -4.45, 1.36),  (0.42, 0.42, 1.02), 41.0, 0.04),
                "kewpie":  (-1.18, 0.26, 0.52, (-0.52, -4.85, 1.10), (0.36, 0.46, 0.88), 42.0, -0.05),
            }
            sx_t, sy_t, syaw_t, c6_end, lk6_end, fov6, rl6 = s6_marks[boss_id]
            s_pos = [lerp(sx_t + 0.32, sx_t, ease_out_cubic(min(1.0, p6 * 2.2))), sy_t, 0.0]
            s_yaw = syaw_t
            s_pelvis_z = 0.74
            # Dynamic per-boss contrapposto leg stance + gentle smug head nod (s_head_rot[0] >= 0.04 -> ZERO chin-up grey muzzle shadows!)
            s_hip_l, s_knee_l = [-0.34, 0.06, 0.08], [0.46, 0.0, 0.0]
            s_hip_r, s_knee_r = [0.22, -0.06, -0.06], [0.24, 0.0, 0.0]
            s_torso_rot = [0.02, 0.10, -0.08]
            s_chest_rot = [0.04, -0.08, 0.06]
            s_head_rot = [0.06, 0.0, -0.14]
            s_wipe = 0.0

            # --- 8 BESPOKE LIVING KILL-SPECIFIC SONNY FINALE BUTTONS (live motion across T13->T15, ZERO frozen chin-up statues!) ---
            if boss_id == "ivy":
                # Sonny leans hip-cocked blowing curling inked smoke ribbons off his raised scorched right gloved fingers!
                blow = math.sin(max(0.0, (f - 300.0) * 0.18)) * 0.22
                s_torso_rot = [0.02, -0.12, 0.14]
                s_head_rot = [0.06, 0.06, -0.18]
                s_arm_r, s_fore_r = [-1.24 + blow, 0.36, 0.26], [-1.36, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.18, 0.48, -0.32], [-1.18, 0.0, 0.0]
            elif boss_id == "bessie":
                # Smooth bowler's follow-through -> cocked-hip flip & catch gleaming brass front-door key!
                if f < 312.0:
                    ft = (f - 292.0) / 20.0
                    s_torso_rot = [lerp(0.28, 0.02, ft), 0.10, -0.10]
                    s_arm_r, s_fore_r = [lerp(-1.95, -0.78, ft), 0.24, 0.08], [lerp(-0.18, -0.92, ft), 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.28, 0.46, -0.26], [-1.05, 0.0, 0.0]
                else:
                    toss = math.sin(clamp01((f - 312.0) / 46.0) * math.pi) * 0.44
                    s_torso_rot = [0.02, 0.12, -0.10]
                    s_arm_r, s_fore_r = [-0.78 - toss, 0.28, 0.12], [-0.92 + toss * 0.35, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.22, 0.50, -0.28], [-1.18, 0.0, 0.0]
                    s_head_rot = [0.04 - toss * 0.08, 0.0, -0.16]
            elif boss_id == "bertie":
                # Sonny tosses broken emerald bottle neck INTO can then briskly dusts palms off across T14-T15!
                s_torso_rot = [0.06, -0.10, 0.12]
                if f < 342.0:
                    ft = clamp01((f - 312.0) / 30.0)
                    toss = math.sin(ft * math.pi) * 0.65
                    s_arm_r, s_fore_r = [-0.72 - toss, -0.22 + toss * 0.55, 0.12], [-0.45, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.26, 0.44, -0.24], [-0.92, 0.0, 0.0]
                else:
                    dt = clamp01((f - 342.0) / 32.0)
                    rub = math.sin(dt * math.pi * 4.0) * 0.32
                    s_arm_r, s_fore_r = [-0.88, 0.28 + rub, 0.14], [-1.12, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.88, -0.28 - rub, -0.14], [-1.12, 0.0, 0.0]
            elif boss_id == "charlie":
                # Sonny leans smugly giving an animated chef's salt-sprinkle & cleaver-tilt nod across T13-T15!
                s_torso_rot = [0.04, 0.10, -0.14]
                insp = math.sin(clamp01((f - 302.0) / 62.0) * math.pi * 2.0) * 0.28
                s_arm_r, s_fore_r = [-0.96 - insp * 0.5, 0.20, 0.12], [-0.68 + insp * 0.3, 0.0, 0.0]
                s_arm_l, s_fore_l = [-1.12 + insp * 0.4, 0.36, -0.18], [-1.18, 0.0, 0.0]
                s_head_rot = [0.08, 0.0, -0.18 + insp * 0.2]
            elif boss_id == "tippi":
                # Sonny turns 3/4 glancing over shoulder toward the visible glowing ELEVATOR marquee while brushing lapel!
                gl = ease_out_cubic(clamp01((f - 306.0) / 48.0))
                br = math.sin(clamp01((f - 296.0) / 56.0) * math.pi * 3.0) * 0.26
                s_torso_rot = [0.02, -0.08, lerp(-0.18, 0.32, gl)]
                s_head_rot = [0.04, 0.0, lerp(-0.22, 0.52, gl)]
                s_arm_r, s_fore_r = [-0.88, -0.28 + br, 0.28], [-1.18, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.20, 0.46, -0.28], [-1.12, 0.0, 0.0]
            elif boss_id == "harry":
                # Sonny leans smugly clear of lever box, flipping Harry's gleaming gold tooth coin & nodding down at the sliding head disc!
                s_torso_rot = [0.08, -0.14, 0.16]
                fl_h = math.sin(clamp01((f - 308.0) / 52.0) * math.pi * 2.0) * 0.34
                s_arm_l, s_fore_l = [-0.72 - fl_h, 0.32, -0.18], [-0.96, 0.0, 0.0]
                s_arm_r, s_fore_r = [0.14, -0.46, 0.36], [-1.36, 0.0, 0.0]
                s_head_rot = [0.14, 0.0, -0.22 + fl_h * 0.2]
            elif boss_id == "kewpie":
                # Sonny leans contrapposto with smoking brass bowling-ball launcher SLUNG DIAGONALLY BACK OVER RIGHT SHOULDER (~45 deg back, 100% BELOW top 2.39:1 bar, ZERO vertical stovepipe!) + live left-fist strike pump!
                s_torso_rot = [0.02, 0.12, -0.14]
                s_arm_r, s_fore_r = [-1.32, 0.28, 0.25], [-0.95, 0.0, 0.0]
                pmp = math.sin(clamp01((f - 306.0) / 52.0) * math.pi * 2.0) * 0.44
                s_arm_l, s_fore_l = [-0.62 - pmp, 0.26, -0.18], [-0.92 - pmp * 0.2, 0.0, 0.0]
                s_head_rot = [0.06, 0.0, -0.16]
            else:
                # Desi: Asymmetric hip-cocked lapel-flick & rooftop smirk (ZERO zombie raised empty fist!)
                flk = math.sin(clamp01((f - 302.0) / 56.0) * math.pi * 3.0) * 0.24
                s_torso_rot = [0.02, 0.12, -0.14]
                s_arm_r, s_fore_r = [-0.92 + flk * 0.3, -0.26 + flk * 0.4, 0.22], [-1.24, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.22, 0.48, -0.28], [-1.16, 0.0, 0.0]
                s_head_rot = [0.10, 0.0, -0.20 + flk * 0.15]

            splash_strength = 0.0
            key_e = lerp(1480.0, 1580.0, p6)
            rim_e = 2650.0 if boss_id == "bessie" else (1920.0 if boss_id in ("tippi", "harry", "desi", "kewpie") else 1320.0)

            cam_pos = (lerp(c6_end[0] + 0.24, c6_end[0], p6), lerp(c6_end[1] + 0.48, c6_end[1], p6), lerp(c6_end[2] - 0.08, c6_end[2], p6))
            cam_look = (lerp(lk6_end[0] + 0.08, lk6_end[0], p6), lk6_end[1], lerp(lk6_end[2] + 0.05, lk6_end[2], p6))
            fov = lerp(fov6 - 1.6, fov6, p6)
            roll = lerp(rl6, rl6 * 0.35, p6)
            fstop = 6.3

    # Apply crisp snap-zoom impact camera punch & decaying shake on beat hits!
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

    # Sonny keyframes + smug fang-smirk toggle + expressive ear & tail follow-through!
    _kf_tr(sonny["root"], frame, loc=s_pos, rot=(0.0, 0.0, s_yaw))
    _kf_tr(sonny["pelvis"], frame, loc=(0.0, 0.0, s_pelvis_z), scale=s_pelvis_scale)
    _kf_tr(sonny["torso"], frame, rot=s_torso_rot)
    _kf_tr(sonny["chest"], frame, rot=s_chest_rot)
    _kf_tr(sonny["head"], frame, rot=s_head_rot)
    _kf_tr(sonny["jaw"], frame, rot=(0.04 + s_snarl * 0.24, 0.0, 0.0))
    if "snarl_teeth" in sonny:
        st_sc = (1.0, 1.0, 1.0) if s_snarl >= 0.25 else (0.001, 0.001, 0.001)
        _kf_tr(sonny["snarl_teeth"], frame, scale=st_sc)
    for lid in (sonny["eye_l_lid"], sonny["eye_r_lid"]):
        _kf_tr(lid, frame, rot=(0.24 + s_snarl * 0.28, 0.0, 0.0))
    _kf_tr(sonny["brow_l"], frame, rot=(0.0, 0.18 + s_snarl * 0.38, 0.14))
    _kf_tr(sonny["brow_r"], frame, rot=(0.0, -(0.18 + s_snarl * 0.38), -0.14))
    ear_swing = math.sin(f * 0.16) * 0.14 + (0.28 if 106.0 <= f < 292.0 else 0.0)
    _kf_tr(sonny["ear_l"], frame, rot=(ear_swing, 0.14, 0.0))
    _kf_tr(sonny["ear_r"], frame, rot=(ear_swing, -0.14, 0.0))
    if "tail" in sonny:
        t_wag = math.sin(f * 0.22) * (0.28 if f >= 292.0 else 0.42)
        _kf_tr(sonny["tail"], frame, rot=(0.15, 0.0, t_wag))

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
    _kf_tr(sonny["wipe_towel"], frame, scale=(1.15, 1.15, 1.15) if s_wipe > 0.05 else (0.001, 0.001, 0.001))
    _kf_tr(sonny["hip_towel"], frame, scale=(0.001, 0.001, 0.001) if s_wipe > 0.05 else (1.0, 1.0, 1.0))
    if "cheek_blood" in sonny:
        cb_s = max(0.001, splatter_cheek * 1.15)
        _kf_tr(sonny["cheek_blood"], frame, scale=(cb_s, cb_s, cb_s))

    # Boss keyframes + dead X-eyes & lolling dead tongue!
    _kf_tr(boss["root"], frame, loc=b_pos, rot=b_rot)
    _kf_tr(boss["pelvis"], frame, loc=(0.0, 0.0, b_pelvis_z), scale=b_pelvis_scale)
    _kf_tr(boss["torso"], frame, rot=b_torso_rot)
    _kf_tr(boss["upper_chest"], frame, loc=b_upper_loc, rot=b_upper_rot)
    _kf_tr(boss["head"], frame, rot=b_head_rot)
    _kf_tr(boss["jaw"], frame, rot=(0.06 + b_terror * 0.56 + (0.28 if b_dead else 0.0), 0.0, 0.0))
    for lid in (boss["eye_l_lid"], boss["eye_r_lid"]):
        _kf_tr(lid, frame, rot=(-0.92 if b_dead else max(-0.55, 0.16 - b_terror * 0.70), 0.0, 0.0))
    p_sc = 0.001 if b_dead else lerp(1.0, 0.58, b_terror)
    for pup in (boss["eye_l_pupil"], boss["eye_r_pupil"]):
        _kf_tr(pup, frame, scale=(p_sc, p_sc, p_sc))
    if "x_eyes" in boss["extra"]:
        _kf_tr(boss["extra"]["x_eyes"], frame, scale=(1.0, 1.0, 1.0) if b_dead else (0.001, 0.001, 0.001))
    if "dead_tongue" in boss["extra"]:
        _kf_tr(boss["extra"]["dead_tongue"], frame, scale=(1.0, 1.0, 1.0) if b_dead else (0.001, 0.001, 0.001))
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
