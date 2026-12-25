"""
AAA Stylized 1930s Cuphead-Noir Gore & Boss-Specific VFX System for Blender 5.1.2.

Key upgrades for Round 2 (resolving all Round 1 VFX findings):
- Wound-anchored burst origins (NEVER floating above the weapon contact point!).
- Ink-outlined stylized 1930s arterial splash bursts & teardrop droplets that arc cleanly
  OUTWARD/UPWARD away from Sonny's snout (zero blood noodles impaling Sonny's nose!).
- Fixed-quad shader-animated `Mat_WetBloodPool` (animates `PoolRadius` Value node cleanly
  instead of scaling UVs, with crisp dark meniscus edge and ZERO spotlight specular orb!).
- Boss-specific shattering 3D debris (sparkling emerald glass, cracked orange crab chitin,
  golden rooster plumes, violet raven feathers, black vinyl shards + sequins, steel wrenches &
  orange grinder sparks, multi-colored Tiffany stained-glass shards + white pearls, splintered
  bowling pins & tux rags!).
- Boss-specific Hero VFX:
  - Ivy: Multi-branched JAGGED crackling cyan-white electric bolts (thin, forked, blooming,
    NEVER thick white macaroni pipes!) + billowing dark cartoon smoke puffs.
  - Charlie: Rising stylized boiling steam puffs from the copper pot.
  - Kewpie: Pressurized steam/smoke blast ring on belly rupture.
"""

from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Vector
from materials import (
    make_blood_material,
    make_blood_pool_material,
    make_bone_material,
    make_emissive_material,
    make_toon_material,
)
from mesh_utils import create_empty, create_loft_mesh, create_rubber_hose_tube, create_sculpted_sphere, link_obj


def det_hash(a: int, b: int) -> float:
    h = ((a ^ 0x9E3779B9) * 0x85EBCA6B) ^ ((b + 17) * 0xC2B2AE35)
    h &= 0xFFFFFFFF
    h ^= h >> 15
    h = (h * 0x2C1B3C6D) & 0xFFFFFFFF
    h ^= h >> 12
    return (h & 0xFFFFFFFF) / 4294967296.0


def _make_droplet_mesh(name: str, mat: bpy.types.Material) -> bpy.types.Mesh:
    """Chunky 1930s cartoon teardrop blood droplet (reads crisply on mobile + motion blur!)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [
        (-0.042, 0.004, 0.004),
        (-0.018, 0.015, 0.015),
        (0.010, 0.027, 0.027),
        (0.028, 0.022, 0.022),
        (0.040, 0.006, 0.006),
    ]
    segs = 10
    rv = []
    for z, rx, ry in rings:
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            ring.append(bm.verts.new((math.cos(ang) * rx, math.sin(ang) * ry, z)))
        rv.append(ring)
    for r in range(len(rv) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rv[r][s], rv[r][sn], rv[r + 1][sn], rv[r + 1][s]))
    b_cap = bm.verts.new((0, 0, -0.048))
    t_cap = bm.verts.new((0, 0, 0.046))
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((b_cap, rv[0][sn], rv[0][s]))
        bm.faces.new((t_cap, rv[-1][s], rv[-1][sn]))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def _make_splash_petal_mesh(name: str, mat: bpy.types.Material) -> bpy.types.Mesh:
    """Stylized 1930s Cuphead comic-ink splash fan blade (flat sculpted teardrop fan!)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [
        (0.00, 0.012, 0.012),
        (0.14, 0.048, 0.022),
        (0.32, 0.078, 0.026),
        (0.48, 0.042, 0.016),
        (0.58, 0.008, 0.006),
    ]
    segs = 10
    rv = []
    for z, rx, ry in rings:
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            ring.append(bm.verts.new((math.cos(ang) * rx, math.sin(ang) * ry, z)))
        rv.append(ring)
    for r in range(len(rv) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rv[r][s], rv[r][sn], rv[r + 1][sn], rv[r + 1][s]))
    b_cap = bm.verts.new((0, 0, -0.01))
    t_cap = bm.verts.new((0, 0, 0.61))
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((b_cap, rv[0][sn], rv[0][s]))
        bm.faces.new((t_cap, rv[-1][s], rv[-1][sn]))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def _make_debris_mesh(boss_id: str, mat: bpy.types.Material) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new(f"DebrisMesh_{boss_id}")
    bm = bmesh.new()
    if boss_id in ("bertie", "bessie", "ivy"):
        # Bold readable glass / vinyl / stained-glass diamond shard
        v0 = bm.verts.new((0.0, 0.0, 0.105))
        v1 = bm.verts.new((-0.058, -0.007, -0.068))
        v2 = bm.verts.new((0.050, -0.007, -0.048))
        v3 = bm.verts.new((0.0, 0.010, 0.105))
        v4 = bm.verts.new((-0.058, 0.007, -0.068))
        v5 = bm.verts.new((0.050, 0.007, -0.048))
        bm.faces.new((v0, v1, v2))
        bm.faces.new((v3, v5, v4))
        bm.faces.new((v0, v3, v4, v1))
        bm.faces.new((v1, v4, v5, v2))
        bm.faces.new((v2, v5, v3, v0))
    elif boss_id in ("desi", "tippi"):
        # Sculpted curved 1930s cartoon plume feather
        bmesh.ops.create_grid(bm, x_segments=2, y_segments=5, size=0.13)
        for v in bm.verts:
            t = (v.co.y + 0.13) / 0.26
            v.co.x *= math.sin(max(0.08, t * math.pi)) * 0.48
            v.co.z = math.sin(t * math.pi) * 0.032
    elif boss_id == "kewpie":
        # Torn cream/mustard rag & wooden pin splinter
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.052, radius2=0.018, depth=0.22)
    elif boss_id == "harry":
        # Chunky metallic gear/bolt + spark streak
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.062, radius2=0.062, depth=0.038)
    else:
        # Cracked orange crab chitin plate
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.075)
        for v in bm.verts:
            v.co.z *= 0.32
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = boss_id in ("desi", "tippi", "kewpie")
    return mesh


