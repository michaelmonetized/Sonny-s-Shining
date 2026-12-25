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

    # --- Lighting & Gore defaults ---
    # Blood/broth/scorch pools stay strictly ZERO until after each boss's actual contact/fall!
    key_e = 1480.0
    rim_e = 1780.0 if boss_id in ("tippi", "bessie", "harry", "desi", "kewpie") else 1280.0
    gore_e = {"kewpie": 310.0, "bessie": 320.0, "charlie": 260.0, "tippi": 220.0, "ivy": 95.0, "harry": 195.0}.get(boss_id, 85.0)
    wound_origin = (1.08, -0.05, 1.40)
    pool_origin = (1.35, 0.18)

    pool_start_sf = {
        "bertie": 114.0,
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
        for k_hide in ("planted_pole", "weapon_proj", "door_key", "power_cord"):
            if k_hide in sonny:
                _kf_tr(sonny[k_hide], frame, loc=(0.0, 0.0, -6.0), scale=(0.001, 0.001, 0.001))
        for k_hide in (
            "xray_skeleton", "crab_core", "impale_collar", "hook_wound",
            "dropped_slippers", "top_hat_floor", "cap_floor", "twine_bundle",
            "white_flag", "chef_survivor", "chelsea_smile", "slice_lines",
            "rupture_cavity", "dead_tongue",
        ):
            if k_hide in boss["extra"]:
                _kf_tr(boss["extra"][k_hide], frame, scale=(0.001, 0.001, 0.001))
        for sd in boss["extra"].get("slice_discs", []):
            _kf_tr(sd, frame, loc=(1.35, 0.10, -6.0), scale=(0.001, 0.001, 0.001))
        for k_hide in ("boil_over", "wire_snap_l", "wire_snap_r", "lone_feather", "glass_wreck", "winch_coils", "outlet_spark", "dropped_pearls"):
            if k_hide in props:
                _kf_tr(props[k_hide], frame, scale=(0.001, 0.001, 0.001))
        if "clothesline" in props:
            _kf_tr(props["clothesline"], frame, scale=(1.0, 1.0, 1.0))
        if "foot_slippers" in boss["extra"]:
            for sl in boss["extra"]["foot_slippers"]:
                _kf_tr(sl, frame, scale=(1.0, 1.0, 1.0))
        if "reins" in boss["extra"]:
            _kf_tr(boss["extra"]["reins"], frame, scale=(1.0, 1.0, 1.0))
        if "chef" in boss["extra"]:
            _kf_tr(boss["extra"]["chef"], frame, loc=(0.0, 0.0, 0.56), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if "trash_lid" in props:
            _kf_tr(props["trash_lid"], frame, loc=(2.58, 0.12, 0.08), rot=(0.0, 0.18, 0.2), scale=(1.0, 1.0, 1.0))
        if "pot_lid" in props:
            _kf_tr(props["pot_lid"], frame, loc=(2.95, 0.95, 0.06), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
        if "dj_booth" in props:
            _kf_tr(props["dj_booth"], frame, loc=(2.35, 1.65, 0.0), rot=(0.0, 0.0, -0.22))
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
        # SHOT 2A (42..56): Distinct per-boss Sonny snarl CU (varied angle, lens, Dutch, expression!)
        t = ease_out_cubic((f - 42.0) / 14.0)
        s_pos = [-1.20, 0.14, 0.0]
        s_torso_rot = [0.16, 0.0, 0.0]
        s_snarl = lerp(0.55, 1.0, t)
        s_arm_r, s_fore_r = [-0.72, 0.15, 0.0], [-0.45, 0.0, 0.0]
        s2a_plans = {
            "bertie":  (1.06, (-0.12, 0.0, -0.15), (0.35, -1.52, 0.92),  (0.18, -1.28, 1.06),  (-0.98, 0.12, 1.56), 44.0, 38.0, 0.26),
            "charlie": (1.32, (0.16, 0.0, -0.18),  (0.18, -2.05, 2.38),  (0.02, -1.78, 2.24),  (-1.02, 0.12, 1.54), 32.0, 27.0, -0.24),
            "desi":    (0.95, (-0.14, 0.0, 0.12),  (0.62, -1.48, 1.05),  (0.42, -1.25, 1.18),  (-0.96, 0.12, 1.54), 42.0, 36.0, 0.30),
            "tippi":   (1.42, (0.04, 0.0, -0.22),  (-0.55, -1.85, 1.14), (-0.62, -1.62, 1.24), (-0.98, 0.12, 1.56), 34.0, 28.0, -0.28),
            "bessie":  (1.02, (-0.06, 0.0, 0.18),  (0.56, -1.85, 2.18),  (0.36, -1.60, 2.04),  (-0.98, 0.12, 1.54), 36.0, 30.0, 0.25),
            "harry":   (1.36, (-0.14, 0.0, -0.06), (-0.18, -1.55, 0.88), (-0.28, -1.32, 1.00), (-1.00, 0.12, 1.56), 44.0, 38.0, -0.29),
            "ivy":     (1.18, (0.14, 0.0, -0.14),  (0.52, -1.98, 2.26),  (0.32, -1.72, 2.12),  (-1.00, 0.12, 1.54), 32.0, 26.0, 0.22),
            "kewpie":  (1.24, (-0.10, 0.0, 0.16),  (-0.36, -1.58, 1.02), (-0.48, -1.36, 1.14), (-0.98, 0.12, 1.56), 42.0, 36.0, -0.26),
        }
        syaw, hrot, c0, c1, lkp, fv0, fv1, rl = s2a_plans[boss_id]
        s_yaw = syaw
        s_head_rot = [hrot[0] + t * 0.06, hrot[1], hrot[2]]
        cam_pos = (lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t))
        cam_look = lkp
        fov = lerp(fv0, fv1, t)
        roll = rl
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

            if f < 196.0:
                if trash_can:
                    _kf_tr(trash_can, frame, loc=(1.92, 0.55, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if trash_lid:
                    _kf_tr(trash_lid, frame, loc=(2.78, 0.12, 0.08), rot=(0.0, 0.18, 0.2), scale=(1.0, 1.0, 1.0))
                if f < 152.0:
                    # 4A: Champagne bottle SMASHES SQUARE ONTO BERTIE'S FOREHEAD (z=1.92), shattering into glass shards + broken neck!
                    s_pos = [lerp(-0.44, -0.24, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.10, 0.0, -0.22]
                    s_arm_r = [-2.28 + 0.32 * p4_a, 0.12 * p4_a, 0.0]
                    s_fore_r = [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.45, 0.20], [-1.25, 0.0, 0.0]
                    # Swap whole bottle -> broken jagged bottle neck right at forehead smash!
                    smashed = f >= 112.0
                    weapon_scale = (0.001, 0.001, 0.001) if smashed else (1.0, 1.0, 1.0)
                    if broken_neck:
                        if smashed:
                            _kf_tr(broken_neck, frame, loc=(lerp(0.82, 0.65, p4_a), -0.04, lerp(1.94, 1.72, p4_a)), rot=(0.45, 1.15, 0.2), scale=(1.15, 1.15, 1.15))
                        else:
                            _kf_tr(broken_neck, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    b_pos = [lerp(1.16, 1.44, p4_a), -0.02, 0.0]
                    b_torso_rot = [-0.24 - 0.26 * p4_a, 0.0, 0.18 * p4_a]
                    b_head_rot = [-0.36 - 0.18 * p4_a, 0.12 * p4_a, 0.0]
                    b_arm_l, b_fore_l = [-1.65, -0.75, 0.45], [-0.55, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-1.65, 0.75, -0.45], [-0.55, 0.0, 0.0]
                    wound_origin = (b_pos[0] - 0.18, -0.08, 1.92)
                    splash_strength = 1.12
                    # Pulled-back wide 2-shot so Bertie's bear head & ears stay 100% uncropped!
                    cam_pos = (lerp(-0.42, 0.35, p4_a), lerp(-4.75, -4.35, p4_a), lerp(1.36, 1.62, p4_a))
                    cam_look = (0.52, 0.0, 1.64)
                    fov = lerp(48.0, 44.0, p4_a)
                    roll = lerp(-0.08, -0.13, p4_a)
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
                b_pos = [lerp(1.66, 1.92, p5a), lerp(0.12, 0.55, p5a), lerp(0.18, 0.52, p5a) + math.sin(p5a * math.pi) * 0.42]
                b_rot = [0.22 * p5a, 0.0, -1.18]
                sq = math.exp(-max(0.0, f - 202.0) * 0.22) if f >= 202.0 else 0.0
                b_pelvis_scale = (1.0 + 0.24 * sq, 1.0 + 0.24 * sq, 1.0 - 0.22 * sq)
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
                # SHOT 6 FINALE: Bertie crammed 100% INSIDE grounded dented galvanized trash can, X-eyes + lolling tongue + limp paws clear, metal LID CLANGS CROOKED ON HEAD & ROCKS, Sonny tosses broken bottle neck into can!
                weapon_scale = (0.001, 0.001, 0.001)
                if broken_neck:
                    if f < 326.0:
                        _kf_tr(broken_neck, frame, loc=(-0.72, 0.02, 1.24), rot=(0.45, 0.85, 0.3), scale=(1.12, 1.12, 1.12))
                    elif f < 350.0:
                        tt = (f - 326.0) / 24.0
                        _kf_tr(broken_neck, frame, loc=(lerp(-0.72, 1.56, tt), lerp(0.02, 0.42, tt), lerp(1.24, 1.32, tt) + math.sin(tt * math.pi) * 0.65), rot=(tt * 6.5, tt * 4.2, 0.6), scale=(1.12, 1.12, 1.12))
                    else:
                        dt = clamp01((f - 350.0) / 14.0)
                        _kf_tr(broken_neck, frame, loc=(lerp(1.56, 1.05, dt), lerp(0.42, 0.16, dt), lerp(1.32, 0.08, ease_in_cubic(dt))), rot=(6.5 + dt * 2.4, 4.2, 0.6), scale=(1.12, 1.12, 1.12))
                b_pos = [1.92, 0.58, -0.04]
                b_pelvis_z = 0.52
                b_pelvis_scale = (0.72, 0.68, 0.86)
                b_rot = [0.06, 0.08, -0.40]
                b_torso_rot = [0.12, 0.08, 0.0]
                lid_hit = math.exp(-max(0.0, f - 318.0) * 0.18) if f >= 318.0 else 0.0
                b_head_rot = [0.36 + 0.16 * lid_hit, 0.26, -0.12]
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
                        _kf_tr(trash_lid, frame, loc=(1.96, 0.56, lerp(2.65, 1.66, drop_t)), rot=(0.16, lerp(-0.85, -0.34, drop_t), 0.22), scale=(1.0, 1.0, 1.0))
                    else:
                        dt = f - 318.0
                        rock = math.sin(dt * 0.45) * 0.16 * math.exp(-dt * 0.025)
                        bounce_z = abs(math.sin(dt * 0.45)) * 0.08 * math.exp(-dt * 0.05)
                        _kf_tr(trash_lid, frame, loc=(1.96, 0.56, 1.64 + bounce_z), rot=(0.14 + rock * 0.5, -0.34 + rock, 0.22), scale=(1.0, 1.0, 1.0))
                pool_origin = (1.68, 0.38)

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
            puff_origin = (1.95, 0.42, 1.24)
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
                    # 4A: Butcher cleaver VISIBLY CLEAVES squarely into Claude's carapace (unobstructed side-3/4 angle!)
                    s_pos = [lerp(-0.48, -0.32, p4_a), 0.14, 0.0]
                    chop_t = ease_out_cubic(min(1.0, p4_a * 2.6))
                    s_arm_r, s_fore_r = [lerp(-2.35, -1.58, chop_t), 0.05, 0.0], [-0.15, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.45, 0.25], [-1.25, 0.0, 0.0]
                    b_pos = [1.14, -0.05, 0.0]
                    b_rot = [0.0, 0.0, -0.95]
                    b_pelvis_z = 0.68 - 0.10 * p4_a
                    if crab_l and crab_r and crab_core:
                        _kf_tr(crab_l, frame, loc=(-0.18 * p4_a, 0.0, 0.16), rot=(0.0, -0.34 * p4_a, 0.0))
                        _kf_tr(crab_r, frame, loc=(0.18 * p4_a, 0.0, 0.16), rot=(0.0, 0.34 * p4_a, 0.0))
                        _kf_tr(crab_core, frame, scale=(0.2 + 0.90 * p4_a, 0.2 + 0.90 * p4_a, 0.2 + 0.90 * p4_a))
                    if chef:
                        _kf_tr(chef, frame, loc=(0.24 * p4_a, 0.08 * p4_a, 0.56 + math.sin(p4_a * math.pi * 0.7) * 0.62), rot=(p4_a * 2.2, p4_a * 1.4, 0.0), scale=(1.0, 1.0, 1.0))
                    wound_origin = (0.98, -0.05, 1.24)
                    splash_strength = 1.12
                    cam_pos = (lerp(-0.25, 0.55, p4_a), lerp(-4.45, -4.10, p4_a), lerp(1.66, 1.94, p4_a))
                    cam_look = (0.65, -0.02, 1.42)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny yanks gleaming cleaver high & launches flour-dusted chef spinning!
                    s_pos = [lerp(-0.32, -0.58, p4_b), 0.14, 0.0]
                    s_arm_r, s_fore_r = [lerp(-1.58, -2.42, p4_b), -0.18 * p4_b, 0.0], [-0.25, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.65, 0.38, 0.0], [-1.15, 0.0, 0.0]
                    b_pos = [lerp(1.14, 1.36, p4_b), 0.04, 0.0]
                    b_rot = [0.0, 0.0, -0.82]
                    if crab_l and crab_r and crab_core:
                        _kf_tr(crab_l, frame, loc=(-0.20 - 0.14 * p4_b, 0.0, 0.16), rot=(0.0, -0.40 - 0.20 * p4_b, 0.0))
                        _kf_tr(crab_r, frame, loc=(0.20 + 0.14 * p4_b, 0.0, 0.16), rot=(0.0, 0.40 + 0.20 * p4_b, 0.0))
                        _kf_tr(crab_core, frame, scale=(1.12, 1.12, 1.12))
                    if chef:
                        _kf_tr(chef, frame, loc=(0.35 + 0.45 * p4_b, 0.12, lerp(1.10, 0.72, p4_b)), rot=(3.2 + p4_b * 1.8, 1.8, 0.0), scale=(1.0, 1.0, 1.0))
                    wound_origin = (b_pos[0] - 0.10, 0.02, 1.24)
                    splash_strength = 1.15
                    cam_pos = (lerp(1.55, 1.25, p4_b), lerp(-3.85, -3.55, p4_b), lerp(1.92, 1.76, p4_b))
                    cam_look = (0.72, 0.02, 1.44)
                    fov = 44.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Sonny hoists Claude high over the steaming copper stockpot!
                if reins:
                    _kf_tr(reins, frame, scale=(0.001, 0.001, 0.001))
                if chef:
                    _kf_tr(chef, frame, scale=(0.001, 0.001, 0.001))
                if chef_surv:
                    _kf_tr(chef_surv, frame, loc=(2.82, 0.36, 0.18), rot=(0.0, 0.0, -0.65), scale=(1.0, 1.0, 1.0))
                s_pos = [-0.28 - ant_a * 0.14, 0.14, 0.0]
                s_arm_r, s_fore_r = [-1.85 - ant_a * 0.45, -0.25 * p5a, 0.0], [-0.20, 0.0, 0.0]
                b_pos = [lerp(1.36, 1.72, p5a), lerp(0.04, 0.28, p5a), lerp(0.0, 0.58, p5a)]
                b_rot = [lerp(0.0, -0.95, p5a), 0.0, -0.82]
                wound_origin = (b_pos[0], 0.05, 1.38)
                splash_strength = 1.05
                cam_pos = (lerp(-1.55, -1.15, p5a), lerp(-3.25, -2.85, p5a), lerp(1.32, 1.54, p5a))
                cam_look = (1.02, 0.14, 1.42)
                fov = 43.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: HEADFIRST DUNK INTO BOILING STOCKPOT — massive broth splash & boil-over!
                s_pos = [lerp(-0.12, 0.32, p5b), 0.14, 0.0]
                s_hip_r, s_knee_r = [-1.25 * p5b, 0.0, 0.0], [0.20, 0.0, 0.0]
                b_pos = [lerp(1.72, 1.95, p5b), lerp(0.28, 0.42, p5b), lerp(0.58, 1.56, p5b) + math.sin(p5b * math.pi) * 0.48]
                b_rot = [lerp(-0.95, -2.65, p5b), 0.14 * p5b, -1.15]
                b_hip_l, b_hip_r = [0.0, 0.92 * p5b, 0.0], [0.0, -0.92 * p5b, 0.0]
                if boil_over and f >= 242.0:
                    bt = clamp01((f - 242.0) / 14.0)
                    _kf_tr(boil_over, frame, scale=(1.0, 1.0, bt))
                if pot:
                    sq = math.exp(-max(0.0, f - 236.0) * 0.22) if f >= 236.0 else 0.0
                    _kf_tr(pot, frame, loc=(1.95, 0.42, 0.26), scale=(1.0 + 0.10 * sq, 1.0 + 0.10 * sq, 1.0 - 0.05 * sq))
                wound_origin = (1.95, 0.42, 1.38)
                splash_strength = 1.15
                cam_pos = (lerp(-0.25, 0.32, p5b), lerp(-4.25, -3.75, p5b), lerp(3.05, 2.65, p5b))
                cam_look = (1.42, 0.28, 1.38)
                fov = 44.0
                roll = -0.14
            elif f < 292.0:
                # BEAT 4 CLIMAX: Boiled crab seated HEADFIRST in tight copper pot — hide loose legs so ONLY twine-tied bundle pokes up above rim, ZERO pot wall clipping!
                s_pos = [-2.65, 0.14, 0.0]
                b_pos = [1.95, 0.42, lerp(1.70, 1.54, p5c)]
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
                    _kf_tr(chef_surv, frame, loc=(2.92 + sh, 0.35, 0.14), rot=(0.0, sh * 2.0, -0.52), scale=(0.82, 0.82, 0.82))
                if pot:
                    _kf_tr(pot, frame, loc=(1.95, 0.42, 0.26), scale=(1.0 + 0.05 * math.sin(p5c * math.pi), 1.0 + 0.05 * math.sin(p5c * math.pi), 1.0))
                if pot_lid:
                    lt = ease_out_cubic(p5c)
                    _kf_tr(pot_lid, frame, loc=(lerp(2.95, 1.66, lt), lerp(0.95, 0.46, lt), lerp(0.06, 2.05, lt)), rot=(0.25 * lt, -0.45 * lt, 0.0), scale=(1.0, 1.0, 1.0))
                wound_origin = (1.95, 0.42, 1.38)
                splash_strength = 0.95
                cam_pos = (lerp(1.18, 0.96, p5c), lerp(-2.95, -2.55, p5c), lerp(2.26, 2.10, p5c))
                cam_look = (1.95, 0.42, 1.46)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Boiling crab in pot, 8 twine-tied legs jutting cleanly above rim (ZERO wall poke), broth boiling over, rattled lid left-tilted so white flag waves clear, flour-dusted mouse small on cobbles!
                b_pos = [1.95, 0.42, 1.54]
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
                    sh = math.sin(f * 0.72) * 0.03
                    _kf_tr(chef_surv, frame, loc=(2.92 + sh, 0.35, 0.14), rot=(0.0, sh * 2.2, -0.45), scale=(0.82, 0.82, 0.82))
                if pot_lid:
                    if f < 316.0:
                        dt = ease_in_cubic((f - 292.0) / 24.0)
                        _kf_tr(pot_lid, frame, loc=(1.58, 0.46, lerp(2.15, 1.58, dt)), rot=(0.20, -0.58, 0.15), scale=(1.0, 1.0, 1.0))
                    else:
                        rat = abs(math.sin((f - 316.0) * 0.48))
                        _kf_tr(pot_lid, frame, loc=(1.58, 0.46, 1.56 + rat * 0.065), rot=(0.20 + rat * 0.10, -0.58 - rat * 0.12, 0.15), scale=(1.0, 1.0, 1.0))
                if wflag:
                    if f >= 324.0:
                        ft = ease_out_cubic(min(1.0, (f - 324.0) / 14.0))
                        wave = math.sin(f * 0.26) * 0.22
                        _kf_tr(wflag, frame, loc=(0.45, -0.10, 0.84), rot=(0.0, wave, 0.0), scale=(ft, ft, ft))
                    else:
                        _kf_tr(wflag, frame, scale=(0.001, 0.001, 0.001))
                pool_origin = (1.68, 0.34)

        # =================================================================
        # 3. DESI: LINE DRY (NOVEL.md:605,639-665 — Sharpened WIRE COAT HANGER in beak -> Clothesline ZIP -> SNAP -> GROUNDED ROOF SPLAT!)
        # =================================================================
        elif boss_id == "desi":
            clothesline = props.get("clothesline")
            snap_l = props.get("wire_snap_l")
            snap_r = props.get("wire_snap_r")
            lone_feather = props.get("lone_feather")
            mouth_hanger = sonny.get("weapon_proj")
            foot_slippers = boss["extra"].get("foot_slippers", [])
            dropped_slippers = boss["extra"].get("dropped_slippers")

            if f < 196.0:
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(1.0, 1.0, 1.0))
                if snap_l:
                    _kf_tr(snap_l, frame, scale=(0.001, 0.001, 0.001))
                if snap_r:
                    _kf_tr(snap_r, frame, scale=(0.001, 0.001, 0.001))
                if lone_feather:
                    _kf_tr(lone_feather, frame, scale=(0.001, 0.001, 0.001))
                if f < 152.0:
                    # 4A: Sonny jams the sharpened WIRE COAT HANGER straight into Desi's open screaming beak!
                    s_pos = [lerp(-0.44, -0.22, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.14, 0.0, -0.20]
                    s_arm_r, s_fore_r = [-2.22, 0.10, 0.0], [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.95, 0.35, 0.20], [-0.95, 0.0, 0.0]
                    stuck = f >= 114.0
                    weapon_scale = (0.001, 0.001, 0.001) if stuck else (1.0, 1.0, 1.0)
                    b_pos = [lerp(1.12, 1.30, p4_a), 0.02, p4_a * 0.16]
                    b_torso_rot = [-0.22 * p4_a, 0.0, 0.18 * p4_a]
                    b_head_rot = [-0.24 * p4_a, 0.0, 0.0]
                    b_arm_l, b_fore_l = [-1.45, -0.78, 0.45], [-0.45, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-1.45, 0.78, -0.45], [-0.45, 0.0, 0.0]
                    if mouth_hanger:
                        if stuck:
                            _kf_tr(mouth_hanger, frame, loc=(b_pos[0] - 0.16, 0.0, 1.82 + p4_a * 0.16), rot=(0.25, 0.0, -1.25), scale=(1.15, 1.15, 1.15))
                        else:
                            _kf_tr(mouth_hanger, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    wound_origin = (b_pos[0] - 0.14, -0.04, 1.82 + p4_a * 0.14)
                    splash_strength = 1.08
                    cam_pos = (lerp(-0.30, 0.42, p4_a), lerp(-4.45, -4.05, p4_a), lerp(1.52, 1.78, p4_a))
                    cam_look = (0.62, 0.0, 1.66)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.08, -0.13, p4_a)
                else:
                    # 4B: Sonny yanks Desi upward by the coat hanger hook toward the overhead clothesline!
                    weapon_scale = (0.001, 0.001, 0.001)
                    s_pos = [lerp(-0.22, -0.42, p4_b), 0.14, 0.0]
                    s_torso_rot = [-0.20 * p4_b, 0.0, 0.22]
                    s_arm_r, s_fore_r = [-2.35, 0.14, 0.0], [-0.14, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-2.10, -0.20, 0.22], [-0.20, 0.0, 0.0]
                    b_pos = [lerp(1.30, 1.05, p4_b), 0.14, lerp(0.16, 0.56, p4_b)]
                    b_torso_rot = [-0.26, 0.14 * p4_b, 0.22]
                    b_head_rot = [-0.28, 0.12 * p4_b, 0.0]
                    b_arm_l, b_fore_l = [-1.75, -0.85, 0.45], [-0.45, 0.0, 0.0]
                    b_arm_r, b_fore_r = [-1.75, 0.85, -0.45], [-0.45, 0.0, 0.0]
                    if mouth_hanger:
                        _kf_tr(mouth_hanger, frame, loc=(b_pos[0] - 0.12, 0.14, 1.88 + 0.50 * p4_b), rot=(0.15, 0.0, -1.10), scale=(1.15, 1.15, 1.15))
                    wound_origin = (b_pos[0], 0.10, 1.92 + 0.42 * p4_b)
                    splash_strength = 1.10
                    cam_pos = (lerp(1.55, 1.22, p4_b), lerp(-3.95, -3.65, p4_b), lerp(1.75, 1.62, p4_b))
                    cam_look = (0.76, 0.04, 1.82)
                    fov = 42.0
                    roll = 0.10
            elif f < 230.0:
                # BEAT 2: Hooked onto overhead clothesline — rooster slippers kick off onto the tar roof!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-0.52 - ant_a * 0.14, 0.14, 0.0]
                s_arm_r, s_arm_l = [-2.38, 0.12, 0.0], [-2.22, -0.22, 0.22]
                b_pos = [lerp(1.05, 0.82, p5a), 0.30, lerp(0.56, 0.86, p5a)]
                b_rot = [0.16 * p5a, 0.18 * p5a, -0.95]
                b_hip_l, b_hip_r = [0.42, 0, 0], [-0.36, 0, 0]
                b_knee_l, b_knee_r = [0.65, 0, 0], [0.55, 0, 0]
                if mouth_hanger:
                    _kf_tr(mouth_hanger, frame, loc=(b_pos[0], 0.30, 2.34), rot=(0.0, 0.0, -0.95), scale=(1.15, 1.15, 1.15))
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.12, 0.22, 0.06), scale=(1.0, 1.0, 1.0))
                wound_origin = (b_pos[0], 0.28, 2.26)
                splash_strength = 1.05
                cam_pos = (lerp(-1.65, -1.25, p5a), lerp(-3.45, -3.10, p5a), lerp(1.24, 1.62, p5a))
                cam_look = (0.85, 0.22, 1.92)
                fov = 44.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: ZIP-LINE ACROSS THE ROOF! Golden feathers explode in a plucked burst!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-0.85, 0.14, 0.0]
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.12, 0.22, 0.06), scale=(1.0, 1.0, 1.0))
                zip_x = lerp(0.82, 1.72, p5b)
                b_pos = [zip_x, 0.32, 0.82 - math.sin(p5b * math.pi) * 0.18]
                b_rot = [0.22, -0.45 * math.sin(p5b * math.pi), -0.68]
                b_arm_l, b_arm_r = [-2.05, -0.85, 0.35], [-2.05, 0.85, -0.35]
                b_hip_l, b_hip_r = [-0.45, 0, 0], [0.38, 0, 0]
                if mouth_hanger:
                    _kf_tr(mouth_hanger, frame, loc=(zip_x, 0.32, 2.30 - math.sin(p5b * math.pi) * 0.18), rot=(0.0, -0.35 * math.sin(p5b * math.pi), -0.68), scale=(1.15, 1.15, 1.15))
                wound_origin = (zip_x, 0.32, 2.02)
                splash_strength = 1.08
                cam_pos = (lerp(-0.35, 0.35, p5b), lerp(-4.45, -3.95, p5b), lerp(2.65, 2.35, p5b))
                cam_look = (1.28, 0.30, 1.82)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: CLOTHESLINE SNAPS! Animated plummet, squash & grounded bounce onto tar roof (ZERO floating!)
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.65, 0.14, 0.0]
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.08, 0.18, 0.06), scale=(1.0, 1.0, 1.0))
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(0.001, 0.001, 0.001))
                whip_w = math.sin((f - 266.0) * 0.45) * 0.45 * math.exp(-max(0.0, f - 266.0) * 0.06)
                if snap_l:
                    _kf_tr(snap_l, frame, rot=(0.0, whip_w, 0.0), scale=(1.0, 1.0, 1.0))
                if snap_r:
                    _kf_tr(snap_r, frame, rot=(0.0, -whip_w, 0.0), scale=(1.0, 1.0, 1.0))

                # Fall (sf=266..278) -> Impact squash + small bounce (sf=278..292)!
                fall_t = ease_in_cubic(clamp01((f - 266.0) / 12.0))
                if f < 278.0:
                    dz = lerp(0.84, 0.24, fall_t)
                    d_rot_y = lerp(-0.35, -1.42, fall_t)
                    b_pelvis_scale = (0.90, 0.90, 1.18)
                else:
                    bt = clamp01((f - 278.0) / 14.0)
                    bounce = math.sin(bt * math.pi) * 0.16 * (1.0 - bt * 0.5)
                    sq = math.exp(-(f - 278.0) * 0.35)
                    dz = 0.24 + bounce
                    d_rot_y = -1.42
                    b_pelvis_scale = (1.0 + 0.26 * sq, 1.0 + 0.26 * sq, 1.0 - 0.28 * sq)

                b_pos = [1.62, 0.36, dz]
                b_rot = [0.28, d_rot_y, 0.24]
                b_torso_rot = [0.18, 0.0, 0.0]
                b_head_rot = [0.18, 0.32, -0.18]
                b_arm_l, b_arm_r = [-0.55, -0.75, 0.35], [-0.45, 0.65, -0.35]
                b_hip_l, b_hip_r = [-0.28, 0.15, 0.12], [0.22, -0.18, -0.10]
                b_knee_l, b_knee_r = [0.55, 0, 0], [0.42, 0, 0]
                if mouth_hanger:
                    # Bent coat hanger sticks unmistakably out of fallen Desi's open X-eyed beak!
                    _kf_tr(mouth_hanger, frame, loc=(0.86, 0.12, dz + 0.34), rot=(1.35, 0.45, 0.55), scale=(1.15, 1.15, 1.15))
                wound_origin = (1.08, 0.24, max(0.32, dz + 0.24))
                splash_strength = 0.95
                cam_pos = (lerp(0.85, 0.62, p5c), lerp(-3.65, -3.20, p5c), lerp(1.52, 1.24, p5c))
                cam_look = (1.28, 0.30, 0.68)
                fov = 44.0
                roll = -0.09
            else:
                # SHOT 6 FINALE: GROUNDED limp X-eyed rooster on tar roof + bent coat hanger jutting from beak + lone golden feather drifting down + swaying snapped wires!
                weapon_scale = (0.001, 0.001, 0.001)
                for sl in foot_slippers:
                    _kf_tr(sl, frame, scale=(0.001, 0.001, 0.001))
                if dropped_slippers:
                    _kf_tr(dropped_slippers, frame, loc=(1.02, -0.04, 0.06), scale=(1.0, 1.0, 1.0))
                if clothesline:
                    _kf_tr(clothesline, frame, scale=(0.001, 0.001, 0.001))
                sw_w = math.sin(f * 0.14) * 0.18
                if snap_l:
                    _kf_tr(snap_l, frame, rot=(0.0, sw_w, 0.0), scale=(1.0, 1.0, 1.0))
                if snap_r:
                    _kf_tr(snap_r, frame, rot=(0.0, -sw_w, 0.0), scale=(1.0, 1.0, 1.0))

                # Raised subtly onto rooftop parapet/curb height (z=0.34) so head & X-eyes stay clearly visible above stamp!
                b_pos = [1.84, 0.42, 0.30]
                b_rot = [0.28, -1.42, 0.24]
                b_torso_rot = [0.16, 0.0, 0.0]
                b_head_rot = [0.18, 0.34, -0.20]
                b_arm_l, b_arm_r = [-0.55, -0.78, 0.35], [-0.45, 0.68, -0.35]
                b_hip_l, b_hip_r = [-0.28, 0.15, 0.12], [0.22, -0.18, -0.10]
                b_knee_l, b_knee_r = [0.55, 0, 0], [0.42, 0, 0]
                if mouth_hanger:
                    # Bent sharpened wire coat hanger juts unmistakably forward OUT of fallen Desi's yellow beak!
                    _kf_tr(mouth_hanger, frame, loc=(0.94, 0.04, 0.44), rot=(0.35, -0.68, 0.35), scale=(1.22, 1.22, 1.22))
                if lone_feather:
                    ft = clamp01((f - 296.0) / 76.0)
                    fx = 1.24 + math.sin(ft * math.pi * 3.0) * 0.26 * (1.0 - ft * 0.7)
                    fz = lerp(2.25, 0.68, ease_out_cubic(ft))
                    _kf_tr(lone_feather, frame, loc=(fx, 0.22, fz), rot=(0.8 + math.sin(ft * 8.0) * 0.3, 0.4 * math.cos(ft * 6.0), ft * 1.4), scale=(1.25, 1.25, 1.25))
                pool_origin = (1.32, 0.26)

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
                    # 4A: Chrome dance pole drives straight into Tippi's wide-open beak / upper sternum ("Tooth to Tailbone")!
                    s_pos = [lerp(-0.54, -0.34, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.10, 0.0, -0.18]
                    s_arm_r, s_fore_r = [-2.12, 0.0, 0.0], [-0.02, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-2.02, -0.30, 0.28], [-0.12, 0.0, 0.0]
                    b_pos = [lerp(1.16, 1.36, p4_a), -0.02, p4_a * 0.18]
                    b_torso_rot = [-0.24 * p4_a, 0.0, 0.0]
                    b_head_rot = [-0.30 * p4_a, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.95, -0.65, 0.35], [-1.95, 0.65, -0.35]
                    if impale_collar:
                        _kf_tr(impale_collar, frame, scale=(1.0, 1.0, 1.0))
                    if top_hat:
                        _kf_tr(top_hat, frame, loc=(0.08, -0.01, 0.31), rot=(-0.08, 0.36, 0.0), scale=(1.0, 1.0, 1.0))
                    for wi, w_obj in enumerate(wings):
                        sgn = -1.0 if wi == 0 else 1.0
                        _kf_tr(w_obj, frame, rot=(0.0, sgn * (-0.25 * p4_a), 0.0))
                    wound_origin = (b_pos[0] - 0.06, -0.04, 1.72 + p4_a * 0.12)
                    splash_strength = 1.10
                    cam_pos = (lerp(-0.30, 0.44, p4_a), lerp(-4.45, -4.05, p4_a), lerp(1.42, 1.66, p4_a))
                    cam_look = (0.62, -0.02, 1.56)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny vaults Tippi skyward on the chrome dance pole!
                    s_pos = [lerp(-0.34, -0.18, p4_b), 0.14, 0.0]
                    s_arm_r, s_fore_r = [lerp(-1.82, -2.26, p4_b), 0.0, 0.0], [-0.06, 0.0, 0.0]
                    s_arm_l, s_fore_l = [lerp(-1.74, -2.18, p4_b), -0.32, 0.30], [-0.18, 0.0, 0.0]
                    b_pos = [1.36, 0.02, lerp(0.18, 0.62, p4_b)]
                    b_torso_rot = [-0.26 - 0.16 * p4_b, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-2.15, -0.80, 0.35], [-2.15, 0.80, -0.35]
                    if impale_collar:
                        _kf_tr(impale_collar, frame, scale=(1.1, 1.1, 1.1))
                    wound_origin = (1.36, 0.02, 1.66 + 0.38 * p4_b)
                    splash_strength = 1.12
                    cam_pos = (lerp(1.52, 1.18, p4_b), lerp(-3.95, -3.65, p4_b), lerp(1.52, 1.40, p4_b))
                    cam_look = (0.72, 0.0, 1.72)
                    fov = 42.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Pole punches out tailbone, lifting Tippi high off her 8-inch heels!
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
                cam_pos = (lerp(-0.30, 0.25, p5b), lerp(-4.35, -3.85, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.28, 0.28, 1.72)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: GRAVITY SLIDE ALL THE WAY DOWN TO THE POLE BASE! Tippi crumples into a limp dead heap at z=-0.16 with knees folded & LIMP DOWNWARD WINGS!
                s_pos = [-2.65, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                slide_t = ease_in_cubic(clamp01((f - 266.0) / 14.0))
                sq = math.exp(-max(0.0, f - 280.0) * 0.28) if f >= 280.0 else 0.0
                quiv = math.sin((f - 280.0) * 1.2) * 0.032 * sq
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), rot=(0.0, quiv, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                b_pos = [1.38, 0.32, lerp(0.86, -0.16, slide_t)]
                b_pelvis_scale = (1.0 + 0.24 * sq, 1.0 + 0.24 * sq, 1.0 - 0.24 * sq)
                b_rot = [0.22 * slide_t, quiv, -0.58]
                b_torso_rot = [0.34 * slide_t, 0.0, 0.0]
                b_head_rot = [0.46 * slide_t, 0.36 * slide_t, -0.18 * slide_t]
                b_arm_l, b_arm_r = [-0.14, -0.18, 0.14], [-0.14, 0.18, -0.14]
                b_hip_l, b_hip_r = [-1.18 * slide_t, 0.22 * slide_t, 0], [-1.05 * slide_t, -0.22 * slide_t, 0]
                b_knee_l, b_knee_r = [1.55 * slide_t, 0, 0], [1.45 * slide_t, 0, 0]
                for wi, w_obj in enumerate(wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_obj, frame, rot=(0.18, sgn * lerp(0.55, 1.22, slide_t), -sgn * 0.14))
                if top_hat:
                    _kf_tr(top_hat, frame, scale=(0.001, 0.001, 0.001))
                if top_hat_floor:
                    _kf_tr(top_hat_floor, frame, loc=(1.98, 0.16, 0.06), rot=(1.62, 0.35, 0.45), scale=(1.0, 1.0, 1.0))
                wound_origin = (1.38, 0.32, lerp(1.88, 1.04, slide_t))
                splash_strength = 0.90
                cam_pos = (lerp(0.85, 0.62, p5c), lerp(-3.85, -3.35, p5c), lerp(1.52, 1.28, p5c))
                cam_look = (1.38, 0.32, 1.12)
                fov = 44.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: Tippi CRUMPLED LIMP IN A HEAP AT BASE OF CHROME DANCE POLE, wings drooping straight down, huge X-eyes facing camera, lone raven feather drifting!
                weapon_scale = (0.001, 0.001, 0.001)
                quiv = math.sin((f - 292.0) * 0.35) * 0.014 * math.exp(-(f - 292.0) * 0.03)
                if planted:
                    _kf_tr(planted, frame, loc=(1.38, 0.32, 0.0), rot=(0.0, quiv, 0.0), scale=(1.0, 1.0, 1.0))
                if impale_collar:
                    _kf_tr(impale_collar, frame, scale=(1.15, 1.15, 1.15))
                for ci, c_obj in enumerate(curtains):
                    sgn = -1.0 if ci == 0 else 1.0
                    _kf_tr(c_obj, frame, rot=(0.0, sgn * math.sin(f * 0.09) * 0.05, 0.0))
                b_pos = [1.38, 0.32, -0.16]
                b_rot = [0.22, quiv, -0.52]
                b_torso_rot = [0.36, 0.0, 0.0]
                b_head_rot = [0.44, 0.38, -0.16]
                b_arm_l, b_arm_r = [-0.14, -0.18, 0.14], [-0.14, 0.18, -0.14]
                b_hip_l, b_hip_r = [-1.22, 0.24, 0], [-1.08, -0.24, 0]
                b_knee_l, b_knee_r = [1.58, 0, 0], [1.48, 0, 0]
                for wi, w_obj in enumerate(wings):
                    sgn = -1.0 if wi == 0 else 1.0
                    _kf_tr(w_obj, frame, rot=(0.18, sgn * (1.24 + math.sin(f * 0.12) * 0.03), -sgn * 0.14))
                if top_hat:
                    _kf_tr(top_hat, frame, scale=(0.001, 0.001, 0.001))
                if top_hat_floor:
                    _kf_tr(top_hat_floor, frame, loc=(2.02, 0.14, 0.06), rot=(1.62, 0.35, 0.45), scale=(1.0, 1.0, 1.0))
                if lone_feather:
                    ft = clamp01((f - 296.0) / 78.0)
                    fx = 1.44 + math.sin(ft * math.pi * 3.0) * 0.24
                    fz = lerp(2.25, 0.48, ease_out_cubic(ft))
                    _kf_tr(lone_feather, frame, loc=(fx, 0.10, fz), rot=(0.9 + math.sin(ft * 7.0) * 0.3, 0.35 * math.cos(ft * 6.0), ft * 1.5), scale=(1.25, 1.25, 1.25))
                wound_origin = (1.38, 0.32, 1.02)
                pool_origin = (1.38, 0.28)

        # =================================================================
        # 5. BESSIE: CHELSEA SMILE + STRIKE (NOVEL.md:975-1008 — Vinyl LP mouth slash -> Brass Key pops out -> Curled Bowling Ball through Glass Doors -> Grounded Front Sprawl!)
        # =================================================================
        elif boss_id == "bessie":
            v_proj = sonny.get("weapon_proj")
            door_key = sonny.get("door_key")
            chelsea = boss["extra"].get("chelsea_smile")
            headphones = boss["extra"].get("headphones")
            dj_booth = props.get("dj_booth")
            wobble_vinyl = props.get("wobble_vinyl")
            glass_wreck = props.get("glass_wreck")
            glass_dl = props.get("glass_door_l")
            glass_dr = props.get("glass_door_r")

            if f < 196.0:
                if dj_booth:
                    _kf_tr(dj_booth, frame, loc=(2.35, 1.65, 0.0), rot=(0.0, 0.0, -0.22))
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, 0.0))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, 0.0))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(0.001, 0.001, 0.001))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.0, 0.0, f * 0.4))
                if headphones:
                    _kf_tr(headphones, frame, rot=(0.0, 0.0, 0.0))

                if f < 152.0:
                    # 4A: THE CHELSEA SMILE! Sonny slams classic 12" vinyl LP edge-first straight into Bessie's mouth (stays LODGED!) + brass door key pops out!
                    s_pos = [lerp(-0.46, -0.26, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.14, 0.0, lerp(0.32, -0.38, min(1.0, p4_a * 2.2))]
                    s_arm_r, s_fore_r = [-2.05, lerp(-0.35, 0.35, min(1.0, p4_a * 2.2)), 0.0], [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.35, 0.0], [-1.05, 0.0, 0.0]
                    lodged = f >= 112.0
                    weapon_scale = (0.001, 0.001, 0.001) if lodged else (1.0, 1.0, 1.0)
                    if chelsea:
                        _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0) if f >= 110.0 else (0.001, 0.001, 0.001))
                    b_pos = [lerp(1.18, 1.32, p4_a), 0.05, 0.0]
                    b_rot = [0.0, 0.0, -1.08]
                    if v_proj:
                        if lodged:
                            _kf_tr(v_proj, frame, loc=(b_pos[0] - 0.18, -0.08, 1.72), rot=(math.pi / 2.0, 0.08, 0.25), scale=(0.95, 0.95, 0.95))
                        else:
                            _kf_tr(v_proj, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    if door_key:
                        if f >= 112.0:
                            kt = clamp01((f - 112.0) / 36.0)
                            _kf_tr(door_key, frame, loc=(lerp(1.02, 0.12, kt), lerp(-0.08, -0.26, kt), lerp(1.66, 0.08, ease_in_cubic(kt)) + math.sin(kt * math.pi) * 0.55), rot=(kt * 6.5, kt * 4.2, 0.4), scale=(1.35, 1.35, 1.35))
                        else:
                            _kf_tr(door_key, frame, loc=(0, 0, -6.0), scale=(0.001, 0.001, 0.001))
                    b_torso_rot = [-0.22 * p4_a, 0.0, 0.14 * p4_a]
                    b_head_rot = [-0.26 * p4_a, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.75, -0.65, 0.25], [-1.75, 0.65, -0.25]
                    wound_origin = (b_pos[0] - 0.16, -0.02, 1.72)
                    splash_strength = 1.15
                    cam_pos = (lerp(-0.35, 0.40, p4_a), lerp(-4.35, -3.95, p4_a), lerp(1.48, 1.66, p4_a))
                    cam_look = (0.58, 0.04, 1.56)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Close 3/4 shot of vinyl LP LODGED in Bessie's crimson Chelsea Smile while she clutches her face!
                    s_pos = [-0.36, 0.14, 0.0]
                    weapon_scale = (0.001, 0.001, 0.001)
                    if v_proj:
                        _kf_tr(v_proj, frame, loc=(1.12, -0.08, 1.72), rot=(math.pi / 2.0, 0.08, 0.35), scale=(0.95, 0.95, 0.95))
                    if chelsea:
                        _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0))
                    if door_key:
                        _kf_tr(door_key, frame, loc=(0.12, -0.26, 0.08), rot=(0.15, 0.0, 0.55), scale=(1.35, 1.35, 1.35))
                    b_pos = [1.26, 0.06, 0.0]
                    b_rot = [0.0, 0.0, -0.76]
                    b_torso_rot = [-0.18, 0.12 * p4_b, 0.0]
                    b_arm_l, b_arm_r = [-1.85, 0.45, 0.35], [-1.85, -0.45, -0.35]
                    wound_origin = (1.26, 0.02, 1.72)
                    splash_strength = 1.12
                    cam_pos = (lerp(1.55, 1.25, p4_b), lerp(-3.65, -3.35, p4_b), lerp(1.68, 1.56, p4_b))
                    cam_look = (0.98, 0.08, 1.58)
                    fov = 42.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: Sonny folds/tucks Bessie into a tight human BOWLING BALL (vinyl still lodged in mouth)!
                weapon_scale = (0.001, 0.001, 0.001)
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.12 * math.sin(f * 0.6), 0.0, f * 1.2))
                s_pos = [lerp(-0.28, 0.25, p5a), 0.14, 0.0]
                s_torso_rot = [0.32, 0.0, -0.25]
                s_arm_r, s_arm_l = [-1.35, 0.20, 0.0], [-1.35, -0.20, 0.0]
                b_pos = [lerp(1.26, 0.92, p5a), 0.14, lerp(0.0, 0.18, p5a)]
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(b_pos[0] - 0.12, 0.02, lerp(1.68, 1.08, p5a)), rot=(math.pi / 2.0 + 0.5 * p5a, 0.15, 0.3), scale=(0.92, 0.92, 0.92))
                b_pelvis_z = lerp(0.80, 0.46, p5a)
                b_pelvis_scale = (1.0 + 0.18 * p5a, 1.0 + 0.18 * p5a, 1.0 - 0.18 * p5a)
                b_torso_rot = [0.95 * p5a, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.45 * p5a, 0, 0], [-1.45 * p5a, 0, 0]
                b_knee_l, b_knee_r = [2.05 * p5a, 0, 0], [2.05 * p5a, 0, 0]
                b_arm_l, b_arm_r = [-0.65, 0.55, 0.35], [-0.65, -0.55, -0.35]
                wound_origin = (b_pos[0], 0.14, 1.12)
                splash_strength = 0.95
                cam_pos = (lerp(-1.55, -1.15, p5a), lerp(-3.25, -2.85, p5a), lerp(1.24, 1.44, p5a))
                cam_look = (0.95, 0.14, 1.18)
                fov = 42.0
                roll = 0.10
            elif f < 260.0:
                # BEAT 3: BOWLING WIND-UP & STRIKE HURL across the checkerboard straight at the teal Art Deco glass doors!
                weapon_scale = (0.001, 0.001, 0.001)
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.14 * math.sin(f * 0.5), 0.0, f * 0.9))
                s_pos = [lerp(-0.18, 0.42, p5b), 0.14, 0.0]
                s_torso_rot = [0.42, 0.0, lerp(0.45, -0.55, p5b)]
                s_arm_r, s_arm_l = [-1.65, 0.35, 0.0], [-1.55, -0.25, 0.0]
                b_pos = [lerp(0.85, 1.56, p5b), lerp(0.14, 1.52, p5b), 0.44 + math.sin(p5b * math.pi) * 0.24]
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(b_pos[0], b_pos[1] - 0.16, b_pos[2] + 0.35), rot=(p5b * math.tau * 1.5, 0.3, 0.2), scale=(0.90, 0.90, 0.90))
                b_pelvis_z = 0.46
                b_rot = [p5b * math.tau * 1.5, 0.35, -0.55]
                b_torso_rot = [0.95, 0.0, 0.0]
                b_hip_l, b_hip_r = [-1.45, 0, 0], [-1.45, 0, 0]
                b_knee_l, b_knee_r = [2.05, 0, 0], [2.05, 0, 0]
                wound_origin = (b_pos[0], b_pos[1], 0.72)
                splash_strength = 1.05
                cam_pos = (lerp(-0.30, 0.32, p5b), lerp(-4.15, -3.65, p5b), lerp(2.75, 2.35, p5b))
                cam_look = (1.42, 0.88, 1.12)
                fov = 44.0
                roll = -0.12
            elif f < 292.0:
                # BEAT 4 CLIMAX: FULL GLASS DOOR SHATTER! Doors blast wide open, teal glass panes explode, Bessie crashes GROUNDED IN FRONT OF BOOTH with vinyl still lodged in her Chelsea smile!
                weapon_scale = (0.001, 0.001, 0.001)
                s_pos = [-2.65, 0.14, 0.0]
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(1.0, 1.0, 1.0))
                door_open = ease_out_cubic(p5c)
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, lerp(0.0, 1.48, door_open)))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, lerp(0.0, -1.48, door_open)))
                jolt = math.exp(-max(0.0, f - 266.0) * 0.22) if f >= 266.0 else 0.0
                if dj_booth:
                    _kf_tr(dj_booth, frame, loc=(2.35 + 0.12 * jolt, 1.65 + 0.10 * jolt, 0.0), rot=(0.06, 0.09 + 0.08 * jolt, -0.28))
                if wobble_vinyl:
                    _kf_tr(wobble_vinyl, frame, rot=(0.24 * math.sin(f * 0.55), 0.12 * math.cos(f * 0.4), f * 0.65))
                if headphones:
                    _kf_tr(headphones, frame, rot=(0.35, 0.58, 0.22))

                reb_t = ease_out_cubic(p5c)
                bounce = math.sin(reb_t * math.pi) * 0.28
                b_pos = [lerp(1.56, 1.72, reb_t), lerp(1.52, 0.36, reb_t), 0.28 + bounce]
                b_pelvis_z = 0.72
                b_rot = [0.30, -1.42, 0.28]
                b_torso_rot = [0.16, 0.0, 0.0]
                b_head_rot = [0.22, 0.38, -0.22]
                b_arm_l, b_fore_l = [-0.65, -0.78, 0.35], [-0.35, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.55, 0.78, -0.35], [-0.35, 0.0, 0.0]
                b_hip_l, b_hip_r = [-0.32, 0.22, 0.15], [0.18, -0.24, -0.15]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.42, 0, 0]
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(b_pos[0] - 0.78, b_pos[1] - 0.12, b_pos[2] + 0.24), rot=(0.42, 0.25, 0.55), scale=(0.95, 0.95, 0.95))
                wound_origin = (b_pos[0], b_pos[1], 0.72)
                splash_strength = 1.05
                cam_pos = (lerp(1.05, 0.78, p5c), lerp(-3.15, -2.75, p5c), lerp(1.62, 1.44, p5c))
                cam_look = (1.58, 0.45, 0.86)
                fov = 42.0
                roll = -0.10
            else:
                # SHOT 6 FINALE: GROUNDED limp X-eyed Bessie IN FRONT OF shattered swinging Art Deco doors & tilted DJ booth, vinyl LP LODGED in crimson Chelsea Smile, crooked headphones, wobbling turntable vinyl & Sonny flipping brass door key!
                weapon_scale = (0.001, 0.001, 0.001)
                if chelsea:
                    _kf_tr(chelsea, frame, scale=(1.0, 1.0, 1.0))
                if glass_wreck:
                    _kf_tr(glass_wreck, frame, scale=(1.0, 1.0, 1.0))
                d_sway = math.sin(f * 0.14) * 0.12
                if glass_dl:
                    _kf_tr(glass_dl, frame, rot=(0.0, 0.0, 1.48 + d_sway))
                if glass_dr:
                    _kf_tr(glass_dr, frame, rot=(0.0, 0.0, -1.48 - d_sway))
                if dj_booth:
                    _kf_tr(dj_booth, frame, loc=(2.38, 1.68, 0.0), rot=(0.05, 0.08, -0.28))
                if wobble_vinyl:
                    slow = max(0.0, 1.0 - (f - 292.0) / 88.0)
                    w_ang = (f - 292.0) * 0.48 * (0.35 + 0.65 * slow)
                    _kf_tr(wobble_vinyl, frame, rot=(0.24 * math.sin(f * 0.35) * (0.25 + 0.75 * slow), 0.14 * math.cos(f * 0.28) * slow, w_ang))
                if headphones:
                    _kf_tr(headphones, frame, rot=(0.38, 0.62, 0.24))

                b_pos = [1.82, 0.38, 0.26]
                b_pelvis_z = 0.72
                # Rolled 3/4 onto her back so bold X-eyes, crimson Chelsea Smile & lodged 12" black vinyl LP face 100% TOWARD CAMERA!
                b_rot = [0.88, -1.32, -0.35]
                b_torso_rot = [-0.10, 0.0, 0.0]
                b_head_rot = [-0.24, -0.38, -0.35]
                b_arm_l, b_fore_l = [-0.65, -0.82, 0.35], [-0.35, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.55, 0.82, -0.35], [-0.35, 0.0, 0.0]
                b_hip_l, b_hip_r = [-0.32, 0.22, 0.15], [0.18, -0.24, -0.15]
                b_knee_l, b_knee_r = [0.58, 0, 0], [0.42, 0, 0]
                if v_proj:
                    _kf_tr(v_proj, frame, loc=(0.88, 0.16, 0.34), rot=(0.55, 0.32, 0.45), scale=(0.95, 0.95, 0.95))
                if door_key:
                    if f < 336.0:
                        _kf_tr(door_key, frame, loc=(-0.74, -0.02, 1.06), rot=(0.3, 0.2, 0.5), scale=(1.40, 1.40, 1.40))
                    else:
                        ft = ((f - 336.0) / 36.0)
                        arc = math.sin(min(1.0, ft) * math.pi) * 0.42
                        _kf_tr(door_key, frame, loc=(-0.74, -0.02, 1.08 + arc), rot=(ft * math.tau * 2.5, 0.25, 0.5), scale=(1.45, 1.45, 1.45))
                pool_origin = (1.36, 0.28)

        # =================================================================
        # 6. HARRY: CHOP SHOP CHOP (NOVEL.md:1143-1155, GDD.md:299 — Tow-Hook -> Winch Spin in 5 Steel Coils -> Slice Lines -> 4 Deli-Meat Discs -> Head Slides Off!)
        # =================================================================
        elif boss_id == "harry":
            winch = props.get("winch")
            winch_coils = props.get("winch_coils")
            cap = boss["extra"].get("cap")
            cap_floor = boss["extra"].get("cap_floor")
            hook_wound = boss["extra"].get("hook_wound")
            slice_lines = boss["extra"].get("slice_lines")
            slice_discs = boss["extra"].get("slice_discs", [])
            puff_origin = (1.28, 0.05, 1.55)
            puff_strength = 0.0 if (f < 196.0 or f >= 278.0) else 0.72

            if f < 266.0:
                for sd in slice_discs:
                    _kf_tr(sd, frame, loc=(1.35, 0.10, -6.0), scale=(0.001, 0.001, 0.001))
            if f < 236.0 and slice_lines:
                _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and cap_floor:
                _kf_tr(cap_floor, frame, scale=(0.001, 0.001, 0.001))

            if f < 196.0:
                if winch_coils:
                    _kf_tr(winch_coils, frame, scale=(0.001, 0.001, 0.001))
                if f < 152.0:
                    # 4A: UNOBSTRUCTED FRONT-3/4 ANGLE — Heavy dark-steel forged tow hook drives squarely into Harry's chest!
                    if winch:
                        _kf_tr(winch, frame, loc=(1.28, -0.10, 4.95), rot=(0.0, 0.0, 0.0))
                    s_pos = [lerp(-0.44, -0.26, p4_a), 0.14, 0.0]
                    s_torso_rot = [0.12, 0.0, -0.20]
                    s_arm_r, s_fore_r = [-2.06, 0.12 * p4_a, 0.0], [-0.06, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.85, 0.42, 0.20], [-1.20, 0.0, 0.0]
                    b_pos = [lerp(1.16, 1.30, p4_a), 0.02, 0.0]
                    # Angle Harry slightly open toward camera so chest contact & hook never hide behind his arm!
                    b_rot = [0.0, 0.0, -0.82]
                    b_torso_rot = [-0.24 * p4_a, 0.0, 0.14 * p4_a]
                    b_arm_l, b_arm_r = [-1.55, -0.92, 0.55], [-1.55, 0.92, -0.55]
                    if hook_wound:
                        _kf_tr(hook_wound, frame, scale=(1.0, 1.0, 1.0))
                    if cap:
                        _kf_tr(cap, frame, loc=(0, 0.02, 0.30), rot=(0, 0, 0), scale=(1.0, 1.0, 1.0))
                    wound_origin = (b_pos[0] - 0.22, -0.14, 1.48)
                    splash_strength = 1.12
                    cam_pos = (lerp(-0.18, 0.48, p4_a), lerp(-4.35, -3.95, p4_a), lerp(1.42, 1.62, p4_a))
                    cam_look = (0.64, 0.0, 1.54)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny yanks tow hook & latches Harry onto descending gantry winch!
                    s_pos = [lerp(-0.26, -0.62, p4_b), 0.14, 0.0]
                    s_torso_rot = [-0.22 * p4_b, 0.0, 0.26]
                    s_arm_r, s_fore_r = [-1.92, -0.18 * p4_b, 0.0], [-0.28, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.75, -0.25, 0.25], [-0.45, 0.0, 0.0]
                    if winch:
                        _kf_tr(winch, frame, loc=(1.28, -0.10, lerp(4.95, 3.85, p4_b)), rot=(0.0, 0.0, 0.0))
                    b_pos = [1.28, 0.02, 0.12 * p4_b]
                    b_rot = [0.0, 0.0, -0.72]
                    b_torso_rot = [0.18 * p4_b, 0.0, -0.14]
                    b_arm_l, b_arm_r = [-1.75, -0.88, 0.45], [-1.75, 0.88, -0.45]
                    if hook_wound:
                        _kf_tr(hook_wound, frame, scale=(1.1, 1.1, 1.1))
                    wound_origin = (1.18, -0.10, 1.54)
                    splash_strength = 1.14
                    cam_pos = (lerp(1.52, 1.18, p4_b), lerp(-3.95, -3.65, p4_b), lerp(1.62, 1.48, p4_b))
                    cam_look = (0.72, 0.02, 1.58)
                    fov = 42.0
                    roll = 0.09
            elif f < 230.0:
                # BEAT 2: WINCH SPINS HARRY VIOLENTLY while 5 STEEL CABLE COILS cinch tight around his body!
                s_pos = [-0.62, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.95, 0, 0], [-1.85, -0.25, 0.25]
                weapon_scale = (0.001, 0.001, 0.001)
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.06, 3.88), rot=(0.0, 0.0, p5a * math.tau * 2.0))
                if winch_coils:
                    c_sc = lerp(1.24, 0.86, p5a)
                    _kf_tr(winch_coils, frame, loc=(1.28, 0.02, 1.02), rot=(0.0, 0.0, -p5a * math.tau * 2.0), scale=(c_sc, c_sc, 1.0))
                if cap:
                    cap_t = ease_out_cubic(p5a)
                    _kf_tr(cap, frame, loc=(0.55 * cap_t, -0.35 * cap_t, 0.30 - 1.75 * cap_t), rot=(cap_t * 3.5, cap_t * 2.4, 0.0))
                b_pos = [1.28, 0.02, 0.16]
                b_rot = [0.06, 0.0, -0.72 + p5a * math.tau * 2.5]
                b_pelvis_scale = (lerp(1.0, 0.86, p5a), lerp(1.0, 0.86, p5a), lerp(1.0, 1.10, p5a))
                b_arm_l, b_arm_r = [-0.45, 0.35, 0.25], [-0.45, -0.35, -0.25]
                wound_origin = (1.28, -0.06, 1.44)
                splash_strength = 1.08
                cam_pos = (lerp(-1.55, -1.18, p5a), lerp(-3.35, -2.95, p5a), lerp(1.24, 1.48, p5a))
                cam_look = (0.98, 0.02, 1.48)
                fov = 44.0
                roll = 0.09
            elif f < 260.0:
                # BEAT 3: WHIP-YANK & DELAYED SPLIT! White-gold horizontal SLICE LINES flash across Harry's torso (eyes bulging)!
                s_pos = [-0.85, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if winch:
                    _kf_tr(winch, frame, loc=(1.28, -0.06, 4.18), rot=(0.0, 0.0, 0.0))
                if winch_coils:
                    _kf_tr(winch_coils, frame, scale=(0.001, 0.001, 0.001))
                if cap:
                    _kf_tr(cap, frame, scale=(0.001, 0.001, 0.001))
                if cap_floor:
                    _kf_tr(cap_floor, frame, loc=(2.05, -0.18, 0.10), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))
                if slice_lines:
                    sl_on = 236.0 <= f <= 252.0
                    _kf_tr(slice_lines, frame, loc=(1.28, -0.32, 1.06), scale=(1.15, 1.0, 1.15) if sl_on else (0.001, 0.001, 0.001))
                # Suspense freeze with subtle trembling before discs slide apart!
                jit = math.sin(f * 2.2) * 0.018
                b_pos = [1.28 + jit, 0.02, 0.0]
                b_rot = [0.0, 0.0, -0.45]
                b_arm_l, b_arm_r = [-1.45, -0.65, 0.25], [-1.45, 0.65, -0.25]
                wound_origin = (1.28, -0.04, 1.24)
                splash_strength = 1.05
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.15, -3.55, p5b), lerp(2.15, 1.72, p5b))
                cam_look = (1.26, 0.02, 1.32)
                fov = 42.0
                roll = -0.10
            elif f < 292.0:
                # BEAT 4 CLIMAX: DELI-MEAT / POKER-CHIP COLLAPSE! Intact Harry vanishes & 4 cross-section meat/spine DISCS slide & tumble onto garage floor!
                s_pos = [-2.65, 0.14, 0.0]
                weapon_scale = (0.001, 0.001, 0.001)
                if slice_lines:
                    _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
                if winch_coils:
                    _kf_tr(winch_coils, frame, scale=(0.001, 0.001, 0.001))
                if winch:
                    _kf_tr(winch, frame, loc=(1.32, -0.10, 4.25), rot=(0.0, math.sin(f * 0.18) * 0.12, 0.0))
                if cap_floor:
                    _kf_tr(cap_floor, frame, loc=(2.12, -0.16, 0.10), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))

                # Hide intact Harry cleanly below stage floor!
                b_pos = [1.28, 0.02, -8.0]
                fall_t = ease_in_cubic(clamp01((f - 266.0) / 14.0))
                sq = math.exp(-max(0.0, f - 280.0) * 0.26) if f >= 280.0 else 0.0
                # Discs 0, 1, 2, 3 cascade downward into a staggered meat-stack!
                disc_starts = [(1.28, 0.02, 0.42), (1.28, 0.02, 0.82), (1.28, 0.02, 1.24), (1.28, 0.02, 1.66)]
                disc_ends   = [(1.46, 0.18, 0.02), (1.36, 0.12, 0.23), (1.52, 0.22, 0.46), (1.44, 0.16, 0.70)]
                disc_rots   = [(0.0, 0.0, -0.20), (0.04, -0.05, 0.18), (-0.03, 0.06, -0.35), (0.06, 0.08, -0.32)]
                for di, sd in enumerate(slice_discs):
                    st, en, dr = disc_starts[di], disc_ends[di], disc_rots[di]
                    dt_d = ease_in_cubic(clamp01((f - (266.0 + di * 2.0)) / 12.0))
                    # Slight horizontal stagger as they slice apart!
                    _kf_tr(
                        sd, frame,
                        loc=(lerp(st[0], en[0], dt_d), lerp(st[1], en[1], dt_d), lerp(st[2], en[2], dt_d)),
                        rot=(dr[0] * dt_d, dr[1] * dt_d, dr[2]),
                        scale=(1.0 + 0.14 * sq, 1.0 + 0.14 * sq, 1.0 - 0.14 * sq),
                    )
                wound_origin = (1.42, 0.14, lerp(1.24, 0.56, fall_t))
                splash_strength = 1.05
                cam_pos = (lerp(0.88, 0.58, p5c), lerp(-3.65, -3.05, p5c), lerp(1.52, 1.24, p5c))
                cam_look = (1.42, 0.16, 0.68)
                fov = 42.0
                roll = -0.09
            else:
                # SHOT 6 FINALE: Staggered stack of deli-meat/spine discs + X-eyed bulldog HEAD DISC slides slowly off top & PLOPS onto garage floor!
                weapon_scale = (0.001, 0.001, 0.001)
                b_pos = [1.28, 0.02, -8.0]
                if slice_lines:
                    _kf_tr(slice_lines, frame, scale=(0.001, 0.001, 0.001))
                if winch_coils:
                    _kf_tr(winch_coils, frame, scale=(0.001, 0.001, 0.001))
                if winch:
                    # Empty winch chain & hook gently swing overhead through fr=195!
                    _kf_tr(winch, frame, loc=(1.32, -0.10, 4.25), rot=(0.0, math.sin(f * 0.12) * 0.10, 0.0))
                if cap_floor:
                    _kf_tr(cap_floor, frame, loc=(2.18, -0.14, 0.10), rot=(2.85, 0.25, 0.40), scale=(1.0, 1.0, 1.0))

                # Bottom 3 meat/spine discs sit solidly stacked on garage floor (z=0.02..0.70, raised slightly on a low puddle plinth feel)
                base_specs = [
                    ((1.48, 0.22, 0.02), (0.0, 0.0, -0.20)),
                    ((1.36, 0.16, 0.23), (0.04, -0.05, 0.18)),
                    ((1.54, 0.24, 0.46), (-0.03, 0.06, -0.35)),
                ]
                for di in range(min(3, len(slice_discs))):
                    _kf_tr(slice_discs[di], frame, loc=base_specs[di][0], rot=base_specs[di][1], scale=(1.05, 1.05, 1.05))
                # BUTTON GAG: Disc3_Head (X-eyed bulldog head, scar, gold teeth, tongue) tilts & slides off top (sf=308..348) -> plops & bounces on floor!
                if len(slice_discs) >= 4:
                    hd = slice_discs[3]
                    if f < 308.0:
                        _kf_tr(hd, frame, loc=(1.48, 0.18, 0.72), rot=(0.06, 0.08, -0.32), scale=(1.12, 1.12, 1.12))
                    elif f < 342.0:
                        st = ease_in_cubic((f - 308.0) / 34.0)
                        _kf_tr(
                            hd, frame,
                            loc=(lerp(1.48, 0.86, st), lerp(0.18, -0.06, st), lerp(0.72, 0.16, st * st)),
                            rot=(lerp(0.06, 0.28, st), lerp(0.08, -0.68, st), -0.32 + st * 0.25),
                            scale=(1.12, 1.12, 1.12),
                        )
                    else:
                        dt = f - 342.0
                        sq = math.exp(-dt * 0.26)
                        bnc = abs(math.sin(dt * 0.42)) * 0.14 * math.exp(-dt * 0.08)
                        _kf_tr(
                            hd, frame,
                            loc=(0.86 - min(0.14, dt * 0.005), -0.06, 0.16 + bnc),
                            rot=(0.24, -0.45 + 0.14 * sq, -0.08),
                            scale=(1.12 * (1.0 + 0.18 * sq), 1.12 * (1.0 + 0.18 * sq), 1.12 * (1.0 - 0.18 * sq)),
                        )
                pool_origin = (1.36, 0.14)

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

            # Smoke wisps strictly ABOVE Ivy's crown (gentle post-electrocution curl in Shot 6!)
            if f < 200.0:
                puff_origin = (1.28, 0.14, 2.28)
                puff_strength = 0.0
            elif f < 292.0:
                puff_origin = (1.28, 0.14, 2.22)
                puff_strength = 1.05
            else:
                puff_origin = (1.26, 0.44, 1.48)
                puff_strength = 0.48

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
                    # 4A: Sonny jams bronze Tiffany lamp into Ivy's beak & smashes purple-wisteria shade onto her head (pearls scatter)!
                    s_pos = [lerp(-0.48, -0.32, p4_a), 0.14, 0.0]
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
                    cam_pos = (lerp(-0.30, 0.42, p4_a), lerp(-4.45, -4.05, p4_a), lerp(1.56, 1.82, p4_a))
                    cam_look = (0.68, -0.02, 1.66)
                    fov = lerp(46.0, 42.0, p4_a)
                    roll = lerp(-0.07, -0.12, p4_a)
                else:
                    # 4B: Sonny plugs the lamp cord into the wharf-post outlet box!
                    s_pos = [lerp(-0.32, -0.62, p4_b), 0.14, 0.0]
                    s_torso_rot = [0.22, 0.0, 0.22]
                    s_arm_r, s_fore_r = [-1.45, 0.25, 0.0], [-0.45, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.35, -0.20, 0.35], [-0.65, 0.0, 0.0]
                    weapon_scale = (0.001, 0.001, 0.001)
                    if power_cord:
                        _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                    if smashed_shade:
                        _kf_tr(smashed_shade, frame, loc=(1.16, -0.02, 1.98), rot=(0.45, 0.24, 0.35 + p4_b * 0.4), scale=(1.12, 1.12, 1.12))
                    b_pos = [1.16, -0.02, 0.0]
                    b_rot = [0.0, 0.0, lerp(-1.38, -0.68, p4_b)]
                    b_torso_rot = [-0.20, 0.12 * math.sin(f * 0.8), 0.0]
                    b_arm_l, b_arm_r = [-2.15, -0.85, 0.35], [-2.15, 0.85, -0.35]
                    wound_origin = (1.16, -0.02, 1.84)
                    gore_e = 380.0
                    cam_pos = (lerp(1.55, 1.20, p4_b), lerp(-3.95, -3.65, p4_b), lerp(1.74, 1.62, p4_b))
                    cam_look = (0.88, -0.02, 1.68)
                    fov = 42.0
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

                if f < 272.0:
                    # Stiff teeter + knee buckle
                    tt = clamp01((f - 260.0) / 12.0)
                    b_pos = [lerp(1.22, 1.48, tt), lerp(0.05, 0.30, tt), lerp(0.0, 0.35, tt)]
                    b_rot = [0.08 * tt, lerp(0.0, -0.45, tt), lerp(-0.55, 0.0, tt)]
                    b_knee_l, b_knee_r = [0.65 * tt, 0, 0], [0.65 * tt, 0, 0]
                elif f < 284.0:
                    # Crash down SOLIDLY ONTO wide 1.92m IMPORTS crate lid (top z=0.74 -> body center z=0.88)!
                    ft = ease_in_cubic((f - 272.0) / 12.0)
                    b_pos = [lerp(1.48, 1.88, ft), lerp(0.30, 0.50, ft), lerp(0.35, 0.88, ft)]
                    b_rot = [lerp(0.08, 0.24, ft), lerp(-0.45, -1.48, ft), lerp(0.0, 0.14, ft)]
                else:
                    # Heavy landing squash & bounce + crate jolt!
                    bt = clamp01((f - 284.0) / 8.0)
                    sq = math.exp(-(f - 284.0) * 0.32)
                    bnc = math.sin(bt * math.pi) * 0.10
                    b_pos = [1.88, 0.50, 0.88 + bnc]
                    b_rot = [0.24, -1.48, 0.14]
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
                # SHOT 6 FINALE: Charred X-eyed Ivy solidly grounded atop 1.92m IMPORTS crate lid, face 3/4 to camera, pearls scattered, purple Tiffany shade flickers twice & POPS OUT!
                weapon_scale = (0.001, 0.001, 0.001)
                if power_cord:
                    _kf_tr(power_cord, frame, loc=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                if hero_crate:
                    _kf_tr(hero_crate, frame, loc=(1.42, 0.52, 0.0), rot=(0.0, 0.0, -0.05), scale=(1.0, 1.0, 1.0))
                if dropped_pearls:
                    _kf_tr(dropped_pearls, frame, scale=(1.0, 1.0, 1.0))
                b_pos = [1.88, 0.50, 0.88]
                b_rot = [0.24, -1.48, 0.14]
                b_head_rot = [0.18, 0.38, -0.24]
                b_arm_l, b_arm_r = [-0.55, -0.65, 0.25], [-0.55, 0.65, -0.25]
                if smashed_shade:
                    # Slight final settle rock cleanly BESIDE Ivy's X-eyed owl face on the crate lid (ZERO cheek clip!)
                    rock = math.sin((f - 292.0) * 0.24) * 0.08 * math.exp(-(f - 292.0) * 0.04)
                    _kf_tr(smashed_shade, frame, loc=(0.56, 0.16, 0.78), rot=(1.72 + rock, -0.45, 0.4), scale=(1.12, 1.12, 1.12))
                # BUTTON GAG: Tiffany bulb flickers twice (sf=312..354) and POPS OUT dead!
                if shade_mat:
                    if f < 312.0:
                        em = 2.4
                    elif f < 322.0:
                        em = 0.35
                    elif f < 334.0:
                        em = 2.3
                    elif f < 342.0:
                        em = 0.25
                    elif f < 350.0:
                        em = 2.8  # Final surge pop!
                    else:
                        em = 0.08  # Dead glass!
                    _kf_emission_strength(shade_mat, frame, em)
                if outlet_spark:
                    pop_on = 346.0 <= f <= 354.0
                    _kf_tr(outlet_spark, frame, scale=(1.35, 1.35, 1.35) if pop_on else (0.001, 0.001, 0.001))
                pool_origin = (1.42, 0.38)

        # =================================================================
        # 8. KEWPIE: PERFECT 300 (NOVEL.md:1428-1458 — Launcher -> Squash Impact -> 2.12x Over-Inflation -> KABOOM Pop + Rupture Cavity -> Grounded Sprawl + 7th Pin "STRIKE!" Topple!)
        # =================================================================
        else:
            bball = sonny.get("weapon_proj")
            belly = boss["extra"].get("belly")
            rupture_cavity = boss["extra"].get("rupture_cavity")
            pins = props.get("pins", [])
            last_pin = props.get("last_pin")
            puff_origin = (1.45, 0.20, 1.34)

            if f < 266.0 and rupture_cavity:
                _kf_tr(rupture_cavity, frame, scale=(0.001, 0.001, 0.001))
            if f < 292.0 and last_pin:
                _kf_tr(last_pin, frame, loc=(0.44, 0.14, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))

            if f < 196.0:
                recoil = math.exp(-max(0.0, f - 106.0) * 0.14) * 0.32
                if f < 152.0:
                    # 4A: Launcher blasts spiked bowling ball into mouth/belly with 1-frame squash impact & drawn comic starburst!
                    s_pos = [-1.18 - recoil, 0.14, 0.0]
                    s_torso_rot = [0.06 - 0.16 * recoil, 0.0, 0.0]
                    s_arm_r, s_fore_r = [-1.78 - recoil * 0.20, 0.0, 0.0], [-0.08, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-1.72 - recoil * 0.20, -0.34, 0.32], [-0.20, 0.0, 0.0]
                    ball_t = min(1.0, (f - 106.0) / 14.0)
                    if bball:
                        _kf_tr(
                            bball, frame,
                            loc=(lerp(-0.18, 1.12, ball_t), -0.02, 1.24),
                            rot=(ball_t * 6.0, 0.0, 0.0),
                            scale=(1.18, 1.18, 1.18) if ball_t < 0.96 else (0.001, 0.001, 0.001),
                        )
                    # Hold 1 dramatic squash frame around ball contact (sf=118..122) then swell!
                    if 118.0 <= f <= 122.0:
                        swell_x, swell_y, swell_z = 0.84, 1.32, 1.18
                    else:
                        sw = lerp(1.0, 1.44, ease_out_cubic(max(0.0, (f - 122.0) / 30.0)))
                        swell_x, swell_y, swell_z = sw, sw * 1.08, 0.96 + (sw - 1.0) * 0.38
                    if belly:
                        _kf_tr(belly, frame, scale=(swell_x, swell_y, swell_z))
                    b_pos = [lerp(1.18, 1.34, p4_a), 0.0, 0.0]
                    b_torso_rot = [-0.20 * p4_a, 0.0, 0.0]
                    b_arm_l, b_arm_r = [-1.35, -0.75, 0.35], [-1.35, 0.75, -0.35]
                    wound_origin = (b_pos[0] - 0.30, 0.0, 1.24)
                    splash_strength = 0.95
                    puff_strength = 0.85
                    cam_pos = (lerp(-0.35, 0.38, p4_a), lerp(-4.45, -4.05, p4_a), lerp(1.42, 1.62, p4_a))
                    cam_look = (0.48, 0.0, 1.44)
                    fov = lerp(46.0, 42.0, p4_a)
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
                # BEAT 2: Rapid-fire Balls #2 & #3 — belly inflates to 1.82x, arms/legs splay wide outward helplessly!
                recoil = math.exp(-max(0.0, f - 202.0) * 0.18) * 0.28
                s_pos = [-1.22 - recoil, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.45, 0.0, 0.0], [-1.38, -0.38, 0.35]
                swell = lerp(1.62, 1.84, p5a)
                if belly:
                    _kf_tr(belly, frame, scale=(swell, swell * 1.12, 1.22))
                b_pos = [1.38, 0.02, 0.08 * p5a]
                b_torso_rot = [-0.22, 0.0, 0.0]
                b_arm_l, b_arm_r = [-1.45, -1.05, 0.45], [-1.45, 1.05, -0.45]
                b_hip_l, b_hip_r = [-0.22, 0.32, 0.25], [-0.22, -0.32, -0.25]
                wound_origin = (1.18, 0.0, 1.24)
                splash_strength = 0.90
                puff_strength = 1.10
                cam_pos = (lerp(-1.85, -1.45, p5a), lerp(-3.15, -2.85, p5a), lerp(1.28, 1.44, p5a))
                cam_look = (0.95, 0.02, 1.44)
                fov = 44.0
                roll = 0.09
            elif f < 260.0:
                # BEAT 3: EXTREME BALLOON OVER-INFLATION (2.14x!) wobbling violently before the KABOOM POP!
                s_pos = [-1.35, 0.14, 0.0]
                s_arm_r, s_arm_l = [-1.40, 0.0, 0.0], [-1.35, -0.35, 0.35]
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
                cam_pos = (lerp(-0.25, 0.28, p5b), lerp(-4.45, -3.95, p5b), lerp(2.85, 2.48, p5b))
                cam_look = (1.35, 0.12, 1.42)
                fov = 46.0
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
                # SHOT 6 FINALE: Readable grounded limp X-eyed Kewpie sprawl on low boiler grate, blown cavity + shredded mustard shirt, rolling pins + 7th "STRIKE!" pin wobbles & topples!
                if belly:
                    _kf_tr(belly, frame, scale=(0.56, 0.44, 0.58))
                if rupture_cavity:
                    _kf_tr(rupture_cavity, frame, scale=(1.0, 1.0, 1.0))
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
                # BUTTON GAG: Standalone 7th pin wobbles dramatically left-right (sf=304..346) then TOPPLES OVER flat ("STRIKE!")!
                if last_pin:
                    if f < 304.0:
                        _kf_tr(last_pin, frame, loc=(0.44, 0.14, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0))
                    elif f < 346.0:
                        wt = (f - 304.0) / 42.0
                        wob_p = math.sin(wt * math.pi * 5.0) * (0.14 + 0.24 * wt)
                        _kf_tr(last_pin, frame, loc=(0.44, 0.14, 0.0), rot=(0.0, wob_p, 0.0), scale=(1.0, 1.0, 1.0))
                    else:
                        ft = ease_in_cubic(clamp01((f - 346.0) / 14.0))
                        bnc = math.sin(clamp01((f - 360.0) / 10.0) * math.pi) * 0.12 if f >= 360.0 else 0.0
                        _kf_tr(last_pin, frame, loc=(0.44 + 0.18 * ft, 0.14, 0.06 * ft + bnc * 0.4), rot=(0.0, lerp(0.32, 1.54 - bnc, ft), 0.15 * ft), scale=(1.0, 1.0, 1.0))
                puff_origin = (1.58, 0.48, 0.62)
                puff_strength = 0.62

                b_pos = [1.82, 0.64, 0.22]
                b_rot = [0.28, -1.42, 0.26]
                b_head_rot = [0.18, 0.36, -0.22]
                b_arm_l, b_fore_l = [-0.65, -0.88, 0.45], [-0.35, 0.0, 0.0]
                b_arm_r, b_fore_r = [-0.55, 0.88, -0.45], [-0.35, 0.0, 0.0]
                b_hip_l, b_hip_r = [-0.28, 0.35, 0.22], [0.22, -0.35, -0.22]
                pool_origin = (1.46, 0.46)

        # =================================================================
        # SHOT 6 HERO FINALE TABLEAU (sf >= 292):
        # - 8 KILL-SPECIFIC Sonny reactions (NOT the same idle end pose!)
        # - Snarl teeth hidden so Sonny flashes his clean smug hound fang-grin!
        # - Medium two-shot keeps Sonny's head BIG & ALL 8 corpses unmistakably dead & clear of y=59..78% stamp!
        # =================================================================
        if f >= 292.0:
            # (sx, sy, syaw, cam_end, look_end, fov6, roll6)
            s6_marks = {
                "bertie":  (-1.05, 0.34, 0.52, (-0.34, -4.45, 0.96), (0.36, 0.42, 1.08), 38.0, -0.04),
                "charlie": (-1.02, 0.30, 0.58, (-0.18, -4.35, 1.52), (0.44, 0.36, 1.06), 38.0, 0.03),
                "desi":    (-1.06, 0.32, 0.48, (-0.42, -4.35, 1.02), (0.32, 0.32, 0.90), 38.0, -0.05),
                "tippi":   (-1.06, 0.34, 0.54, (-0.28, -4.45, 0.98), (0.32, 0.28, 1.04), 39.0, 0.04),
                "bessie":  (-1.08, 0.28, 0.46, (-0.32, -4.25, 1.04), (0.38, 0.46, 0.88), 38.0, -0.04),
                "harry":   (-1.06, 0.32, 0.52, (-0.38, -4.20, 1.06), (0.32, 0.16, 0.86), 38.0, -0.05),
                "ivy":     (-1.05, 0.34, 0.54, (-0.26, -4.35, 1.14), (0.38, 0.42, 1.02), 38.0, 0.03),
                "kewpie":  (-1.14, 0.28, 0.48, (-0.42, -4.45, 1.06), (0.36, 0.48, 0.90), 39.0, -0.04),
            }
            sx_t, sy_t, syaw_t, c6_end, lk6_end, fov6, rl6 = s6_marks[boss_id]
            s_pos = [lerp(-0.62, sx_t, ease_out_cubic(min(1.0, p6 * 1.8))), sy_t, 0.0]
            s_yaw = syaw_t
            s_pelvis_z = 0.76
            s_hip_l, s_knee_l = [-0.24, 0.0, 0.0], [0.36, 0.0, 0.0]
            s_hip_r, s_knee_r = [0.16, 0.0, 0.0], [0.22, 0.0, 0.0]
            s_torso_rot = [-0.04, 0.06, 0.0]
            s_chest_rot = [0.0, -0.06, 0.0]
            s_head_rot = [-0.05, 0.0, -0.14]

            # --- 8 KILL-SPECIFIC SONNY FINALE REACTIONS ---
            if boss_id == "ivy":
                # No red blood on Ivy: Sonny blows smoke off his raised right gloved fingers!
                s_wipe = 0.0
                blow = math.sin(max(0.0, (f - 310.0) * 0.14)) * 0.14
                s_head_rot = [-0.08, 0.08, -0.18]
                s_arm_r, s_fore_r = [-1.18 + blow, 0.32, 0.22], [-1.32, 0.0, 0.0]
                s_arm_l, s_fore_l = [-0.28, 0.25, -0.22], [-0.85, 0.0, 0.0]
            elif boss_id == "bessie":
                # Sonny wipes cheek quickly (292..328) then tosses & catches the gleaming brass FRONT-DOOR KEY!
                if f < 328.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 36.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                    s_arm_r, s_fore_r = [-0.36, 0.22, 0.0], [-0.55, 0.0, 0.0]
                else:
                    s_wipe = 1.0
                    toss = math.sin(min(1.0, (f - 336.0) / 14.0) * math.pi) * 0.38 if f >= 336.0 else 0.0
                    s_arm_r, s_fore_r = [-0.72 - toss, 0.28, 0.10], [-0.95 + toss * 0.4, 0.0, 0.0]
                    s_arm_l, s_fore_l = [-0.48, 0.40, -0.16], [-0.74, 0.12, 0.0]
                    s_head_rot = [-0.14 - toss * 0.22, 0.0, -0.12]
            elif boss_id == "bertie":
                # Sonny wipes cheek then tosses the broken green bottle neck toward the trash can & relaxes smugly!
                if f < 326.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 34.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                    s_arm_r, s_fore_r = [-0.62, 0.24, 0.0], [-0.55, 0.0, 0.0]
                else:
                    s_wipe = 1.0
                    ft = clamp01((f - 326.0) / 22.0)
                    toss = math.sin(ft * math.pi) * 0.55
                    s_arm_r, s_fore_r = [-0.72 - toss, -0.25 + toss * 0.5, 0.12], [-0.45, 0.0, 0.0]
                    s_arm_l = [lerp(-0.94, -0.42, ft), lerp(0.34, 0.44, ft), lerp(0.24, -0.16, ft)]
                    s_fore_l = [lerp(-1.22, -0.68, ft), lerp(0.28, 0.12, ft), 0.0]
            elif boss_id == "charlie":
                # Sonny holds gleaming cleaver low & gives a smug chef's-nod watching the rattling pot!
                s_arm_r, s_fore_r = [-0.52, 0.32, 0.08], [-0.46, 0.0, 0.0]
                nod = math.sin(max(0.0, f - 332.0) * 0.18) * 0.14
                s_head_rot = [-0.04 + nod, 0.0, -0.18]
                if f < 330.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 38.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                else:
                    s_wipe = 1.0
                    settle = ease_out_cubic(min(1.0, (f - 330.0) / 14.0))
                    s_arm_l = [lerp(-0.94, -0.52, settle), lerp(0.34, 0.42, settle), lerp(0.24, -0.18, settle)]
                    s_fore_l = [lerp(-1.22, -0.78, settle), lerp(0.28, 0.12, settle), 0.0]
            elif boss_id == "tippi":
                # Sonny wipes cheek then cools down glancing toward the ELEVATOR doors!
                s_arm_r, s_fore_r = [-0.26, 0.20, 0.0], [-0.42, 0.0, 0.0]
                gl = ease_out_cubic(clamp01((f - 338.0) / 22.0))
                s_head_rot = [-0.04, 0.0, lerp(-0.14, 0.28, gl)]
                if f < 330.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 38.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                else:
                    s_wipe = 1.0
                    settle = ease_out_cubic(min(1.0, (f - 330.0) / 14.0))
                    s_arm_l = [lerp(-0.94, -0.52, settle), lerp(0.34, 0.42, settle), lerp(0.24, -0.18, settle)]
                    s_fore_l = [lerp(-1.22, -0.78, settle), lerp(0.28, 0.12, settle), 0.0]
            elif boss_id == "harry":
                # Sonny wipes cheek then puts right hand cockily on hip watching Harry's head disc plop!
                if f < 330.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 38.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                    s_arm_r, s_fore_r = [-0.30, 0.20, 0.0], [-0.45, 0.0, 0.0]
                else:
                    s_wipe = 1.0
                    settle = ease_out_cubic(min(1.0, (f - 330.0) / 14.0))
                    s_arm_r, s_fore_r = [-0.22, -0.45 * settle, 0.28 * settle], [-1.25 * settle, 0.0, 0.0]
                    s_arm_l = [lerp(-0.94, -0.52, settle), lerp(0.34, 0.42, settle), lerp(0.24, -0.18, settle)]
                    s_fore_l = [lerp(-1.22, -0.78, settle), lerp(0.28, 0.12, settle), 0.0]
                    s_head_rot = [0.12 * settle, 0.0, -0.22]
            elif boss_id == "kewpie":
                # Sonny slings smoking steel launcher cleanly over right shoulder (UNCROPPED!) & wipes cheek!
                s_arm_r, s_fore_r = [-0.42, 0.48, 0.28], [-0.48, 0.0, 0.0]
                if f < 330.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 38.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                else:
                    s_wipe = 1.0
                    settle = ease_out_cubic(min(1.0, (f - 330.0) / 14.0))
                    s_arm_l = [lerp(-0.94, -0.52, settle), lerp(0.34, 0.42, settle), lerp(0.24, -0.18, settle)]
                    s_fore_l = [lerp(-1.22, -0.78, settle), lerp(0.28, 0.12, settle), 0.0]
            else:
                # Desi: Sonny wipes cheek then casually shakes/flicks his right glove watching the lone feather drift!
                if f < 330.0:
                    s_wipe = 1.0
                    wt = (f - 292.0) / 38.0
                    swp = math.sin(wt * math.pi * 2.0) * 0.30
                    s_arm_l = [-0.94 + swp * 0.12, 0.34, 0.24 + swp * 0.34]
                    s_fore_l = [-1.22, 0.28, -0.10 + swp * 0.34]
                    s_arm_r, s_fore_r = [-0.30, 0.18, 0.0], [-0.40, 0.0, 0.0]
                else:
                    s_wipe = 1.0
                    settle = ease_out_cubic(min(1.0, (f - 330.0) / 14.0))
                    flk = math.sin((f - 330.0) * 0.35) * 0.24 * math.exp(-(f - 330.0) * 0.04)
                    s_arm_r, s_fore_r = [-0.62, 0.25 + flk, 0.0], [-0.65 - flk, 0.0, 0.0]
                    s_arm_l = [lerp(-0.94, -0.52, settle), lerp(0.34, 0.42, settle), lerp(0.24, -0.18, settle)]
                    s_fore_l = [lerp(-1.22, -0.78, settle), lerp(0.28, 0.12, settle), 0.0]
                    s_head_rot = [0.06, 0.0, -0.22]

            splash_strength = 0.0
            key_e = lerp(1480.0, 1580.0, p6)
            rim_e = 1820.0 if boss_id in ("tippi", "bessie", "harry", "desi", "kewpie") else 1320.0

            cam_pos = (lerp(c6_end[0] + 0.24, c6_end[0], p6), lerp(c6_end[1] + 0.52, c6_end[1], p6), lerp(c6_end[2] - 0.10, c6_end[2], p6))
            cam_look = (lerp(lk6_end[0] + 0.08, lk6_end[0], p6), lk6_end[1], lerp(lk6_end[2] + 0.06, lk6_end[2], p6))
            fov = lerp(fov6 - 1.8, fov6, p6)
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
        _kf_tr(lid, frame, rot=(-0.55 if b_dead else max(-0.55, 0.16 - b_terror * 0.70), 0.0, 0.0))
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
