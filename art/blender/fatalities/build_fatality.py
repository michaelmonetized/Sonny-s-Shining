"""
Master Blender 5.1.2 AAA scene builder & renderer for Sonny's Shining 3D Cuphead-Noir fatalities.

Single source of truth: reads art/blender/fatalities/timeline.json exported from TypeScript.
Produces crisp 1920x1080 @ 30fps (196 frames = 6.533s) Cuphead-Noir ink-and-paint frames with:
- GPv3 LineArt hand-inked contours + creases
- Per-boss bespoke 4-beat MK kill choreography & 2.39:1 safe-zone cinematography
- EEVEE 48 samples, volumetric spotlight atmosphere, shutter motion blur with constant cut keys
- Blender 5.1 Compositor Bloom + per-boss filmic Color Balance
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time

import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from characters import build_boss, build_sonny
from choreography import eval_and_apply_frame
from gore import GoreSystem
from materials import hex_to_linear, setup_compositor
from mesh_utils import setup_lineart_gp
from stages import build_stage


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


def configure_render(
    scene: bpy.types.Scene,
    width: int,
    height: int,
    fps: int,
    samples: int,
    use_motion_blur: bool,
) -> None:
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 0

    # EEVEE 5.1 AAA Cinema Settings (crisp 1080p cel lines, clean shadows, fast compositor Bloom!)
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_shadows = True
    scene.eevee.shadow_ray_count = 2
    scene.eevee.shadow_step_count = 6
    scene.eevee.use_raytracing = False

    # START-aligned shutter motion blur (NEVER CENTER -> 100% eliminates ghosted crossfades on cut frames like f146!)
    scene.render.use_motion_blur = use_motion_blur
    scene.render.motion_blur_shutter = 0.16
    scene.render.motion_blur_position = "START"
    if hasattr(scene.eevee, "motion_blur_steps"):
        scene.eevee.motion_blur_steps = 4

    # Standard view transform for pure 1930s Cuphead ink-and-paint (true paper whites p99~240, ZERO AgX grey veil!)
    try:
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.look = "None"
    except Exception:
        pass
    scene.view_settings.exposure = 0.04
    scene.view_settings.gamma = 1.0


def set_cut_interpolation_constant(cut_frames: set[int]) -> None:
    """
    Forces CONSTANT interpolation on ALL animated datablocks right before hard cuts so
    shutter motion blur streaks strikes & gore cleanly while NEVER smearing across cuts!
    """
    def _patch_action(action):
        if not action:
            return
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

    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.action:
            _patch_action(obj.animation_data.action)
        if obj.data and hasattr(obj.data, "animation_data") and obj.data.animation_data and obj.data.animation_data.action:
            _patch_action(obj.data.animation_data.action)


def main() -> None:
    assert bpy.app.version >= (5, 1, 0), f"Expected Blender >= 5.1.0, got {bpy.app.version}"

    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--boss", required=True, help="Boss ID (bertie, charlie, desi, tippi, bessie, harry, ivy, kewpie)")
    parser.add_argument("--preview-stills", action="store_true", help="Render 12 hero frames across all 9 beats for rapid QA")
    parser.add_argument("--render", action="store_true", help="Render full 196-frame sequence")
    parser.add_argument("--save-blend", action="store_true", help="Save .blend file to _build/")
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--height", type=int, default=1080)
    parser.add_argument("--samples", type=int, default=48)
    parser.add_argument("--qa-safezone", action="store_true", help="Print 2.39:1 & FATALITY stamp safe-zone projections")
    parser.add_argument("--frame-start", type=int, default=0)
    parser.add_argument("--frame-end", type=int, default=-1)
    parser.add_argument("--skip-existing", action="store_true")
    parser.add_argument("--out-dir", default="")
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

    # Build dressed 3D stage, articulated characters, gore/VFX, GPv3 LineArt & Compositor!
    stage = build_stage(args.boss, backdrop_abs, tex_dir, boss_meta["rimHex"], boss_meta["fogHex"])
    sonny = build_sonny(tex_dir, args.boss, rim_rgb)
    boss = build_boss(args.boss, tex_dir, rim_rgb)
    gore = GoreSystem(args.boss, boss_meta["debrisHex"], rim_rgb, boss_seed(args.boss))

    cam_data = bpy.data.cameras.new("Camera_Fatality")
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam = bpy.data.objects.new("Camera_Fatality", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    setup_lineart_gp(scene, radius=0.0066)
    setup_compositor(scene, args.boss)

    cut_frames = {int(round(s["startSf"] / 2.0)) for s in manifest["shots"] if s["startSf"] > 0}
    # Explicitly union EVERY choreography shot boundary (including R4C inserts) so ZERO camera cut can ever ghost!
    cut_frames.update({21, 28, 36, 53, 68, 73, 76, 83, 98, 114, 115, 128, 129, 130, 132, 146})

    if args.render and not args.save_blend and not args.preview_stills:
        kf_start = max(0, render_start - 2)
        kf_end = min(total_frames - 1, render_end + 2)
    else:
        kf_start = 0
        kf_end = total_frames - 1

    configure_render(scene, args.width, args.height, fps, args.samples, use_motion_blur=True)

    t_build = time.time()
    comp_nodes = scene.compositing_node_group.nodes if scene.compositing_node_group else {}
    iris_node = comp_nodes.get("IrisOutMask")
    iris_mix_node = comp_nodes.get("IrisOutMix")
    flash_mix_node = comp_nodes.get("ImpactFlashMix")
    grain_node = comp_nodes.get("FilmGrainNoise")

    # Boss-specific WCAG-safe 1-frame white graphic impact flash beats (at most 2 in any 30f/1s window!)
    boss_flash_frames = {
        "harry":   {53, 68, 129},        # Chest hook hit, back-exit burst, cable whip-yank split!
        "desi":    {53, 128},            # Beak hanger stab, clothesline SNAP!
        "bessie":  {54, 121, 133},       # Chelsea smile slice, DJ booth crash, glass doors shatter!
        "bertie":  {53, 101, 133},       # Forehead bottle smash, trash-can slam, final cram!
        "charlie": {53, 118},            # Cleaver crack, stockpot dunk!
        "tippi":   {53, 118},            # Beak pole drive, floor plant!
        "ivy":     {53, 118},            # Lamp smash, transformer blowout!
        "kewpie":  {53, 133},            # Launcher mouth shot, KABOOM pop!
    }.get(args.boss, {53, 133})

    boss_hitstops = {
        "harry":  ((106.0, 112.0), (136.0, 142.0), (258.0, 264.0)),
        "desi":   ((106.0, 112.0), (256.0, 262.0)),
        "bessie": ((110.0, 116.0), (244.0, 250.0), (266.0, 272.0)),
    }.get(args.boss, ((106.0, 112.0), (202.0, 208.0), (236.0, 242.0), (266.0, 272.0)))

    for frame in range(kf_start, kf_end + 1):
        sf = min(float(fatal_frames), frame * 2.0)
        eval_and_apply_frame(frame, sf, args.boss, fatal_frames, cam, sonny, boss, stage, gore)
        # Subtle 1930s celluloid projector gate weave (stepped on 2s, WCAG-safe!)
        g_step = (frame // 2)
        cam.data.shift_x = (((g_step * 37 + boss_seed(args.boss)) % 11) - 5) * 0.00024
        cam.data.shift_y = (((g_step * 53 + boss_seed(args.boss)) % 11) - 5) * 0.00020
        cam.data.keyframe_insert("shift_x", frame=frame)
        cam.data.keyframe_insert("shift_y", frame=frame)

        # ZERO shutter on cut frames (cut & cut-1) and 2-4f hitstop holds -> 100% RAZOR-SHARP HARD CUTS!
        is_cut_edge = (frame in cut_frames) or ((frame + 1) in cut_frames)
        in_hitstop = any(a <= sf <= b for a, b in boss_hitstops)
        scene.render.motion_blur_shutter = 0.0 if (is_cut_edge or in_hitstop) else (0.04 if sf >= 292.0 else 0.16)
        scene.render.keyframe_insert("motion_blur_shutter", frame=frame)

        # Step 1930s celluloid film grain cleanly on 2s (deterministic keyframe, zero driver quirks!)
        if grain_node:
            grain_node.inputs["W"].default_value = float((frame // 2) * 0.73)
            grain_node.inputs["W"].keyframe_insert("default_value", frame=frame)

        # Crisp 1-frame 1930s graphic white impact flash on key hits (strictly WCAG-safe, ZERO milky washout!)
        if flash_mix_node:
            flash_mix_node.inputs["Factor"].default_value = 0.44 if (frame in boss_flash_frames) else 0.0
            flash_mix_node.inputs["Factor"].keyframe_insert("default_value", frame=frame)

        # Classic 1930s Fleischer circular iris-out on final 10 frames (fr=186..195), DEAD-CENTERED ON EACH BOSS'S X-EYED PUNCHLINE WITH CLEAN BLACK MARGIN (ZERO edge clipping or Sonny limb slivers!)
        iris_centers = {
            "harry":   (0.68, 0.36),
            "desi":    (0.60, 0.36),
            "bessie":  (0.64, 0.40),
            "tippi":   (0.70, 0.42),
            "bertie":  (0.70, 0.44),
            "kewpie":  (0.62, 0.36),
            "charlie": (0.72, 0.44),
            "ivy":     (0.57, 0.44),
        }
        ix_t, iy_t = iris_centers.get(args.boss, (0.62, 0.40))
        if iris_node and iris_mix_node:
            if frame <= 185:
                iris_mix_node.inputs["Factor"].default_value = 0.0
                iris_node.inputs["Size"].default_value = (1.28, 1.28)
                iris_node.inputs["Position"].default_value = (0.50, 0.50)
            else:
                iris_mix_node.inputs["Factor"].default_value = 1.0
                it = min(1.0, (frame - 186) / 9.0)
                pos_t = min(1.0, (frame - 186) / 3.0)
                rem = max(0.001, (1.0 - it) ** 1.32)
                # Equal X,Y in Blender EllipseMask = 100% true pixel circle centered cleanly on dead boss with black border margin!
                iris_node.inputs["Position"].default_value = (
                    0.50 + (ix_t - 0.50) * pos_t,
                    0.50 + (iy_t - 0.50) * pos_t,
                )
                iris_node.inputs["Size"].default_value = (1.08 * rem, 1.08 * rem)
            iris_mix_node.inputs["Factor"].keyframe_insert("default_value", frame=frame)
            iris_node.inputs["Position"].keyframe_insert("default_value", frame=frame)
            iris_node.inputs["Size"].keyframe_insert("default_value", frame=frame)

    set_cut_interpolation_constant(cut_frames)
    print(f"[{args.boss}] AAA Scene built & keyframed ({kf_start}..{kf_end}) in {time.time() - t_build:.2f}s", flush=True)

    if args.qa_safezone:
        from bpy_extras.object_utils import world_to_camera_view
        check_frames = [24, 31, 46, 56, 74, 92, 104, 120, 135, 178]
        for fr in check_frames:
            scene.frame_set(fr)
            deps = bpy.context.evaluated_depsgraph_get()
            sh = sonny["head"].evaluated_get(deps).matrix_world.translation
            bh = boss["head"].evaluated_get(deps).matrix_world.translation
            bp = boss["pelvis"].evaluated_get(deps).matrix_world.translation
            sc = world_to_camera_view(scene, cam, sh)
            bc = world_to_camera_view(scene, cam, bh)
            bpc = world_to_camera_view(scene, cam, bp)
            sy_pct = (1.0 - sc.y) * 100.0
            by_pct = (1.0 - bc.y) * 100.0
            bpy_pct = (1.0 - bpc.y) * 100.0
            flag = ""
            if fr == 178 and (bpy_pct > 58.0 or sy_pct < 14.0 or sy_pct > 42.0):
                flag = "  <-- CHECK STAMP/HEAD!"
            elif fr in (56, 74, 92, 135) and (by_pct < 13.0 or by_pct > 86.0):
                flag = "  <-- CHECK 2.39:1 HEAD!"
            print(f"[QA {args.boss} fr={fr:03d}] sonny_head=({sc.x*100:5.1f}%, y={sy_pct:5.1f}%)  boss_head=({bc.x*100:5.1f}%, y={by_pct:5.1f}%)  boss_pelv_y={bpy_pct:5.1f}%{flag}", flush=True)

    if args.save_blend:
        blend_path = os.path.join(build_dir, f"{args.boss}_fatality.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
        print(f"[{args.boss}] Saved {blend_path}")

    if args.preview_stills:
        still_dir = args.out_dir or os.path.join(build_dir, "stills", args.boss)
        os.makedirs(still_dir, exist_ok=True)
        hero_frames = [
            (4, "01_shot1_start"),
            (14, "02_shot1_stride"),
            (24, "03_shot2a_snarl"),
            (32, "04_shot2b_weapon"),
            (45, "05_shot3_vertigo"),
            (55, "06_shot4_hitstop"),
            (72, "07_shot4_orbit"),
            (92, "08_shot4_late"),
            (106, "09_shot5a_beat2"),
            (122, "10_shot5b_beat3"),
            (138, "11_shot5c_climax"),
            (176, "12_shot6_finale"),
        ]
        t0 = time.time()
        for fr, label in hero_frames:
            scene.frame_set(fr)
            out_p = os.path.join(still_dir, f"{label}_f{fr:03d}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
        print(f"[{args.boss}] Rendered {len(hero_frames)} hero stills in {time.time() - t0:.2f}s", flush=True)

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