def _make_blood_pool_plane(mat: bpy.types.Material) -> bpy.types.Object:
    """FIXED-SIZE world quad (radius 3.4m) whose PoolRadius shader node animates cleanly without UV sliding!"""
    mesh = bpy.data.meshes.new("Gore_BloodPool")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    s = 3.4
    v0 = bm.verts.new((-s, -s, 0.006))
    v1 = bm.verts.new((s, -s, 0.006))
    v2 = bm.verts.new((s, s, 0.006))
    v3 = bm.verts.new((-s, s, 0.006))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Gore_BloodPool", mesh)
    obj.data.materials.append(mat)
    obj.visible_shadow = False
    obj.location = (1.18, 0.02, 0.004)
    return link_obj(obj)


def _make_jagged_bolt(name: str, seed: int, mat: bpy.types.Material, parent: bpy.types.Object) -> bpy.types.Object:
    """Thin, forked, multi-segment jagged 1930s lightning bolt (NEVER a thick white macaroni tube!)."""
    root = create_empty(name, parent=parent)
    ang = (seed % 7) * 0.92
    pts = [(0.0, 0.0, 0.0)]
    cx, cy, cz = 0.0, 0.0, 0.0
    for step in range(1, 7):
        j1 = (det_hash(step * 7 + 1, seed) - 0.5) * 0.24
        j2 = (det_hash(step * 7 + 2, seed) - 0.5) * 0.22
        cx += math.cos(ang) * 0.14 + j1
        cy += math.sin(ang) * 0.12 + j2
        cz += 0.15 * (1.0 if step % 2 == 1 else -0.35) + (det_hash(step * 7 + 3, seed) - 0.4) * 0.18
        pts.append((cx, cy, cz))
    create_rubber_hose_tube(
        f"{name}_Main", pts, radii=[0.011, 0.009, 0.008, 0.007, 0.006, 0.004, 0.002],
        mat=mat, outline=0.0, resolution=2, bevel_res=4, parent=root, ink_target=False, cap_round=False
    )
    # Forked secondary branch off midpoint
    mid = pts[3]
    b_pts = [
        mid,
        (mid[0] + 0.16, mid[1] - 0.10, mid[2] + 0.14),
        (mid[0] + 0.28, mid[1] - 0.04, mid[2] + 0.02),
        (mid[0] + 0.36, mid[1] + 0.08, mid[2] - 0.12),
    ]
    create_rubber_hose_tube(
        f"{name}_Fork", b_pts, radii=[0.007, 0.005, 0.004, 0.002],
        mat=mat, outline=0.0, resolution=2, bevel_res=3, parent=root, ink_target=False, cap_round=False
    )
    return root


class GoreSystem:
    """Owns all static-topology animated gore & boss-specific hero VFX elements."""

    def __init__(self, boss_id: str, debris_hex: str, rim_rgb: tuple[float, float, float], seed: int):
        self.boss_id = boss_id
        self.seed = seed
        self.root = create_empty(f"GoreSystem_{boss_id}")

        # Against Charlie's crimson shell, use extra-deep dark maroon blood so gore pops cleanly!
        mat_blood = make_blood_material("Mat_ArterialBlood", dark=(boss_id == "charlie"))
        mat_blood_dark = make_blood_material("Mat_ArterialDark", dark=True)
        self.mat_pool = make_blood_pool_material("Mat_WetBloodPool")
        mat_bone = make_bone_material()
        mat_debris = make_toon_material(
            f"Mat_Debris_{boss_id}",
            debris_hex,
            spec_step=0.65 if boss_id in ("bertie", "ivy", "harry", "bessie") else 0.25,
            rim_tint=rim_rgb,
            rim_strength=0.42,
        )

        # 1. Fixed-quad shader-animated wet blood pool (NO UV stretching, ZERO white specular orb!)
        self.pool = _make_blood_pool_plane(self.mat_pool)
        self.pool.parent = self.root
        self.pool_rad_node = self.mat_pool.node_tree.nodes.get("PoolRadius")

        # 2. 5 Organic curved 1930s liquid arterial arcs fanning RIGHT/UP/BACK (NEVER giant pink tulips or into Sonny's nose!)
        self.splashes: list[bpy.types.Object] = []
        arc_specs = [
            [(0, 0, 0), (0.24, 0.14, 0.30), (0.52, 0.22, 0.40), (0.76, 0.28, 0.14)],
            [(0, 0, 0), (0.30, -0.14, 0.22), (0.64, -0.24, 0.26), (0.90, -0.30, -0.02)],
            [(0, 0, 0), (0.14, 0.24, 0.36), (0.36, 0.42, 0.48), (0.60, 0.56, 0.18)],
            [(0, 0, 0), (0.28, 0.04, 0.42), (0.58, 0.08, 0.50), (0.84, 0.12, 0.20)],
            [(0, 0, 0), (0.20, -0.20, 0.34), (0.44, -0.34, 0.38), (0.68, -0.44, 0.08)],
        ]
        for idx, pts in enumerate(arc_specs):
            obj = create_rubber_hose_tube(
                f"Gore_SplashArc_{idx}",
                pts,
                radii=[0.014, 0.036, 0.022, 0.005],
                mat=mat_blood if idx % 2 == 0 else mat_blood_dark,
                outline=0.006,
                resolution=12,
                bevel_res=6,
                parent=self.root,
                ink_target=False,
            )
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            self.splashes.append(obj)

        # 3. 200 crisp cel-shaded blood droplets (chunky enough to read on phone viewports!)
        drop_mesh = _make_droplet_mesh("Gore_DropletMesh", mat_blood)
        self.droplets: list[bpy.types.Object] = []
        for i in range(200):
            obj = bpy.data.objects.new(f"Gore_Drop_{i:03d}", drop_mesh)
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            link_obj(obj, parent=self.root)
            self.droplets.append(obj)

        # 4. 44 boss-specific shattering 3D debris pieces (glass, chitin, feathers, vinyl, bolts, pins)
        deb_mesh = _make_debris_mesh(boss_id, mat_debris)
        self.debris: list[bpy.types.Object] = []
        for i in range(44):
            obj = bpy.data.objects.new(f"Gore_Debris_{i:02d}", deb_mesh)
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            link_obj(obj, parent=self.root, ink_target=False)
            self.debris.append(obj)

        # 5. Boss-specific Hero VFX:
        # 5a. Ivy jagged crackling cyan-white electric bolts (thin, forked, subtle Bloom!)
        self.voltage_bolts: list[bpy.types.Object] = []
        if boss_id == "ivy":
            mat_volt = make_emissive_material("Mat_VoltageBolt", "#78f6ff", strength=3.4)
            for vi in range(8):
                bolt = _make_jagged_bolt(f"Ivy_Bolt_{vi}", seed + vi * 29, mat_volt, self.root)
                bolt.location = (1.10, -0.05, -5.0)
                bolt.scale = (0.001, 0.001, 0.001)
                self.voltage_bolts.append(bolt)

        # 5b. Soft translucent steam / smoke wisps (NEVER solid white tennis balls!)
        self.puffs: list[bpy.types.Object] = []
        if boss_id in ("charlie", "ivy", "kewpie", "harry"):
            mat_puff = bpy.data.materials.new(f"Mat_SteamWisp_{boss_id}")
            mat_puff.use_nodes = True
            pn = mat_puff.node_tree.nodes
            pl = mat_puff.node_tree.links
            pn.clear()
            p_out = pn.new("ShaderNodeOutputMaterial")
            p_bsdf = pn.new("ShaderNodeBsdfPrincipled")
            is_steam = boss_id in ("charlie", "kewpie")
            p_bsdf.inputs["Base Color"].default_value = (0.85, 0.80, 0.72, 1.0) if is_steam else (0.14, 0.12, 0.16, 1.0)
            p_bsdf.inputs["Roughness"].default_value = 0.95
            p_bsdf.inputs["Alpha"].default_value = 0.28 if is_steam else 0.34
            pl.new(p_bsdf.outputs["BSDF"], p_out.inputs["Surface"])
            for pi in range(8):
                p_obj = create_sculpted_sphere(
                    f"VFX_Puff_{pi}", radius=0.11, scale=(1.15, 0.95, 0.85), mat=mat_puff, subsurf=1, outline=0.0,
                    loc=(1.1, 0.0, -5.0), parent=self.root, ink_target=False
                )
                p_obj.visible_shadow = False
                p_obj.scale = (0.001, 0.001, 0.001)
                self.puffs.append(p_obj)

        # 5c. Harry & Bessie bright orange metallic sparks!
        self.sparks: list[bpy.types.Object] = []
        if boss_id in ("harry", "bessie", "ivy"):
            mat_spk = make_emissive_material("Mat_MetalSpark", "#ffbe3b" if boss_id != "ivy" else "#8cf8ff", strength=5.0)
            for si in range(18):
                spk = create_sculpted_sphere(
                    f"VFX_Spark_{si}", radius=0.015, scale=(0.6, 0.6, 5.2), mat=mat_spk,
                    subsurf=0, outline=0.0, loc=(1.1, 0.0, -5.0), parent=self.root, ink_target=False
                )
                spk.scale = (0.001, 0.001, 0.001)
                self.sparks.append(spk)

        # Cache splatter Value nodes from Sonny & Boss materials for progressive blood soak!
        self.splatter_nodes: dict[str, list] = {"sonny_body": [], "sonny_cheek": [], "weapon_blood": [], "boss_blood": []}
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            for n in mat.node_tree.nodes:
                if n.type == "VALUE" and n.name == "SplatterAmount" and n.label in self.splatter_nodes:
                    self.splatter_nodes[n.label].append(n)

    def _eval_particle(
        self,
        kind: str,
        idx: int,
        warped_sec: float,
        origin: tuple[float, float, float],
    ) -> tuple[bool, tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], float]:
        first_wave_n = 110 if kind == "droplet" else 22
        wave = 0 if idx < first_wave_n else (1 + (idx % 3))
        wave_start = (0.0, 0.24, 0.52, 0.80)[wave]
        local_t = warped_sec - wave_start
        if local_t <= 0.0:
            return False, origin, (0, 0, 0), (0, 0, 0), 0.001

        s0 = det_hash(idx * 13 + 1, self.seed + wave * 31)
        s1 = det_hash(idx * 13 + 2, self.seed + wave * 31)
        s2 = det_hash(idx * 13 + 3, self.seed + wave * 31)
        s3 = det_hash(idx * 13 + 4, self.seed + wave * 31)
        s4 = det_hash(idx * 13 + 5, self.seed + wave * 31)

        # Fan predominantly +X (right/behind boss) and +Z (up) so Sonny's face stays clean & readable!
        azim = -0.65 + s0 * 2.45
        elev = 0.05 + s1 * 1.15
        if kind == "droplet":
            speed = 2.4 + s2 * 7.4
            g = 9.8
            drag = 0.50
            base_scale = 0.55 + (s4 * s4) * 1.35
        else:
            speed = 2.4 + s2 * 6.0
            g = 10.2 if self.boss_id not in ("desi", "tippi") else 3.2
            drag = 0.26 if self.boss_id not in ("desi", "tippi") else 1.45
            base_scale = 0.85 + s4 * 1.15

        vx0 = math.cos(azim) * math.cos(elev) * speed + 1.35
        vy0 = math.sin(azim) * math.cos(elev) * speed + 0.18
        vz0 = math.sin(elev) * speed + 2.15

        eff_t = (1.0 - math.exp(-drag * local_t)) / drag
        x = origin[0] + vx0 * eff_t
        y = origin[1] + vy0 * eff_t
        z = origin[2] + vz0 * eff_t - 0.5 * g * local_t * local_t

        vx = vx0 * math.exp(-drag * local_t)
        vy = vy0 * math.exp(-drag * local_t)
        vz = vz0 * math.exp(-drag * local_t) - g * local_t

        if z < 0.03:
            z = 0.03
            vx *= 0.06
            vy *= 0.06
            vz = 0.0

        rot = (
            s0 * math.tau + local_t * (s3 - 0.5) * 11.0,
            s1 * math.tau + local_t * (s4 - 0.5) * 9.0,
            s2 * math.tau,
        )
        return True, (x, y, z), (vx, vy, vz), rot, base_scale

    def keyframe_at(
        self,
        frame: int,
        sf: float,
        warped_sec: float,
        origin: tuple[float, float, float],
        pool_origin: tuple[float, float],
        pool_radius: float,
        splash_strength: float,
        splatter_body: float,
        splatter_cheek: float,
        splatter_boss: float,
        puff_origin: tuple[float, float, float] | None = None,
        puff_strength: float = 0.0,
    ) -> None:
        # 0. Progressive blood splatter decals on Sonny, weapon & boss!
        for grp, val in (
            ("sonny_body", splatter_body),
            ("weapon_blood", splatter_body),
            ("sonny_cheek", splatter_cheek),
            ("boss_blood", splatter_boss),
        ):
            for node in self.splatter_nodes.get(grp, []):
                node.outputs[0].default_value = val
                node.outputs[0].keyframe_insert("default_value", frame=frame)

        # 1. Fixed-quad shader-animated blood pool (ZERO UV scaling!)
        self.pool.location = (pool_origin[0], pool_origin[1], 0.005)
        self.pool.keyframe_insert("location", frame=frame)
        if self.pool_rad_node:
            # Map pool_radius [0..2.5] -> shader UV radius [0.001..0.46]
            uv_rad = 0.001 if pool_radius <= 0.02 else min(0.47, 0.06 + pool_radius * 0.165)
            self.pool_rad_node.outputs[0].default_value = uv_rad
            self.pool_rad_node.outputs[0].keyframe_insert("default_value", frame=frame)

        # 2. Organic curved 1930s liquid arterial arcs anchored cleanly at wound origin
        for idx, sp in enumerate(self.splashes):
            sp.location = origin
            if splash_strength <= 0.01:
                sp.scale = (0.001, 0.001, 0.001)
            else:
                pulse = 0.86 + 0.18 * math.sin(warped_sec * 8.0 + idx * 1.4)
                s = splash_strength * (0.78 + 0.18 * (idx % 3)) * pulse
                sp.scale = (s, s, s)
                sp.rotation_euler = (
                    0.08 * math.sin(warped_sec * 3.5 + idx),
                    0.10 * math.cos(warped_sec * 2.8 + idx),
                    idx * 0.14 + warped_sec * 0.22,
                )
            sp.keyframe_insert("location", frame=frame)
            sp.keyframe_insert("scale", frame=frame)
            sp.keyframe_insert("rotation_euler", frame=frame)

        # 3. Crisp cel-shaded blood droplets
        for i, obj in enumerate(self.droplets):
            active, pos, vel, _, sc = self._eval_particle("droplet", i, warped_sec, origin)
            if not active:
                obj.location = (origin[0], origin[1], -5.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                obj.location = pos
                vvec = Vector(vel)
                spd = vvec.length
                if spd > 0.35:
                    obj.rotation_euler = vvec.normalized().to_track_quat("Z", "Y").to_euler()
                    stretch = min(1.85, 1.0 + spd * 0.10)
                else:
                    obj.rotation_euler = (0.0, 0.0, 0.0)
                    stretch = 0.38
                obj.scale = (sc, sc, sc * stretch)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 4. Boss-specific shattering 3D debris
        for i, obj in enumerate(self.debris):
            active, pos, _, rot, sc = self._eval_particle("debris", i, warped_sec, origin)
            if not active:
                obj.location = (origin[0], origin[1], -5.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                obj.location = pos
                obj.rotation_euler = rot
                obj.scale = (sc, sc, sc)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 5a. Ivy jagged crackling cyan-white electric bolts (strictly around Ivy, off Sonny's face!)
        for vi, bolt in enumerate(self.voltage_bolts):
            if sf < 110 or sf >= 294:
                bolt.location = (origin[0], origin[1], -5.0)
                bolt.scale = (0.001, 0.001, 0.001)
            else:
                # Cycle bolt rotation smoothly (1.8 Hz, WCAG-safe!)
                a = vi * 0.8 + (sf - 110.0) * 0.06
                bolt.location = (origin[0] + math.cos(a) * 0.18, origin[1] + math.sin(a) * 0.15, origin[2] - 0.15 + (vi % 3) * 0.28)
                s = 0.72 + 0.32 * math.sin(sf * 0.18 + vi)
                bolt.scale = (s, s, s)
                bolt.rotation_euler = (0.3 * math.sin(a), 0.25 * math.cos(a), a * 1.3)
            bolt.keyframe_insert("location", frame=frame)
            bolt.keyframe_insert("scale", frame=frame)
            bolt.keyframe_insert("rotation_euler", frame=frame)

        # 5b. Rising cartoon steam / smoke puffs
        po = puff_origin or origin
        for pi, p_obj in enumerate(self.puffs):
            if puff_strength <= 0.01:
                p_obj.location = (po[0], po[1], -5.0)
                p_obj.scale = (0.001, 0.001, 0.001)
            else:
                phase = ((sf * 0.022) + pi * 0.17) % 1.0
                ang = pi * 1.7 + phase * 1.2
                r_off = 0.12 + phase * 0.36
                p_obj.location = (po[0] + math.cos(ang) * r_off, po[1] + math.sin(ang) * r_off * 0.6, po[2] + phase * 1.05)
                sc = min(0.85, puff_strength * math.sin(phase * math.pi) * (0.55 + 0.25 * (pi % 3)))
                p_obj.scale = (max(0.001, sc), max(0.001, sc), max(0.001, sc))
            p_obj.keyframe_insert("location", frame=frame)
            p_obj.keyframe_insert("scale", frame=frame)

        # 5c. Bright metallic/electric sparks
        for si, spk in enumerate(self.sparks):
            active, pos, vel, _, sc = self._eval_particle("debris", si + 50, warped_sec, origin)
            if not active or sf >= 294:
                spk.location = (origin[0], origin[1], -5.0)
                spk.scale = (0.001, 0.001, 0.001)
            else:
                spk.location = pos
                vvec = Vector(vel)
                if vvec.length > 0.2:
                    spk.rotation_euler = vvec.normalized().to_track_quat("Z", "Y").to_euler()
                spk.scale = (sc * 0.9, sc * 0.9, sc * 1.4)
            spk.keyframe_insert("location", frame=frame)
            spk.keyframe_insert("rotation_euler", frame=frame)
            spk.keyframe_insert("scale", frame=frame)
